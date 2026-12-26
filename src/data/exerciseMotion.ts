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
type StandardMotion = MotionSource & {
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

type CustomMotion = MotionSource & {
  frameCount: number;
  frameInterval: number;
  background: string;
  createRenderer: (canvas: HTMLCanvasElement, image: HTMLImageElement) => (frame: number) => void;
};

export type ExerciseMotion = StandardMotion | CustomMotion;

const kneeCalf: CustomMotion = {
  ...kneeCalfMotion,
  createRenderer: createKneeCalfMotionRenderer,
};

const smooth = (a: number, b: number, value: number) => {
  const t = Math.max(0, Math.min(1, (value - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Revised seated prototype: chair, pelvis and forefoot support remain fixed.
// Knees and thighs lift slightly as the ankle rises; the resting hand follows.
// This asset is deliberately independent of future static direction-arrow overlays.
const seatedSoleus: ExerciseMotion = {
  source: '/exercise-visuals/detail/ankle-seated-soleus-raise/breathing-style-v2.webp',
  sourceSha256: '9b3d7811c6002157ebd0cdcc7c460c6c0baacd1643bed5d3c2196483835da7f2',
  sourceSize: [1654, 951],
  canvasSize: [536, 650],
  scale: 0.69,
  offset: [40, 28],
  affectedBounds: [92, 420, 530, 950],
  warp: (x, y, progress) => {
    const front = 1 - smooth(340, 376, x);
    const lowerX = smooth(116, 151, x) * front;
    const upperX = (1 - smooth(285, 523, x)) * smooth(115, 200, x);
    const seatGuard = 1 - smooth(565, 609, y) * smooth(340, 383, x);
    const upper = upperX * smooth(424, 480, y) * seatGuard;
    const shinBlend = smooth(585, 660, y);
    const shin = lowerX * shinBlend;
    const ankleProgress = smooth(595, 790, y);
    const liftX = 2 * (1 - ankleProgress) - 30 * ankleProgress;
    const liftY = -30 - 4 * ankleProgress;
    const floor = smooth(895, 950, y);
    const shoeBlend = smooth(755, 813, y);
    const shoe = shoeBlend * lowerX * (1 - floor);
    const angle = -0.40 * progress;
    const dx = x - 181;
    const dy = y - 856;
    const rx = 181 + Math.cos(angle) * dx - Math.sin(angle) * dy;
    const ry = 856 + Math.sin(angle) * dx + Math.cos(angle) * dy;
    const bodyFade = 1 - shoeBlend;
    const upperWeight = upper * (1 - shinBlend);
    const shinWeight = shin * bodyFade * (1 - floor);
    return [x + (rx - x) * shoe + progress * (2 * upperWeight + liftX * shinWeight),
      y + (ry - y) * shoe + progress * (-30 * upperWeight + liftY * shinWeight)];
  },
};

// Standing calf raise: calibrated from the approved wall-supported paired
// artwork. Forefeet remain supported, heels and the body rise together and
// hands move vertically on the immovable wall. No new movement range or dose.
const standingCalf: ExerciseMotion = {
  source: '/exercise-visuals/detail/ankle-calf-raise/breathing-style-v2.webp',
  sourceSha256: '69d61dc68e43d315e5828a9714b383256ae64698fde7185890dee4d54ec43bf9',
  sourceSize: [1654, 951],
  canvasSize: [428, 650],
  scale: 0.69,
  offset: [90, 5],
  affectedBounds: [220, 25, 560, 900],
  foreground: {
    polygon: [[375,84],[390,75],[424,66],[453,76],[480,95],[490,124],[480,145],[465,170],[466,192],[489,212],[506,240],[514,274],[511,319],[503,361],[510,395],[520,440],[519,479],[510,513],[510,585],[513,625],[527,664],[528,710],[525,770],[524,808],[533,830],[538,855],[534,872],[525,879],[497,878],[487,882],[455,885],[397,882],[358,878],[345,868],[340,855],[353,842],[380,837],[402,824],[415,809],[416,780],[411,736],[407,694],[399,652],[391,621],[385,587],[380,545],[377,501],[377,460],[377,346],[347,366],[326,362],[300,348],[270,324],[246,305],[238,285],[235,259],[234,232],[241,216],[250,211],[267,234],[278,264],[283,280],[307,292],[340,303],[365,268],[384,246],[405,213],[410,191],[391,192],[375,182],[370,159],[364,152],[377,135],[375,115],[368,102]],
    backgroundSample: (x, y) => y >= 868 && y <= 878
      ? [550, y]
      : x <= 253 ? [x, 500] : [Math.max(548, Math.min(600, x + 100)), y],
    alphaAt: (x, y, maskAlpha) => (
      (x <= 252 && (y < 221 || y > 299))
      || (y >= 871 && y <= 876 && (x < 350 || x > 531))
    ) ? 0 : maskAlpha,
  },
  warp: (x, y, progress) => {
    const angle = -0.42 * progress;
    const rear = smooth(468, 495, x);
    const pivotX = 353 + (407 - 353) * rear;
    const dx = x - pivotX;
    const dy = y - 873;
    const rx = pivotX + Math.cos(angle) * dx - Math.sin(angle) * dy;
    const ry = 873 + Math.sin(angle) * dx + Math.cos(angle) * dy;
    const foot = smooth(782, 825, y);
    const shin = smooth(620, 808, y);
    return [x + (rx - x) * foot - 14 * progress * shin * (1 - foot),
      y + (ry - y) * foot - 28 * progress * (1 - foot)];
  },
};

export function getExerciseMotion(id: string): ExerciseMotion | undefined {
  return id === 'ankle-seated-soleus-raise' ? seatedSoleus
    : id === 'ankle-calf-raise' ? standingCalf
      : id === 'knee-calf-raise' ? kneeCalf : undefined;
}
