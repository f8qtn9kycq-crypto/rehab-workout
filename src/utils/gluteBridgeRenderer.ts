import type { PreparedMotionRenderer } from './exerciseMotionRenderer';

const W=887, H=887, Y=300, CROP_H=400, FRAMES=40;
const LEFT=165, RIGHT=575;
// Corresponding columns measured from the approved two poses. The right
// pose supplies the original fabric and silhouette; only the hip/trunk/thigh
// region deforms. Its endpoints are registered to the neutral outline while
// head, arms, floor, lower shins and shoes retain the raised-pose coordinates.
// [source x, neutral x, raised top, neutral top, raised bottom, neutral bottom]
const C=[
 [165,165,533,533,613,613],[175,175,527,529,617,618],[195,195,513,517,621,620],[215,215,503,509,624,624],[235,235,495,505,580,580],[245,245,491,505,572,572],[265,265,484,506,578,578],[285,285,478,511,585,585],[295,295,474,513,586,586],[305,305,472,515,580,587],[325,325,464,518,571,589],[345,345,457,519,561,593],[365,365,451,519,553,595],[385,385,445,521,546,597],[405,425,438,519,540,598],[425,449,433,479,534,608],[445,466,424,454,525,610],[465,484,416,429,515,615],[485,498,408,412,503,600],[505,513,401,396,492,577],[525,529,394,383,481,550],[545,548,386,375,470,505],[565,565,379,375,459,455],[575,575,376,376,465,465]
] as const;
function column(x:number) {
 if(x>=RIGHT)return [...C[C.length-1]];
 const j=Math.max(0,Math.min(C.length-2,C.findIndex((p,i)=>i<C.length-1&&x>=p[0]&&x<=C[i+1][0])));
 const a=C[j],b=C[j+1],u=Math.max(0,Math.min(1,(x-a[0])/(b[0]-a[0])));
 return a.map((v,k)=>v+(b[k]-v)*u);
}
export function gluteBridgePhase(frame:number) {
 if(!Number.isInteger(frame)||frame<0||frame>=FRAMES)throw Error('Invalid bridge frame');
 return (1-Math.cos(2*Math.PI*frame/FRAMES))/2;
}

export async function createGluteBridgeRenderer(canvas:HTMLCanvasElement,image:HTMLImageElement,signal?:AbortSignal):Promise<PreparedMotionRenderer> {
 if(signal?.aborted||image.naturalWidth!==1774||image.naturalHeight!==887||canvas.width!==444||canvas.height!==200)throw Error('Unexpected bridge source');
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
 const make=()=>Object.assign(document.createElement('canvas'),{width:W,height:H});
 const src=make(),fixed=make(),body=make(),arm=make();
 const composed=Object.assign(document.createElement('canvas'),{width:W,height:CROP_H});
 const s=src.getContext('2d'),f=fixed.getContext('2d'),d=body.getContext('2d'),a=arm.getContext('2d'),g=composed.getContext('2d');
 if(!s||!f||!d||!a||!g)throw Error('Layer canvas unavailable');
 s.drawImage(image,-W,0);
 // Remove source panel divider outside the illustration.
 s.drawImage(image,W+830,0,8,H,0,0,4,H);
 const crop=(layer:CanvasRenderingContext2D,path:string)=>{layer.save();layer.clip(new Path2D(path));layer.drawImage(src,0,0);layer.restore()};
 crop(d,'M145 515 L185 500 L400 420 L565 365 L610 365 L642 410 L675 539 L675 552 L612 562 L565 470 L440 550 L300 590 L240 590 L230 630 L165 630 L140 591Z');
 const dat=d.getImageData(0,0,W,H),v=dat.data;
 for(let k=0;k<v.length;k+=4){
  if(v[k+3]===0)continue;
  const x=(k/4)%W,y=Math.floor(k/4/W);
  // Remove the original background and forearm. The forearm is overlaid
  // from the source untransformed, not synthesized or stretched.
  if((v[k]>212&&v[k+1]>200&&v[k+2]>184)||(v[k]>188&&v[k+1]>150&&v[k+2]<170&&x<490&&y>560))v[k+3]=0;
 }
 d.putImageData(dat,0,0);
 f.drawImage(src,0,0);f.save();
 f.beginPath();f.rect(LEFT,0,RIGHT-LEFT,H);f.clip();
 f.clip(new Path2D('M146 533 L180 495 L403 425 L565 365 L610 365 L650 400 L675 542 L669 552 L617 559 L598 505 L571 465 L440 550 L290 594 L224 628 L174 628 L140 589Z'));
 // The exposed background is taken from the same source rows, retaining
 // original floor line and paper texture rather than painting a flat patch.
 f.drawImage(src,830,0,25,H,0,0,W,H);f.restore();
 crop(a,'M143 535 Q165 540 200 548 Q228 556 244 567 Q272 577 294 583 Q355 595 397 595 Q428 591 446 599 Q476 609 484 624 Q483 634 471 635 Q435 638 392 629 Q340 636 292 634 L244 631 L221 628 Q167 627 145 598 Q138 581 143 535Z');
 const columns=Array.from({length:RIGHT-LEFT},(_,i)=>[column(LEFT+i+.5),column(LEFT+i+1.5)] as const);
 const valid=(frame:number)=>Number.isInteger(frame)&&frame>=0&&frame<FRAMES&&!signal?.aborted;
 function draw(frame:number) {
  if(!valid(frame))throw Error('Bridge frame unavailable');
  const pr=gluteBridgePhase(frame);
  // Compose at the native source resolution first. Each destination column
  // owns an integral, adjoining pixel range, so the paper background cannot
  // bleed through independently downscaled one-pixel slices.
  g!.setTransform(1,0,0,1,0,-Y);
  g!.clearRect(0,Y,W,CROP_H);g!.drawImage(fixed,0,0);
  g!.save();g!.beginPath();g!.rect(LEFT,0,RIGHT-LEFT,H);g!.clip();
  for(let i=0;i<columns.length;i++){
   const x=LEFT+i,[p,pn]=columns[i],dx=Math.round(x+(p[1]-p[0])*(1-pr)),next=Math.round(x+1+(pn[1]-pn[0])*(1-pr)),w=next-dx;
   if(w<=0)continue;
   const top=p[2],bottom=p[4],dt=top+(p[3]-top)*(1-pr),db=bottom+(p[5]-bottom)*(1-pr);
   g!.drawImage(body,x,top-7,1,bottom-top+14,dx,dt-7,w,db-dt+14);
  }
  g!.restore();g!.drawImage(arm,0,0);
  // The stationary knee overlap is applied before final downsampling.
  g!.drawImage(src,RIGHT-4,Y,W-RIGHT+4,CROP_H,RIGHT-4,Y,W-RIGHT+4,CROP_H);
  g!.resetTransform();
  ctx!.clearRect(0,0,canvas.width,canvas.height);
  ctx!.drawImage(composed,0,0,canvas.width,canvas.height);
  ctx!.resetTransform();
 }
 signal?.addEventListener('abort',()=>{for(const c of [src,fixed,body,arm,composed]){c.width=1;c.height=1}},{once:true});
 return {has:valid,prepare:async frame=>{if(!valid(frame))throw Error('Bridge frame unavailable')},draw};
}
