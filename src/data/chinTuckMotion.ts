import type { CustomMotion } from './exerciseMotion';
export const chinTuckMotion:CustomMotion={
 source:'/exercise-visuals/detail/shoulder-neck-chin-tuck/chin-start.webp',
 sourceSha256:'b55cd389a66e4b7bc82eaa803a553da74bac8b33a75c4567c275c91973159f9e',
 sourceSize:[384,384],canvasSize:[384,384],playback:'cycle',frameCount:40,frameInterval:70,background:'#faf1e5',
 descriptionKey:'movementArt.chin.description.finish',
 createRenderer:async(canvas,image,signal)=>{const {createChinTuckMotionRenderer}=await import('../utils/chinTuckMotionRenderer');return createChinTuckMotionRenderer(canvas,image,signal);},
};
