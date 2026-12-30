import type { PreparedMotionRenderer } from './exerciseMotionRenderer';

const WIDTH = 592, HEIGHT = 887, FRAMES = 40;
// Source coordinates are traced from the approved panels, not inferred from bounding boxes.
// Minimum x of the visible far-arm skin in the back panel, traced from its
// source rows. The separate near-arm pixels to its left are excluded.
const rearFarMinX = [262,257,253,248,247,245,242,240,237,233,229,225,221,219,218,217,215,210,206,203,201,199,198,197,196,195,195,195,195,195,195];
const sleeve = 'M268 198 C247 200 235 218 235 246 L236 280 Q256 277 294 291 Q299 276 300 266 C306 246 310 227 298 212 Q286 195 268 198Z';
// The forward reference's far arm is its own layer; its proximal part is behind the torso.
const farContour = 'M302 205 Q320 222 333 245 L341 256 Q364 270 385 285 Q412 305 436 312 Q459 313 474 330 L480 338 Q484 344 478 347 L483 352 Q485 357 480 360 Q475 362 470 358 Q471 366 465 365 L450 357 430 348 407 340 387 330 365 319 350 307 327 286 309 258 298 230Z';

export function armSwingAngle(frame: number) {
  if (!Number.isInteger(frame) || frame < 0 || frame >= FRAMES) throw Error('Invalid arm swing frame');
  const s = Math.sin(frame * Math.PI * 2 / FRAMES);
  // Smooth derivative at neutral, while preserving the two source-backed extremes.
  return -36.5 * s - 9.5 * s * s;
}

