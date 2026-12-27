// Exact #450 terminal projected-motion prototype. Source and linkage geometry
// are preserved; machine ratio, full range and clinical knee angle not inferred.
export function createLegExtensionMotionRenderer(can,im,canvasFactory=()=>document.createElement('canvas'),deferPivotClip=false){
const ctx=can.getContext('2d'),S=510/887,W=887,H=887,P=[474,528];
if(!ctx||(im.naturalWidth??im.width)!==1774||(im.naturalHeight??im.height)!==887)throw Error('Unexpected leg-extension source');
const smooth=(a,b,v)=>{let t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t)};
const poly=[[474,448],[493,448],[530,456],[578,468],[625,480],[669,490],[697,470],[713,464],[727,465],[740,473],[748,487],[747,501],[758,492],[770,479],[782,476],[791,481],[796,491],[793,505],[806,493],[819,491],[829,498],[834,510],[833,526],[826,549],[816,572],[800,591],[786,604],[773,612],[761,612],[750,624],[737,627],[722,622],[704,610],[690,599],[681,591],[669,589],[656,581],[644,582],[616,575],[586,569],[555,563],[530,558],[500,548],[474,548]];
let source,backdrop,right;
const grid={x:465,y:438,h:3,w:Math.ceil((845-465)/3)+1,n:Math.ceil((635-438)/3)+1};
function setup(){
 const canvas=canvasFactory();canvas.width=W;canvas.height=H;const g=canvas.getContext('2d',{willReadFrequently:true});g.drawImage(im,887,0,887,887,0,0,W,H);const raw=g.getImageData(0,0,W,H);right=canvas;
 const lc=canvasFactory();lc.width=W;lc.height=H;const l=lc.getContext('2d',{willReadFrequently:true});l.drawImage(im,0,0,887,887,0,0,W,H);const left=l.getImageData(0,0,W,H);
 const mask=canvasFactory();mask.width=W;mask.height=H;const m=mask.getContext('2d',{willReadFrequently:true});m.beginPath();poly.forEach(([x,y],i)=>i?m.lineTo(x,y):m.moveTo(x,y));m.closePath();m.fill();m.lineWidth=10;m.lineJoin='round';m.stroke();
 const maskData=m.getImageData(0,0,W,H).data,bg=new ImageData(new Uint8ClampedArray(raw.data),W,H),subject=new Uint8ClampedArray(raw.data);
 // The opposite approved panel exposes the same plain background to the
 // right of the tower. Identify only its exterior connected background;
 // matching cream pixels enclosed by the shoe outline must stay in the shoe.
 // Retain the contiguous raised roller/shoe silhouette, including edges.
 const X0=685,Y0=430,RW=161,RH=206,N=RW*RH,dd=new Uint8Array(N);
 const exterior=new Uint8Array(N),foreground=new Uint8Array(N),queue=new Int32Array(N);
 for(let y=0;y<RH;y++)for(let x=0;x<RW;x++){
  const o=((y+Y0)*W+x+X0)*4;
  dd[y*RW+x]=Math.max(Math.abs(raw.data[o]-left.data[o]),Math.abs(raw.data[o+1]-left.data[o+1]),Math.abs(raw.data[o+2]-left.data[o+2]));
 }
 function flood(mark,allowed,seeds){
  let read=0,write=0;
  function push(i){if(!mark[i]&&allowed(i)){mark[i]=1;queue[write++]=i;}}
  for(const i of seeds)push(i);
  while(read<write){const i=queue[read++],x=i%RW,y=Math.floor(i/RW);if(x>0)push(i-1);if(x+1<RW)push(i+1);if(y>0)push(i-RW);if(y+1<RH)push(i+RW);}
 }
 const edges=[];for(let x=0;x<RW;x++){edges.push(x,(RH-1)*RW+x);}for(let y=0;y<RH;y++){edges.push(y*RW,y*RW+RW-1);}
 flood(exterior,i=>dd[i]<=5,edges);
 flood(foreground,i=>!exterior[i],[(500-Y0)*RW+700-X0]);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const o=(y*W+x)*4;
  if(x>=X0&&x<X0+RW&&y>=Y0&&y<Y0+RH){
   const i=(y-Y0)*RW+x-X0;
   subject[o+3]=foreground[i]?255:0;
   // This rectangle contains only background in the opposite panel. Restore
   // it underneath the complete source silhouette and isolated edge specks.
   if(foreground[i]||dd[i]>5)for(let k=0;k<3;k++)bg.data[o+k]=left.data[o+k];
   continue;
  }
  let a=Math.round(maskData[o+3]*smooth(467,478,x));subject[o+3]=a;
  if(a===0)continue;
  let src=raw.data,si=o;
  // Use unchanged machine/background pixels in the opposite panel wherever visible.
  // Within the narrow mutually-occluded tower, continue nearby original vertical tone.
  if(x<506 && y<548){src=left.data;si=o}
  else if(x>=589 && x<680 && y<620){src=left.data;si=o}
  else if(x>=685){src=left.data;si=o}
  else if(x>=680){si=(y*W+860)*4}
  else if(y<551){si=(385*W+x)*4}
  else {si=(615*W+x)*4}
  for(let k=0;k<3;k++)bg.data[o+k]=(raw.data[o+k]*(255-a)+src[si+k]*a)/255;
 }
 const bc=canvasFactory();bc.width=W;bc.height=H;bc.getContext('2d').putImageData(bg,0,0);backdrop=bc;source=subject;
}
function warp(x,y,t){
 const a=(1-t)*.5*(Math.atan2(159,2)-Math.atan2(32,162));
 const dx=x-P[0],dy=y-P[1],r=Math.hypot(dx,dy);
 // At the interface of stable thigh and lower knee, taper motion to retain continuous contour.
 // The machine lever and shin pad rotate as one linkage about the exact source pivot.
 const w=smooth(470,510,x);
 const q=a*w,rx=dx*Math.cos(q)-dy*Math.sin(q),ry=dx*Math.sin(q)+dy*Math.cos(q);
 let out=[P[0]+rx,P[1]+ry];
 // The original starting panel depicts a more neutral foot relative to the shin.
 // Rotate the shoe modestly at its own ankle rather than driving the toes downward.
 const A=[690,575], ax=A[0]-P[0],ay=A[1]-P[1], Q=[P[0]+ax*Math.cos(a)-ay*Math.sin(a),P[1]+ax*Math.sin(a)+ay*Math.cos(a)];
 const f=-.20*(1-t)*smooth(681,727,x), ux=out[0]-Q[0],uy=out[1]-Q[1];
 return [Q[0]+ux*Math.cos(f)-uy*Math.sin(f),Q[1]+ux*Math.sin(f)+uy*Math.cos(f)];
}
function drawMesh(t){
 const base=ctx.getImageData(0,0,can.width,can.height),dst=new Uint8ClampedArray(base.data),w=can.width,h=can.height,src=source,verts=[];
 for(let j=0;j<grid.n;j++)for(let i=0;i<grid.w;i++){let x=grid.x+i*grid.h,y=grid.y+j*grid.h,[dx,dy]=warp(x,y,t);verts.push([x,y,dx*S,dy*S])}
 const alphaAt=(x,y)=>src[(Math.min(H-1,Math.round(y))*W+Math.min(W-1,Math.round(x)))*4+3];
 for(let j=0;j<grid.n-1;j++)for(let i=0;i<grid.w-1;i++){let z=j*grid.w+i,a=verts[z],b=verts[z+1],c=verts[z+grid.w],d=verts[z+grid.w+1];if(!alphaAt(a[0],a[1])&&!alphaAt(b[0],b[1])&&!alphaAt(c[0],c[1])&&!alphaAt(d[0],d[1])&&!alphaAt((a[0]+d[0])/2,(a[1]+d[1])/2))continue;tri(a,b,c);tri(b,d,c)}
 function tri(a,b,c){let den=(b[3]-c[3])*(a[2]-c[2])+(c[2]-b[2])*(a[3]-c[3]);if(Math.abs(den)<1e-6)return;
 for(let j=Math.max(0,Math.floor(Math.min(a[3],b[3],c[3])));j<=Math.min(h-1,Math.ceil(Math.max(a[3],b[3],c[3])));j++)for(let i=Math.max(0,Math.floor(Math.min(a[2],b[2],c[2])));i<=Math.min(w-1,Math.ceil(Math.max(a[2],b[2],c[2])));i++){
 let X=i+.5,Y=j+.5,u=((b[3]-c[3])*(X-c[2])+(c[2]-b[2])*(Y-c[3]))/den,v=((c[3]-a[3])*(X-c[2])+(a[2]-c[2])*(Y-c[3]))/den,t=1-u-v;if(u<-.00001||v<-.00001||t<-.00001)continue;
 const x=Math.max(0,Math.min(W-2,u*a[0]+v*b[0]+t*c[0]-.5)),y=Math.max(0,Math.min(H-2,u*a[1]+v*b[1]+t*c[1]-.5)),xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi;
 const q0=(yi*W+xi)*4,q1=q0+4,q2=q0+W*4,q3=q2+4,o=(j*w+i)*4,a0=(1-fx)*(1-fy)*src[q0+3],a1=fx*(1-fy)*src[q1+3],a2=(1-fx)*fy*src[q2+3],a3=fx*fy*src[q3+3],aa=(a0+a1+a2+a3)/255;
 if(aa>0)for(let k=0;k<3;k++)dst[o+k]=(a0*src[q0+k]+a1*src[q1+k]+a2*src[q2+k]+a3*src[q3+k])/255+base.data[o+k]*(1-aa);
 }
 }
 ctx.putImageData(new ImageData(dst,w,h),0,0);if(deferPivotClip)return;
 // Keep exact, fixed pivot face in front of rotating lever at every phase.
 ctx.save();ctx.setTransform(S,0,0,S,0,0);ctx.beginPath();ctx.arc(474,528,22,0,Math.PI*2);ctx.clip();ctx.drawImage(right,0,0);ctx.restore();
}
function renderPose(t){if(!source)return;t=Math.max(0,Math.min(1,t));ctx.setTransform(S,0,0,S,0,0);ctx.clearRect(0,0,W,H);ctx.drawImage(t>1-1e-8?right:backdrop,0,0);if(t<1-1e-8)drawMesh(t);};

setup();
return frame=>{if(!Number.isInteger(frame)||frame<0||frame>40)throw Error('Invalid leg-extension frame');renderPose((1-Math.cos(Math.PI*frame/20))/2);};
}
