import type {PreparedMotionRenderer} from './exerciseMotionRenderer';
type P=readonly [number,number];
const S=550,W=444,N=40,scale=W/S,L=190,T=185,PW=243,PH=138;
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const lerp=(a:P,b:P,t:number):P=>[mix(a[0],b[0],t),mix(a[1],b[1],t)];
const HIP:P=[258,331],AANK:P=[483,363],BANK:P=[483,299];
const AANGLE=Math.atan2(AANK[1]-HIP[1],AANK[0]-HIP[0]),BANGLE=Math.atan2(BANK[1]-HIP[1],BANK[0]-HIP[0]),R=Math.hypot(AANK[0]-HIP[0],AANK[1]-HIP[1]);
const rotate=(p:P,at:P,angle:number):P=>{const x=p[0]-at[0],y=p[1]-at[1],c=Math.cos(angle),s=Math.sin(angle);return[at[0]+c*x-s*y,at[1]+s*x+c*y];};
const translate=(p:P,a:P,b:P):P=>[p[0]+b[0]-a[0],p[1]+b[1]-a[1]];
// Source registration landmarks at 550x550 per panel. The near bent leg
// and its sole remain in the exact first source along with the pelvis,
// hand, trunk and floor. The far leg is the only moving limb.
const near:P[]=[[236,318],[247,307],[279,264],[300,241],[315,232],[327,233],[339,242],[347,263],[353,299],[360,335],[360,340],[362,347],[364,350],[366,349],[370,351],[375,356],[381,360],[389,365],[396,368],[405,370],[410,373],[412,378],[413,384],[409,388],[402,390],[390,392],[375,393],[350,391],[339,391],[333,389],[331,386],[330,381],[332,373],[333,365],[335,360],[338,358],[336,351],[334,345],[331,344],[326,333],[325,321],[319,306],[315,295],[311,312],[301,336],[289,356],[279,372],[238,373]];
const hand:P[]=[[220,365],[253,367],[276,370],[287,375],[298,384],[297,389],[289,393],[264,395],[220,392]];
const legA:P[]=[[245,329],[283,331],[301,333],[341,337],[375,341],[410,345],[451,348],[472,348],[473,378],[421,379],[366,380],[324,380],[279,379],[245,370]];
const legB:P[]=[[245,333],[274,324],[305,317],[339,311],[370,304],[410,295],[450,286],[471,282],[478,314],[450,320],[409,331],[369,342],[327,355],[279,374],[245,371]];
const shoeA:P[]=[[469,348],[481,346],[485,340],[498,331],[507,320],[512,312],[518,310],[524,311],[530,318],[531,332],[528,345],[523,357],[517,372],[512,381],[505,383],[491,381],[483,376],[476,379],[470,378]];
const shoeB:P[]=[[468,283],[480,280],[485,274],[498,265],[510,256],[519,249],[525,247],[530,250],[532,261],[530,274],[524,289],[517,302],[510,315],[503,320],[494,320],[486,316],[478,312],[470,314]];
// Continuous corresponding trouser cross sections, including the concealed
// upper part behind the fixed bent leg. Matching endpoints prevent a double
// contour when the two original drawings have small width differences.
const line=(a:P,b:P)=>Array.from({length:6},(_,i)=>lerp(a,b,i/5));
const stripsA=[line([244,328],[244,371]),line([280,331],[279,377]),line([301,333],[300,378]),line([334,336],[333,379]),line([360,339],[360,380]),line([396,343],[395,380]),line([431,346],[430,379]),line([471,348],[471,378])];
const stripsB=[line([244,330],[244,371]),line([280,324],[279,373]),line([301,318],[300,365]),line([333,311],[333,353]),line([360,304],[360,344]),line([396,297],[396,333]),line([431,289],[432,322]),line([470,282],[478,311])];
const tris:number[][]=[];for(let row=0;row<stripsA.length-1;row++)for(let i=0;i<5;i++){const a=row*6+i,b=(row+1)*6+i,c=a+1,d=b+1;tris.push([a,b,c],[b,d,c]);}
const cross=(a:P,b:P,c:P)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function inside(poly:P[],x:number,y:number){let h=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])h=!h}return h;}
function distance(poly:P[],x:number,y:number){let d=Infinity;for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));d=Math.min(d,Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy));}return d;}
// Complete approved near shoe outline; include tongue, toe, sole and its
// antialias margin, not just the ankle/sole contact. The near leg/hand are
// always rendered from source A, and source shoe edges never texture the far leg.
const nearShoe:P[]=[[330,381],[332,373],[333,365],[335,360],[338,358],[343,362],[350,365],[357,363],[362,359],[364,352],[366,349],[370,351],[375,356],[381,360],[389,365],[396,368],[405,370],[410,373],[412,378],[413,384],[409,388],[402,390],[390,392],[375,393],[350,391],[339,391],[333,389],[331,386]];
const fixed=(x:number,y:number)=>x<239||inside(near,x,y)||inside(hand,x,y);
const nearShoeExcluded=(x:number,y:number)=>inside(nearShoe,x,y)||distance(nearShoe,x,y)<=1.8;
function sample(data:Uint8ClampedArray,x:number,y:number,k:number){x=Math.max(0,Math.min(S-1,x));y=Math.max(0,Math.min(S-1,y));const xx=Math.floor(x),yy=Math.floor(y),u=x-xx,v=y-yy,r=Math.min(S-1,xx+1),b=Math.min(S-1,yy+1);return mix(mix(data[(yy*S+xx)*4+k],data[(yy*S+r)*4+k],u),mix(data[(b*S+xx)*4+k],data[(b*S+r)*4+k],u),v);}
const color=(data:Uint8ClampedArray,x:number,y:number)=>[0,1,2].map(k=>sample(data,x,y,k));
const threshold=211; // Original paper channel minima >224; outline/cloth below 211.
type Mask={data:Uint8Array;sample:(x:number,y:number)=>number};
function makeMask(data:Uint8ClampedArray,poly:P[],shoe:boolean):Mask{
 const width=S,m=new Uint8Array(S*S),seen=new Uint8Array(S*S),out=new Uint8Array(S*S);
 const minX=Math.floor(Math.min(...poly.map(p=>p[0])))-3,maxX=Math.ceil(Math.max(...poly.map(p=>p[0])))+3,minY=Math.floor(Math.min(...poly.map(p=>p[1])))-3,maxY=Math.ceil(Math.max(...poly.map(p=>p[1])))+3;
 for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
   if((!inside(poly,x,y)&&distance(poly,x,y)>2.3)||!shoe&&(fixed(x,y)||nearShoeExcluded(x,y)))continue;
   const i=(y*S+x)*4;
   // Original warm floor/shadow is not trouser material.
   const warmFloor=!shoe&&data[i]>data[i+2]+8&&data[i+1]>data[i+2]+4;
   if(!warmFloor&&Math.min(data[i],data[i+1],data[i+2])<threshold)m[y*S+x]=1;
 }
 // Preserve the enclosed near-white shoe interior, but not paper/shadow
 // outside the original outline. Flood starts at rectangle edges and never
 // treats a disconnected white region as footwear.
 if(shoe){
   const queue:number[]=[];for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++)if(x===minX||x===maxX||y===minY||y===maxY){const a=y*S+x;if(!m[a]){out[a]=1;queue.push(a)}}
   for(let n=0;n<queue.length;n++){const p=queue[n],x=p%S,y=Math.floor(p/S);for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const u=x+dx,v=y+dy,i=v*S+u;if(u>=minX&&u<=maxX&&v>=minY&&v<=maxY&&!m[i]&&!out[i]){out[i]=1;queue.push(i)}}}
   for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){const i=y*S+x;if(!out[i]&&inside(poly,x,y))m[i]=1}
 }
 // Keep only the largest connected source part for shoe; exclude small
 // stray floor-line pixels caught at the sole, which remains fixed.
 if(shoe){let best:number[]=[];for(let i=0;i<m.length;i++){if(!m[i]||seen[i])continue;const q=[i];seen[i]=1;for(let k=0;k<q.length;k++){const z=q[k],x=z%S,y=Math.floor(z/S);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const u=x+dx,v=y+dy,j=v*S+u;if(u>=0&&u<S&&v>=0&&v<S&&m[j]&&!seen[j]){seen[j]=1;q.push(j)}}}if(q.length>best.length)best=q;}m.fill(0);for(const i of best)m[i]=1;}
 const at=(x:number,y:number)=>x>=0&&x<S&&y>=0&&y<S?m[y*S+x]:0;
 return {data:m,sample:(x,y)=>{const xx=Math.floor(x),yy=Math.floor(y),u=x-xx,v=y-yy;return mix(mix(at(xx,yy),at(xx+1,yy),u),mix(at(xx,yy+1),at(xx+1,yy+1),u),v)}};
}
export async function createStraightLegRaiseMotionRenderer(canvas:HTMLCanvasElement,image:HTMLImageElement,signal?:AbortSignal):Promise<PreparedMotionRenderer>{
 if(signal?.aborted||image.naturalWidth!==1774||image.naturalHeight!==887||canvas.width!==W||canvas.height!==W)throw Error('Unexpected straight-leg raise source');
 const out=canvas.getContext('2d');if(!out)throw Error('Canvas unavailable');
 const make=(w:number,h:number)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
 const source=make(S,S),s=source.getContext('2d',{willReadFrequently:true});if(!s)throw Error('Source unavailable');
 s.drawImage(image,0,0,887,887,0,0,S,S);const a=s.getImageData(0,0,S,S).data;s.clearRect(0,0,S,S);s.drawImage(image,887,0,887,887,0,0,S,S);const b=s.getImageData(0,0,S,S).data;source.width=source.height=1;
 const ma=makeMask(a,legA,false),mb=makeMask(b,legB,false),sa=makeMask(a,shoeA,true),sb=makeMask(b,shoeB,true);
 const base=make(W,W),g=base.getContext('2d',{willReadFrequently:true});if(!g)throw Error('Base unavailable');
 g.drawImage(image,0,0,887,887,0,0,W,W);const original=g.getImageData(L,T,PW,PH),clean=new ImageData(original.data.slice(),PW,PH);
 // Source B shows the paper and floor vacated by the original A straight
 // leg. Repair only source-A limb and the narrow original shadow envelope.
 // No new floor, background, or support is rendered over the fixed mask.
 for(let y=0;y<PH;y++)for(let x=0;x<PW;x++){
   const rx=(x+L+.5)/scale-.5,ry=(y+T+.5)/scale-.5;
   if(fixed(rx,ry))continue;const leg=inside(legA,rx,ry)||distance(legA,rx,ry)<4.5,shoe=inside(shoeA,rx,ry)||distance(shoeA,rx,ry)<4.5,shadow=ry>=374&&ry<=388&&rx>=410&&rx<=535;
   if(!leg&&!shoe&&!shadow)continue;
   let rgb=color(b,rx,ry);if(mb.sample(rx,ry)>.05||sb.sample(rx,ry)>.05)rgb=color(a,540,ry);
   const at=(y*PW+x)*4;for(let k=0;k<3;k++)clean.data[at+k]=rgb[k];
 }
 const cache=new Map<number,ImageData>();cache.set(0,original);const valid=(f:number)=>Number.isInteger(f)&&f>=0&&f<N&&!signal?.aborted,phase=(f:number)=>Math.min(f,N-f);
 function prepare(f:number){if(!valid(f))return Promise.reject(Error('Straight-leg raise frame unavailable'));const key=phase(f);if(cache.has(key))return Promise.resolve();
  const p=(1-Math.cos(2*Math.PI*key/N))/2,theta=mix(AANGLE,BANGLE,p),ankle:P=[HIP[0]+R*Math.cos(theta),HIP[1]+R*Math.sin(theta)],frame=new ImageData(clean.data.slice(),PW,PH),dst=frame.data;
  // Registered mesh: interpolate only source-calibrated deformation around
  // the same rigid hip-to-ankle path. One contour, not two overlaid legs.
  const aa=stripsA.flat(),bb=stripsB.flat();
  const pp=aa.map((v,i):P=>{const a0=rotate(v,HIP,theta-AANGLE),b0=rotate(bb[i],HIP,theta-BANGLE);return lerp(a0,b0,p)});
  for(const tri of tris){
   const [i,j,k]=tri,[u,v,w]=[pp[i],pp[j],pp[k]],area=cross(u,v,w);if(area<=.001)return Promise.reject(Error('Folded straight-leg mesh'));
   const lx=Math.max(0,Math.floor(Math.min(u[0],v[0],w[0])*scale-L-1)),hx=Math.min(PW-1,Math.ceil(Math.max(u[0],v[0],w[0])*scale-L)),ly=Math.max(0,Math.floor(Math.min(u[1],v[1],w[1])*scale-T-1)),hy=Math.min(PH-1,Math.ceil(Math.max(u[1],v[1],w[1])*scale-T));
   for(let y=ly;y<=hy;y++)for(let x=lx;x<=hx;x++){
    const z:P=[(x+L+.5)/scale-.5,(y+T+.5)/scale-.5];if(fixed(...z))continue;const l=cross(v,w,z)/area,m=cross(w,u,z)/area,n=1-l-m;if(l<-.00001||m<-.00001||n<-.00001)continue;
    const ax:P=[l*aa[i][0]+m*aa[j][0]+n*aa[k][0],l*aa[i][1]+m*aa[j][1]+n*aa[k][1]],bx:P=[l*bb[i][0]+m*bb[j][0]+n*bb[k][0],l*bb[i][1]+m*bb[j][1]+n*bb[k][1]];
    let al=ma.sample(...ax),bl=mb.sample(...bx),av=color(a,...ax),bv=color(b,...bx);
    // Source masks exclude the overlapping bent-leg outline. Repair only
    // a sub-two-source-pixel exposed seam using a nearby original trouser
    // pixel; do not dilate the exterior contour or alter fixed near pixels.
    function nearby(data:Uint8ClampedArray,mask:Mask,q:P){
      let best:{d:number;rgb:number[]}|undefined;
      for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const d=Math.hypot(dx,dy);if(d>2||best&&d>=best.d)continue;const x=q[0]+dx,y=q[1]+dy;if(mask.sample(x,y)<.8)continue;const v=color(data,x,y);if(Math.min(...v)>=190)continue;best={d,rgb:v};}
      return best?.rgb;
    }
    if(al+bl<=0){if(distance(near,...z)>3.0)continue;const v=nearby(a,ma,ax)||nearby(b,mb,bx);if(v){al=1;av=v;}}
    else{
      // Original raster edges are already antialiased into paper. Do not
      // blend a light paper sample with an opaque opposite-panel trouser
      // sample: that creates a bright double edge. Weight texture by its
      // foreground coverage, substituting exact adjacent edge only if the
      // covered sample itself has become mostly paper.
      if(al>0&&Math.min(...av)>190){const v=nearby(a,ma,ax);if(v)av=v;}
      if(bl>0&&Math.min(...bv)>190){const v=nearby(b,mb,bx);if(v)bv=v;}
    }
    const occludedA=nearShoeExcluded(...ax),occludedB=nearShoeExcluded(...bx);
    if(occludedA)al=0;if(occludedB)bl=0;
    // A newly exposed sliver behind the fixed calf can have neither source
    // texture because the two drawings occlude it in different positions.
    // Fill that narrow interior only from genuine nearby original blue cloth.
    if((al+bl)<.05&&distance(near,...z)<5.5){
      function cloth(data:Uint8ClampedArray,mask:Mask,q:P){
        let best:{d:number;rgb:number[]}|undefined;
        for(let dy=-12;dy<=12;dy++)for(let dx=-12;dx<=12;dx++){
          const d=Math.hypot(dx,dy);if(d>12||best&&d>=best.d)continue;
          const x=q[0]+dx,y=q[1]+dy;if(mask.sample(x,y)<.85||nearShoeExcluded(x,y))continue;
          const v=color(data,x,y);if(v[2]-v[0]<7||v[1]-v[0]<4||v[0]<35||v[0]>160)continue;best={d,rgb:v};
        }return best?.rgb;
      }
      const patch=cloth(b,mb,bx)||cloth(a,ma,ax);
      if(patch){al=bl=1;av=bv=patch;}
    }
    const total=al*(1-p)+bl*p,t=total>0?bl*p/total:bl>0?1:0;
    const op=(occludedA||occludedB)&&al+bl===2?1:occludedA?bl:occludedB?al:z[0]>420?total:Math.max(al,bl),at=(y*PW+x)*4;
    for(let c=0;c<3;c++)dst[at+c]=mix(dst[at+c],mix(av[c],bv[c],t),op);
   }
  }
  // Smooth the original lower fringe at strip joins using the observed
  // rendered textile boundary (not an inferred leg shape). The source B
  // shadow is excluded; a continuous antialiased ink fringe follows the
  // lowest contiguous dark/blue garment edge. Do not alter overlap near
  // the support shoe or the moving cuff.
  const boundary=new Map<number,number>(),beforeEdge=dst.slice();
  const lower=Array.from({length:stripsA.length},(_,i)=>pp[i*6+5]);
  for(let x=0;x<PW;x++){
    const sx=(x+L+.5)/scale-.5;if(sx<390||sx>461)continue;
    let expected:number|undefined;
    for(let i=0;i<lower.length-1;i++){const u=lower[i],v=lower[i+1];if(sx>=u[0]&&sx<=v[0]){expected=mix(u[1],v[1],(sx-u[0])/(v[0]-u[0]));break;}}
    if(expected===undefined)continue;
    const y0=Math.round((expected+.5)*scale-.5-T);
    for(let y=y0+1;y>=y0-5;y--){
      if(y<2||y>=PH-1)continue;
      const at=(y*PW+x)*4,r=beforeEdge[at],g=beforeEdge[at+1],b=beforeEdge[at+2];
      const garment=(r<145&&g<155&&b<165&&r<=b+4);
      const above=at-PW*4,connected=beforeEdge[above]<160&&beforeEdge[above+1]<170&&beforeEdge[above+2]<180;
      if(garment&&connected){boundary.set(x,y);break;}
    }
  }
  const inkA=color(a,431,378),inkB=color(b,431,320),ink=inkA.map((v,k)=>mix(v,inkB[k],p));
  for(const [x,edge] of boundary){
    if(!boundary.has(x-1)||!boundary.has(x+1))continue;
    const smoothed=(boundary.get(x-1)!+2*edge+boundary.get(x+1)!)/4;
    for(let y=Math.floor(smoothed)-1;y<=Math.ceil(smoothed)+2;y++){
      if(y<1||y>=PH-1)continue;
      const z:P=[(x+L+.5)/scale-.5,(y+T+.5)/scale-.5];if(fixed(...z)||nearShoeExcluded(...z))continue;
      const at=(y*PW+x)*4,source=(Math.max(0,Math.floor(smoothed)-3)*PW+x)*4;
      const cloth=[beforeEdge[source],beforeEdge[source+1],beforeEdge[source+2]];
      if(cloth[2]-cloth[0]<5||cloth[1]-cloth[0]<3||cloth[0]>160)continue;
      const d=y-smoothed,coverage=Math.max(0,Math.min(1,-d+.8)),line=Math.max(0,Math.min(1,1.15-Math.abs(d+.15)));
      for(let k=0;k<3;k++)dst[at+k]=mix(clean.data[at+k],mix(cloth[k],ink[k],line),coverage);
    }
  }
  // Repair a tiny paper pinhole surrounded by genuine trouser colour near
  // the fixed calf. The candidate must be inside the registered moving
  // triangle band and not a fixed source or exterior pixel.
  const prior=dst.slice();
  for(let y=1;y<PH-1;y++)for(let x=1;x<PW-1;x++){
    const z:P=[(x+L+.5)/scale-.5,(y+T+.5)/scale-.5];
    if(fixed(...z)||distance(near,...z)>5.5)continue;
    const at=(y*PW+x)*4;
    if(Math.min(prior[at],prior[at+1],prior[at+2])<185)continue;
    // Determine geometric inclusion in the source-backed strip, not a
    // guessed new limb area. Only fill a near-calf interior hole.
    const contained=tris.some(([i,j,k])=>{const u=pp[i],v=pp[j],w=pp[k],ar=cross(u,v,w);return cross(v,w,z)/ar>=0&&cross(w,u,z)/ar>=0&&cross(u,v,z)/ar>=0;});
    if(!contained)continue;
    let count=0,total=[0,0,0];
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      if(!dx&&!dy)continue;const q=((y+dy)*PW+x+dx)*4;
      const r=prior[q],g=prior[q+1],b=prior[q+2];
      if(r>35&&r<160&&b-r>7&&g-r>4){count++;total[0]+=r;total[1]+=g;total[2]+=b;}
    }
    if(count>=4)for(let k=0;k<3;k++)dst[at+k]=total[k]/count;
  }
  // Exact A shoe/ankle assembly is translated and rigidly rotated around
  // its moving ankle. It retains the original outline and laces, avoiding
  // a double shoe. The B shoe's observed orientation differs only ~6°.
  const delta=6*Math.PI/180;
  for(let y=0;y<PH;y++)for(let x=0;x<PW;x++){const z:P=[(x+L+.5)/scale-.5,(y+T+.5)/scale-.5];if(fixed(...z))continue;
   const ax=rotate(translate(z,ankle,AANK),AANK,-delta*p),op=sa.sample(...ax);if(op<=0)continue;
   const rgb=color(a,...ax),at=(y*PW+x)*4;for(let c=0;c<3;c++)dst[at+c]=mix(dst[at+c],rgb[c],op);
  }
  // All fixed source A pixels take precedence even if an inverse-rotated
  // far leg falls behind the bent near support leg.
  for(let y=0;y<PH;y++)for(let x=0;x<PW;x++){const rx=(x+L+.5)/scale-.5,ry=(y+T+.5)/scale-.5;if(fixed(rx,ry)){const at=(y*PW+x)*4;dst.set(original.data.subarray(at,at+4),at);}}
  // Remove only isolated, low-coverage warm-paper antialias remnants
  // confirmed by the *other* original panel as clear paper. A colored or
  // dark fragment is never discarded by this cleanup. No support edits.
  for(let y=1;y<PH-1;y++)for(let x=1;x<PW-1;x++){
   const rx=(x+L+.5)/scale-.5,ry=(y+T+.5)/scale-.5;if(fixed(rx,ry))continue;
   const i=(y*PW+x)*4,v=[dst[i],dst[i+1],dst[i+2]],lo=Math.min(...v);
   if(lo<175||lo>=205||Math.max(...v)-lo>15)continue;
   let adjacent=false;
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const j=((y+dy)*PW+x+dx)*4;if(Math.min(dst[j],dst[j+1],dst[j+2])<205)adjacent=true;}
   if(adjacent)continue;const paper=color(b,rx,ry);if(Math.min(...paper)<225)continue;for(let k=0;k<3;k++)dst[i+k]=paper[k];
  }
  cache.set(key,frame);return Promise.resolve();
 }
 function draw(f:number){if(!valid(f)||!cache.has(phase(f)))throw Error('Straight-leg raise frame unavailable');out!.drawImage(base,0,0);out!.putImageData(cache.get(phase(f))!,L,T);out!.resetTransform();}
 signal?.addEventListener('abort',()=>{base.width=base.height=1;cache.clear()},{once:true});
 return {prepare,draw,has:f=>valid(f)&&cache.has(phase(f))};
}
