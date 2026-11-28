import { create } from 'zustand';
import type { ContentTypeId, ContentValues, QrDesign, QrProject } from '@/types/qr';
import { CONTENT_TYPE_MAP } from '@/constants/contentTypes';
import { BODY_SHAPES, DEFAULT_DESIGN, EYE_CENTERS, EYE_FRAMES, cloneDesign } from '@/constants/design';
import { applyTemplate, type TemplateSpec } from '@/constants/templates';

interface Snapshot {
  contentType: ContentTypeId;
  values: ContentValues;
  design: QrDesign;
}

export type DesignSection = 'colors' | 'body' | 'eyes' | 'logo' | 'frame' | 'advanced';

interface EditorState {
  contentType: ContentTypeId;
  valuesByType: Partial<Record<ContentTypeId, ContentValues>>;
  design: QrDesign;
  projectId: string | null;
  projectName: string;
  dirty: boolean;
  past: Snapshot[];
  future: Snapshot[];
  /** Key + timestamp of the last history push, for coalescing rapid edits (sliders, typing). */
  lastPush: { key: string; at: number } | null;
  compareSnapshot: QrDesign | null;

  values: () => ContentValues;
  setContentType: (t: ContentTypeId) => void;
  setValues: (values: ContentValues) => void;
  updateDesign: (fn: (d: QrDesign) => void, coalesceKey?: string) => void;
  setDesign: (d: QrDesign, coalesceKey?: string) => void;
  applyTemplate: (t: TemplateSpec) => void;
  undo: () => void;
  redo: () => void;
  resetAll: () => void;
  resetSection: (s: DesignSection) => void;
  randomize: () => void;
  loadProject: (p: QrProject) => void;
  newProject: () => void;
  markSaved: (id: string, name: string) => void;
  setProjectName: (n: string) => void;
  setCompare: (on: boolean) => void;
  restoreDraft: (s: Snapshot & { projectId?: string | null; projectName?: string }) => void;
}

const HISTORY_LIMIT = 100;
const COALESCE_MS = 700;

function defaultsFor(t: ContentTypeId): ContentValues {
  return { ...CONTENT_TYPE_MAP[t].defaults };
}

