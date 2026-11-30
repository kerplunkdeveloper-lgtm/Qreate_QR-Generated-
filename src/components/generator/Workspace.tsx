import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Blend, BookmarkPlus, Copy, Download, Eye, Frame, Grid3X3, Image as ImageIcon, LayoutTemplate, Loader2, Redo2, RotateCcw, Save,
  ScanLine, Settings2, Shuffle, SquareDot, Undo2,
} from 'lucide-react';
import { GeneratorProvider, useGenerator } from '@/features/qr-generator/GeneratorContext';
import { useEditorActions, defaultProjectName } from '@/features/qr-generator/useEditorActions';
import { useEditor, type DesignSection } from '@/stores/editorStore';
import { useDownload, ExportPanel } from '@/components/export/ExportPanel';
import { PreviewPanel } from '@/components/preview/PreviewPanel';
import { StatusBadge } from '@/components/preview/StatusBadge';
import { ContentForm } from './ContentForm';
import { TypeChips, TypeSidebar } from './TypeSelector';
import { ColorPanel } from '@/components/customization/ColorPanel';
import { BodyPanel, EyesPanel } from '@/components/customization/ShapePanels';
import { LogoPanel } from '@/components/customization/LogoPanel';
import { FramePanel } from '@/components/customization/FramePanel';
import { AdvancedPanel } from '@/components/customization/AdvancedPanel';
import { QualityPanel } from '@/components/customization/QualityPanel';
import { TemplateGallery } from '@/components/templates/TemplateGallery';
import { Accordion, AccordionItem, Dialog, Tooltip } from '@/components/ui/overlay';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/form';
import { CONTENT_TYPE_MAP } from '@/constants/contentTypes';
import { db } from '@/lib/storage/db';
import { parseDesign } from '@/lib/storage/schema';
import { hasPersistedWifiPassword, sanitizeValuesForStorage } from '@/lib/storage/sanitize';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { toast } from '@/stores/uiStore';
import type { ContentTypeId, ContentValues, QrProject } from '@/types/qr';

interface Draft { id: 'draft'; contentType: ContentTypeId; values: ContentValues; design: unknown; projectId: string | null; projectName: string; at: number }

let draftRestored = false;

/** Restores the auto-saved draft (or a project from ?project=) and keeps the draft updated. */
function useDraftPersistence(initialType?: ContentTypeId) {
  const [params, setParams] = useSearchParams();
  const ready = useRef(false);
  useEffect(() => {
    const projectId = params.get('project');
    (async () => {
      try {
        if (projectId) {
          const p = await db.get<QrProject>('projects', projectId);
          if (p) {
            const safeValues = sanitizeValuesForStorage(p.contentType, p.values);
            if (hasPersistedWifiPassword(p.contentType, p.values) || (p.contentType === 'wifi' && p.thumbnail)) {
              await db.put<QrProject>('projects', { ...p, values: safeValues, thumbnail: p.contentType === 'wifi' ? undefined : p.thumbnail }).catch(() => undefined);
            }
            useEditor.getState().loadProject({ ...p, values: safeValues, design: parseDesign(p.design) });
            params.delete('project');
            setParams(params, { replace: true });
          } else toast.error('Project not found', 'It may have been deleted.');
        } else if (!draftRestored) {
          const d = await db.get<Draft>('kv', 'draft');
          if (d) {
            const sanitizedValues = sanitizeValuesForStorage(d.contentType, d.values);
            if (hasPersistedWifiPassword(d.contentType, d.values)) {
              // Scrub any Wi-Fi password that may have been persisted by an earlier version.
              await db.put<Draft>('kv', { ...d, values: sanitizedValues }).catch(() => undefined);
            }
            useEditor.getState().restoreDraft({ ...d, values: sanitizedValues, design: parseDesign(d.design) });
          }
        }
      } catch { /* a corrupt draft is ignored */ }
      draftRestored = true;
      if (initialType && useEditor.getState().contentType !== initialType) {
        useEditor.getState().setContentType(initialType);
        useEditor.setState({ past: [], future: [] });
      }
      ready.current = true;
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialType]);

  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const unsub = useEditor.subscribe((s, prev) => {
      if (!ready.current || (s.design === prev.design && s.valuesByType === prev.valuesByType && s.contentType === prev.contentType && s.projectName === prev.projectName)) return;
      clearTimeout(t);
      t = setTimeout(() => {
        const st = useEditor.getState();
        db.put<Draft>('kv', {
          id: 'draft',
          contentType: st.contentType,
          values: sanitizeValuesForStorage(st.contentType, st.values()),
          design: st.design,
          projectId: st.projectId,
          projectName: st.projectName,
          at: Date.now(),
        }).catch(() => undefined);
      }, 800);
    });
    return () => { clearTimeout(t); unsub(); };
  }, []);
}

