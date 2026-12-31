import type {CustomMotion} from './exerciseMotion';
export const singleLegReachMotion:CustomMotion={
 source:'/exercise-visuals/detail/ankle-single-leg-reach/breathing-style-v2.webp',
 sourceSha256:'cdca96d0acf890e842829f5e8dfed2394c7a7699807c6bb7ffd21eb988b36d59',
 sourceSize:[1654,951],canvasSize:[414,475],frameCount:40,frameInterval:80,playback:'cycle',background:'#faf1e7',
 createRenderer:async(canvas,image,signal)=>{const module=await import('../utils/singleLegReachMotionRenderer');return module.createSingleLegReachMotionRenderer(canvas,image,signal)},
};
