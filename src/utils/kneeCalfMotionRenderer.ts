export { kneeCalfMotion, kneeCalfWarp, kneeCalfProgress } from './kneeCalfMotionGeometry';
export async function createKneeCalfMotionRenderer(canvas:HTMLCanvasElement,image:HTMLImageElement,signal?:AbortSignal) {
  const module=await import('./foregroundCalfPreparedRenderer');
  if(signal?.aborted)throw new Error('Animation load cancelled');
  return module.createForegroundCalfPreparedRenderer(canvas,image,'knee',signal);
}
