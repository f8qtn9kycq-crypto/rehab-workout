// Source-pixel mesh and exact original stable region. No new pose or cadence prescription.
const W=827,H=951,CW=530,CH=610,S=530/827,SY=610/951,cfg={"pts":[[-0.135,-0.385],[-0.225,-0.3325],[-0.2825,-0.2425],[-0.105,-0.2825],[-0.075,-0.185],[-0.05,-0.1],[-0.06,-0.0425],[-0.0875,0.0225],[-0.125,0.1075],[-0.1675,0.19],[-0.1775,0.21],[-0.2425,0.21],[-0.275,0.1725],[-0.265,0.115],[-0.255,0.0375],[-0.2375,-0.02],[-0.2125,-0.0575],[-0.25,-0.12],[-0.2875,-0.175],[-0.2,-0.085],[-0.225,-0.02],[-0.1875,0.05],[-0.205,0.1525],[-0.265,0.195],[-0.2475,0.22],[-0.185,0.2225],[-0.35,-0.3875],[-0.05,-0.4],[-0.35,-0.25],[-0.305,0.2525],[-0.2675,0.3025],[-0.24,0.4],[-0.195,0.4425],[-0.1425,0.41],[-0.165,0.33],[-0.18,0.2525]],"weights":[[-54.33602139715968,-83.63219069478902],[-24.739111243776357,1.0619477465530465],[-266.56273688282556,-291.7153766502359],[-33.217535955426385,-34.83657863836835],[-78.04586247012412,-348.5309419641786],[-141.65112399774054,-644.5291149633814],[-381.69384464313583,533.5430061424375],[101.91906566529975,-397.23835514970153],[-9.44598726896187,167.8573639834994],[793.1793817565731,-9887.967047118183],[1201.6956353892012,15874.179036290005],[-4570.869717025484,-8143.323180459514],[0.1734392688479356,1739.141794967477],[177.64077705824323,-790.4192000618871],[202.86530901353626,208.11151794681268],[-10477.63922851604,-2321.005595913872],[-8369.104002271784,-8415.477371573981],[-218.94099917647713,-1314.6749241529676],[583.6983663043227,266.36575874638794],[4497.257169188788,7283.338756368027],[15497.953952538996,5403.026191863767],[-1405.8748886248145,-53.45719742084801],[-180.2923037774588,2479.575883263982],[1542.2908575511083,-1030.9283422370086],[3094.49999845225,7495.049841247977],[-1451.2796334940003,-7519.239165040034],[-29.465235010515073,71.88511342554597],[131.21904470292893,235.23079834955996],[83.05404094773967,-2.1135142019554527],[-437.89791359328655,-443.83262854662075],[132.95668059356203,-349.4815891795988],[10.895643529287327,49.7198194632565],[28.53081698768881,-138.3447622464248],[12.800761820165405,150.55294295194017],[-48.81027688275961,13.714376582874479],[87.23548146322166,238.39292687343217],[-14.122850579720271,7.074398210459251],[-23.841364112883117,-90.80350598870967],[18.63381960878258,51.81972368828955]],"center":[440,600],"scale":400};
const smooth=(a,b,v)=>{let t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t)};
let subject,base,baseline,field;
function prepareSource(R,m){const background=new Uint8ClampedArray(R),subject=new Uint8ClampedArray(R);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const inx=(y*W+x)*4,r=R[inx],g=R[inx+1],b=R[inx+2],contrast=Math.max(Math.abs(r-R[(y*W+700)*4]),Math.abs(g-R[(y*W+700)*4+1]),Math.abs(b-R[(y*W+700)*4+2]));let alpha=m[inx+3]/255*smooth(4,13,contrast);
 if(x<312||y<674)alpha=0;subject[inx+3]=alpha*255;
 // Clean moving source only in lower leg envelope; upper pelvis same-source trouser fills under the overlap.
 let erase=m[inx+3]/255;if(x<312||y<448)erase=0;
 if(erase){let sample=(y*W+700)*4;if(y<525&&x<386-(y-448)*.24)sample=(500*W+290)*4;for(let k=0;k<3;k++)background[inx+k]=R[inx+k]*(1-erase)+R[sample+k]*erase;}
 }
return {background,subject};
}
function makeField(){ const step=4,cols=Math.ceil(W/step)+1,rows=Math.ceil(H/step)+1,v=[];
 function full(x,y){const X=(x-cfg.center[0])/cfg.scale,Y=(y-cfg.center[1])/cfg.scale,n=cfg.pts.length;let dx=cfg.weights[n][0]+X*cfg.weights[n+1][0]+Y*cfg.weights[n+2][0],dy=cfg.weights[n][1]+X*cfg.weights[n+1][1]+Y*cfg.weights[n+2][1];for(let i=0;i<n;i++){let xx=X-cfg.pts[i][0],yy=Y-cfg.pts[i][1],r=xx*xx+yy*yy;if(r>1e-12){let a=r*Math.log(r);dx+=cfg.weights[i][0]*a;dy+=cfg.weights[i][1]*a}}let blend=smooth(450,480,y);return[dx*blend,dy*blend]}
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++)v.push(full(i*step,j*step));
 return (x,y)=>{let X=x/step,Y=y/step;if(X<0||Y<0||X>=cols-1||Y>=rows-1)return[0,0];let i=Math.floor(X),j=Math.floor(Y),fx=X-i,fy=Y-j,k=j*cols+i,a=v[k],b=v[k+1],c=v[k+cols],d=v[k+cols+1];return [((1-fx)*a[0]+fx*b[0])*(1-fy)+((1-fx)*c[0]+fx*d[0])*fy,((1-fx)*a[1]+fx*b[1])*(1-fy)+((1-fx)*c[1]+fx*d[1])*fy]};
 }
