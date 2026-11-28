import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useEditor } from '@/stores/editorStore';
import { useDebounced } from '@/hooks/useDebounced';
import { buildPayload, payloadHints } from '@/lib/qr-encoder/payloads';
import { renderQr, byteLength, byteCapacity, QrCapacityError, type Rendered } from '@/lib/qr-engine';
import { assessContrast, type ContrastReport } from '@/lib/qr-validator/contrast';
import { verifySvg } from '@/lib/qr-validator/decode';
import type { QrDesign } from '@/types/qr';

export type ScanStatus = 'empty' | 'invalid' | 'capacity' | 'checking' | 'ready' | 'failed' | 'contrast';

export interface GeneratorOutput {
  payload: string | null;
  error: { field: string; message: string } | null;
  capacityError: string | null;
  hints: string[];
  rendered: Rendered | null;
  status: ScanStatus;
  decoded: string | null;
  contrast: ContrastReport;
  bytes: number;
  capacity: number;
  design: QrDesign;
  /** Suggested safer design when verification fails (null if none). */
  saferDesign: QrDesign | null;
}

const Ctx = createContext<GeneratorOutput | null>(null);

export function useGenerator(): GeneratorOutput {
  const v = useContext(Ctx);
  if (!v) throw new Error('useGenerator must be used inside <GeneratorProvider>');
  return v;
}

function saferVersion(d: QrDesign, contrastPoor: boolean): QrDesign | null {
  const s: QrDesign = JSON.parse(JSON.stringify(d));
  let changed = false;
  if (s.logo.src && s.errorCorrection !== 'H') { s.errorCorrection = 'H'; changed = true; }
  if (s.logo.src && s.logo.scale > 0.22) { s.logo.scale = 0.2; changed = true; }
  if (s.margin < 4) { s.margin = 4; changed = true; }
  if (s.moduleScale < 0.9) { s.moduleScale = 1; changed = true; }
  if (contrastPoor || s.background.type === 'transparent') {
    s.foreground = { ...s.foreground, type: 'solid', color: '#0F172A' };
    s.background = { ...s.background, type: 'solid', color: '#FFFFFF' };
    s.eyes = s.eyes.map((e) => ({ ...e, frameColor: null, centerColor: null })) as QrDesign['eyes'];
    changed = true;
  }
  if (!changed) {
    // Fall back to the most robust geometry.
    s.body = 'square';
    s.eyes = s.eyes.map((e) => ({ ...e, frameShape: 'square', centerShape: 'square', rotation: 0, flipH: false, flipV: false })) as QrDesign['eyes'];
    s.rotation = 0;
  }
  return s;
}

export function GeneratorProvider({ children }: { children: ReactNode }) {
  const contentType = useEditor((s) => s.contentType);
  const values = useEditor((s) => s.valuesByType[s.contentType]);
  const design = useEditor((s) => s.design);

  const dValues = useDebounced(values, 220);
  const dDesign = useDebounced(design, 60);
  const dType = useDebounced(contentType, 0);

  const built = useMemo(() => buildPayload(dType, dValues ?? {}), [dType, dValues]);
  const hints = useMemo(() => payloadHints(dType, dValues ?? {}), [dType, dValues]);
  const contrast = useMemo(() => assessContrast(dDesign), [dDesign]);

  const { rendered, capacityError } = useMemo(() => {
    if (!built.ok) return { rendered: null, capacityError: null };
    try {
      return { rendered: renderQr(built.payload, dDesign, { width: 1024, idPrefix: 'pv' }), capacityError: null };
    } catch (e) {
      if (e instanceof QrCapacityError) return { rendered: null, capacityError: e.message };
      return { rendered: null, capacityError: e instanceof Error ? e.message : 'Could not generate QR code.' };
    }
  }, [built, dDesign]);

  const [verify, setVerify] = useState<{ svg: string; ok: boolean; decoded: string | null } | null>(null);
  useEffect(() => {
    if (!rendered || !built.ok) return;
    let cancelled = false;
    const svg = rendered.svg;
    const t = setTimeout(() => {
      const aspect = rendered.scene.height / rendered.scene.width;
      verifySvg(svg, built.payload, 520, aspect)
        .then((r) => { if (!cancelled) setVerify({ svg, ...r }); })
        .catch(() => { if (!cancelled) setVerify({ svg, ok: false, decoded: null }); });
    }, 120);
    return () => { cancelled = true; clearTimeout(t); };
  }, [rendered, built]);

  const payload = built.ok ? built.payload : null;
  const bytes = payload ? byteLength(payload) : 0;
  const capacity = rendered ? byteCapacity(rendered.matrix.version, rendered.matrix.ecl) : byteCapacity(40, dDesign.errorCorrection);

  let status: ScanStatus;
  if (!built.ok) status = built.empty ? 'empty' : 'invalid';
  else if (capacityError) status = 'capacity';
  else if (!verify || verify.svg !== rendered?.svg) status = 'checking';
  else if (!verify.ok) status = contrast.level === 'poor' ? 'contrast' : 'failed';
  else status = contrast.level === 'poor' ? 'contrast' : 'ready';

  const value: GeneratorOutput = {
    payload,
    error: built.ok ? null : { field: built.field, message: built.message },
    capacityError,
    hints,
    rendered: capacityError ? null : rendered,
    status,
    decoded: verify && verify.svg === rendered?.svg ? verify.decoded : null,
    contrast,
    bytes,
    capacity,
    design: dDesign,
    saferDesign: status === 'failed' || status === 'contrast' ? saferVersion(dDesign, contrast.level === 'poor') : null,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
