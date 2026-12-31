import type { CustomMotion } from './exerciseMotion';
export const machineLegExtensionMotion: CustomMotion = {
  source: '/exercise-visuals/detail/catalog-leg-extension/breathing-style-v2.webp',
  sourceSha256: 'db004359ebad561ac1649a61dbd6b96c20b311a7f9ca09c4bec91c87926a1b74',
  sourceSize:[1774,887],canvasSize:[444,444],playback:'cycle',frameCount:40,frameInterval:70,background:'#faf1e7',
  createRenderer:async(canvas,image,signal)=>{const {createMachineLegExtensionRenderer}=await import('../utils/machineLegExtensionRenderer');return createMachineLegExtensionRenderer(canvas,image,signal)},
};