function isEditable(el: EventTarget | null) {
  const n = el as HTMLElement | null;
  return !!n && (n.tagName === 'INPUT' || n.tagName === 'TEXTAREA' || n.tagName === 'SELECT' || n.isContentEditable);
}

function useShortcuts(onSave: () => void, onDuplicate: () => void) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const k = e.key.toLowerCase();
      // Inside text fields, leave native text undo/redo alone.
      if ((k === 'z' || k === 'y') && isEditable(e.target)) return;
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); useEditor.getState().undo(); }
      else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); useEditor.getState().redo(); }
      else if (k === 's') { e.preventDefault(); onSave(); }
      else if (k === 'd') { e.preventDefault(); onDuplicate(); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onSave, onDuplicate]);
}

function Toolbar({ onSave, onTemplate, onSaveTemplate }: { onSave: () => void; onTemplate: () => void; onSaveTemplate: () => void }) {
  const canUndo = useEditor((s) => s.past.length > 0);
  const canRedo = useEditor((s) => s.future.length > 0);
  const dirty = useEditor((s) => s.dirty);
  const projectId = useEditor((s) => s.projectId);
  const name = useEditor((s) => s.projectName);
  const setName = useEditor((s) => s.setProjectName);
  const { undo, redo, randomize, resetAll } = useEditor.getState();
  const { duplicate } = useEditorActions();
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
  const m = mac ? '⌘' : 'Ctrl+';

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-line/80 bg-surface2/40 px-4 py-2.5 sm:px-5">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={defaultProjectName()}
          aria-label="Project name"
          maxLength={120}
          className="h-8 min-w-0 flex-1 rounded-md bg-transparent px-1.5 font-heading text-[14px] font-semibold outline-none placeholder:text-muted/80 hover:bg-surface2 focus:bg-surface2"
        />
        {dirty && <span className="flex shrink-0 items-center gap-1 text-[11px] text-muted" title="Unsaved changes — a draft is auto-saved in this browser"><span className="h-1.5 w-1.5 rounded-full bg-brand-orange" aria-hidden />{projectId ? 'Unsaved' : 'Draft'}</span>}
      </div>
      <div className="flex items-center gap-0.5">
        <Tooltip content={`Undo (${m}Z)`}><Button variant="ghost" size="icon-sm" aria-label="Undo" onClick={undo} disabled={!canUndo}><Undo2 /></Button></Tooltip>
        <Tooltip content={`Redo (${m}Shift+Z)`}><Button variant="ghost" size="icon-sm" aria-label="Redo" onClick={redo} disabled={!canRedo}><Redo2 /></Button></Tooltip>
        <span className="mx-1 h-5 w-px bg-line" aria-hidden />
        <Tooltip content="Templates"><Button variant="ghost" size="icon-sm" aria-label="Open templates" onClick={onTemplate}><LayoutTemplate /></Button></Tooltip>
        <Tooltip content="Randomize design"><Button variant="ghost" size="icon-sm" aria-label="Randomize design" onClick={randomize}><Shuffle /></Button></Tooltip>
        <Tooltip content="Reset all customization"><Button variant="ghost" size="icon-sm" aria-label="Reset all customization" onClick={resetAll}><RotateCcw /></Button></Tooltip>
        <Tooltip content="Save as template"><Button variant="ghost" size="icon-sm" aria-label="Save as template" onClick={onSaveTemplate}><BookmarkPlus /></Button></Tooltip>
        <Tooltip content={`Duplicate (${m}D)`}><Button variant="ghost" size="icon-sm" aria-label="Duplicate design" onClick={duplicate}><Copy /></Button></Tooltip>
        <Tooltip content={`Save locally (${m}S)`}><Button variant="outline" size="sm" onClick={onSave} className="ml-1"><Save /> Save</Button></Tooltip>
      </div>
    </div>
  );
}

