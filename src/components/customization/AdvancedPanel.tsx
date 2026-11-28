import { RotateCcw, Undo2 } from 'lucide-react';
import { useEditor } from '@/stores/editorStore';
import { useGenerator } from '@/features/qr-generator/GeneratorContext';
import type { ErrorCorrection, QrDesign } from '@/types/qr';
import { Label, Segmented, Select, Slider } from '@/components/ui/form';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/overlay';

const ECL: { value: ErrorCorrection; label: string; pct: string }[] = [
  { value: 'L', label: 'L', pct: '≈7%' }, { value: 'M', label: 'M', pct: '≈15%' }, { value: 'Q', label: 'Q', pct: '≈25%' }, { value: 'H', label: 'H', pct: '≈30%' },
];

export function AdvancedPanel() {
  const d = useEditor((s) => s.design);
  const update = useEditor((s) => s.updateDesign);
  const resetSection = useEditor((s) => s.resetSection);
  const resetAll = useEditor((s) => s.resetAll);
  const { rendered, capacityError, bytes, capacity } = useGenerator();

  return (
    <div className="space-y-5">
      <div>
        <Label hint={ECL.find((e) => e.value === d.errorCorrection)?.pct}>Error correction</Label>
        <Segmented label="Error correction level" value={d.errorCorrection} onChange={(v) => update((x) => { x.errorCorrection = v; })}
          options={ECL.map((e) => ({ value: e.value, label: `${e.label} · ${e.pct}` }))} />
        <p className="mt-2 text-xs leading-relaxed text-muted">
          These percentages are the approximate share of damaged <em>codewords</em> the code can recover — not a guaranteed area of the image you can cover. Higher levels make denser codes. M is a good default; use H with logos.
        </p>
      </div>

      <div>
        <Slider id="adv-margin" label="Quiet zone (margin)" min={0} max={10} value={d.margin} format={(v) => `${v} modules`} onChange={(v) => update((x) => { x.margin = v; }, 'margin')} />
        {d.margin < 4 && <Notice kind="warning" className="mt-2">The QR standard requires a 4-module quiet zone. Smaller margins can fail on busy or dark surfaces.</Notice>}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="adv-version" hint={rendered ? `Using v${rendered.matrix.version}` : undefined}>QR version</Label>
          <Select id="adv-version" value={d.version} onChange={(e) => update((x) => { x.version = Number(e.target.value); })}>
            <option value={0}>Automatic (smallest fit)</option>
            {Array.from({ length: 40 }, (_, i) => i + 1).map((v) => <option key={v} value={v}>Version {v} · {17 + v * 4}×{17 + v * 4}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="adv-mask" hint={rendered ? `Using ${rendered.matrix.mask}` : undefined}>Mask pattern</Label>
          <Select id="adv-mask" value={d.mask} onChange={(e) => update((x) => { x.mask = Number(e.target.value); })}>
            <option value={-1}>Automatic (best penalty score)</option>
            {Array.from({ length: 8 }, (_, i) => <option key={i} value={i}>Mask {i}</option>)}
          </Select>
        </div>
      </div>
      <p className="-mt-2 text-xs text-muted tabular">Payload: {bytes} of {capacity} bytes available at this version and error correction.</p>
      {capacityError && <Notice kind="error">{capacityError}</Notice>}

      <Slider id="adv-scale" label="Module spacing" min={0.7} max={1} step={0.05} value={d.moduleScale} format={(v) => (v === 1 ? 'None' : `${Math.round((1 - v) * 100)}% gap`)} onChange={(v) => update((x) => { x.moduleScale = v; }, 'scale')} />
      {d.moduleScale < 0.8 && <Notice kind="warning">Large gaps reduce scan reliability, especially in print. Keep spacing at 20% or less.</Notice>}

      <div>
        <Label>Rotate code</Label>
        <Segmented label="QR rotation" value={String(d.rotation) as '0'} onChange={(v) => update((x) => { x.rotation = Number(v) as QrDesign['rotation']; })}
          options={['0', '90', '180', '270'].map((v) => ({ value: v as '0', label: `${v}°` }))} />
      </div>

      <div className="flex flex-wrap gap-2 border-t border-line pt-4">
        <Button variant="outline" size="sm" onClick={() => resetSection('advanced')}><Undo2 /> Restore recommended</Button>
        <Button variant="ghost" size="sm" onClick={resetAll}><RotateCcw /> Reset all customization</Button>
      </div>
    </div>
  );
}
