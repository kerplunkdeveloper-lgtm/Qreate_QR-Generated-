import type { BodyShape, EyeCenterShape, EyeFrameShape, Fill, QrDesign } from '@/types/qr';
import { DEFAULT_DESIGN, DEFAULT_EYE, FRAME_PRESETS, cloneDesign } from './design';
import { iconDataUrl } from './icons';

export const TEMPLATE_CATEGORIES = [
  'Minimal', 'Corporate', 'Luxury', 'Restaurant', 'Cafe', 'Hotel', 'Fitness', 'Healthcare', 'Retail',
  'Social Media', 'Events', 'Payments', 'Technology', 'Creative', 'Personal Branding',
] as const;
export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number] | 'Custom';

export interface TemplateSpec {
  id: string;
  name: string;
  category: TemplateCategory;
  body: BodyShape;
  fg: Partial<Fill> & { color: string };
  bg?: { type?: QrDesign['background']['type']; color?: string; color2?: string; angle?: number };
  eyeFrame: EyeFrameShape;
  eyeCenter: EyeCenterShape;
  eyeFrameColor?: string;
  eyeCenterColor?: string;
  icon?: { id: string; color: string; bg?: string };
  frame?: { preset: string; color?: string; textColor?: string; radius?: number; font?: string };
  /** Fully stored design for user-saved templates. */
  design?: QrDesign;
}

