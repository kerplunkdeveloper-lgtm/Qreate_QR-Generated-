/** Embeds DPI metadata into PNG (pHYs chunk) and JPEG (JFIF APP0 density). */

let CRC_TABLE: Uint32Array | null = null;
function crc32(bytes: Uint8Array): number {
  if (!CRC_TABLE) {
    CRC_TABLE = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      CRC_TABLE[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

export function setPngDpi(png: Uint8Array<ArrayBuffer>, dpi: number): Uint8Array<ArrayBuffer> {
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  if (!sig.every((b, i) => png[i] === b)) return png;
  const ppm = Math.round(dpi / 0.0254);
  const chunk = new Uint8Array(21);
  const dv = new DataView(chunk.buffer);
  dv.setUint32(0, 9);
  chunk.set([0x70, 0x48, 0x59, 0x73], 4); // "pHYs"
  dv.setUint32(8, ppm);
  dv.setUint32(12, ppm);
  chunk[16] = 1; // unit: metre
  dv.setUint32(17, crc32(chunk.subarray(4, 17)));
  // Drop any existing pHYs, insert ours after IHDR (8 sig + 25 IHDR).
  const parts: Uint8Array<ArrayBuffer>[] = [png.subarray(0, 33), chunk];
  let off = 33;
  while (off < png.length) {
    const len = new DataView(png.buffer, png.byteOffset + off).getUint32(0);
    const type = String.fromCharCode(...png.subarray(off + 4, off + 8));
    const end = off + 12 + len;
    if (type !== 'pHYs') parts.push(png.subarray(off, end));
    off = end;
  }
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

export function setJpegDpi(jpg: Uint8Array<ArrayBuffer>, dpi: number): Uint8Array<ArrayBuffer> {
  // FFD8 FFE0 len "JFIF\0" ver(2) units(1) xd(2) yd(2)
  if (jpg[0] !== 0xff || jpg[1] !== 0xd8 || jpg[2] !== 0xff || jpg[3] !== 0xe0) return jpg;
  if (String.fromCharCode(...jpg.subarray(6, 10)) !== 'JFIF') return jpg;
  const out = jpg.slice();
  out[13] = 1;
  out[14] = (dpi >> 8) & 0xff; out[15] = dpi & 0xff;
  out[16] = (dpi >> 8) & 0xff; out[17] = dpi & 0xff;
  return out;
}

export function readPngDpi(png: Uint8Array): number | null {
  let off = 8;
  while (off < png.length) {
    const dv = new DataView(png.buffer, png.byteOffset + off);
    const len = dv.getUint32(0);
    const type = String.fromCharCode(...png.subarray(off + 4, off + 8));
    if (type === 'pHYs') return Math.round(dv.getUint32(8) * 0.0254);
    off += 12 + len;
  }
  return null;
}
