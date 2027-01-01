import type { PreparedMotionRenderer } from './exerciseMotionRenderer';
type Point=readonly [number,number];
const SW=827,SH=951,W=414,H=475,SX=W/SW,SY=H/SH,N=40,DX=38;
const L=55,T=96,PW=177,PH=218;
// Main side-view source only. The alternate oblique image is never sampled.
// Register the second panel by -38 source px: torso correlation is 38, head
// 37 and feet/hips 39. The original first panel anchors all support pixels.
const A:Point[]=[[184,541],[207,535],[225,551],[227,570],[234,584],[231,570],[232,540],[237,510],[240,478],[240,465],[275,468],[275,478],[280,520],[285,561],[280,604],[263,624],[233,623],[207,615],[188,610],[167,598]];
const BR:Point[]=[[220,577],[225,552],[229,515],[238,492],[242,447],[242,425],[245,392],[249,356],[251,320],[250,305],[283,305],[285,320],[289,356],[300,389],[304,429],[303,451],[301,492],[302,528],[299,588],[298,605]];
const FA:Point[]=[[354,478],[353,471],[355,462],[355,453],[355,447],[356,442],[356,435],[395,438],[397,445],[398,453],[399,462],[400,470],[401,480],[402,486]];
const FBR:Point[]=[[342,475],[352,450],[359,425],[367,400],[373,350],[379,320],[386,285],[427,285],[429,320],[431,350],[430,400],[426,425],[424,450],[421,478]];
const B:Point[]=BR.map(([x,y])=>[x-DX,y]),FB:Point[]=FBR.map(([x,y])=>[x-DX,y]);
const mesh=(X:Point[])=>{const n=X.length/2,t:number[][]=[];for(let i=0;i<n-1;i++)t.push([i,i+1,2*n-1-i],[i+1,2*n-2-i,2*n-1-i]);return t};
// Match the actual source cuff arc at both ends before mapping the skin.
// The curved cuff remains one shared seam, so no skin wedge can protrude into
// the shirt as the bent elbow straightens. Six cross-section points preserve
// the curved original contour rather than rotating a rectangular sleeve.
const line=(a:Point,b:Point):Point[]=>Array.from({length:6},(_,i)=>[a[0]+(b[0]-a[0])*i/5,a[1]+(b[1]-a[1])*i/5]);
const arcA:Point[]=[[230,550],[215,559],[208,572],[207,585],[211,598],[224,611]],arcB:Point[]=[[230,505],[242,506],[254,514],[266,518],[284,519],[301,511]];
const SA=[arcA,line([232,570],[233,620]),line([234,584],[251,624]),line([231,570],[278,611]),line([232,540],[285,570]),line([234,510],[279,515]),line([235,478],[278,478]),line([240,465],[275,468])];
const SBR=[arcB,line([242,480],[298,500]),line([247,452],[299,461]),line([245,430],[299,440]),line([245,400],[301,399]),line([254,356],[292,350]),line([257,320],[286,320]),line([250,305],[283,305])];
const CLA=[line([184,541],[167,598]),line([200,534],[185,607]),arcA],CLBR=[line([220,577],[298,605]),line([219,552],[299,588]),arcB];
const SB=SBR.map(row=>row.map(([x,y]):Point=>[x-DX,y]));SB[6]=line([218,319],[253,319]);SB[7]=line([218,305],[253,305]);
const CLB=CLBR.map(row=>row.map(([x,y]):Point=>[x-DX,y]));
const gridMesh=(rows:Point[][])=>{const t:number[][]=[];for(let y=0;y<rows.length-1;y++)for(let i=0;i<5;i++){const a=y*6+i,b=(y+1)*6+i,c=a+1,d=b+1;t.push([a,b,c],[b,d,c]);}return t;};
const ST=gridMesh(SA),CT=gridMesh(CLA);
const MT=mesh(A),FT=mesh(FA);
// The original rigid grip has a wrist offset a few source pixels different from
// the second drawing; register the exposed wrist seam to the unchanged grip.
B[8]=[218,319];B[9]=[218,305];B[10]=[253,305];B[11]=[253,319];
FB[5]=[348,291];FB[6]=[348,284];FB[7]=[387,287];FB[8]=[389,294];
// Visible original metal and the grip are not stretched as an arm segment.
// Each dumbbell retains a rigid translated/slightly rotated metal layer; the
// exact source hand texture follows its registered bar with the arm mesh.
const nearWeight={pivot:[257,438] as Point,shift:[-23,-160] as Point,angle:-3*Math.PI/180,outline:[[182,405],[213,405],[234,413],[252,402],[280,396],[303,399],[310,415],[311,444],[303,462],[284,468],[276,475],[275,481],[238,481],[237,476],[217,481],[199,477],[185,466],[181,444]] as Point[]};
const farWeight={pivot:[379,397] as Point,shift:[-8,-151] as Point,angle:0,outline:[[304,369],[329,365],[347,368],[365,361],[392,360],[415,363],[431,379],[434,408],[424,427],[408,438],[400,441],[397,449],[356,449],[355,441],[337,443],[318,440],[306,427],[302,405]] as Point[]};
type Weight=typeof nearWeight|typeof farWeight;
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const cross=(a:Point,b:Point,c:Point)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const phase=(f:number)=>Math.min(f,N-f),progress=(f:number)=>(1-Math.cos(2*Math.PI*f/N))/2;
function inside(poly:Point[],x:number,y:number){let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [a,b]=[poly[i],poly[j]];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;}
function distance(poly:Point[],x:number,y:number){let best=Infinity;for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));best=Math.min(best,Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy));}return best;}
function sample(s:Uint8ClampedArray,x:number,y:number,k:number){x=Math.max(0,Math.min(SW-1,x));y=Math.max(0,Math.min(SH-1,y));const xx=Math.floor(x),yy=Math.floor(y),u=x-xx,v=y-yy,rr=Math.min(SW-1,xx+1),bb=Math.min(SH-1,yy+1);return lerp(lerp(s[(yy*SW+xx)*4+k],s[(yy*SW+rr)*4+k],u),lerp(s[(bb*SW+xx)*4+k],s[(bb*SW+rr)*4+k],u),v);}
const inBox=(b:readonly number[],x:number,y:number)=>x>=b[0]&&x<=b[2]&&y>=b[1]&&y<=b[3];
const weightArea=(q:Weight,x:number,y:number)=>inside(q.outline,x,y)||distance(q.outline,x,y)<3;
const isOldWeight=(x:number,y:number)=>weightArea(nearWeight,x,y)||weightArea(farWeight,x,y);
const torsoTop=(x:number)=>x<280?lerp(510,473,(x-190)/90):x<350?lerp(473,479,(x-280)/70):lerp(479,490,(x-350)/80);
const body=(x:number,y:number)=>x>175&&y>=torsoTop(x)&&y<620;
const white=(s:Uint8ClampedArray,k:number)=>sample(s,450,180,k);
export async function createBenchPressMotionRenderer(canvas:HTMLCanvasElement,image:HTMLImageElement,signal?:AbortSignal):Promise<PreparedMotionRenderer>{
 if(signal?.aborted||image.naturalWidth!==1654||image.naturalHeight!==951||canvas.width!==W||canvas.height!==H)throw Error('Unexpected bench press source');const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
 const make=(w:number,h:number)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};const raw=make(SW,SH),r=raw.getContext('2d',{willReadFrequently:true}),base=make(W,H),g=base.getContext('2d',{willReadFrequently:true});if(!r||!g)throw Error('Source unavailable');
 r.drawImage(image,0,0,SW,SH,0,0,SW,SH);const a=r.getImageData(0,0,SW,SH).data;r.clearRect(0,0,SW,SH);r.drawImage(image,SW,0,SW,SH,0,0,SW,SH);const b=r.getImageData(0,0,SW,SH).data;raw.width=raw.height=1;g.drawImage(image,0,0,SW,SH,0,0,W,H);
 const original=g.getImageData(L,T,PW,PH),clean=new ImageData(original.data.slice(),PW,PH);
 // Only remove source-obscured arm/metal pixels. Where the pulled panel
 // reveals the bench, head or torso use that exact registered source texture;
 // otherwise sample nearby original background or shirt under the moving arm.
 for(let y=0;y<PH;y++)for(let x=0;x<PW;x++){
  const rx=(x+L+.5)/SX-.5,ry=(y+T+.5)/SY-.5,at=(y*PW+x)*4;
  const oldNear=inside(A,rx,ry)||distance(A,rx,ry)<10||(rx>=175&&rx<=231&&ry>=548&&ry<=610),oldFar=(inside(FA,rx,ry)||distance(FA,rx,ry)<6)&&ry<torsoTop(rx)+1,oldWeight=isOldWeight(rx,ry);
  if(!oldNear&&!oldFar&&!oldWeight)continue;
  if(rx<205&&ry>=485&&ry<545)continue;
  if(rx<175&&ry<540&&!oldWeight)continue;
  const occupied=(inside(B,rx,ry)||distance(B,rx,ry)<5||inside(FB,rx,ry)||distance(FB,rx,ry)<5);
  const nearTargetWeight=rx>158&&rx<296&&ry>=230&&ry<=321,farTargetWeight=rx>295&&rx<432&&ry>=205&&ry<=292;
  for(let k=0;k<4;k++){
   let v;if(oldWeight&&ry<440)v=white(a,k);
   else if(!occupied&&!nearTargetWeight&&!farTargetWeight)v=sample(b,rx+DX,ry,k);
   else if(body(rx,ry))v=sample(a,315,Math.min(610,Math.max(510,ry)),k);
   else if(ry>=615&&rx<320)v=sample(a,rx,630,k);
   else v=white(a,k);
   clean.data[at+k]=v;
  }
 }
 // Keep only the connected original grip/metal assembly. The two source
 // weights nearly touch at the start; do not carry a neighboring plate's
 // tiny source edge fragment when the rigid assemblies separate.
 function assemblyMask(q:Weight){const x0=Math.floor(Math.min(...q.outline.map(v=>v[0]))),y0=Math.floor(Math.min(...q.outline.map(v=>v[1]))),w=Math.ceil(Math.max(...q.outline.map(v=>v[0])))-x0+1,h=Math.ceil(Math.max(...q.outline.map(v=>v[1])))-y0+1,mask=new Uint8Array(w*h),seen=new Uint8Array(w*h);let best:number[]=[];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const rx=x+x0,ry=y+y0;if(!inside(q.outline,rx,ry))continue;const i=(ry*SW+rx)*4,lo=Math.min(a[i],a[i+1],a[i+2]);mask[y*w+x]=Math.round(Math.max(0,Math.min(1,(246-lo)/18))*255);}
  for(let i=0;i<mask.length;i++){if(!mask[i]||seen[i])continue;seen[i]=1;const list=[i];for(let j=0;j<list.length;j++){const z=list[j],x=z%w,y=Math.floor(z/w);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const u=x+dx,v=y+dy,k=v*w+u;if(u>=0&&v>=0&&u<w&&v<h&&mask[k]&&!seen[k]){seen[k]=1;list.push(k)}}}if(list.length>best.length)best=list;}
  const keep=new Uint8Array(mask.length);for(const i of best)keep[i]=mask[i];return {x0,y0,w,h,keep};
 }
 const masks=new Map([[nearWeight,assemblyMask(nearWeight)],[farWeight,assemblyMask(farWeight)]]);
 function alphaAt(q:Weight,x:number,y:number){const m=masks.get(q)!;x-=m.x0;y-=m.y0;const xx=Math.floor(x),yy=Math.floor(y),u=x-xx,v=y-yy;const at=(a:number,b:number)=>a>=0&&b>=0&&a<m.w&&b<m.h?m.keep[b*m.w+a]/255:0;return lerp(lerp(at(xx,yy),at(xx+1,yy),u),lerp(at(xx,yy+1),at(xx+1,yy+1),u),v);}
 const cache=new Map<number,ImageData>();cache.set(0,original);const valid=(f:number)=>Number.isInteger(f)&&f>=0&&f<N&&!signal?.aborted;
 function prepare(f:number){if(!valid(f))return Promise.reject(Error('Bench frame unavailable'));const key=phase(f);if(cache.has(key))return Promise.resolve();const p=progress(key),frame=new ImageData(clean.data.slice(),PW,PH),dst=frame.data;
  function weight(q:Weight){const [cx,cy]=q.pivot,dx=q.shift[0]*p,dy=q.shift[1]*p,theta=q.angle*p,cs=Math.cos(theta),sn=Math.sin(theta);for(let y=0;y<PH;y++)for(let x=0;x<PW;x++){
   const rx=(x+L+.5)/SX-.5-cx-dx,ry=(y+T+.5)/SY-.5-cy-dy,ax=cx+cs*rx+sn*ry,ay=cy-sn*rx+cs*ry;
   if(!inside(q.outline,ax,ay))continue;
   const rgb=[0,1,2].map(k=>sample(a,ax,ay,k)),alpha=alphaAt(q,ax,ay);if(alpha<=0)continue;
   const at=(y*PW+x)*4;for(let k=0;k<3;k++)dst[at+k]=lerp(dst[at+k],rgb[k],alpha);dst[at+3]=255;
  }}
  const centerA=[0,1,2].map(k=>sample(a,253,514,k)),centerB=[0,1,2].map(k=>sample(b,273,406,k));
  function arm(X:Point[],Y:Point[],YR:Point[],triangles:number[][],far:boolean,kind?:'skin'|'sleeve'){const P:Point[]=X.map((q,i)=>[lerp(q[0],Y[i][0],p),lerp(q[1],Y[i][1],p)]);
   for(const tri of triangles){const [i,j,k]=tri,[u,v,w]=[P[i],P[j],P[k]],area=cross(u,v,w);if(area<=.001)throw Error('Bench mesh folded '+JSON.stringify({kind,far,tri,area,p}));
    const loX=Math.max(0,Math.floor(Math.min(u[0],v[0],w[0])*SX-L-1)),hiX=Math.min(PW-1,Math.ceil(Math.max(u[0],v[0],w[0])*SX-L));const loY=Math.max(0,Math.floor(Math.min(u[1],v[1],w[1])*SY-T-1)),hiY=Math.min(PH-1,Math.ceil(Math.max(u[1],v[1],w[1])*SY-T));
    for(let y=loY;y<=hiY;y++)for(let x=loX;x<=hiX;x++){
     const rx=(x+L+.5)/SX-.5,ry=(y+T+.5)/SY-.5,z:Point=[rx,ry];if(far&&ry>=torsoTop(rx)+1||!far&&rx<175&&ry<540)continue;
     const l=cross(v,w,z)/area,m=cross(w,u,z)/area,n=1-l-m;if(l<-.000001||m<-.000001||n<-.000001)continue;
     const ax=l*X[i][0]+m*X[j][0]+n*X[k][0],ay=l*X[i][1]+m*X[j][1]+n*X[k][1],bx=l*YR[i][0]+m*YR[j][0]+n*YR[k][0],by=l*YR[i][1]+m*YR[j][1]+n*YR[k][1];
     const qa=[0,1,2].map(k=>sample(a,ax,ay,k)),qb=[0,1,2].map(k=>sample(b,bx,by,k));

     const at=(y*PW+x)*4,skin=(v:number[])=>v[0]>v[1]+14&&v[1]>v[2]+10&&v[0]>205&&v[1]>146&&v[2]>114;
     let blend=far?1:Math.max(0,Math.min(1,(p-.35)/.45));
     if(kind==='skin'){
       // Texture is source-derived but interior pixels never carry a second
       // displaced ink contour. Preserve skin shading, not double outlines.
       const ca=skin(qa)?qa:centerA,cb=skin(qb)?qb:centerB;
       for(let k=0;k<3;k++)dst[at+k]=lerp(ca[k],cb[k],p);
     }else if(!far&&kind==='sleeve'){
       const aInk=Math.min(...qa)<100,bInk=Math.min(...qb)<100;
       const mix=aInk!==bInk?(p<.58?0:1):blend;
       for(let k=0;k<3;k++)dst[at+k]=lerp(qa[k],qb[k],mix);
     }else for(let k=0;k<3;k++)dst[at+k]=lerp(qa[k],qb[k],blend);
     dst[at+3]=255;
    }
   }
  }
  try{arm(FA,FB,FBR,FT,true);weight(farWeight);arm(CLA.flat(),CLB.flat(),CLBR.flat(),CT,false,'sleeve');arm(SA.flat(),SB.flat(),SBR.flat(),ST,false,'skin');
   // Register a single smooth ink contour to the same source control rails.
   // Use the arc itself for the cuff boundary and one line on each skin edge.
   const rows=SA.map((row,i)=>row.map((q,j):Point=>[lerp(q[0],SB[i][j][0],p)*SX-L,lerp(q[1],SB[i][j][1],p)*SY-T]));
   const edge=[...rows.map(r=>r[0]),...rows.slice().reverse().map(r=>r[5]),...rows[0].slice(1,5).reverse()];
   const ink=make(PW,PH),ig=ink.getContext('2d')!;
   ig.putImageData(frame,0,0);ig.beginPath();
   const mid=(u:Point,v:Point):Point=>[(u[0]+v[0])/2,(u[1]+v[1])/2];
   const start=mid(edge[edge.length-1],edge[0]);ig.moveTo(...start);
   for(let i=0;i<edge.length;i++)ig.quadraticCurveTo(...edge[i],...mid(edge[i],edge[(i+1)%edge.length]));
   ig.closePath();ig.strokeStyle='#302c2a';ig.lineWidth=1.8;ig.lineJoin='round';ig.stroke();
   dst.set(ig.getImageData(0,0,PW,PH).data);

   weight(nearWeight);
   // Connect the source torso outline where the moving far sleeve
   // exposes the registered first-panel shirt. Measurements are in the
   // decoded 414×475 canvas, outside the moving arm and equipment.
   const roots:Point[]=[[125,239],[136,238],[148,237],[162,235.8],[173,236.8],[181,238],[191,240],[201,242],[210,244]];
   for(let x=125;x<=210;x++){
    const k=roots.findIndex((q,i)=>i>0&&x<=q[0]),u=roots[k-1],v=roots[k],top=lerp(u[1],v[1],(x-u[0])/(v[0]-u[0]));
    for(let y=Math.round(top);y<=246;y++){
     const at=((y-T)*PW+x-L)*4;
     if(Math.min(dst[at],dst[at+1],dst[at+2])<220)continue;
     // Ink then original shirt fill, never synthesizing a pale gap.
     for(let c=0;c<3;c++)dst[at+c]=y<=top+1.5?sample(a,312,474,c):sample(a,312,512,c);
     dst[at+3]=255;
    }
   }

  }catch(e){return Promise.reject(e);}
  // Exposed fixed head/neck and bench pixels remain byte-identical even
  // when the two original panels differ by their raster registration.
  for(let y=0;y<PH;y++)for(let x=0;x<PW;x++)if((x+L<88&&y+T>=217&&y+T<283)||y+T>=313){const at=(y*PW+x)*4;dst.set(original.data.subarray(at,at+4),at);}

  for(let y=263;y<=270;y++)for(let x=90;x<=96;x++){
   const at=((y-T)*PW+x-L)*4;dst.set(original.data.subarray(at,at+4),at);
  }
  cache.set(key,frame);return Promise.resolve();
 }
 function draw(f:number){if(!valid(f)||!cache.has(phase(f)))throw Error('Bench frame unavailable');ctx!.setTransform(1,0,0,1,0,0);ctx!.clearRect(0,0,W,H);ctx!.drawImage(base,0,0);ctx!.putImageData(cache.get(phase(f))!,L,T);ctx!.resetTransform();}
 signal?.addEventListener('abort',()=>{cache.clear();base.width=base.height=1},{once:true});return {prepare,draw,has:f=>valid(f)&&cache.has(phase(f))};
}
