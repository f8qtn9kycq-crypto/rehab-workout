// Guide-only partial entry based on exact approved hinge image. Do not infer
// pressure or roller placement from the hidden inset; not a breathing timer.
import { createGuideMotionPreview } from './guide-motion-preview.js';

export const WALL_BREATH_SETUP = 'assets/exercises/wall-kneel-setup.webp';
export const WALL_BREATH_SETUP_SHA256 = '0de153cdb08c65fdded90e8882c3c331e8c4abc5ab19a7efef92a9fbaada7bc2';
export const WALL_BREATH_HINGE = 'assets/exercises/wall-kneel-hinge.webp';
export const WALL_BREATH_HINGE_SHA256 = 'e9772a2c7731869a0a08c2f7e52bc5123e12998352c0d25d25f6403a50eaff44';

// Retain native Canvas scaling/readback from the original renderer. Only
// the expensive pure mesh runs off the main thread, after explicit Play.
const yieldTask=()=>new Promise(resolve=>setTimeout(resolve,0));
export async function createWallBreathRenderer(can,im,signal){
  const ctx=can.getContext('2d'),W=1000,H=627,S=510/W;
  if(!ctx||im.naturalWidth!==1584||im.naturalHeight!==993||typeof Worker!=='function')throw Error('Wall-breath renderer unavailable');
  const check=()=>{if(signal?.aborted)throw Error('Cancelled wall-breath preview');};
  const left=document.createElement('canvas');left.width=W;left.height=H;
  const g=left.getContext('2d',{willReadFrequently:true});if(!g)throw Error('Canvas unavailable');
  const drawOriginal=()=>{ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,510,320);ctx.setTransform(S,0,0,S,0,0);ctx.drawImage(left,0,0);};
  g.drawImage(im,0,0,W,H);await yieldTask();check();
  const source=g.getImageData(0,0,W,H).data;await yieldTask();check();
  drawOriginal();await yieldTask();check();
  const base=ctx.getImageData(0,0,510,320).data;await yieldTask();check();
  const worker=new Worker(new URL('./wall-breath-motion.worker.js',import.meta.url),{type:'module'});
  let closed=false,ready=false,request=null,cached=null,initResolve,initReject;
  const dispose=()=>{
    if(closed)return;closed=true;signal?.removeEventListener('abort',dispose);worker.terminate();cached=null;
    const error=Error('Wall-breath worker unavailable');initReject?.(error);request?.reject(error);request=null;
  };
  signal?.addEventListener('abort',dispose,{once:true});
  const initialized=new Promise((resolve,reject)=>{initResolve=resolve;initReject=reject;});
  worker.onerror=dispose;
  worker.onmessage=({data:message})=>{
    if(closed)return;
    if(message.kind==='ready'&&!ready){ready=true;initResolve();return;}
    if(message.kind!=='frame'||!request||message.frame!==request.frame||message.patch?.byteLength!==510*320*4){dispose();return;}
    cached={frame:message.frame,patch:new ImageData(new Uint8ClampedArray(message.patch),510,320)};
    const pending=request;request=null;pending.resolve();
  };
  const has=frame=>frame===48||cached?.frame===frame;
  function prepare(frame){
    if(closed||!Number.isInteger(frame)||frame<0||frame>48)return Promise.reject(Error('Invalid wall-breath frame'));
    if(has(frame))return Promise.resolve();
    if(request)return request.frame===frame?request.promise:Promise.reject(Error('Wall-breath worker busy'));
    let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});request={frame,promise,resolve,reject};
    try{worker.postMessage({kind:'frame',frame});}catch{dispose();}
    return promise;
  }
  function draw(frame){
    if(closed||!has(frame))throw Error('Wall-breath frame not ready');
    drawOriginal();if(frame!==48){ctx.putImageData(cached.patch,0,0);cached=null;}
  }
  try {
    worker.postMessage({kind:'init',source:source.buffer,base:base.buffer},[source.buffer,base.buffer]);
    await initialized;check();await prepare(0);check();
    return {draw,prepare,has,dispose};
  }catch(error){dispose();throw error;}
}
export function createWallBreathPreview(button,{initialReduced=false}={}) {
  return createGuideMotionPreview(button,{initialReduced,preview:{
    source:WALL_BREATH_HINGE, width:510,height:320,frames:49,interval:100,
    restoreSelector:'[data-wall-breath-restore]',statusSelector:'[data-wall-breath-status]',
    label:'保持原圖牆面及跪姿支撐，髖部小幅後移至舒適姿勢後停留',
    createRenderer:createWallBreathRenderer
  }});
}
