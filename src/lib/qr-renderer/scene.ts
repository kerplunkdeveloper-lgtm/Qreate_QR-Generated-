import type { BodyShape, EyeStyle, Fill, FrameSettings, QrDesign, QrMatrix } from '@/types/qr';
import {
  circle, orient, polygon, rect, reverse, roundRect, transformPath, type Path, type Transform,
} from './geometry';
import { bodyModule, ctaIcon, eyeCenter, eyeFrame } from './shapes';

export type Paint =
  | { kind: 'solid'; color: string }
  | { kind: 'linear'; c1: string; c2: string; x1: number; y1: number; x2: number; y2: number }
  | { kind: 'radial'; c1: string; c2: string; cx: number; cy: number; r: number };

export type SceneItem =
  | { kind: 'path'; paths: Path[]; paint: Paint; role: 'background' | 'body' | 'eye' | 'frame' | 'logo-bg' | 'icon' }
  | { kind: 'stroke'; paths: Path[]; color: string; width: number; dash?: number[] }
  | { kind: 'image'; href: string; x: number; y: number; w: number; h: number }
  | { kind: 'text'; text: string; x: number; y: number; size: number; font: FontKey; color: string };

export interface Scene {
  width: number;
  height: number;
  items: SceneItem[];
  qrBox: { x: number; y: number; size: number };
  hasLogo: boolean;
  logoCoverage: number; // fraction of the symbol area covered/cleared by the logo
}

export const FRAME_FONTS = {
  sans: { label: 'Sans (Arial)', css: 'Arial, Helvetica, sans-serif', ps: 'Helvetica-Bold', pdf: 'helvetica' },
  serif: { label: 'Serif (Georgia)', css: "Georgia, 'Times New Roman', serif", ps: 'Times-Bold', pdf: 'times' },
  mono: { label: 'Mono (Courier)', css: "'Courier New', Courier, monospace", ps: 'Courier-Bold', pdf: 'courier' },
  humanist: { label: 'Humanist (Trebuchet)', css: "'Trebuchet MS', Arial, sans-serif", ps: 'Helvetica-Bold', pdf: 'helvetica' },
  wide: { label: 'Wide (Verdana)', css: 'Verdana, Geneva, sans-serif', ps: 'Helvetica-Bold', pdf: 'helvetica' },
  condensed: { label: 'Condensed (Impact)', css: "Impact, 'Arial Narrow', sans-serif", ps: 'Helvetica-Bold', pdf: 'helvetica' },
} as const;
export type FontKey = keyof typeof FRAME_FONTS;

export interface SceneOptions {
  includeFrame?: boolean;
  includeLogo?: boolean;
  /** Override the background: 'transparent' removes it, a colour forces a solid fill. */
  background?: 'transparent' | string | null;
}

export function estimateTextWidth(text: string, size: number, font: FontKey = 'sans'): number {
  const factor = font === 'mono' ? 0.62 : font === 'wide' ? 0.66 : font === 'condensed' ? 0.48 : 0.58;
  let w = 0;
  for (const ch of text) w += ch === ' ' ? 0.32 : /[A-Z0-9MW]/.test(ch) ? 1.08 : 1;
  return w * size * factor;
}

function fillPaint(fill: Fill, x: number, y: number, size: number): Paint {
  if (fill.type === 'solid') return { kind: 'solid', color: fill.color };
  const cx = x + size / 2, cy = y + size / 2;
  if (fill.type === 'radial') return { kind: 'radial', c1: fill.color, c2: fill.color2, cx, cy, r: size * 0.72 };
  const a = (fill.angle * Math.PI) / 180;
  const cos = Math.cos(a), sin = Math.sin(a);
  const h = (size / 2) * (Math.abs(cos) + Math.abs(sin));
  return { kind: 'linear', c1: fill.color, c2: fill.color2, x1: cx - cos * h, y1: cy - sin * h, x2: cx + cos * h, y2: cy + sin * h };
}

const BASE_ORIENT: [boolean, boolean][] = [[false, false], [true, false], [false, true]];

function compose(a: Transform, b: Transform): Transform {
  return (x, y) => { const [x1, y1] = a(x, y); return b(x1, y1); };
}

function ringModules(shape: BodyShape, s: number): Path[] {
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < 7 && y < 7 && (x === 0 || y === 0 || x === 6 || y === 6);
  const out: Path[] = [];
  for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) {
    if (!on(x, y)) continue;
    out.push(...bodyModule(shape, x, y, { t: on(x, y - 1), r: on(x + 1, y), b: on(x, y + 1), l: on(x - 1, y) }, s));
  }
  return out;
}

