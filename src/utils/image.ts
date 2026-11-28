import { loadImage } from '@/lib/qr-validator/decode';

export const MAX_LOGO_BYTES = 5 * 1024 * 1024;
const ACCEPTED = ['image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml', 'image/webp'];
export const LOGO_ACCEPT = '.png,.jpg,.jpeg,.svg,.webp,image/png,image/jpeg,image/svg+xml,image/webp';

const FORBIDDEN_ELEMENTS = ['script', 'foreignObject', 'iframe', 'object', 'embed', 'audio', 'video', 'canvas', 'handler', 'listener', 'animate', 'set', 'animateMotion', 'animateTransform'];

/**
 * Strict SVG sanitiser: rejects active content outright instead of trying to
 * repair it, and strips any remaining external references.
 */
export function sanitizeSvg(text: string): string {
  if (/<!ENTITY|<!DOCTYPE/i.test(text)) throw new Error('SVG files with DOCTYPE or entity declarations are not allowed.');
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
  const root = doc.documentElement;
  if (!root || root.nodeName.toLowerCase() !== 'svg' || doc.getElementsByTagName('parsererror').length) {
    throw new Error('This SVG file is corrupted or not a valid SVG.');
  }
  for (const tag of FORBIDDEN_ELEMENTS) {
    if (root.getElementsByTagName(tag).length || root.getElementsByTagNameNS('*', tag).length) {
      throw new Error(`Unsafe SVG content rejected (<${tag}> elements are not allowed).`);
    }
  }
  const all = [root, ...Array.from(root.getElementsByTagName('*'))];
  for (const el of all) {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const val = attr.value.trim();
      if (name.startsWith('on')) throw new Error('Unsafe SVG content rejected (event handler attributes are not allowed).');
      if ((name === 'href' || name === 'xlink:href' || name === 'src') && !/^#|^data:image\/(png|jpe?g|webp|gif);base64,/i.test(val)) {
        if (/^\s*javascript:/i.test(val)) throw new Error('Unsafe SVG content rejected (script URLs are not allowed).');
        el.removeAttribute(attr.name); // external resources are never loaded
      }
      if (name === 'style' && /url\s*\(\s*['"]?(?!#)|expression\s*\(|@import/i.test(val)) el.removeAttribute(attr.name);
    }
  }
  for (const style of Array.from(root.getElementsByTagName('style'))) {
    if (/@import|url\s*\(\s*['"]?(?!#)|expression\s*\(/i.test(style.textContent ?? '')) style.remove();
  }
  if (!root.getAttribute('viewBox')) {
    const w = parseFloat(root.getAttribute('width') ?? ''), h = parseFloat(root.getAttribute('height') ?? '');
    if (w && h) root.setAttribute('viewBox', `0 0 ${w} ${h}`);
  }
  root.setAttribute('width', '512');
  root.setAttribute('height', '512');
  return new XMLSerializer().serializeToString(root);
}

export function utf8ToBase64(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function readAs(file: Blob, kind: 'text' | 'dataurl'): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(new Error('Could not read the file.'));
    if (kind === 'text') r.readAsText(file);
    else r.readAsDataURL(file);
  });
}

/** Validates a logo upload and returns a compact base64 data URL. */
export async function processLogoFile(file: File): Promise<{ src: string; name: string }> {
  const type = file.type || (file.name.toLowerCase().endsWith('.svg') ? 'image/svg+xml' : '');
  if (!ACCEPTED.includes(type)) throw new Error('Unsupported file type. Use PNG, JPG, SVG or WebP.');
  if (file.size > MAX_LOGO_BYTES) throw new Error(`File is too large (${(file.size / 1048576).toFixed(1)} MB). The limit is 5 MB.`);
  if (file.size === 0) throw new Error('The file is empty.');

  if (type === 'image/svg+xml') {
    const clean = sanitizeSvg(await readAs(file, 'text'));
    const src = `data:image/svg+xml;base64,${utf8ToBase64(clean)}`;
    try {
      await loadImage(src);
    } catch {
      throw new Error('This SVG could not be rendered.');
    }
    return { src, name: file.name };
  }

  // Raster: decode (catches corrupted files) and normalise to ≤ 768px PNG.
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url).catch(() => { throw new Error('This image is corrupted or cannot be decoded.'); });
    if (!img.width || !img.height) throw new Error('This image has no dimensions.');
    const scale = Math.min(1, 768 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * scale));
    c.height = Math.max(1, Math.round(img.height * scale));
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return { src: c.toDataURL('image/png'), name: file.name };
  } finally {
    URL.revokeObjectURL(url);
  }
}
