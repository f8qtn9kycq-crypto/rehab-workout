import type { PreparedMotionRenderer } from './exerciseMotionRenderer';
type Point=readonly [number,number];
const SW=887,SH=887,W=444,H=443,SX=W/SW,SY=H/SH,N=40;
// Approved source panel landmarks: shoulder/sleeve, elbow, forearm, wrist,
// gripping fingers, D-handle and cable connector. Registration of the second
// source uses its measured +3px correction to keep the machine/seat anchored.
const A:Point[]=[[191,344],[229,347],[252,360],[286,378],[303,392],[319,398],[339,410],[378,425],[405,440],[430,452],[444,458],[460,447],[485,448],[507,458],[523,478],[523,495],[507,513],[490,522],[463,524],[447,509],[421,505],[394,500],[366,493],[338,484],[294,466],[258,454],[233,445],[208,427],[187,410],[164,400]];
const BR:Point[]=[[191,344],[215,374],[220,402],[201,446],[194,454],[181,461],[176,464],[200,465],[224,472],[250,475],[276,460],[285,447],[313,448],[332,458],[351,479],[351,496],[332,517],[317,529],[288,530],[279,518],[237,517],[198,518],[156,517],[121,506],[118,477],[124,446],[132,421],[139,399],[146,379],[144,375]];
const B:Point[]=BR.map(([x,y])=>[x+3,y]);
const n=A.length/2,triangles:number[][]=[];
const mid=(a:Point,b:Point,t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
// The far arm is visible in the extended source and largely occluded in the
// pulled source. An interior strip maps its source seam continuously into
// the near-arm upper contour rather than crossfading two independent arms.
for(let i=0;i<n;i++){const ta=i<2?.4:i<=10?.17:.5,tb=i<2?.4:i<=10?.065:.5;A.push(mid(A[i],A[2*n-1-i],ta));B.push(mid(B[i],B[2*n-1-i],tb));BR.push(mid(BR[i],BR[2*n-1-i],tb));}
for(let i=0;i<n-1;i++){const a=i,b=i+1,c=2*n+i,d=2*n+i+1,e=2*n-1-i,f=2*n-2-i;triangles.push([a,b,c],[b,d,c],[c,d,e],[d,f,e]);}
const outlineA=A.slice(0,2*n),outlineB=B.slice(0,2*n);
const armBox=[50,171,278,96] as const,stackBox=[346,157,38,94] as const;
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const cross=(a:Point,b:Point,c:Point)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const phase=(f:number)=>Math.min(f,N-f),progress=(f:number)=>(1-Math.cos(2*Math.PI*f/N))/2;
function inside(poly:Point[],x:number,y:number){let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [a,b]=[poly[i],poly[j]];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;}
function distance(poly:Point[],x:number,y:number){let best=Infinity;for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));best=Math.min(best,Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy));}return best;}
function sample(s:Uint8ClampedArray,x:number,y:number,k:number){x=Math.max(0,Math.min(SW-1,x));y=Math.max(0,Math.min(SH-1,y));const xx=Math.floor(x),yy=Math.floor(y),u=x-xx,v=y-yy,rr=Math.min(SW-1,xx+1),bb=Math.min(SH-1,yy+1);return lerp(lerp(s[(yy*SW+xx)*4+k],s[(yy*SW+rr)*4+k],u),lerp(s[(bb*SW+xx)*4+k],s[(bb*SW+rr)*4+k],u),v);}
const isStack=(x:number,y:number)=>(y>=361&&y<=499&&x>=697&&x<=764)||(y>=334&&y<363&&x>=713&&x<=745);
const torso=(x:number,y:number)=>x>=153&&x<=((y<405)?lerp(255,286,(y-345)/60):276)&&y>=342&&y<=533;
export async function createSeatedRowMotionRenderer(canvas:HTMLCanvasElement,image:HTMLImageElement,signal?:AbortSignal):Promise<PreparedMotionRenderer>{
 if(signal?.aborted||image.naturalWidth!==1774||image.naturalHeight!==887||canvas.width!==W||canvas.height!==H)throw Error('Unexpected seated row source');
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Motion canvas unavailable');
 const make=(w:number,h:number)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
 const raw=make(SW,SH),r=raw.getContext('2d',{willReadFrequently:true}),base=make(W,H),g=base.getContext('2d',{willReadFrequently:true});if(!r||!g)throw Error('Source unavailable');
 r.drawImage(image,0,0,SW,SH,0,0,SW,SH);const a=r.getImageData(0,0,SW,SH).data;r.clearRect(0,0,SW,SH);r.drawImage(image,SW,0,SW,SH,0,0,SW,SH);const b=r.getImageData(0,0,SW,SH).data;raw.width=raw.height=1;
 g.drawImage(image,0,0,SW,SH,0,0,W,H);
 const [L,T,PW,PH]=armBox,[SL,ST,SPW,SPH]=stackBox;
 const original=g.getImageData(...armBox),originalStack=g.getImageData(...stackBox),clean=new ImageData(original.data.slice(),PW,PH);
 // Reveal exact registered end-panel torso where it is uncovered. In the
 // overlapping old/new arm silhouette, only currently occluded shirt/background
 // is sampled; the fixed neckline/back/waist/seat are not moved.
 for(let y=0;y<PH;y++)for(let x=0;x<PW;x++){
  const rx=(x+L+.5)/SX-.5,ry=(y+T+.5)/SY-.5,i=(y*PW+x)*4;
  if(rx>=648||ry<345||ry>529||ry>=505&&rx<=257)continue;
  const oldArm=inside(outlineA,rx,ry)||distance(outlineA,rx,ry)<7,oldCable=rx>=515&&ry>=481&&ry<=501;
  const chestReveal=rx>=225&&rx<=305&&ry>=345&&ry<=454;
  if(!oldArm&&!oldCable&&!chestReveal)continue;
  if(rx<166&&ry<430)continue; // unchanged back and shoulder root
  const newArm=inside(outlineB,rx,ry)||distance(outlineB,rx,ry)<4;
  for(let k=0;k<4;k++){
   let v;
   if(rx>=245&&rx<=310&&ry>=395&&ry<=480){
    // The registered pulled-panel shirt front is visible through y445.
    // Carry that exact outlined profile down to the extended panel's
    // visible lower torso, never sample the pulled grip over the shirt.
    const t=Math.max(0,Math.min(1,(ry-445)/20));
    v=ry<=465?sample(b,rx-3+6*t,Math.min(445,ry),k):sample(a,rx,Math.max(480,ry),k);
   }
   else if(!newArm&&rx<306)v=sample(b,rx-3,ry,k);
   else if(torso(rx,ry))v=sample(a,166,Math.min(528,Math.max(447,ry)),k);
   else v=sample(a,607,360,k);
   const seam=ry<370?Math.max(0,Math.min(1,(ry-345)/25)):1;
   clean.data[i+k]=lerp(original.data[i+k],v,seam);
  }
 }
 const cache=new Map<number,{arm:ImageData,stack:ImageData}>();cache.set(0,{arm:original,stack:originalStack});
 const valid=(f:number)=>Number.isInteger(f)&&f>=0&&f<N&&!signal?.aborted;
 function prepare(f:number){if(!valid(f))return Promise.reject(Error('Row frame unavailable'));const key=phase(f);if(cache.has(key))return Promise.resolve();const p=progress(key),P:Point[]=A.map((q,i)=>[lerp(q[0],B[i][0],p),lerp(q[1],B[i][1],p)]);
  const frame=new ImageData(clean.data.slice(),PW,PH),dst=frame.data,stack=new ImageData(originalStack.data.slice(),SPW,SPH);
  // Cable uses the exact original texture, stretched from the moving connector
  // to the unmoved pulley. The cable terminates under both original joints.
  const start=lerp(519,351,p),end=650,startY=lerp(488,490,p),endY=493;
  for(let y=0;y<PH;y++)for(let x=0;x<PW;x++){
   const rx=(x+L+.5)/SX-.5,ry=(y+T+.5)/SY-.5;
   if(rx<start-2||rx>=649)continue;
   const t=(rx-start)/(end-start),newY=lerp(startY,endY,t),oldY=lerp(488,493,t),dy=ry-newY;
   if(Math.abs(dy)>4)continue;
   const i=(y*PW+x)*4;for(let k=0;k<4;k++)dst[i+k]=sample(a,lerp(519,650,t),oldY+dy,k);
  }
  for(let ti=0;ti<triangles.length;ti++){const tri=triangles[ti],[i,j,k]=tri,[u,v,w]=[P[i],P[j],P[k]],area=cross(u,v,w);if(area<=1)return Promise.reject(Error('Seated row mesh folded'));
   const loX=Math.max(0,Math.floor(Math.min(u[0],v[0],w[0])*SX-L-1)),hiX=Math.min(PW-1,Math.ceil(Math.max(u[0],v[0],w[0])*SX-L));
   const loY=Math.max(0,Math.floor(Math.min(u[1],v[1],w[1])*SY-T-1)),hiY=Math.min(PH-1,Math.ceil(Math.max(u[1],v[1],w[1])*SY-T));
   for(let y=loY;y<=hiY;y++)for(let x=loX;x<=hiX;x++){
    const rx=(x+L+.5)/SX-.5,ry=(y+T+.5)/SY-.5,z:Point=[rx,ry],l=cross(v,w,z)/area,m=cross(w,u,z)/area,n=1-l-m;if(l<-.000001||m<-.000001||n<-.000001)continue;
    const ax=l*A[i][0]+m*A[j][0]+n*A[k][0],ay=l*A[i][1]+m*A[j][1]+n*A[k][1];const bx=l*BR[i][0]+m*BR[j][0]+n*BR[k][0],by=l*BR[i][1]+m*BR[j][1]+n*BR[k][1];
    const at=(y*PW+x)*4,seam=ry<367?Math.max(0,Math.min(1,(ry-344)/23)):1;
    const qa=[0,1,2].map(c=>sample(a,ax,ay,c)),qb=[0,1,2].map(c=>sample(b,bx,by,c));
    // Use one registered sleeve and grip texture at a time; blending those
    // contours produces a second cuff. Only the far-arm upper strip is
    // gradually occluded as it moves behind the near arm.
    const seg=Math.floor(ti/4),q=Math.max(0,Math.min(1,(p-.28)/.48)),blend=(seg<5||seg>=10||ti%4>=2)?(key<12?0:1):q*q*(3-2*q);
    const colour=qa.map((v,c)=>lerp(v,qb[c],blend));
    // Background in an occluded source triangle is transparent, not a white
    // cut-out over the registered shirt. Preserve its underlying exact stroke.
    if(rx>=245&&rx<=289&&ry>=395&&ry<=480&&Math.min(...colour)>215&&Math.min(dst[at],dst[at+1],dst[at+2])<215)continue;
    for(let c=0;c<3;c++)dst[at+c]=lerp(original.data[at+c],colour[c],seam);dst[at+3]=255;
   }
  }
  // Use the exact registered endpoint only when its pose is actually reached.
  // Blending an unregistered endpoint into intermediate poses creates a
  // second attached elbow/cuff contour. Keep the continuous mesh until then.
  if(key===N/2)for(let y=0;y<PH;y++)for(let x=0;x<PW;x++){
   const rx=(x+L+.5)/SX-.5,ry=(y+T+.5)/SY-.5;
   if(ry<345||ry>529||rx>=360||rx<110||rx<=166&&!inside(outlineB,rx,ry))continue;
   if(rx<=166&&ry<430||ry>=525&&rx<=260)continue;
   const region=inside(outlineB,rx,ry)||distance(outlineB,rx,ry)<6||inside(outlineA,rx,ry)||distance(outlineA,rx,ry)<6||rx>=225&&rx<=305&&ry<=454;
   if(!region)continue;
   const at=(y*PW+x)*4,seam=Math.max(0,Math.min(1,(ry-345)/18));
   for(let k=0;k<3;k++)dst[at+k]=lerp(dst[at+k],sample(b,rx-3,ry,k),seam);
  }
  // Exactly the seven selected top plates + selector pin rise together by the
  // source-authored 14px. Lower plates and frame never move. The exposed gap
  // uses the original end-panel gap, not an invented cable/rod or weight.
  const rise=14*p;
  for(let y=0;y<SPH;y++)for(let x=0;x<SPW;x++){
   const rx=(x+SL+.5)/SX-.5,ry=(y+ST+.5)/SY-.5,at=(y*SPW+x)*4;if(ry>499.5||rx<697||rx>764)continue;
   const lifted=isStack(rx,ry+rise),old=isStack(rx,ry);
   if(!lifted&&!old)continue;
   for(let k=0;k<4;k++)stack.data[at+k]=lifted?sample(a,rx,ry+rise,k):ry>480?sample(b,rx-3,493,k):sample(a,rx,315,k);
  }
  cache.set(key,{arm:frame,stack});return Promise.resolve();
 }
 function draw(f:number){if(!valid(f)||!cache.has(phase(f)))throw Error('Row frame unavailable');const frame=cache.get(phase(f))!;ctx!.setTransform(1,0,0,1,0,0);ctx!.clearRect(0,0,W,H);ctx!.drawImage(base,0,0);ctx!.putImageData(frame.arm,L,T);ctx!.putImageData(frame.stack,SL,ST);ctx!.resetTransform();}
 signal?.addEventListener('abort',()=>{cache.clear();base.width=base.height=1},{once:true});return {prepare,draw,has:f=>valid(f)&&cache.has(phase(f))};
}
