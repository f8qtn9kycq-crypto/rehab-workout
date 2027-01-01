import type { CustomMotion } from './exerciseMotion';
import { createStandingArmSwingRenderer } from '../utils/standingArmSwingRenderer';

// The approved three-panel image supplies the exact fixed body and arm texture.
// The illustration is a visual example, not a timing or range prescription.
export const standingArmSwingMotion: CustomMotion = {
  source: '/exercise-visuals/detail/shoulder-standing-arm-swings/breathing-style-v2.webp',
  sourceSha256: 'b41e52655dca10c589e92c665afc5712c17c52d0d8171f4d661f57a9b9cdb60b',
  sourceSize: [1774, 887], canvasSize: [394, 591],
  playback: 'cycle', frameCount: 40, frameInterval: 70,
  background: '#fcf4ec',
  // This tiny renderer is bundled for the pilot: no separate request at entry.
  preloadRenderer: () => Promise.resolve(),
  createRenderer: createStandingArmSwingRenderer,
};
