import type {CustomMotion} from './exerciseMotion';
export const seatedRowMotion:CustomMotion={
 source:'/exercise-visuals/detail/catalog-seated-row/breathing-style-v2.webp',
 sourceSha256:'e86a25d09ed5a4ffac4b15701b851a59cbd001149c8a656b3a191f5f2f22a73c',
 sourceSize:[1774,887],canvasSize:[444,443],frameCount:40,frameInterval:80,playback:'cycle',background:'#faf4ee',
 createRenderer:async(canvas,image,signal)=>{const module=await import('../utils/seatedRowMotionRenderer');return module.createSeatedRowMotionRenderer(canvas,image,signal)},
};