export async function createStandingArmSwingRenderer(canvas: HTMLCanvasElement, image: HTMLImageElement, signal?: AbortSignal): Promise<PreparedMotionRenderer> {
  if (signal?.aborted || image.naturalWidth !== 1774 || image.naturalHeight !== 887 || canvas.width !== 394 || canvas.height !== 591) throw Error('Unexpected arm swing source');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Canvas unavailable');
  const make = () => { const c = document.createElement('canvas'); c.width = WIDTH; c.height = HEIGHT; return c; };
  const base = make(), arm = make(), far = make(), rearFar = make(), floor = make(), source = make(), shirt = make();
  const a = arm.getContext('2d'), b = base.getContext('2d'), r = far.getContext('2d'), rr = rearFar.getContext('2d'), sh = shirt.getContext('2d'), f = floor.getContext('2d'), s = source.getContext('2d');
  if (!a || !b || !r || !rr || !sh || !f || !s) throw Error('Layer canvas unavailable');
  // Isolate genuine skin and immediately adjacent dark outline; no source
  // background, trousers or detached fragments are included in either mask.
  const isolateSkin=(offset:number,x0:number,y0:number,w:number,h:number,minX:(y:number)=>number)=>{
    s.clearRect(0,0,WIDTH,HEIGHT);s.drawImage(image,-offset,0);
    const box=s.getImageData(x0,y0,w,h),d=box.data,skin=new Uint8Array(w*h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=y*w+x,p=i*4;skin[i]=Number(x+x0>=minX(y+y0)&&d[p]>120&&d[p]-d[p+1]>15&&d[p+1]-d[p+2]>9);
    }
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=y*w+x,p=i*4;if(skin[i])continue;
      let distance=Infinity;
      for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++)if(x+dx>=0&&y+dy>=0&&x+dx<w&&y+dy<h&&skin[(y+dy)*w+x+dx])distance=Math.min(distance,dx*dx+dy*dy);
      const dark=Math.max(d[p],d[p+1],d[p+2])<117;
      d[p+3]=dark&&distance<=16&&x+x0>=minX(y+y0)-4?255:0;
    }return box;
  };
  a.putImageData(isolateSkin(0,230,280,82,250,()=>230),230,280);
  a.save();a.clip(new Path2D(sleeve));a.drawImage(image,0,0);a.restore();
  // The actual rear arm is partly hidden by the nearer arm in the reference.
  // Use its separate skin/outline pixels, and keep the proximal occluded part
  // behind the torso; no white pixels from the source panel are copied.
  const rearBoundary=(y:number)=>{
    if(y<320)return 300;
    const index=Math.min(rearFarMinX.length-2,Math.floor((y-320)/5)),t=Math.min(1,(y-320-index*5)/5);
    return rearFarMinX[index]*(1-t)+rearFarMinX[index+1]*t-1;
  };
  rr.putImageData(isolateSkin(1182,185,316,91,158,rearBoundary),185,316);
  // Keep the approved head, legs and shoes intact. The garment has a single outline;
  // blend the actual registered torso texture into the reconstructed occluded rear surface.
  // Align the only part of the fixed-body clip which can overlap the moving
  // rear hand to the actual outside trousers line. Its previous loose edge
  // copied opaque cream background and obscured the far hand at intermediate frames.
  s.clearRect(0,0,WIDTH,HEIGHT);s.drawImage(image,-1182,0);
  const edge=s.getImageData(248,403,33,98).data,leftEdge:number[]=[];
  for(let y=0;y<98;y++){
    let first=0;while(first<33&&Math.max(edge[(y*33+first)*4],edge[(y*33+first)*4+1],edge[(y*33+first)*4+2])>=175)first++;
    if(first===33)throw Error('Fixed trouser contour unavailable');leftEdge.push(248+first);
  }
  const fixed=new Path2D('M210 10 H384 L384 165 325 192 268 184 250 165 210 165Z M'+leftEdge[0]+' 403 L378 403 378 478 371 540 362 640 359 747 377 772 423 798 427 842 239 842 238 770 243 720 243 620 246 544 260 501');
  for(let y=97;y>=0;y--){fixed.lineTo(leftEdge[y],y+404);fixed.lineTo(leftEdge[y],y+403)}fixed.closePath();
  b.save();b.clip(fixed);b.drawImage(image,-1182,0);b.restore();
  const torso = new Path2D('M268 178 Q245 189 238 215 Q233 242 240 278 Q243 306 250 336 Q245 363 242 390 L243 405 Q290 420 363 407 Q368 405 365 394 L360 359 Q355 327 358 298 Q365 259 350 231 Q337 207 322 192 Q294 184 268 178Z');
  const grad=b.createLinearGradient(231,0,365,0);grad.addColorStop(0,'#9aac98');grad.addColorStop(1,'#98ad99');
  b.fillStyle=grad;b.strokeStyle='#192522';b.lineWidth=3.5;b.lineJoin='round';b.fill(torso);b.stroke(new Path2D('M268 178 Q245 189 238 215 Q233 242 240 278 Q243 306 250 336 Q245 363 242 390 L243 405 Q290 420 363 407 Q368 405 365 394 L360 359 Q355 327 358 298 Q365 259 350 231 Q337 207 322 192'));
  sh.drawImage(image,-1182,0);
  // The back reference still contains its stationary sleeve around x<=312, y<=310.
  // Exclude that region fully, then restore the lower shirt folds with a smooth
  // feather below the sleeve; only the rotated foreground sleeve owns its outline.
  s.clearRect(0,0,WIDTH,HEIGHT);
  for(let y=0;y<HEIGHT;y++) {
    const t=Math.min(1,Math.max(0,(y-310)/45)), smooth=t*t*(3-2*t);
    const left=317-42*smooth, right=338-28*smooth;
    const blend=s.createLinearGradient(left,0,right,0);
    blend.addColorStop(0,'#0000');blend.addColorStop(1,'#000');s.fillStyle=blend;s.fillRect(0,y,WIDTH,1);
  }
  sh.globalCompositeOperation='destination-in';sh.drawImage(source,0,0);
  b.save();b.clip(torso);b.drawImage(shirt,0,0);b.restore();
  // Distinct far-arm source for each half of the cycle; the torso conceals the proximal cut.
  r.save();r.clip(new Path2D(farContour));r.drawImage(image,-591,0);r.restore();
  f.fillStyle='#fcf4ec'; f.fillRect(0,0,WIDTH,HEIGHT);
  f.strokeStyle='#dbc8b6'; f.lineWidth=4.5; f.lineCap='round'; f.beginPath(); f.moveTo(175,834); f.lineTo(473,834); f.stroke();
  const valid = (frame:number) => Number.isInteger(frame) && frame >= 0 && frame < FRAMES && !signal?.aborted;
  function draw(frame:number) {
    if (!valid(frame)) throw Error('Arm swing frame unavailable');
    const angle = armSwingAngle(frame) * Math.PI / 180;
    ctx!.setTransform(canvas.width/WIDTH,0,0,canvas.height/HEIGHT,0,0);
    ctx!.clearRect(0,0,WIDTH,HEIGHT);ctx!.drawImage(floor,0,0);
    ctx!.save(); ctx!.translate(310,220); const forward=angle<0; ctx!.rotate(angle+(forward?46:-27)*Math.PI/180); ctx!.translate(-310,-220); ctx!.drawImage(forward?far:rearFar,forward?0:-8,0); ctx!.restore();
    ctx!.drawImage(base,0,0);
    ctx!.save(); ctx!.translate(271,210); ctx!.rotate(angle); ctx!.translate(-271,-210);ctx!.drawImage(arm,0,0);ctx!.restore();ctx!.resetTransform();
  }
  signal?.addEventListener('abort',()=>{ for(const layer of [base,arm,far,rearFar,floor,source,shirt]) { layer.width=1; layer.height=1; } },{once:true});
  return { has: valid, prepare: async frame=>{if(!valid(frame))throw Error('Arm swing frame unavailable');}, draw };
}
