// Guide-only partial entry based on exact approved hinge image. Do not infer
// pressure or roller placement from the hidden inset; not a breathing timer.
import { createGuideMotionPreview } from './guide-motion-preview.js';

export const WALL_BREATH_SETUP = 'assets/exercises/wall-kneel-setup.webp';
export const WALL_BREATH_SETUP_SHA256 = '0de153cdb08c65fdded90e8882c3c331e8c4abc5ab19a7efef92a9fbaada7bc2';
export const WALL_BREATH_HINGE = 'assets/exercises/wall-kneel-hinge.webp';
export const WALL_BREATH_HINGE_SHA256 = 'e9772a2c7731869a0a08c2f7e52bc5123e12998352c0d25d25f6403a50eaff44';

export function createWallBreathRenderer(can,im) {
const ctx=can.getContext('2d'),W=1000,H=627,S=510/W;
 if(!ctx||im.naturalWidth!==1584||im.naturalHeight!==993)throw new Error('Unexpected wall-breath source dimensions');
let source,left;
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),smooth=(a,b,v)=>{const q=clamp((v-a)/(b-a),0,1);return q*q*(3-2*q)};
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1],rot=(p,a)=>[p[0]*Math.cos(a)-p[1]*Math.sin(a),p[0]*Math.sin(a)+p[1]*Math.cos(a)],len=p=>Math.hypot(...p);
const rect=[185,0,760,600],hip=[617,387],knee=[495,566],shoulder=[440,219],elbow=[310,225],wrist=[183,207];
function geom(t){const ha=-.07*t,ta=.06*t,h=add(knee,rot(sub(hip,knee),ha)),s=add(h,rot(sub(shoulder,hip),ta)),r=len(sub(elbow,shoulder)),q=len(sub(wrist,elbow)),v=sub(wrist,s),D=len(v),u=v.map(x=>x/D),l=(r*r-q*q+D*D)/(2*D),c=add(s,u.map(x=>x*l)),off=Math.sqrt(Math.max(0,r*r-l*l)),e=add(c,[u[1]*off,-u[0]*off]);return {ha,ta,h,s,e,w:wrist}}
const angle=(p,q)=>Math.atan2(q[1]-p[1],q[0]-p[0]),rigid=(p,a,b,c,d)=>add(c,rot(sub(p,a),angle(c,d)-angle(a,b)));
function warp(p,t){const [x,y]=p,g=geom(t),torso=add(g.h,rot(sub(p,hip),g.ta)),thigh=add(knee,rot(sub(p,knee),g.ha)),arm=mix(rigid(p,wrist,elbow,wrist,g.e),rigid(p,shoulder,elbow,g.s,g.e),smooth(283,340,x));
 const torsoGate=smooth(300+30*smooth(160,190,y),350+60*smooth(160,190,y),x);let moved=mix(p,mix(torso,thigh,smooth(380,430,y)),torsoGate);const armT=(1-smooth(400,475,x))*smooth(170,191,y)*(1-smooth(255,282,y));moved=mix(moved,arm,armT);
 const [l,u,r,b]=rect,weight=smooth(l,l+36,x)*(1-smooth(r-54,r,x))*smooth(u,u+54,y)*(1-smooth(550,b,y))*(1-smooth(520,550,y)*smooth(505,550,x));return mix(p,moved,weight)}
function setup(){left=document.createElement('canvas');left.width=W;left.height=H;const g=left.getContext('2d',{willReadFrequently:true});if(!g)throw new Error('Canvas unavailable');g.drawImage(im,0,0,W,H);source=g.getImageData(0,0,W,H).data}
function drawMesh(t){const base=ctx.getImageData(0,0,510,320),dst=new Uint8ClampedArray(base.data),w=510,h=320;
 const stats=[];
 for(const a of [rect]){let [l,u,r,b]=a,step=4,nx=Math.ceil((r-l)/step)+1,ny=Math.ceil((b-u)/step)+1,v=[];for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){let x=Math.min(r,l+i*step),y=Math.min(b,u+j*step),q=warp([x,y],t);v.push([x,y,q[0]*S,q[1]*S])}
 for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const k=j*nx+i;tri(v[k],v[k+1],v[k+nx]);tri(v[k+1],v[k+nx+1],v[k+nx])}
 function tri(a,b,c){const den=(b[3]-c[3])*(a[2]-c[2])+(c[2]-b[2])*(a[3]-c[3]);stats.push({den,x:a[0],y:a[1]});if(den<=0)return;
 const minx=Math.max(0,Math.floor(Math.min(a[2],b[2],c[2]))),maxx=Math.min(w-1,Math.ceil(Math.max(a[2],b[2],c[2]))),miny=Math.max(0,Math.floor(Math.min(a[3],b[3],c[3]))),maxy=Math.min(h-1,Math.ceil(Math.max(a[3],b[3],c[3])));
 for(let j=miny;j<=maxy;j++)for(let i=minx;i<=maxx;i++){const X=i+.5,Y=j+.5;if((Y/S>=550&&X/S>=550)||Y/S>=595||X/S<=185)continue;const aa=((b[3]-c[3])*(X-c[2])+(c[2]-b[2])*(Y-c[3]))/den,bb=((c[3]-a[3])*(X-c[2])+(a[2]-c[2])*(Y-c[3]))/den,cc=1-aa-bb;if(aa<0||bb<0||cc<0)continue;const x=clamp(aa*a[0]+bb*b[0]+cc*c[0]-.5,0,W-2),y=clamp(aa*a[1]+bb*b[1]+cc*c[1]-.5,0,H-2),ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,idx=(iy*W+ix)*4,o=(j*w+i)*4;const a0=(1-fx)*(1-fy)*source[idx+3],a1=fx*(1-fy)*source[idx+7],a2=(1-fx)*fy*source[idx+W*4+3],a3=fx*fy*source[idx+W*4+7],alpha=a0+a1+a2+a3;dst[o+3]=alpha;for(let k=0;k<3;k++)dst[o+k]=alpha>0?(a0*source[idx+k]+a1*source[idx+4+k]+a2*source[idx+W*4+k]+a3*source[idx+W*4+4+k])/alpha:0;}
 }
 }
 if(stats.some(stat=>stat.den<=0))throw new Error('Invalid wall-breath mesh');ctx.putImageData(new ImageData(dst,w,h),0,0)
}
function renderPose(t){if(!source)return;t=clamp(t,0,1);ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,510,320);ctx.setTransform(S,0,0,S,0,0);ctx.drawImage(left,0,0);if(t>1e-8)drawMesh(t)};


 setup();
 return frame=>{if(!Number.isInteger(frame)||frame<0||frame>48)throw new Error('Invalid wall-breath frame');renderPose((1+Math.cos(Math.PI*frame/48))/2);};
}

export function createWallBreathPreview(button,{initialReduced=false}={}) {
  return createGuideMotionPreview(button,{initialReduced,preview:{
    source:WALL_BREATH_HINGE, width:510,height:320,frames:49,interval:100,
    restoreSelector:'[data-wall-breath-restore]',statusSelector:'[data-wall-breath-status]',
    label:'保持原圖牆面及跪姿支撐，髖部小幅後移至舒適姿勢後停留',
    createRenderer:createWallBreathRenderer
  }});
}
