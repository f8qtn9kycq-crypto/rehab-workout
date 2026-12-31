import type { ExerciseMotion } from './exerciseMotion';
export const standaloneAnkleStanceWebp='/assessment-visuals/ankle-mobility-standalone-stance.webp';
export const ankleAssessmentMotion: ExerciseMotion={
  source: standaloneAnkleStanceWebp,
  sourceSha256:'21dfcd74ed25b0f090e0b4df9704b80c076008ceb812d468ea666ebbf2057c2c',
  sourceSize:[1774,887],
  canvasSize:[510,610],
  frameCount:33,
  frameInterval:100,
  playback:'once',
  background:'#fff',
  createRenderer:async(canvas,image,signal)=>{
    const module=await import('../utils/ankleAssessmentMotionRenderer');
    if(signal?.aborted)throw new DOMException('Animation load cancelled','AbortError');
    return module.createAnkleAssessmentMotionRenderer(canvas,image,signal);
  },
};
