// Original paired artwork is unchanged. This displays a 2D projected path,
// not an anatomical joint model or recommended range/timing.
import {prepareAnkleProjectedPath} from './ankleProjectedPathPreparation';
export async function createAnkleCirclePathRenderer(can,im,selection,signal){
const ctx=can.getContext('2d'),S=.66,OX=45,OY=35;
 if(!ctx||im.naturalWidth!==1654||im.naturalHeight!==951)throw new Error('Unexpected ankle path source');
// Keep the projected orbit conservative: a broad rotation can fold the
// heel/collar inverse warp at this particular illustrated ankle. The neutral
// pose and cue direction remain exact; only the illustration travels less.
const cfg={pivot:[569,619],sourceToe:[660,541],center:[91,-45],radius:[14,33],blend:[14,48],crop:[45,35,505/.66,610/.66]};
const polygon=[[533,573],[553,584],[568,586],[572,581],[584,581],[594,576],[609,568],[628,554],[645,536],[653,531],[661,534],[673,538],[680,549],[681,560],[674,581],[670,595],[660,617],[650,643],[642,668],[632,683],[621,691],[609,692],[600,687],[587,675],[572,669],[561,657],[555,651],[547,646],[540,638],[524,632],[529,609],[530,586]];
const smooth=(a,b,v)=>{let t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t)};
const W=im.naturalWidth,H=im.naturalHeight,{clean,srcPixels}=await prepareAnkleProjectedPath(im,polygon,'circle',signal);
const PX=cfg.pivot[0],PY=cfg.pivot[1],a0=Math.atan2(cfg.sourceToe[1]-PY,cfg.sourceToe[0]-PX),L=Math.hypot(cfg.sourceToe[0]-PX,cfg.sourceToe[1]-PY),u=Math.cos(a0),v=Math.sin(a0);
function geometry(p){
 const q=p*2*Math.PI,dx=cfg.center[0]+cfg.radius[0]*Math.sin(q),dy=cfg.center[1]-cfg.radius[1]*Math.cos(q);
 const a=Math.atan2(dy,dx),delta=a-a0,scale=Math.hypot(dx,dy)/L,wide=1+.08*(1-scale);
 const cd=Math.cos(delta),sd=Math.sin(delta);
 function map(x,y){
   // Bring full rotation onto the heel and collar; the proximal
   // trouser edge (weight zero) remains the original, stationary source.
   const ax=x-PX,ay=y-PY,w=smooth(-18,15,ax+.32*ay);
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
const direction=selection===-1?-1:1;
function renderPose(p){
 if(!clean)return;p=((p%1)+1)%1;
 // Every phase starts from a transparent canvas: the fractional source edge
 // must not accumulate alpha or extend the dirty cache across the whole image.
 ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,can.width,can.height);
 ctx.setTransform(S,0,0,S,-OX*S,-OY*S);ctx.drawImage(clean,0,0);
 const {dx,dy,inverse}=geometry(p);
 // A separate, subtle circular cue alongside the moving foot. Its arrow reverses with direction.
 const cx=722,cy=608,rx=26,ry=40,ang=2*Math.PI*p-Math.PI/2;
 ctx.strokeStyle='#427d78';ctx.lineWidth=3.6;ctx.lineCap='round';ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);ctx.stroke();
 const ax=cx+rx*Math.cos(ang),ay=cy+ry*Math.sin(ang),tx=-rx*Math.sin(ang)*direction,ty=ry*Math.cos(ang)*direction,len=Math.hypot(tx,ty),ux=tx/len,uy=ty/len;
 ctx.fillStyle='#427d78';ctx.beginPath();ctx.moveTo(ax+9*ux,ay+9*uy);ctx.lineTo(ax-6*ux-5*uy,ay-6*uy+5*ux);ctx.lineTo(ax-6*ux+5*uy,ay-6*uy-5*ux);ctx.closePath();ctx.fill();
 const left=Math.floor((475-OX)*S),right=Math.min(can.width,Math.ceil((720-OX)*S)),top=Math.floor((503-OY)*S),bottom=Math.min(can.height,Math.ceil((780-OY)*S)),w=right-left,h=bottom-top;
 const patch=ctx.getImageData(left,top,w,h),dst=patch.data,src=srcPixels;
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const X=(left+i+.5)/S+OX,Y=(top+j+.5)/S+OY;let [x,y]=inverse(X,Y);
  x=Math.max(0,Math.min(W-2,x-.5));y=Math.max(0,Math.min(H-2,y-.5));
  const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,o=(j*w+i)*4;
  const q0=(yi*W+xi)*4,q1=q0+4,q2=q0+W*4,q3=q2+4,a0=(1-fx)*(1-fy)*src[q0+3],a1=fx*(1-fy)*src[q1+3],a2=(1-fx)*fy*src[q2+3],a3=fx*fy*src[q3+3],a=(a0+a1+a2+a3)/255;
  if(a>0){for(let k=0;k<3;k++)dst[o+k]=(a0*src[q0+k]+a1*src[q1+k]+a2*src[q2+k]+a3*src[q3+k])/255+dst[o+k]*(1-a)}
 }
 ctx.putImageData(patch,left,top);
 // At neutral, recover the authored cuff directly (no inverse-resampling
 // seam). The clipping rectangle ends before the old arrow; the live cue
 // and distal shoe remain drawn by the renderer.
 if(p===0){ctx.save();ctx.beginPath();ctx.rect(475,503,125,190);ctx.clip();ctx.drawImage(im,0,0);ctx.restore();}
};
 return frame=>{if(!Number.isInteger(frame)||frame<0||frame>32)throw new Error('Invalid circle frame');renderPose(frame/32*direction);};
}
