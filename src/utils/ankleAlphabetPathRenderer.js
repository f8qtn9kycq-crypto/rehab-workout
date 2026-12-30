// Original paired artwork is unchanged. This displays a 2D projected path,
// not an anatomical joint model or recommended range/timing.
import {prepareAnkleProjectedPath} from './ankleProjectedPathPreparation';
export async function createAnkleAlphabetPathRenderer(can,im,selection,signal){
const ctx=can.getContext('2d'),S=.66,OX=45,OY=35;
 if(!ctx||im.naturalWidth!==1654||im.naturalHeight!==951)throw new Error('Unexpected ankle path source');
const cfg={pivot:[565,620],sourceToe:[652,533],center:[661,607],amplitude:[18,53],crop:[45,35,505/.66,610/.66]};
// Include the measured original shoe-tip antialias/outline (x660–667, y528–547).
// This narrow source-mask correction moves the complete tip instead of leaving a detached old edge.
const polygon=[[534,572],[549,581],[566,585],[575,581],[587,581],[600,574],[613,563],[624,549],[638,533],[650,527],[660,530],[666,537],[668,541],[669,546],[668,555],[666,577],[661,595],[653,615],[642,635],[636,651],[625,667],[613,681],[602,685],[591,681],[585,674],[570,664],[558,654],[550,644],[543,640],[526,634],[529,611],[530,585]];
const smooth=(a,b,v)=>{let t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t)};
const W=im.naturalWidth,H=im.naturalHeight,{clean,srcPixels}=await prepareAnkleProjectedPath(im,polygon,'alphabet',signal);
const PX=cfg.pivot[0],PY=cfg.pivot[1],a0=Math.atan2(cfg.sourceToe[1]-PY,cfg.sourceToe[0]-PX),L=Math.hypot(cfg.sourceToe[0]-PX,cfg.sourceToe[1]-PY),u=Math.cos(a0),v=Math.sin(a0);
const LETTERS={
A:[[[-1,1],[0,-1],[1,1]],[[-.55,.1],[.55,.1]]],
B:[[[-.8,1],[-.8,-1],[.15,-1],[.65,-.85],[.8,-.55],[.6,-.2],[.1,0],[-.8,0]], [[-.8,0],[.2,0],[.75,.15],[.95,.5],[.75,.85],[.2,1],[-.8,1]]],
C:[[[.85,-.72],[.3,-1],[-.35,-.95],[-.8,-.55],[-.95,0],[-.8,.55],[-.35,.95],[.3,1],[.85,.72]]],
D:[[[-.85,1],[-.85,-1],[-.1,-1],[.5,-.78],[.9,-.3],[.95,.2],[.7,.72],[.2,1],[-.85,1]]],
E:[[[.9,-1],[-.85,-1],[-.85,1],[.9,1]],[[-.85,0],[.65,0]]],
F:[[[.9,-1],[-.85,-1],[-.85,1]],[[-.85,0],[.65,0]]],
G:[[[.85,-.72],[.3,-1],[-.35,-.95],[-.8,-.55],[-.95,0],[-.8,.55],[-.35,.95],[.3,1],[.85,.72],[.85,.2],[.1,.2]]],
H:[[[-.8,-1],[-.8,1]],[[.8,-1],[.8,1]],[[-.8,0],[.8,0]]],
I:[[[-.7,-1],[.7,-1]],[[0,-1],[0,1]],[[-.7,1],[.7,1]]],
J:[[[-.55,-1],[.8,-1],[.8,.55],[.55,.9],[0,1],[-.6,.85],[-.85,.45]]],
K:[[[-.85,-1],[-.85,1]],[[.85,-1],[-.85,0],[.85,1]]],
L:[[[-.85,-1],[-.85,1],[.9,1]]],
M:[[[-1,1],[-1,-1],[0,.3],[1,-1],[1,1]]],
N:[[[-.9,1],[-.9,-1],[.9,1],[.9,-1]]],
O:[[[0,-1],[.6,-.85],[.9,-.4],[1,0],[.9,.5],[.55,.88],[0,1],[-.55,.88],[-.9,.5],[-1,0],[-.9,-.4],[-.6,-.85],[0,-1]]],
P:[[[-.8,1],[-.8,-1],[.2,-1],[.7,-.82],[.9,-.48],[.75,-.15],[.2,0],[-.8,0]]],
Q:[[[0,-1],[.6,-.85],[.9,-.4],[1,0],[.9,.5],[.55,.88],[0,1],[-.55,.88],[-.9,.5],[-1,0],[-.9,-.4],[-.6,-.85],[0,-1]],[[.25,.45],[1,1]]],
R:[[[-.8,1],[-.8,-1],[.2,-1],[.7,-.82],[.9,-.48],[.75,-.15],[.2,0],[-.8,0]],[[0,0],[.95,1]]],
S:[[[.85,-.72],[.3,-1],[-.35,-.95],[-.8,-.65],[-.8,-.35],[-.4,-.1],[.4,.1],[.8,.35],[.85,.65],[.35,.95],[-.3,1],[-.85,.72]]],
T:[[[-.95,-1],[.95,-1]],[[0,-1],[0,1]]],
U:[[[-.85,-1],[-.85,.45],[-.65,.8],[-.25,1],[.25,1],[.65,.8],[.85,.45],[.85,-1]]],
V:[[[-1,-1],[0,1],[1,-1]]],
W:[[[-1,-1],[-.55,1],[0,-.2],[.55,1],[1,-1]]],
X:[[[-.9,-1],[.9,1]],[[.9,-1],[-.9,1]]],
Y:[[[-.95,-1],[0,0],[.95,-1]],[[0,0],[0,1]]],
Z:[[[-.9,-1],[.9,-1],[-.9,1],[.9,1]]]
};
const INITIAL=[(652-661)/18,(533-607)/53];
function createLetter(k){
 const strokes=LETTERS[k];let last=INITIAL,units=0;const segs=[];
 const push=(to,ink)=>{let d=Math.hypot(to[0]-last[0],to[1]-last[1]);if(d>.0001){const w=d*(ink?1:.75);segs.push({a:last,b:to,ink,start:units,end:units+w});units+=w}last=to};
 for(const stroke of strokes){push(stroke[0],false);for(const v of stroke.slice(1))push(v,true)}push(INITIAL,false);
 return {strokes,segs,units,duration:4200+units*400};
}
const selected=selection;if(!Object.hasOwn(LETTERS,selected))throw new Error('Unknown letter');const letter=createLetter(selected);
function sample(p){
 const at=Math.max(0,Math.min(1,p))*letter.units;let segment=letter.segs.find(s=>at<=s.end)||letter.segs.at(-1);
 const t=Math.max(0,Math.min(1,(at-segment.start)/(segment.end-segment.start)));
 // cosine easing at each change of direction, preserves geometric segment path
 const k=.5-.5*Math.cos(Math.PI*t);
 return {x:segment.a[0]+(segment.b[0]-segment.a[0])*k,y:segment.a[1]+(segment.b[1]-segment.a[1])*k,at,segment,k};
}

