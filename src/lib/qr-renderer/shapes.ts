import type { BodyShape, EyeCenterShape, EyeFrameShape } from '@/types/qr';
import {
  circle, cross, diamond, polygon, rect, reverse, roundRect, softDiamond, squircle, star, type Path,
} from './geometry';

export interface Neighbours {
  t: boolean; r: boolean; b: boolean; l: boolean;
}

/** Tiny overlap so adjacent shapes never show anti-aliasing seams. */
const O = 0.02;

/**
 * Builds the path(s) for one dark data module at cell (x, y).
 * `s` is the module scale (1 = full cell) used for "module spacing".
 */
export function bodyModule(shape: BodyShape, x: number, y: number, n: Neighbours, s = 1): Path[] {
  const cx = x + 0.5, cy = y + 0.5;
  const g = (1 - s) / 2;
  switch (shape) {
    case 'square': {
      if (s < 1) return [rect(x + g, y + g, s, s)];
      return [rect(x, y, 1 + (n.r ? O : 0), 1 + (n.b ? O : 0))];
    }
    case 'rounded':
      return [roundRect(x + g, y + g, s, s, 0.3 * s)];
    case 'dots':
      return [circle(cx, cy, 0.42 * s)];
    case 'circular':
      return [circle(cx, cy, 0.5 * s)];
    case 'small-circles':
      return [circle(cx, cy, 0.3 * s)];
    case 'extra-rounded': {
      const r = 0.5;
      return [roundRect(x, y, 1 + (n.r ? O : 0), 1 + (n.b ? O : 0), [
        !n.t && !n.l ? r : 0, !n.t && !n.r ? r : 0, !n.b && !n.r ? r : 0, !n.b && !n.l ? r : 0,
      ])];
    }
    case 'classy':
      return [roundRect(x, y, 1 + (n.r ? O : 0), 1 + (n.b ? O : 0), [!n.t && !n.l ? 0.5 : 0, 0, !n.b && !n.r ? 0.5 : 0, 0])];
    case 'classy-rounded':
      return [roundRect(x, y, 1 + (n.r ? O : 0), 1 + (n.b ? O : 0), [
        !n.t && !n.l ? 0.5 : 0, !n.t && !n.r ? 0.18 : 0, !n.b && !n.r ? 0.5 : 0, !n.b && !n.l ? 0.18 : 0,
      ])];
    case 'diamond':
      return [diamond(cx, cy, 0.52 * s)];
    case 'soft-diamond':
      return [softDiamond(cx, cy, 0.56 * s)];
    case 'v-capsule': {
      const w = 0.78 * s, gx = (1 - w) / 2;
      const top = n.t ? y - O : y + gx, bottom = n.b ? y + 1 + O : y + 1 - gx;
      return [roundRect(x + gx, top, w, bottom - top, [n.t ? 0 : w / 2, n.t ? 0 : w / 2, n.b ? 0 : w / 2, n.b ? 0 : w / 2])];
    }
    case 'h-capsule': {
      const h = 0.78 * s, gy = (1 - h) / 2;
      const left = n.l ? x - O : x + gy, right = n.r ? x + 1 + O : x + 1 - gy;
      return [roundRect(left, y + gy, right - left, h, [n.l ? 0 : h / 2, n.r ? 0 : h / 2, n.r ? 0 : h / 2, n.l ? 0 : h / 2])];
    }
    case 'connected-squares': {
      const w = 0.72 * s, k = (1 - w) / 2;
      const out: Path[] = [rect(x + k, y + k, w, w)];
      if (n.r) out.push(rect(x + k + w - O, y + k, 1 - w + 2 * O, w));
      if (n.b) out.push(rect(x + k, y + k + w - O, w, 1 - w + 2 * O));
      return out;
    }
    case 'connected-rounded': {
      const w = 0.7 * s, k = (1 - w) / 2;
      const out: Path[] = [circle(cx, cy, w / 2)];
      if (n.r) out.push(rect(cx, y + k, 1, w));
      if (n.b) out.push(rect(x + k, cy, w, 1));
      return out;
    }
    case 'pixel': {
      const w = 0.72 * s, k = (1 - w) / 2;
      return [rect(x + k, y + k, w, w)];
    }
    case 'mosaic': {
      const q = 0.42 * s, a = 0.5 - q - 0.03, b = 0.53;
      return [rect(x + a, y + a, q, q), rect(x + b, y + a, q, q), rect(x + a, y + b, q, q), rect(x + b, y + b, q, q)];
    }
    case 'soft-pixel': {
      const w = 0.82 * s, k = (1 - w) / 2;
      return [roundRect(x + k, y + k, w, w, 0.2)];
    }
    case 'leaf':
      return [roundRect(x + g, y + g, s, s, [0.5 * s, 0, 0.5 * s, 0])];
    case 'squircle': {
      const w = 0.96 * s, k = (1 - w) / 2;
      return [squircle(x + k, y + k, w, w)];
    }
    case 'minimal-rounded': {
      const w = 0.64 * s, k = (1 - w) / 2;
      return [roundRect(x + k, y + k, w, w, 0.22)];
    }
  }
}

