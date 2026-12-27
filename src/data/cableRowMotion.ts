import type { CustomMotion } from './exerciseMotion';

export const cableRowMotion: CustomMotion = {
  source: '/exercise-visuals/detail/catalog-seated-row/breathing-style-v2.webp',
  sourceSha256: 'e86a25d09ed5a4ffac4b15701b851a59cbd001149c8a656b3a191f5f2f22a73c',
  sourceSize: [1774, 887],
  canvasSize: [600, 482],
  frameCount: 35,
  frameInterval: 100,
  playback: 'once',
  background: '#fff',
  createRenderer: async (canvas, image, signal) => {
    const module = await import('../utils/gymPreparedRenderer');
    if (signal?.aborted) throw new DOMException('Animation load cancelled', 'AbortError');
    return module.createGymPreparedRenderer(canvas,image,'row',signal);
  },
};
