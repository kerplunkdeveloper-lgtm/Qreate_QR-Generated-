import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckSquare, Copy, Download, FileDown, FileUp, FolderInput, FolderPlus, Grid2X2, HardDrive, Heart, List, Loader2, Pencil, Plus, Search, Square, Trash2,
} from 'lucide-react';
import { CONTENT_TYPES, CONTENT_TYPE_MAP } from '@/constants/contentTypes';
import { db, uid } from '@/lib/storage/db';
import { clearPrefs } from '@/lib/storage/prefs';
import { parseDesign } from '@/lib/storage/schema';
import { buildPayload } from '@/lib/qr-encoder/payloads';
import { DEFAULT_EXPORT, exportQr } from '@/lib/export-engine';
import { duplicateProject, exportBackup, importProjects, listFolders, listProjects, parseConfigFile, readJsonFile, type Folder } from '@/features/local-projects/projects';
import { toast } from '@/stores/uiStore';
import { useSeo } from '@/hooks/useSeo';
import { downloadBlob } from '@/utils/download';
import type { QrProject } from '@/types/qr';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/form';
import { Dialog, Notice, Tooltip } from '@/components/ui/overlay';
import { PageHeader } from './PageHeader';
import { cn } from '@/utils/cn';

type Sort = 'updated' | 'created' | 'oldest' | 'name';

