import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Heart, Search, Trash2, Undo2 } from 'lucide-react';
import { TEMPLATES, TEMPLATE_CATEGORIES, applyTemplate, type TemplateSpec } from '@/constants/templates';
import { DEFAULT_DESIGN, cloneDesign } from '@/constants/design';
import { useEditor } from '@/stores/editorStore';
import { toast } from '@/stores/uiStore';
import { renderQr } from '@/lib/qr-engine';
import { svgToDataUrl } from '@/lib/qr-renderer/svg';
import { buildPayload } from '@/lib/qr-encoder/payloads';
import { db } from '@/lib/storage/db';
import { parseDesign } from '@/lib/storage/schema';
import { readPref, writePref } from '@/lib/storage/prefs';
import type { StoredTemplate } from '@/features/qr-generator/useEditorActions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/form';
import { cn } from '@/utils/cn';

const FALLBACK_PAYLOAD = 'https://qreate.app';

function useInView<T extends Element>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (seen || !ref.current) return;
    if (!('IntersectionObserver' in window)) { setSeen(true); return; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setSeen(true); io.disconnect(); } }, { rootMargin: '200px' });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [seen]);
  return { ref, seen };
}

function TemplatePreview({ t, payload }: { t: TemplateSpec; payload: string }) {
  const { ref, seen } = useInView<HTMLDivElement>();
  const src = useMemo(() => {
    if (!seen) return null;
    try {
      return svgToDataUrl(renderQr(payload, applyTemplate(cloneDesign(DEFAULT_DESIGN), t), { width: 320, idPrefix: `t${t.id}` }).svg);
    } catch {
      return svgToDataUrl(renderQr(FALLBACK_PAYLOAD, applyTemplate(cloneDesign(DEFAULT_DESIGN), t), { width: 320, idPrefix: `t${t.id}` }).svg);
    }
  }, [seen, t, payload]);
  return (
    <div ref={ref} className="flex aspect-square items-center justify-center bg-surface2/50 p-3">
      {src ? <img src={src} alt={`${t.name} template preview`} className="max-h-full max-w-full" loading="lazy" /> : <div className="h-3/4 w-3/4 animate-pulse rounded-md bg-line/60" aria-hidden />}
    </div>
  );
}

export function TemplateGallery({ onApplied, compact }: { onApplied?: () => void; compact?: boolean }) {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<string>('All');
  const [favs, setFavs] = useState<string[]>(() => readPref<string[]>('favouriteTemplates', []));
  const [custom, setCustom] = useState<TemplateSpec[]>([]);
  const [applied, setApplied] = useState<string | null>(null);
  const contentType = useEditor((s) => s.contentType);
  const values = useEditor((s) => s.valuesByType[s.contentType]);
  const apply = useEditor((s) => s.applyTemplate);
  const resetAll = useEditor((s) => s.resetAll);

  const payload = useMemo(() => {
    const r = buildPayload(contentType, values ?? {});
    return r.ok && r.payload.length < 600 ? r.payload : FALLBACK_PAYLOAD;
  }, [contentType, values]);

  const loadCustom = () => db.getAll<StoredTemplate>('templates').then((ts) => setCustom(ts.sort((a, b) => b.createdAt - a.createdAt).flatMap((t) => {
    try {
      const design = parseDesign(t.design);
      return [{ id: t.id, name: t.name, category: 'Custom' as const, body: design.body, fg: design.foreground, eyeFrame: design.eyes[0].frameShape, eyeCenter: design.eyes[0].centerShape, design }];
    } catch { return []; }
  }))).catch(() => setCustom([]));
  useEffect(() => { void loadCustom(); }, []);

  const toggleFav = (id: string) => {
    const next = favs.includes(id) ? favs.filter((f) => f !== id) : [...favs, id];
    setFavs(next);
    writePref('favouriteTemplates', next);
  };

  const all = [...custom, ...TEMPLATES];
  const q = query.trim().toLowerCase();
  const list = all.filter((t) =>
    (cat === 'All' || (cat === 'Favourites' ? favs.includes(t.id) : t.category === cat)) &&
    (!q || t.name.toLowerCase().includes(q) || t.category.toLowerCase().includes(q) || t.body.includes(q)));

  const cats = ['All', 'Favourites', ...(custom.length ? ['Custom'] : []), ...TEMPLATE_CATEGORIES];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search templates" aria-label="Search templates" className="pl-8" />
        </div>
        <Button variant="ghost" size="sm" onClick={() => { resetAll(); setApplied(null); toast.info('Design reset to default'); }}><Undo2 /> Reset template</Button>
      </div>
      <div className="scrollbar-none -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Template categories">
        {cats.map((c) => (
          <button key={c} role="tab" aria-selected={cat === c} type="button" onClick={() => setCat(c)}
            className={cn('h-8 shrink-0 rounded-full border px-3 text-[13px] font-medium transition-colors', cat === c ? 'border-yellow-400 bg-gradient-to-r from-yellow-300 to-amber-400 font-semibold text-[#001487]' : 'border-line bg-surface text-muted hover:text-fg')}>
            {c}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line py-14 text-center text-sm text-muted">
          {cat === 'Favourites' ? 'No favourites yet — tap the heart on a template to save it here.' : 'No templates match your search.'}
        </div>
      ) : (
        <ul className={cn('grid gap-3', compact ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5' : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6')}>
          {list.map((t) => (
            <li key={t.id} className="card-3d card-3d-hover group overflow-hidden rounded-2xl">
              <TemplatePreview t={t} payload={payload} />
              <div className="flex items-center gap-1 border-t border-line px-2.5 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium">{t.name}</p>
                  <p className="truncate text-[11px] text-muted">{t.category}</p>
                </div>
                <button type="button" onClick={() => toggleFav(t.id)} aria-pressed={favs.includes(t.id)} aria-label={favs.includes(t.id) ? `Remove ${t.name} from favourites` : `Add ${t.name} to favourites`} className="rounded p-1 text-muted hover:text-brand-orange">
                  <Heart className={cn('h-4 w-4', favs.includes(t.id) && 'fill-brand-orange text-brand-orange')} />
                </button>
                {t.category === 'Custom' && (
                  <button type="button" aria-label={`Delete ${t.name}`} className="rounded p-1 text-muted hover:text-red-600" onClick={async () => { await db.delete('templates', t.id); void loadCustom(); toast.success('Template deleted'); }}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className="px-2.5 pb-2.5">
                <Button size="sm" variant={applied === t.id ? 'secondary' : 'primary'} className="w-full" onClick={() => { apply(t); setApplied(t.id); toast.success(`Applied “${t.name}”`, 'Your content was kept.'); onApplied?.(); }}>
                  {applied === t.id ? <><Check /> Applied</> : 'Apply'}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