function geometry(p){
 const pos=sample(p),dx=cfg.center[0]+cfg.amplitude[0]*pos.x-PX,dy=cfg.center[1]+cfg.amplitude[1]*pos.y-PY;
 const a=Math.atan2(dy,dx),delta=a-a0,scale=Math.hypot(dx,dy)/L,wide=1+.08*(1-scale);
 const cd=Math.cos(delta),sd=Math.sin(delta);
 function map(x,y){
   const ax=x-PX,ay=y-PY,w=smooth(-12,32,ax+.32*ay);
   const al=(ax*u+ay*v)*(1+(scale-1)*w),tr=(-ax*v+ay*u)*(1+(wide-1)*w);
   const xx=al*u-tr*v,yy=al*v+tr*u,c=Math.cos(delta*w),s=Math.sin(delta*w);
   return[PX+xx*c-yy*s,PY+xx*s+yy*c];
 }
 function inverse(X,Y){
   const x=X-PX,y=Y-PY,xx=x*cd+y*sd,yy=-x*sd+y*cd;
   const al=(xx*u+yy*v)/scale,tr=(-xx*v+yy*u)/wide;
   let sx=PX+al*u-tr*v,sy=PY+al*v+tr*u;
   // Newton only near the anchored joint, full inverse is exact for distal rigid projection.
   const [gx,gy]=map(sx,sy);
   if(Math.abs(gx-X)+Math.abs(gy-Y)>.03){
     const [ix,iy]=map(X,Y);if(Math.abs(ix-X)+Math.abs(iy-Y)<Math.abs(gx-X)+Math.abs(gy-Y)){sx=X;sy=Y}
     for(let j=0;j<11;j++){
       const [mx,my]=map(sx,sy),fx=X-mx,fy=Y-my;if(Math.abs(fx)+Math.abs(fy)<.02)break;
       const [xx,xy]=map(sx+.2,sy),[yx,yy]=map(sx,sy+.2),A=(xx-mx)*5,B=(yx-mx)*5,C=(xy-my)*5,D=(yy-my)*5,det=A*D-B*C;
       if(Math.abs(det)<.08){sx+=fx*.25;sy+=fy*.25;continue}
       const rx=(D*fx-B*fy)/det,ry=(-C*fx+A*fy)/det;
       sx+=Math.max(-25,Math.min(25,rx));sy+=Math.max(-25,Math.min(25,ry));
     }
   }
   return [sx,sy];
 }
 return {dx,dy,inverse};
}
function renderPose(p){
 if(!clean)return;p=Math.max(0,Math.min(1,p));
 ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,can.width,can.height);
 ctx.setTransform(S,0,0,S,-OX*S,-OY*S);ctx.drawImage(clean,0,0);
 const {dx,dy,inverse}=geometry(p),pos=sample(p);
 // Full letter in pale line; drawn portion in the original teal. The enlarged
 // parallel diagram is explicitly a path illustration, not target anatomy.
 const cx=746,cy=608,rx=37,ry=55;const pt=v=>[cx+rx*v[0],cy+ry*v[1]];
 ctx.lineWidth=4;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#c8ded6';
 for(const st of letter.strokes){ctx.beginPath();st.forEach((v,i)=>{const [x,y]=pt(v);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.stroke()}
 ctx.strokeStyle='#38877f';
 for(const seg of letter.segs){if(!seg.ink||pos.at<seg.start)continue;let end=pos.at>=seg.end?seg.b:[seg.a[0]+(seg.b[0]-seg.a[0])*pos.k,seg.a[1]+(seg.b[1]-seg.a[1])*pos.k];const [x1,y1]=pt(seg.a),[x2,y2]=pt(end);ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()}
 if(pos.segment.ink){ctx.fillStyle='#24625d';const [mx,my]=pt([pos.x,pos.y]);ctx.beginPath();ctx.arc(mx,my,5,0,2*Math.PI);ctx.fill()}
 const left=Math.floor((475-OX)*S),right=Math.min(can.width,Math.ceil((711-OX)*S)),top=Math.floor((503-OY)*S),bottom=Math.min(can.height,Math.ceil((780-OY)*S)),w=right-left,h=bottom-top;
 const patch=ctx.getImageData(left,top,w,h),dst=patch.data,src=srcPixels;
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const X=(left+i+.5)/S+OX,Y=(top+j+.5)/S+OY;let [x,y]=inverse(X,Y);
  x=Math.max(0,Math.min(W-2,x-.5));y=Math.max(0,Math.min(H-2,y-.5));
  const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,o=(j*w+i)*4;
  const q0=(yi*W+xi)*4,q1=q0+4,q2=q0+W*4,q3=q2+4,a0=(1-fx)*(1-fy)*src[q0+3],a1=fx*(1-fy)*src[q1+3],a2=(1-fx)*fy*src[q2+3],a3=fx*fy*src[q3+3],a=(a0+a1+a2+a3)/255;
  if(a>0){for(let k=0;k<3;k++)dst[o+k]=(a0*src[q0+k]+a1*src[q1+k]+a2*src[q2+k]+a3*src[q3+k])/255+dst[o+k]*(1-a)}
 }
 ctx.putImageData(patch,left,top);
};
 return frame=>{if(!Number.isInteger(frame)||frame<0||frame>70)throw new Error('Invalid letter frame');renderPose(frame/70);};
}
