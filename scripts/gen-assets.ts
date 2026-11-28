/**
 * Generates PNG icons and the Open Graph image from the brand mark and a real
 * QR code rendered by Qreate's own engine. Run with `npm run assets`.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { renderQr } from '../src/lib/qr-engine';
import { DEFAULT_DESIGN, cloneDesign } from '../src/constants/design';
import { rasterize } from '../tests/unit/helpers/rasterize';

type RGBA = [number, number, number, number];
const hex = (h: string, a = 255): RGBA => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), a];

function crc32(buf: Buffer): number {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(w: number, h: number, px: Uint8ClampedArray): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; Buffer.from(px.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/** Signed distance to a rounded rectangle. */
function sdRound(x: number, y: number, rx: number, ry: number, w: number, h: number, r: number) {
  const cx = rx + w / 2, cy = ry + h / 2;
  const qx = Math.abs(x - cx) - (w / 2 - r), qy = Math.abs(y - cy) - (h / 2 - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

class Canvas {
  px: Uint8ClampedArray;
  constructor(public w: number, public h: number, bg: RGBA) {
    this.px = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) this.px.set(bg, i * 4);
  }
  blend(i: number, c: RGBA, cov: number) {
    const a = (c[3] / 255) * cov;
    for (let k = 0; k < 3; k++) this.px[i + k] = this.px[i + k] * (1 - a) + c[k] * a;
    this.px[i + 3] = Math.max(this.px[i + 3], a * 255);
  }
  roundRect(x: number, y: number, w: number, h: number, r: number, c: RGBA) {
    for (let py = Math.floor(y) - 1; py < y + h + 1; py++) for (let px = Math.floor(x) - 1; px < x + w + 1; px++) {
      if (px < 0 || py < 0 || px >= this.w || py >= this.h) continue;
      const d = sdRound(px + 0.5, py + 0.5, x, y, w, h, r);
      const cov = Math.max(0, Math.min(1, 0.5 - d));
      if (cov > 0) this.blend((py * this.w + px) * 4, c, cov);
    }
  }
  /** Brand mark on a 32-unit grid at (x, y) with scale s. */
  mark(x: number, y: number, s: number) {
    this.roundRect(x + 2 * s, y + 2 * s, 24 * s, 24 * s, 7 * s, hex('#1649DB'));
    this.roundRect(x + 7.5 * s, y + 7.5 * s, 13 * s, 13 * s, 3.5 * s, hex('#FFFFFF'));
    this.roundRect(x + 11 * s, y + 11 * s, 6 * s, 6 * s, 1.6 * s, hex('#1649DB'));
    this.roundRect(x + 21 * s, y + 21 * s, 9 * s, 9 * s, 2.8 * s, hex('#FF7824'));
  }
  image(src: { data: Uint8ClampedArray; width: number; height: number }, ox: number, oy: number) {
    for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) {
      const i = (y * src.width + x) * 4, j = ((oy + y) * this.w + ox + x) * 4;
      this.px[j] = src.data[i]; this.px[j + 1] = src.data[i + 1]; this.px[j + 2] = src.data[i + 2]; this.px[j + 3] = 255;
    }
  }
}

mkdirSync('public/icons', { recursive: true });

for (const size of [180, 192, 512]) {
  const c = new Canvas(size, size, hex('#FFFFFF', size === 180 ? 255 : 0));
  const pad = size * 0.08;
  c.mark(pad, pad, (size - 2 * pad) / 32);
  writeFileSync(`public/icons/${size === 180 ? 'apple-touch-icon' : `icon-${size}`}.png`, png(size, size, c.px));
}

// Open Graph image: brand mark + a real, scannable styled QR code.
const og = new Canvas(1200, 630, hex('#F8FAFC'));
og.roundRect(0, 0, 1200, 630, 0, hex('#F8FAFC'));
og.roundRect(60, 60, 1080, 510, 28, hex('#FFFFFF'));
og.mark(170, 155, 10);
const d = cloneDesign(DEFAULT_DESIGN);
d.body = 'rounded';
d.foreground = { type: 'linear', color: '#1649DB', color2: '#0F172A', angle: 45 };
d.eyes = d.eyes.map((e) => ({ ...e, frameShape: 'extra-rounded', centerShape: 'rounded', centerColor: '#FF7824' })) as typeof d.eyes;
d.margin = 2;
const { scene } = renderQr('https://qreate.app', d);
const qr = rasterize(scene, Math.floor(400 / scene.width));
og.image(qr, 1080 - qr.width - 20, Math.round((630 - qr.height) / 2));
writeFileSync('public/icons/og-image.png', png(1200, 630, og.px));
console.log('Generated icons and og-image.png');