export function MyQrCodesPage() {
  useSeo({ title: 'My QR Codes — Local Projects', description: 'Your saved QR code projects, stored privately in this browser.', path: '/my-qr-codes', noindex: true });
  const navigate = useNavigate();
  const [projects, setProjects] = useState<QrProject[] | null>(null);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [folder, setFolder] = useState('all');
  const [sort, setSort] = useState<Sort>('updated');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState<null | { title: string; body: string; action: () => Promise<void>; danger?: boolean }>(null);
  const [folderOpen, setFolderOpen] = useState(false);
  const [folderName, setFolderName] = useState('');
  const [busy, setBusy] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const restoreRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const [p, f] = await Promise.all([listProjects(), listFolders()]);
      setProjects(p);
      setFolders(f.sort((a, b) => a.name.localeCompare(b.name)));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open local storage.');
      setProjects([]);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const visible = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (projects ?? [])
      .filter((p) => typeFilter === 'all' || p.contentType === typeFilter)
      .filter((p) => folder === 'all' || (folder === 'fav' ? p.favourite : folder === 'none' ? !p.folderId : p.folderId === folder))
      .filter((p) => !term || p.name.toLowerCase().includes(term) || JSON.stringify(p.values).toLowerCase().includes(term))
      .sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : sort === 'created' ? b.createdAt - a.createdAt : sort === 'oldest' ? a.updatedAt - b.updatedAt : b.updatedAt - a.updatedAt);
  }, [projects, q, typeFilter, folder, sort]);

  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const update = async (p: QrProject, patch: Partial<QrProject>) => { await db.put('projects', { ...p, ...patch }); void load(); };

  const remove = (ids: string[]) => setConfirm({
    title: ids.length === 1 ? 'Delete this project?' : `Delete ${ids.length} projects?`, body: 'This cannot be undone.', danger: true,
    action: async () => { await db.deleteMany('projects', ids); setSelected(new Set()); toast.success('Deleted'); void load(); },
  });

  const bulkDownload = async (ids: string[]) => {
    setBusy(true);
    try {
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      const names = new Set<string>();
      let n = 0;
      for (const p of (projects ?? []).filter((x) => ids.includes(x.id))) {
        const r = buildPayload(p.contentType, p.values);
        if (!r.ok) continue;
        const out = await exportQr(r.payload, parseDesign(p.design), { ...DEFAULT_EXPORT, filename: p.name, format: 'png', size: 1024 });
        let name = out.filename;
        for (let i = 2; names.has(name); i++) name = out.filename.replace(/\.png$/, `-${i}.png`);
        names.add(name);
        zip.file(name, out.blob);
        n++;
      }
      if (!n) throw new Error('None of the selected projects has valid content.');
      if (n === 1 && ids.length === 1) {
        const [file] = Object.values(zip.files);
        downloadBlob(await file.async('blob'), file.name);
      } else downloadBlob(await zip.generateAsync({ type: 'blob' }), `qreate-projects-${n}.zip`);
    } catch (e) {
      toast.error('Download failed', e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const doImport = async (file: File | undefined, mode: 'merge' | 'replace') => {
    if (!file) return;
    try {
      const { projects: ps, folders: fs, skipped } = parseConfigFile(await readJsonFile(file));
      const run = async () => {
        const n = await importProjects(ps, fs, mode);
        toast.success(`Imported ${n} project${n === 1 ? '' : 's'}`, skipped ? `${skipped} invalid entries were skipped.` : undefined);
        void load();
      };
      if (mode === 'replace') setConfirm({ title: 'Restore from backup?', body: `This replaces all ${projects?.length ?? 0} current projects with ${ps.length} from the backup.`, danger: true, action: run });
      else await run();
    } catch (e) {
      toast.error('Import failed', e instanceof Error ? e.message : undefined);
    }
  };

  const allSelected = visible.length > 0 && visible.every((p) => selected.has(p.id));
  const fmt = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 lg:px-6">
      <PageHeader title="My QR Codes" description="Projects you save are kept privately in this browser."
        actions={<>
          <Button variant="outline" onClick={() => void exportBackup().then(() => toast.success('Backup downloaded'))} disabled={!projects?.length}><FileDown /> Export all (JSON)</Button>
          <Button variant="outline" onClick={() => importRef.current?.click()}><FileUp /> Import JSON</Button>
          <Button variant="accent" onClick={() => navigate('/#generator')}><Plus /> New QR</Button>
        </>} />
      <input ref={importRef} type="file" accept=".json,application/json" className="sr-only" aria-label="Import projects JSON" onChange={(e) => { void doImport(e.target.files?.[0], 'merge'); e.target.value = ''; }} />
      <input ref={restoreRef} type="file" accept=".json,application/json" className="sr-only" aria-label="Restore from backup" onChange={(e) => { void doImport(e.target.files?.[0], 'replace'); e.target.value = ''; }} />

      <Notice kind="info" className="mb-5"><span className="flex items-center gap-1.5"><HardDrive className="h-4 w-4 sm:hidden" aria-hidden />Projects are saved only in this browser on this device. They are not synchronised across devices or browsers, and clearing site data deletes them — export a backup regularly.</span></Notice>
      {error && <Notice kind="error" className="mb-5">{error}</Notice>}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search projects" aria-label="Search projects" className="pl-8" />
        </div>
        <div className="w-40"><Select aria-label="Filter by type" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}><option value="all">All types</option>{CONTENT_TYPES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</Select></div>
        <div className="w-40"><Select aria-label="Folder" value={folder} onChange={(e) => setFolder(e.target.value)}><option value="all">All folders</option><option value="fav">Favourites</option><option value="none">Unfiled</option>{folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</Select></div>
        <div className="w-40"><Select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)}><option value="updated">Last modified</option><option value="oldest">Least recently modified</option><option value="created">Date created</option><option value="name">Name A–Z</option></Select></div>
        <Tooltip content="New folder"><Button variant="outline" size="icon" aria-label="New folder" onClick={() => { setFolderName(''); setFolderOpen(true); }}><FolderPlus /></Button></Tooltip>
        <div className="flex rounded-md border border-line p-0.5">
          <button type="button" aria-label="Grid view" aria-pressed={view === 'grid'} onClick={() => setView('grid')} className={cn('rounded p-1.5', view === 'grid' ? 'bg-surface2 text-fg' : 'text-muted')}><Grid2X2 className="h-4 w-4" /></button>
          <button type="button" aria-label="List view" aria-pressed={view === 'list'} onClick={() => setView('list')} className={cn('rounded p-1.5', view === 'list' ? 'bg-surface2 text-fg' : 'text-muted')}><List className="h-4 w-4" /></button>
        </div>
      </div>

      {visible.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2 text-[13px]">
          <button type="button" className="flex items-center gap-1.5 text-muted hover:text-fg" onClick={() => setSelected(allSelected ? new Set() : new Set(visible.map((p) => p.id)))}>
            {allSelected ? <CheckSquare className="h-4 w-4 text-brand-blue" /> : <Square className="h-4 w-4" />} {selected.size ? `${selected.size} selected` : 'Select all'}
          </button>
          {selected.size > 0 && (
            <>
              <Button size="sm" variant="outline" onClick={() => bulkDownload([...selected])} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Download />} Download</Button>
              <div className="w-44"><Select aria-label="Move selected to folder" value="" onChange={async (e) => {
                const target = e.target.value === 'none' ? null : e.target.value;
                await db.putMany('projects', (projects ?? []).filter((p) => selected.has(p.id)).map((p) => ({ ...p, folderId: target })));
                toast.success('Moved'); void load();
              }}><option value="" disabled>Move to folder…</option><option value="none">Unfiled</option>{folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</Select></div>
              <Button size="sm" variant="ghost" className="text-red-600" onClick={() => remove([...selected])}><Trash2 /> Delete</Button>
            </>
          )}
          {folders.find((f) => f.id === folder) && (
            <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setConfirm({ title: 'Delete folder?', body: 'Projects inside are kept and become unfiled.', action: async () => {
              await db.putMany('projects', (projects ?? []).filter((p) => p.folderId === folder).map((p) => ({ ...p, folderId: null })));
              await db.delete('folders', folder); setFolder('all'); void load();
            } })}><Trash2 /> Delete folder</Button>
          )}
        </div>
      )}

      {projects === null ? (
        <div className="flex justify-center py-20 text-muted"><Loader2 className="h-5 w-5 animate-spin" aria-label="Loading" /></div>
      ) : visible.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line px-6 py-16 text-center">
          <p className="font-heading text-base font-semibold">{projects.length ? 'No projects match your filters' : 'No saved QR codes yet'}</p>
          <p className="mt-1 text-sm text-muted">{projects.length ? 'Try a different search or folder.' : 'Design a QR code and press Save (Ctrl/⌘+S) to keep it here.'}</p>
          {!projects.length && <Button className="mt-4" onClick={() => navigate('/#generator')}><Plus /> Create your first QR code</Button>}
        </div>
      ) : (
        <ul className={cn(view === 'grid' ? 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4' : 'divide-y divide-line rounded-xl border border-line bg-surface')}>
          {visible.map((p) => {
            const def = CONTENT_TYPE_MAP[p.contentType];
            const sel = selected.has(p.id);
            const actions = (
              <div className="flex items-center gap-0.5">
                <Tooltip content="Edit"><Link to={`/?project=${p.id}#generator`} aria-label={`Edit ${p.name}`} className="rounded p-1.5 text-muted hover:bg-surface2 hover:text-fg"><Pencil className="h-4 w-4" /></Link></Tooltip>
                <Tooltip content="Duplicate"><button type="button" aria-label={`Duplicate ${p.name}`} className="rounded p-1.5 text-muted hover:bg-surface2 hover:text-fg" onClick={async () => { await duplicateProject(p); toast.success('Duplicated'); void load(); }}><Copy className="h-4 w-4" /></button></Tooltip>
                <Tooltip content="Download PNG"><button type="button" aria-label={`Download ${p.name}`} className="rounded p-1.5 text-muted hover:bg-surface2 hover:text-fg" onClick={() => bulkDownload([p.id])}><Download className="h-4 w-4" /></button></Tooltip>
                <Tooltip content="Delete"><button type="button" aria-label={`Delete ${p.name}`} className="rounded p-1.5 text-muted hover:bg-surface2 hover:text-red-600" onClick={() => remove([p.id])}><Trash2 className="h-4 w-4" /></button></Tooltip>
              </div>
            );
            const fav = (
              <button type="button" aria-label={p.favourite ? 'Remove from favourites' : 'Add to favourites'} aria-pressed={!!p.favourite} onClick={() => update(p, { favourite: !p.favourite })} className="rounded p-1 text-muted hover:text-brand-orange">
                <Heart className={cn('h-4 w-4', p.favourite && 'fill-brand-orange text-brand-orange')} />
              </button>
            );
            const check = (
              <button type="button" role="checkbox" aria-checked={sel} aria-label={`Select ${p.name}`} onClick={() => toggle(p.id)} className="rounded p-1 text-muted hover:text-fg">
                {sel ? <CheckSquare className="h-4 w-4 text-brand-blue" /> : <Square className="h-4 w-4" />}
              </button>
            );
            const thumb = p.thumbnail ? <img src={p.thumbnail} alt="" className="h-full w-full object-contain" loading="lazy" /> : <def.icon className="h-6 w-6 text-muted" aria-hidden />;
            const folderName = folders.find((f) => f.id === p.folderId)?.name;
            return view === 'grid' ? (
              <li key={p.id} className={cn('card-3d card-3d-hover overflow-hidden rounded-2xl', sel && 'border-brand-blue ring-1 ring-brand-blue')}>
                <div className="relative flex aspect-square items-center justify-center bg-surface2/50 p-4">
                  {thumb}
                  <div className="absolute left-1.5 top-1.5 rounded-md bg-surface/90">{check}</div>
                  <div className="absolute right-1.5 top-1.5 rounded-md bg-surface/90">{fav}</div>
                </div>
                <div className="border-t border-line p-3">
                  <p className="truncate text-[13px] font-medium" title={p.name}>{p.name}</p>
                  <p className="truncate text-[11px] text-muted">{def.label}{folderName ? ` · ${folderName}` : ''}</p>
                  <p className="text-[11px] text-muted">Created {fmt(p.createdAt)} · Edited {fmt(p.updatedAt)}</p>
                  <div className="mt-1 -ml-1.5">{actions}</div>
                </div>
              </li>
            ) : (
              <li key={p.id} className={cn('flex items-center gap-3 px-3 py-2.5', sel && 'bg-brand-blue/5')}>
                {check}
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-line bg-white p-0.5">{thumb}</div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium">{p.name}</p>
                  <p className="truncate text-[11px] text-muted">{def.label}{folderName ? ` · ${folderName}` : ''} · Created {fmt(p.createdAt)} · Edited {fmt(p.updatedAt)}</p>
                </div>
                {fav}
                {actions}
              </li>
            );
          })}
        </ul>
      )}

      <section className="card-3d mt-12 rounded-2xl p-5" aria-labelledby="data-h">
        <h2 id="data-h" className="text-[15px] font-semibold">Local data</h2>
        <p className="mt-1 text-sm text-muted">Back up, restore or permanently delete everything Qreate stores in this browser.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => restoreRef.current?.click()}><FolderInput /> Restore from backup</Button>
          <Button variant="danger" onClick={() => setConfirm({ title: 'Clear all local data?', body: 'Deletes all projects, folders, templates, recent logos, scan history, the current draft and preferences from this browser. Export a backup first if you need it.', danger: true, action: async () => { await db.clearAll(); clearPrefs(); toast.success('All local data cleared'); void load(); } })}><Trash2 /> Clear local storage</Button>
        </div>
      </section>

      <Dialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)} title={confirm?.title ?? ''} description={confirm?.body}
        footer={<><Button variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button><Button variant={confirm?.danger ? 'danger' : 'primary'} onClick={async () => { await confirm?.action(); setConfirm(null); }}>Confirm</Button></>} />
      <Dialog open={folderOpen} onOpenChange={setFolderOpen} title="New folder"
        footer={<><Button variant="ghost" onClick={() => setFolderOpen(false)}>Cancel</Button><Button disabled={!folderName.trim()} onClick={async () => { await db.put<Folder>('folders', { id: uid(), name: folderName.trim(), createdAt: Date.now() }); setFolderOpen(false); void load(); }}>Create</Button></>}>
        <Input autoFocus aria-label="Folder name" value={folderName} maxLength={60} onChange={(e) => setFolderName(e.target.value)} placeholder="e.g. Restaurant tables" />
      </Dialog>
    </div>
  );
}
