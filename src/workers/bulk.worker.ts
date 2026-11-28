/// <reference lib="webworker" />
import { renderQr } from '@/lib/qr-engine';
import type { QrDesign } from '@/types/qr';

export interface BulkJob {
  rows: { index: number; payload: string }[];
  design: QrDesign;
  width: number;
}

export type BulkMessage =
  | { type: 'item'; index: number; svg: string; aspect: number }
  | { type: 'error'; index: number; message: string }
  | { type: 'done' };

declare const self: DedicatedWorkerGlobalScope;

self.onmessage = (e: MessageEvent<BulkJob>) => {
  const { rows, design, width } = e.data;
  for (const r of rows) {
    try {
      const { svg, scene } = renderQr(r.payload, design, { width, idPrefix: `b${r.index}` });
      self.postMessage({ type: 'item', index: r.index, svg, aspect: scene.height / scene.width } satisfies BulkMessage);
    } catch (err) {
      self.postMessage({ type: 'error', index: r.index, message: err instanceof Error ? err.message : 'Generation failed' } satisfies BulkMessage);
    }
  }
  self.postMessage({ type: 'done' } satisfies BulkMessage);
};
