// The exact original calibrated mesh uses Canvas 2D in the worker. No
// expensive synchronous fallback on the main thread.
import { createCableRowMotionRenderer } from './cableRowMotionRenderer.js';
let canvas=null,draw=null;
self.onmessage=async ({data:message})=>{
  try{
    if(message.kind==='init'){
      if(typeof OffscreenCanvas!=='function')throw Error('Worker canvas unavailable');
      const {variant,bitmap}=message;
      if(variant!=='row')throw Error('Unsupported gym animation');
      canvas=new OffscreenCanvas(600,482);
      if(!canvas.getContext('2d'))throw Error('Worker 2D unavailable');
      const make=()=>new OffscreenCanvas(1,1);
      draw=createCableRowMotionRenderer(canvas,bitmap,make,true);
      bitmap.close();
      self.postMessage({kind:'ready'});return;
    }
    if(message.kind!=='frame'||!canvas||!draw||!Number.isInteger(message.frame)||message.frame<0||message.frame>34)throw Error('Invalid gym frame');
    draw(message.frame);
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('Worker canvas unavailable');
    const bytes=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    self.postMessage({kind:'frame',frame:message.frame,bytes:bytes.buffer}, [bytes.buffer]);
  }catch{self.postMessage({kind:'error'});}
};
