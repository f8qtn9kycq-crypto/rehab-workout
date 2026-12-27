import type { PreparedMotionRenderer } from './exerciseMotionRenderer';

// Preparation starts only after an eligible figure enters view. Cache exact
// changed rectangles against frame zero; renderers must keep all required
// phases until the bounded automatic sequence completes. No full-frame
// sequence or synchronous mesh fallback is retained.
const cacheBudgetBytes = 12 * 1024 * 1024;
type FramePatch = {left:number;top:number;pixels:ImageData | null};
export async function createGymPreparedRenderer(canvas:HTMLCanvasElement,image:HTMLImageElement,variant:'row',signal?:AbortSignal):Promise<PreparedMotionRenderer>{
  const display=canvas.getContext('2d');
  const preparedCanvas=document.createElement('canvas');
  preparedCanvas.width=canvas.width;preparedCanvas.height=canvas.height;
  const ctx=preparedCanvas.getContext('2d',{willReadFrequently:true});
  const size=[1774,887];
  if(!display||!ctx||image.naturalWidth!==size[0]||image.naturalHeight!==size[1]||typeof Worker!=='function'||typeof createImageBitmap!=='function')throw Error('Animation unavailable');
  // Preserve the row's native pulley clipping edge and exact stationary
  // pixels. Chromium worker Canvas differs at the single antialiased clip
  // boundary; the expensive mesh/setup remains in the worker.
  let finishRow:(()=>void)|undefined;
  if(variant==='row'){
    const yieldTask=()=>new Promise<void>(resolve=>setTimeout(resolve,0));
    const check=()=>{if(signal?.aborted)throw Error('Animation cancelled');};
    const S=600/887,OY=100,right=document.createElement('canvas');right.width=right.height=887;
    const r=right.getContext('2d',{willReadFrequently:true});if(!r)throw Error('Canvas unavailable');
    r.drawImage(image,887,0,887,887,0,0,887,887);await yieldTask();check();
    ctx.setTransform(S,0,0,S,0,-OY*S);ctx.drawImage(right,0,0);await yieldTask();check();
    const baseline=ctx.getImageData(0,0,canvas.width,canvas.height).data;await yieldTask();check();
    const runs:[number,number][]=[];
    // Same inclusive source-coordinate intervals as the original per-pixel
    // stationary mask, converted once into contiguous native row spans.
    const arm=[Math.ceil(112*S-.5),Math.floor(663*S-.5)+1] as const;
    const stack=[Math.ceil(693*S-.5),Math.floor(761*S-.5)+1] as const;
    for(let y=0;y<canvas.height;y++){
      const Y=(y+.5)/S+OY,offset=y*canvas.width;
      let first=0;
      for(const [low,high] of [...(Y>=410&&Y<=532?[arm]:[]),...(Y>=319&&Y<=496?[stack]:[])]){
        if(low>first)runs.push([(offset+first)*4,(offset+low)*4]);first=high;
      }
      if(first<canvas.width)runs.push([(offset+first)*4,(offset+canvas.width)*4]);
    }
    finishRow=()=>{
      ctx.save();ctx.setTransform(S,0,0,S,0,-OY*S);ctx.beginPath();ctx.rect(647,476,32,39);ctx.clip();ctx.drawImage(right,0,0);ctx.restore();
      const pix=ctx.getImageData(0,0,canvas.width,canvas.height);
      for(const [a,b] of runs)pix.data.set(baseline.subarray(a,b),a);
      ctx.putImageData(pix,0,0);
    };
  }
  const bitmap=await createImageBitmap(image);
  if(signal?.aborted){bitmap.close();throw Error('Animation cancelled');}
  let worker:Worker;
  try{worker=new Worker(new URL('./gymMotion.worker.js',import.meta.url),{type:'module'});}
  catch(error){bitmap.close();throw error;}
  let closed=false,ready=false,first:ImageData|null=null,used=0;
  const cached=new Map<number,FramePatch>();
  let request:{frame:number,promise:Promise<void>,resolve:()=>void,reject:(error:Error)=>void}|null=null;
  let initResolve:()=>void,initReject:(error:Error)=>void;
  const initialized=new Promise<void>((resolve,reject)=>{initResolve=resolve;initReject=reject;});
  function dispose(){
    if(closed)return;closed=true;signal?.removeEventListener('abort',dispose);worker.terminate();first=null;cached.clear();used=0;preparedCanvas.width=0;preparedCanvas.height=0;
    const error=Error('Animation worker unavailable');initReject(error);request?.reject(error);request=null;
  }
  signal?.addEventListener('abort',dispose,{once:true});
  worker.onerror=dispose;
  worker.onmessage=({data:message})=>{
    if(closed)return;
    if(message.kind==='ready'&&!ready){ready=true;initResolve();return;}
    if(message.kind!=='frame'||!request||message.frame!==request.frame||message.bytes?.byteLength!==canvas.width*canvas.height*4){dispose();return;}
    try {
      const incoming=new ImageData(new Uint8ClampedArray(message.bytes),canvas.width,canvas.height);
      ctx.putImageData(incoming,0,0);
      if(message.frame!==17)finishRow?.();
      const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
      if(message.frame===0){first=pixels;used=pixels.data.byteLength;}
      else {
        if(!first)throw Error('Missing base frame');
        const w=canvas.width,h=canvas.height,a=new Uint32Array(first.data.buffer),b=new Uint32Array(pixels.data.buffer);
        let left=w,right=-1,top=h,bottom=-1;
        for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(a[y*w+x]!==b[y*w+x]){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
        const patch=right<left?null:ctx.getImageData(left,top,right-left+1,bottom-top+1);
        const bytes=patch?.data.byteLength??0;
        if(used+bytes>cacheBudgetBytes)throw Error('Animation cache budget exceeded');
        cached.set(message.frame,{left,top,pixels:patch});used+=bytes;
      }
      const pending=request;request=null;pending.resolve();
      if(cached.size===34)worker.terminate();
    }catch{dispose();}
  };
  const has=(frame:number)=>!closed&&(frame===0?first!==null:cached.has(frame));
  function prepare(frame:number){
    if(closed||!Number.isInteger(frame)||frame<0||frame>34)return Promise.reject(Error('Invalid frame'));
    if(has(frame))return Promise.resolve();
    if(request)return request.frame===frame?request.promise:Promise.reject(Error('Worker busy'));
    let resolve!:()=>void,reject!:(error:Error)=>void;
    const promise=new Promise<void>((yes,no)=>{resolve=yes;reject=no;});request={frame,promise,resolve,reject};
    try{worker.postMessage({kind:'frame',frame});}catch{dispose();}
    return promise;
  }
  function draw(frame:number){
    if(closed||!first||!has(frame))throw Error('Frame unavailable');
    display!.putImageData(first,0,0);
    const patch=cached.get(frame);
    if(patch?.pixels)display!.putImageData(patch.pixels,patch.left,patch.top);
  }
  try{
    worker.postMessage({kind:'init',variant,bitmap},[bitmap]);
    await initialized;
    if(signal?.aborted)throw Error('Animation cancelled');
    await prepare(0);
    if(signal?.aborted)throw Error('Animation cancelled');
    return {has,prepare,draw};
  }catch(error){bitmap.close();dispose();throw error;}
}
