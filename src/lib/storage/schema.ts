import { z } from 'zod';
import { BODY_SHAPES, DEFAULT_DESIGN, EYE_CENTERS, EYE_FRAMES, cloneDesign } from '@/constants/design';
import { CONTENT_TYPES } from '@/constants/contentTypes';
import type { QrDesign, QrProject } from '@/types/qr';

const hex = z.string().regex(/^#[0-9a-fA-F]{3,8}$/);
const ids = <T extends { id: string }>(xs: T[]) => xs.map((x) => x.id) as [string, ...string[]];

const fill = z.object({ type: z.enum(['solid', 'linear', 'radial']), color: hex, color2: hex, angle: z.number().min(0).max(360) });
const eye = z.object({
  frameShape: z.enum(ids(EYE_FRAMES)), centerShape: z.enum(ids(EYE_CENTERS)),
  frameColor: hex.nullable(), centerColor: hex.nullable(),
  rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]),
  flipH: z.boolean(), flipV: z.boolean(),
});

export const LOGO_DATA_URL = /^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/;

export const designSchema = z.object({
  body: z.enum(ids(BODY_SHAPES)),
  foreground: fill,
  background: z.object({ type: z.enum(['solid', 'transparent', 'linear', 'radial']), color: hex, color2: hex, angle: z.number().min(0).max(360) }),
  eyes: z.tuple([eye, eye, eye]),
  logo: z.object({
    src: z.string().regex(LOGO_DATA_URL).max(4_000_000).nullable(), name: z.string().max(200).nullable(),
    scale: z.number().min(0.05).max(0.4), padding: z.number().min(0).max(3), background: z.enum(['none', 'circle', 'rounded']),
    backgroundColor: hex, border: z.boolean(), borderColor: hex, borderWidth: z.number().min(0).max(2), hideModules: z.boolean(),
  }),
  frame: z.object({
    preset: z.string().max(40), layout: z.enum(['none', 'box', 'pill', 'tab', 'bubble', 'banner', 'ticket', 'outline']),
    text: z.string().max(40), color: hex, textColor: hex, radius: z.number().min(0).max(30), thickness: z.number().min(0).max(15),
    font: z.string().max(20), fontSize: z.number().min(4).max(16), spacing: z.number().min(0).max(15), position: z.enum(['top', 'bottom']),
    icon: z.enum(['none', 'arrow', 'scan', 'phone']),
  }),
  errorCorrection: z.enum(['L', 'M', 'Q', 'H']),
  margin: z.number().int().min(0).max(10),
  version: z.number().int().min(0).max(40),
  mask: z.number().int().min(-1).max(7),
  moduleScale: z.number().min(0.6).max(1),
  rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]),
});

const values = z.record(z.union([z.string().max(10_000), z.boolean()]));

export const projectSchema = z.object({
  id: z.string().min(1).max(100),
  name: z.string().max(200),
  contentType: z.enum(ids(CONTENT_TYPES)),
  values,
  design: z.unknown(),
  thumbnail: z.string().regex(/^data:image\/(png|svg\+xml)[;,]/).max(2_000_000).optional(),
  folderId: z.string().max(100).nullable().optional(),
  favourite: z.boolean().optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
});

/** Deep-merge partial / older designs onto defaults and validate the result. */
export function parseDesign(input: unknown): QrDesign {
  const base = cloneDesign(DEFAULT_DESIGN);
  if (input && typeof input === 'object') {
    const d = input as Partial<QrDesign>;
    const merged = {
      ...base, ...d,
      foreground: { ...base.foreground, ...d.foreground },
      background: { ...base.background, ...d.background },
      logo: { ...base.logo, ...d.logo },
      frame: { ...base.frame, ...d.frame },
      eyes: Array.isArray(d.eyes) && d.eyes.length === 3 ? d.eyes.map((e, i) => ({ ...base.eyes[i], ...e })) : base.eyes,
    };
    const r = designSchema.safeParse(merged);
    if (r.success) return r.data as QrDesign;
    throw new Error(`Invalid design: ${r.error.issues[0]?.path.join('.')} — ${r.error.issues[0]?.message}`);
  }
  throw new Error('Invalid design data.');
}

export function parseProject(input: unknown): QrProject {
  const r = projectSchema.safeParse(input);
  if (!r.success) throw new Error(`Invalid project: ${r.error.issues[0]?.path.join('.')} — ${r.error.issues[0]?.message}`);
  return { ...r.data, design: parseDesign(r.data.design) } as QrProject;
}

export const configFileSchema = z.object({
  app: z.literal('qreate'),
  kind: z.enum(['project', 'backup']),
  version: z.number(),
  project: z.unknown().optional(),
  projects: z.array(z.unknown()).max(5000).optional(),
  folders: z.array(z.object({ id: z.string().max(100), name: z.string().max(100), createdAt: z.number() })).max(500).optional(),
});
