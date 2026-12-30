import type { CustomMotion } from './exerciseMotion';
export const doorwayPecMotion:CustomMotion={
 source:'/exercise-visuals/detail/pec-doorway-stretch/breathing-style-v2.webp',
 sourceSha256:'59a30eac0b1f93b7d3905f43e2100dcc22e515ce569f71ad5e7961acd04fec2b',
 sourceSize:[1774,887],canvasSize:[414,414],playback:'once',frameCount:28,frameInterval:100,background:'#fbefdf',
 createRenderer:async(canvas,image,signal)=>{const {createDoorwayPecMotionRenderer}=await import('../utils/doorwayPecMotionRenderer');return createDoorwayPecMotionRenderer(canvas,image,signal);},
};
