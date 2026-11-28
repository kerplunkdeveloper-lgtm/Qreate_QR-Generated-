import { toPostScript } from '@/lib/qr-renderer/geometry';
import { FRAME_FONTS, type Paint, type Scene } from '@/lib/qr-renderer/scene';
import { parseHex } from '@/lib/qr-validator/contrast';

const n = (v: number) => (Math.round(v * 1000) / 1000).toString();

function rgb(c: string): string {
  const [r, g, b] = parseHex(c) ?? [0, 0, 0];
  return `${n(r / 255)} ${n(g / 255)} ${n(b / 255)}`;
}

/** PostScript string literal; non-Latin-1 characters cannot be shown by base fonts. */
function psString(s: string): { str: string; lossy: boolean } {
  let lossy = false;
  let out = '';
  for (const ch of s) {
    const code = ch.codePointAt(0)!;
    if (ch === '(' || ch === ')' || ch === '\\') out += `\\${ch}`;
    else if (code >= 32 && code < 127) out += ch;
    else if (code >= 160 && code < 256) out += `\\${code.toString(8).padStart(3, '0')}`;
    else { out += '?'; lossy = true; }
  }
  return { str: `(${out})`, lossy };
}

export interface EpsResult {
  eps: string;
  warnings: string[];
}

/**
 * Serialises a scene to Encapsulated PostScript (EPSF-3.0, LanguageLevel 3).
 * All QR geometry is emitted as true vector paths; gradients use shfill.
 * Raster logos are not embedded — callers are warned.
 */
export function sceneToEps(scene: Scene, widthPt: number, title = 'Qreate QR code'): EpsResult {
  const k = widthPt / scene.width;
  const W = widthPt;
  const H = scene.height * k;
  const warnings: string[] = [];
  const body: string[] = [];

  const shading = (p: Exclude<Paint, { kind: 'solid' }>) => {
    const fn = `/Function << /FunctionType 2 /Domain [0 1] /C0 [${rgb(p.c1)}] /C1 [${rgb(p.c2)}] /N 1 >>`;
    if (p.kind === 'linear') {
      return `<< /ShadingType 2 /ColorSpace /DeviceRGB /Coords [${n(p.x1 * k)} ${n(H - p.y1 * k)} ${n(p.x2 * k)} ${n(H - p.y2 * k)}] /Extend [true true] ${fn} >> shfill`;
    }
    return `<< /ShadingType 3 /ColorSpace /DeviceRGB /Coords [${n(p.cx * k)} ${n(H - p.cy * k)} 0 ${n(p.cx * k)} ${n(H - p.cy * k)} ${n(p.r * k)}] /Extend [true true] ${fn} >> shfill`;
  };

  for (const it of scene.items) {
    if (it.kind === 'path') {
      if (!it.paths.length) continue;
      const path = toPostScript(it.paths, k, H);
      if (it.paint.kind === 'solid') body.push(`newpath\n${path}\n${rgb(it.paint.color)} setrgbcolor fill`);
      else body.push(`gsave\nnewpath\n${path}\nclip\n${shading(it.paint)}\ngrestore`);
    } else if (it.kind === 'stroke') {
      const dash = it.dash ? `[${it.dash.map((d) => n(d * k)).join(' ')}] 0 setdash` : '[] 0 setdash';
      body.push(`gsave\nnewpath\n${toPostScript(it.paths, k, H)}\n${rgb(it.color)} setrgbcolor ${n(it.width * k)} setlinewidth ${dash} stroke\ngrestore`);
    } else if (it.kind === 'text') {
      const { str, lossy } = psString(it.text);
      if (lossy) warnings.push('Some CTA characters are outside the Latin-1 range and are replaced with "?" in EPS. Use SVG or PDF for non-Latin text.');
      body.push(`/${FRAME_FONTS[it.font].ps} findfont ${n(it.size * k)} scalefont setfont\n${rgb(it.color)} setrgbcolor\n${n(it.x * k)} ${n(H - it.y * k)} moveto ${str} dup stringwidth pop 2 div neg 0 rmoveto show`);
    } else if (it.kind === 'image') {
      warnings.push('Logos are raster images and are not embedded in EPS. The logo area is kept clear. Use SVG or PDF to include the logo.');
    }
  }

  const bw = Math.ceil(W), bh = Math.ceil(H);
  const eps = [
    '%!PS-Adobe-3.0 EPSF-3.0',
    `%%BoundingBox: 0 0 ${bw} ${bh}`,
    `%%HiResBoundingBox: 0 0 ${n(W)} ${n(H)}`,
    '%%Creator: Qreate',
    `%%Title: ${psString(title).str}`,
    `%%CreationDate: ${new Date().toISOString()}`,
    '%%LanguageLevel: 3',
    '%%DocumentData: Clean7Bit',
    '%%Pages: 1',
    '%%EndComments',
    '%%BeginProlog',
    '%%EndProlog',
    '%%Page: 1 1',
    'gsave',
    ...body,
    'grestore',
    'showpage',
    '%%EOF',
    '',
  ].join('\n');

  return { eps, warnings: [...new Set(warnings)] };
}
