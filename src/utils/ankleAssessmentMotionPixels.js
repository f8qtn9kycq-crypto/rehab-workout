// Source-specific ankle mesh calculation, no DOM or canvas APIs.
import cfg from './ankleAssessmentMotionGeometry.json';
const S=.72,OX=0,OY=0,W=1774,H=887;
const smooth=(a,b,v)=>{let t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t)};
export function prepareAnkleAssessment(raw,mask){
 if(raw.length!==W*H*4||mask.length!==raw.length)throw new Error('Unexpected source arrays');
 const background=new Uint8ClampedArray(raw),subject=new Uint8ClampedArray(raw);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const o=(y*W+x)*4,a=Math.round(mask[o+3]*(1-smooth(740,775,y)));
  if(a>0){const src=(y*W+640)*4;for(let k=0;k<3;k++)background[o+k]=(raw[o+k]*(255-a)+raw[src+k]*a)/255;}
  subject[o+3]=a;
 }
 return {background,subject};
}
export function createAnkleAssessmentPatchComputer(source,base){
 if(base.length!==510*610*4)throw new Error('Unexpected base');
 const grid={x:12,y:70,h:5,w:Math.ceil((631-12)/5)+1,n:Math.ceil((805-70)/5)+1};
 // The fixed grid's radial terms do not depend on the phase. Compute once
 // after explicit playback request, not on page render or every frame.
 const pointCount=cfg.pts.length,vertexCount=grid.w*grid.n;
 const radial=new Float64Array(vertexCount*pointCount),coords=[];
 for(let j=0;j<grid.n;j++)for(let i=0;i<grid.w;i++){
  const x=grid.x+i*grid.h,y=grid.y+j*grid.h;
  const X=(x-cfg.center[0])/cfg.scale,Y=(y-cfg.center[1])/cfg.scale,z=coords.length;
  coords.push([x,y,X,Y,1-smooth(740,775,y)]);
  for(let k=0;k<pointCount;k++){const xx=X-cfg.pts[k][0],yy=Y-cfg.pts[k][1],r=xx*xx+yy*yy;radial[z*pointCount+k]=r>1e-12?r*Math.log(r):0;}
 }
 function mapVertices(p){
  const q=p*32,k=Math.min(31,Math.floor(q)),f=q-k,w0=cfg.weights[k],w1=cfg.weights[k+1];
  const weights=w0.map((v,i)=>[v[0]*(1-f)+w1[i][0]*f,v[1]*(1-f)+w1[i][1]*f]);
  const n=pointCount;
  return coords.map(([x,y,X,Y,w],z)=>{
   let dx=weights[n][0]+X*weights[n+1][0]+Y*weights[n+2][0],dy=weights[n][1]+X*weights[n+1][1]+Y*weights[n+2][1];
   for(let i=0;i<n;i++){const a=radial[z*n+i];if(a){dx+=weights[i][0]*a;dy+=weights[i][1]*a;}}
   return [x,y,(x+dx*w-OX)*S,(y+dy*w-OY)*S];
  });
 }
 function drawMesh(p){
 const dst=new Uint8ClampedArray(base),w=510,h=610,src=source;
 const verts=mapVertices(p);
 const alphaAt=(x,y)=>src[(Math.min(H-1,Math.round(y))*W+Math.min(W-1,Math.round(x)))*4+3];
 for(let j=0;j<grid.n-1;j++)for(let i=0;i<grid.w-1;i++){
 const z=j*grid.w+i,a=verts[z],b=verts[z+1],c=verts[z+grid.w],d=verts[z+grid.w+1];
 if(!alphaAt(a[0],a[1])&&!alphaAt(b[0],b[1])&&!alphaAt(c[0],c[1])&&!alphaAt(d[0],d[1])&&!alphaAt((a[0]+d[0])/2,(a[1]+d[1])/2))continue;
 tri(a,b,c);tri(b,d,c);
 }
 function tri(a,b,c){
   const den=(b[3]-c[3])*(a[2]-c[2])+(c[2]-b[2])*(a[3]-c[3]);if(Math.abs(den)<1e-6)return;
   const minx=Math.max(0,Math.floor(Math.min(a[2],b[2],c[2]))),maxx=Math.min(w-1,Math.ceil(Math.max(a[2],b[2],c[2]))),miny=Math.max(0,Math.floor(Math.min(a[3],b[3],c[3]))),maxy=Math.min(h-1,Math.ceil(Math.max(a[3],b[3],c[3])));
   for(let j=miny;j<=maxy;j++)for(let i=minx;i<=maxx;i++){
    const X=i+.5,Y=j+.5,u=((b[3]-c[3])*(X-c[2])+(c[2]-b[2])*(Y-c[3]))/den,v=((c[3]-a[3])*(X-c[2])+(a[2]-c[2])*(Y-c[3]))/den,t=1-u-v;if(u<-.00001||v<-.00001||t<-.00001)continue;
    // Do not paint onto the wall or over the immovable floor contact strip.
    if(X>=657*S||Y>=775*S)continue;
    const x=Math.max(0,Math.min(W-2,u*a[0]+v*b[0]+t*c[0]-.5)),y=Math.max(0,Math.min(H-2,u*a[1]+v*b[1]+t*c[1]-.5)),xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi;
    const q0=(yi*W+xi)*4,q1=q0+4,q2=q0+W*4,q3=q2+4,o=(j*w+i)*4;
    const a0=(1-fx)*(1-fy)*src[q0+3],a1=fx*(1-fy)*src[q1+3],a2=(1-fx)*fy*src[q2+3],a3=fx*fy*src[q3+3],aa=(a0+a1+a2+a3)/255;
    if(aa>0){for(let k=0;k<3;k++)dst[o+k]=(a0*src[q0+k]+a1*src[q1+k]+a2*src[q2+k]+a3*src[q3+k])/255+base[o+k]*(1-aa)}
   }
 }
 return dst;
}

 return frame=>{
  if(!Number.isInteger(frame)||frame<1||frame>32)throw new Error('Invalid ankle pose frame');
  const p=(1-Math.cos(Math.PI*frame/32))/2;
  const rendered=drawMesh(p),w=474,h=558,patch=new Uint8ClampedArray(w*h*4);
  for(let y=0;y<h;y++)patch.set(rendered.subarray(y*510*4,(y*510+w)*4),y*w*4);
  return {left:0,top:0,w,h,buffer:patch.buffer};
 };
}
