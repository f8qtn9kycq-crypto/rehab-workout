// Browser-native draw/readback separated by task yields; source compositing
// uses the exact same pixels and arithmetic in the one-shot worker.
const W=1654,H=951;
const checkpoint=async signal=>{await new Promise(resolve=>setTimeout(resolve,0));if(signal?.aborted)throw new Error('Animation cancelled');};
export async function prepareAnkleProjectedPath(image,polygon,type,signal){
 if(typeof Worker==='undefined'||signal?.aborted)throw new Error('Animation worker unavailable');
 if(image.naturalWidth!==W||image.naturalHeight!==H)throw new Error('Unexpected ankle path source');
 const c=document.createElement('canvas');c.width=W;c.height=H;
 const g=c.getContext('2d',{willReadFrequently:true});if(!g)throw new Error('Canvas unavailable');
 g.drawImage(image,0,0);await checkpoint(signal);const raw=g.getImageData(0,0,W,H).data;await checkpoint(signal);
 const m=document.createElement('canvas');m.width=W;m.height=H;
 const q=m.getContext('2d',{willReadFrequently:true});if(!q)throw new Error('Canvas unavailable');
 q.beginPath();polygon.forEach(([x,y],i)=>i?q.lineTo(x,y):q.moveTo(x,y));q.closePath();q.fill();
 await checkpoint(signal);const mask=q.getImageData(0,0,W,H).data;await checkpoint(signal);
 const worker=new Worker(new URL('./ankleProjectedPathPreparation.worker.js',import.meta.url),{type:'module'});
 const data=await new Promise((resolve,reject)=>{
  let stopped=false;
  const cleanup=()=>{if(stopped)return false;stopped=true;worker.terminate();signal?.removeEventListener('abort',abort);return true;};
  const fail=()=>{if(cleanup())reject(new Error('Animation preparation failed'));};
  const abort=()=>{if(cleanup())reject(new Error('Animation cancelled'));};
  signal?.addEventListener('abort',abort,{once:true});worker.onerror=fail;worker.onmessageerror=fail;
  worker.onmessage=({data})=>{if(data.error){fail();return;}if(cleanup())resolve(data);};
  try{worker.postMessage({type,width:W,height:H,raw:raw.buffer,mask:mask.buffer},[raw.buffer,mask.buffer]);}catch{fail();}
 });
 await checkpoint(signal);
 if(data.background.byteLength!==W*H*4||data.subject.byteLength!==W*H*4)throw new Error('Invalid animation preparation');
 g.putImageData(new ImageData(new Uint8ClampedArray(data.background),W,H),0,0);
 await checkpoint(signal);
 return {clean:c,srcPixels:new Uint8ClampedArray(data.subject)};
}
