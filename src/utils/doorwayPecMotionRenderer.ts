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
 const upright=s.getImageData(0,0,W,H),raw=upright.data,base=raw.slice(),frame=s.createImageData(W,H),dst=frame.data;
 const active=new Uint8Array(W*H),outside=new Uint8Array(W*H),foreground=new Uint8Array(W*H);
 // Interior only. Both door edges, forearms/hands at the jambs, and both
 // planted feet/ankle cuffs are excluded from the deformation.
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const xx=(x+.5)*450/W,yy=(y+.5)*450/H;
  active[y*W+x]=Number(xx>=150&&xx<310&&yy>=38&&yy<402&&(yy>=48||xx>=185)&&!(xx>=218&&yy>=374));
 }
 const queue:number[]=[];
 const paper=(i:number)=>{const k=i*4;return raw[k]>225&&raw[k+1]>207&&raw[k+2]>175;};
 for(let i=0;i<active.length;i++)if(!active[i]){outside[i]=1;queue.push(i);}
 for(let i=0;i<queue.length;i++){
  const n=queue[i],x=n%W,y=Math.floor(n/W);
  for(const j of [x>0?n-1:-1,x<W-1?n+1:-1,y>0?n-W:-1,y<H-1?n+W:-1])
   if(j>=0&&!outside[j]&&paper(j)){outside[j]=1;queue.push(j);}
 }
 for(let i=0;i<active.length;i++)if(active[i]&&!outside[i])foreground[i]=255;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const i=y*W+x;if(!active[i])continue;
  // Erase the original subject plus the immediate antialiased fringe, not
  // the entire doorway interior. The sloping door beam remains untouched.
  let clear=foreground[i]>0;
  for(let dy=-2;dy<=2&&!clear;dy++)for(let dx=-2;dx<=2&&!clear;dx++){
    const xx=x+dx,yy=y+dy;if(xx>=0&&xx<W&&yy>=0&&yy<H&&foreground[yy*W+xx])clear=true;
  }
  if(!clear)continue;
  const yy=(y+.5)*450/H,sampleY=yy>=135&&yy<195?Math.round(200*H/450):y,sampleX=Math.round(302*W/450);
  const k=(sampleY*W+sampleX)*4,j=i*4;
  for(let q=0;q<3;q++)base[j+q]=raw[k+q];
 }
 const valid=(f:number)=>Number.isInteger(f)&&f>=0&&f<FRAMES&&!signal?.aborted;
 function draw(f:number){
  if(!valid(f))throw Error('Doorway stretch frame unavailable');const p=doorwayPecProgress(f);
  if(f===0){out!.putImageData(upright,0,0);out!.resetTransform();return;}
  dst.set(base);
  let row=1;
  for(let y=0;y<H;y++){
   const yy=(y+.5)*450/H;
   while(row<ROWS.length-1&&yy>mix(ROWS[row][0],ROWS[row][1],p))row++;
   const prev=ROWS[row-1],next=ROWS[row],a=mix(prev[0],prev[1],p),b=mix(next[0],next[1],p),u=clamp((yy-a)/(b-a));
   const old=fields[row-1],fresh=fields[row],src=old.a.map((x,i)=>mix(x,fresh.a[i],u)),target=old.b.map((x,i)=>mix(x,fresh.b[i],u)),dest=src.map((x,i)=>mix(x,target[i],p));
   const sourceY=mix(prev[0],next[0],u);
   let seg=1;
   for(let x=0;x<W;x++){
    const i=y*W+x;if(!active[i])continue;
    const xx=(x+.5)*450/W;while(seg<dest.length-1&&xx>dest[seg])seg++;
    const v=clamp((xx-dest[seg-1])/(dest[seg]-dest[seg-1])),sx=Math.max(0,Math.min(W-1,mix(src[seg-1],src[seg],v)*W/450-.5));
    // Vertical head/neck entry tapers toward stationary contact columns.
    const edge=smooth((xx-150)/25)*smooth((310-xx)/25),sy=Math.max(0,Math.min(H-1,mix(yy,sourceY,edge)*H/450-.5));
    const lx=Math.floor(sx),ly=Math.floor(sy),ux=Math.min(W-1,lx+1),uy=Math.min(H-1,ly+1),fx=sx-lx,fy=sy-ly;
    const j=ly*W+lx,k=ly*W+ux,l=uy*W+lx,m=uy*W+ux;
    const wa=(1-fx)*(1-fy)*foreground[j]/255,wb=fx*(1-fy)*foreground[k]/255,wc=(1-fx)*fy*foreground[l]/255,wd=fx*fy*foreground[m]/255,alpha=wa+wb+wc+wd;
    if(alpha===0)continue;const q=i*4;
    for(let channel=0;channel<3;channel++)dst[q+channel]=dst[q+channel]*(1-alpha)+raw[j*4+channel]*wa+raw[k*4+channel]*wb+raw[l*4+channel]*wc+raw[m*4+channel]*wd;
   }
  }
  out!.putImageData(frame,0,0);out!.resetTransform();
 }
 signal?.addEventListener('abort',()=>{c.width=c.height=1;},{once:true});
 return {has:valid,prepare:async f=>{if(!valid(f))throw Error('Doorway stretch frame unavailable');},draw};
}
