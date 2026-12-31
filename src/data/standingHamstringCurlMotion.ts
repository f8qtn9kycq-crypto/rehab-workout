import type { CustomMotion } from './exerciseMotion';

// Calibrated to the original approved two-pose illustration; the cadence and
// apparent angle are illustrative, not a training prescription.
export const standingHamstringCurlMotion: CustomMotion = {
  source: '/exercise-visuals/detail/knee-hamstring-curl/breathing-style-v2.webp',
  sourceSha256: '0acc7f17d6c2c660f193839ea2c40836c6988690d7f174ba38bdab89af188955',
  sourceSize: [1655, 950], canvasSize: [414, 475],
  playback: 'cycle', frameCount: 40, frameInterval: 70,
  background: '#faf3ed',
  createRenderer: async (canvas, image, signal) => {
    const { createStandingHamstringCurlRenderer } = await import('../utils/standingHamstringCurlRenderer');
    return createStandingHamstringCurlRenderer(canvas, image, signal);
  },
};