function ring(outer: Path, inner: Path): Path[] {
  return [outer, reverse(inner)];
}

/** Finder-pattern outer frame in eye-local coordinates (0..7). */
export function eyeFrame(shape: EyeFrameShape): Path[] {
  switch (shape) {
    case 'square': return ring(rect(0, 0, 7, 7), rect(1, 1, 5, 5));
    case 'rounded': return ring(roundRect(0, 0, 7, 7, 1.6), roundRect(1, 1, 5, 5, 0.9));
    case 'circle': return ring(circle(3.5, 3.5, 3.5), circle(3.5, 3.5, 2.5));
    case 'extra-rounded': return ring(roundRect(0, 0, 7, 7, 2.7), roundRect(1, 1, 5, 5, 1.8));
    case 'diamond': return ring(softDiamond(3.5, 3.5, 3.75, 0.34), softDiamond(3.5, 3.5, 2.7, 0.34));
    case 'leaf': return ring(roundRect(0, 0, 7, 7, [3, 0, 3, 0]), roundRect(1, 1, 5, 5, [2, 0, 2, 0]));
    case 'soft-corner': return ring(roundRect(0, 0, 7, 7, [2.4, 2.4, 0.4, 2.4]), roundRect(1, 1, 5, 5, [1.5, 1.5, 0.2, 1.5]));
    case 'squircle': return ring(squircle(0, 0, 7, 7, 0.86), squircle(1, 1, 5, 5, 0.8));
    case 'minimal':
      // four round-capped bars that overlap at the corners
      return [
        roundRect(0, 0, 7, 1, 0.5), roundRect(6, 0, 1, 7, 0.5), roundRect(0, 6, 7, 1, 0.5), roundRect(0, 0, 1, 7, 0.5),
      ];
    case 'connected':
      return []; // drawn with body modules by the scene builder
  }
}

/** Finder-pattern centre (3x3) in eye-local coordinates. */
export function eyeCenter(shape: EyeCenterShape): Path[] {
  switch (shape) {
    case 'square': return [rect(2, 2, 3, 3)];
    case 'circle': return [circle(3.5, 3.5, 1.5)];
    case 'rounded': return [roundRect(2, 2, 3, 3, 0.8)];
    case 'diamond': return [softDiamond(3.5, 3.5, 1.95, 0.14)];
    case 'leaf': return [roundRect(2, 2, 3, 3, [1.5, 0, 1.5, 0])];
    case 'star': return [star(3.5, 3.5, 1.95, 1.05, 5)];
    case 'soft-diamond': return [softDiamond(3.5, 3.5, 1.75, 0.3)];
    case 'cross': return [cross(3.5, 3.5, 1.65, 1.9)];
    case 'dot': return [circle(3.5, 3.5, 1.38)];
    case 'squircle': return [squircle(2, 2, 3, 3, 0.85)];
  }
}

/** Small arrow / scan / phone icons used inside CTA frames (unit box 0..1). */
export function ctaIcon(kind: 'arrow-down' | 'arrow-up' | 'scan' | 'phone'): Path[] {
  switch (kind) {
    case 'arrow-down':
      return [polygon([[0.38, 0.05], [0.62, 0.05], [0.62, 0.5], [0.85, 0.5], [0.5, 0.95], [0.15, 0.5], [0.38, 0.5]])];
    case 'arrow-up':
      return [polygon([[0.5, 0.05], [0.85, 0.5], [0.62, 0.5], [0.62, 0.95], [0.38, 0.95], [0.38, 0.5], [0.15, 0.5]])];
    case 'scan': {
      const t = 0.12, l = 0.34;
      return [
        rect(0, 0, l, t), rect(0, 0, t, l), rect(1 - l, 0, l, t), rect(1 - t, 0, t, l),
        rect(0, 1 - t, l, t), rect(0, 1 - l, t, l), rect(1 - l, 1 - t, l, t), rect(1 - t, 1 - l, t, l),
        rect(0.12, 0.45, 0.76, 0.1),
      ];
    }
    case 'phone':
      return [...ring(roundRect(0.2, 0, 0.6, 1, 0.12), roundRect(0.29, 0.1, 0.42, 0.72, 0.04)), circle(0.5, 0.9, 0.05)];
  }
}
