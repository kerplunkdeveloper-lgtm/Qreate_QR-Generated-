import { db, uid } from '@/lib/storage/db';
import { configFileSchema, parseDesign, parseProject } from '@/lib/storage/schema';
import { hasPersistedWifiPassword, sanitizeValuesForStorage } from '@/lib/storage/sanitize';
import { renderQr } from '@/lib/qr-engine';
import { svgToCanvas } from '@/lib/qr-validator/decode';
import { buildPayload } from '@/lib/qr-encoder/payloads';
import type { ContentTypeId, ContentValues, QrDesign, QrProject } from '@/types/qr';

export interface Folder { id: string; name: string; createdAt: number }

export async function makeThumbnail(type: ContentTypeId, values: ContentValues, design: QrDesign): Promise<string | undefined> {
  // Never encode Wi-Fi passwords into cached QR thumbnail images.
  if (type === 'wifi') return undefined;
  const r = buildPayload(type, values);
  if (!r.ok) return undefined;
  try {
    const { svg, scene } = renderQr(r.payload, design, { width: 192, idPrefix: 'th' });
    const c = await svgToCanvas(svg, 192, Math.round((192 * scene.height) / scene.width));
    return c.toDataURL('image/png');
  } catch {
    return undefined;
  }
}

export async function saveProject(input: {
  id?: string | null; name: string; contentType: ContentTypeId; values: ContentValues; design: QrDesign; folderId?: string | null; favourite?: boolean;
}): Promise<QrProject> {
  const existing = input.id ? await db.get<QrProject>('projects', input.id) : undefined;
  const now = Date.now();
  const safeValues = sanitizeValuesForStorage(input.contentType, input.values);
  const project: QrProject = {
    id: existing?.id ?? uid(),
    name: input.name.trim() || 'Untitled QR',
    contentType: input.contentType,
    values: safeValues,
    design: input.design,
    thumbnail: await makeThumbnail(input.contentType, safeValues, input.design),
    folderId: input.folderId ?? existing?.folderId ?? null,
    favourite: input.favourite ?? existing?.favourite ?? false,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  await db.put('projects', project);
  return project;
}

export async function duplicateProject(p: QrProject): Promise<QrProject> {
  const now = Date.now();
  const safeValues = sanitizeValuesForStorage(p.contentType, p.values);
  const copy: QrProject = {
    ...structuredClone(p),
    id: uid(),
    name: `${p.name} (copy)`,
    values: safeValues,
    thumbnail: p.contentType === 'wifi' ? undefined : p.thumbnail,
    createdAt: now,
    updatedAt: now,
    favourite: false,
  };
  await db.put('projects', copy);
  return copy;
}

export async function listProjects(): Promise<QrProject[]> {
  const all = await db.getAll<QrProject>('projects');
  const scrubbed: QrProject[] = [];
  const result = all.map((p) => {
    if (p.contentType === 'wifi' && (hasPersistedWifiPassword(p.contentType, p.values) || p.thumbnail)) {
      const clean: QrProject = { ...p, values: sanitizeValuesForStorage(p.contentType, p.values), thumbnail: undefined };
      scrubbed.push(clean);
      return clean;
    }
    return p;
  });
  if (scrubbed.length) await db.putMany('projects', scrubbed).catch(() => undefined);
  return result;
}
export const listFolders = () => db.getAll<Folder>('folders');

export function downloadJson(data: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportBackup(): Promise<void> {
  const [projects, folders] = await Promise.all([listProjects(), listFolders()]);
  downloadJson({ app: 'qreate', kind: 'backup', version: 1, exportedAt: new Date().toISOString(), projects, folders }, `qreate-backup-${new Date().toISOString().slice(0, 10)}.json`);
}

export function projectConfig(p: Omit<QrProject, 'thumbnail'>) {
  return {
    app: 'qreate',
    kind: 'project',
    version: 1,
    project: { ...p, values: sanitizeValuesForStorage(p.contentType, p.values), thumbnail: undefined },
  };
}

const MAX_IMPORT_BYTES = 50 * 1024 * 1024;

export async function readJsonFile(file: File): Promise<unknown> {
  if (file.size > MAX_IMPORT_BYTES) throw new Error('File is larger than 50 MB.');
  const text = await file.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('This file is not valid JSON.');
  }
}

/** Parses a project-config or backup file. Throws with a readable message when invalid. */
export function parseConfigFile(data: unknown): { projects: QrProject[]; folders: Folder[]; skipped: number } {
  const f = configFileSchema.safeParse(data);
  if (!f.success) throw new Error('This is not a Qreate project or backup file.');
  const raw = f.data.kind === 'project' ? [f.data.project] : f.data.projects ?? [];
  const projects: QrProject[] = [];
  let skipped = 0;
  for (const r of raw) {
    try { projects.push(parseProject(r)); } catch { skipped++; }
  }
  if (!projects.length) throw new Error('No valid projects were found in this file.');
  return { projects, folders: f.data.folders ?? [], skipped };
}

/** Imports (merges) projects. Existing IDs are kept unless `replace` is set. */
export async function importProjects(projects: QrProject[], folders: Folder[], mode: 'merge' | 'replace'): Promise<number> {
  if (mode === 'replace') { await db.clear('projects'); await db.clear('folders'); }
  const existing = new Set((await listProjects()).map((p) => p.id));
  const toSave = projects.map((p) => (existing.has(p.id) && mode === 'merge' ? { ...p, id: uid(), name: `${p.name} (imported)` } : p));
  await db.putMany('folders', folders);
  await db.putMany('projects', toSave);
  return toSave.length;
}

export { parseDesign };