function SectionReset({ section }: { section: DesignSection }) {
  const reset = useEditor((s) => s.resetSection);
  return (
    <Tooltip content="Reset this section">
      <button type="button" onClick={() => reset(section)} aria-label={`Reset ${section}`} className="rounded p-1.5 text-muted hover:bg-surface2 hover:text-fg"><RotateCcw className="h-3.5 w-3.5" /></button>
    </Tooltip>
  );
}

function MobileBar() {
  const { status } = useGenerator();
  const { run, busy, disabled } = useDownload();
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-4 py-2.5 backdrop-blur md:hidden" style={{ paddingBottom: 'max(0.625rem, env(safe-area-inset-bottom))' }}>
      <div className="flex items-center gap-2">
        <StatusBadge status={status} className="min-w-0 truncate" />
        <Button variant="outline" size="sm" className="ml-auto" onClick={() => document.getElementById('preview-export')?.scrollIntoView({ behavior: 'smooth' })}><Eye /> Preview</Button>
        <Button variant="accent" size="sm" onClick={run} disabled={disabled || busy}>{busy ? <Loader2 className="animate-spin" /> : <Download />} Download</Button>
      </div>
    </div>
  );
}

function PreviewAndExport({ compact }: { compact?: boolean }) {
  return (
    <div className="space-y-5">
      <PreviewPanel compact={compact} />
      <div className="border-t border-line pt-5"><ExportPanel /></div>
    </div>
  );
}

