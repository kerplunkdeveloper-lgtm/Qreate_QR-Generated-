import { useRef, useState } from 'react';
import { ClipboardCopy, Code2, Download, FileJson, FileUp, Loader2, Share2, Text } from 'lucide-react';
import { useGenerator } from '@/features/qr-generator/GeneratorContext';
import { useEditorActions, defaultProjectName } from '@/features/qr-generator/useEditorActions';
import { useExport } from '@/stores/exportStore';
import { useEditor } from '@/stores/editorStore';
import { toast } from '@/stores/uiStore';
import { RESOLUTIONS } from '@/constants/design';
import { exportQr, exportSvgString, sanitizeFilename, type ExportFormat } from '@/lib/export-engine';
import { verifyExport } from '@/lib/export-engine/verify';
import { copyText, downloadBlob } from '@/utils/download';
import { Button } from '@/components/ui/button';
import { Input, Label, Segmented, Select, Slider, Switch } from '@/components/ui/form';
import { Notice, Tooltip } from '@/components/ui/overlay';
import { cn } from '@/utils/cn';

const FORMATS: { value: ExportFormat; label: string }[] = [
  { value: 'png', label: 'PNG' }, { value: 'jpeg', label: 'JPG' }, { value: 'webp', label: 'WebP' },
  { value: 'svg', label: 'SVG' }, { value: 'pdf', label: 'PDF' }, { value: 'eps', label: 'EPS' },
];

