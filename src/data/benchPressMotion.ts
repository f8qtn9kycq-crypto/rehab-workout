import type {CustomMotion} from './exerciseMotion';
export const benchPressMotion:CustomMotion={
 source:'/exercise-visuals/detail/catalog-bench-press/breathing-style-v2.webp',
 sourceSha256:'5cfda948cca3432e3ebc3e507a51a172abd55e6729ef20cafd127fc130561c3d',
 sourceSize:[1654,951],canvasSize:[414,475],frameCount:40,frameInterval:80,playback:'cycle',background:'#fff',
 createRenderer:async(canvas,image,signal)=>{const module=await import('../utils/benchPressMotionRenderer');return module.createBenchPressMotionRenderer(canvas,image,signal)},
};
