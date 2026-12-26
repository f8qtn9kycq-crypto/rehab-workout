import { createWallBreathPixels } from './wall-breath-motion-pixels.js';
let render=null;
self.onmessage=({data:message})=>{
  try{
    if(message.kind==='init'){
      render=createWallBreathPixels(new Uint8ClampedArray(message.source),new Uint8ClampedArray(message.base));
      self.postMessage({kind:'ready'});return;
    }
    if(message.kind!=='frame'||!render||!Number.isInteger(message.frame)||message.frame<0||message.frame>=48)throw Error('Invalid wall-breath frame');
    const patch=render(message.frame);
    self.postMessage({kind:'frame',frame:message.frame,patch:patch.buffer},[patch.buffer]);
  }catch{self.postMessage({kind:'error'});}
};
