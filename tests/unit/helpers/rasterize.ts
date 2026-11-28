/**
 * Test-only software rasteriser: renders a Scene's solid/gradient paths to RGBA
 * (nonzero winding, pixel-centre sampling) so jsQR can independently decode
 * what the renderer produced without a browser.
 */
import type { Path } from '@/lib/qr-renderer/geometry';
import type { Paint, Scene } from '@/lib/qr-renderer/scene';

type Edge = { x0: number; y0: number; x1: number; y1: number };

function flatten(paths: Path[], scale: number): Edge[] {
  const edges: Edge[] = [];
  for (const p of paths) {
    let sx = 0, sy = 0, cx = 0, cy = 0;
    const line = (x: number, y: number) => { edges.push({ x0: cx, y0: cy, x1: x, y1: y }); cx = x; cy = y; };
    for (const s of p) {
      if (s.t === 'M') { sx = cx = s.x * scale; sy = cy = s.y * scale; }
      else if (s.t === 'L') line(s.x * scale, s.y * scale);
      else if (s.t === 'C') {
        const x0 = cx, y0 = cy;
        const steps = 8;
        for (let i = 1; i <= steps; i++) {
          const t = i / steps, u = 1 - t;
          const x = u * u * u * x0 + 3 * u * u * t * s.x1 * scale + 3 * u * t * t * s.x2 * scale + t * t * t * s.x * scale;
          const y = u * u * u * y0 + 3 * u * u * t * s.y1 * scale + 3 * u * t * t * s.y2 * scale + t * t * t * s.y * scale;
          line(x, y);
        }
      } else line(sx, sy);
    }
  }
  return edges;
}

function hex(c: string): [number, number, number] {
  let h = c.replace('#', '');
  if (h.length === 3) h = h.split('').map((x) => x + x).join('');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function colorAt(p: Paint, x: number, y: number): [number, number, number] {
  if (p.kind === 'solid') return hex(p.color);
  const a = hex(p.c1), b = hex(p.c2);
  let t: number;
  if (p.kind === 'linear') {
    const dx = p.x2 - p.x1, dy = p.y2 - p.y1;
    t = ((x - p.x1) * dx + (y - p.y1) * dy) / (dx * dx + dy * dy || 1);
  } else t = Math.hypot(x - p.cx, y - p.cy) / p.r;
  t = Math.max(0, Math.min(1, t));
  return [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t)) as [number, number, number];
}

export function rasterize(scene: Scene, pxPerUnit: number): { data: Uint8ClampedArray; width: number; height: number } {
  const width = Math.ceil(scene.width * pxPerUnit), height = Math.ceil(scene.height * pxPerUnit);
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (const it of scene.items) {
    if (it.kind !== 'path') continue;
    const edges = flatten(it.paths, pxPerUnit);
    for (let py = 0; py < height; py++) {
      const y = py + 0.5;
      const xs: { x: number; w: number }[] = [];
      for (const e of edges) {
        if ((e.y0 <= y && e.y1 > y) || (e.y1 <= y && e.y0 > y)) {
          xs.push({ x: e.x0 + ((y - e.y0) / (e.y1 - e.y0)) * (e.x1 - e.x0), w: e.y1 > e.y0 ? 1 : -1 });
        }
      }
      if (!xs.length) continue;
      xs.sort((a, b) => a.x - b.x);
      let wind = 0;
      for (let i = 0; i < xs.length - 1; i++) {
        wind += xs[i].w;
        if (wind === 0) continue;
        const from = Math.max(0, Math.ceil(xs[i].x - 0.5)), to = Math.min(width - 1, Math.floor(xs[i + 1].x - 0.5));
        for (let px = from; px <= to; px++) {
          const [r, g, b] = colorAt(it.paint, (px + 0.5) / pxPerUnit, y / pxPerUnit);
          const o = (py * width + px) * 4;
          data[o] = r; data[o + 1] = g; data[o + 2] = b; data[o + 3] = 255;
        }
      }
    }
  }
  return { data, width, height };
}
