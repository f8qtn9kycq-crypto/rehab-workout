import type {CustomMotion} from './exerciseMotion';
export const straightLegRaiseMotion:CustomMotion={
 source:'/exercise-visuals/detail/knee-straight-leg-raise/breathing-style-v2.webp',
 sourceSha256:'a1e29727ff9877903de26eaac30c51ffaa6cadc4a3e1c0a34ba7432be15cb1a9',
 sourceSize:[1774,887],canvasSize:[444,444],frameCount:40,frameInterval:80,playback:'cycle',background:'#faf1e7',
 createRenderer:async(c,i,s)=>{const m=await import('../utils/straightLegRaiseMotionRenderer');return m.createStraightLegRaiseMotionRenderer(c,i,s)},
};
