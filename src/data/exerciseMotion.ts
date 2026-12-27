import type { PreparedMotionRenderer } from '../utils/exerciseMotionRenderer';
import { ankleCircleMotion, ankleAlphabetSampleMotion } from './ankleProjectedPathMotion';
import { cableRowMotion } from './cableRowMotion';
import { legExtensionMotion } from './legExtensionMotion';
import { gastroWallStretchMotion, soleusWallStretchMotion } from './wallStretchMotion';
import { standingCalf } from './standingCalfMotion';
import { seatedSoleus } from './seatedSoleusMotion';
import { createKneeCalfMotionRenderer, kneeCalfMotion } from '../utils/kneeCalfMotionRenderer';

// Geometry is calibrated against the exact, immutable, approved source asset.
// A changed source requires re-calibration and a fresh artwork review.
type MotionSource = {
  source: string;
  sourceSha256: string;
  sourceSize: readonly [number, number];
  canvasSize: readonly [number, number];
};

// The standard local warp serves simple and masked illustrations. A separate
// renderer can supply its own calibrated phase sequence/background repair.
export type StandardMotion = MotionSource & {
  scale: number;
  offset: readonly [number, number];
  affectedBounds: readonly [number, number, number, number];
  // Art with fixed background geometry (e.g. wall or floor) uses an
  // extracted foreground and restores exposed original background pixels.
  foreground?: {
    polygon: readonly (readonly [number, number])[];
    backgroundSample: (x: number, y: number) => readonly [number, number];
    alphaAt: (x: number, y: number, maskAlpha: number) => number;
  };
  // Maps an original-image coordinate to its deformed position at progress [0,1].
  warp: (x: number, y: number, progress: number) => readonly [number, number];
};

export type CustomMotion = MotionSource & {
  // One-way movement holds its terminal phase; it never wraps to phase zero.
  playback?: 'once';
  // Wide paired art reserves the status row below the detail figure.
  pairedPreview?: true;
  descriptionKey?: string;
  catalogCaptionKey?: string;
  frameCount: number;
  frameInterval: number;
  background: string;
  createRenderer: (canvas: HTMLCanvasElement, image: HTMLImageElement, signal?:AbortSignal) => Promise<PreparedMotionRenderer>;
};

export type ExerciseMotion = StandardMotion | CustomMotion;

const kneeCalf: CustomMotion = {
  ...kneeCalfMotion,
  createRenderer: createKneeCalfMotionRenderer,
};

export function getExerciseMotion(id: string): ExerciseMotion | undefined {
  return id === 'ankle-seated-soleus-raise' ? seatedSoleus
    : id === 'ankle-calf-raise' ? standingCalf
      : id === 'knee-calf-raise' ? kneeCalf
        : id === 'ankle-circles' ? ankleCircleMotion
          : id === 'ankle-gastrocnemius-stretch' ? gastroWallStretchMotion
            : id === 'ankle-soleus-stretch' ? soleusWallStretchMotion
              : id === 'ankle-alphabet' ? ankleAlphabetSampleMotion
              : id === 'catalog-seated-row' ? cableRowMotion
                : id === 'catalog-leg-extension' ? legExtensionMotion : undefined;
}