export const useEditor = create<EditorState>()((set, get) => {
  const snapshot = (): Snapshot => {
    const s = get();
    return { contentType: s.contentType, values: s.values(), design: s.design };
  };

  /** Records the current state before a mutation. */
  const record = (key?: string) => {
    const s = get();
    const now = Date.now();
    if (key && s.lastPush && s.lastPush.key === key && now - s.lastPush.at < COALESCE_MS) {
      set({ lastPush: { key, at: now } });
      return;
    }
    set({ past: [...s.past, snapshot()].slice(-HISTORY_LIMIT), future: [], lastPush: key ? { key, at: now } : null });
  };

  const restore = (snap: Snapshot) => {
    set((s) => ({
      contentType: snap.contentType,
      valuesByType: { ...s.valuesByType, [snap.contentType]: snap.values },
      design: snap.design,
      dirty: true,
    }));
  };

  return {
    contentType: 'url',
    valuesByType: { url: defaultsFor('url') },
    design: cloneDesign(DEFAULT_DESIGN),
    projectId: null,
    projectName: '',
    dirty: false,
    past: [],
    future: [],
    lastPush: null,
    compareSnapshot: null,

    values: () => {
      const s = get();
      return s.valuesByType[s.contentType] ?? defaultsFor(s.contentType);
    },

    setContentType: (t) => {
      if (t === get().contentType) return;
      record();
      set((s) => ({
        contentType: t,
        valuesByType: s.valuesByType[t] ? s.valuesByType : { ...s.valuesByType, [t]: defaultsFor(t) },
        dirty: true,
      }));
    },

    setValues: (values) => {
      record(`values:${get().contentType}`);
      set((s) => ({ valuesByType: { ...s.valuesByType, [s.contentType]: values }, dirty: true }));
    },

    updateDesign: (fn, key) => {
      record(key);
      const d = cloneDesign(get().design);
      fn(d);
      set({ design: d, dirty: true });
    },

    setDesign: (d, key) => {
      record(key);
      set({ design: cloneDesign(d), dirty: true });
    },

    applyTemplate: (t) => {
      record();
      set((s) => ({ design: applyTemplate(s.design, t), dirty: true }));
    },

    undo: () => {
      const s = get();
      const prev = s.past[s.past.length - 1];
      if (!prev) return;
      const cur = snapshot();
      set({ past: s.past.slice(0, -1), future: [cur, ...s.future].slice(0, HISTORY_LIMIT), lastPush: null });
      restore(prev);
    },

    redo: () => {
      const s = get();
      const next = s.future[0];
      if (!next) return;
      const cur = snapshot();
      set({ future: s.future.slice(1), past: [...s.past, cur].slice(-HISTORY_LIMIT), lastPush: null });
      restore(next);
    },

    resetAll: () => {
      record();
      set({ design: cloneDesign(DEFAULT_DESIGN), dirty: true });
    },

    resetSection: (section) => {
      record();
      const d = cloneDesign(get().design);
      const b = cloneDesign(DEFAULT_DESIGN);
      if (section === 'colors') { d.foreground = b.foreground; d.background = b.background; d.eyes = d.eyes.map((e) => ({ ...e, frameColor: null, centerColor: null })) as QrDesign['eyes']; }
      if (section === 'body') { d.body = b.body; d.moduleScale = b.moduleScale; }
      if (section === 'eyes') d.eyes = b.eyes;
      if (section === 'logo') d.logo = b.logo;
      if (section === 'frame') d.frame = b.frame;
      if (section === 'advanced') { d.errorCorrection = d.logo.src ? 'H' : b.errorCorrection; d.margin = b.margin; d.version = 0; d.mask = -1; d.rotation = 0; d.moduleScale = 1; }
      set({ design: d, dirty: true });
    },

    randomize: () => {
      record();
      const pick = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)];
      const palettes: [string, string][] = [
        ['#1649DB', '#0F172A'], ['#FF7824', '#9A3412'], ['#7C3AED', '#DB2777'], ['#047857', '#0F172A'], ['#0369A1', '#0E7490'],
        ['#BE123C', '#7F1D1D'], ['#0F172A', '#334155'], ['#4338CA', '#1649DB'], ['#A16207', '#422006'],
      ];
      const [c1, c2] = pick(palettes);
      const d = cloneDesign(get().design);
      // Only styles that verified reliably in automated decode tests are picked.
      d.body = pick(BODY_SHAPES).id;
      const ef = pick(EYE_FRAMES.filter((e) => e.id !== 'connected')).id;
      const ec = pick(EYE_CENTERS).id;
      d.foreground = { type: pick(['solid', 'solid', 'linear', 'radial'] as const), color: c1, color2: c2, angle: pick([0, 45, 90, 135]) };
      d.background = { ...d.background, type: 'solid', color: '#FFFFFF' };
      d.eyes = [0, 1, 2].map(() => ({ frameShape: ef, centerShape: ec, frameColor: Math.random() > 0.5 ? c2 : null, centerColor: null, rotation: 0, flipH: false, flipV: false })) as QrDesign['eyes'];
      set({ design: d, dirty: true });
    },

    loadProject: (p) => {
      set({
        contentType: p.contentType,
        valuesByType: { [p.contentType]: { ...p.values } },
        design: cloneDesign(p.design),
        projectId: p.id,
        projectName: p.name,
        dirty: false,
        past: [],
        future: [],
        lastPush: null,
      });
    },

    newProject: () => {
      set({
        contentType: 'url', valuesByType: { url: defaultsFor('url') }, design: cloneDesign(DEFAULT_DESIGN),
        projectId: null, projectName: '', dirty: false, past: [], future: [], lastPush: null,
      });
    },

    markSaved: (id, name) => set({ projectId: id, projectName: name, dirty: false }),
    setProjectName: (n) => set({ projectName: n, dirty: true }),
    setCompare: (on) => set({ compareSnapshot: on ? (get().past[0]?.design ?? cloneDesign(DEFAULT_DESIGN)) : null }),
    restoreDraft: (s) => set({
      contentType: s.contentType, valuesByType: { [s.contentType]: s.values }, design: s.design,
      projectId: s.projectId ?? null, projectName: s.projectName ?? '', dirty: !!s.projectId, past: [], future: [],
    }),
  };
});
