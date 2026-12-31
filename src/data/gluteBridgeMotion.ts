import type { CustomMotion } from './exerciseMotion';

export const gluteBridgeMotion: CustomMotion = {
 source:'/exercise-visuals/detail/glute-bridge/breathing-style-v2.webp',
 sourceSha256:'d4bfe7d761cb2f496121c621a1bcb6cc03b1b765caea3e8997f97a5bea5d90ca',
 sourceSize:[1774,887],canvasSize:[444,200],playback:'cycle',frameCount:40,frameInterval:70,
 background:'#faf3ed',
 createRenderer:async(canvas,image,signal)=>{
  const {createGluteBridgeRenderer}=await import('../utils/gluteBridgeRenderer');
  return createGluteBridgeRenderer(canvas,image,signal);
 }
};
