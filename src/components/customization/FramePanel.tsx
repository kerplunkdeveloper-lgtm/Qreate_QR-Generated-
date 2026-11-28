import { useEditor } from '@/stores/editorStore';
import { FRAME_LAYOUTS, FRAME_PRESETS } from '@/constants/design';
import { FRAME_FONTS, type FontKey } from '@/lib/qr-renderer/scene';
import type { FrameSettings } from '@/types/qr';
import { Input, Label, Segmented, Select, Slider } from '@/components/ui/form';
import { ColorInput } from './ColorInput';
import { cn } from '@/utils/cn';

function PresetThumb({ layout }: { layout: FrameSettings['layout'] }) {
  // Tiny schematic of each layout (not a QR — just the frame silhouette).
  const qr = <rect x="9" y="7" width="22" height="22" rx="1.5" className="fill-current opacity-25" />;
  const shapes: Record<string, JSX.Element> = {
    none: <rect x="9" y="9" width="22" height="22" rx="1.5" className="fill-current opacity-25" />,
    box: <><rect x="6" y="4" width="28" height="35" rx="3" className="fill-current" /><rect x="8" y="6" width="24" height="24" rx="1.5" className="fill-surface" />{qr}</>,
    banner: <><rect x="7" y="4" width="26" height="27" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.6" />{qr}<path d="M4 33h32l-2.5 3 2.5 3H4l2.5-3z" className="fill-current" /></>,
    pill: <>{qr}<rect x="9" y="32" width="22" height="7" rx="3.5" className="fill-current" /></>,
    bubble: <>{qr}<rect x="8" y="33" width="24" height="6" rx="2" className="fill-current" /><path d="M18 33l2-2.5 2 2.5z" className="fill-current" /></>,
    tab: <><rect x="7" y="4" width="26" height="28" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.6" />{qr}<path d="M13 31.5h14v5.5a2 2 0 0 1-2 2H15a2 2 0 0 1-2-2z" className="fill-current" /></>,
    outline: <><rect x="7" y="4" width="26" height="28" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.6" />{qr}<rect x="11" y="35" width="18" height="2.5" rx="1" className="fill-current" /></>,
    ticket: <><rect x="7" y="4" width="26" height="28" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeDasharray="3 2" />{qr}<rect x="11" y="35" width="18" height="2.5" rx="1" className="fill-current" /></>,
  };
  return <svg viewBox="0 0 40 42" className="h-full w-full" aria-hidden>{shapes[layout]}</svg>;
}

export function FramePanel() {
  const frame = useEditor((s) => s.design.frame);
  const update = useEditor((s) => s.updateDesign);
  const set = (p: Partial<FrameSettings>, key?: string) => update((d) => { d.frame = { ...d.frame, ...p }; }, key);
  const active = frame.layout !== 'none';

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {FRAME_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={frame.preset === p.id}
            onClick={() => set({
              preset: p.id, layout: p.layout, text: p.text, icon: p.icon,
              ...(p.color ? { color: p.color } : {}),
              textColor: p.textColor ?? (p.layout === 'outline' || p.layout === 'ticket' ? '#0F172A' : '#FFFFFF'),
            })}
            className={cn('flex flex-col items-center gap-1 rounded-lg border bg-surface p-2 text-center', frame.preset === p.id ? 'border-brand-blue ring-1 ring-brand-blue' : 'border-line hover:border-muted/60')}
          >
            <span className={cn('h-10 w-10', frame.preset === p.id ? 'text-brand-blue' : 'text-fg')} style={p.color && frame.preset !== p.id ? { color: p.color } : undefined}><PresetThumb layout={p.layout} /></span>
            <span className={cn('line-clamp-2 text-[11px] leading-tight text-muted', frame.preset === p.id && 'font-medium text-brand-blue')}>{p.label}</span>
          </button>
        ))}
      </div>

      {active && (
        <div className="space-y-4 border-t border-line pt-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="frame-text" hint={`${frame.text.length}/28`}>CTA text</Label>
              <Input id="frame-text" value={frame.text} maxLength={28} onChange={(e) => set({ text: e.target.value, preset: frame.preset === 'none' ? 'custom' : frame.preset }, 'frame-text')} />
            </div>
            <div>
              <Label htmlFor="frame-layout">Layout</Label>
              <Select id="frame-layout" value={frame.layout} onChange={(e) => set({ layout: e.target.value as FrameSettings['layout'] })}>
                {FRAME_LAYOUTS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <ColorInput label="Frame colour" value={frame.color} onChange={(c) => set({ color: c }, 'frame-color')} compact />
            <ColorInput label="Text colour" value={frame.textColor} onChange={(c) => set({ textColor: c }, 'frame-tc')} compact />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="frame-font">Font</Label>
              <Select id="frame-font" value={frame.font} onChange={(e) => set({ font: e.target.value })}>
                {(Object.keys(FRAME_FONTS) as FontKey[]).map((k) => <option key={k} value={k}>{FRAME_FONTS[k].label}</option>)}
              </Select>
            </div>
            <div>
              <Label>CTA position</Label>
              <Segmented label="CTA position" value={frame.position} onChange={(v) => set({ position: v })} options={[{ value: 'top', label: 'Top' }, { value: 'bottom', label: 'Bottom' }]} />
            </div>
          </div>
          <div>
            <Label>Icon</Label>
            <Segmented label="CTA icon" value={frame.icon} onChange={(v) => set({ icon: v })}
              options={[{ value: 'none', label: 'None' }, { value: 'arrow', label: 'Arrow' }, { value: 'scan', label: 'Scan' }, { value: 'phone', label: 'Phone' }]} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Slider id="frame-fs" label="Font size" min={5} max={14} step={0.5} value={frame.fontSize} onChange={(v) => set({ fontSize: v }, 'frame-fs')} />
            <Slider id="frame-radius" label="Corner radius" min={0} max={20} step={0.5} value={frame.radius} onChange={(v) => set({ radius: v }, 'frame-r')} />
            <Slider id="frame-th" label="Border thickness" min={1} max={10} step={0.5} value={frame.thickness} onChange={(v) => set({ thickness: v }, 'frame-th')} />
            <Slider id="frame-sp" label="Frame spacing" min={0} max={10} step={0.5} value={frame.spacing} onChange={(v) => set({ spacing: v }, 'frame-sp')} />
          </div>
          <p className="text-xs text-muted">Frames are drawn outside the quiet zone, so they never touch the code. Frames are included in downloads unless you exclude them in the export settings.</p>
        </div>
      )}
    </div>
  );
}
