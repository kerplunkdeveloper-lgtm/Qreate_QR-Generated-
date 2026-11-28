import type { QrDesign } from '@/types/qr';
import { createMatrix } from '@/lib/qr-engine/matrix';
import { buildScene, type Scene } from '@/lib/qr-renderer/scene';
import { sceneToSvg } from '@/lib/qr-renderer/svg';
import { loadImage, svgToCanvas } from '@/lib/qr-validator/decode';
import { sceneToEps } from './eps';
import { setJpegDpi, setPngDpi } from './dpi';

export type ExportFormat = 'png' | 'jpeg' | 'webp' | 'svg' | 'pdf' | 'eps';

export interface PdfOptions {
  page: 'fit' | 'a4' | 'letter' | 'custom';
  widthMm: number;
  heightMm: number;
  qrSizeMm: number;
  copies: number;
  marginMm: number;
  vector: boolean;
}

export interface ExportOptions {
  format: ExportFormat;
  size: number; // pixel width for raster, also defines SVG width attribute
  filename: string;
  background: 'design' | 'transparent' | 'white';
  includeFrame: boolean;
  includeLogo: boolean;
  quality: number; // 0..1 for jpeg/webp
  dpi: number | null;
  printSizeMm: number; // used for EPS (points) and PDF "fit"
  pdf: PdfOptions;
}

export const DEFAULT_EXPORT: ExportOptions = {
  format: 'png', size: 1024, filename: 'qreate-qr', background: 'design', includeFrame: true, includeLogo: true,
  quality: 0.92, dpi: 300, printSizeMm: 50,
  pdf: { page: 'a4', widthMm: 210, heightMm: 297, qrSizeMm: 50, copies: 1, marginMm: 12, vector: true },
};

export const MIME: Record<ExportFormat, string> = {
  png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml', pdf: 'application/pdf', eps: 'application/postscript',
};
export const EXT: Record<ExportFormat, string> = { png: 'png', jpeg: 'jpg', webp: 'webp', svg: 'svg', pdf: 'pdf', eps: 'eps' };

export interface ExportResult {
  blob: Blob;
  filename: string;
  warnings: string[];
}

export function sanitizeFilename(name: string): string {
  const s = name.normalize('NFKC').replace(/[\\/:*?"<>|\x00-\x1f]+/g, '-').replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 80);
  return s || 'qreate-qr';
}

function sceneFor(payload: string, design: QrDesign, o: Pick<ExportOptions, 'background' | 'includeFrame' | 'includeLogo' | 'format'>, logoOverride?: string): Scene {
  const matrix = createMatrix(payload, { ecl: design.errorCorrection, version: design.version, mask: design.mask });
  let bg: 'transparent' | string | null = null;
  if (o.background === 'transparent' && o.format !== 'jpeg') bg = 'transparent';
  else if (o.background === 'white' || (o.format === 'jpeg' && design.background.type === 'transparent')) bg = '#FFFFFF';
  const d = logoOverride ? { ...design, logo: { ...design.logo, src: logoOverride } } : design;
  return buildScene(matrix, d, { includeFrame: o.includeFrame, includeLogo: o.includeLogo, background: bg });
}

export function exportSvgString(payload: string, design: QrDesign, o: ExportOptions): string {
  return sceneToSvg(sceneFor(payload, design, o), { width: o.size });
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error(`This browser cannot encode ${type}.`))), type, quality));
}

/** Converts SVG/WebP logos to PNG so PDF renderers can embed them. */
async function logoAsPng(src: string): Promise<string> {
  if (src.startsWith('data:image/png') || src.startsWith('data:image/jpeg')) return src;
  const img = await loadImage(src);
  const c = document.createElement('canvas');
  const dim = 512;
  const s = dim / Math.max(img.width || dim, img.height || dim);
  c.width = Math.round((img.width || dim) * s);
  c.height = Math.round((img.height || dim) * s);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}

export async function exportQr(payload: string, design: QrDesign, o: ExportOptions): Promise<ExportResult> {
  const filename = `${sanitizeFilename(o.filename)}.${EXT[o.format]}`;
  const warnings: string[] = [];
  if (o.format === 'jpeg' && o.background === 'transparent') warnings.push('JPEG does not support transparency, so a white background was used.');

  if (o.format === 'svg') {
    const svg = `<?xml version="1.0" encoding="UTF-8"?>\n${exportSvgString(payload, design, o)}`;
    return { blob: new Blob([svg], { type: MIME.svg }), filename, warnings };
  }

  if (o.format === 'eps') {
    const scene = sceneFor(payload, design, o);
    const widthPt = (o.printSizeMm / 25.4) * 72;
    const r = sceneToEps(scene, widthPt, o.filename);
    return { blob: new Blob([r.eps], { type: MIME.eps }), filename, warnings: [...warnings, ...r.warnings] };
  }

  if (o.format === 'pdf') {
    const blob = await exportPdf(payload, design, o, warnings);
    return { blob, filename, warnings };
  }

  // Raster formats
  const scene = sceneFor(payload, design, o);
  const width = Math.round(o.size);
  const height = Math.round((width * scene.height) / scene.width);
  if (width * height > 8192 * 8192) throw new Error('That resolution is larger than browsers can render. Choose 8192px or less.');
  const svg = sceneToSvg(scene, { width });
  const opaque = o.format === 'jpeg' ? '#FFFFFF' : undefined;
  const canvas = await svgToCanvas(svg, width, height, opaque);
  let blob = await canvasToBlob(canvas, MIME[o.format], o.format === 'png' ? undefined : o.quality);
  if (o.format === 'webp' && blob.type !== 'image/webp') {
    throw new Error('This browser cannot create WebP files. Choose PNG or JPEG instead.');
  }
  if (o.dpi && (o.format === 'png' || o.format === 'jpeg')) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const fixed = o.format === 'png' ? setPngDpi(bytes, o.dpi) : setJpegDpi(bytes, o.dpi);
    blob = new Blob([fixed], { type: MIME[o.format] });
  }
  if (o.dpi && o.format === 'webp') warnings.push('WebP files cannot store DPI metadata.');
  return { blob, filename, warnings };
}

