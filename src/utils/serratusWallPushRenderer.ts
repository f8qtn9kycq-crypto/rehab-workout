import type { PreparedMotionRenderer } from './exerciseMotionRenderer';

const SOURCE_WIDTH = 827, SOURCE_HEIGHT = 951, WIDTH = 414, HEIGHT = 475;
const FRAMES = 40;
const X0 = 105, X1 = 251, Y0 = 90, Y1 = 208;
const PW = X1-X0, PH = Y1-Y0;
const sx = WIDTH/SOURCE_WIDTH, sy = HEIGHT/SOURCE_HEIGHT;

// Source coordinates: y, left contour, left endpoint delta, spine anchor,
// spine delta, right contour, right endpoint delta, right fixed boundary.
// Measured against the authored panel pair at an 827px horizontal offset.
// The far palm is preserved by freezing x >= 430 above its lower boundary.
const ROWS = [
  [180,294,0,320,0,350,0,430],
  [190,281,-1,320,0,357,1,430],
  [200,265,-1,317,1,373,2,430],
  [210,250,-2,314,2,418,1,430],
  [220,242,-3,310,3,430,0,438],
  [230,238,-4,307,4,430,0,438],
  [240,237,-6,306,4,430,0,438],
  [245,237,-7,306,4,459,2,500],
  [255,239,-8,306,4,458,2,500],
  [265,242,-9,306,4,455,2,500],
  [275,249,-13,307,4,450,2,500],
  [285,253,-11,308,4,442,2,500],
  [290,255,-11,308,4,413,6,500],
  [300,258,-10,309,4,410,5,500],
  [310,261,-9,309,4,407,3,500],
  [320,265,-9,310,3,404,3,500],
  [330,267,-8,310,3,402,2,500],
  [340,270,-8,311,2,401,0,500],
  [350,271,-6,311,2,400,0,500],
  [360,272,-5,312,1,399,0,500],
  [370,272,-4,312,1,399,0,500],
  [380,270,-3,313,1,399,0,500],
  [390,270,-1,313,0,400,0,500],
  [400,268,-1,313,0,401,0,500],
  [415,265,0,313,0,403,0,500],
] as const;

const phase = (frame:number) => Math.min(frame,FRAMES-frame);
export function serratusWallPushProgress(frame:number) {
  if(!Number.isInteger(frame)||frame<0||frame>=FRAMES)throw Error('Invalid serratus wall push frame');
  return (1-Math.cos(2*Math.PI*frame/FRAMES))/2;
}

function rowAt(y:number) {
  if(y <= ROWS[0][0])return [...ROWS[0]];
  if(y >= ROWS[ROWS.length-1][0])return [...ROWS[ROWS.length-1]];
  const upper=ROWS.findIndex(row=>row[0]>=y), a=ROWS[upper-1],b=ROWS[upper];
  const q=(y-a[0])/(b[0]-a[0]);
  return a.map((v,i)=>v+(b[i]-v)*q);
}

// Continuous, monotonic piecewise-affine horizontal warp. It is fixed at the
// exterior wall border, hand-contact side, neck above y=180, and waist below
// y=415. The full upper body is one raster; no separately rotated limbs.
function reverseX(x:number, y:number,p:number) {
  if(p===0||y<=180||y>=415)return x;
  const [,l,dl,c,dc,rawR,rawDr,rawStop]=rowAt(y);
  // The far hand reaches the sleeve at y≈241 in the source. Fade in the
  // upper-arm blending only below the last authored hand-contact row.
  const q=Math.max(0,Math.min(1,(y-245)/7));
  const r=430+(rawR-430)*q, dr=rawDr*q, stop=438+(rawStop-438)*q;
  // Above y=210 the right contour is inside the body, not the palm.
  const right=Math.min(r,rawR);
  const fixedL=210;
  if(x<=fixedL||x>=stop)return x;
  const from=[fixedL,l,c,right,stop], to=[fixedL,l+dl*p,c+dc*p,right+dr*p,stop];
  for(let i=0;i<4;i++)if(x<=to[i+1])return from[i]+(x-to[i])*(from[i+1]-from[i])/(to[i+1]-to[i]);
  return x;
}

