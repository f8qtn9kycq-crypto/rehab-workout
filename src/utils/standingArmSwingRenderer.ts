import type { PreparedMotionRenderer } from './exerciseMotionRenderer';

const WIDTH = 592, HEIGHT = 887, FRAMES = 40;
// Source coordinates are traced from the approved panels, not inferred from bounding boxes.
// Minimum x of the visible far-arm skin in the back panel, traced from its
// source rows. The separate near-arm pixels to its left are excluded.
const rearFarMinX = [262,257,253,248,247,245,242,240,237,233,229,225,221,219,218,217,215,210,206,203,201,199,198,197,196,195,195,195,195,195,195];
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
  const base = make(), arm = make(), far = make(), rearFar = make(), floor = make(), source = make();
  const a = arm.getContext('2d'), b = base.getContext('2d'), r = far.getContext('2d'), rr = rearFar.getContext('2d'), f = floor.getContext('2d'), s = source.getContext('2d');
  if (!a || !b || !r || !rr || !f || !s) throw Error('Layer canvas unavailable');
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

  // The actual rear arm is partly hidden by the nearer arm in the reference.
  // Use its separate skin/outline pixels, and keep the proximal occluded part
  // behind the torso; no white pixels from the source panel are copied.
  const rearBoundary=(y:number)=>{
    if(y<320)return 300;
    const index=Math.min(rearFarMinX.length-2,Math.floor((y-320)/5)),t=Math.min(1,(y-320-index*5)/5);
    return rearFarMinX[index]*(1-t)+rearFarMinX[index+1]*t-1;
  };
  rr.putImageData(isolateSkin(1182,185,316,91,158,rearBoundary),185,316);
  // Use one contiguous raster body from the approved rear-pose panel. The
  // complete front contour (head through neck, chest, shirt hem and trousers)
  // is sampled from the source on every row; no separate head/torso blocks.
  s.clearRect(0,0,WIDTH,HEIGHT);s.drawImage(image,-1182,0);
  const original=s.getImageData(0,0,WIDTH,HEIGHT), raw=original.data;
  const body=b.createImageData(WIDTH,HEIGHT), out=body.data;
  const bodyLeftRows=new Int16Array(HEIGHT).fill(-1);
  const outline=(x:number,y:number)=>{const i=(y*WIDTH+x)*4;return Math.max(raw[i],raw[i+1],raw[i+2])<175};
  // Continuous rear torso boundary where the reference sleeve/arm occludes
  // the shirt: source landmark registration, rounded interpolation only here.
  const points=[[195,259],[210,251],[225,247],[240,242],[262,241],[290,244],[320,250],[350,255],[378,256],[403,254]];
  const leftTorso=(y:number)=>{for(let i=1;i<points.length;i++)if(y<=points[i][0]){const [y0,x0]=points[i-1],[y1,x1]=points[i];const q=(y-y0)/(y1-y0),e=q*q*(3-2*q);return Math.round(x0+(x1-x0)*e)}return 253};
  for(let y=0;y<HEIGHT;y++){
    let right=-1;for(let x=445;x>=232;x--)if(outline(x,y)){right=x;break}
    if(right<0)continue;
    let left=-1;
    if(y>=225&&y<403)left=leftTorso(y);
    else {const start=y>=403&&y<=500?248:210;for(let x=start;x<=right;x++)if(outline(x,y)){left=x;break}}
    if(left<0||left>right)continue;bodyLeftRows[y]=left;
    // Preserve the original shirt and its outer/front line. Only reconstruct
    // pixels actually hidden by a reference arm, using adjacent original shirt
    // texture on the same row. The whole head/neck/hem/legs remain source.
    const sample=[];if(y>=195&&y<403)for(let sy=Math.max(195,y-7);sy<=Math.min(402,y+7);sy++)for(let x=318;x<=Math.min(355,right-4);x++){const i=(sy*WIDTH+x)*4;const R=raw[i],G=raw[i+1],B=raw[i+2];if(G>=R-8&&G>B+5&&G>105&&G<205)sample.push([R,G,B])}
    const shade=[154,174,154];
    if(sample.length)for(let k=0;k<3;k++)shade[k]=Math.round(sample.reduce((v,p)=>v+p[k],0)/sample.length);
    for(let x=left;x<=right;x++){
      const i=(y*WIDTH+x)*4;out[i]=raw[i];out[i+1]=raw[i+1];out[i+2]=raw[i+2];out[i+3]=255;
      if(y>=195&&y<403&&x<345&&x<right-4){
        const skin=raw[i]>120&&raw[i]-raw[i+1]>15&&raw[i+1]-raw[i+2]>9;
        const cream=raw[i]>225&&raw[i+1]>210&&raw[i+2]>194;
        const yfade=Math.min(1,Math.max(0,(y-194)/5),Math.max(0,(403-y)/14));
        const lower=Math.min(1,Math.max(0,(y-305)/30)),edge=345-24*lower;
        const xfade=Math.min(1,Math.max(0,(edge-x)/19));const w=skin||cream?1:yfade*xfade;
        for(let k=0;k<3;k++)out[i+k]=Math.round(raw[i+k]*(1-w)+shade[k]*w);
      }
    }
  }
  b.putImageData(body,0,0);
  // Only the occluded back edge is locally reconstructed; the head/neck and
  // front contour are original and contiguous. Match source outline weight.
  b.strokeStyle='#1c2c27';b.lineWidth=3.5;b.lineCap='round';b.lineJoin='round';b.beginPath();b.moveTo(leftTorso(225),225);for(let y=226;y<=402;y++)b.lineTo(leftTorso(y),y);b.stroke();
  // Keep the shoulder cap anchored to the garment while the cuff and lower
  // sleeve follow the arm. Source texture fills a smoothly changing sleeve
  // contour; unlike a rotated rigid rectangle, it connects in every pose.
  const drawSleeve=(angle:number)=>{
    const pt=(x:number,y:number,w:number)=>{const a=angle*w,dx=x-271,dy=y-210;return [271+dx*Math.cos(a)-dy*Math.sin(a),210+dx*Math.sin(a)+dy*Math.cos(a)] as const};
    const q=new Path2D();q.moveTo(268,198);
    q.bezierCurveTo(...pt(257,201,.03),...pt(248,219,.20),...pt(241,246,.70));
    q.lineTo(...pt(236,280,1));q.quadraticCurveTo(...pt(256,277,1),...pt(294,291,1));
    q.quadraticCurveTo(...pt(299,276,1),...pt(300,266,1));
    q.bezierCurveTo(...pt(306,246,.75),...pt(310,227,.30),...pt(298,212,.10));q.quadraticCurveTo(...pt(286,195,.04),268,198);q.closePath();
    const corners=[pt(236,280,1),pt(294,291,1),[230,192],[315,198]];
    const minX=Math.min(...corners.map(p=>p[0]))-8,maxX=Math.max(...corners.map(p=>p[0]))+8,minY=Math.min(...corners.map(p=>p[1]))-7,maxY=Math.max(...corners.map(p=>p[1]))+7;
    ctx!.save();ctx!.clip(q);ctx!.drawImage(image,249,215,30,45,minX,minY,maxX-minX,maxY-minY);ctx!.restore();
    ctx!.strokeStyle='#192522';ctx!.lineJoin='round';ctx!.lineCap='round';
    // No closed root/cap outline: the original garment's outer neck/back
    // contour owns the shoulder. Only the exposed sleeve side and cuff have
    // outer line weight; the inner armhole is a thinner open seam.
    const outside=new Path2D();outside.moveTo(...pt(248,219,.20));outside.quadraticCurveTo(...pt(243,234,.50),...pt(241,246,.70));outside.quadraticCurveTo(...pt(239,262,.94),...pt(236,280,1));outside.quadraticCurveTo(...pt(256,277,1),...pt(294,291,1));
    ctx!.lineWidth=3.0;ctx!.stroke(outside);
    // Restore only the actual union's exposed upper silhouette, where the
    // sleeve texture might cover the original shoulder outline. This is an
    // open nape-to-shoulder line, never the closed sleeve root.
    const capEdge:number[]=[];for(let y=195;y<=223;y++){let left=bodyLeftRows[y];for(let x=220;x<left;x++)if(b!.isPointInPath(q,x+.5,y+.5)){left=x;break}capEdge.push(left);}
    const cap=new Path2D();for(let i=0;i<capEdge.length;i++){const x=(capEdge[Math.max(0,i-1)]+2*capEdge[i]+capEdge[Math.min(capEdge.length-1,i+1)])/4;if(i===0)cap.moveTo(x,195);else cap.lineTo(x,195+i)}ctx!.lineWidth=3.0;ctx!.stroke(cap);
    const seam=new Path2D();seam.moveTo(...pt(275,199,.02));seam.quadraticCurveTo(...pt(289,200,.04),...pt(298,212,.10));seam.bezierCurveTo(...pt(310,227,.30),...pt(306,246,.75),...pt(300,266,1));seam.quadraticCurveTo(...pt(299,276,1),...pt(294,291,1));ctx!.lineWidth=2.0;ctx!.stroke(seam);
    const cuff=new Path2D();cuff.moveTo(...pt(237,267,1));cuff.quadraticCurveTo(...pt(258,264,1),...pt(298,277,1));ctx!.lineWidth=2.5;ctx!.stroke(cuff);
  };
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
    ctx!.save(); ctx!.translate(271,210); ctx!.rotate(angle); ctx!.translate(-271,-210);ctx!.drawImage(arm,0,0);ctx!.restore();drawSleeve(angle);ctx!.resetTransform();
  }
  signal?.addEventListener('abort',()=>{ for(const layer of [base,arm,far,rearFar,floor,source]) { layer.width=1; layer.height=1; } },{once:true});
  return { has: valid, prepare: async frame=>{if(!valid(frame))throw Error('Arm swing frame unavailable');}, draw };
}
