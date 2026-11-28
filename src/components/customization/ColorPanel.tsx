import { useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { useEditor } from '@/stores/editorStore';
import type { Fill } from '@/types/qr';
import { Label, Segmented, Slider, Switch } from '@/components/ui/form';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/overlay';
import { useGenerator } from '@/features/qr-generator/GeneratorContext';
import { ColorInput } from './ColorInput';
import { EYE_TARGETS, useEyeEditor, type EyeTarget } from './ShapePanels';
import { cn } from '@/utils/cn';

const DIRECTIONS = [
  { angle: 0, label: '→' }, { angle: 45, label: '↘' }, { angle: 90, label: '↓' }, { angle: 135, label: '↙' },
  { angle: 180, label: '←' }, { angle: 225, label: '↖' }, { angle: 270, label: '↑' }, { angle: 315, label: '↗' },
];

function gradientCss(f: { type: string; color: string; color2: string; angle: number }) {
  if (f.type === 'radial') return `radial-gradient(circle, ${f.color}, ${f.color2})`;
  if (f.type === 'linear') return `linear-gradient(${f.angle + 90}deg, ${f.color}, ${f.color2})`;
  return f.color;
}

function GradientControls({ fill, onChange, idPrefix }: { fill: Fill | { type: string; color: string; color2: string; angle: number }; onChange: (p: Partial<Fill>, key?: string) => void; idPrefix: string }) {
  return (
    <div className="space-y-3">
      <div className="h-3 rounded-full border border-line" style={{ background: gradientCss(fill) }} aria-hidden />
      <div className="grid grid-cols-2 gap-3">
        <ColorInput label="Start" value={fill.color} onChange={(c) => onChange({ color: c }, `${idPrefix}c1`)} compact />
        <ColorInput label="End" value={fill.color2} onChange={(c) => onChange({ color2: c }, `${idPrefix}c2`)} compact />
      </div>
      {fill.type === 'linear' && (
        <>
          <Slider id={`${idPrefix}-angle`} label="Angle" min={0} max={360} value={fill.angle} format={(v) => `${v}°`} onChange={(v) => onChange({ angle: v }, `${idPrefix}angle`)} />
          <div className="flex flex-wrap gap-1" role="group" aria-label="Gradient direction presets">
            {DIRECTIONS.map((d) => (
              <button key={d.angle} type="button" onClick={() => onChange({ angle: d.angle })} aria-label={`${d.angle} degrees`}
                className={cn('h-7 w-7 rounded-md border text-sm', fill.angle === d.angle ? 'border-brand-blue bg-brand-blue/10 text-brand-blue' : 'border-line hover:bg-surface2')}>
                {d.label}
              </button>
            ))}
          </div>
        </>
      )}
      <Button variant="outline" size="sm" onClick={() => onChange({ color: fill.color2, color2: fill.color })}><ArrowLeftRight /> Reverse gradient</Button>
    </div>
  );
}

export function ColorPanel() {
  const design = useEditor((s) => s.design);
  const update = useEditor((s) => s.updateDesign);
  const { contrast } = useGenerator();
  const fg = design.foreground;
  const bg = design.background;

  return (
    <div className="space-y-6">
      <section className="space-y-3" aria-labelledby="fg-h">
        <h3 id="fg-h" className="text-[13px] font-semibold">Foreground</h3>
        <Segmented label="Foreground fill" value={fg.type} onChange={(t) => update((d) => { d.foreground.type = t; })}
          options={[{ value: 'solid', label: 'Solid' }, { value: 'linear', label: 'Linear' }, { value: 'radial', label: 'Radial' }]} />
        {fg.type === 'solid'
          ? <ColorInput label="Colour" value={fg.color} onChange={(c) => update((d) => { d.foreground.color = c; }, 'fg')} />
          : <GradientControls idPrefix="fg" fill={fg} onChange={(p, k) => update((d) => { Object.assign(d.foreground, p); }, k)} />}
      </section>

      <section className="space-y-3" aria-labelledby="bg-h">
        <h3 id="bg-h" className="text-[13px] font-semibold">Background</h3>
        <Segmented label="Background fill" value={bg.type} onChange={(t) => update((d) => { d.background.type = t; })}
          options={[{ value: 'solid', label: 'Solid' }, { value: 'transparent', label: 'Transparent' }, { value: 'linear', label: 'Linear' }, { value: 'radial', label: 'Radial' }]} />
        {bg.type === 'solid' && <ColorInput label="Colour" value={bg.color} onChange={(c) => update((d) => { d.background.color = c; }, 'bg')} />}
        {bg.type === 'transparent' && (
          <div className="flex items-center gap-3 text-xs text-muted">
            <span className="checkerboard h-9 w-9 rounded-md border border-line" aria-hidden />
            Transparent — shown on a checkerboard in the preview. Exported PNG, WebP, SVG and PDF keep transparency; JPEG uses white.
          </div>
        )}
        {(bg.type === 'linear' || bg.type === 'radial') && (
          <GradientControls idPrefix="bg" fill={bg} onChange={(p, k) => update((d) => { Object.assign(d.background, p); }, k)} />
        )}
      </section>

      <EyeColors />

      <section aria-label="Contrast check" className="space-y-2">
        <div className="flex items-center justify-between text-[13px]">
          <span className="font-semibold">Contrast check</span>
          <span className={cn('tabular rounded-full px-2 py-0.5 text-xs font-medium',
            contrast.level === 'good' ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : contrast.level === 'fair' ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400' : 'bg-red-500/10 text-red-700 dark:text-red-400')}>
            {contrast.ratio.toFixed(1)}:1 · {contrast.level === 'good' ? 'Good' : contrast.level === 'fair' ? 'Fair' : 'Poor'}
          </span>
        </div>
        {contrast.messages.map((m) => <Notice key={m} kind={contrast.level === 'poor' ? 'error' : 'warning'}>{m}</Notice>)}
      </section>
    </div>
  );
}

function EyeColors() {
  const [target, setTarget] = useState<EyeTarget>('all');
  const { eye, set } = useEyeEditor(target);
  const fgColor = useEditor((s) => s.design.foreground.color);
  return (
    <section className="space-y-3" aria-labelledby="eye-c-h">
      <h3 id="eye-c-h" className="text-[13px] font-semibold">Eye colours</h3>
      <Segmented label="Eye to colour" size="sm" value={target} onChange={setTarget} options={EYE_TARGETS} />
      <Switch id="eye-frame-fg" label="Frame uses foreground" checked={eye.frameColor === null} onCheckedChange={(v) => set({ frameColor: v ? null : fgColor })} />
      {eye.frameColor !== null && <ColorInput label="Eye frame colour" value={eye.frameColor} onChange={(c) => set({ frameColor: c }, `eyef${target}`)} />}
      <Switch id="eye-center-fg" label="Centre uses foreground" checked={eye.centerColor === null} onCheckedChange={(v) => set({ centerColor: v ? null : fgColor })} />
      {eye.centerColor !== null && <ColorInput label="Eye centre colour" value={eye.centerColor} onChange={(c) => set({ centerColor: c }, `eyec${target}`)} />}
      {target !== 'all' && <Label className="text-xs font-normal text-muted">Editing one eye. Switch to “All eyes” to apply settings everywhere.</Label>}
    </section>
  );
}
