import { toSvgD } from './geometry';
import { FRAME_FONTS, type Paint, type Scene } from './scene';

export function escapeXml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!);
}

const n = (v: number) => (Math.round(v * 1000) / 1000).toString();

/** Only allow safe colour syntaxes into attributes. */
function color(c: string): string {
  return /^#[0-9a-f]{3,8}$/i.test(c) || /^rgba?\([\d.,\s%]+\)$/i.test(c) ? c : '#000000';
}

/** Only data: image URLs are ever embedded — never remote resources. */
function safeHref(h: string): string | null {
  return /^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,[a-z0-9+/=\s]+$/i.test(h) ? h.replace(/\s/g, '') : null;
}

export interface SvgOptions {
  /** Output pixel width; height follows the scene aspect ratio. */
  width?: number;
  idPrefix?: string;
}

export function sceneToSvg(scene: Scene, opts: SvgOptions = {}): string {
  const W = opts.width ?? 512;
  const H = Math.round((W * scene.height) / scene.width);
  const pre = opts.idPrefix ?? 'q';
  const defs: string[] = [];
  let gid = 0;

  const paintAttr = (p: Paint): string => {
    if (p.kind === 'solid') return color(p.color);
    const id = `${pre}g${gid++}`;
    if (p.kind === 'linear') {
      defs.push(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${n(p.x1)}" y1="${n(p.y1)}" x2="${n(p.x2)}" y2="${n(p.y2)}"><stop offset="0" stop-color="${color(p.c1)}"/><stop offset="1" stop-color="${color(p.c2)}"/></linearGradient>`);
    } else {
      defs.push(`<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${n(p.cx)}" cy="${n(p.cy)}" r="${n(p.r)}"><stop offset="0" stop-color="${color(p.c1)}"/><stop offset="1" stop-color="${color(p.c2)}"/></radialGradient>`);
    }
    return `url(#${id})`;
  };

  const body: string[] = [];
  for (const it of scene.items) {
    if (it.kind === 'path') {
      if (!it.paths.length) continue;
      body.push(`<path d="${toSvgD(it.paths)}" fill="${paintAttr(it.paint)}"/>`);
    } else if (it.kind === 'stroke') {
      const dash = it.dash ? ` stroke-dasharray="${it.dash.map(n).join(' ')}"` : '';
      body.push(`<path d="${toSvgD(it.paths)}" fill="none" stroke="${color(it.color)}" stroke-width="${n(it.width)}"${dash}/>`);
    } else if (it.kind === 'image') {
      const href = safeHref(it.href);
      if (href) body.push(`<image x="${n(it.x)}" y="${n(it.y)}" width="${n(it.w)}" height="${n(it.h)}" preserveAspectRatio="xMidYMid meet" href="${href}" xlink:href="${href}"/>`);
    } else if (it.kind === 'text') {
      body.push(`<text x="${n(it.x)}" y="${n(it.y)}" font-family="${escapeXml(FRAME_FONTS[it.font].css)}" font-size="${n(it.size)}" font-weight="700" text-anchor="middle" fill="${color(it.color)}">${escapeXml(it.text)}</text>`);
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${n(scene.width)} ${n(scene.height)}" shape-rendering="geometricPrecision">${defs.length ? `<defs>${defs.join('')}</defs>` : ''}${body.join('')}</svg>`;
}

export function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
