import type { PreparedMotionRenderer } from './exerciseMotionRenderer';

type Point=readonly [number,number];
const SW=827,SH=951,W=414,H=475,FRAMES=40,SX=W/SW,SY=H/SH;
// Registered approved left/right panels: fixed hip seam, thigh, knee, shin,
// sock cuff and corresponding shoe perimeter. Both original textures are used.
// Boundary positions sit slightly outside the original stroke, not inside it.
// Inner end-pose knee/shin vertices include the full stroke and antialias fringe.
const A:Point[]=[[430,452],[491,452],[519,475],[550,503],[569,525],[574,548],[569,573],[560,610],[549,651],[541,683],[540,694],[550,703],[557,713],[568,723],[585,730],[599,740],[601,752],[597,764],[583,769],[566,769],[546,766],[526,758],[503,754],[485,750],[475,741],[477,725],[481,709],[490,698],[490,687],[490,660],[489,625],[490,603],[493,579],[497,568],[487,560],[464,549],[450,542],[446,527],[443,503]];
const B:Point[]=[[430,452],[490,452],[501,480],[519,510],[536,540],[554,569],[572,602],[593,636],[616,669],[628,693],[634,694],[645,690],[660,692],[675,690],[689,682],[702,682],[714,689],[716,700],[710,714],[697,727],[683,740],[666,753],[647,765],[627,774],[610,774],[600,758],[595,744],[591,733],[588,721],[571,709],[549,690],[535,674],[516,655],[509,638],[493,620],[470,597],[449,570],[446,527],[443,503]];
const L=215,T=225,PW=145,PH=163;
const centerA:Point=[514,714],centerB:Point=[625,730];
const VA=[...A,centerA],VB=[...B,centerB];
const triangles:number[][]=[];
const outer=[1,2,3,4,5,6,7,8,9],inner=[0,38,37,36,35,34,33,31,28];
for(let i=0;i<outer.length-1;i++){
 const [a,b,c,d]=[inner[i],outer[i],outer[i+1],inner[i+1]];
 triangles.push([a,b,c]);
 for(let x=a;x>d;x--)triangles.push([x,c,x-1]);
 if(a===0)triangles.push([a,c,d]);
}
for(let i=9;i<28;i++)triangles.push([39,i,i+1]);
triangles.push([39,28,9]);
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const cross=(a:Point,b:Point,c:Point)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const phase=(f:number)=>Math.min(f,FRAMES-f);
const progress=(f:number)=>(1-Math.cos(2*Math.PI*f/FRAMES))/2;
function inside(poly:Point[],x:number,y:number){let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [a,b]=[poly[i],poly[j]];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;}
// Stance leg remains exact, including its inner contour below the hip seam.
const stance=[[452,430],[500,443],[527,446],[543,448],[570,445],[600,441],[625,435],[650,429],[680,425],[710,421],[780,420]];
function distance(poly:Point[],x:number,y:number){let best=Infinity;for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));best=Math.min(best,Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy));}return best;}
// The free arm is independently registered and remains from the left panel.
// Its inner edge descends distinctly right of the hip/thigh outline.
const freeArmEdge=[[450,535],[455,539],[460,543],[465,547],[470,551],[475,552],[480,553],[485,555],[490,558],[495,563],[500,568],[505,570],[510,571],[515,571],[520,573],[525,579],[528,584]];
function freeArm(x:number,y:number){if(y>=470&&y<=532&&x>=575)return true;if(y>528)return false;for(let i=1;i<freeArmEdge.length;i++)if(y<=freeArmEdge[i][0]){const a=freeArmEdge[i-1],b=freeArmEdge[i];return x>=lerp(a[1],b[1],(y-a[0])/(b[0]-a[0]))-2;}return false; }
function stanceEdge(y:number){for(let i=1;i<stance.length;i++)if(y<=stance[i][0]){const a=stance[i-1],b=stance[i];return lerp(a[1],b[1],(y-a[0])/(b[0]-a[0]));}return 420;}
function sample(s:Uint8ClampedArray,x:number,y:number,k:number){x=Math.max(0,Math.min(SW-1,x));y=Math.max(0,Math.min(SH-1,y));const xx=Math.floor(x),yy=Math.floor(y),u=x-xx,v=y-yy,rr=Math.min(SW-1,xx+1),bb=Math.min(SH-1,yy+1);return lerp(lerp(s[(yy*SW+xx)*4+k],s[(yy*SW+rr)*4+k],u),lerp(s[(bb*SW+xx)*4+k],s[(bb*SW+rr)*4+k],u),v);}
export async function createSingleLegReachMotionRenderer(canvas:HTMLCanvasElement,image:HTMLImageElement,signal?:AbortSignal):Promise<PreparedMotionRenderer>{
 if(signal?.aborted||image.naturalWidth!==1654||image.naturalHeight!==951||canvas.width!==W||canvas.height!==H)throw Error('Unexpected single-leg reach source');
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Motion canvas unavailable');
 const make=(w:number,h:number)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
 const raw=make(SW,SH),r=raw.getContext('2d',{willReadFrequently:true}),base=make(W,H),g=base.getContext('2d',{willReadFrequently:true});
 if(!r||!g)throw Error('Motion source unavailable');
 r.drawImage(image,0,0,SW,SH,0,0,SW,SH);const a=r.getImageData(0,0,SW,SH).data;
 r.clearRect(0,0,SW,SH);r.drawImage(image,SW,0,SW,SH,0,0,SW,SH);const b=r.getImageData(0,0,SW,SH).data;raw.width=raw.height=1;
 g.drawImage(image,SW,0,SW,SH,0,0,W,H);const authored=g.getImageData(L,T,PW,PH);g.clearRect(0,0,W,H);
 g.drawImage(image,0,0,SW,SH,0,0,W,H);const original=g.getImageData(L,T,PW,PH),clean=new ImageData(original.data.slice(),PW,PH);
 // Remove only the registered moving foreground. Where the authored end
 // panel reveals the original wall use its exact background/stance texture;
 // where both poses occlude it, sample adjacent source background in-row.
 for(let y=0;y<PH;y++)for(let x=0;x<PW;x++){
  const rx=(x+L+.5)/SX-.5,ry=(y+T+.5)/SY-.5,i=(y*PW+x)*4;
  // The moving outer hip contour begins at y452; keeping the old
  // outline until y461 leaves an attached spur on forward reach.
  if(ry<452||rx<=stanceEdge(ry)||freeArm(rx,ry)||(!inside(A,rx,ry)&&distance(A,rx,ry)>7))continue;
  const buried=inside(B,rx,ry)||distance(B,rx,ry)<5;
  for(let k=0;k<4;k++)clean.data[i+k]=sample(b,buried?735:rx,ry,k);
 }
 const cache=new Map<number,ImageData>();cache.set(0,original);
 const valid=(f:number)=>Number.isInteger(f)&&f>=0&&f<FRAMES&&!signal?.aborted;
 function prepare(f:number){
  if(!valid(f))return Promise.reject(Error('Reach frame unavailable'));
  const key=phase(f);if(cache.has(key))return Promise.resolve();
  const p=progress(key),P:Point[]=VA.map((v,i)=>[lerp(v[0],VB[i][0],p),lerp(v[1],VB[i][1],p)]);
  const frame=new ImageData(clean.data.slice(),PW,PH),dst=frame.data;
  for(const tri of triangles){
   const [i,j,k]=tri,[u,v,w]=[P[i],P[j],P[k]],area=cross(u,v,w);
   if(area<=1)return Promise.reject(Error('Reach mesh folded'));
   const loX=Math.max(0,Math.floor(Math.min(u[0],v[0],w[0])*SX-L-1)),hiX=Math.min(PW-1,Math.ceil(Math.max(u[0],v[0],w[0])*SX-L));
   const loY=Math.max(0,Math.floor(Math.min(u[1],v[1],w[1])*SY-T-1)),hiY=Math.min(PH-1,Math.ceil(Math.max(u[1],v[1],w[1])*SY-T));
   for(let y=loY;y<=hiY;y++)for(let x=loX;x<=hiX;x++){
    const rx=(x+L+.5)/SX-.5,ry=(y+T+.5)/SY-.5;if(rx<=stanceEdge(ry)||freeArm(rx,ry))continue;
    const z:Point=[rx,ry],l=cross(v,w,z)/area,m=cross(w,u,z)/area,n=1-l-m;
    if(l<-.000001||m<-.000001||n<-.000001)continue;
    const ax=l*VA[i][0]+m*VA[j][0]+n*VA[k][0],ay=l*VA[i][1]+m*VA[j][1]+n*VA[k][1];
    const bx=l*VB[i][0]+m*VB[j][0]+n*VB[k][0],by=l*VB[i][1]+m*VB[j][1]+n*VB[k][1];
    const at=(y*PW+x)*4;
    const qa=[0,1,2].map(k=>sample(a,ax,ay,k)),qb=[0,1,2].map(k=>sample(b,bx,by,k));
    // Both original textures are registered to one mesh; blend only after
    // that spatial correspondence so the stroke moves as a connected limb.
    const blend=p;
    const seam=Math.max(0,Math.min(1,(ry-452)/6));for(let k=0;k<3;k++)dst[at+k]=lerp(original.data[at+k],lerp(qa[k],qb[k],blend),seam);dst[at+3]=255;
   }
  }
  // A one-pixel seam between stance and moving thigh may briefly expose
  // background where BOTH original poses have garment pixels. Keep only
  // this narrow registered join continuous, not any actual gap between legs.
  const foreground=(d:Uint8ClampedArray,i:number)=>Math.min(d[i],d[i+1],d[i+2])<200;
  for(let pass=0;pass<2;pass++)for(let y=265-T;y<=281-T;y++)for(let x=222-L;x<=229-L;x++){
   const at=(y*PW+x)*4;
   if(foreground(dst,at)||!foreground(original.data,at))continue;
   if(![1,2].some(n=>foreground(dst,at-4*n))||![1,2].some(n=>foreground(dst,at+4*n)))continue;
   if(!foreground(authored.data,at))continue;
   for(let k=0;k<3;k++)dst[at+k]=lerp(original.data[at+k],authored.data[at+k],p);
   if(!foreground(dst,at))for(let k=0;k<3;k++)dst[at+k]=original.data[at+k];
  }
  cache.set(key,frame);return Promise.resolve();
 }
 function draw(f:number){if(!valid(f)||!cache.has(phase(f)))throw Error('Reach frame unavailable');ctx!.setTransform(1,0,0,1,0,0);ctx!.clearRect(0,0,W,H);ctx!.drawImage(base,0,0);ctx!.putImageData(cache.get(phase(f))!,L,T);ctx!.resetTransform();}
 signal?.addEventListener('abort',()=>{cache.clear();base.width=base.height=1},{once:true});
 return {prepare,draw,has:f=>valid(f)&&cache.has(phase(f))};
}