export async function createSerratusWallPushRenderer(canvas:HTMLCanvasElement,image:HTMLImageElement,signal?:AbortSignal):Promise<PreparedMotionRenderer> {
  if(signal?.aborted||image.naturalWidth!==1654||image.naturalHeight!==951||canvas.width!==WIDTH||canvas.height!==HEIGHT)throw Error('Unexpected serratus wall push source');
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
  const make=()=>{const c=document.createElement('canvas');c.width=WIDTH;c.height=HEIGHT;return c};
  const base=make(), end=make(), arrows=make();
  const b=base.getContext('2d',{willReadFrequently:true}), e=end.getContext('2d',{willReadFrequently:true}), a=arrows.getContext('2d');
  if(!b||!e||!a)throw Error('Motion raster unavailable');
  b.drawImage(image,0,0,SOURCE_WIDTH,SOURCE_HEIGHT,0,0,WIDTH,HEIGHT);
  e.drawImage(image,SOURCE_WIDTH,0,SOURCE_WIDTH,SOURCE_HEIGHT,0,0,WIDTH,HEIGHT);
  const original=b.getImageData(X0,Y0,PW,PH), final=e.getImageData(0,0,WIDTH,HEIGHT);
  // Source author's teal arrows are a supplementary cue only, not the
  // movement itself. Extract their actual color/shape from the exact second
  // panel. No other source pixels from the moving panel are composited.
  const arrowData=a.createImageData(WIDTH,HEIGHT);
  for(let y=Math.floor(240*sy);y<=Math.ceil(291*sy);y++)for(let x=Math.floor(228*sx);x<=Math.ceil(410*sx);x++){
    const i=(y*WIDTH+x)*4, r=final.data[i],g=final.data[i+1],bl=final.data[i+2];
    if(bl-r>13&&g-r>14){
      arrowData.data[i]=r;arrowData.data[i+1]=g;arrowData.data[i+2]=bl;
      arrowData.data[i+3]=Math.min(255,Math.max(0,Math.round((bl-r-13)*255/46)));
    }
  }
  a.putImageData(arrowData,0,0);end.width=end.height=1;
  const frames=new Map<number,ImageData>();
  const valid=(frame:number)=>Number.isInteger(frame)&&frame>=0&&frame<FRAMES&&!signal?.aborted;
  function prepare(frame:number) {
    if(!valid(frame))return Promise.reject(Error('Serratus wall push frame unavailable'));
    const key=phase(frame);if(frames.has(key))return Promise.resolve();
    const p=serratusWallPushProgress(key), out=new ImageData(PW,PH);
    const src=original.data, dst=out.data;
    for(let y=0;y<PH;y++)for(let x=0;x<PW;x++){
      const i=(y*PW+x)*4;
      const q=reverseX((x+X0+.5)/sx,(y+Y0+.5)/sy,p)*sx-X0-.5;
      const clamped=Math.max(0,Math.min(PW-1,q)),lo=Math.floor(clamped),hi=Math.min(PW-1,lo+1), f=clamped-lo;
      const left=(y*PW+lo)*4,right=(y*PW+hi)*4;
      for(let k=0;k<4;k++)dst[i+k]=src[left+k]+(src[right+k]-src[left+k])*f;
    }
    frames.set(key,out);return Promise.resolve();
  }
  function draw(frame:number){
    if(!valid(frame))throw Error('Serratus wall push frame unavailable');
    const cached=frames.get(phase(frame));if(!cached)throw Error('Motion phase not ready');
    ctx!.setTransform(1,0,0,1,0,0);ctx!.clearRect(0,0,WIDTH,HEIGHT);ctx!.drawImage(base,0,0);
    ctx!.putImageData(cached,X0,Y0);
    const p=serratusWallPushProgress(frame);
    if(p>.45){
      ctx!.globalAlpha=Math.min(1,(p-.45)/.55);
      // At intermediate expansion the cue retains a small inset from the
      // far shoulder. Its terminal placement is the authored source.
      ctx!.drawImage(arrows,0,0,164,HEIGHT,(1-p)*5,0,164,HEIGHT);
      ctx!.drawImage(arrows,164,0,WIDTH-164,HEIGHT,164-(1-p),0,WIDTH-164,HEIGHT);
      ctx!.globalAlpha=1;
    }
    ctx!.resetTransform();
  }
  signal?.addEventListener('abort',()=>{frames.clear();base.width=base.height=arrows.width=arrows.height=1},{once:true});
  // The shared preview prepares phases 1..39 after construction; phase 0
  // must already be available before the first visible draw.
  await prepare(0);
  if(signal?.aborted)throw Error('Serratus wall push frame unavailable');
  return {has:frame=>valid(frame)&&frames.has(phase(frame)),prepare,draw};
}
