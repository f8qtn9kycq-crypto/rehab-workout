import type { StandardMotion } from './exerciseMotion';

const smooth = (a: number, b: number, value: number) => {
  const t = Math.max(0, Math.min(1, (value - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Revised seated prototype: chair, pelvis and forefoot support remain fixed.
// Knees and thighs lift slightly as the ankle rises; the resting hand follows.
// This asset is deliberately independent of future static direction-arrow overlays.
export const seatedSoleus: StandardMotion = {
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
