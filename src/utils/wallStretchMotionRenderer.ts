// Lazy worker-backed wall-stretch preview. The exact original static image
// remains visible until frame zero is ready, including on worker failure.
import { WallStretchDeltaCache } from './wallStretchDeltaCache';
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
  sourceCanvas.width=0;sourceCanvas.height=0;
  const worker=new Worker(new URL('./wallStretchMotion.worker.ts',import.meta.url),{type:'module'});
  let cache:WallStretchDeltaCache|null=null,origin:readonly [number,number]|null=null,frameImage:ImageData|null=null;
  const pending=new Map<number,{promise:Promise<void>;resolve:()=>void;reject:(err:Error)=>void}>();
  let failed:Error|null=null;
  const stop=(error:Error)=>{
    if(failed)return;failed=error;
    worker.terminate();cache?.clear();cache=null;origin=null;frameImage=null;
    for(const item of pending.values())item.reject(error);
    pending.clear();
  };
  const abort=()=>{stop(new Error('Animation load cancelled'));};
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
      if(!Number.isInteger(left)||!Number.isInteger(top)||!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||left<0||top<0||left+w>canvas.width||top+h>canvas.height||buffer.byteLength!==w*h*4)throw new Error('Invalid animation patch');
      if(!cache){if(frame!==0)throw Error('Missing stretch base');cache=new WallStretchDeltaCache(w,h);origin=[left,top];}
      if(origin?.[0]!==left||origin?.[1]!==top||(frameImage&&(frameImage.width!==w||frameImage.height!==h)))throw Error('Stretch patch origin changed');
      cache.append(frame,new Uint8ClampedArray(buffer));
      // The ImageData aliases the single reusable RGBA scratch, not another buffer.
      if(!frameImage){const scratch=cache.frame(0) as Uint8ClampedArray<ArrayBuffer>;frameImage=new ImageData(scratch,w,h);if(frameImage.data.buffer!==scratch.buffer)throw Error('Stretch frame buffer was copied');}

      pending.delete(frame);item.resolve();
      // A complete cache can replay without a live worker.
      if(cache.count===27)worker.terminate();
    }catch{stop(new Error('Invalid animation patch'));}
  };
  function has(frame:number){return !failed&&!signal?.aborted&&(frame===27||Boolean(cache?.has(frame)));}
  function prepare(frame:number):Promise<void>{
    if(failed)return Promise.reject(failed);
    if(has(frame))return Promise.resolve();
    if(!Number.isInteger(frame)||frame<0||frame>=27||frame!==(cache?.count??0))return Promise.reject(new Error('Stretch frames must prepare sequentially'));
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
    if(!cache||!frameImage||!origin)throw Error('Stretch cache unavailable');
    cache.frame(frame);ctx!.putImageData(frameImage,origin[0],origin[1]);
  }
  try {
    worker.postMessage({type:'init',id,source:source.buffer,width:canvas.width,height:canvas.height},[source.buffer]);
    await prepare(0);
    if(signal?.aborted)throw new Error('Animation load cancelled');
    return {has,prepare,draw};
  }catch(error){stop(new Error('Animation preparation failed'));throw error;}
}
