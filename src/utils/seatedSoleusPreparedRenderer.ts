import type { PreparedMotionRenderer } from './exerciseMotionRenderer';
import { seatedSoleus } from '../data/seatedSoleusMotion';
type Patch={left:number;top:number;w:number;h:number;buffer:ArrayBuffer};

export async function createSeatedSoleusPreparedRenderer(canvas:HTMLCanvasElement,image:HTMLImageElement,signal?:AbortSignal):Promise<PreparedMotionRenderer>{
  if(typeof Worker==='undefined'||signal?.aborted)throw new Error('Animation worker unavailable');
  const [width,height]=seatedSoleus.sourceSize;
  if(image.naturalWidth!==width||image.naturalHeight!==height)throw new Error('Unexpected seated motion source');
  const ctx=canvas.getContext('2d'),sourceCanvas=document.createElement('canvas');
  sourceCanvas.width=width;sourceCanvas.height=height;
  const sourceContext=sourceCanvas.getContext('2d',{willReadFrequently:true});
  if(!ctx||!sourceContext)throw new Error('Canvas not available');
  sourceContext.drawImage(image,0,0);
  const source=sourceContext.getImageData(0,0,width,height).data;
  const worker=new Worker(new URL('./seatedSoleusMotion.worker.ts',import.meta.url),{type:'module'});
  const patches=new Map<number,ImageData>(),origins=new Map<number,readonly [number,number]>();
  const retainedPatchCap=12*1024*1024;let retainedPatchBytes=0;
  const pending=new Map<number,{promise:Promise<void>;resolve:()=>void;reject:(error:Error)=>void}>();
  let readyResolve!:()=>void,readyReject!:(error:Error)=>void;
  const ready=new Promise<void>((resolve,reject)=>{readyResolve=resolve;readyReject=reject;});
  let failed:Error|null=null;
  const stop=(error:Error)=>{
    if(failed)return;failed=error;worker.terminate();readyReject(error);
    for(const item of pending.values())item.reject(error);
    pending.clear();
  };
  const abort=()=>{stop(new Error('Animation load cancelled'));patches.clear();origins.clear();retainedPatchBytes=0;};
  signal?.addEventListener('abort',abort,{once:true});
  worker.onerror=()=>stop(new Error('Animation worker failed'));
  worker.onmessageerror=()=>stop(new Error('Animation worker message failed'));
  worker.onmessage=({data})=>{
    if(failed||signal?.aborted)return;
    if(data.error){stop(new Error('Animation patch failed'));return;}
    if(data.ready){readyResolve();return;}
    const {phase,patch}=data as {phase:number;patch:Patch},item=pending.get(phase);
    if(!item)return;
    try{
      const {left,top,w,h,buffer}=patch;
      if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||left<0||top<0||left+w>canvas.width||top+h>canvas.height||buffer.byteLength!==w*h*4)throw new Error('Invalid animation patch');
      if(retainedPatchBytes+buffer.byteLength>retainedPatchCap)throw new Error('Animation cache budget exceeded');
      retainedPatchBytes+=buffer.byteLength;patches.set(phase,new ImageData(new Uint8ClampedArray(buffer),w,h));origins.set(phase,[left,top]);
      pending.delete(phase);item.resolve();
      if(patches.size===17)worker.terminate(); // Reverse and later cycles reuse exact cached patches.
    }catch{stop(new Error('Invalid animation patch'));}
  };
  const phaseOf=(frame:number)=>Math.min(frame,34-frame);
  function has(frame:number){const phase=phaseOf(frame);return phase===0||patches.has(phase);}
  function prepare(frame:number):Promise<void>{
    if(failed)return Promise.reject(failed);
    const phase=phaseOf(frame);
    if(has(frame))return Promise.resolve();
    const known=pending.get(phase);if(known)return known.promise;
    let resolve!:()=>void,reject!:(error:Error)=>void;
    const promise=new Promise<void>((res,rej)=>{resolve=res;reject=rej;});
    pending.set(phase,{promise,resolve,reject});
    try{worker.postMessage({type:'frame',phase});}catch{stop(new Error('Animation worker send failed'));}
    return promise;
  }
  function draw(frame:number){
    if(!has(frame)||failed)throw new Error('Animation frame unavailable');
    ctx!.setTransform(1,0,0,1,0,0);ctx!.clearRect(0,0,canvas.width,canvas.height);
    ctx!.setTransform(.69,0,0,.69,-40*.69,-28*.69);ctx!.drawImage(image,0,0);
    const phase=phaseOf(frame);if(phase===0)return;
    const patch=patches.get(phase)!,[left,top]=origins.get(phase)!;
    ctx!.putImageData(patch,left,top);
  }
  try{
    worker.postMessage({type:'init',source:source.buffer,width:canvas.width,height:canvas.height},[source.buffer]);
    await ready;
    if(signal?.aborted)throw new Error('Animation load cancelled');
    return {has,prepare,draw};
  }catch(error){stop(new Error('Animation preparation failed'));throw error;}
}
