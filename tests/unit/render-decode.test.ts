import { describe, expect, it } from 'vitest';
import jsQR from 'jsqr';
import { renderQr } from '@/lib/qr-engine';
import { BODY_SHAPES, DEFAULT_DESIGN, EYE_CENTERS, EYE_FRAMES, FRAME_PRESETS, cloneDesign } from '@/constants/design';
import type { QrDesign } from '@/types/qr';
import { rasterize } from './helpers/rasterize';

function decode(payload: string, design: QrDesign, opts = {}) {
  const { scene } = renderQr(payload, design, opts);
  const img = rasterize(scene, 8);
  return jsQR(img.data, img.width, img.height)?.data ?? null;
}

const PAYLOAD = 'https://qreate.app/test?x=1';

describe('renderer output decodes with an independent decoder (jsQR)', () => {
  it.each(BODY_SHAPES.map((b) => b.id))('body shape %s', (body) => {
    const d = cloneDesign(DEFAULT_DESIGN);
    d.body = body;
    expect(decode(PAYLOAD, d)).toBe(PAYLOAD);
  });

  it.each(EYE_FRAMES.map((e) => e.id))('eye frame %s', (frameShape) => {
    const d = cloneDesign(DEFAULT_DESIGN);
    d.eyes = d.eyes.map((e) => ({ ...e, frameShape })) as QrDesign['eyes'];
    expect(decode(PAYLOAD, d)).toBe(PAYLOAD);
  });

  it.each(EYE_CENTERS.map((e) => e.id))('eye centre %s', (centerShape) => {
    const d = cloneDesign(DEFAULT_DESIGN);
    d.eyes = d.eyes.map((e) => ({ ...e, centerShape })) as QrDesign['eyes'];
    expect(decode(PAYLOAD, d)).toBe(PAYLOAD);
  });

  it.each(FRAME_PRESETS.map((f) => f.id))('CTA frame %s keeps the code scannable', (id) => {
    const p = FRAME_PRESETS.find((f) => f.id === id)!;
    const d = cloneDesign(DEFAULT_DESIGN);
    d.frame = { ...d.frame, preset: p.id, layout: p.layout, text: p.text, icon: p.icon, color: p.color ?? d.frame.color };
    expect(decode(PAYLOAD, d)).toBe(PAYLOAD);
  });

  it('linear gradient foreground', () => {
    const d = cloneDesign(DEFAULT_DESIGN);
    d.foreground = { type: 'linear', color: '#1649DB', color2: '#0F172A', angle: 45 };
    expect(decode(PAYLOAD, d)).toBe(PAYLOAD);
  });

  it('rotated symbol and leaf eyes with flips', () => {
    const d = cloneDesign(DEFAULT_DESIGN);
    d.rotation = 90;
    d.eyes = d.eyes.map((e) => ({ ...e, frameShape: 'leaf', centerShape: 'leaf', rotation: 90, flipH: true })) as QrDesign['eyes'];
    expect(decode(PAYLOAD, d)).toBe(PAYLOAD);
  });

  it('Unicode payloads round-trip (Tamil, Hindi, emoji)', () => {
    const text = 'வணக்கம் नमस्ते 👋 Qreate';
    expect(decode(text, cloneDesign(DEFAULT_DESIGN))).toBe(text);
  });

  it('module spacing at 0.8 still scans', () => {
    const d = cloneDesign(DEFAULT_DESIGN);
    d.moduleScale = 0.8;
    d.body = 'rounded';
    expect(decode(PAYLOAD, d)).toBe(PAYLOAD);
  });
});
