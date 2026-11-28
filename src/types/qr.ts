export type ContentTypeId =
  | 'url' | 'text' | 'email' | 'phone' | 'sms' | 'whatsapp' | 'wifi' | 'vcard' | 'mecard'
  | 'location' | 'event' | 'instagram' | 'facebook' | 'youtube' | 'twitter' | 'linkedin'
  | 'telegram' | 'upi' | 'crypto' | 'google-review' | 'menu' | 'pdf' | 'video' | 'audio'
  | 'app' | 'custom';

export type ContentValues = Record<string, string | boolean>;

export type ErrorCorrection = 'L' | 'M' | 'Q' | 'H';

export type BodyShape =
  | 'square' | 'rounded' | 'dots' | 'extra-rounded' | 'classy' | 'classy-rounded' | 'diamond'
  | 'soft-diamond' | 'v-capsule' | 'h-capsule' | 'connected-squares' | 'connected-rounded'
  | 'circular' | 'small-circles' | 'pixel' | 'mosaic' | 'soft-pixel' | 'leaf' | 'squircle'
  | 'minimal-rounded';

export type EyeFrameShape =
  | 'square' | 'rounded' | 'circle' | 'extra-rounded' | 'diamond' | 'leaf' | 'soft-corner'
  | 'squircle' | 'minimal' | 'connected';

export type EyeCenterShape =
  | 'square' | 'circle' | 'rounded' | 'diamond' | 'leaf' | 'star' | 'soft-diamond' | 'cross'
  | 'dot' | 'squircle';

export interface Fill {
  type: 'solid' | 'linear' | 'radial';
  color: string;
  color2: string;
  angle: number; // degrees, linear only
}

export interface EyeStyle {
  frameShape: EyeFrameShape;
  centerShape: EyeCenterShape;
  frameColor: string | null; // null = use foreground
  centerColor: string | null;
  rotation: 0 | 90 | 180 | 270;
  flipH: boolean;
  flipV: boolean;
}

export type LogoBackground = 'none' | 'circle' | 'rounded';

export interface LogoSettings {
  src: string | null; // data URL
  name: string | null;
  scale: number; // fraction of QR body width, 0.1..0.35
  padding: number; // in modules
  background: LogoBackground;
  backgroundColor: string;
  border: boolean;
  borderColor: string;
  borderWidth: number; // in modules
  hideModules: boolean;
}

export type FrameLayout = 'none' | 'box' | 'pill' | 'tab' | 'bubble' | 'banner' | 'ticket' | 'outline';
export type FrameIcon = 'none' | 'arrow' | 'scan' | 'phone';

export interface FrameSettings {
  preset: string;
  layout: FrameLayout;
  text: string;
  color: string;
  textColor: string;
  radius: number; // px relative to 1000 canvas
  thickness: number;
  font: string;
  fontSize: number; // relative units
  spacing: number; // gap between QR quiet-zone and frame
  position: 'top' | 'bottom';
  icon: FrameIcon;
}

export interface QrDesign {
  body: BodyShape;
  foreground: Fill;
  background: { type: 'solid' | 'transparent' | 'linear' | 'radial'; color: string; color2: string; angle: number };
  eyes: [EyeStyle, EyeStyle, EyeStyle]; // TL, TR, BL
  logo: LogoSettings;
  frame: FrameSettings;
  errorCorrection: ErrorCorrection;
  margin: number; // quiet zone modules
  version: number; // 0 = auto
  mask: number; // -1 = auto
  moduleScale: number; // 0.7..1 module size within cell
  rotation: 0 | 90 | 180 | 270;
}

export interface QrMatrix {
  size: number;
  version: number;
  ecl: ErrorCorrection;
  mask: number;
  data: Uint8Array; // 1 = dark
  reserved: Uint8Array; // 1 = function pattern (finder/timing/alignment/format)
}

export interface QrProject {
  id: string;
  name: string;
  contentType: ContentTypeId;
  values: ContentValues;
  design: QrDesign;
  thumbnail?: string;
  folderId?: string | null;
  favourite?: boolean;
  createdAt: number;
  updatedAt: number;
}
