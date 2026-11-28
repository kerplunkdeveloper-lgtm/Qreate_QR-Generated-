import { create } from 'zustand';
import { DEFAULT_EXPORT, type ExportOptions } from '@/lib/export-engine';
import { readPref, writePref } from '@/lib/storage/prefs';

interface ExportState {
  options: ExportOptions;
  set: (patch: Partial<ExportOptions>) => void;
  setPdf: (patch: Partial<ExportOptions['pdf']>) => void;
}

const initial = (): ExportOptions => {
  const saved = readPref<Partial<ExportOptions>>('exportOptions', {});
  return { ...DEFAULT_EXPORT, ...saved, pdf: { ...DEFAULT_EXPORT.pdf, ...saved.pdf }, filename: DEFAULT_EXPORT.filename };
};

export const useExport = create<ExportState>()((set, get) => ({
  options: initial(),
  set: (patch) => {
    const options = { ...get().options, ...patch };
    const { filename: _f, ...persist } = options;
    void _f;
    writePref('exportOptions', persist);
    set({ options });
  },
  setPdf: (patch) => get().set({ pdf: { ...get().options.pdf, ...patch } }),
}));