async function exportPdf(payload: string, design: QrDesign, o: ExportOptions, warnings: string[]): Promise<Blob> {
  const [{ jsPDF }, svg2pdf] = await Promise.all([import('jspdf'), o.pdf.vector ? import('svg2pdf.js') : Promise.resolve(null)]);
  const logo = o.includeLogo && design.logo.src ? await logoAsPng(design.logo.src) : undefined;
  const scene = sceneFor(payload, design, o, logo);
  const aspect = scene.height / scene.width;
  const p = o.pdf;
  const qrW = p.page === 'fit' ? o.printSizeMm : p.qrSizeMm;
  const qrH = qrW * aspect;
  let pw: number, ph: number;
  if (p.page === 'fit') { pw = qrW; ph = qrH; }
  else if (p.page === 'a4') { pw = 210; ph = 297; }
  else if (p.page === 'letter') { pw = 215.9; ph = 279.4; }
  else { pw = Math.max(20, p.widthMm); ph = Math.max(20, p.heightMm); }

  const doc = new jsPDF({ unit: 'mm', format: [pw, ph], orientation: pw > ph ? 'landscape' : 'portrait', compress: true });
  doc.setProperties({ title: o.filename, creator: 'Qreate' });

  // Grid placement for multiple copies
  const positions: [number, number][] = [];
  if (p.page === 'fit') positions.push([0, 0]);
  else {
    const m = p.marginMm, gap = Math.max(4, qrW * 0.12);
    const cols = Math.max(1, Math.floor((pw - 2 * m + gap) / (qrW + gap)));
    const rows = Math.max(1, Math.floor((ph - 2 * m + gap) / (qrH + gap)));
    const count = Math.max(1, Math.min(p.copies, cols * rows));
    if (p.copies > cols * rows) warnings.push(`Only ${cols * rows} copies fit on one page at this size.`);
    if (qrW > pw - 2 * m) warnings.push('The QR code is larger than the printable page area.');
    const usedCols = Math.min(cols, count), usedRows = Math.ceil(count / cols);
    const gridW = usedCols * qrW + (usedCols - 1) * gap, gridH = usedRows * qrH + (usedRows - 1) * gap;
    const sx = (pw - gridW) / 2, sy = count === 1 ? (ph - qrH) / 2 : Math.max(m, (ph - gridH) / 2);
    for (let i = 0; i < count; i++) positions.push([sx + (i % cols) * (qrW + gap), sy + Math.floor(i / cols) * (qrH + gap)]);
  }

  let usedVector = false;
  if (svg2pdf) {
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:-99999px;top:0;width:0;height:0;overflow:hidden';
    document.body.appendChild(host);
    try {
      const svgText = sceneToSvg(scene, { width: 1000 });
      for (const [x, y] of positions) {
        host.innerHTML = '';
        const el = new DOMParser().parseFromString(svgText, 'image/svg+xml').documentElement;
        host.appendChild(document.importNode(el, true));
        await svg2pdf.svg2pdf(host.firstElementChild as SVGElement, doc, { x, y, width: qrW, height: qrH });
      }
      usedVector = true;
    } catch {
      warnings.push('Vector PDF rendering failed for this design, so a high-resolution image was embedded instead.');
    } finally {
      host.remove();
    }
  }
  if (!usedVector) {
    const px = Math.min(4096, Math.round((qrW / 25.4) * 600));
    const canvas = await svgToCanvas(sceneToSvg(scene, { width: px }), px, Math.round(px * aspect));
    const data = canvas.toDataURL('image/png');
    for (const [x, y] of positions) doc.addImage(data, 'PNG', x, y, qrW, qrH, 'qr', 'FAST');
  }
  return doc.output('blob');
}

/** Renders a raster export and returns it as an object URL-safe canvas for decoding. */
export async function blobToCanvas(blob: Blob): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(blob);
  try {
    const img = await loadImage(url);
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0);
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
}
