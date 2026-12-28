// Exact approved left-panel source; prepared frames use the same worker
// contract as the shared calf controller. Capture the browser-native original
// raster before creating the worker, so immediate cancellation cannot leave
// an unawaited ready rejection or a needless worker.
import { AnkleAssessmentDeltaCache } from './ankleAssessmentDeltaCache';
const W=1774,H=887,S=.72,patchWidth=474,patchHeight=558;
const yieldTask=()=>new Promise(resolve=>setTimeout(resolve,0));
export async function createAnkleAssessmentMotionRenderer(canvas,image,signal){
 if(typeof Worker==='undefined'||signal?.aborted)throw new Error('Animation worker unavailable');
 if(image.naturalWidth!==W||image.naturalHeight!==H||canvas.width!==510||canvas.height!==610)throw new Error('Unexpected ankle assessment art dimensions');
 const ctx=canvas.getContext('2d');
 if(!ctx)throw new Error('Canvas unavailable');
 const checkpoint=async()=>{await yieldTask();if(signal?.aborted)throw new Error('Animation load cancelled');};
 function drawBase(art){
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.setTransform(S,0,0,S,0,0);ctx.drawImage(art,0,0);
 }
 drawBase(image);await checkpoint();
 const base=ctx.getImageData(0,0,510,610).data;await checkpoint();
 const cache=new AnkleAssessmentDeltaCache(patchWidth,patchHeight),basePatch=new Uint8ClampedArray(patchWidth*patchHeight*4);
 for(let y=0;y<patchHeight;y++)basePatch.set(base.subarray(y*510*4,(y*510+patchWidth)*4),y*patchWidth*4);
 cache.append(0,basePatch);const scratch=cache.frame(0);let frameImage=new ImageData(scratch,patchWidth,patchHeight);
 if(frameImage.data.buffer!==scratch.buffer){cache.clear();throw Error('Ankle frame buffer was copied');}
 const worker=new Worker(new URL('./ankleAssessmentMotion.worker.js',import.meta.url),{type:'module'});
 const pending=new Map();
 let readyResolve,readyReject,failed=null;
 const ready=new Promise((resolve,reject)=>{readyResolve=resolve;readyReject=reject;});
 function stop(error){
  if(failed)return;failed=error;worker.terminate();cache.clear();frameImage=null;readyReject(error);
  for(const item of pending.values())item.reject(error);pending.clear();
 }
 const abort=()=>{stop(new Error('Animation load cancelled'));};
 signal?.addEventListener('abort',abort,{once:true});
 worker.onerror=()=>stop(new Error('Animation worker failed'));
 worker.onmessageerror=()=>stop(new Error('Animation worker message failed'));
 worker.onmessage=({data})=>{
  if(failed||signal?.aborted)return;
  if(data.error){stop(new Error('Animation patch failed'));return;}
  if(data.ready){readyResolve();return;}
  const {phase,patch}=data,item=pending.get(phase);if(!item)return;
  try{
   if(patch.left!==0||patch.top!==0||patch.w!==patchWidth||patch.h!==patchHeight||patch.buffer.byteLength!==patchWidth*patchHeight*4)throw new Error('Invalid patch');
   cache.append(phase,new Uint8ClampedArray(patch.buffer));
   pending.delete(phase);item.resolve();if(cache.count===33)worker.terminate();
  }catch{stop(new Error('Invalid animation patch'));}
 };
 function has(frame){return !failed&&!signal?.aborted&&cache.has(frame);}
 function prepare(frame){
  if(failed)return Promise.reject(failed);
  if(!Number.isInteger(frame)||frame<0||frame>32)return Promise.reject(new Error('Invalid frame'));
  if(has(frame))return Promise.resolve();
  if(frame!==cache.count)return Promise.reject(new Error('Ankle frames must prepare sequentially'));
  const known=pending.get(frame);if(known)return known.promise;
  let resolve,reject;const promise=new Promise((res,rej)=>{resolve=res;reject=rej;});
  pending.set(frame,{promise,resolve,reject});
  try{worker.postMessage({type:'frame',phase:frame});}catch{stop(new Error('Animation worker send failed'));}
  return promise;
 }
 function draw(frame){
  if(failed||!has(frame))throw new Error('Animation frame unavailable');
  if(frame===0){drawBase(image);return;}
  if(!frameImage)throw Error('Ankle frame cache unavailable');drawBase(image);cache.frame(frame);ctx.putImageData(frameImage,0,0);
 }
 try{
  worker.postMessage({type:'base',base:base.buffer},[base.buffer]);
  await ready;if(signal?.aborted)throw new Error('Animation cancelled');
  return {has,prepare,draw};
 }catch(error){stop(new Error('Animation preparation failed'));throw error;}
}
