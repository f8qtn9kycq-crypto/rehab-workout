import type { PreparedMotionRenderer } from './exerciseMotionRenderer';

const W=414,H=475,FRAMES=80,HALF=40;
// Measurements in the 450×516 calibration preview of each approved panel.
// Rows correspond to hair, neck, hands, shirt hem, pelvis, crotch, knees,
// shins and ankles. The first half retains the depicted anatomical right transfer.
// The other direction reflects only the displacement field onto the upright
// texture, not the artwork; the original face, hair and fixed shoes remain.
// Both shoes and their angles are retained from the exact upright panel.
const ROWS=[
  [0,0, [0,188,215,242,450],[0,188,215,242,450]],
  [12,47,[0,188,215,242,450],[0,122,150,177,450]],
  [35,69,[0,188,215,241,450],[0,123,150,176,450]],
  [75,109,[0,196,215,235,450],[0,131,150,171,450]],
  [95,129,[0,183,215,245,450],[0,117,150,185,450]],
  [125,159,[0,144,215,284,450],[0,75,150,219,450]],
  [165,199,[0,134,215,295,450],[0,64,150,232,450]],
  [190,224,[0,139,215,291,450],[0,70,150,226,450]],
  [205,235,[0,170,215,259,450],[0,101,150,196,450]],
  [225,250,[0,167,215,262,450],[0,96,150,203,450]],
  [245,270,[0,156,215,273,450],[0,82,150,220,450]],
  [260,285,[0,147,215,282,450],[0,73,150,233,450]],
  // The crotch and two legs need independent horizontal registration.
  [267,292,[0,144,181,214,216,252,286,450],[0,69,110,149,151,196,239,450]],
  [270,295,[0,142,176,212,217,252,287,450],[0,68,104,141,156,196,241,450]],
  [280,305,[0,138,172,206,224,258,291,450],[0,63,97,131,166,206,247,450]],
  [290,315,[0,135,167,199,231,263,295,450],[0,62,90,119,177,215,253,450]],
  [310,325,[0,132,157,183,247,273,298,450],[0,62,83,104,189,225,261,450]],
  [330,340,[0,123,144,165,266,287,308,450],[0,60,82,104,210,244,278,450]],
  [350,355,[0,111,133,155,276,298,320,450],[0,61,84,107,233,264,294,450]],
  [370,373,[0,106,127,149,283,304,325,450],[0,66,86,105,250,279,307,450]],
  [390,390,[0,102,119,136,296,313,330,450],[0,76,92,108,268,293,318,450]],
  // The approved left shoe has a slightly different drawing in the end
  // panel. Taper the shin registration into the original stationary ankle;
  // do not move or cross-fade either support foot.
  [405,405,[0,98,113,128,304,318,333,450],[0,85,99,113,288,308,327,450]],
  [415,415,[0,95,109,123,309,324,338,450],[0,93,107,121,306,322,338,450]],
  [420,420,[0,88,105,122,309,327,344,450],[0,88,105,122,309,327,344,450]],
  [516,516,[0,88,105,122,309,327,344,450],[0,88,105,122,309,327,344,450]],
] as const;
type Anchor={a:number[];b:number[]};
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const normalize=(a:readonly number[])=>{
  if(a.length===8)return [...a];
  const [zero,l,m,r,end]=a;
  // Distinct left/right crotch anchors gradually separate from the center.
  return [zero,l,(l+m)/2,m-.2,m+.2,(m+r)/2,r,end];
};
const FIELDS:Anchor[]=ROWS.map(row=>({a:normalize(row[2]),b:normalize(row[3])}));
export function sideSquatProgress(frame:number){
  if(!Number.isInteger(frame)||frame<0||frame>=FRAMES)throw Error('Invalid side-squat frame');
  // Demonstration speed only, never a cadence or rep/dose prescription.
  return (1-Math.cos(2*Math.PI*Math.min(frame%HALF,HALF-frame%HALF)/HALF))/2;
}
export async function createSideSquatMotionRenderer(canvas:HTMLCanvasElement,image:HTMLImageElement,signal?:AbortSignal):Promise<PreparedMotionRenderer>{
  if(signal?.aborted||image.naturalWidth!==1655||image.naturalHeight!==950||canvas.width!==W||canvas.height!==H)throw Error('Unexpected side-squat source');
  const source=document.createElement('canvas');source.width=W;source.height=H;
  const s=source.getContext('2d',{willReadFrequently:true}),out=canvas.getContext('2d');if(!s||!out)throw Error('Canvas unavailable');
  s.drawImage(image,0,0,827.5,950,0,0,W,H);
  const sourceImage=s.getImageData(0,0,W,H),raw=sourceImage.data;
  s.clearRect(0,0,W,H);s.drawImage(image,827.5,0,827.5,950,0,0,W,H);
  const endImage=s.getImageData(0,0,W,H),end=endImage.data,composite=s.createImageData(W,H),dst=composite.data;
  const limit=Math.ceil(420*H/516),scaleX=W/450,scaleY=H/516;
  const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
  const smooth=(v:number)=>{const t=clamp(v,0,1);return t*t*(3-2*t);};
  // Dense silhouette rails from both approved panels. A subpixel threshold
  // intersection at the dark outline avoids quantizing the contour to the
  // hand-measured calibration rows (especially the bent knee and shoulder).
  function scan(data:Uint8ClampedArray,y:number){
    const at=(x:number)=>Math.min(data[(y*W+x)*4],data[(y*W+x)*4+1],data[(y*W+x)*4+2]);
    const threshold=208;let l=25,r=W-20;
    while(l<r&&at(l)>=threshold)l++;while(r>l&&at(r)>=threshold)r--;
    if(r-l<3)return null;
    function crossing(a:number,b:number){const av=at(a),bv=at(b);return mix(a,b,clamp((threshold-av)/(bv-av||1),0,1));}
    let gapL=0,gapR=0,largest=0;
    if(y>230){let x=l+2;while(x<r-2){if(at(x)<threshold){x++;continue;}let a=x;while(x<r&&at(x)>=threshold)x++;if(x-a>largest&&a>l+3&&x<r-3){largest=x-a;gapL=a;gapR=x;}}}
    return {l:crossing(l-1,l),r:crossing(r,r+1),gap:largest>=2?[crossing(gapL-1,gapL),crossing(gapR-1,gapR)]:null};
  }
  const aScan=Array.from({length:H},(_,y)=>scan(raw,y)),bScan=Array.from({length:H},(_,y)=>scan(end,y));
  // Piecewise monotone vertical landmarks, with a smooth derivative so
  // anatomical contours do not change slope at each measured row.
  const ax=ROWS.map(r=>r[0]*scaleY),by=ROWS.map(r=>r[1]*scaleY);
  ax[1]=aScan.findIndex(Boolean);by[1]=bScan.findIndex(Boolean);
  // The approved forearm-to-waist transition is a real contour event.
  // Align it explicitly instead of stretching the under-elbow gap.
  ax[7]=180.5;by[7]=210.5;
  const slopes=ax.slice(1).map((x,i)=>(by[i+1]-by[i])/(x-ax[i]));
  const tangents=ax.map((_,i)=>i===0?slopes[0]:i===ax.length-1?slopes.at(-1)!:2*slopes[i-1]*slopes[i]/(slopes[i-1]+slopes[i]));
  function targetY(y:number){let i=1;while(i<ax.length-1&&y>ax[i])i++;const h=ax[i]-ax[i-1],t=clamp((y-ax[i-1])/h,0,1),t2=t*t,t3=t2*t;return (2*t3-3*t2+1)*by[i-1]+(t3-2*t2+t)*h*tangents[i-1]+(-2*t3+3*t2)*by[i]+(t3-t2)*h*tangents[i];}
  function rails(y:number,side:'a'|'b'){
    const yy=side==='a'?ax:by,scans=side==='a'?aScan:bScan;
    let idx=1;while(idx<yy.length-1&&y>yy[idx])idx++;
    const t=clamp((y-yy[idx-1])/(yy[idx]-yy[idx-1]),0,1);
    const old=FIELDS[idx-1][side],next=FIELDS[idx][side],a=old.map((x,i)=>mix(x,next[i],t)*scaleX);
    const n=clamp(Math.floor(y),0,H-1),m=Math.min(n+1,H-1),f=y-n;
    const get=(i:number)=>scans[i];let q=get(n),r=get(m);
    if(!q||!r)return a;
    // Use dense outer rails and real leg opening, with source row's internal
    // proportional landmarks retained for the shirt, hands and folds.
    const l=mix(q.l,r.l,f),rr=mix(q.r,r.r,f),span=a[6]-a[1];
    if(span<1||rr-l<2)return a;
    for(let j=2;j<=5;j++)a[j]=mix(l,rr,clamp((a[j]-a[1])/span,0,1));
    a[1]=l;a[6]=rr;
    if(q.gap&&r.gap&&y>yy[12]-1){const gl=mix(q.gap[0],r.gap[0],f),gr=mix(q.gap[1],r.gap[1],f);a[2]=(l+gl)/2;a[3]=gl;a[4]=gr;a[5]=(gr+rr)/2;}
    for(let j=1;j<a.length-1;j++)a[j]=clamp(a[j],a[j-1]+.04,W-(a.length-1-j)*.04);
    return a;
  }
  // Register only the ankle displacement to the fixed upright support.
  // Do not fade the entire calf back toward the neutral leg shape.
  const supportA=rails(limit-1,'a'),supportB=rails(targetY(limit-1),'b');
  const footDelta=supportA.map((x,i)=>x-supportB[i]);
  const elbowA=rails(ax[7]-5,'a'),elbowB=rails(targetY(ax[7]-5),'b');
  const elbowShift=elbowA.map((x,i)=>elbowB[i]-x);
  function sample(data:Uint8ClampedArray,x:number,y:number,c:number){
    x=clamp(x,0,W-1);y=clamp(y,0,H-1);const lx=Math.floor(x),ly=Math.floor(y),ux=Math.min(W-1,lx+1),uy=Math.min(H-1,ly+1),fx=x-lx,fy=y-ly;
    return mix(mix(data[(ly*W+lx)*4+c],data[(ly*W+ux)*4+c],fx),mix(data[(uy*W+lx)*4+c],data[(uy*W+ux)*4+c],fx),fy);
  }
  // Smooth only the opposite bent-leg contour; retain the original right-side
  // renderer output byte-for-byte.
  function oppositeBentEdge(sy:number,p:number,j:number){
    const ty=targetY(sy),a=rails(sy,'a'),b=rails(ty,'b'),dy=mix(sy,ty,p);
    const settle=smooth((dy-305)/(limit-1-305));
    const k=7-j;return a[j]-p*(b[k]+footDelta[k]*settle-a[k]);
  }
  const valid=(frame:number)=>Number.isInteger(frame)&&frame>=0&&frame<FRAMES&&!signal?.aborted;
  function draw(frame:number){
    if(!valid(frame))throw Error('Side-squat frame unavailable');const p=sideSquatProgress(frame),opposite=frame>=HALF;
    if(frame%HALF===0){out!.putImageData(sourceImage,0,0);out!.resetTransform();return;}
    dst.set(raw);
    // Inverse-register both panels to the same contour and blend aligned
    // textures rather than stretching the front pose into a different head.
    // The endpoint uses the exact end panel above the ankle transition.
    for(let y=0;y<limit;y++){
      const settle=smooth((y-305)/(limit-1-305)),textureFade=1-smooth((y-(limit-8))/8);
      if(!opposite&&p===1&&settle===0){const start=y*W*4;dst.set(end.subarray(start,start+W*4),start);continue;}
      // Preserve the neutral head and upper body as a rigid shifted layer.
      const mapY=(sy:number)=>opposite?mix(sy+32,targetY(sy),smooth((sy-185)/45)):targetY(sy);
      let low=0,high=H-1;
      for(let k=0;k<15;k++){const mid=(low+high)/2,dy=mix(mid,mapY(mid),p);if(dy<y)low=mid;else high=mid;}
      const sy=(low+high)/2,ty=targetY(sy),a=rails(sy,'a'),b=rails(ty,'b');
      const pos=a.map((x,i)=>mix(x,b[i]+footDelta[i]*settle,p));
      // Near the under-elbow silhouette event, transport one topology at
      // a time, rather than stretching a one-row gap into the shirt.
      const elbowBand=1-smooth((Math.abs(sy-ax[7])-3)/5),useEnd=p>=.5-1e-8;
      for(let j=1;j<pos.length-1;j++){
        const one=useEnd?b[j]-(1-p)*elbowShift[j]:a[j]+p*elbowShift[j];
        pos[j]=clamp(mix(pos[j],one,elbowBand),pos[j-1]+.04,W-(pos.length-1-j)*.04);
      }
      if(opposite){
        const right=pos.slice();
        for(let j=1;j<pos.length-1;j++){
          const delta=-(right[pos.length-1-j]-a[pos.length-1-j]);
          let x=a[j]+mix(60*p,delta,smooth((sy-185)/45));
          if((j===4||j===6)&&y>=268&&y<=374){
            const blend=smooth(p*4)*smooth((y-268)/8)*smooth((374-y)/8);
            const smoothed=Array.from({length:11},(_,i)=>{const k=i-5;return (6-Math.abs(k))*oppositeBentEdge(sy+k,p,j)}).reduce((a,b)=>a+b,0)/36;
            x=mix(x,smoothed,blend);
          }
          pos[j]=clamp(x,pos[j-1]+.04,W-(pos.length-1-j)*.04);
        }
      }
      // At the opposite bent shin, normalize narrow original cross-sections
      // to the smooth destination rails before blending. This keeps the
      // source stroke thickness/tone rather than stretching individual rows
      // into a ragged outline. Neither the original right half nor support
      // below the ankle is touched.
      const edgeBlend=opposite?smooth(p*4)*smooth((y-268)/8)*smooth((374-y)/8):0;
      const edgeProfiles=edgeBlend>0?[4,6].map(j=>({j,rails:Array.from({length:5},(_,i)=>rails(sy+i-2,'a')[j])})):[];
      let segment=1;const weight=mix(smooth(p)*textureFade,useEnd?1:0,elbowBand);
      for(let x=0;x<W;x++){
        while(segment<pos.length-1&&x>pos[segment])segment++;
        const t=clamp((x-pos[segment-1])/(pos[segment]-pos[segment-1]),0,1),sx=mix(a[segment-1],a[segment],t),tx=mix(b[segment-1],b[segment],t),i=(y*W+x)*4;
        const ar=sample(raw,sx,sy,0),ag=sample(raw,sx,sy,1),ab=sample(raw,sx,sy,2),br=sample(end,tx,ty,0),bg=sample(end,tx,ty,1),bb=sample(end,tx,ty,2);
        // Aligned flat color can interpolate, but retain a single stroke
        // for differing internal line details (avoid double collar/ear).
        // Keep the registered end-panel linework through the right cuff.
        // Fade only at the last two rows above the stationary shoe.
        const cuffWeight=x>=W/2&&y>=365?smooth(p)*(1-smooth((y-(limit-2))/2)):weight;
        const delta=Math.max(Math.abs(ar-br),Math.abs(ag-bg),Math.abs(ab-bb)),w=opposite?0:delta>30?(cuffWeight<.5-1e-8?0:1):cuffWeight;
        dst[i]=mix(ar,br,w);dst[i+1]=mix(ag,bg,w);dst[i+2]=mix(ab,bb,w);
        for(const edge of edgeProfiles){
          const offset=x-pos[edge.j],strength=edgeBlend*(1-smooth((Math.abs(offset)-2.5)/2));
          if(strength<=0)continue;
          for(let c=0;c<3;c++){
            let v=0;for(let k=0;k<5;k++)v+=(3-Math.abs(k-2))*sample(raw,edge.rails[k]+offset,sy+k-2,c);
            dst[i+c]=mix(dst[i+c],v/9,strength);
          }
        }
      }
    }
    out!.putImageData(composite,0,0);out!.resetTransform();
  }
  signal?.addEventListener('abort',()=>{source.width=source.height=1;},{once:true});
  return {has:valid,prepare:async frame=>{if(!valid(frame))throw Error('Side-squat frame unavailable');},draw};
}