function WorkspaceInner({ heading }: { heading?: string }) {
  const contentType = useEditor((s) => s.contentType);
  const def = CONTENT_TYPE_MAP[contentType];
  const wide = useMediaQuery('(min-width: 1024px)');
  const { save, saveAsTemplate, duplicate } = useEditorActions();
  const [saveOpen, setSaveOpen] = useState(false);
  const [tplOpen, setTplOpen] = useState(false);
  const [saveTplOpen, setSaveTplOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState('');

  const requestSave = () => {
    const s = useEditor.getState();
    if (s.projectId) void save();
    else { setNameDraft(s.projectName || defaultProjectName()); setSaveOpen(true); }
  };
  useShortcuts(requestSave, () => void duplicate());

  return (
    <div className="flex gap-4 xl:gap-5">
      <TypeSidebar />
      <div className="grid min-w-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_340px] xl:gap-5">
        <div className="min-w-0 space-y-4">
          <TypeChips />
          <div className="card-3d overflow-hidden rounded-2xl">
            <Toolbar onSave={requestSave} onTemplate={() => setTplOpen(true)} onSaveTemplate={() => { setNameDraft(''); setSaveTplOpen(true); }} />
            <div className="px-4 py-5 sm:px-5">
              <div className="mb-4 flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-blue/10 text-brand-blue dark:text-[#8FA9FF]"><def.icon className="h-4 w-4" aria-hidden /></span>
                <div>
                  <h2 className="text-[15px] font-semibold">{heading ?? def.label}</h2>
                  <p className="text-xs text-muted">{def.seo.intro}</p>
                </div>
              </div>
              <ContentForm />
            </div>
          </div>

          <div className="card-3d rounded-2xl px-4 sm:px-5">
            <Accordion defaultValue={['colors', 'body']}>
              <AccordionItem value="colors" title="Colours" icon={<Blend />} actions={<SectionReset section="colors" />}><ColorPanel /></AccordionItem>
              <AccordionItem value="body" title="Body pattern" icon={<Grid3X3 />} actions={<SectionReset section="body" />}><BodyPanel /></AccordionItem>
              <AccordionItem value="eyes" title="Eyes (finder patterns)" icon={<SquareDot />} actions={<SectionReset section="eyes" />}><EyesPanel /></AccordionItem>
              <AccordionItem value="logo" title="Logo" icon={<ImageIcon />} actions={<SectionReset section="logo" />}><LogoPanel /></AccordionItem>
              <AccordionItem value="frame" title="Frame & call to action" icon={<Frame />} actions={<SectionReset section="frame" />}><FramePanel /></AccordionItem>
              <AccordionItem value="advanced" title="Advanced settings" icon={<Settings2 />} actions={<SectionReset section="advanced" />}><AdvancedPanel /></AccordionItem>
              <AccordionItem value="quality" title="Print & scan quality" icon={<ScanLine />}><QualityPanel /></AccordionItem>
            </Accordion>
          </div>

          {!wide && (
            <div id="preview-export" className="card-3d scroll-mt-20 rounded-2xl p-4 sm:p-5">
              <PreviewAndExport compact />
            </div>
          )}
        </div>

        {wide && (
          <aside aria-label="Preview and export">
            <div className="glass-sidebar sticky top-[92px] max-h-[calc(100vh-108px)] overflow-y-auto scroll-thin rounded-2xl p-4">
              <PreviewAndExport />
            </div>
          </aside>
        )}
      </div>
      <MobileBar />

      <Dialog open={saveOpen} onOpenChange={setSaveOpen} title="Save to My QR Codes" description="Projects are saved in this browser only and are not synced across devices."
        footer={<><Button variant="ghost" onClick={() => setSaveOpen(false)}>Cancel</Button><Button onClick={async () => { if (await save(nameDraft)) setSaveOpen(false); }}>Save project</Button></>}>
        <form onSubmit={async (e) => { e.preventDefault(); if (await save(nameDraft)) setSaveOpen(false); }}>
          <Label htmlFor="save-name">Project name</Label>
          <Input id="save-name" autoFocus value={nameDraft} maxLength={120} onChange={(e) => setNameDraft(e.target.value)} />
        </form>
      </Dialog>

      <Dialog open={saveTplOpen} onOpenChange={setSaveTplOpen} title="Save as template" description="Saves the current design (not the content) as a reusable custom template."
        footer={<><Button variant="ghost" onClick={() => setSaveTplOpen(false)}>Cancel</Button><Button onClick={async () => { await saveAsTemplate(nameDraft); setSaveTplOpen(false); }}>Save template</Button></>}>
        <form onSubmit={async (e) => { e.preventDefault(); await saveAsTemplate(nameDraft); setSaveTplOpen(false); }}>
          <Label htmlFor="tpl-name">Template name</Label>
          <Input id="tpl-name" autoFocus value={nameDraft} maxLength={60} placeholder="My brand style" onChange={(e) => setNameDraft(e.target.value)} />
        </form>
      </Dialog>

      <Dialog open={tplOpen} onOpenChange={setTplOpen} title="Templates" description="Applying a template changes the design only — your content is kept." className="max-w-5xl">
        <TemplateGallery onApplied={() => setTplOpen(false)} compact />
      </Dialog>
    </div>
  );
}

export function Workspace({ initialType, heading }: { initialType?: ContentTypeId; heading?: string }) {
  useDraftPersistence(initialType);
  return (
    <GeneratorProvider>
      <WorkspaceInner heading={heading} />
    </GeneratorProvider>
  );
}
