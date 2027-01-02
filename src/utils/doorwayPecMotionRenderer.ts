import type { PreparedMotionRenderer } from './exerciseMotionRenderer';

const W=414,H=414,FRAMES=28;
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const clamp=(t:number)=>Math.max(0,Math.min(1,t));
const smooth=(t:number)=>clamp(t)**2*(3-2*clamp(t));
// Measured horizontal correspondences in the original 450×450 panel
// preview. Doorposts and grip/foot contacts are exact stationary anchors.
// Head, neck, torso, knees and ankles remain one continuous raster.
const ROWS=[
 [0,0,[0,150,188,216,246,310,450],[0,150,188,216,246,310,450]],
 [38,46,[0,150,188,216,246,310,450],[0,150,223,251,280,310,450]],
 [55,63,[0,150,191,216,240,310,450],[0,150,225,250,274,310,450]],
 [75,83,[0,150,189,216,244,310,450],[0,150,226,251,279,310,450]],
 [95,103,[0,150,202,223,244,310,450],[0,150,235,255,277,310,450]],
 [105,112,[0,150,201,216,230,310,450],[0,150,235,250,265,310,450]],
 [115,120,[0,150,185,212,239,310,450],[0,150,211,243,274,310,450]],
 [125,129,[0,150,171,216,260,310,450],[0,150,192,241,286,310,450]],
 [135,137,[0,150,165,217,270,310,450],[0,150,182,241,294,310,450]],
 [145,145,[0,150,152,158,219,279,300,310,450],[0,150,152,173,244,298,303,310,450]],
 [155,155,[0,150,152,163,220,290,307,310,450],[0,150,152,163,244,301,307,310,450]],
 [165,165,[0,150,179,183,219,252,270,310,450],[0,150,196,204,242,277,289,310,450]],
 [175,175,[0,150,167,186,219,253,272,310,450],[0,150,179,208,243,277,286,310,450]],
 [185,185,[0,150,152,188,219,251,296,310,450],[0,150,154,209,243,275,302,310,450]],
 [195,195,[0,150,187,209,228,250,286,310,450],[0,150,207,230,249,272,286,310,450]],
 [215,215,[0,150,182,205,225,248,286,310,450],[0,150,199,223,244,268,286,310,450]],
 [235,235,[0,150,178,201,222,245,286,310,450],[0,150,193,218,239,263,286,310,450]],
 [255,255,[0,150,182,204,224,246,286,310,450],[0,150,196,220,240,264,286,310,450]],
 [275,275,[0,150,185,209,230,253,286,310,450],[0,150,200,226,249,275,286,310,450]],
 [295,295,[0,150,181,219,223,255,286,310,450],[0,150,194,239,243,278,286,310,450]],
 [305,305,[0,150,179,219,224,254,286,310,450],[0,150,191,233,244,275,286,310,450]],
 [325,325,[0,150,173,209,222,251,286,310,450],[0,150,182,221,238,267,286,310,450]],
 [345,345,[0,150,166,200,224,249,286,310,450],[0,150,173,209,234,259,286,310,450]],
 [355,355,[0,150,164,197,225,249,286,310,450],[0,150,170,204,231,255,286,310,450]],
 [365,365,[0,150,163,194,226,247,286,310,450],[0,150,168,200,228,249,286,310,450]],
 // Distal source drawings differ by 1–3 pixels. Register to the exact
 // upright shoes/ankle cuffs rather than drifting either planted foot.
 [374,374,[0,150,162,191,227,257,286,310,450],[0,150,166,196,227,257,286,310,450]],
 [385,385,[0,150,161,189,223,257,286,310,450],[0,150,163,192,223,257,286,310,450]],
 [395,395,[0,150,159,186,221,279,286,310,450],[0,150,160,188,221,279,286,310,450]],
 [402,402,[0,150,160,187,221,279,286,310,450],[0,150,160,187,221,279,286,310,450]],
 [450,450,[0,150,160,187,221,279,286,310,450],[0,150,160,187,221,279,286,310,450]],
] as const;
function normalized(row:readonly number[]){
 if(row.length===9)return [...row];
 const [a,b,l,c,r,h,z]=row;
 return [a,b,(b+l)/2,l,c,r,(r+h)/2,h,z];
}
const fields=ROWS.map(r=>({a:normalized(r[2]),b:normalized(r[3])}));
export function doorwayPecProgress(frame:number){
 if(!Number.isInteger(frame)||frame<0||frame>=FRAMES)throw Error('Invalid doorway stretch frame');
 return smooth(frame/(FRAMES-1));
}
export async function createDoorwayPecMotionRenderer(canvas:HTMLCanvasElement,image:HTMLImageElement,signal?:AbortSignal):Promise<PreparedMotionRenderer>{
 if(signal?.aborted||image.naturalWidth!==1774||image.naturalHeight!==887||canvas.width!==W||canvas.height!==H)throw Error('Unexpected doorway stretch source');
 const c=document.createElement('canvas');c.width=W;c.height=H;const s=c.getContext('2d',{willReadFrequently:true}),out=canvas.getContext('2d');if(!s||!out)throw Error('Canvas unavailable');
 s.drawImage(image,0,0,887,887,0,0,W,H);
 const upright=s.getImageData(0,0,W,H),raw=upright.data,frame=s.createImageData(W,H),dst=frame.data;
 s.drawImage(image,887,0,887,887,0,0,W,H);const terminal=s.getImageData(0,0,W,H).data;
 const active=new Uint8Array(W*H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const xx=(x+.5)*450/W,yy=(y+.5)*450/H;
  active[y*W+x]=Number(xx>=150&&xx<310&&yy>=38&&yy<402&&(yy>=48||xx>=185)&&!(xx>=218&&yy>=374));
 }
 // Bidirectional registration: both original panels supply their own clean
 // contours. Use registered row interpolation and a rigid head translation. Matching
 // surfaces can blend texture; separated dark outlines never crossfade.
 const sample=(d:Uint8ClampedArray,x:number,y:number,k:number)=>{
  const sx=clamp(x/(W-1))*(W-1),sy=clamp(y/(H-1))*(H-1),lx=Math.floor(sx),ly=Math.floor(sy),ux=Math.min(W-1,lx+1),uy=Math.min(H-1,ly+1),fx=sx-lx,fy=sy-ly;
  return mix(mix(d[(ly*W+lx)*4+k],d[(ly*W+ux)*4+k],fx),mix(d[(uy*W+lx)*4+k],d[(uy*W+ux)*4+k],fx),fy);
 };
 const tint=(v:number[])=>Math.min(...v)<115?0:(v[0]>225&&v[1]>207&&v[2]>175?1:(v[0]>v[1]+17&&v[1]>v[2]+8?2:(v[2]>v[0]+8?3:4)));
 const valid=(f:number)=>Number.isInteger(f)&&f>=0&&f<FRAMES&&!signal?.aborted;
 function draw(f:number){
  if(!valid(f))throw Error('Doorway stretch frame unavailable');const p=doorwayPecProgress(f);
  if(f===0){out!.putImageData(upright,0,0);out!.resetTransform();return;}
  dst.set(raw);
  // Unmatched sleeve contours change panels at separate times.
  // Keep each sleeve intact and leave the collar, fold and waist alone.
  const leftPanel=p>=.37,rightPanel=p>=.63;
  let row=1;
  for(let y=0;y<H;y++){
   const yy=(y+.5)*450/H;
   while(row<ROWS.length-1&&yy>mix(ROWS[row][0],ROWS[row][1],p))row++;
   const prev=ROWS[row-1],next=ROWS[row],a=mix(prev[0],prev[1],p),b=mix(next[0],next[1],p),u=clamp((yy-a)/(b-a));
   const old=fields[row-1],fresh=fields[row],src=old.a.map((x,i)=>mix(x,fresh.a[i],u)),target=old.b.map((x,i)=>mix(x,fresh.b[i],u)),dest=src.map((x,i)=>mix(x,target[i],p));
   const sourceY=mix(prev[0],next[0],u),targetY=mix(prev[1],next[1],u);
   const sleeves=yy>=111&&yy<189,rightEdge=dest[4]+(yy<171?14:36);
   let seg=1;
   for(let x=0;x<W;x++){
    const i=y*W+x;if(!active[i])continue;
    const xx=(x+.5)*450/W;while(seg<dest.length-1&&xx>dest[seg])seg++;
    const v=clamp((xx-dest[seg-1])/(dest[seg]-dest[seg-1]));
    let ax=mix(src[seg-1],src[seg],v),bx=mix(target[seg-1],target[seg],v);
    const edge=smooth((xx-150)/25)*smooth((310-xx)/25);
    let ay=mix(yy,sourceY,edge),by=mix(yy,targetY,edge);
    // Rigid face/head: original source landmarks translate without local shear.
    const head=(1-smooth((yy-96)/34))*smooth((xx-158)/24)*smooth((310-xx)/24);
    ax=mix(ax,xx-35*p,head);bx=mix(bx,xx+35*(1-p),head);
    ay=mix(ay,yy-8*p,head);by=mix(by,yy+8*(1-p),head);
    const paper=(k:number)=>sample(raw,Math.round(298*W/450),y,k);
    const ca=[0,1,2].map(k=>yy<65&&ay*H/450<38?paper(k):sample(raw,ax*W/450-.5,ay*H/450-.5,k)),cb=[0,1,2].map(k=>yy<65&&by*H/450<45?paper(k):sample(terminal,bx*W/450-.5,by*H/450-.5,k));
    const useTarget=sleeves&&yy<171&&xx<dest[4]-17?leftPanel:sleeves&&xx>rightEdge?rightPanel:p>=.5;
    const same=tint(ca)===tint(cb),q=i*4,texture=same?p:Number(useTarget);
    // Preserve original support boundaries; feather only a narrow interior
    // strip so the original hands/feet and doorpost never move.
    const blend=smooth((xx-150)/3)*smooth((310-xx)/3)*smooth((402-yy)/3)*(1-smooth((yy-371)/3)*smooth((xx-215)/3));
    for(let k=0;k<3;k++)dst[q+k]=mix(raw[q+k],mix(ca[k],cb[k],texture),blend);
   }
  }
  out!.putImageData(frame,0,0);out!.resetTransform();
 }
 signal?.addEventListener('abort',()=>{c.width=c.height=1;},{once:true});
 return {has:valid,prepare:async f=>{if(!valid(f))throw Error('Doorway stretch frame unavailable');},draw};
}