export const TEMPLATES: TemplateSpec[] = [
  { id: 'mono-classic', name: 'Mono Classic', category: 'Minimal', body: 'square', fg: { color: '#0F172A' }, eyeFrame: 'square', eyeCenter: 'square' },
  { id: 'soft-minimal', name: 'Soft Minimal', category: 'Minimal', body: 'soft-pixel', fg: { color: '#334155' }, eyeFrame: 'rounded', eyeCenter: 'rounded' },
  { id: 'paper-dots', name: 'Paper Dots', category: 'Minimal', body: 'dots', fg: { color: '#1E293B' }, bg: { color: '#FAFAF7' }, eyeFrame: 'extra-rounded', eyeCenter: 'circle' },
  { id: 'boardroom', name: 'Boardroom', category: 'Corporate', body: 'rounded', fg: { color: '#1649DB' }, eyeFrame: 'rounded', eyeCenter: 'rounded', eyeFrameColor: '#0F172A', frame: { preset: 'scan-for-details', color: '#0F172A', textColor: '#0F172A' } },
  { id: 'navy-ledger', name: 'Navy Ledger', category: 'Corporate', body: 'classy', fg: { color: '#0F2A5F' }, eyeFrame: 'square', eyeCenter: 'square', eyeCenterColor: '#1649DB', frame: { preset: 'scan-me', color: '#0F2A5F' } },
  { id: 'gilded', name: 'Gilded Noir', category: 'Luxury', body: 'classy-rounded', fg: { color: '#8A6A1F' }, bg: { color: '#FFFDF7' }, eyeFrame: 'leaf', eyeCenter: 'leaf', eyeFrameColor: '#1C1917', frame: { preset: 'book-now', color: '#1C1917', textColor: '#E7C873', font: 'serif' } },
  { id: 'champagne', name: 'Champagne', category: 'Luxury', body: 'diamond', fg: { type: 'linear', color: '#7C5E10', color2: '#2A1F05', angle: 45 }, bg: { color: '#FFFBEB' }, eyeFrame: 'diamond', eyeCenter: 'soft-diamond' },
  { id: 'trattoria', name: 'Trattoria', category: 'Restaurant', body: 'extra-rounded', fg: { color: '#9F1239' }, bg: { color: '#FFF8F1' }, eyeFrame: 'extra-rounded', eyeCenter: 'circle', icon: { id: 'restaurant', color: '#9F1239' }, frame: { preset: 'scan-for-menu', color: '#9F1239' } },
  { id: 'spice-room', name: 'Spice Room', category: 'Restaurant', body: 'soft-diamond', fg: { color: '#C2410C' }, eyeFrame: 'leaf', eyeCenter: 'leaf', eyeFrameColor: '#7C2D12', frame: { preset: 'scan-to-order', color: '#C2410C' } },
  { id: 'espresso', name: 'Espresso', category: 'Cafe', body: 'circular', fg: { color: '#3F2A1D' }, bg: { color: '#FBF6EF' }, eyeFrame: 'circle', eyeCenter: 'circle', frame: { preset: 'scan-for-menu', color: '#3F2A1D', textColor: '#FBF6EF' } },
  { id: 'matcha', name: 'Matcha', category: 'Cafe', body: 'leaf', fg: { color: '#3F6212' }, bg: { color: '#F7FEE7' }, eyeFrame: 'leaf', eyeCenter: 'dot', frame: { preset: 'leave-a-review', color: '#3F6212' } },
  { id: 'concierge', name: 'Concierge', category: 'Hotel', body: 'classy', fg: { color: '#134E4A' }, eyeFrame: 'soft-corner', eyeCenter: 'rounded', icon: { id: 'wifi', color: '#134E4A' }, frame: { preset: 'scan-to-connect', color: '#134E4A', textColor: '#134E4A' } },
  { id: 'resort', name: 'Resort', category: 'Hotel', body: 'squircle', fg: { type: 'linear', color: '#0E7490', color2: '#155E75', angle: 90 }, eyeFrame: 'squircle', eyeCenter: 'squircle' },
  { id: 'pulse', name: 'Pulse', category: 'Fitness', body: 'h-capsule', fg: { color: '#DC2626' }, eyeFrame: 'extra-rounded', eyeCenter: 'rounded', eyeFrameColor: '#0F172A', frame: { preset: 'book-now', color: '#DC2626' } },
  { id: 'iron', name: 'Iron', category: 'Fitness', body: 'connected-squares', fg: { color: '#18181B' }, eyeFrame: 'square', eyeCenter: 'cross', eyeCenterColor: '#EA580C' },
  { id: 'clinic', name: 'Clinic', category: 'Healthcare', body: 'rounded', fg: { color: '#0369A1' }, eyeFrame: 'rounded', eyeCenter: 'cross', eyeCenterColor: '#0EA5E9', frame: { preset: 'scan-to-register', color: '#0369A1' } },
  { id: 'care', name: 'Gentle Care', category: 'Healthcare', body: 'dots', fg: { color: '#0F766E' }, eyeFrame: 'circle', eyeCenter: 'circle', icon: { id: 'heart', color: '#0F766E' } },
  { id: 'boutique', name: 'Boutique', category: 'Retail', body: 'mosaic', fg: { color: '#86198F' }, eyeFrame: 'squircle', eyeCenter: 'squircle', icon: { id: 'shopping', color: '#86198F' }, frame: { preset: 'scan-for-offers', color: '#86198F' } },
  { id: 'sale-day', name: 'Sale Day', category: 'Retail', body: 'soft-pixel', fg: { color: '#EA580C' }, eyeFrame: 'rounded', eyeCenter: 'star', eyeCenterColor: '#0F172A', frame: { preset: 'scan-for-offers', color: '#EA580C' } },
  { id: 'creator', name: 'Creator', category: 'Social Media', body: 'dots', fg: { type: 'linear', color: '#7C3AED', color2: '#DB2777', angle: 45 }, eyeFrame: 'extra-rounded', eyeCenter: 'circle', frame: { preset: 'follow-us', color: '#7C3AED' } },
  { id: 'feed', name: 'Feed', category: 'Social Media', body: 'connected-rounded', fg: { color: '#2563EB' }, eyeFrame: 'circle', eyeCenter: 'dot', icon: { id: 'chat', color: '#2563EB' } },
  { id: 'gala', name: 'Gala Night', category: 'Events', body: 'classy-rounded', fg: { color: '#4338CA' }, bg: { color: '#EEF2FF' }, eyeFrame: 'leaf', eyeCenter: 'star', icon: { id: 'calendar', color: '#4338CA' }, frame: { preset: 'scan-to-register', color: '#4338CA' } },
  { id: 'festival', name: 'Festival', category: 'Events', body: 'v-capsule', fg: { type: 'radial', color: '#DB2777', color2: '#7C2D12', angle: 0 }, eyeFrame: 'extra-rounded', eyeCenter: 'circle', frame: { preset: 'book-now', color: '#BE185D' } },
  { id: 'upi-clean', name: 'Pay Clean', category: 'Payments', body: 'rounded', fg: { color: '#1649DB' }, eyeFrame: 'rounded', eyeCenter: 'rounded', eyeFrameColor: '#FF7824', icon: { id: 'payment', color: '#1649DB' }, frame: { preset: 'scan-to-pay', color: '#1649DB' } },
  { id: 'checkout', name: 'Checkout', category: 'Payments', body: 'square', fg: { color: '#047857' }, eyeFrame: 'soft-corner', eyeCenter: 'square', frame: { preset: 'scan-to-pay', color: '#047857' } },
  { id: 'circuit', name: 'Circuit', category: 'Technology', body: 'connected-squares', fg: { color: '#0F766E' }, bg: { color: '#F0FDFA' }, eyeFrame: 'minimal', eyeCenter: 'square' },
  { id: 'terminal', name: 'Terminal', category: 'Technology', body: 'pixel', fg: { color: '#0F172A' }, eyeFrame: 'square', eyeCenter: 'dot', eyeCenterColor: '#1649DB', frame: { preset: 'scan-to-download', color: '#0F172A', font: 'mono' } },
  { id: 'atelier', name: 'Atelier', category: 'Creative', body: 'leaf', fg: { type: 'linear', color: '#FF7824', color2: '#BE123C', angle: 135 }, eyeFrame: 'leaf', eyeCenter: 'leaf' },
  { id: 'confetti', name: 'Confetti', category: 'Creative', body: 'small-circles', fg: { color: '#1649DB' }, eyeFrame: 'circle', eyeCenter: 'circle', eyeFrameColor: '#FF7824', eyeCenterColor: '#0F172A' },
  { id: 'signature', name: 'Signature', category: 'Personal Branding', body: 'extra-rounded', fg: { color: '#0F172A' }, eyeFrame: 'extra-rounded', eyeCenter: 'rounded', eyeCenterColor: '#FF7824', icon: { id: 'contact', color: '#0F172A' }, frame: { preset: 'scan-to-connect', color: '#0F172A', textColor: '#0F172A' } },
  { id: 'portfolio', name: 'Portfolio', category: 'Personal Branding', body: 'minimal-rounded', fg: { color: '#1649DB' }, eyeFrame: 'rounded', eyeCenter: 'dot', frame: { preset: 'contact-us', color: '#1649DB', textColor: '#0F172A' } },
  { id: 'qreate', name: 'Qreate Signature', category: 'Creative', body: 'rounded', fg: { color: '#1649DB' }, eyeFrame: 'extra-rounded', eyeCenter: 'rounded', eyeFrameColor: '#0F172A', eyeCenterColor: '#FF7824', frame: { preset: 'scan-me', color: '#1649DB' } },
];

