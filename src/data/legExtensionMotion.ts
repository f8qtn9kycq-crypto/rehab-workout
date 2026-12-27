import type { CustomMotion } from './exerciseMotion';
// Conditional #450 exact approved original only; never activate against the
// legacy frozen-equivalent image. One partial entry into the approved elevated pose, no complete rep or dose.
export const legExtensionMotion: CustomMotion = {
  source: '/exercise-visuals/detail/catalog-leg-extension/breathing-style-v2.webp',
  sourceSha256: 'db004359ebad561ac1649a61dbd6b96c20b311a7f9ca09c4bec91c87926a1b74',
  sourceSize: [1774,887],canvasSize:[1020,510],frameCount:21,frameInterval:100,playback:'once',pairedPreview:true,descriptionKey:'movementArt.motion.legExtensionNote',background:'#faece3',
  createRenderer: async(canvas,image,signal)=>{
    const module=await import('../utils/legExtensionPreparedRenderer');
    if(signal?.aborted)throw Error('Animation cancelled');
    return module.createLegExtensionPreparedRenderer(canvas,image,signal);
  },
};
