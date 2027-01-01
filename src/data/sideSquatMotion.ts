import type { CustomMotion } from './exerciseMotion';

export const sideSquatMotion: CustomMotion = {
  source:'/exercise-visuals/detail/catalog-side-squat/breathing-style-v2.webp',
  sourceSha256:'a89e89204be881645aa21aae38db2d7d513fc58707ded54033aa5c13029051fc',
  sourceSize:[1655,950],canvasSize:[414,475],playback:'cycle',frameCount:80,frameInterval:60,background:'#fcf4ec',
  createRenderer:async(canvas,image,signal)=>{const {createSideSquatMotionRenderer}=await import('../utils/sideSquatMotionRenderer');return createSideSquatMotionRenderer(canvas,image,signal);},
};
