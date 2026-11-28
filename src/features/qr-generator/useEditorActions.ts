import { useCallback } from 'react';
import { useEditor } from '@/stores/editorStore';
import { toast } from '@/stores/uiStore';
import { db, uid } from '@/lib/storage/db';
import { CONTENT_TYPE_MAP } from '@/constants/contentTypes';
import { cloneDesign } from '@/constants/design';
import type { TemplateSpec } from '@/constants/templates';
import { downloadJson, parseConfigFile, projectConfig, readJsonFile, saveProject } from '@/features/local-projects/projects';
import { sanitizeFilename } from '@/lib/export-engine';

export interface StoredTemplate { id: string; name: string; createdAt: number; design: TemplateSpec['design'] }

export function defaultProjectName(): string {
  const s = useEditor.getState();
  const v = s.values();
  const def = CONTENT_TYPE_MAP[s.contentType];
  const hint = String(v.restaurant || v.title || v.ssid || v.name || v.firstName || v.payee || v.username || v.url || v.to || '').replace(/^https?:\/\//, '').slice(0, 40);
  return hint ? `${def.short} · ${hint}` : `${def.label} QR`;
}

export function useEditorActions() {
  const save = useCallback(async (name?: string) => {
    const s = useEditor.getState();
    try {
      const p = await saveProject({
        id: s.projectId, name: name ?? (s.projectName || defaultProjectName()),
        contentType: s.contentType, values: s.values(), design: s.design,
      });
      useEditor.getState().markSaved(p.id, p.name);
      toast.success('Saved to My QR Codes', 'Stored in this browser only.');
      return p;
    } catch (e) {
      toast.error('Could not save', e instanceof Error ? e.message : undefined);
      return null;
    }
  }, []);

  const duplicate = useCallback(async () => {
    const s = useEditor.getState();
    try {
      const p = await saveProject({ id: null, name: `${s.projectName || defaultProjectName()} (copy)`, contentType: s.contentType, values: s.values(), design: s.design });
      useEditor.getState().markSaved(p.id, p.name);
      toast.success('Design duplicated', `Now editing “${p.name}”.`);
    } catch (e) {
      toast.error('Could not duplicate', e instanceof Error ? e.message : undefined);
    }
  }, []);

  const saveAsTemplate = useCallback(async (name: string) => {
    const s = useEditor.getState();
    const design = cloneDesign(s.design);
    await db.put<StoredTemplate>('templates', { id: uid(), name: name.trim() || 'My template', createdAt: Date.now(), design });
    toast.success('Template saved', 'Find it under “Custom” in Templates.');
  }, []);

  const exportConfig = useCallback(() => {
    const s = useEditor.getState();
    const now = Date.now();
    const name = s.projectName || defaultProjectName();
    downloadJson(projectConfig({ id: s.projectId ?? uid(), name, contentType: s.contentType, values: s.values(), design: s.design, createdAt: now, updatedAt: now }), `${sanitizeFilename(name)}.qreate.json`);
  }, []);

  const importConfig = useCallback(async (file: File) => {
    try {
      const { projects } = parseConfigFile(await readJsonFile(file));
      const p = projects[0];
      useEditor.getState().loadProject({ ...p, id: '' });
      useEditor.getState().markSaved('', p.name);
      useEditor.setState({ projectId: null, dirty: true });
      toast.success('Configuration imported', p.name);
    } catch (e) {
      toast.error('Import failed', e instanceof Error ? e.message : undefined);
    }
  }, []);

  return { save, duplicate, saveAsTemplate, exportConfig, importConfig };
}
