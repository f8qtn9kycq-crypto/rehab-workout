import type { PreparedMotionRenderer } from './exerciseMotionRenderer';

// Coordinates in a normalized 600x600 half-panel. The original machine hinge
// and roller centres are measured in both authored poses; the display cycle
// is illustrative and does not prescribe range, load or cadence.
const SIZE=600, FRAMES=40;
const hinge=[321,357] as const;
export function machineLegExtensionPose(frame:number){
  if(!Number.isInteger(frame)||frame<0||frame>=FRAMES)throw Error('Invalid leg extension frame');
  const p=(1-Math.cos(2*Math.PI*frame/FRAMES))/2;
  const angle=-Math.atan2(108,23)*p;
  const rollerX=hinge[0]-109*Math.sin(angle),rollerY=hinge[1]+109*Math.cos(angle);
  return {p,angle,rollerX,rollerY};
}
export async function createMachineLegExtensionRenderer(canvas:HTMLCanvasElement,image:HTMLImageElement,signal?:AbortSignal):Promise<PreparedMotionRenderer>{
  if(signal?.aborted||image.naturalWidth!==1774||image.naturalHeight!==887||canvas.width!==444||canvas.height!==444)throw Error('Unexpected leg extension source');
  const layer=()=>{const c=document.createElement('canvas');c.width=c.height=SIZE;return c};
  const neutral=layer(),extended=layer(),base=layer(),thigh=layer(),shoes=layer(),roller=layer();
  const l=neutral.getContext('2d')!,r=extended.getContext('2d')!,b=base.getContext('2d')!,t=thigh.getContext('2d')!,s=shoes.getContext('2d')!,m=roller.getContext('2d')!,g=canvas.getContext('2d');
  if(!g)throw Error('Canvas unavailable');
  l.drawImage(image,0,0,887,887,0,0,SIZE,SIZE);r.drawImage(image,887,0,887,887,0,0,SIZE,SIZE);
  const clip=(ctx:CanvasRenderingContext2D,src:HTMLCanvasElement,d:string)=>{ctx.save();ctx.clip(new Path2D(d));ctx.drawImage(src,0,0);ctx.restore()};
  // The extended source shows the floor and lower upright exposed; recover
  // those original pixels and extend the unchanged vertical rail texture only
  // where both authored poses obscure it. Keep the chair/grip and head fixed.
  b.drawImage(neutral,0,0);
  // Erase only the authored moving neutral calf, lever, roller and shoes;
  // preserve every exposed upright in the original neutral panel.
  b.save();b.clip(new Path2D('M300 300 Q352 298 383 310 Q403 322 403 350 L403 421 Q424 424 428 441 Q432 458 421 472 L403 479 L409 495 Q442 509 446 525 Q447 542 423 548 L342 557 Q310 556 309 532 L314 508 L320 489 Q306 485 304 468 L298 367 Z'));
  // The original extended panel exposes the lower machine under the legs.
  // Only regions hidden by both authored poses need a fixed vertical fill.
  b.drawImage(extended,297,400,160,158,297,400,160,158);
  // The two source poses hide different parts of the tower. Behind the moving
  // legs, join the upper guide rails to the exposed lower upright with a
  // continuous fixed housing rather than ending two incompatible strips in air.
  b.drawImage(extended,297,425,160,1,297,374,160,26);
  b.drawImage(neutral,297,273,160,1,297,302,160,66);
  // Concealed junction: keep its contour attached to the guide rails and the
  // lower original upright; use the original machine's metal/outline colors.
  const metal=l.getImageData(339,273,1,1).data;
  b.fillStyle=`rgb(${metal[0]},${metal[1]},${metal[2]})`;
  b.strokeStyle='#24342f';b.lineWidth=2.6;b.lineJoin='round';
  const housing=new Path2D('M327 366 L407 366 L407 377 L389 388 L389 401 L364 401 L364 381 L327 381 Z');
  b.fill(housing);b.stroke(housing);
  // Continue the two visible edges of the exposed post across the join.
  b.drawImage(extended,362,390,30,35,362,390,30,35);
  b.restore();
  // The narrow far-side guide is exposed beside the neutral calf but the
  // lower original upright is farther left. Complete its attachment to the
  // same housing, and remove the neutral-only exposed strip below it.
  b.drawImage(neutral,398,273,11,1,398,334,11,32);
  b.fillStyle=`rgb(${metal[0]},${metal[1]},${metal[2]})`;
  b.fillRect(398,366,10,12);
  b.strokeStyle='#24342f';b.lineWidth=2.6;b.beginPath();b.moveTo(398,366);b.lineTo(407,366);b.lineTo(407,377);b.lineTo(398,383);b.stroke();
  b.drawImage(extended,398,425,11,1,398,384,11,6);
  b.drawImage(extended,395,390,20,35,395,390,20,35);
  // Recover the original exposed tapered underside of the seat below the
  // extended thigh. The mechanical hinge and moving linkage are drawn later.
  clip(b,extended,'M293 371 L309 365 L329 372 L345 378 L345 382 L316 389 L293 390 Z');
  // Below both the raised shoe and roller the extended source exposes the
  // complete original rear base. Preserve it as one unbroken rectangle.
  b.drawImage(extended,300,425,160,140,300,425,160,140);
  b.drawImage(neutral,580,0,8,SIZE,592,0,8,SIZE);
  // The moving calf and foot are reconstructed from the exact approved shoe,
  // calf-pants fabric and outline geometry; no other body region is redrawn.
  clip(t,neutral,'M188 319 Q221 301 277 298 Q296 298 310 302 L310 363 L277 363 L209 369 Q189 351 188 319 Z');
  clip(s,neutral,'M321 487 Q337 490 354 485 L354 499 Q361 496 366 503 L376 514 Q388 522 398 526 Q407 531 407 540 Q407 551 389 555 Q367 558 344 551 Q329 551 318 547 Q311 543 314 531 Q315 519 320 509 Z');
  clip(m,neutral,'M319 446 Q331 443 345 441 L397 426 Q411 422 419 433 Q426 445 421 455 Q416 466 401 470 L344 485 Q332 488 322 479 Q311 474 309 464 Q309 453 319 446 Z');
  const fabric=neutral.getContext('2d')!.getImageData(340,398,1,1).data;
  const color=`rgb(${fabric[0]},${fabric[1]},${fabric[2]})`;
  const outline='#24342f';
  const valid=(frame:number)=>Number.isInteger(frame)&&frame>=0&&frame<FRAMES&&!signal?.aborted;
  function draw(frame:number){
    if(!valid(frame))throw Error('Leg extension frame unavailable');const pose=machineLegExtensionPose(frame),a=pose.angle,legAngle=-Math.atan2(108,32)*pose.p;
    g!.setTransform(canvas.width/SIZE,0,0,canvas.height/SIZE,0,0);g!.clearRect(0,0,SIZE,SIZE);g!.drawImage(base,0,0);
    // Far then near calf; the long axis rotates around the anatomical knee,
    // not the mechanical hinge. A mild source-projection shortening matches
    // the authored extended pose without stretching shoe or machine roller.
    const anatomical=(kx:number,ky:number,len:number,dx:number)=>({x:kx+dx*Math.cos(legAngle)-len*Math.sin(legAngle),y:ky+dx*Math.sin(legAngle)+len*Math.cos(legAngle)});
    const nearKnee=337+11*pose.p,farKnee=373+11*pose.p;
    const far=anatomical(farKnee,347,132*(1-.11*pose.p),3),near=anatomical(nearKnee,350,139*(1-.11*pose.p),3);
    const calf=(kx:number,ky:number,end:{x:number,y:number},w:number,fill:string,farSide:boolean)=>{
      const dx=Math.sin(-legAngle),dy=Math.cos(legAngle),nx=dy,ny=-dx;
      const h=w/2,ankleW=w*.34,outer=[kx+nx*h,ky+ny*h],inner=[kx-nx*h,ky-ny*h];
      const outA=[end.x+nx*ankleW,end.y+ny*ankleW],inA=[end.x-nx*ankleW,end.y-ny*ankleW];
      const startX=farSide?306:302,startY=farSide?302:301,endY=farSide?359:364;
      const path=`M${startX} ${startY} C${startX+27} ${startY+1} ${outer[0]-dx*22} ${outer[1]-dy*22} ${outer[0]} ${outer[1]} Q${outer[0]+dx*42} ${outer[1]+dy*42} ${outA[0]} ${outA[1]} Q${end.x} ${end.y+2} ${inA[0]} ${inA[1]} Q${inner[0]+dx*44} ${inner[1]+dy*44} ${inner[0]} ${inner[1]} Q${inner[0]-12} ${endY} ${startX} ${endY}`;
      g!.fillStyle=fill;g!.fill(new Path2D(path+' Z'));g!.strokeStyle=outline;g!.lineWidth=3;g!.lineCap='round';g!.lineJoin='round';g!.stroke(new Path2D(path));
    };
    const shoe=(at:{x:number,y:number},projection:number)=>{g!.save();g!.translate(at.x,at.y);g!.rotate(a);g!.scale(projection,projection);g!.translate(-340,-489);g!.drawImage(shoes,0,0);g!.restore()};
    calf(farKnee,347,far,36,'#697d87',true);shoe(far,.90);
    calf(nearKnee,350,near,46,color,false);shoe(near,1);
    g!.drawImage(thigh,0,0);
    // Preserve the stationary original pivot bracket as a separate raster.
    clip(g!,neutral,'M274 350 Q277 347 286 347 L321 344 L324 368 L282 370 Q274 370 274 365 Z');
    // Rigid linkage follows the measured hinge centre and constant lever
    // length. The roller's projected axis follows the two source angles.
    g!.lineCap='round';g!.strokeStyle=outline;g!.lineWidth=20;g!.beginPath();g!.moveTo(...hinge);g!.lineTo(pose.rollerX,pose.rollerY);g!.stroke();g!.strokeStyle='#c5c4bf';g!.lineWidth=13;g!.stroke();
    g!.save();g!.translate(pose.rollerX,pose.rollerY);g!.rotate(-.34*pose.p);g!.translate(-322,-466);g!.drawImage(roller,0,0);g!.restore();
    // Original hinge stays stationary and remains above the moving linkage.
    g!.save();g!.clip(new Path2D('M307 357 A14 14 0 1 0 335 357 A14 14 0 1 0 307 357Z'));g!.drawImage(neutral,0,0);g!.restore();
    g!.resetTransform();
  }
  signal?.addEventListener('abort',()=>{for(const c of [neutral,extended,base,thigh,shoes,roller])c.width=c.height=1},{once:true});
  return {has:valid,prepare:async frame=>{if(!valid(frame))throw Error('Leg extension frame unavailable')},draw};
}
