import { decodeCanvas, svgToCanvas } from '@/lib/qr-validator/decode';
import { blobToCanvas, type ExportFormat } from './index';

export interface ExportCheck {
  ok: boolean;
  method: 'decoded' | 'structure';
  message: string;
}

const head = async (blob: Blob, n: number) => new TextDecoder('latin1').decode(new Uint8Array(await blob.slice(0, n).arrayBuffer()));
const tail = async (blob: Blob, n: number) => new TextDecoder('latin1').decode(new Uint8Array(await blob.slice(Math.max(0, blob.size - n)).arrayBuffer()));

/** Independently checks an exported file: rasters and SVG are decoded again; PDF/EPS are validated structurally. */
export async function verifyExport(blob: Blob, format: ExportFormat, expected: string): Promise<ExportCheck> {
  try {
    if (format === 'png' || format === 'jpeg' || format === 'webp') {
      const sig = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
      const valid = format === 'png' ? sig[0] === 0x89 && sig[1] === 0x50 : format === 'jpeg' ? sig[0] === 0xff && sig[1] === 0xd8 : String.fromCharCode(...sig.subarray(8, 12)) === 'WEBP';
      if (!valid) return { ok: false, method: 'structure', message: `The file is not a valid ${format.toUpperCase()}.` };
      const decoded = await decodeCanvas(await blobToCanvas(blob));
      return decoded === expected
        ? { ok: true, method: 'decoded', message: 'Exported image scanned successfully.' }
        : { ok: false, method: 'decoded', message: 'The exported image could not be decoded. Try a larger size or a simpler style.' };
    }
    if (format === 'svg') {
      const text = await blob.text();
      const m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(text);
      const aspect = m ? Number(m[2]) / Number(m[1]) : 1;
      const decoded = await decodeCanvas(await svgToCanvas(text, 600, Math.round(600 * aspect), '#FFFFFF'));
      return decoded === expected
        ? { ok: true, method: 'decoded', message: 'Exported SVG scanned successfully.' }
        : { ok: false, method: 'decoded', message: 'The exported SVG could not be decoded.' };
    }
    if (format === 'pdf') {
      const ok = (await head(blob, 5)) === '%PDF-' && (await tail(blob, 32)).includes('%%EOF');
      return { ok, method: 'structure', message: ok ? 'Valid PDF document created.' : 'PDF structure check failed.' };
    }
    const h = await head(blob, 200);
    const ok = h.startsWith('%!PS-Adobe-3.0 EPSF-3.0') && /%%BoundingBox: 0 0 \d+ \d+/.test(h) && (await tail(blob, 20)).includes('%%EOF');
    return { ok, method: 'structure', message: ok ? 'Valid EPS (EPSF-3.0) vector file created.' : 'EPS structure check failed.' };
  } catch {
    return { ok: false, method: 'structure', message: 'Could not verify the exported file.' };
  }
}
