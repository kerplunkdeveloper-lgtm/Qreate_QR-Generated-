import { useMemo, useState } from 'react';
import { Columns2, Expand, Maximize, Minus, Plus, ShieldCheck } from 'lucide-react';
import { useGenerator } from '@/features/qr-generator/GeneratorContext';
import { useEditor } from '@/stores/editorStore';
import { useExport } from '@/stores/exportStore';
import { CONTENT_TYPE_MAP } from '@/constants/contentTypes';
import { svgToDataUrl } from '@/lib/qr-renderer/svg';
import { renderQr } from '@/lib/qr-engine';
import { Button } from '@/components/ui/button';
import { Dialog, Notice, Tooltip } from '@/components/ui/overlay';
import { Segmented } from '@/components/ui/form';
import { StatusBadge } from './StatusBadge';
import { cn } from '@/utils/cn';

type PreviewBg = 'checker' | 'light' | 'dark';

const BG: Record<PreviewBg, string> = { checker: 'checkerboard', light: 'bg-white', dark: 'bg-slate-900' };

function QrImage({ src, alt, zoom, bg, className }: { src: string; alt: string; zoom: number; bg: PreviewBg; className?: string }) {
  return (
    <div className={cn('flex items-center justify-center overflow-auto rounded-lg border border-line', BG[bg], className)}>
      <img src={src} alt={alt} draggable={false} style={{ width: `${zoom * 100}%`, maxWidth: zoom <= 1 ? '100%' : 'none' }} className="select-none transition-[width] duration-150" />
    </div>
  );
}

function Placeholder({ text }: { text: string }) {
  return (
    <div className="flex aspect-square w-full flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-line bg-surface2/50 p-6 text-center">
      <svg viewBox="0 0 24 24" className="h-10 w-10 text-muted/50" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3M21 14v7h-7" /></svg>
      <p className="max-w-[220px] text-[13px] text-muted">{text}</p>
    </div>
  );
}

export function PreviewPanel({ compact = false }: { compact?: boolean }) {
  const g = useGenerator();
  const contentType = useEditor((s) => s.contentType);
  const setDesign = useEditor((s) => s.setDesign);
  const compareSnapshot = useEditor((s) => s.compareSnapshot);
  const setCompare = useEditor((s) => s.setCompare);
  const size = useExport((s) => s.options.size);
  const [zoom, setZoom] = useState(1);
  const [bg, setBg] = useState<PreviewBg>('checker');
  const [full, setFull] = useState(false);

  const src = useMemo(() => (g.rendered ? svgToDataUrl(g.rendered.svg) : null), [g.rendered]);
  const compareSrc = useMemo(() => {
    if (!compareSnapshot || !g.payload) return null;
    try { return svgToDataUrl(renderQr(g.payload, compareSnapshot, { width: 600, idPrefix: 'cmp' }).svg); } catch { return null; }
  }, [compareSnapshot, g.payload]);

  const placeholderText = g.status === 'empty'
    ? 'Enter your content to generate a QR code.'
    : g.status === 'capacity' ? g.capacityError ?? 'Content too long.' : g.error?.message ?? 'Fix the highlighted field to continue.';
  const m = g.rendered?.matrix;
  const def = CONTENT_TYPE_MAP[contentType];
  const aspect = g.rendered ? g.rendered.scene.height / g.rendered.scene.width : 1;

  return (
    <section aria-label="QR code preview" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <StatusBadge status={g.status} />
        <div className="flex items-center gap-0.5">
          <Tooltip content="Zoom out"><Button variant="ghost" size="icon-sm" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))} disabled={!src}><Minus /></Button></Tooltip>
          <span className="w-10 text-center text-xs tabular text-muted">{Math.round(zoom * 100)}%</span>
          <Tooltip content="Zoom in"><Button variant="ghost" size="icon-sm" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))} disabled={!src}><Plus /></Button></Tooltip>
          <Tooltip content="Fit to container"><Button variant="ghost" size="icon-sm" aria-label="Fit to container" onClick={() => setZoom(1)} disabled={!src}><Maximize /></Button></Tooltip>
          <Tooltip content="Full-screen preview"><Button variant="ghost" size="icon-sm" aria-label="Full-screen preview" onClick={() => setFull(true)} disabled={!src}><Expand /></Button></Tooltip>
        </div>
      </div>

      {compareSrc && src ? (
        <div className="grid grid-cols-2 gap-2">
          <figure><QrImage src={compareSrc} alt="Design before changes" zoom={1} bg={bg} className="aspect-square p-2" /><figcaption className="mt-1 text-center text-[11px] text-muted">Before</figcaption></figure>
          <figure><QrImage src={src} alt="Current design" zoom={1} bg={bg} className="aspect-square p-2" /><figcaption className="mt-1 text-center text-[11px] text-muted">After</figcaption></figure>
        </div>
      ) : src ? (
        <QrImage src={src} alt={`QR code for ${def.label}`} zoom={zoom} bg={bg} className={cn('p-4', compact ? 'max-h-[320px]' : 'max-h-[400px]')} />
      ) : (
        <Placeholder text={placeholderText} />
      )}

      <div className="flex items-center gap-2">
        <div className="flex-1">
          <Segmented label="Preview background" size="sm" value={bg} onChange={setBg} options={[{ value: 'checker', label: 'Transparent' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
        </div>
        <Tooltip content="Compare with the original design">
          <Button variant={compareSnapshot ? 'secondary' : 'ghost'} size="icon-sm" aria-pressed={!!compareSnapshot} aria-label="Before and after comparison" onClick={() => setCompare(!compareSnapshot)} disabled={!src}><Columns2 /></Button>
        </Tooltip>
      </div>

      {(g.status === 'failed' || g.status === 'contrast') && g.saferDesign && (
        <Notice kind={g.status === 'failed' ? 'error' : 'warning'}>
          {g.status === 'failed'
            ? 'This design could not be decoded by our scanner. Some phones may also fail to read it.'
            : g.contrast.messages[0]}
          <Button size="sm" variant="outline" className="mt-2 w-full" onClick={() => setDesign(g.saferDesign!)}><ShieldCheck /> Apply safer settings</Button>
        </Notice>
      )}

      <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-lg bg-surface2/60 px-3 py-2.5 text-xs">
        <dt className="text-muted">Content type</dt><dd className="text-right font-medium">{def.label}</dd>
        <dt className="text-muted">Encoded size</dt><dd className="text-right font-medium tabular">{g.payload ? `${[...g.payload].length} chars · ${g.bytes} B` : '—'}</dd>
        <dt className="text-muted">QR version</dt><dd className="text-right font-medium tabular">{m ? `${m.version} (${m.size}×${m.size})` : '—'}</dd>
        <dt className="text-muted">Error correction</dt><dd className="text-right font-medium">{m?.ecl ?? g.design.errorCorrection}</dd>
        <dt className="text-muted">Output size</dt><dd className="text-right font-medium tabular">{size} × {Math.round(size * aspect)} px</dd>
      </dl>

      <Dialog open={full} onOpenChange={setFull} title="Full-screen preview" className="max-w-3xl">
        {src && <FullPreview src={src} />}
      </Dialog>
    </section>
  );
}

function FullPreview({ src }: { src: string }) {
  const [bg, setBg] = useState<PreviewBg>('light');
  return (
    <div className="space-y-3">
      <Segmented label="Preview background" size="sm" value={bg} onChange={setBg} options={[{ value: 'checker', label: 'Transparent' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
      <QrImage src={src} alt="QR code full-screen preview" zoom={1} bg={bg} className="max-h-[70vh] p-6" />
    </div>
  );
}
