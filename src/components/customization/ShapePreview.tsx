import { memo, type ReactNode } from 'react';
import type { BodyShape, EyeCenterShape, EyeFrameShape } from '@/types/qr';
import { bodyModule, eyeCenter, eyeFrame } from '@/lib/qr-renderer/shapes';
import { toSvgD } from '@/lib/qr-renderer/geometry';
import { cn } from '@/utils/cn';

const SAMPLE = [
  [1, 1, 0, 1, 1],
  [1, 0, 1, 1, 0],
  [0, 1, 1, 1, 1],
  [1, 1, 0, 0, 1],
  [1, 0, 1, 1, 1],
];
const on = (x: number, y: number) => !!SAMPLE[y]?.[x];

const bodyCache = new Map<string, string>();
export function bodyPreviewPath(shape: BodyShape): string {
  const hit = bodyCache.get(shape);
  if (hit) return hit;
  const paths = [];
  for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) {
    if (!on(x, y)) continue;
    paths.push(...bodyModule(shape, x, y, { t: on(x, y - 1), r: on(x + 1, y), b: on(x, y + 1), l: on(x - 1, y) }));
  }
  const d = toSvgD(paths);
  bodyCache.set(shape, d);
  return d;
}

const ringCache = new Map<string, string>();
function connectedRing(): string {
  const hit = ringCache.get('ring');
  if (hit) return hit;
  const isRing = (x: number, y: number) => x >= 0 && y >= 0 && x < 7 && y < 7 && (x === 0 || y === 0 || x === 6 || y === 6);
  const paths = [];
  for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) {
    if (isRing(x, y)) paths.push(...bodyModule('dots', x, y, { t: isRing(x, y - 1), r: isRing(x + 1, y), b: isRing(x, y + 1), l: isRing(x - 1, y) }));
  }
  const d = toSvgD(paths);
  ringCache.set('ring', d);
  return d;
}

export const BodyPreview = memo(({ shape, className }: { shape: BodyShape; className?: string }) => (
  <svg viewBox="-0.3 -0.3 5.6 5.6" className={cn('h-full w-full', className)} aria-hidden>
    <path d={bodyPreviewPath(shape)} fill="currentColor" />
  </svg>
));
BodyPreview.displayName = 'BodyPreview';

export const EyeFramePreview = memo(({ shape }: { shape: EyeFrameShape }) => (
  <svg viewBox="-0.6 -0.6 8.2 8.2" className="h-full w-full" aria-hidden>
    <path d={shape === 'connected' ? connectedRing() : toSvgD(eyeFrame(shape))} fill="currentColor" />
    <path d={toSvgD(eyeCenter('square'))} fill="currentColor" opacity="0.35" />
  </svg>
));
EyeFramePreview.displayName = 'EyeFramePreview';

export const EyeCenterPreview = memo(({ shape }: { shape: EyeCenterShape }) => (
  <svg viewBox="-0.6 -0.6 8.2 8.2" className="h-full w-full" aria-hidden>
    <path d={toSvgD(eyeFrame('square'))} fill="currentColor" opacity="0.3" />
    <path d={toSvgD(eyeCenter(shape))} fill="currentColor" />
  </svg>
));
EyeCenterPreview.displayName = 'EyeCenterPreview';

export function OptionTile({ selected, onClick, label, children, className }: { selected: boolean; onClick: () => void; label: string; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      title={label}
      className={cn(
        'group flex flex-col items-center gap-1.5 rounded-lg border bg-surface p-2 text-center transition-colors',
        selected ? 'border-brand-blue ring-1 ring-brand-blue' : 'border-line hover:border-muted/60',
        className,
      )}
    >
      <span className={cn('aspect-square w-full max-w-[44px] text-fg', selected && 'text-brand-blue')}>{children}</span>
      <span className={cn('line-clamp-1 text-[11px] leading-tight text-muted', selected && 'font-medium text-brand-blue')}>{label}</span>
    </button>
  );
}
