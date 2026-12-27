import type { CustomMotion } from './exerciseMotion';

export const circleDirections = ['1', '-1'] as const;

// A repeating projected direction is a bounded 2D illustration, not a 3D joint
// model, workout timer or complete range. The catalogue shows direction 1.
export function getAnkleCircleMotion(selection: string): CustomMotion {
  return {
    source: '/exercise-visuals/detail/ankle-circles/breathing-style-v2.webp',
    sourceSha256: '029c0fef1a2f014a70098481ab6d62429aafcc45345276bd772d80d1b5176146',
    sourceSize: [1654, 951], canvasSize: [505, 610],
    // 32 unique phases; phase32 is the native exact phase-zero closure.
    frameCount: 32, frameInterval: 100, playback: 'cycle', background: '#fff',
    descriptionKey: 'movementArt.motion.circlePathNote',
    createRenderer: async (canvas, image, signal) => {
      const module = await import('../utils/ankleCirclePreparedRenderer');
      if (signal?.aborted) throw new DOMException('Animation load cancelled', 'AbortError');
      return module.createAnkleCirclePreparedRenderer(canvas, image, selection === '-1' ? -1 : 1, signal);
    },
  };
}
export const ankleCircleMotion = getAnkleCircleMotion('1');


// Prior authored A–Z projected paths, not joint-angle or dose prescriptions.
// Exactly one selected letter including the return path, no auto-advance.
export const alphabetLetters = Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
export function getAnkleAlphabetMotion(selection: string): CustomMotion {
  if (!alphabetLetters.includes(selection)) throw new Error('Unknown letter');
  return {
    source: '/exercise-visuals/detail/ankle-alphabet/breathing-style-v2.webp',
    sourceSha256: 'a7a27421aa9efe3fd91f51903a6bbe68704c651a0eca5534444b0231f0d231b1',
    sourceSize: [1654, 951], canvasSize: [505, 610],
    frameCount: 71, frameInterval: 100, playback: 'once', background: '#fff',
    extendedOnce: true,
    descriptionKey: 'movementArt.motion.alphabetPathNote',
    catalogCaptionKey: 'movementArt.motion.alphabetCatalogCaption',
    createRenderer: async (canvas, image, signal) => {
      const module = await import('../utils/ankleAlphabetPreparedRenderer');
      if (signal?.aborted) throw new DOMException('Animation load cancelled', 'AbortError');
      return module.createAnkleAlphabetPreparedRenderer(canvas, image, selection, signal);
    },
  };
}
export const ankleAlphabetMotion = getAnkleAlphabetMotion('A');
