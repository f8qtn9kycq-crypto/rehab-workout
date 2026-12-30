import type { CustomMotion } from './exerciseMotion';
function wallStretchMotion(source: string, sourceSha256: string, id: 'gastroWallMotion' | 'soleusWallMotion'): CustomMotion {
  return {
    source, sourceSha256, sourceSize: [1654, 951], canvasSize: [480, 650],
    frameCount: 28, frameInterval: 100, background: '#faf1e5', playback: 'once',
    descriptionKey: 'movementArt.motion.wallStretchNote',
    createRenderer: async (canvas, image, signal) => {
      const module = await import('../utils/wallStretchMotionRenderer');
      if (signal?.aborted) throw new DOMException('Animation load cancelled', 'AbortError');
      if (module[id].sourceSha256 !== sourceSha256 || module[id].source !== source) throw new Error('Stretch calibration mismatch');
      return module[id].createRenderer(canvas, image, signal);
    },
  };
}
export const gastroWallStretchMotion = wallStretchMotion('/exercise-visuals/detail/ankle-gastrocnemius-stretch/breathing-style-v2.webp', '916b35fefc2c99576f44c3ca53c9a5a44ea9865df4e1d20bf2d7963d8d235208', 'gastroWallMotion');
export const soleusWallStretchMotion = wallStretchMotion('/exercise-visuals/detail/ankle-soleus-stretch/breathing-style-v2.webp', '89e986abcdc92750a6688bc50a2a9066e8d221d93ccb007d63377180b2a4a58f', 'soleusWallMotion');
