import type { PreparedMotionRenderer } from './exerciseMotionRenderer';

// Pre-cache the exact finite 21-phase entry into the approved elevated pose while the original art remains visible.
// No return or replay. Frame 20 is the exact original elevated posture.
// Store only exact changed rectangles against raw frame 0; one reusable full-frame
// scratch rebuilds the bytes before the original single putImageData+clip path.
// An unexpectedly large cache fails closed to full original artwork.
export async function createLegExtensionPreparedRenderer(canvas:HTMLCanvasElement,image:HTMLImageElement,signal?:AbortSignal):Promise<PreparedMotionRenderer>{
  const ctx=canvas.getContext('2d');
  const width=510,height=510,offset=width;
  if(canvas.width!==width*2||canvas.height!==height)throw Error('Unexpected paired canvas size');
  const size=[1774,887];
  if(!ctx||image.naturalWidth!==size[0]||image.naturalHeight!==size[1]||typeof Worker!=='function')throw Error('Animation unavailable');
  // Preserve the exact native fixed pivot clip edge. Chromium worker Canvas
  // differs at its antialiased boundary; all expensive mesh work stays off-main.
  const right=document.createElement('canvas');right.width=right.height=887;
  const r=right.getContext('2d',{willReadFrequently:true});if(!r)throw Error('Canvas unavailable');
  r.drawImage(image,887,0,887,887,0,0,887,887);
  await new Promise<void>(resolve=>setTimeout(resolve,0));
  if(signal?.aborted)throw Error('Animation cancelled');
  function finishPivotClip(){
    ctx!.save();ctx!.setTransform(510/887,0,0,510/887,offset,0);ctx!.beginPath();ctx!.arc(474,528,22,0,Math.PI*2);ctx!.clip();ctx!.drawImage(right,0,0);ctx!.restore();
  }
  // createImageBitmap was a measured 52 ms synchronous decode at 4×.
  // Transfer native decoded panels separately, yielding between draw/readback.
  const yieldTask=()=>new Promise<void>(resolve=>setTimeout(resolve,0));
  const check=()=>{if(signal?.aborted)throw Error('Animation cancelled');};
  const rightBytes=r.getImageData(0,0,887,887).data;await yieldTask();check();
  const left=document.createElement('canvas');left.width=left.height=887;
  const l=left.getContext('2d',{willReadFrequently:true});if(!l)throw Error('Canvas unavailable');
  l.drawImage(image,0,0,887,887,0,0,887,887);await yieldTask();check();
  const leftBytes=l.getImageData(0,0,887,887).data;await yieldTask();check();
  // The worker and cache retain only the calibrated 510-square moving panel.
  // Preserve the native original pair as the fixed reference. The worker's
  // own terminal frame identifies only actual same-mode changed pixels.
  ctx!.setTransform(1,0,0,1,0,0);ctx!.drawImage(image,0,0,1774,887,0,0,width*2,height);
  let nativeRight:ImageData|null=ctx!.getImageData(offset,0,width,height);
  let output:ImageData|null=new ImageData(width,height);
  let base:Uint32Array|null=null,scratch:ImageData|null=null,workerPeak:Uint32Array|null=null;
  check();
  let worker:Worker;
  try{worker=new Worker(new URL('./legExtensionMotion.worker.js',import.meta.url),{type:'module'});}
  catch(error){right.width=right.height=0;left.width=left.height=0;throw error;}
  let closed=false,ready=false,workerStopped=false;
  function stopWorker(){if(workerStopped)return;workerStopped=true;worker.terminate();}
  const cache=new Map<number,{left:number;top:number;width:number;height:number;data:Uint32Array}>();
  let residentBytes=nativeRight.data.byteLength+output.data.byteLength;
  const maxResidentBytes=12*1024*1024;
  let request:{frame:number,promise:Promise<void>,resolve:()=>void,reject:(error:Error)=>void}|null=null;
  let initResolve:()=>void,initReject:(error:Error)=>void;
  const initialized=new Promise<void>((resolve,reject)=>{initResolve=resolve;initReject=reject;});
  function dispose(){
    if(closed)return;closed=true;signal?.removeEventListener('abort',dispose);stopWorker();cache.clear();base=null;scratch=null;workerPeak=null;nativeRight=null;output=null;residentBytes=0;right.width=right.height=0;left.width=left.height=0;
    const error=Error('Animation worker unavailable');initReject(error);request?.reject(error);request=null;
  }
  signal?.addEventListener('abort',dispose,{once:true});
  worker.onerror=dispose;
  worker.onmessageerror=dispose;
  worker.onmessage=({data:message})=>{
    if(closed)return;
    if(message.kind==='ready'&&!ready){ready=true;initResolve();return;}
    if(message.kind!=='frame'||!request||message.frame!==request.frame||message.bytes?.byteLength!==width*height*4){dispose();return;}
    try{
      // Uint32 comparison preserves every channel byte, including alpha.
      const raw=new Uint32Array(message.bytes);
      if(message.frame===0){
        if(base)throw Error('Unexpected duplicate animation base');
        base=raw;scratch=new ImageData(width,height);
        residentBytes+=base.byteLength+scratch.data.byteLength;
        if(residentBytes>maxResidentBytes)throw Error('Animation cache limit exceeded');
      }else{
        if(!base)throw Error('Missing animation base');
        let left=width,top=height,right=-1,bottom=-1;
        for(let y=0;y<height;y++)for(let x=0;x<width;x++){
          const i=y*width+x;if(raw[i]===base[i])continue;
          left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
        }
        const w=right<0?0:right-left+1,h=bottom<0?0:bottom-top+1;
        const bytes=w*h*4;
        if(residentBytes+bytes>maxResidentBytes)throw Error('Animation cache limit exceeded');
        const data=new Uint32Array(w*h);
        for(let y=0;y<h;y++)data.set(raw.subarray((top+y)*width+left,(top+y)*width+left+w),y*w);
        cache.set(message.frame,{left,top,width:w,height:h,data});residentBytes+=bytes;
        if(message.frame===20){
          if(residentBytes+raw.byteLength>maxResidentBytes)throw Error('Animation cache limit exceeded');
          workerPeak=raw;residentBytes+=raw.byteLength;
        }
      }
    }catch{dispose();return;}
    const pending=request;request=null;pending.resolve();
    // No work remains once every exact phase has been retained.
    if(base&&cache.size===20)stopWorker();
  };
  const has=(frame:number)=>!closed&&(frame===0?base!==null:cache.has(frame));
  function prepare(frame:number){
    if(closed||!Number.isInteger(frame)||frame<0||frame>20)return Promise.reject(Error('Invalid frame'));
    if(has(frame))return Promise.resolve();
    if(request)return request.frame===frame?request.promise:Promise.reject(Error('Worker busy'));
    let resolve!:()=>void,reject!:(error:Error)=>void;
    const promise=new Promise<void>((yes,no)=>{resolve=yes;reject=no;});request={frame,promise,resolve,reject};
    try{worker.postMessage({kind:'frame',frame});}catch{dispose();}
    return promise;
  }
  function draw(frame:number){
    if(closed||!base||!scratch||!nativeRight||!output||!workerPeak||!has(frame))throw Error('Frame unavailable');
    const dst=new Uint32Array(scratch.data.buffer);
    dst.set(base);
    if(frame!==0){
      const patch=cache.get(frame)!;
      for(let y=0;y<patch.height;y++)dst.set(patch.data.subarray(y*patch.width,(y+1)*patch.width),(patch.top+y)*width+patch.left);
    }
    ctx!.setTransform(1,0,0,1,0,0);
    // The left start panel is never changed after the initial direct source
    // render. Restore the exact same-canvas original right panel at terminal.
    if(frame===20){ctx!.putImageData(nativeRight,offset,0);return;}
    const visible=new Uint32Array(output.data.buffer),original=new Uint32Array(nativeRight.data.buffer);
    visible.set(original);
    // Exact raw comparison in the worker's own raster mode avoids
    // replacing fixed support pixels with a different canvas backend.
    for(let i=0;i<dst.length;i++)if(dst[i]!==workerPeak[i])visible[i]=dst[i];
    ctx!.putImageData(output,offset,0);finishPivotClip();
    const scale=510/887,cx=474*scale,cy=528*scale,radius=18*scale;
    const l=Math.floor(cx-radius),t=Math.floor(cy-radius),w=Math.ceil(cx+radius)-l,h=Math.ceil(cy+radius)-t;
    const patch=ctx!.getImageData(offset+l,t,w,h),pixels=new Uint32Array(patch.data.buffer);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(Math.hypot(l+x+.5-cx,t+y+.5-cy)<=radius)
      pixels[y*w+x]=original[(t+y)*width+l+x];
    ctx!.putImageData(patch,offset+l,t);
  }
  try{
    worker.postMessage({kind:'init',left:leftBytes.buffer,right:rightBytes.buffer},[leftBytes.buffer,rightBytes.buffer]);
    left.width=left.height=0;
    await initialized;
    if(signal?.aborted)throw Error('Animation cancelled');
    await prepare(0);
    if(signal?.aborted)throw Error('Animation cancelled');
    return {has,prepare,draw};
  }catch(error){dispose();throw error;}
}