export function buildScene(matrix: QrMatrix, design: QrDesign, opts: SceneOptions = {}): Scene {
  const includeFrame = opts.includeFrame ?? true;
  const includeLogo = opts.includeLogo ?? true;
  const N = matrix.size;
  const m = design.margin;
  const W = N + 2 * m;
  const frame = design.frame;
  const hasFrame = includeFrame && frame.layout !== 'none';

  const layout = hasFrame ? layoutFrame(frame, W) : { width: W, height: W, qx: 0, qy: 0, items: [] as SceneItem[] };
  const { qx, qy } = layout;
  const items: SceneItem[] = [];

  // ---- background ----
  const bgMode = opts.background === 'transparent' ? 'transparent' : opts.background ? 'forced' : design.background.type;
  if (bgMode !== 'transparent') {
    const box = rect(0, 0, layout.width, layout.height);
    let paint: Paint;
    if (bgMode === 'forced') paint = { kind: 'solid', color: opts.background as string };
    else if (bgMode === 'solid') paint = { kind: 'solid', color: design.background.color };
    else {
      const bg = design.background;
      paint = fillPaint({ type: bg.type as 'linear' | 'radial', color: bg.color, color2: bg.color2, angle: bg.angle }, 0, 0, Math.max(layout.width, layout.height));
    }
    // Round the background for frames with a radius so corners don't poke out.
    const r = hasFrame && frame.layout !== 'pill' && frame.layout !== 'bubble' ? (frame.radius * W) / 100 : 0;
    items.push({ kind: 'path', paths: [r ? roundRect(0, 0, layout.width, layout.height, r) : box], paint, role: 'background' });
  }

  // ---- logo area ----
  const ox = qx + m, oy = qy + m;
  const logo = design.logo;
  const showLogo = includeLogo && !!logo.src;
  const logoSize = logo.scale * N;
  const logoArea = logoSize + 2 * logo.padding;
  const lc = N / 2;
  const hidden = (x: number, y: number) => {
    if (!showLogo || !logo.hideModules) return false;
    const half = logoArea / 2;
    if (logo.background === 'circle') {
      const dx = Math.max(Math.abs(x + 0.5 - lc) - 0.5, 0), dy = Math.max(Math.abs(y + 0.5 - lc) - 0.5, 0);
      return Math.hypot(dx, dy) < half;
    }
    return x + 1 > lc - half && x < lc + half && y + 1 > lc - half && y < lc + half;
  };

  // ---- body modules ----
  const rot = orient(ox + N / 2, oy + N / 2, design.rotation, false, false);
  const dark = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= N || y >= N) return false;
    if (!matrix.data[y * N + x]) return false;
    if (isFinder(N, x, y)) return false;
    if (hidden(x, y) && !matrix.reserved[y * N + x]) return false;
    return true;
  };
  const body: Path[] = [];
  const s = design.moduleScale;
  const structural = (x: number, y: number) => isAlignment(matrix, x, y);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (!dark(x, y)) continue;
    // Alignment patterns stay solid so decoders can lock on regardless of style.
    const shape = structural(x, y) ? 'square' : design.body;
    const nb = (a: number, b: number) => dark(a, b) && structural(a, b) === structural(x, y);
    const paths = bodyModule(shape, ox + x, oy + y, { t: nb(x, y - 1), r: nb(x + 1, y), b: nb(x, y + 1), l: nb(x - 1, y) }, structural(x, y) ? 1 : s);
    for (const p of paths) body.push(design.rotation ? transformPath(p, rot) : p);
  }
  const fg = fillPaint(design.foreground, ox, oy, N);
  if (body.length) items.push({ kind: 'path', paths: body, paint: fg, role: 'body' });

  // ---- eyes ----
  const eyePos: [number, number][] = [[0, 0], [N - 7, 0], [0, N - 7]];
  design.eyes.forEach((eye: EyeStyle, i) => {
    const [ex, ey] = eyePos[i];
    const [bh, bv] = BASE_ORIENT[i];
    const local = compose(orient(3.5, 3.5, 0, bh, bv), orient(3.5, 3.5, eye.rotation, eye.flipH, eye.flipV));
    const place = compose(local, (x, y) => [ox + ex + x, oy + ey + y]);
    const full = design.rotation ? compose(place, rot) : place;
    const framePaths = eye.frameShape === 'connected' ? ringModules(design.body, s) : eyeFrame(eye.frameShape);
    items.push({
      kind: 'path', role: 'eye',
      paths: framePaths.map((p) => transformPath(p, full)),
      paint: eye.frameColor ? { kind: 'solid', color: eye.frameColor } : fg,
    });
    items.push({
      kind: 'path', role: 'eye',
      paths: eyeCenter(eye.centerShape).map((p) => transformPath(p, full)),
      paint: eye.centerColor ? { kind: 'solid', color: eye.centerColor } : fg,
    });
  });

  // ---- logo ----
  if (showLogo) {
    const cx = ox + lc, cy = oy + lc;
    const half = logoArea / 2;
    if (logo.background !== 'none') {
      const shape = logo.background === 'circle' ? circle(cx, cy, half) : roundRect(cx - half, cy - half, logoArea, logoArea, logoArea * 0.2);
      items.push({ kind: 'path', role: 'logo-bg', paths: [shape], paint: { kind: 'solid', color: logo.backgroundColor } });
      if (logo.border && logo.borderWidth > 0) {
        const bw = logo.borderWidth;
        const inner = logo.background === 'circle'
          ? circle(cx, cy, half - bw)
          : roundRect(cx - half + bw, cy - half + bw, logoArea - 2 * bw, logoArea - 2 * bw, Math.max(0, logoArea * 0.2 - bw));
        items.push({ kind: 'path', role: 'logo-bg', paths: [shape, reverse(inner)], paint: { kind: 'solid', color: logo.borderColor } });
      }
    }
    const inset = logo.background === 'circle' ? logoSize * 0.15 : 0; // keep corners inside the circle
    items.push({ kind: 'image', href: logo.src!, x: cx - logoSize / 2 + inset, y: cy - logoSize / 2 + inset, w: logoSize - 2 * inset, h: logoSize - 2 * inset });
  }

  items.push(...layout.items);

  return {
    width: layout.width,
    height: layout.height,
    items,
    qrBox: { x: qx, y: qy, size: W },
    hasLogo: showLogo,
    logoCoverage: showLogo ? Math.min(1, (logo.background === 'circle' ? Math.PI * (logoArea / 2) ** 2 : logoArea ** 2) / (N * N)) : 0,
  };
}

