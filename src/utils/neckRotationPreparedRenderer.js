// Original endpoints with illustrative interpolation between source-traced contours. No full ROM, dose, or force.
export async function createNeckRotationPreparedRenderer(can,im,signal){
 const ctx=can.getContext('2d'),W=793,H=992,S=470/793;
 if(!ctx||im.naturalWidth!==1586||im.naturalHeight!==992)throw Error('Unexpected neck rotation source');
 const yieldTask=()=>new Promise(resolve=>setTimeout(resolve,0));
 const check=()=>{if(signal?.aborted)throw Error('Animation cancelled')};
const smooth=(a,b,v)=>{let t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t)};
let A,B,left,right,ready=false;
function sample(buf,x,y,k){x=Math.max(0,Math.min(W-2,x-.5));y=Math.max(0,Math.min(H-2,y-.5));const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,o=(iy*W+ix)*4+k;const a=buf[o]*(1-fx)+buf[o+4]*fx,b=buf[o+W*4]*(1-fx)+buf[o+W*4+4]*fx;return a*(1-fy)+b*fy}
// The previous standalone prototype built an unused TPS field. Omit that dead
// work: the rendered path uses only native endpoint images and traced contours.
const pair=document.createElement('canvas');pair.width=1586;pair.height=992;
const pc=pair.getContext('2d',{willReadFrequently:true});if(!pc)throw Error('Canvas unavailable');
pc.drawImage(im,0,0);await yieldTask();check();
A=pc.getImageData(0,0,W,H).data;await yieldTask();check();
B=pc.getImageData(W,0,W,H).data;await yieldTask();check();
left=document.createElement('canvas');right=document.createElement('canvas');for(const c of [left,right]){c.width=W;c.height=H}
left.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(A),W,H),0,0);await yieldTask();check();
right.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(B),W,H),0,0);await yieldTask();check();ready=true;
// Cubic contours traced from exact front and turned image pair. No facial features invented.
// Face trace includes the far ear progressively occluded by the turned head silhouette.
const HAIR_A=[[311,157],[300,145,297,118,301,103],[304,85,313,76,318,71],[323,53,343,41,361,42],[387,27,418,26,449,57],[474,60,483,80,483,110],[489,129,479,152,473,165],[469,185,463,204,454,214],[414,228,367,228,327,211],[318,196,310,176,311,157]];
const HAIR_B=[[304,157],[290,147,286,121,290,106],[295,87,305,80,313,74],[318,54,343,41,363,42],[388,26,419,26,449,52],[474,57,483,75,481,102],[486,120,479,144,479,158],[479,181,472,207,466,222],[430,245,375,244,330,222],[320,211,305,180,304,157]];
const FACE_A=[[321,171],[315,154,303,148,300,162],[294,175,300,193,307,203],[314,214,322,213,326,205],[329,229,342,252,363,265],[382,278,405,279,425,267],[447,253,456,231,461,209],[469,215,479,203,484,188],[489,171,484,152,474,153],[468,154,465,164,463,171],[464,154,460,140,458,126],[458,109,455,97,445,89],[432,77,419,96,403,92],[381,98,360,87,343,79],[337,85,330,95,329,112],[330,133,319,145,321,171]];
const FACE_B=[[347,171],[339,150,324,141,310,148],[297,154,297,176,305,190],[314,206,330,214,341,210],[345,229,361,249,388,263],[411,273,435,281,454,274],[470,269,472,247,476,226],[478,219,480,207,480,195],[482,184,480,174,480,166],[481,163,482,155,481,151],[481,139,479,126,476,115],[474,100,466,93,456,84],[443,95,430,96,410,90],[391,85,375,84,369,99],[370,117,365,130,357,140],[347,151,351,163,347,171]];
const NECK_A=[[334,238],[335,260,335,283,331,297],[323,304,327,318,349,328],[373,340,413,340,438,327],[453,319,459,306,451,297],[449,282,449,257,449,238]];
const NECK_B=[[329,208],[331,245,333,282,330,296],[323,305,327,318,350,328],[373,340,414,340,439,327],[454,319,459,306,451,298],[445,284,444,274,444,252]];
function contour(a,b,p,fill,openStroke=false){ctx.beginPath();a.forEach((arr,i)=>{let c=arr.map((z,j)=>z+(b[i][j]-z)*p);if(i===0)ctx.moveTo(...c);else ctx.bezierCurveTo(...c)});if(!openStroke)ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle='#10251f';ctx.lineWidth=5.0;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke()}
function gradient(x,y,r,g,b,dx,dy,rr,gg,bb){let a=ctx.createLinearGradient(x,y,x+dx,y+dy);a.addColorStop(0,'rgb('+r+','+g+','+b+')');a.addColorStop(1,'rgb('+rr+','+gg+','+bb+')');return a}
function renderPose(p){if(!ready)return;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,can.width,can.height);ctx.drawImage(left,0,0,W,H,0,0,can.width,can.height);if(p<=1e-8)return;
 if(p>=1-1e-8){ctx.save();ctx.beginPath();ctx.rect(1,0,can.width-1,Math.floor(360*S));ctx.clip();ctx.drawImage(right,0,0,W,H,0,0,can.width,can.height);ctx.restore();return}
 // Remove only the head and upper neck above the shared collar; sample the exact beige source background.
 const out=ctx.getImageData(0,0,can.width,can.height),D=out.data,sy=can.height/H;
 for(let j=0;j<Math.floor(306*S);j++)for(let i=Math.floor(275*S);i<Math.ceil(500*S);i++){let X=(i+.5)/S,Y=(j+.5)/sy,o=(j*can.width+i)*4;if(Y>290&&(X<329||X>456))continue;for(let k=0;k<3;k++)D[o+k]=sample(A,530,Y,k)}
 ctx.putImageData(out,0,0);ctx.save();ctx.setTransform(S,0,0,sy,0,0);
 const skin=gradient(310,120,240,188,152,160,158,242,190,153);
 contour(NECK_A,NECK_B,p,skin,true);
 contour(HAIR_A,HAIR_B,p,gradient(310,45,92,74,61,120,140,90,74,60));
 contour(FACE_A,FACE_B,p,skin);
 ctx.restore();
};

const valid=frame=>Number.isInteger(frame)&&frame>=0&&frame<=28&&!signal?.aborted;
return {has:valid,prepare:async frame=>{if(!valid(frame))throw Error('Invalid frame');},draw:frame=>{if(!valid(frame))throw Error('Invalid frame');renderPose(smooth(0,28,frame));}};
}