// Keep the planted shoe on the left; the first moving-sole frames extend
// below the old y=872 boundary. Restore the distant floor separately at y=910.
function stanceEdge(y){if(y<530)return 325;if(y<645)return 325-(y-530)*.105;if(y<780)return 313-(y-645)*.09;if(y<800)return 302;return 323}
function warp(g,p,t,c){const [dx,dy]=field(...p),a=-.24*t,cx=351,cy=690,xx=p[0]-cx,yy=p[1]-cy;const fx=cx+5*t+xx*Math.cos(a)-yy*Math.sin(a),fy=cy+101*t+xx*Math.sin(a)+yy*Math.cos(a);let m=smooth(665,693,p[1]);return [(p[0]+dx*t)*(1-m)+fx*m,(p[1]+dy*t)*(1-m)+fy*m]}
const g={grid:[307,442,430,793]},OY=0;
function drawMesh(g,src,t,c){
 const dst=new Uint8ClampedArray(base),w=CW,h=CH,step=3,cols=Math.ceil((g.grid[2]-g.grid[0])/step)+1,rows=Math.ceil((g.grid[3]-g.grid[1])/step)+1,verts=[];
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){let x=g.grid[0]+i*step,y=g.grid[1]+j*step,[dx,dy]=warp(g,[x,y],t,c);verts.push([x,y,dx*S,(dy-OY)*SY])}
 const alphaAt=(x,y)=>src[(Math.min(H-1,Math.round(y))*W+Math.min(W-1,Math.round(x)))*4+3];
 for(let j=0;j<rows-1;j++)for(let i=0;i<cols-1;i++){let z=j*cols+i,a=verts[z],b=verts[z+1],c=verts[z+cols],d=verts[z+cols+1];if(!alphaAt(a[0],a[1])&&!alphaAt(b[0],b[1])&&!alphaAt(c[0],c[1])&&!alphaAt(d[0],d[1])&&!alphaAt((a[0]+d[0])/2,(a[1]+d[1])/2))continue;tri(a,b,c);tri(b,d,c)}
 function tri(a,b,c){let den=(b[3]-c[3])*(a[2]-c[2])+(c[2]-b[2])*(a[3]-c[3]);if(Math.abs(den)<1e-6)return;
 for(let j=Math.max(0,Math.floor(Math.min(a[3],b[3],c[3])));j<=Math.min(h-1,Math.ceil(Math.max(a[3],b[3],c[3])));j++)for(let i=Math.max(0,Math.floor(Math.min(a[2],b[2],c[2])));i<=Math.min(w-1,Math.ceil(Math.max(a[2],b[2],c[2])));i++){
 let X=i+.5,Y=j+.5,u=((b[3]-c[3])*(X-c[2])+(c[2]-b[2])*(Y-c[3]))/den,v=((c[3]-a[3])*(X-c[2])+(a[2]-c[2])*(Y-c[3]))/den,t=1-u-v;if(u<-.00001||v<-.00001||t<-.00001)continue;
 const x=Math.max(0,Math.min(W-2,u*a[0]+v*b[0]+t*c[0]-.5)),y=Math.max(0,Math.min(H-2,u*a[1]+v*b[1]+t*c[1]-.5)),xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi;
 const q0=(yi*W+xi)*4,q1=q0+4,q2=q0+W*4,q3=q2+4,o=(j*w+i)*4,a0=(1-fx)*(1-fy)*src[q0+3],a1=fx*(1-fy)*src[q1+3],a2=(1-fx)*fy*src[q2+3],a3=fx*fy*src[q3+3],aa=(a0+a1+a2+a3)/255;
 if(aa>0)for(let k=0;k<3;k++)dst[o+k]=(a0*src[q0+k]+a1*src[q1+k]+a2*src[q2+k]+a3*src[q3+k])/255+base[o+k]*(1-aa);
 }}
 return dst;
}

self.onmessage=({data})=>{
 try{
  if(data.type==='init'){
   const raw=new Uint8ClampedArray(data.raw),mask=new Uint8ClampedArray(data.mask);
   if(raw.length!==W*H*4||mask.length!==raw.length)throw Error('Invalid source');
   const prepared=prepareSource(raw,mask);subject=prepared.subject;field=makeField();
   self.postMessage({background:prepared.background.buffer},[prepared.background.buffer]);
  }else if(data.type==='base'&&subject){base=new Uint8ClampedArray(data.base);baseline=new Uint8ClampedArray(data.baseline);if(base.length!==CW*CH*4||baseline.length!==base.length)throw Error('Invalid baseline');self.postMessage({ready:true});}
  else if(data.type==='phase'&&base){const phase=Number(data.phase);if(!Number.isInteger(phase)||phase<0||phase>=28)throw Error('Invalid phase');const t=smooth(0,28,phase),buffer=drawMesh(g,subject,1-t,null).buffer;self.postMessage({phase,mesh:buffer},[buffer]);}
  else if(data.type==='stable'&&base){const pix=new Uint8ClampedArray(data.buffer);if(pix.length!==CW*CH*4)throw Error('Invalid phase pixels');
   for(let y=0;y<CH;y++)for(let x=0;x<CW;x++){const X=(x+.5)/S,Y=(y+.5)/SY;if(Y<448||X<stanceEdge(Y)||X>432||Y>=910){const i=(y*CW+x)*4;for(let k=0;k<4;k++)pix[i+k]=baseline[i+k]}}
   self.postMessage({phase:data.phase,buffer:pix.buffer},[pix.buffer]);
  }else throw Error('Unexpected single-leg stand worker request');
 }catch{self.postMessage({error:true});}
};