/**
 * Applies a template's visual style to a design while preserving content-level
 * settings (error correction, margins, version) and any user-uploaded logo when
 * the template does not specify an icon.
 */
export function applyTemplate(current: QrDesign, t: TemplateSpec): QrDesign {
  if (t.design) {
    return { ...cloneDesign(t.design), errorCorrection: current.errorCorrection, version: current.version, mask: current.mask };
  }
  const d = cloneDesign(current);
  const base = DEFAULT_DESIGN;
  d.body = t.body;
  d.moduleScale = 1;
  d.rotation = 0;
  d.foreground = { ...base.foreground, type: 'solid', ...t.fg };
  d.background = { ...base.background, ...t.bg, type: t.bg?.type ?? 'solid' };
  d.eyes = [0, 1, 2].map(() => ({
    ...DEFAULT_EYE, frameShape: t.eyeFrame, centerShape: t.eyeCenter,
    frameColor: t.eyeFrameColor ?? null, centerColor: t.eyeCenterColor ?? null,
  })) as QrDesign['eyes'];
  if (t.icon) {
    d.logo = { ...d.logo, src: iconDataUrl(t.icon.id, t.icon.color, t.icon.bg ?? null), name: `icon:${t.icon.id}`, background: 'rounded', backgroundColor: d.background.type === 'solid' ? d.background.color : '#FFFFFF', scale: 0.2 };
    if (d.errorCorrection === 'L' || d.errorCorrection === 'M') d.errorCorrection = 'Q';
  } else if (d.logo.name?.startsWith('icon:')) {
    d.logo = { ...d.logo, src: null, name: null };
  }
  const preset = FRAME_PRESETS.find((p) => p.id === (t.frame?.preset ?? 'none')) ?? FRAME_PRESETS[0];
  d.frame = {
    ...base.frame,
    preset: preset.id, layout: preset.layout, text: preset.text, icon: preset.icon,
    color: t.frame?.color ?? preset.color ?? base.frame.color,
    textColor: t.frame?.textColor ?? preset.textColor ?? '#FFFFFF',
    radius: t.frame?.radius ?? base.frame.radius,
    font: t.frame?.font ?? 'sans',
  };
  return d;
}
