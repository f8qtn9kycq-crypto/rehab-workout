// Exact approved left-panel source; prepared frames use the same worker
// contract as the shared calf controller. Browser-native source/mask scaling
// remains on the main thread in separate tasks to preserve original pixels.
import {ankleAssessmentPolygon} from './ankleAssessmentMotionMask';
const W=1774,H=887,S=.72,patchWidth=474,patchHeight=558;
const yieldTask=()=>new Promise(resolve=>setTimeout(resolve,0));
export async function createAnkleAssessmentMotionRenderer(canvas,image,signal){
 if(typeof Worker==='undefined'||signal?.aborted)throw new Error('Animation worker unavailable');
 if(image.naturalWidth!==W||image.naturalHeight!==H||canvas.width!==510||canvas.height!==610)throw new Error('Unexpected ankle assessment art dimensions');
 const ctx=canvas.getContext('2d'),sourceCanvas=document.createElement('canvas'),maskCanvas=document.createElement('canvas');
 sourceCanvas.width=maskCanvas.width=W;sourceCanvas.height=maskCanvas.height=H;
 const g=sourceCanvas.getContext('2d',{willReadFrequently:true}),m=maskCanvas.getContext('2d',{willReadFrequently:true});
 if(!ctx||!g||!m)throw new Error('Canvas unavailable');
 const checkpoint=async()=>{await yieldTask();if(signal?.aborted)throw new Error('Animation load cancelled');};
 g.drawImage(image,0,0);await checkpoint();const raw=g.getImageData(0,0,W,H).data;await checkpoint();
 m.beginPath();ankleAssessmentPolygon.forEach(([x,y],i)=>i?m.lineTo(x,y):m.moveTo(x,y));m.closePath();m.fill();m.lineWidth=52;m.lineJoin='round';m.stroke();
 await checkpoint();const mask=m.getImageData(0,0,W,H).data;await checkpoint();
 const worker=new Worker(new URL('./ankleAssessmentMotion.worker.js',import.meta.url),{type:'module'});
 const patches=new Map(),pending=new Map();
 let readyResolve,readyReject,failed=null,background=false;
 const ready=new Promise((resolve,reject)=>{readyResolve=resolve;readyReject=reject;});
 function stop(error){
  if(failed)return;failed=error;worker.terminate();readyReject(error);
  for(const item of pending.values())item.reject(error);pending.clear();
 }
 const abort=()=>{stop(new Error('Animation load cancelled'));patches.clear();background=false;};
 signal?.addEventListener('abort',abort,{once:true});
 worker.onerror=()=>stop(new Error('Animation worker failed'));
 worker.onmessageerror=()=>stop(new Error('Animation worker message failed'));
 function drawBase(art){
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.setTransform(S,0,0,S,0,0);ctx.drawImage(art,0,0);
 }
 worker.onmessage=async({data})=>{
  if(failed||signal?.aborted)return;
  if(data.error){stop(new Error('Animation patch failed'));return;}
  if(data.background){
   try{
    if(data.background.byteLength!==W*H*4)throw new Error('Invalid background');
    g.putImageData(new ImageData(new Uint8ClampedArray(data.background),W,H),0,0);await checkpoint();
    if(failed)return;drawBase(sourceCanvas);await checkpoint();if(failed)return;
    const base=ctx.getImageData(0,0,510,610).data;background=true;
    worker.postMessage({type:'base',base:base.buffer},[base.buffer]);
   }catch{stop(new Error('Animation background failed'));}
   return;
  }
  if(data.ready){readyResolve();return;}
  const {phase,patch}=data,item=pending.get(phase);if(!item)return;
  try{
   if(patch.left!==0||patch.top!==0||patch.w!==patchWidth||patch.h!==patchHeight||patch.buffer.byteLength!==patchWidth*patchHeight*4)throw new Error('Invalid patch');
   patches.set(phase,new ImageData(new Uint8ClampedArray(patch.buffer),patchWidth,patchHeight));
   pending.delete(phase);item.resolve();if(patches.size===32)worker.terminate();
  }catch{stop(new Error('Invalid animation patch'));}
 };
 function has(frame){return frame===0||patches.has(frame);}
 function prepare(frame){
  if(failed)return Promise.reject(failed);
  if(!Number.isInteger(frame)||frame<0||frame>32)return Promise.reject(new Error('Invalid frame'));
  if(has(frame))return Promise.resolve();
  const known=pending.get(frame);if(known)return known.promise;
  let resolve,reject;const promise=new Promise((res,rej)=>{resolve=res;reject=rej;});
  pending.set(frame,{promise,resolve,reject});
  try{worker.postMessage({type:'frame',phase:frame});}catch{stop(new Error('Animation worker send failed'));}
  return promise;
 }
 function draw(frame){
  if(failed||!has(frame))throw new Error('Animation frame unavailable');
  if(frame===0){drawBase(image);return;}
  if(!background)throw new Error('Background unavailable');
  drawBase(sourceCanvas);ctx.putImageData(patches.get(frame),0,0);
 }
 try{
  worker.postMessage({type:'init',raw:raw.buffer,mask:mask.buffer},[raw.buffer,mask.buffer]);
  await ready;if(signal?.aborted)throw new Error('Animation cancelled');
  return {has,prepare,draw};
 }catch(error){stop(new Error('Animation preparation failed'));throw error;}
}
