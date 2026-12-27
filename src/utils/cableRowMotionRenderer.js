// Right-panel terminal portion, calibrated to the exact approved paired art.
// The far elbow is occluded; this is not a complete movement or machine model.
export function createCableRowMotionRenderer(can,im,canvasFactory=()=>document.createElement('canvas'),deferPulleyClip=false){

const ctx=can.getContext('2d'),S=600/887,W=887,H=887,OY=100;
 if(!ctx||(im.naturalWidth??im.width)!==1774||(im.naturalHeight??im.height)!==887)throw new Error('Unexpected cable row motion source');
const smooth=(a,b,v)=>{let t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t)};
const g={S:[178,402],E:[146,480],W:[266,483],target:[301,483],C:[345,489],A:[649,495],grid:[113,410,356,530]};
const poly=[[132,418],[145,419],[163,425],[181,432],[198,442],[196,451],[184,463],[204,471],[228,477],[253,477],[265,468],[278,461],[282,450],[293,449],[304,453],[315,453],[325,458],[331,466],[332,478],[341,480],[346,484],[347,492],[344,497],[332,499],[332,512],[325,521],[316,526],[301,525],[294,529],[282,528],[280,519],[271,517],[259,510],[235,510],[203,515],[179,516],[151,513],[132,509],[121,503],[117,493],[117,480],[120,459],[124,439]];
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),angle=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0]),rot=(v,a)=>[v[0]*Math.cos(a)-v[1]*Math.sin(a),v[0]*Math.sin(a)+v[1]*Math.cos(a)],mix=(a,b,w)=>[(1-w)*a[0]+w*b[0],(1-w)*a[1]+w*b[1]],rigid=(p,a,b,c,d)=>add(c,rot(sub(p,a),angle(c,d)-angle(a,b)));
function elbow(a,b,r,s){const d=dist(a,b),u=sub(b,a).map(v=>v/d),l=(r*r-s*s+d*d)/(2*d),h=Math.sqrt(Math.max(0,r*r-l*l)),q=add(a,[u[0]*l,u[1]*l]);return [q[0]-u[1]*h,q[1]+u[0]*h]}
function config(g,p){let w=mix(g.W,g.target,p),e=elbow(g.S,w,dist(g.S,g.E),dist(g.E,g.W));return {w,e,contact:add(g.C,sub(w,g.W))}}
function warp(g,p,t,c){const a=rigid(p,g.S,g.E,g.S,c.e),b=rigid(p,g.E,g.W,c.e,c.w),h=add(p,sub(c.w,g.W));let z=mix(a,b,smooth(g.E[0]-8,g.E[0]+40,p[0])*smooth(441,477,p[1]));z=mix(z,h,smooth(g.W[0]-15,g.W[0]+10,p[0]));return mix(p,z,smooth(422,450,p[1]))}
function shape(c,poly){c.beginPath();poly.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath()}
function layerMask(poly,pad=0){let c=canvasFactory();c.width=W;c.height=H;const q=c.getContext('2d',{willReadFrequently:true});shape(q,poly);q.fill();if(pad){q.lineWidth=pad*2;q.lineJoin='round';q.stroke()}return q.getImageData(0,0,W,H).data}
const cv=()=>{const c=canvasFactory();c.width=W;c.height=H;return c};
let right,clean,src,baseRaw,stack,ready=false,baseline;
function setup(){
 let left=cv();right=cv();let a=left.getContext('2d',{willReadFrequently:true}),b=right.getContext('2d',{willReadFrequently:true});a.drawImage(im,0,0,887,887,0,0,W,H);b.drawImage(im,887,0,887,887,0,0,W,H);const L=a.getImageData(0,0,W,H).data,raw=b.getImageData(0,0,W,H),R=raw.data,mask=layerMask(poly,6),bg=new ImageData(new Uint8ClampedArray(R),W,H);src=new Uint8ClampedArray(R);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,alpha=mask[i+3]/255,r=R[i],q=R[i+1],bb=R[i+2],skin=r>q+14&&q>bb+8,handle=x>=275&&y>=445&&y<=531&&Math.max(r,q,bb)<223,ink=Math.max(r,q,bb)<125;
 // Movement material comes from existing visible arm and handle; remove background pixels.
 let subject=skin||handle||ink;
 if(!subject&&alpha){for(let dy=-3;dy<=3&&!subject;dy++)for(let dx=-3;dx<=3&&!subject;dx++){let j=((y+dy)*W+x+dx)*4;subject=R[j]>R[j+1]+14&&R[j+1]>R[j+2]+8}}
 const fade=smooth(417,431,y);src[i+3]=alpha*fade*(subject?255:0);
 const clear=Math.max(alpha*fade, (x>=278&&x<355&&y>=443&&y<531)?1:0);
 if(clear){
 // Stable torso is the same source silhouette; interpolate only the hidden shirt fill
 // and contour, preserving visible sleeve, waist and body. Near arm original remains mesh.
 const leftEdge=152+(y-440)*.045,rightEdge=282-(y-440)*.09;
 const inside=x>leftEdge&&x<rightEdge,edge=Math.min(Math.abs(x-leftEdge),Math.abs(x-rightEdge))<2;
 let ref=(393*W+218)*4,bgRef=(y*W+855)*4;
 let aligned=((y)*W+x+4)*4;
 const shirt=L[aligned+1]>=L[aligned]-3&&L[aligned+1]>=L[aligned+2]-4&&L[aligned]>85&&L[aligned]<205;
 for(let k=0;k<3;k++){
  let v=edge&&y>431&&x<286?23:inside?(shirt?L[aligned+k]:R[ref+k]):R[bgRef+k];
  bg.data[i+k]=R[i+k]*(1-clear)+v*clear;
 }
 }
 // Original taut cable above machine foot remains attached to unchanged pulley; clear only horizontal cable.
 if(x>=343&&x<650&&y>=484&&y<=500){for(let k=0;k<3;k++)bg.data[i+k]=R[(479*W+x)*4+k]}
 }
 clean=cv();clean.getContext('2d').putImageData(bg,0,0);baseRaw=raw;
 // Upper 7 selected plates, original top connector and outline. Lower 4 plates remain fixed.
 stack=canvasFactory();stack.width=65;stack.height=170;stack.getContext('2d').drawImage(right,695,319,65,170,0,0,65,170);
 ctx.setTransform(S,0,0,S,0,-OY*S);ctx.drawImage(right,0,0);baseline=ctx.getImageData(0,0,can.width,can.height);ready=true;
}
function drawCable(c){
 ctx.save();ctx.setTransform(S,0,0,S,0,-OY*S);ctx.strokeStyle='#17211f';ctx.lineWidth=4.4;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(c.contact[0]-2,c.contact[1]);ctx.lineTo(g.A[0]+2,g.A[1]);ctx.stroke();ctx.restore();
}
function drawStack(p){
 const shift=3.4*p;ctx.save();ctx.setTransform(S,0,0,S,0,-OY*S);
 // Fill only raised stack lane with the approved rail cross section immediately above it.
 ctx.drawImage(right,694,305,66,2,694,319,66,170);
 // Preserve the connector and selected stack as exact source pixels translated together.
 ctx.drawImage(stack,695,319+shift);
 ctx.restore();
}
function drawMesh(g,src,t,c){
 const base=ctx.getImageData(0,0,can.width,can.height),dst=new Uint8ClampedArray(base.data),w=can.width,h=can.height,step=3,cols=Math.ceil((g.grid[2]-g.grid[0])/step)+1,rows=Math.ceil((g.grid[3]-g.grid[1])/step)+1,verts=[];
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){let x=g.grid[0]+i*step,y=g.grid[1]+j*step,[dx,dy]=warp(g,[x,y],t,c);verts.push([x,y,dx*S,(dy-OY)*S])}
 const alphaAt=(x,y)=>src[(Math.min(H-1,Math.round(y))*W+Math.min(W-1,Math.round(x)))*4+3];
 for(let j=0;j<rows-1;j++)for(let i=0;i<cols-1;i++){let z=j*cols+i,a=verts[z],b=verts[z+1],c=verts[z+cols],d=verts[z+cols+1];if(!alphaAt(a[0],a[1])&&!alphaAt(b[0],b[1])&&!alphaAt(c[0],c[1])&&!alphaAt(d[0],d[1])&&!alphaAt((a[0]+d[0])/2,(a[1]+d[1])/2))continue;tri(a,b,c);tri(b,d,c)}
 function tri(a,b,c){let den=(b[3]-c[3])*(a[2]-c[2])+(c[2]-b[2])*(a[3]-c[3]);if(Math.abs(den)<1e-6)return;
 for(let j=Math.max(0,Math.floor(Math.min(a[3],b[3],c[3])));j<=Math.min(h-1,Math.ceil(Math.max(a[3],b[3],c[3])));j++)for(let i=Math.max(0,Math.floor(Math.min(a[2],b[2],c[2])));i<=Math.min(w-1,Math.ceil(Math.max(a[2],b[2],c[2])));i++){
 let X=i+.5,Y=j+.5,u=((b[3]-c[3])*(X-c[2])+(c[2]-b[2])*(Y-c[3]))/den,v=((c[3]-a[3])*(X-c[2])+(a[2]-c[2])*(Y-c[3]))/den,t=1-u-v;if(u<-.00001||v<-.00001||t<-.00001)continue;
 const x=Math.max(0,Math.min(W-2,u*a[0]+v*b[0]+t*c[0]-.5)),y=Math.max(0,Math.min(H-2,u*a[1]+v*b[1]+t*c[1]-.5)),xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi;
 const q0=(yi*W+xi)*4,q1=q0+4,q2=q0+W*4,q3=q2+4,o=(j*w+i)*4,a0=(1-fx)*(1-fy)*src[q0+3],a1=fx*(1-fy)*src[q1+3],a2=(1-fx)*fy*src[q2+3],a3=fx*fy*src[q3+3],aa=(a0+a1+a2+a3)/255;
 if(aa>0)for(let k=0;k<3;k++)dst[o+k]=(a0*src[q0+k]+a1*src[q1+k]+a2*src[q2+k]+a3*src[q3+k])/255+base.data[o+k]*(1-aa);
 }}
 ctx.putImageData(new ImageData(dst,w,h),0,0);
}
function renderPose(p){if(!ready)return;p=Math.max(0,Math.min(1,p));ctx.setTransform(S,0,0,S,0,-OY*S);ctx.clearRect(0,OY,W,H);ctx.drawImage(p>=1-1e-8?right:clean,0,0);if(p>=1-1e-8)return;const q=1-p,c=config(g,q);drawStack(q);drawCable(c);drawMesh(g,src,q,c);if(deferPulleyClip)return;ctx.save();ctx.setTransform(S,0,0,S,0,-OY*S);ctx.beginPath();ctx.rect(647,476,32,39);ctx.clip();ctx.drawImage(right,0,0);ctx.restore();
// Restore exact stationary pixel regions, outside arm/cable/upper stack envelopes.
const pix=ctx.getImageData(0,0,can.width,can.height);for(let y=0;y<can.height;y++)for(let x=0;x<can.width;x++){const X=(x+.5)/S,Y=(y+.5)/S+OY;const keep=(Y<410||Y>532||X<112||X>663)&&(X<693||X>761||Y<319||Y>496);if(keep){const i=(y*can.width+x)*4;for(let k=0;k<4;k++)pix.data[i+k]=baseline.data[i+k]}}ctx.putImageData(pix,0,0);
};

 setup();
 return frame=>{if(!Number.isInteger(frame)||frame<0||frame>34)throw new Error('Invalid cable row frame');renderPose((1-Math.cos(Math.PI*frame/17))/2);};
}
