import type { QrDesign, QrMatrix } from '@/types/qr';
import { createMatrix } from './matrix';
import { buildScene, type Scene, type SceneOptions } from '@/lib/qr-renderer/scene';
import { sceneToSvg } from '@/lib/qr-renderer/svg';

export { createMatrix, QrCapacityError, byteLength, byteCapacity } from './matrix';

export interface Rendered {
  matrix: QrMatrix;
  scene: Scene;
  svg: string;
}

export function renderQr(payload: string, design: QrDesign, opts: SceneOptions & { width?: number; idPrefix?: string } = {}): Rendered {
  const matrix = createMatrix(payload, { ecl: design.errorCorrection, version: design.version, mask: design.mask });
  const scene = buildScene(matrix, design, opts);
  const svg = sceneToSvg(scene, { width: opts.width ?? 1024, idPrefix: opts.idPrefix });
  return { matrix, scene, svg };
}
