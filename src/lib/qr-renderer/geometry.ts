/**
 * Minimal vector geometry used by every renderer. Paths only contain absolute
 * M / L / C / Z commands so they can be serialised to SVG, PDF and PostScript
 * without lossy conversion.
 */
export type Seg =
  | { t: 'M' | 'L'; x: number; y: number }
  | { t: 'C'; x1: number; y1: number; x2: number; y2: number; x: number; y: number }
  | { t: 'Z' };

export type Path = Seg[];

const K = 0.5522847498; // bezier circle constant

export function rect(x: number, y: number, w: number, h: number): Path {
  return [
    { t: 'M', x, y },
    { t: 'L', x: x + w, y },
    { t: 'L', x: x + w, y: y + h },
    { t: 'L', x, y: y + h },
    { t: 'Z' },
  ];
}

/** Rounded rectangle with independent corner radii [tl, tr, br, bl]. Clockwise. */
export function roundRect(x: number, y: number, w: number, h: number, r: number | [number, number, number, number]): Path {
  const max = Math.min(w, h) / 2;
  const [tl, tr, br, bl] = (typeof r === 'number' ? [r, r, r, r] : r).map((v) => Math.max(0, Math.min(max, v)));
  const p: Path = [{ t: 'M', x: x + tl, y }];
  p.push({ t: 'L', x: x + w - tr, y });
  if (tr) p.push({ t: 'C', x1: x + w - tr + tr * K, y1: y, x2: x + w, y2: y + tr - tr * K, x: x + w, y: y + tr });
  p.push({ t: 'L', x: x + w, y: y + h - br });
  if (br) p.push({ t: 'C', x1: x + w, y1: y + h - br + br * K, x2: x + w - br + br * K, y2: y + h, x: x + w - br, y: y + h });
  p.push({ t: 'L', x: x + bl, y: y + h });
  if (bl) p.push({ t: 'C', x1: x + bl - bl * K, y1: y + h, x2: x, y2: y + h - bl + bl * K, x, y: y + h - bl });
  p.push({ t: 'L', x, y: y + tl });
  if (tl) p.push({ t: 'C', x1: x, y1: y + tl - tl * K, x2: x + tl - tl * K, y2: y, x: x + tl, y });
  p.push({ t: 'Z' });
  return p;
}

export function ellipse(cx: number, cy: number, rx: number, ry: number): Path {
  const ox = rx * K, oy = ry * K;
  return [
    { t: 'M', x: cx, y: cy - ry },
    { t: 'C', x1: cx + ox, y1: cy - ry, x2: cx + rx, y2: cy - oy, x: cx + rx, y: cy },
    { t: 'C', x1: cx + rx, y1: cy + oy, x2: cx + ox, y2: cy + ry, x: cx, y: cy + ry },
    { t: 'C', x1: cx - ox, y1: cy + ry, x2: cx - rx, y2: cy + oy, x: cx - rx, y: cy },
    { t: 'C', x1: cx - rx, y1: cy - oy, x2: cx - ox, y2: cy - ry, x: cx, y: cy - ry },
    { t: 'Z' },
  ];
}

export const circle = (cx: number, cy: number, r: number) => ellipse(cx, cy, r, r);

export function polygon(points: [number, number][]): Path {
  const p: Path = points.map(([x, y], i) => ({ t: i === 0 ? 'M' : 'L', x, y }) as Seg);
  p.push({ t: 'Z' });
  return p;
}

/** Diamond (rotated square) centred at cx,cy with half-diagonal r. */
export function diamond(cx: number, cy: number, r: number): Path {
  return polygon([[cx, cy - r], [cx + r, cy], [cx, cy + r], [cx - r, cy]]);
}

/** Diamond with concave-free, softly bulged edges. */
export function softDiamond(cx: number, cy: number, r: number, bulge = 0.32): Path {
  const b = r * bulge;
  const pts: [number, number][] = [[cx, cy - r], [cx + r, cy], [cx, cy + r], [cx - r, cy]];
  const p: Path = [{ t: 'M', x: pts[0][0], y: pts[0][1] }];
  for (let i = 0; i < 4; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[(i + 1) % 4];
    // push control points outward from the centre
    const mx = (ax + bx) / 2 - cx, my = (ay + by) / 2 - cy;
    const len = Math.hypot(mx, my) || 1;
    const ux = (mx / len) * b, uy = (my / len) * b;
    p.push({ t: 'C', x1: ax + (bx - ax) / 3 + ux, y1: ay + (by - ay) / 3 + uy, x2: ax + ((bx - ax) * 2) / 3 + ux, y2: ay + ((by - ay) * 2) / 3 + uy, x: bx, y: by });
  }
  p.push({ t: 'Z' });
  return p;
}

