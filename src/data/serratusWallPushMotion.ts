import type { CustomMotion } from './exerciseMotion';

// The approved panels differ only subtly at the scapular contour. Preserve
// that measured amplitude; this visual example does not set ROM or cadence.
export const serratusWallPushMotion: CustomMotion = {
  source: '/exercise-visuals/detail/shoulder-neck-serratus-wall-push/breathing-style-v2.webp',
  sourceSha256: '837c4ed4e028af9a0a754636cec673ae3784ac0594b3ac72778360a7990e0fd6',
  sourceSize: [1654, 951], canvasSize: [414, 475], playback: 'cycle',
  frameCount: 40, frameInterval: 80, background: '#faf1e7',
  createRenderer: async (canvas, image, signal) => {
    const { createSerratusWallPushRenderer } = await import('../utils/serratusWallPushRenderer');
    return createSerratusWallPushRenderer(canvas, image, signal);
  },
};
