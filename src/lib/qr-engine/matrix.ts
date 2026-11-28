import QRCode from 'qrcode';
import type { ErrorCorrection, QrMatrix } from '@/types/qr';

const BIT_TO_ECL: Record<number, ErrorCorrection> = { 1: 'L', 0: 'M', 3: 'Q', 2: 'H' };

export class QrCapacityError extends Error {
  constructor(message: string, public readonly minVersion?: number) {
    super(message);
    this.name = 'QrCapacityError';
  }
}

export interface MatrixOptions {
  ecl: ErrorCorrection;
  version?: number; // 0/undefined = auto
  mask?: number; // -1/undefined = auto
}

const cache = new Map<string, QrMatrix>();
const CACHE_LIMIT = 64;

/**
 * Generates the QR module matrix. Results are memoised so repeated design
 * changes (colours, shapes) reuse the same matrix without re-encoding.
 */
export function createMatrix(payload: string, opts: MatrixOptions): QrMatrix {
  if (!payload) throw new QrCapacityError('Content is empty.');
  const key = `${opts.ecl}|${opts.version ?? 0}|${opts.mask ?? -1}|${payload}`;
  const hit = cache.get(key);
  if (hit) return hit;

  let qr: ReturnType<typeof QRCode.create>;
  try {
    qr = QRCode.create(payload, {
      errorCorrectionLevel: opts.ecl,
      version: opts.version && opts.version > 0 ? opts.version : undefined,
      maskPattern: opts.mask !== undefined && opts.mask >= 0 ? (opts.mask as 0) : undefined,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const m = /Minimum version required to store current data is: (\d+)/.exec(msg);
    if (m) {
      throw new QrCapacityError(
        `Version ${opts.version} is too small for this content. Minimum version is ${m[1]}.`,
        Number(m[1]),
      );
    }
    if (/too big/i.test(msg)) {
      throw new QrCapacityError(
        `Content exceeds the maximum QR capacity at error correction ${opts.ecl}. Shorten the content or lower error correction.`,
      );
    }
    throw new QrCapacityError(msg);
  }

  const mods = qr.modules as unknown as { size: number; data: Uint8Array; reservedBit: Uint8Array };
  const matrix: QrMatrix = {
    size: mods.size,
    version: qr.version,
    ecl: BIT_TO_ECL[(qr.errorCorrectionLevel as unknown as { bit: number }).bit] ?? opts.ecl,
    mask: qr.maskPattern as number,
    data: Uint8Array.from(mods.data, (v) => (v ? 1 : 0)),
    reserved: Uint8Array.from(mods.reservedBit, (v) => (v ? 1 : 0)),
  };
  if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value as string);
  cache.set(key, matrix);
  return matrix;
}

/** Byte length of a payload as encoded in byte mode (UTF-8). */
export function byteLength(payload: string): number {
  return new TextEncoder().encode(payload).length;
}

/** Approximate byte-mode capacity per version (index = version) for each ECL. */
const BYTE_CAPACITY: Record<ErrorCorrection, number[]> = {
  L: [0, 17, 32, 53, 78, 106, 134, 154, 192, 230, 271, 321, 367, 425, 458, 520, 586, 644, 718, 792, 858, 929, 1003, 1091, 1171, 1273, 1367, 1465, 1528, 1628, 1732, 1840, 1952, 2068, 2188, 2303, 2431, 2563, 2699, 2809, 2953],
  M: [0, 14, 26, 42, 62, 84, 106, 122, 152, 180, 213, 251, 287, 331, 362, 412, 450, 504, 560, 624, 666, 711, 779, 857, 911, 997, 1059, 1125, 1190, 1264, 1370, 1452, 1538, 1628, 1722, 1809, 1911, 1989, 2099, 2213, 2331],
  Q: [0, 11, 20, 32, 46, 60, 74, 86, 108, 130, 151, 177, 203, 241, 258, 292, 322, 364, 394, 442, 482, 509, 565, 611, 661, 715, 751, 805, 868, 908, 982, 1030, 1112, 1168, 1228, 1283, 1351, 1423, 1499, 1579, 1663],
  H: [0, 7, 14, 24, 34, 44, 58, 64, 84, 98, 119, 137, 155, 177, 194, 220, 250, 280, 310, 338, 382, 403, 439, 461, 511, 535, 593, 625, 658, 698, 742, 790, 842, 898, 958, 983, 1051, 1093, 1139, 1219, 1273],
};

export function byteCapacity(version: number, ecl: ErrorCorrection): number {
  return BYTE_CAPACITY[ecl][Math.min(40, Math.max(1, version))];
}

export function isFinderModule(size: number, x: number, y: number): boolean {
  const inBox = (bx: number, by: number) => x >= bx && x < bx + 7 && y >= by && y < by + 7;
  return inBox(0, 0) || inBox(size - 7, 0) || inBox(0, size - 7);
}
