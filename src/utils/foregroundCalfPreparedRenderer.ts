import type { PreparedMotionRenderer } from './exerciseMotionRenderer';
import { standingCalf } from '../data/standingCalfMotion';
import { kneeCalfMotion,kneeCalfPolygon } from './kneeCalfMotionGeometry';
import { foregroundCalfConfig,foregroundCalfRect,type ForegroundCalfId } from './foregroundCalfPixels';
type Patch={left:number;top:number;w:number;h:number;buffer:ArrayBuffer};
const yieldTask=()=>new Promise<void>(resolve=>setTimeout(resolve,0));

export async function createForegroundCalfPreparedRenderer(canvas:HTMLCanvasElement,image:HTMLImageElement,id:ForegroundCalfId,signal?:AbortSignal):Promise<PreparedMotionRenderer>{
  if(typeof Worker==='undefined'||signal?.aborted)throw new Error('Animation worker unavailable');
  const cfg=foregroundCalfConfig(id),[width,height]=cfg.sourceSize;
  if(image.naturalWidth!==width||image.naturalHeight!==height||canvas.width!==cfg.canvasSize[0]||canvas.height!==cfg.canvasSize[1])throw new Error('Unexpected calf source dimensions');
  const ctx=canvas.getContext('2d'),sourceCanvas=document.createElement('canvas'),maskCanvas=document.createElement('canvas');
  sourceCanvas.width=maskCanvas.width=width;sourceCanvas.height=maskCanvas.height=height;
  const sourceContext=sourceCanvas.getContext('2d',{willReadFrequently:true}),maskContext=maskCanvas.getContext('2d',{willReadFrequently:true});
  if(!ctx||!sourceContext||!maskContext)throw new Error('Canvas unavailable');
  sourceContext.drawImage(image,0,0);
  await yieldTask();
  if(signal?.aborted)throw new Error('Animation load cancelled');
  const raw=sourceContext.getImageData(0,0,width,height).data;
  // Each required native readback runs in a separate task during preparation.
  // This lets visibility and motion-preference cancellation interrupt setup.
  await yieldTask();
  if(signal?.aborted)throw new Error('Animation load cancelled');
  const polygon=id==='standing'?standingCalf.foreground!.polygon:kneeCalfPolygon;
  maskContext.beginPath();polygon.forEach(([x,y],i)=>i?maskContext.lineTo(x,y):maskContext.moveTo(x,y));maskContext.closePath();maskContext.fill();
  await yieldTask();
  if(signal?.aborted)throw new Error('Animation load cancelled');
  const mask=maskContext.getImageData(0,0,width,height).data;
  await yieldTask();
  if(signal?.aborted)throw new Error('Animation load cancelled');
  const worker=new Worker(new URL('./foregroundCalfMotion.worker.ts',import.meta.url),{type:'module'});
  const patches=new Map<number,ImageData>(),origins=new Map<number,readonly [number,number]>();
  const retainedPatchCap=12*1024*1024;let retainedPatchBytes=0;
  const pending=new Map<number,{promise:Promise<void>;resolve:()=>void;reject:(error:Error)=>void}>();
  let readyResolve!:()=>void,readyReject!:(error:Error)=>void;
  const ready=new Promise<void>((resolve,reject)=>{readyResolve=resolve;readyReject=reject;});
  let failed:Error|null=null,background:HTMLCanvasElement|null=null;
  const stop=(error:Error)=>{
    if(failed)return;failed=error;worker.terminate();readyReject(error);
    for(const item of pending.values())item.reject(error);
    pending.clear();
  };
  const abort=()=>{stop(new Error('Animation load cancelled'));patches.clear();origins.clear();retainedPatchBytes=0;background=null;};
  signal?.addEventListener('abort',abort,{once:true});
  worker.onerror=()=>stop(new Error('Animation worker failed'));
  worker.onmessageerror=()=>stop(new Error('Animation worker message failed'));
  const drawBase=(art:HTMLImageElement|HTMLCanvasElement)=>{
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.setTransform(cfg.scale,0,0,cfg.scale,-cfg.offset[0]*cfg.scale,-cfg.offset[1]*cfg.scale);ctx.drawImage(art,0,0);
  };
  worker.onmessage=async ({data})=>{
    if(failed||signal?.aborted)return;
    if(data.error){stop(new Error('Animation patch failed'));return;}
    if(data.background){
      try{
        if(data.background.byteLength!==width*height*4)throw new Error('Invalid background');
        sourceContext.putImageData(new ImageData(new Uint8ClampedArray(data.background),width,height),0,0);
        await yieldTask();
        if(failed||signal?.aborted)return;
        // Prior knee renderer performs a second exact Canvas copy. Retain it
        // before the browser's own scaling/readback; no OffscreenCanvas.
        if(id==='knee'){
          background=document.createElement('canvas');background.width=width;background.height=height;
          const bgContext=background.getContext('2d');if(!bgContext)throw new Error('Background canvas unavailable');
          bgContext.drawImage(sourceCanvas,0,0);
        }else background=sourceCanvas;
        await yieldTask();
        if(failed||signal?.aborted||!background)return;
        drawBase(background);
        await yieldTask();
        if(failed||signal?.aborted)return;
        const r=foregroundCalfRect(id),base=ctx.getImageData(r.left,r.top,r.width,r.height).data;
        worker.postMessage({type:'base',base:base.buffer},[base.buffer]);
      }catch{stop(new Error('Animation background failed'));}
      return;
    }
    if(data.ready){readyResolve();return;}
    const {phase,patch}=data as {phase:number;patch:Patch},item=pending.get(phase);
    if(!item)return;
    try{
      const {left,top,w,h,buffer}=patch,r=foregroundCalfRect(id);
      if(left!==r.left||top!==r.top||w!==r.width||h!==r.height||buffer.byteLength!==w*h*4)throw new Error('Invalid animation patch');
      if(retainedPatchBytes+buffer.byteLength>retainedPatchCap)throw new Error('Animation cache budget exceeded');
      retainedPatchBytes+=buffer.byteLength;patches.set(phase,new ImageData(new Uint8ClampedArray(buffer),w,h));origins.set(phase,[left,top]);
      pending.delete(phase);item.resolve();
      if(patches.size===(id==='standing'?17:16))worker.terminate();
    }catch{stop(new Error('Invalid animation patch'));}
  };
  const phaseOf=(frame:number)=>id==='standing'?Math.min(frame,34-frame):frame<=16?frame:frame<=22?16:frame<=38?38-frame:0;
  function has(frame:number){const phase=phaseOf(frame);return phase===0||patches.has(phase);}
  function prepare(frame:number):Promise<void>{
    if(failed)return Promise.reject(failed);
    const phase=phaseOf(frame);if(has(frame))return Promise.resolve();
    const known=pending.get(phase);if(known)return known.promise;
    let resolve!:()=>void,reject!:(error:Error)=>void;
    const promise=new Promise<void>((res,rej)=>{resolve=res;reject=rej;});
    pending.set(phase,{promise,resolve,reject});
    try{worker.postMessage({type:'frame',phase});}catch{stop(new Error('Animation worker send failed'));}
    return promise;
  }
  function draw(frame:number){
    if(!has(frame)||failed)throw new Error('Animation frame unavailable');
    const phase=phaseOf(frame);
    if(phase===0){drawBase(image);return;}
    if(!background)throw new Error('Background unavailable');
    drawBase(background);
    const patch=patches.get(phase)!,[left,top]=origins.get(phase)!;
    ctx!.putImageData(patch,left,top);
  }
  try{
    worker.postMessage({type:'init',id,raw:raw.buffer,mask:mask.buffer},[raw.buffer,mask.buffer]);
    await ready;
    if(signal?.aborted)throw new Error('Animation load cancelled');
    return {has,prepare,draw};
  }catch(error){stop(new Error('Animation preparation failed'));throw error;}
}
