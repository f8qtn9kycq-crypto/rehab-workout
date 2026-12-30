import type { CustomMotion } from './exerciseMotion';
export const singleLegStandMotion: CustomMotion = {
 source:'/exercise-visuals/detail/ankle-single-leg-stand/breathing-style-v2.webp',
 sourceSha256:'8c1aff58c0abd688099ce89f41a23516f838d98b51bd4094f23548121b96d5b6',
 sourceSize:[1654,951],canvasSize:[530,610],frameCount:29,frameInterval:100,playback:'once',background:'#fff',
 descriptionKey:'movementArt.motion.singleLegStandNote',
 createRenderer:async (canvas,image,signal)=>{
 const module=await import('../utils/singleLegStandMotionRenderer');
 if(signal?.aborted)throw new DOMException('Animation load cancelled','AbortError');
 return module.createSingleLegStandMotionRenderer(canvas,image,signal);
 },
};
