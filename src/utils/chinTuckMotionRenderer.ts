import type { PreparedMotionRenderer } from './exerciseMotionRenderer';

const W=384,H=384,FRAMES=40;
const mix=(a:number,b:number,p:number)=>a+(b-a)*p;
// Exact colored start/retract rasters, 384×384. Horizontal outline
// correspondences from the two approved poses. The head stays level and
// the neck tapers continuously into the untouched seated shoulder/torso.
const ROWS=[
 [20,150,200,150,200],
 [27,174,185,158,169],
 [30,163,186,147,170],
 [35,149,200,134,184],
 [40,144,202,129,187],
 [45,140,202,125,186],
 [50,138,200,123,184],
 [55,136,203,121,187],
 [60,135,204,121,188],
 [65,135,204,121,187],
 [70,136,205,122,188],
 [75,138,208,124,192],
 [80,140,210,126,194],
 [85,142,205,129,189],
 [90,144,205,131,188],
 [95,146,203,134,187],
 [100,145,203,134,187],
 [105,143,200,133,183],
 [110,139,180,132,170],
 [115,134,178,128,170],
 [120,130,177,125,170],
 [125,125,178,122,174],
 [130,122,181,119,178],
 [135,119,185,117,182],
 [140,116,188,115,185],
 [145,114,190,113,188],
 [150,113,193,112,191],
 [155,112,195,112,194],
 [160,110,197,110,197],
] as const;
export function chinTuckProgress(frame:number){
 if(!Number.isInteger(frame)||frame<0||frame>=FRAMES)throw Error('Invalid chin-tuck frame');
 // Illustration timing only, not a prescribed hold or cadence.
 return (1-Math.cos(2*Math.PI*Math.min(frame,FRAMES-frame)/FRAMES))/2;
}
export async function createChinTuckMotionRenderer(canvas:HTMLCanvasElement,image:HTMLImageElement,signal?:AbortSignal):Promise<PreparedMotionRenderer>{
 if(signal?.aborted||image.naturalWidth!==W||image.naturalHeight!==H||canvas.width!==W||canvas.height!==H)throw Error('Unexpected chin-tuck source');
 const source=document.createElement('canvas');source.width=W;source.height=H;
 const s=source.getContext('2d',{willReadFrequently:true}),out=canvas.getContext('2d');if(!s||!out)throw Error('Canvas unavailable');
 s.drawImage(image,0,0);const original=s.getImageData(0,0,W,H),raw=original.data,composite=s.createImageData(W,H),pixels=composite.data;
 const valid=(frame:number)=>Number.isInteger(frame)&&frame>=0&&frame<FRAMES&&!signal?.aborted;
 function draw(frame:number){
  if(!valid(frame))throw Error('Chin-tuck frame unavailable');const p=chinTuckProgress(frame);
  if(frame===0){out!.putImageData(original,0,0);out!.resetTransform();return;}
  pixels.set(raw);let row=1;
  // Continuous one-raster inverse horizontal map. No head rotation,
  // separated head/neck parts, added anatomy or movement below the
  // measured shoulder transition. Paper follows the same smooth map.
  for(let y=20;y<160;y++){
   while(row<ROWS.length-1&&y>ROWS[row][0])row++;
   const a=ROWS[row-1],b=ROWS[row],t=(y-a[0])/(b[0]-a[0]);
   const l=mix(a[1],b[1],t),r=mix(a[2],b[2],t),tl=mix(a[3],b[3],t),tr=mix(a[4],b[4],t);
   const left=mix(l,tl,p),right=mix(r,tr,p);
   for(let x=91;x<250;x++){
    const sx=x<left?mix(90,l,(x-90)/(left-90)):x<right?mix(l,r,(x-left)/(right-left)):mix(r,250,(x-right)/(250-right));
    const xx=Math.floor(sx),u=sx-xx,idx=(y*W+x)*4,src=(y*W+xx)*4;
    for(let c=0;c<3;c++)pixels[idx+c]=mix(raw[src+c],raw[src+4+c],u);
   }
  }
  out!.putImageData(composite,0,0);out!.resetTransform();
 }
 signal?.addEventListener('abort',()=>{source.width=source.height=1;},{once:true});
 return {has:valid,prepare:async f=>{if(!valid(f))throw Error('Chin-tuck frame unavailable');},draw};
}
