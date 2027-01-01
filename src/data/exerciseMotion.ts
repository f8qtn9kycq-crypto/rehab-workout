import { straightLegRaiseMotion } from './straightLegRaiseMotion';
import { benchPressMotion } from './benchPressMotion';
import { chinTuckMotion } from './chinTuckMotion';
import { sideSquatMotion } from './sideSquatMotion';
import { seatedRowMotion } from './seatedRowMotion';
import { singleLegReachMotion } from './singleLegReachMotion';
import { serratusWallPushMotion } from './serratusWallPushMotion';
import { chairThoracicExtensionMotion } from './chairThoracicExtensionMotion';
import { machineLegExtensionMotion } from './machineLegExtensionMotion';
import { gluteBridgeMotion } from './gluteBridgeMotion';
import { standingHamstringCurlMotion } from './standingHamstringCurlMotion';
import { standingArmSwingMotion } from './standingArmSwingMotion';
import { neckRotationMotion } from './neckRotationMotion';
import type { PreparedMotionRenderer } from '../utils/exerciseMotionRenderer';
import { ankleCircleMotion, ankleAlphabetMotion } from './ankleProjectedPathMotion';
import { gastroWallStretchMotion, soleusWallStretchMotion } from './wallStretchMotion';
import { standingCalf } from './standingCalfMotion';
import { singleLegStandMotion } from './singleLegStandMotion';
import { seatedSoleus } from './seatedSoleusMotion';
import { createKneeCalfMotionRenderer, kneeCalfMotion } from '../utils/kneeCalfMotionRenderer';

// Geometry is calibrated against the exact, immutable, approved source asset.
// A changed source requires re-calibration and a fresh artwork review.
type MotionSource = {
  source: string;
  sourceSha256: string;
  sourceSize: readonly [number, number];
  canvasSize: readonly [number, number];
  // Only explicitly approved cyclic sources loop; future entry/hold stays finite.
  playback?: 'cycle' | 'once';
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
  descriptionKey?: string;
  extendedOnce?: true;
  catalogCaptionKey?: string;
  frameCount: number;
  frameInterval: number;
  background: string;
  // Optional low-cost code warmup, never a renderer/worker allocation.
  preloadRenderer?: () => Promise<unknown>;
  createRenderer: (canvas: HTMLCanvasElement, image: HTMLImageElement, signal?:AbortSignal) => Promise<PreparedMotionRenderer>;
};

export type ExerciseMotion = StandardMotion | CustomMotion;

const kneeCalf: CustomMotion = {
  ...kneeCalfMotion,
  playback: 'cycle',
  createRenderer: createKneeCalfMotionRenderer,
};

export function getExerciseMotion(id: string): ExerciseMotion | undefined {
  return id === 'knee-straight-leg-raise' ? straightLegRaiseMotion
    : id === 'shoulder-neck-chin-tuck' ? chinTuckMotion
    : id === 'catalog-side-squat' ? sideSquatMotion
    : id === 'shoulder-neck-serratus-wall-push' ? serratusWallPushMotion
    : id === 'shoulder-neck-thoracic-extension-chair' ? chairThoracicExtensionMotion
    : id === 'catalog-seated-row' ? seatedRowMotion
    : id === 'catalog-leg-extension' ? machineLegExtensionMotion
    : id === 'glute-bridge' ? gluteBridgeMotion
    : id === 'knee-hamstring-curl' ? standingHamstringCurlMotion
    : id === 'shoulder-standing-arm-swings' ? standingArmSwingMotion
    : id === 'ankle-seated-soleus-raise' ? seatedSoleus
    : id === 'ankle-calf-raise' ? standingCalf
      : id === 'knee-calf-raise' ? kneeCalf
        : id === 'ankle-circles' ? ankleCircleMotion
          : id === 'ankle-alphabet' ? ankleAlphabetMotion
          : id === 'ankle-gastrocnemius-stretch' ? gastroWallStretchMotion
            : id === 'ankle-soleus-stretch' ? soleusWallStretchMotion
              : id === 'catalog-bench-press' ? benchPressMotion
              : id === 'ankle-single-leg-reach' ? singleLegReachMotion
              : id === 'ankle-single-leg-stand' ? singleLegStandMotion
                : id === 'neck-rotation-stretch' ? neckRotationMotion : undefined;
}
