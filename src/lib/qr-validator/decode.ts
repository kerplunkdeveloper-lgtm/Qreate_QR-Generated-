type JsQR = typeof import('jsqr').default;
let jsqrPromise: Promise<JsQR> | null = null;
/** jsQR is loaded on demand so it never blocks first paint. */
export function loadJsQR(): Promise<JsQR> {
  jsqrPromise ??= import('jsqr').then((m) => m.default);
  return jsqrPromise;
}

/** Load any image source (URL, blob, data URL) into an HTMLImageElement. */
export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load image'));
    img.src = src;
  });
}

/** Rasterises an SVG string to a canvas at the given pixel size. */
export async function svgToCanvas(svg: string, width: number, height: number, background?: string): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = await loadImage(url);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    if (background) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, width, height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function decodeCanvas(canvas: HTMLCanvasElement): Promise<string | null> {
  const jsQR = await loadJsQR();
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return jsQR(data, width, height, { inversionAttempts: 'attemptBoth' })?.data ?? null;
}

/** Draws an arbitrary image onto a white canvas (max dimension capped) for decoding. */
export function imageToCanvas(img: CanvasImageSource & { width: number; height: number }, maxDim = 1400): HTMLCanvasElement {
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Decodes a QR from an uploaded/pasted image file. */
export async function decodeImageBlob(blob: Blob): Promise<string | null> {
  const url = URL.createObjectURL(blob);
  try {
    const img = await loadImage(url);
    // Try the natural size first, then smaller scales (helps with huge photos).
    for (const max of [1400, 900, 600, 2400]) {
      const r = await decodeCanvas(imageToCanvas(img, max));
      if (r !== null) return r;
    }
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export interface VerifyResult {
  ok: boolean;
  decoded: string | null;
}

/**
 * Real verification: rasterise the generated SVG and decode it with jsQR.
 * Transparent designs are composited on white (the recommended use).
 */
export async function verifySvg(svg: string, expected: string, size = 480, aspect = 1): Promise<VerifyResult> {
  const canvas = await svgToCanvas(svg, size, Math.round(size * aspect), '#FFFFFF');
  const decoded = await decodeCanvas(canvas);
  return { ok: decoded === expected, decoded };
}

export interface StressResult {
  label: string;
  ok: boolean;
  decoded: string | null;
}

/** Print & scan stress tests: small sizes, re-compressed JPEG, blur. */
export async function stressTest(svg: string, expected: string, aspect = 1): Promise<StressResult[]> {
  const results: StressResult[] = [];
  for (const px of [320, 160, 110]) {
    const c = await svgToCanvas(svg, px, Math.round(px * aspect), '#FFFFFF');
    const d = await decodeCanvas(c);
    results.push({ label: `Small image (${px}px)`, ok: d === expected, decoded: d });
  }
  // Reduced quality: downscale, heavy JPEG, then blur.
  const base = await svgToCanvas(svg, 240, Math.round(240 * aspect), '#FFFFFF');
  const jpegUrl = base.toDataURL('image/jpeg', 0.25);
  const img = await loadImage(jpegUrl);
  const blurred = document.createElement('canvas');
  blurred.width = img.width;
  blurred.height = img.height;
  const ctx = blurred.getContext('2d', { willReadFrequently: true })!;
  ctx.filter = 'blur(0.8px) contrast(0.85)';
  ctx.drawImage(img, 0, 0);
  const d = await decodeCanvas(blurred);
  results.push({ label: 'Low quality (JPEG 25% + blur)', ok: d === expected, decoded: d });
  return results;
}
