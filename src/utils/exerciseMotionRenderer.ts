import type { ExerciseMotion } from '../data/exerciseMotion';
import { createSeatedSoleusPreparedRenderer } from './seatedSoleusPreparedRenderer';

// A symmetric 34-frame visual loop, as in the approved GIF. This is not a timer,
// prescribed exercise cadence, dose, progress counter, or training state.
const halfCycleFrames = 17;
export const motionFrameCount = halfCycleFrames * 2;
export const motionFrameInterval = 100;

export type PreparedMotionRenderer = { has: (frame:number)=>boolean; prepare: (frame:number)=>Promise<void>; draw: (frame:number)=>void };

export function createExerciseMotionRenderer(canvas: HTMLCanvasElement, image: HTMLImageElement, config: ExerciseMotion, signal?: AbortSignal, firstPatch?: Promise<Uint8ClampedArray|undefined>): Promise<PreparedMotionRenderer> {
  // All three approved sources use lazy worker patch preparation. No synchronous
  // expensive fallback is enabled if a worker is unavailable.
  if (config.sourceSha256==='9b3d7811c6002157ebd0cdcc7c460c6c0baacd1643bed5d3c2196483835da7f2') {
    if(signal?.aborted)return Promise.reject(new Error('Animation load cancelled'));
    return createSeatedSoleusPreparedRenderer(canvas,image,signal,firstPatch);
  }
  if ('createRenderer' in config) return config.createRenderer(canvas,image,signal);
  if(config.sourceSha256==='69d61dc68e43d315e5828a9714b383256ae64698fde7185890dee4d54ec43bf9'){
    return import('./foregroundCalfPreparedRenderer').then(module=>{
      if(signal?.aborted)throw new Error('Animation load cancelled');
      return module.createForegroundCalfPreparedRenderer(canvas,image,'standing',signal);
    });
  }
  throw new Error('Unsupported motion source');
}
