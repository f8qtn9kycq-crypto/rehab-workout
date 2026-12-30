// Optional one-shot entry into exact approved supported single-leg stance.
// The existing source contour and moving shoe mesh are maintained; all other
// registered source pixels stay fixed, with pure mesh preparation off-main.
import {polygon,drawPants} from './singleLegStandMotionGeometry';
const W=827,H=951,CW=530,CH=610;
// The calibrated moving region is inside the worker's fixed support bounds.
// Verify *every* received pixel outside this rectangle before retaining only
// the local patch. Full baseline plus 28 patches stays below 5 MiB.
const L=190,T=285,PW=90,PH=280;
function exactLocalPatch(frame,baseline){
 const pix=new Uint8ClampedArray(frame),original=baseline.data;
 if(pix.length!==CW*CH*4)throw Error('Invalid single-leg stance frame');
 const words=new Uint32Array(pix.buffer,pix.byteOffset,pix.byteLength/4);
 const before=new Uint32Array(original.buffer,original.byteOffset,original.byteLength/4);
 const out=new Uint8ClampedArray(PW*PH*4);
 for(let y=0;y<CH;y++){
  for(let x=0;x<CW;x++)if((x<L||x>=L+PW||y<T||y>=T+PH)&&words[y*CW+x]!==before[y*CW+x])throw Error('Single-leg stance moved outside calibrated region');
  if(y>=T&&y<T+PH)out.set(pix.subarray((y*CW+L)*4,(y*CW+L+PW)*4),(y-T)*PW*4);
 }
 return new ImageData(out,PW,PH);
}
const smooth=(a,b,v)=>{let t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t)};
const yieldTask=()=>new Promise(resolve=>setTimeout(resolve,0));
export async function createSingleLegStandMotionRenderer(canvas,image,signal){
 if(typeof Worker==='undefined'||signal?.aborted)throw Error('Animation worker unavailable');
 if(image.naturalWidth!==1654||image.naturalHeight!==951||canvas.width!==CW||canvas.height!==CH)throw Error('Unexpected single-leg source');
 const make=(w=W,h=H)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
 const ctx=canvas.getContext('2d'),stage=make(CW,CH),g=stage.getContext('2d'),pair=make(1654,H),right=make(),clean=make(),mask=make();
 if(!ctx||!g)throw Error('Canvas unavailable');
 const checkpoint=async()=>{await yieldTask();if(signal?.aborted)throw Error('Animation cancelled')};
 const pc=pair.getContext('2d',{willReadFrequently:true}),r=right.getContext('2d'),cc=clean.getContext('2d'),mc=mask.getContext('2d',{willReadFrequently:true});
 if(!pc||!r||!cc||!mc)throw Error('Canvas unavailable');
 pc.drawImage(image,0,0);await checkpoint();const raw=pc.getImageData(W,0,W,H);await checkpoint();r.putImageData(raw,0,0);await checkpoint();
 mc.beginPath();polygon.forEach(([x,y],i)=>i?mc.lineTo(x,y):mc.moveTo(x,y));mc.closePath();mc.fill();mc.lineWidth=14;mc.lineJoin='round';mc.stroke();await checkpoint();const mat=mc.getImageData(0,0,W,H).data;await checkpoint();
 const color=(x,y)=>'rgb('+Array.from(r.getImageData(x,y,1,1).data.slice(0,3)).join(',')+')',colorA=color(369,510),colorB=color(366,637);
 const worker=new Worker(new URL('./singleLegStandMotion.worker.js',import.meta.url),{type:'module'}),patches=new Map(),pending=new Map();
 let readyResolve,readyReject,failed=null,baseline,stageQueue=Promise.resolve();
 const ready=new Promise((resolve,reject)=>{readyResolve=resolve;readyReject=reject});
 function stop(error){if(failed)return;failed=error;worker.terminate();readyReject(error);for(const p of pending.values())p.reject(error);pending.clear()}
 const abort=()=>{stop(Error('Animation cancelled'));patches.clear()};
 signal?.addEventListener('abort',abort,{once:true});worker.onerror=()=>stop(Error('Animation worker failed'));worker.onmessageerror=()=>stop(Error('Animation worker message failed'));
 function drawBase(art){g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,CW,CH);g.drawImage(art,0,0,W,H,0,0,CW,CH)}
 worker.onmessage=async({data})=>{
  if(failed||signal?.aborted)return;
  if(data.error){stop(Error('Animation preparation failed'));return;}
  if(data.background){
   try{
    if(data.background.byteLength!==W*H*4)throw Error('Invalid background');
    cc.putImageData(new ImageData(new Uint8ClampedArray(data.background),W,H),0,0);await checkpoint();
    drawBase(right);await checkpoint();baseline=g.getImageData(0,0,CW,CH);await checkpoint();
    drawBase(clean);await checkpoint();const base=g.getImageData(0,0,CW,CH).data;await checkpoint();const b=baseline.data.slice();
    worker.postMessage({type:'base',base:base.buffer,baseline:b.buffer},[base.buffer,b.buffer]);
   }catch{stop(Error('Animation layer preparation failed'))}return;
  }
  if(data.ready){readyResolve();return;}
  const {phase,buffer,mesh}=data,entry=pending.get(phase);if(!entry)return;
  if(mesh){
   stageQueue=stageQueue.then(async()=>{try{
    if(mesh.byteLength!==CW*CH*4||failed||signal?.aborted)throw Error('Invalid mesh');
    g.putImageData(new ImageData(new Uint8ClampedArray(mesh),CW,CH),0,0);drawPants(g,smooth(0,28,phase),colorA,colorB);
    await checkpoint();if(failed)return;const pix=g.getImageData(0,0,CW,CH).data;await checkpoint();if(failed)return;
    worker.postMessage({type:'stable',phase,buffer:pix.buffer},[pix.buffer]);
   }catch{stop(Error('Animation frame preparation failed'))}});return;
  }
  try{patches.set(phase,exactLocalPatch(buffer,baseline));pending.delete(phase);entry.resolve();if(patches.size===28)worker.terminate();}catch{stop(Error('Invalid animation frame'))}
 };
 function has(f){return f===28||patches.has(f)}
 function prepare(f){
  if(failed)return Promise.reject(failed);
  if(!Number.isInteger(f)||f<0||f>28)return Promise.reject(Error('Invalid frame'));
  if(has(f))return Promise.resolve();const existing=pending.get(f);if(existing)return existing.promise;
  let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});pending.set(f,{promise,resolve,reject});
  try{worker.postMessage({type:'phase',phase:f})}catch{stop(Error('Animation request failed'))}return promise;
 }
 function draw(f){if(failed||!has(f))throw Error('Animation frame unavailable');ctx.putImageData(baseline,0,0);if(f!==28)ctx.putImageData(patches.get(f),L,T);}
 try{worker.postMessage({type:'init',raw:raw.data.buffer,mask:mat.buffer},[raw.data.buffer,mat.buffer]);await ready;await prepare(0);if(signal?.aborted)throw Error('Animation cancelled');return {has,prepare,draw};}catch(error){stop(Error('Animation preparation failed'));throw error;}
}