export function useDownload() {
  const g = useGenerator();
  const o = useExport((s) => s.options);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (!g.payload || !g.rendered) {
      toast.warning('Nothing to download yet', g.error?.message ?? g.capacityError ?? 'Enter content first.');
      return;
    }
    setBusy(true);
    try {
      const filename = o.filename === 'qreate-qr' ? sanitizeFilename(useEditor.getState().projectName || defaultProjectName()) : o.filename;
      const r = await exportQr(g.payload, g.design, { ...o, filename });
      downloadBlob(r.blob, r.filename);
      for (const w of r.warnings) toast.warning('Export note', w);
      const check = await verifyExport(r.blob, o.format, g.payload);
      if (check.ok) toast.success(`Downloaded ${r.filename}`, check.message);
      else toast.error(`Downloaded ${r.filename} — check failed`, check.message);
    } catch (e) {
      toast.error('Export failed', e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  };
  return { run, busy, disabled: !g.payload || !g.rendered };
}

export function ExportPanel() {
  const g = useGenerator();
  const { options: o, set, setPdf } = useExport();
  const { run, busy, disabled } = useDownload();
  const { exportConfig, importConfig } = useEditorActions();
  const importRef = useRef<HTMLInputElement>(null);
  const raster = o.format === 'png' || o.format === 'jpeg' || o.format === 'webp';
  const hasLogo = !!g.design.logo.src;
  const canShare = typeof navigator !== 'undefined' && 'share' in navigator && 'canShare' in navigator;

  const copyImage = async () => {
    if (!g.payload) return;
    try {
      if (!('ClipboardItem' in window) || !navigator.clipboard?.write) throw new Error('Your browser does not support copying images.');
      const r = await exportQr(g.payload, g.design, { ...o, format: 'png', size: Math.min(o.size, 2048), dpi: null });
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': r.blob })]);
      toast.success('QR image copied to clipboard');
    } catch (e) {
      toast.error('Copy failed', e instanceof Error ? e.message : undefined);
    }
  };
  const copySvg = async () => {
    if (!g.payload) return;
    try {
      await copyText(exportSvgString(g.payload, g.design, { ...o, format: 'svg' }));
      toast.success('SVG source copied');
    } catch (e) { toast.error('Copy failed', e instanceof Error ? e.message : undefined); }
  };
  const copyContent = async () => {
    if (!g.payload) return;
    try { await copyText(g.payload); toast.success('Encoded content copied'); } catch (e) { toast.error('Copy failed', e instanceof Error ? e.message : undefined); }
  };
  const share = async () => {
    if (!g.payload) return;
    try {
      const r = await exportQr(g.payload, g.design, { ...o, format: 'png', size: 1024, dpi: null });
      const file = new File([r.blob], r.filename, { type: 'image/png' });
      if (!navigator.canShare?.({ files: [file] })) throw new Error('Sharing files is not supported on this device.');
      await navigator.share({ files: [file], title: 'QR code made with Qreate' });
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      toast.error('Share failed', e instanceof Error ? e.message : undefined);
    }
  };

  return (
    <section aria-label="Download options" className="space-y-4">
      <div>
        <Label>Format</Label>
        <div className="grid grid-cols-6 gap-1 rounded-lg bg-surface2 p-1" role="radiogroup" aria-label="Export format">
          {FORMATS.map((f) => (
            <button key={f.value} type="button" role="radio" aria-checked={o.format === f.value} onClick={() => set({ format: f.value })}
              className={cn('h-8 rounded-md text-xs font-semibold transition-colors', o.format === f.value ? 'bg-surface text-brand-blue shadow-soft' : 'text-muted hover:text-fg')}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {(raster || o.format === 'svg') && (
        <div>
          <Label htmlFor="exp-size" hint="px">{raster ? 'Resolution' : 'SVG width attribute'}</Label>
          <div className="mb-2 flex flex-wrap gap-1">
            {RESOLUTIONS.map((r) => (
              <button key={r} type="button" onClick={() => set({ size: r })} aria-pressed={o.size === r}
                className={cn('h-7 rounded-md border px-2 text-[11px] font-medium tabular', o.size === r ? 'border-brand-blue bg-brand-blue/10 text-brand-blue' : 'border-line text-muted hover:text-fg')}>
                {r}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <input type="range" className="range flex-1" min={128} max={8192} step={16} value={o.size} aria-label="Resolution slider" onChange={(e) => set({ size: Number(e.target.value) })} />
            <Input id="exp-size" type="number" min={64} max={8192} value={o.size} className="w-24 tabular"
              onChange={(e) => set({ size: Math.max(64, Math.min(8192, Number(e.target.value) || 64)) })} />
          </div>
        </div>
      )}

      <div>
        <Label htmlFor="exp-name">File name</Label>
        <Input id="exp-name" value={o.filename} onChange={(e) => set({ filename: e.target.value })} placeholder="qreate-qr" maxLength={80} />
      </div>

      <div>
        <Label>Background</Label>
        <Segmented label="Export background" size="sm" value={o.background} onChange={(v) => set({ background: v })}
          options={[{ value: 'design', label: 'As designed' }, { value: 'white', label: 'White' }, { value: 'transparent', label: 'Transparent', title: o.format === 'jpeg' ? 'JPEG has no transparency' : undefined }]} />
      </div>

      <div className="space-y-0.5">
        <Switch id="exp-frame" label="Include frame" checked={o.includeFrame} onCheckedChange={(v) => set({ includeFrame: v })} disabled={g.design.frame.layout === 'none'} />
        <Switch id="exp-logo" label="Include logo" checked={o.includeLogo} onCheckedChange={(v) => set({ includeLogo: v })} disabled={!hasLogo} />
      </div>

      {(o.format === 'jpeg' || o.format === 'webp') && (
        <Slider id="exp-q" label="Quality" min={0.5} max={1} step={0.01} value={o.quality} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => set({ quality: v })} />
      )}
      {(o.format === 'png' || o.format === 'jpeg') && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="exp-dpi">DPI metadata</Label>
            <Select id="exp-dpi" value={o.dpi ?? 0} onChange={(e) => set({ dpi: Number(e.target.value) || null })}>
              <option value={0}>None</option><option value={72}>72</option><option value={150}>150</option><option value={300}>300</option><option value={600}>600</option>
            </Select>
          </div>
          <div className="text-xs text-muted">
            <span className="mb-1.5 block text-[13px] font-medium text-fg">Print size</span>
            {o.dpi ? `${((o.size / o.dpi) * 25.4).toFixed(1)} mm at ${o.dpi} DPI` : 'Set DPI to see print size'}
          </div>
        </div>
      )}
      {(o.format === 'eps' || (o.format === 'pdf' && o.pdf.page === 'fit')) && (
        <Slider id="exp-mm" label="Print width" min={15} max={500} value={o.printSizeMm} format={(v) => `${v} mm`} onChange={(v) => set({ printSizeMm: v })} />
      )}

      {o.format === 'pdf' && (
        <div className="space-y-3 rounded-lg border border-line p-3">
          <div>
            <Label htmlFor="pdf-page">Page</Label>
            <Select id="pdf-page" value={o.pdf.page} onChange={(e) => setPdf({ page: e.target.value as typeof o.pdf.page })}>
              <option value="fit">QR only (page fits the code)</option><option value="a4">A4 print-ready</option><option value="letter">US Letter</option><option value="custom">Custom page size</option>
            </Select>
          </div>
          {o.pdf.page === 'custom' && (
            <div className="grid grid-cols-2 gap-2">
              <div><Label htmlFor="pdf-w" hint="mm">Width</Label><Input id="pdf-w" type="number" min={20} max={2000} value={o.pdf.widthMm} onChange={(e) => setPdf({ widthMm: Number(e.target.value) || 20 })} /></div>
              <div><Label htmlFor="pdf-h" hint="mm">Height</Label><Input id="pdf-h" type="number" min={20} max={2000} value={o.pdf.heightMm} onChange={(e) => setPdf({ heightMm: Number(e.target.value) || 20 })} /></div>
            </div>
          )}
          {o.pdf.page !== 'fit' && (
            <div className="grid grid-cols-2 gap-2">
              <div><Label htmlFor="pdf-qr" hint="mm">QR width</Label><Input id="pdf-qr" type="number" min={10} max={1000} value={o.pdf.qrSizeMm} onChange={(e) => setPdf({ qrSizeMm: Number(e.target.value) || 10 })} /></div>
              <div><Label htmlFor="pdf-copies">Copies per page</Label><Input id="pdf-copies" type="number" min={1} max={200} value={o.pdf.copies} onChange={(e) => setPdf({ copies: Math.max(1, Math.min(200, Number(e.target.value) || 1)) })} /></div>
            </div>
          )}
          <Switch id="pdf-vector" label="Vector rendering" checked={o.pdf.vector} onCheckedChange={(v) => setPdf({ vector: v })} />
        </div>
      )}

      {o.format === 'eps' && (
        <Notice kind="info">
          EPS contains true vector paths and gradients (PostScript Level 3). {hasLogo && o.includeLogo ? <b>Your logo is a raster image and will not be embedded — the logo area stays clear. </b> : null}
          {hasLogo && o.includeLogo && <button type="button" className="font-medium text-brand-blue underline" onClick={() => set({ format: 'pdf' })}>Use PDF instead</button>}
        </Notice>
      )}

      <Button variant="accent" size="lg" className="w-full" onClick={run} disabled={disabled || busy} data-testid="download-btn">
        {busy ? <Loader2 className="animate-spin" /> : <Download />} {busy ? 'Preparing…' : `Download ${FORMATS.find((f) => f.value === o.format)?.label}`}
      </Button>

      <div className="grid grid-cols-4 gap-1.5">
        <Tooltip content="Copy image"><Button variant="outline" size="sm" aria-label="Copy QR image to clipboard" onClick={copyImage} disabled={disabled}><ClipboardCopy /></Button></Tooltip>
        <Tooltip content="Copy SVG source"><Button variant="outline" size="sm" aria-label="Copy SVG source" onClick={copySvg} disabled={disabled}><Code2 /></Button></Tooltip>
        <Tooltip content="Copy encoded content"><Button variant="outline" size="sm" aria-label="Copy encoded content" onClick={copyContent} disabled={disabled}><Text /></Button></Tooltip>
        <Tooltip content={canShare ? 'Share' : 'Sharing is not supported in this browser'}><Button variant="outline" size="sm" aria-label="Share QR code" onClick={share} disabled={disabled || !canShare}><Share2 /></Button></Tooltip>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <Button variant="ghost" size="sm" onClick={exportConfig}><FileJson /> Export config</Button>
        <Button variant="ghost" size="sm" onClick={() => importRef.current?.click()}><FileUp /> Import config</Button>
        <input ref={importRef} type="file" accept=".json,application/json" className="sr-only" aria-label="Import project configuration"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) importConfig(f); e.target.value = ''; }} />
      </div>
    </section>
  );
}