/** Reserved module outside finders, timing lines and format/version areas → alignment pattern. */
function isAlignment(m: QrMatrix, x: number, y: number): boolean {
  const N = m.size;
  if (!m.reserved[y * N + x]) return false;
  if (x === 6 || y === 6) return false; // timing
  if ((x < 9 && y < 9) || (x >= N - 8 && y < 9) || (x < 9 && y >= N - 8)) return false; // finder + format
  if (m.version >= 7 && ((x >= N - 11 && y < 6) || (y >= N - 11 && x < 6))) return false; // version info
  return true;
}

function isFinder(N: number, x: number, y: number) {
  return (x < 7 && y < 7) || (x >= N - 7 && y < 7) || (x < 7 && y >= N - 7);
}

// ---------------------------------------------------------------------------
// CTA frames
// ---------------------------------------------------------------------------

interface FrameLayoutResult { width: number; height: number; qx: number; qy: number; items: SceneItem[] }

function layoutFrame(f: FrameSettings, W: number): FrameLayoutResult {
  const u = W / 100;
  const t = f.thickness * u;
  const pad = f.spacing * u;
  const fs = f.fontSize * u;
  const r = f.radius * u;
  const font = (f.font in FRAME_FONTS ? f.font : 'sans') as FontKey;
  const text = f.text.trim();
  const iconSize = f.icon !== 'none' ? fs * 1.05 : 0;
  const iconGap = iconSize ? fs * 0.45 : 0;
  const contentW = (text ? estimateTextWidth(text, fs, font) : 0) + iconSize + (text && iconSize ? iconGap : 0);
  const labelH = text || iconSize ? fs * 2.1 : 0;
  const top = f.position === 'top';
  const items: SceneItem[] = [];
  const solid = (color: string): Paint => ({ kind: 'solid', color });

  const label = (cx: number, cy: number, color: string) => {
    let x = cx - contentW / 2;
    if (iconSize) {
      const kind = f.icon === 'arrow' ? (top ? 'arrow-down' : 'arrow-up') : f.icon === 'scan' ? 'scan' : 'phone';
      const ix = x, iy = cy - iconSize / 2;
      items.push({ kind: 'path', role: 'icon', paint: solid(color), paths: ctaIcon(kind).map((p) => transformPath(p, (px, py) => [ix + px * iconSize, iy + py * iconSize])) });
      x += iconSize + (text ? iconGap : 0);
    }
    if (text) {
      const tw = contentW - iconSize - (iconSize ? iconGap : 0);
      items.push({ kind: 'text', text, x: x + tw / 2, y: cy + fs * 0.36, size: fs, font, color });
    }
  };

  const ringPaths = (x: number, y: number, w: number, h: number, rr: number, th: number): Path[] =>
    [roundRect(x, y, w, h, rr), reverse(roundRect(x + th, y + th, w - 2 * th, h - 2 * th, Math.max(0, rr - th)))];

  switch (f.layout) {
    case 'box': {
      // Solid frame with an attached label band.
      const inner = W + 2 * pad;
      const width = inner + 2 * t;
      const band = Math.max(labelH, t);
      const height = width + band - t;
      const wy = top ? band : t; // window y
      const outer = roundRect(0, 0, width, height, r);
      const win = reverse(roundRect(t, wy, inner, inner, Math.max(0, r - t)));
      items.push({ kind: 'path', role: 'frame', paths: [outer, win], paint: solid(f.color) });
      label(width / 2, top ? band / 2 : wy + inner + band / 2, f.textColor);
      return { width, height, qx: t + pad, qy: wy + pad, items };
    }
    case 'banner': {
      const inner = W + 2 * pad;
      const width = inner + 2 * t;
      const ribbonW = Math.max(width * 0.86, contentW + fs * 3);
      const extra = Math.max(0, ribbonW - width) / 2;
      const gap = fs * 0.5;
      const fullW = width + 2 * extra;
      const height = width + labelH + gap;
      const frameY = top ? labelH + gap : 0;
      items.push({ kind: 'path', role: 'frame', paths: ringPaths(extra, frameY, width, width, r, t), paint: solid(f.color) });
      const ry = top ? 0 : width + gap;
      const rx = (fullW - ribbonW) / 2;
      const notch = labelH * 0.35;
      items.push({
        kind: 'path', role: 'frame', paint: solid(f.color),
        paths: [polygon([[rx, ry], [rx + ribbonW, ry], [rx + ribbonW - notch, ry + labelH / 2], [rx + ribbonW, ry + labelH], [rx, ry + labelH], [rx + notch, ry + labelH / 2]])],
      });
      label(fullW / 2, ry + labelH / 2, f.textColor);
      return { width: fullW, height, qx: extra + t + pad, qy: frameY + t + pad, items };
    }
    case 'pill':
    case 'bubble': {
      const gap = fs * (f.layout === 'bubble' ? 1.1 : 0.6);
      const pillW = Math.min(Math.max(contentW + fs * 2.4, W * 0.5), W * 1.4);
      const width = Math.max(W + 2 * pad, pillW);
      const height = W + 2 * pad + gap + labelH;
      const qy = top ? labelH + gap + pad : pad;
      const py = top ? 0 : W + 2 * pad + gap;
      const px = (width - pillW) / 2;
      const rr = f.layout === 'pill' ? labelH / 2 : Math.min(r, labelH / 2);
      const paths: Path[] = [roundRect(px, py, pillW, labelH, rr)];
      if (f.layout === 'bubble') {
        const cx = width / 2, k = fs * 0.7;
        paths.push(top
          ? polygon([[cx - k, py + labelH - 0.01], [cx + k, py + labelH - 0.01], [cx, py + labelH + k * 0.9]])
          : polygon([[cx, py - k * 0.9], [cx + k, py + 0.01], [cx - k, py + 0.01]]));
      }
      items.push({ kind: 'path', role: 'frame', paths, paint: solid(f.color) });
      label(width / 2, py + labelH / 2, f.textColor);
      return { width, height, qx: (width - W) / 2, qy, items };
    }
    case 'tab': {
      const inner = W + 2 * pad;
      const width = inner + 2 * t;
      const tabW = Math.min(Math.max(contentW + fs * 2.4, width * 0.45), width);
      const height = width + labelH - t * 0.01;
      const frameY = top ? labelH : 0;
      items.push({ kind: 'path', role: 'frame', paths: ringPaths(0, frameY, width, width, r, t), paint: solid(f.color) });
      const tx = (width - tabW) / 2;
      const ty = top ? 0 : width - 0.01;
      const tr = Math.min(r, labelH * 0.6);
      items.push({
        kind: 'path', role: 'frame', paint: solid(f.color),
        paths: [roundRect(tx, ty, tabW, labelH + 0.02, top ? [tr, tr, 0, 0] : [0, 0, tr, tr])],
      });
      label(width / 2, ty + labelH / 2, f.textColor);
      return { width, height, qx: t + pad, qy: frameY + t + pad, items };
    }
    case 'ticket':
    case 'outline': {
      const th = f.layout === 'ticket' ? Math.max(t * 0.6, 0.35) : t;
      const inner = W + 2 * pad;
      const width = inner + 2 * th;
      const gap = fs * 0.4;
      const height = width + gap + labelH;
      const frameY = top ? labelH + gap : 0;
      if (f.layout === 'ticket') {
        items.push({ kind: 'stroke', color: f.color, width: th, dash: [th * 3, th * 2], paths: [roundRect(th / 2, frameY + th / 2, width - th, width - th, r)] });
      } else {
        items.push({ kind: 'path', role: 'frame', paths: ringPaths(0, frameY, width, width, r, th), paint: solid(f.color) });
      }
      label(width / 2, top ? labelH / 2 : width + gap + labelH / 2, f.textColor);
      return { width, height, qx: th + pad, qy: frameY + th + pad, items };
    }
    default:
      return { width: W, height: W, qx: 0, qy: 0, items };
  }
}
