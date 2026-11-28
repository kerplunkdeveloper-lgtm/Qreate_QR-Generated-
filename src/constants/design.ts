import type {
  BodyShape, EyeCenterShape, EyeFrameShape, EyeStyle, FrameIcon, FrameLayout, FrameSettings, QrDesign,
} from '@/types/qr';

export const DEFAULT_EYE: EyeStyle = {
  frameShape: 'square', centerShape: 'square', frameColor: null, centerColor: null, rotation: 0, flipH: false, flipV: false,
};

export const DEFAULT_FRAME: FrameSettings = {
  preset: 'none', layout: 'none', text: 'SCAN ME', color: '#0F172A', textColor: '#FFFFFF', radius: 6, thickness: 3,
  font: 'sans', fontSize: 9, spacing: 0, position: 'bottom', icon: 'none',
};

export const DEFAULT_DESIGN: QrDesign = {
  body: 'square',
  foreground: { type: 'solid', color: '#0F172A', color2: '#1649DB', angle: 45 },
  background: { type: 'solid', color: '#FFFFFF', color2: '#E2E8F0', angle: 90 },
  eyes: [{ ...DEFAULT_EYE }, { ...DEFAULT_EYE }, { ...DEFAULT_EYE }],
  logo: {
    src: null, name: null, scale: 0.22, padding: 0.6, background: 'rounded', backgroundColor: '#FFFFFF',
    border: false, borderColor: '#1649DB', borderWidth: 0.25, hideModules: true,
  },
  frame: { ...DEFAULT_FRAME },
  errorCorrection: 'M',
  margin: 4,
  version: 0,
  mask: -1,
  moduleScale: 1,
  rotation: 0,
};

export function cloneDesign(d: QrDesign): QrDesign {
  return JSON.parse(JSON.stringify(d)) as QrDesign;
}

export const BODY_SHAPES: { id: BodyShape; label: string }[] = [
  { id: 'square', label: 'Classic Square' },
  { id: 'rounded', label: 'Rounded Square' },
  { id: 'dots', label: 'Dots' },
  { id: 'extra-rounded', label: 'Extra Rounded' },
  { id: 'classy', label: 'Classy' },
  { id: 'classy-rounded', label: 'Classy Rounded' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'soft-diamond', label: 'Soft Diamond' },
  { id: 'v-capsule', label: 'Vertical Capsule' },
  { id: 'h-capsule', label: 'Horizontal Capsule' },
  { id: 'connected-squares', label: 'Connected Squares' },
  { id: 'connected-rounded', label: 'Connected Rounded' },
  { id: 'circular', label: 'Circular Modules' },
  { id: 'small-circles', label: 'Small Circles' },
  { id: 'pixel', label: 'Pixel' },
  { id: 'mosaic', label: 'Mosaic' },
  { id: 'soft-pixel', label: 'Soft Pixel' },
  { id: 'leaf', label: 'Leaf' },
  { id: 'squircle', label: 'Squircle' },
  { id: 'minimal-rounded', label: 'Minimal Rounded' },
];

export const EYE_FRAMES: { id: EyeFrameShape; label: string }[] = [
  { id: 'square', label: 'Square' },
  { id: 'rounded', label: 'Rounded Square' },
  { id: 'circle', label: 'Circle' },
  { id: 'extra-rounded', label: 'Extra Rounded' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'leaf', label: 'Leaf' },
  { id: 'soft-corner', label: 'Soft Corner' },
  { id: 'squircle', label: 'Squircle' },
  { id: 'minimal', label: 'Minimal Frame' },
  { id: 'connected', label: 'Connected (body style)' },
];

export const EYE_CENTERS: { id: EyeCenterShape; label: string }[] = [
  { id: 'square', label: 'Square' },
  { id: 'circle', label: 'Circle' },
  { id: 'rounded', label: 'Rounded Square' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'leaf', label: 'Leaf' },
  { id: 'star', label: 'Star' },
  { id: 'soft-diamond', label: 'Soft Diamond' },
  { id: 'cross', label: 'Cross' },
  { id: 'dot', label: 'Minimal Dot' },
  { id: 'squircle', label: 'Squircle' },
];

export interface FramePreset {
  id: string;
  label: string;
  layout: FrameLayout;
  text: string;
  icon: FrameIcon;
  color?: string;
  textColor?: string;
}

export const FRAME_PRESETS: FramePreset[] = [
  { id: 'none', label: 'No Frame', layout: 'none', text: '', icon: 'none' },
  { id: 'scan-me', label: 'Scan Me', layout: 'box', text: 'SCAN ME', icon: 'scan' },
  { id: 'scan-to-order', label: 'Scan to Order', layout: 'pill', text: 'SCAN TO ORDER', icon: 'none', color: '#FF7824' },
  { id: 'scan-to-pay', label: 'Scan to Pay', layout: 'banner', text: 'SCAN TO PAY', icon: 'scan', color: '#1649DB' },
  { id: 'scan-for-menu', label: 'Scan for Menu', layout: 'tab', text: 'SCAN FOR MENU', icon: 'none' },
  { id: 'scan-to-register', label: 'Scan to Register', layout: 'bubble', text: 'SCAN TO REGISTER', icon: 'none', color: '#1649DB' },
  { id: 'scan-to-connect', label: 'Scan to Connect', layout: 'outline', text: 'SCAN TO CONNECT', icon: 'phone', textColor: '#0F172A' },
  { id: 'scan-for-details', label: 'Scan for Details', layout: 'ticket', text: 'SCAN FOR DETAILS', icon: 'arrow', textColor: '#0F172A' },
  { id: 'scan-for-offers', label: 'Scan for Offers', layout: 'banner', text: 'SCAN FOR OFFERS', icon: 'none', color: '#FF7824' },
  { id: 'scan-to-download', label: 'Scan to Download', layout: 'box', text: 'SCAN TO DOWNLOAD', icon: 'arrow', color: '#1649DB' },
  { id: 'leave-a-review', label: 'Leave a Review', layout: 'bubble', text: 'LEAVE A REVIEW', icon: 'none', color: '#FF7824' },
  { id: 'follow-us', label: 'Follow Us', layout: 'pill', text: 'FOLLOW US', icon: 'phone' },
  { id: 'book-now', label: 'Book Now', layout: 'tab', text: 'BOOK NOW', icon: 'none', color: '#1649DB' },
  { id: 'contact-us', label: 'Contact Us', layout: 'outline', text: 'CONTACT US', icon: 'phone', color: '#FF7824', textColor: '#0F172A' },
  { id: 'custom', label: 'Custom CTA', layout: 'box', text: 'YOUR TEXT', icon: 'none' },
];

export const FRAME_LAYOUTS: { id: FrameLayout; label: string }[] = [
  { id: 'box', label: 'Box with band' },
  { id: 'banner', label: 'Ribbon banner' },
  { id: 'pill', label: 'Pill label' },
  { id: 'bubble', label: 'Speech bubble' },
  { id: 'tab', label: 'Folder tab' },
  { id: 'outline', label: 'Outline' },
  { id: 'ticket', label: 'Dashed ticket' },
];

export const RESOLUTIONS = [256, 512, 1024, 2048, 3000, 4096];

export const BRAND_COLORS = ['#0F172A', '#1649DB', '#FF7824', '#0EA5E9', '#16A34A', '#DC2626', '#7C3AED', '#DB2777', '#CA8A04', '#334155'];
