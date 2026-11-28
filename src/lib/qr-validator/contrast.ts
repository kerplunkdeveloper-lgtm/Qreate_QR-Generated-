import type { QrDesign } from '@/types/qr';

export function parseHex(c: string): [number, number, number] | null {
  let h = c.trim().replace('#', '');
  if (h.length === 3 || h.length === 4) h = h.slice(0, 3).split('').map((x) => x + x).join('');
  if (h.length === 8) h = h.slice(0, 6);
  if (!/^[0-9a-f]{6}$/i.test(h)) return null;
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

export function toHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

export function luminance(c: string): number {
  const rgb = parseHex(c) ?? [0, 0, 0];
  const [r, g, b] = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export type ContrastLevel = 'good' | 'fair' | 'poor';

export interface ContrastReport {
  ratio: number;
  level: ContrastLevel;
  inverted: boolean;
  messages: string[];
}

/** Worst-case contrast between every dark colour used and every background colour. */
export function assessContrast(design: QrDesign): ContrastReport {
  const fg = [design.foreground.color];
  if (design.foreground.type !== 'solid') fg.push(design.foreground.color2);
  for (const e of design.eyes) {
    if (e.frameColor) fg.push(e.frameColor);
    if (e.centerColor) fg.push(e.centerColor);
  }
  const transparent = design.background.type === 'transparent';
  const bg = transparent ? ['#FFFFFF'] : [design.background.color];
  if (design.background.type === 'linear' || design.background.type === 'radial') bg.push(design.background.color2);

  let ratio = Infinity;
  let inverted = false;
  for (const f of fg) for (const b of bg) {
    ratio = Math.min(ratio, contrastRatio(f, b));
    if (luminance(f) > luminance(b)) inverted = true;
  }
  const messages: string[] = [];
  const level: ContrastLevel = ratio >= 4.5 ? 'good' : ratio >= 3 ? 'fair' : 'poor';
  if (level === 'poor') messages.push(`Contrast is very low (${ratio.toFixed(1)}:1). Use a darker foreground or a lighter background — aim for at least 4.5:1.`);
  else if (level === 'fair') messages.push(`Contrast is borderline (${ratio.toFixed(1)}:1). Some scanners may struggle in poor light.`);
  if (inverted) messages.push('Light modules on a dark background (inverted) are not supported by some older scanner apps.');
  if (transparent) messages.push('Transparent background: make sure the surface you place it on is light and plain.');
  return { ratio, level, inverted, messages };
}
