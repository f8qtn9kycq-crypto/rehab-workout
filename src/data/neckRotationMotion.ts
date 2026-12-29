import type { CustomMotion } from './exerciseMotion';
// Conditional #452 exact approved original only; never activate against the
// legacy frozen-equivalent image. One visual sequence, no training dose.
export const neckRotationMotion: CustomMotion = {
  source: '/exercise-visuals/detail/neck-rotation-stretch/breathing-style-v2.webp',
  sourceSha256: '51046cba1fec30f390f755faccb8c0efa5244b19f5442bb9bd5bebac08eaa0b6',
  descriptionKey: 'movementArt.motion.neckRotationNote',
  sourceSize: [1586,992],canvasSize:[470,588],frameCount:29,frameInterval:85,playback:'once',background:'#faece3',
  createRenderer: async(canvas,image,signal)=>{
    const module=await import('../utils/neckRotationPreparedRenderer');
    if(signal?.aborted)throw Error('Animation cancelled');
    return module.createNeckRotationPreparedRenderer(canvas,image,signal);
  },
};
