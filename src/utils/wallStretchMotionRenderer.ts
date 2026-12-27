// Lazy worker-backed wall-stretch preview. The exact original static image
// remains visible until frame zero is ready, including on worker failure.
import type { WallStretchId } from './wallStretchMotionPixels';
import type { PreparedMotionRenderer } from './exerciseMotionRenderer';
export const gastroWallMotion = { source: '/exercise-visuals/detail/ankle-gastrocnemius-stretch/breathing-style-v2.webp', sourceSha256: '916b35fefc2c99576f44c3ca53c9a5a44ea9865df4e1d20bf2d7963d8d235208', sourceSize: [1654, 951] as const, canvasSize: [480, 650] as const, frameCount: 28, frameInterval: 100, background: '#faf1e5', playback: 'once' as const, createRenderer: (canvas: HTMLCanvasElement, image: HTMLImageElement, signal?: AbortSignal) => createWallStretchRenderer(canvas, image, 'gastroWallMotion', signal) };
export const soleusWallMotion = { source: '/exercise-visuals/detail/ankle-soleus-stretch/breathing-style-v2.webp', sourceSha256: '89e986abcdc92750a6688bc50a2a9066e8d221d93ccb007d63377180b2a4a58f', sourceSize: [1654, 951] as const, canvasSize: [480, 650] as const, frameCount: 28, frameInterval: 100, background: '#faf1e5', playback: 'once' as const, createRenderer: (canvas: HTMLCanvasElement, image: HTMLImageElement, signal?: AbortSignal) => createWallStretchRenderer(canvas, image, 'soleusWallMotion', signal) };
type Patch = {left:number;top:number;w:number;h:number;buffer:ArrayBuffer};
async function createWallStretchRenderer(canvas:HTMLCanvasElement,image:HTMLImageElement,id:WallStretchId,signal?:AbortSignal):Promise<PreparedMotionRenderer> {
  if(typeof Worker==='undefined' || signal?.aborted)throw new Error('Motion worker unavailable');
  if(image.naturalWidth!==1654||image.naturalHeight!==951)throw new Error('Unexpected motion art dimensions');
  const ctx=canvas.getContext('2d'),sourceCanvas=document.createElement('canvas');
  sourceCanvas.width=1654;sourceCanvas.height=951;
  const sourceContext=sourceCanvas.getContext('2d',{willReadFrequently:true});
  if(!ctx||!sourceContext)throw new Error('Canvas not available');
  sourceContext.drawImage(image,0,0);
  const source=sourceContext.getImageData(0,0,1654,951).data;
  const worker=new Worker(new URL('./wallStretchMotion.worker.ts',import.meta.url),{type:'module'});
  const patches=new Map<number,ImageData & {}>(),origins=new Map<number,readonly [number,number]>();
  const pending=new Map<number,{promise:Promise<void>;resolve:()=>void;reject:(err:Error)=>void}>();
  let failed:Error|null=null;
  const stop=(error:Error)=>{
    if(failed)return;failed=error;
    worker.terminate();
    for(const item of pending.values())item.reject(error);
    pending.clear();
  };
  const abort=()=>{stop(new Error('Animation load cancelled'));patches.clear();origins.clear();};
  signal?.addEventListener('abort',abort,{once:true});
  worker.onerror=()=>stop(new Error('Animation worker failed'));
  worker.onmessageerror=()=>stop(new Error('Animation worker message failed'));
  worker.onmessage=({data})=>{
    if(failed||signal?.aborted)return;
    if(data.error){stop(new Error('Animation patch failed'));return;}
    const {frame,patch}=data as {frame:number;patch:Patch};
    const item=pending.get(frame);
    if(!item)return;
    try{
      const {left,top,w,h,buffer}=patch;
      if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||left<0||top<0||left+w>canvas.width||top+h>canvas.height||buffer.byteLength!==w*h*4)throw new Error('Invalid animation patch');
      patches.set(frame,new ImageData(new Uint8ClampedArray(buffer),w,h));
      origins.set(frame,[left,top]);
      pending.delete(frame);item.resolve();
      // A complete cache can replay without a live worker.
      if(patches.size===27)worker.terminate();
    }catch{stop(new Error('Invalid animation patch'));}
  };
  function has(frame:number){return !failed&&!signal?.aborted&&(frame===27||patches.has(frame));}
  function prepare(frame:number):Promise<void>{
    if(failed)return Promise.reject(failed);
    if(has(frame))return Promise.resolve();
    const known=pending.get(frame);if(known)return known.promise;
    let resolve!:()=>void,reject!:(err:Error)=>void;
    const promise=new Promise<void>((res,rej)=>{resolve=res;reject=rej;});
    pending.set(frame,{promise,resolve,reject});
    try{worker.postMessage({type:'frame',frame});}catch{stop(new Error('Animation worker send failed'));}
    return promise;
  }
  function draw(frame:number){
    if(!has(frame)||failed)throw new Error('Animation frame unavailable');
    ctx!.setTransform(1,0,0,1,0,0);ctx!.clearRect(0,0,canvas.width,canvas.height);
    ctx!.setTransform(.73,0,0,.73,-450*.73,0);ctx!.drawImage(image,0,0);
    if(frame===27)return;
    const patch=patches.get(frame)!,[left,top]=origins.get(frame)!;
    ctx!.putImageData(patch,left,top);
  }
  try {
    worker.postMessage({type:'init',id,source:source.buffer,width:canvas.width,height:canvas.height},[source.buffer]);
    await prepare(0);
    if(signal?.aborted)throw new Error('Animation load cancelled');
    return {has,prepare,draw};
  }catch(error){stop(new Error('Animation preparation failed'));throw error;}
}