/** Superellipse approximation (squircle) built from four cubic curves. */
export function squircle(x: number, y: number, w: number, h: number, k = 0.92): Path {
  const cx = x + w / 2, cy = y + h / 2, rx = w / 2, ry = h / 2;
  const ox = rx * k, oy = ry * k;
  return [
    { t: 'M', x: cx, y },
    { t: 'C', x1: cx + ox, y1: y, x2: x + w, y2: cy - oy, x: x + w, y: cy },
    { t: 'C', x1: x + w, y1: cy + oy, x2: cx + ox, y2: y + h, x: cx, y: y + h },
    { t: 'C', x1: cx - ox, y1: y + h, x2: x, y2: cy + oy, x, y: cy },
    { t: 'C', x1: x, y1: cy - oy, x2: cx - ox, y2: y, x: cx, y },
    { t: 'Z' },
  ];
}

export function star(cx: number, cy: number, outer: number, inner: number, points = 5): Path {
  const pts: [number, number][] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return polygon(pts);
}

export function cross(cx: number, cy: number, r: number, arm: number): Path {
  const a = arm / 2;
  return polygon([
    [cx - a, cy - r], [cx + a, cy - r], [cx + a, cy - a], [cx + r, cy - a], [cx + r, cy + a], [cx + a, cy + a],
    [cx + a, cy + r], [cx - a, cy + r], [cx - a, cy + a], [cx - r, cy + a], [cx - r, cy - a], [cx - a, cy - a],
  ]);
}

/** Reverse a single closed subpath (used to punch holes with nonzero fill). */
export function reverse(path: Path): Path {
  const pts: { x: number; y: number }[] = [];
  const segs = path.filter((s) => s.t !== 'Z');
  // Build list of (start point, segment) so we can walk backwards.
  let cur = { x: 0, y: 0 };
  const items: { from: { x: number; y: number }; seg: Seg }[] = [];
  for (const s of segs) {
    if (s.t === 'M') { cur = { x: s.x, y: s.y }; pts.push(cur); continue; }
    items.push({ from: cur, seg: s });
    if (s.t === 'L' || s.t === 'C') cur = { x: s.x, y: s.y };
  }
  const out: Path = [{ t: 'M', x: cur.x, y: cur.y }];
  for (let i = items.length - 1; i >= 0; i--) {
    const { from, seg } = items[i];
    if (seg.t === 'L') out.push({ t: 'L', x: from.x, y: from.y });
    else if (seg.t === 'C') out.push({ t: 'C', x1: seg.x2, y1: seg.y2, x2: seg.x1, y2: seg.y1, x: from.x, y: from.y });
  }
  out.push({ t: 'Z' });
  return out;
}

export type Transform = (x: number, y: number) => [number, number];

export function transformPath(path: Path, fn: Transform): Path {
  return path.map((s) => {
    if (s.t === 'Z') return s;
    if (s.t === 'C') {
      const [x1, y1] = fn(s.x1, s.y1);
      const [x2, y2] = fn(s.x2, s.y2);
      const [x, y] = fn(s.x, s.y);
      return { t: 'C', x1, y1, x2, y2, x, y };
    }
    const [x, y] = fn(s.x, s.y);
    return { t: s.t, x, y };
  });
}

/** Rotation (multiples of 90°) and flips around a centre point. */
export function orient(cx: number, cy: number, rotation: number, flipH: boolean, flipV: boolean): Transform {
  const rad = (rotation * Math.PI) / 180;
  const cos = Math.round(Math.cos(rad)), sin = Math.round(Math.sin(rad));
  return (x, y) => {
    let dx = x - cx, dy = y - cy;
    if (flipH) dx = -dx;
    if (flipV) dy = -dy;
    return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos];
  };
}

const f = (n: number) => (Math.round(n * 1000) / 1000).toString();

export function toSvgD(paths: Path[], scale = 1, ox = 0, oy = 0): string {
  let d = '';
  for (const p of paths) {
    for (const s of p) {
      if (s.t === 'Z') d += 'Z';
      else if (s.t === 'C') d += `C${f(ox + s.x1 * scale)} ${f(oy + s.y1 * scale)} ${f(ox + s.x2 * scale)} ${f(oy + s.y2 * scale)} ${f(ox + s.x * scale)} ${f(oy + s.y * scale)}`;
      else d += `${s.t}${f(ox + s.x * scale)} ${f(oy + s.y * scale)}`;
    }
  }
  return d;
}

/** PostScript path (y axis flipped: PS origin is bottom-left). */
export function toPostScript(paths: Path[], scale: number, height: number, ox = 0, oy = 0): string {
  const lines: string[] = [];
  const X = (v: number) => f(ox + v * scale);
  const Y = (v: number) => f(height - (oy + v * scale));
  for (const p of paths) {
    for (const s of p) {
      if (s.t === 'Z') lines.push('closepath');
      else if (s.t === 'M') lines.push(`${X(s.x)} ${Y(s.y)} moveto`);
      else if (s.t === 'L') lines.push(`${X(s.x)} ${Y(s.y)} lineto`);
      else if (s.t === 'C') lines.push(`${X(s.x1)} ${Y(s.y1)} ${X(s.x2)} ${Y(s.y2)} ${X(s.x)} ${Y(s.y)} curveto`);
    }
  }
  return lines.join('\n');
}
