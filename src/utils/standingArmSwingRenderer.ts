import type { PreparedMotionRenderer } from './exerciseMotionRenderer';

const WIDTH = 592, HEIGHT = 887, FRAMES = 40;
// Source coordinates are traced from the approved panels, not inferred from bounding boxes.
const rearFarContour = 'M293 233 Q293 266 274 291 L249 332 229 372 220 401 Q216 417 216 430 L217 442 213 450 210 463 Q207 470 202 469 L199 477 Q193 480 190 474 Q185 476 183 471 Q179 470 181 463 L184 448 188 436 193 420 203 402 214 374 227 344 239 320 251 285 273 245Z';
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
  // Recover the complete skin contour (including the narrow gaps between fingers) from
  // the neutral source. Keep only skin and its adjacent dark outline, never trouser pixels.
  s.drawImage(image,0,0);
  const box = s.getImageData(230,280,82,250), d = box.data, n = box.width * box.height;
  const skin = new Uint8Array(n);
  for (let i=0;i<n;i++) { const p=i*4; skin[i]=Number(d[p]>120 && d[p]-d[p+1]>15 && d[p+1]-d[p+2]>9); }
  for (let y=0;y<box.height;y++) for (let x=0;x<box.width;x++) {
    const i=y*box.width+x,p=i*4;
    if(skin[i]) continue;
    let distance=Infinity;
    for(let dy=-4;dy<=4;dy++) for(let dx=-4;dx<=4;dx++) if(x+dx>=0&&y+dy>=0&&x+dx<box.width&&y+dy<box.height&&skin[(y+dy)*box.width+x+dx]) distance=Math.min(distance,dx*dx+dy*dy);
    const dark=Math.max(d[p],d[p+1],d[p+2])<117;
    d[p+3]=dark&&distance<=16?255:0;
  }
  a.putImageData(box,230,280);
  a.save(); a.clip(new Path2D(sleeve)); a.drawImage(image,0,0); a.restore();
  // Keep the approved head, legs and shoes intact. The garment has a single outline;
  // blend the actual registered torso texture into the reconstructed occluded rear surface.
  b.save(); b.clip(new Path2D('M210 10 H384 L384 165 325 192 268 184 250 165 210 165Z M243 403 L378 403 378 478 371 540 362 640 359 747 377 772 423 798 427 842 239 842 238 770 243 720 243 620 246 544 246 470Z')); b.drawImage(image,-1182,0); b.restore();
  const torso = new Path2D('M268 178 Q245 189 238 215 Q233 242 240 278 Q243 306 250 336 Q245 363 242 390 L243 405 Q290 420 363 407 Q368 405 365 394 L360 359 Q355 327 358 298 Q365 259 350 231 Q337 207 322 192 Q294 184 268 178Z');
  const grad=b.createLinearGradient(231,0,365,0);grad.addColorStop(0,'#9aac98');grad.addColorStop(1,'#98ad99');
  b.fillStyle=grad;b.strokeStyle='#192522';b.lineWidth=3.5;b.lineJoin='round';b.fill(torso);b.stroke(torso);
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
  rr.save();rr.clip(new Path2D(rearFarContour));rr.drawImage(image,-1182,0);rr.restore();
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
