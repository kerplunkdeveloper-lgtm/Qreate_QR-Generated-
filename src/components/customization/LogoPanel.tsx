import { useCallback, useEffect, useRef, useState } from 'react';
import { ImagePlus, RefreshCw, Trash2, Upload } from 'lucide-react';
import { useEditor } from '@/stores/editorStore';
import { ICON_LIBRARY, iconDataUrl } from '@/constants/icons';
import { LOGO_ACCEPT, processLogoFile } from '@/utils/image';
import { db, uid } from '@/lib/storage/db';
import { Button } from '@/components/ui/button';
import { Label, Segmented, Slider, Switch } from '@/components/ui/form';
import { Notice } from '@/components/ui/overlay';
import { toast } from '@/stores/uiStore';
import { useGenerator } from '@/features/qr-generator/GeneratorContext';
import { ColorInput } from './ColorInput';
import { cn } from '@/utils/cn';

interface RecentLogo { id: string; src: string; name: string; addedAt: number }

export function LogoPanel() {
  const logo = useEditor((s) => s.design.logo);
  const ecl = useEditor((s) => s.design.errorCorrection);
  const update = useEditor((s) => s.updateDesign);
  const { rendered } = useGenerator();
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [recent, setRecent] = useState<RecentLogo[]>([]);
  const [iconColor, setIconColor] = useState('#0F172A');

  const loadRecent = useCallback(() => {
    db.getAll<RecentLogo>('logos').then((l) => setRecent(l.sort((a, b) => b.addedAt - a.addedAt).slice(0, 8))).catch(() => setRecent([]));
  }, []);
  useEffect(loadRecent, [loadRecent]);

  const setLogo = (src: string, name: string) => {
    update((d) => {
      d.logo.src = src;
      d.logo.name = name;
      if (d.errorCorrection !== 'H') d.errorCorrection = 'H';
    });
    if (ecl !== 'H') toast.info('Error correction raised to H', 'High error correction keeps codes with logos readable.');
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const { src, name } = await processLogoFile(file);
      setLogo(src, name);
      const all = await db.getAll<RecentLogo>('logos').catch(() => []);
      if (!all.some((l) => l.src === src)) {
        await db.put<RecentLogo>('logos', { id: uid(), src, name, addedAt: Date.now() });
        const stale = all.sort((a, b) => b.addedAt - a.addedAt).slice(11).map((l) => l.id);
        if (stale.length) await db.deleteMany('logos', stale);
      }
      loadRecent();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed.');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  const coverage = rendered?.scene.logoCoverage ?? 0;
  const eclLimit = { L: 0.07, M: 0.15, Q: 0.25, H: 0.3 }[ecl];
  const risky = logo.src && coverage > eclLimit * 0.75;

  return (
    <div className="space-y-5">
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); handleFile(e.dataTransfer.files[0]); }}
        className={cn('flex items-center gap-4 rounded-lg border border-dashed p-4 transition-colors', drag ? 'border-brand-blue bg-brand-blue/5' : 'border-line')}
      >
        <div className="checkerboard flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md border border-line">
          {logo.src ? <img src={logo.src} alt="Current logo" className="h-full w-full object-contain p-1" /> : <ImagePlus className="h-6 w-6 text-slate-400" aria-hidden />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium">{logo.src ? (logo.name?.startsWith('icon:') ? `Icon: ${logo.name.slice(5)}` : logo.name ?? 'Logo') : 'Drop your logo here'}</p>
          <p className="text-xs text-muted">PNG, JPG, SVG or WebP · up to 5 MB · stays in your browser</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => input.current?.click()} disabled={busy}>
              {logo.src ? <RefreshCw /> : <Upload />} {busy ? 'Processing…' : logo.src ? 'Replace' : 'Browse files'}
            </Button>
            {logo.src && <Button size="sm" variant="ghost" onClick={() => update((d) => { d.logo.src = null; d.logo.name = null; })}><Trash2 /> Remove</Button>}
          </div>
        </div>
        <input ref={input} type="file" accept={LOGO_ACCEPT} className="sr-only" aria-label="Upload logo" onChange={(e) => handleFile(e.target.files?.[0])} data-testid="logo-input" />
      </div>
      {error && <Notice kind="error">{error}</Notice>}

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <Label>Icon library</Label>
          <div className="flex items-center gap-1.5">
            {['#0F172A', '#1649DB', '#FF7824', '#047857', '#BE123C'].map((c) => (
              <button key={c} type="button" onClick={() => setIconColor(c)} aria-label={`Icon colour ${c}`} aria-pressed={iconColor === c}
                className={cn('h-4 w-4 rounded-full border border-black/10', iconColor === c && 'ring-2 ring-brand-blue ring-offset-1 ring-offset-surface')} style={{ background: c }} />
            ))}
          </div>
        </div>
        <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-9">
          {ICON_LIBRARY.map((i) => (
            <button key={i.id} type="button" title={i.label} aria-label={`Use ${i.label} icon`}
              onClick={() => setLogo(iconDataUrl(i.id, iconColor), `icon:${i.label}`)}
              className={cn('flex aspect-square items-center justify-center rounded-md border p-1.5 hover:border-muted/60', logo.name === `icon:${i.label}` ? 'border-brand-blue ring-1 ring-brand-blue' : 'border-line')}>
              <img src={iconDataUrl(i.id, iconColor)} alt="" className="h-full w-full" />
            </button>
          ))}
        </div>
      </div>

      {recent.length > 0 && (
        <div>
          <Label>Recently used</Label>
          <div className="flex flex-wrap gap-1.5">
            {recent.map((r) => (
              <button key={r.id} type="button" title={r.name} aria-label={`Use ${r.name}`} onClick={() => setLogo(r.src, r.name)}
                className="checkerboard h-10 w-10 overflow-hidden rounded-md border border-line p-0.5 hover:border-brand-blue">
                <img src={r.src} alt="" className="h-full w-full object-contain" />
              </button>
            ))}
          </div>
        </div>
      )}

      {logo.src && (
        <div className="space-y-4 border-t border-line pt-4">
          <Slider id="logo-scale" label="Logo size" min={0.1} max={0.35} step={0.01} value={logo.scale} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => update((d) => { d.logo.scale = v; }, 'logo-scale')} />
          <Slider id="logo-pad" label="Padding" min={0} max={2} step={0.1} value={logo.padding} format={(v) => `${v.toFixed(1)} modules`} onChange={(v) => update((d) => { d.logo.padding = v; }, 'logo-pad')} />
          <div>
            <Label>Background</Label>
            <Segmented label="Logo background" value={logo.background} onChange={(v) => update((d) => { d.logo.background = v; })}
              options={[{ value: 'none', label: 'Transparent' }, { value: 'rounded', label: 'Rounded' }, { value: 'circle', label: 'Circle' }]} />
          </div>
          {logo.background !== 'none' && <ColorInput label="Background colour" value={logo.backgroundColor} onChange={(c) => update((d) => { d.logo.backgroundColor = c; }, 'logo-bg')} />}
          {logo.background !== 'none' && <Switch id="logo-border" label="Border" checked={logo.border} onCheckedChange={(v) => update((d) => { d.logo.border = v; })} />}
          {logo.background !== 'none' && logo.border && (
            <>
              <ColorInput label="Border colour" value={logo.borderColor} onChange={(c) => update((d) => { d.logo.borderColor = c; }, 'logo-bc')} compact />
              <Slider id="logo-bw" label="Border thickness" min={0.1} max={1} step={0.05} value={logo.borderWidth} format={(v) => `${v.toFixed(2)}`} onChange={(v) => update((d) => { d.logo.borderWidth = v; }, 'logo-bw')} />
            </>
          )}
          <Switch id="logo-hide" label="Remove modules behind logo" checked={logo.hideModules} onCheckedChange={(v) => update((d) => { d.logo.hideModules = v; })} />
          <p className="text-xs text-muted">The logo is always centred. Covered area: <span className="tabular font-medium text-fg">{(coverage * 100).toFixed(1)}%</span> of the symbol (error correction {ecl} recovers ≈{Math.round(eclLimit * 100)}% of damaged codewords). Recommended logo size: 15–22%.</p>
          {ecl !== 'H' && <Notice kind="warning">Use error correction <b>H</b> with logos for the best scan reliability.{' '}
            <button type="button" className="font-medium text-brand-blue underline" onClick={() => update((d) => { d.errorCorrection = 'H'; })}>Switch to H</button></Notice>}
          {risky && <Notice kind="warning">The logo covers a large share of the code. Reduce the size or padding if verification fails.</Notice>}
        </div>
      )}
    </div>
  );
}
