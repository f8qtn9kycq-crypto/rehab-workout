// Exact terminal projected leg-extension illustration only; no training timer/prescription.
import { createLegExtensionMotionRenderer } from './legExtensionMotionRenderer.js';
let canvas=null,draw=null;
self.onmessage=({data:message})=>{
  try{
    if(message.kind==='init'){
      if(typeof OffscreenCanvas!=='function')throw Error('Worker canvas unavailable');
      canvas=new OffscreenCanvas(510,510);
      if(!canvas.getContext('2d'))throw Error('Worker 2D unavailable');
      const pair=new OffscreenCanvas(1774,887),source=pair.getContext('2d');
      if(!source)throw Error('Worker source canvas unavailable');
      source.putImageData(new ImageData(new Uint8ClampedArray(message.left),887,887),0,0);
      source.putImageData(new ImageData(new Uint8ClampedArray(message.right),887,887),887,0);
      draw=createLegExtensionMotionRenderer(canvas,pair,()=>new OffscreenCanvas(1,1),true);
      self.postMessage({kind:'ready'});return;
    }
    if(message.kind!=='frame'||!canvas||!draw||!Number.isInteger(message.frame)||message.frame<0||message.frame>40)throw Error('Invalid leg-extension frame');
    draw(message.frame);
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('Worker canvas unavailable');
    const bytes=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    self.postMessage({kind:'frame',frame:message.frame,bytes:bytes.buffer},[bytes.buffer]);
  }catch{self.postMessage({kind:'error'});}
};
