import { useState } from 'react';
import { FlipHorizontal2, FlipVertical2, RotateCw } from 'lucide-react';
import { BODY_SHAPES, EYE_CENTERS, EYE_FRAMES } from '@/constants/design';
import { useEditor } from '@/stores/editorStore';
import type { EyeStyle } from '@/types/qr';
import { Label, Segmented } from '@/components/ui/form';
import { Button } from '@/components/ui/button';
import { BodyPreview, EyeCenterPreview, EyeFramePreview, OptionTile } from './ShapePreview';

export function BodyPanel() {
  const body = useEditor((s) => s.design.body);
  const update = useEditor((s) => s.updateDesign);
  return (
    <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
      {BODY_SHAPES.map((b) => (
        <OptionTile key={b.id} label={b.label} selected={body === b.id} onClick={() => update((d) => { d.body = b.id; })}>
          <BodyPreview shape={b.id} />
        </OptionTile>
      ))}
    </div>
  );
}

export type EyeTarget = 'all' | '0' | '1' | '2';
export const EYE_TARGETS: { value: EyeTarget; label: string }[] = [
  { value: 'all', label: 'All eyes' }, { value: '0', label: 'Top-left' }, { value: '1', label: 'Top-right' }, { value: '2', label: 'Bottom-left' },
];

export function useEyeEditor(target: EyeTarget) {
  const eyes = useEditor((s) => s.design.eyes);
  const update = useEditor((s) => s.updateDesign);
  const idx = target === 'all' ? 0 : Number(target);
  const eye = eyes[idx];
  const set = (patch: Partial<EyeStyle>, key?: string) =>
    update((d) => {
      const targets = target === 'all' ? [0, 1, 2] : [idx];
      for (const i of targets) d.eyes[i] = { ...d.eyes[i], ...patch };
    }, key);
  return { eye, eyes, set };
}

export function EyesPanel() {
  const [target, setTarget] = useState<EyeTarget>('all');
  const { eye, set } = useEyeEditor(target);
  return (
    <div className="space-y-5">
      <Segmented label="Eye to customize" size="sm" value={target} onChange={setTarget} options={EYE_TARGETS} />
      <div>
        <Label>Eye frame</Label>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
          {EYE_FRAMES.map((f) => (
            <OptionTile key={f.id} label={f.label} selected={eye.frameShape === f.id} onClick={() => set({ frameShape: f.id })}>
              <EyeFramePreview shape={f.id} />
            </OptionTile>
          ))}
        </div>
      </div>
      <div>
        <Label>Eye centre</Label>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
          {EYE_CENTERS.map((c) => (
            <OptionTile key={c.id} label={c.label} selected={eye.centerShape === c.id} onClick={() => set({ centerShape: c.id })}>
              <EyeCenterPreview shape={c.id} />
            </OptionTile>
          ))}
        </div>
      </div>
      <div>
        <Label hint={`${eye.rotation}°`}>Orientation</Label>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => set({ rotation: (((eye.rotation + 90) % 360) as EyeStyle['rotation']) })}><RotateCw /> Rotate 90°</Button>
          <Button variant={eye.flipH ? 'secondary' : 'outline'} size="sm" aria-pressed={eye.flipH} onClick={() => set({ flipH: !eye.flipH })}><FlipHorizontal2 /> Flip H</Button>
          <Button variant={eye.flipV ? 'secondary' : 'outline'} size="sm" aria-pressed={eye.flipV} onClick={() => set({ flipV: !eye.flipV })}><FlipVertical2 /> Flip V</Button>
        </div>
        <p className="mt-2 text-xs text-muted">Eyes are mirrored automatically so asymmetric shapes face the centre. Rotations and flips keep the 7×7 finder geometry, so detection is preserved — the live check below confirms it.</p>
      </div>
    </div>
  );
}
