import type { PreparedMotionRenderer } from './exerciseMotionRenderer';

const WIDTH = 592, HEIGHT = 887, FRAMES = 40;
const fixedBody = 'M210 10 H384 L386 165 381 222 376 270 375 330 380 406 378 478 371 540 362 640 359 747 377 772 423 798 427 842 239 842 238 770 243 720 243 620 246 544 246 470 252 414 264 370 306 327 318 286 311 235 287 187 272 174 250 165 210 165Z';
const armContour = 'M271 193 C247 192 237 217 236 240 L235 281 241 283 242 320 Q238 347 242 373 L246 403 254 427 259 446 Q257 461 259 473 L261 493 266 506 270 514 274 515 279 524 284 522 289 516 294 515 298 505 299 493 303 494 306 490 306 477 302 465 297 454 294 445 291 422 292 389 293 351 296 319 299 285 302 266 Q309 241 302 220 Q292 195 271 193Z';
const shoulderPatch = 'M283 178 Q252 179 244 220 Q243 262 251 304 Q251 360 254 405 Q275 410 312 407 L332 235Z';

// Calibrated against the neutral, forward and backward reference illustrations.
// One cyclic path, with separate arm layers; no motion of head, trunk or feet.
export function armSwingAngle(frame: number) {
  if (!Number.isInteger(frame) || frame < 0 || frame >= FRAMES) throw Error('Invalid arm swing frame');
  const s = Math.sin(frame * Math.PI * 2 / FRAMES);
  return (s >= 0 ? -46 : -27) * s;
}

export async function createStandingArmSwingRenderer(canvas: HTMLCanvasElement, image: HTMLImageElement, signal?: AbortSignal): Promise<PreparedMotionRenderer> {
  if (signal?.aborted || image.naturalWidth !== 1774 || image.naturalHeight !== 887 || canvas.width !== 394 || canvas.height !== 591) throw Error('Unexpected arm swing source');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Canvas unavailable');
  const make = () => { const c = document.createElement('canvas'); c.width = WIDTH; c.height = HEIGHT; return c; };
  const base = make(), arm = make(), floor = make();
  const a = arm.getContext('2d'), b = base.getContext('2d'), f = floor.getContext('2d');
  if (!a || !b || !f) throw Error('Layer canvas unavailable');
  a.clip(new Path2D(armContour));
  a.drawImage(image,0,0);
  b.fillStyle = '#9bac9a'; b.strokeStyle = '#192522'; b.lineWidth = 3.5; b.lineJoin = 'round';
  const shoulder = new Path2D(shoulderPatch); b.fill(shoulder); b.stroke(shoulder);
  b.clip(new Path2D(fixedBody)); b.drawImage(image,-1182,0);
  f.fillStyle = '#fcf4ec'; f.fillRect(0,0,WIDTH,HEIGHT);
  f.save(); f.beginPath(); f.rect(0,840,WIDTH,47); f.clip(); f.drawImage(image,-1182,0); f.restore();
  f.strokeStyle='#dbc8b6'; f.lineWidth=4.5; f.lineCap='round'; f.beginPath(); f.moveTo(175,834); f.lineTo(473,834); f.stroke();
  const valid = (frame:number) => Number.isInteger(frame) && frame >= 0 && frame < FRAMES && !signal?.aborted;
  function draw(frame:number) {
    if (!valid(frame)) throw Error('Arm swing frame unavailable');
    const angle = armSwingAngle(frame) * Math.PI / 180;
    ctx!.setTransform(canvas.width/WIDTH,0,0,canvas.height/HEIGHT,0,0);
    ctx!.clearRect(0,0,WIDTH,HEIGHT);
    ctx!.drawImage(floor,0,0);
    ctx!.save(); ctx!.translate(306,200); ctx!.rotate(angle); ctx!.translate(-306,-200);
    ctx!.translate(45,-5); ctx!.scale(.96,.96); ctx!.drawImage(arm,0,0); ctx!.restore();
    ctx!.drawImage(base,0,0);
    ctx!.save(); ctx!.translate(271,210); ctx!.rotate(angle); ctx!.translate(-271,-210);
    ctx!.drawImage(arm,0,0); ctx!.restore();
    ctx!.resetTransform();
  }
  signal?.addEventListener('abort',()=>{ for(const layer of [base,arm,floor]) { layer.width=1; layer.height=1; } },{once:true});
  return { has: valid, prepare: async frame=>{if(!valid(frame))throw Error('Arm swing frame unavailable');}, draw };
}
