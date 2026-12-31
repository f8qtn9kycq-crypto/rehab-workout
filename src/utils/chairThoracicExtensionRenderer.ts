import type { PreparedMotionRenderer } from './exerciseMotionRenderer';

const W=827,H=951,FRAMES=40;
const LEFT_SHIFT=-16;
const Y0=84,Y1=520;
// Source calibration: both approved poses have a distinct chair silhouette.
// Keep the second pose's entire chair, legs, pelvis and shoes fixed. Only the
// upper-body raster moves; the lower waist tapers into the seated source.
const LEFT_BODY='M310 88 C350 86 372 103 374 130 L381 174 L384 196 L369 240 L332 245 L337 271 L365 294 L404 316 L436 350 L458 386 L458 420 L430 433 L423 454 L408 457 L410 492 L417 531 L410 565 L254 568 L250 530 L250 496 L246 463 L237 415 L229 371 L225 333 L238 295 L258 256 L265 223 L248 210 L231 176 L230 145 L242 123 L260 104 Z';
const RIGHT_BODY='M244 90 C278 88 309 101 311 128 L318 170 L323 196 L309 240 L276 246 L275 271 L310 287 L348 296 L381 318 L414 350 L425 381 L423 408 L403 421 L388 430 L376 444 L381 467 L389 501 L396 535 L393 563 L239 565 L236 535 L231 508 L232 493 L224 469 L215 444 L207 422 L201 400 L192 386 L181 371 L171 345 L172 318 L183 289 L202 259 L201 224 L186 208 L168 178 L168 150 L182 122 L200 105 Z';
// Anchor pairs in original panel coordinates: top of hair, crown, neck,
// shoulder/hand, elbow, waist. Mapping remains monotone; no head tilt.
const ROWS=[[84,84],[94,97],[130,132],[190,193],[240,242],[260,264],[300,299],[340,336],[410,403],[450,441],[490,490],[520,520]] as const;
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const smooth=(t:number)=>Math.max(0,Math.min(1,t))**2*(3-2*Math.max(0,Math.min(1,t)));
function sourceRows(y:number,p:number){
  for(let k=1;k<ROWS.length;k++){
    const [la,ra]=ROWS[k-1],[lb,rb]=ROWS[k];const a=lerp(la,ra,p),b=lerp(lb,rb,p);
    if(y<=b){const t=Math.max(0,Math.min(1,(y-a)/(b-a)));return [lerp(la,lb,t),lerp(ra,rb,t)] as const;}
  }return [520,520] as const;
}
export function thoracicExtensionProgress(frame:number){
  if(!Number.isInteger(frame)||frame<0||frame>=FRAMES)throw Error('Invalid thoracic-extension frame');
  // Demonstrate the existing instructions (move gently and return). This
  // cycle timing is illustrative, not a training or hold prescription.
  return (1-Math.cos(2*Math.PI*frame/FRAMES))/2;
}
function make(){const c=document.createElement('canvas');c.width=W;c.height=H;return c;}
function ctx(c:HTMLCanvasElement){const x=c.getContext('2d',{willReadFrequently:true});if(!x)throw Error('Canvas unavailable');return x;}
function extract(panel:HTMLCanvasElement,maskPath:string,side:'left'|'right'){
  const c=make(),g=ctx(c);g.save();g.clip(new Path2D(maskPath));g.drawImage(panel,0,0);g.restore();
  const x0=145,y0=84,w=330,h=480,pixels=g.getImageData(x0,y0,w,h),d=pixels.data;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const j=(y*w+x)*4;if(!d[j+3])continue;
    const r=d[j],g=d[j+1],b=d[j+2];
    // Cream source paper is transparent; the garment, skin, hair and
    // antialiased outlines remain the original raster pixels.
    const paper=r>230&&g>225&&b>215&&r>=b;
    const chair=side==='right'&&y+y0>=365&&x+x0<250&&b>=g&&g>r+6&&r>120;
    if(paper||chair)d[j+3]=0;
  }
  g.putImageData(pixels,x0,y0);return c;
}
// Smooth affine scanline control field. Corresponding source outline
// calibration is sparse and continuous, rather than snapping to individual
// row edges (which would create spurs at an elbow, finger, or neckline).
// Entries are upright source y, upright anchor x, terminal x, terminal scale.
const X_FIELD=[[84,300,236,1.02],[130,243,182,1.02],[190,243,178,1.045],
  [240,265,205,1.0],[260,258,200,1.04],[290,240,185,1.04],
  [315,230,175,1.21],[340,228,172,1.14],[365,230,180,1.11],
  [390,236,193,1.05],[410,240,205,.995],[430,244,213,.995],
  [450,248,222,.99],[477,252,230,.995],[490,255,235,1.0],
  [520,254,237,1.0]] as const;
function xField(y:number){for(let i=1;i<X_FIELD.length;i++){
  const a=X_FIELD[i-1],b=X_FIELD[i];if(y<=b[0]){const t=smooth((y-a[0])/(b[0]-a[0]));return [lerp(a[1],b[1],t),lerp(a[2],b[2],t),lerp(a[3],b[3],t)] as const;}
}return [254,237,1] as const;}
export async function createChairThoracicExtensionRenderer(canvas:HTMLCanvasElement,image:HTMLImageElement,signal?:AbortSignal):Promise<PreparedMotionRenderer>{
  if(signal?.aborted||image.naturalWidth!==1654||image.naturalHeight!==951||canvas.width!==414||canvas.height!==475)throw Error('Unexpected thoracic-extension source');
  const originalLeft=make(),originalRight=make(),base=make(),composite=make(),chair=make(),moving=make();
  const l=ctx(originalLeft),r=ctx(originalRight),b=ctx(base),c=ctx(composite),ch=ctx(chair),m=ctx(moving),out=canvas.getContext('2d');if(!out)throw Error('Canvas unavailable');
  l.drawImage(image,0,0,W,H,0,0,W,H);r.drawImage(image,W,0,W,H,0,0,W,H);
  // Keep divider outside the animated panel; replace it with adjacent paper.
  r.drawImage(originalRight,8,0,8,H,0,0,8,H);
  const a=extract(originalLeft,LEFT_BODY,'left'),z=extract(originalRight,RIGHT_BODY,'right');
  // Exact chair-back support occlusion. Locate the pale-blue upholstered
  // raster in each original row, retaining its neighboring dark outline.
  // Preserve the original chair and adjacent paper as contiguous source rows;
  // the support is never warped or interpolated.
  const original=r.getImageData(0,0,W,H),fixed=b.createImageData(W,H),chairPixels=ch.createImageData(W,H);fixed.data.set(original.data);
  const rails:Array<[number,number]>=Array.from({length: H},()=>[0,0]);
  for(let y=369;y<=Y1+6;y++){
    let a=260,z=140;
    for(let x=145;x<260;x++){const k=(y*W+x)*4,pr=original.data[k],pg=original.data[k+1],pb=original.data[k+2];if(pb>=pg&&pg>pr+4&&pr>130&&pb>180){a=Math.min(a,x);z=Math.max(z,x);}}
    if(z>=a)rails[y]=[a,z+1];
  }
  // Right chair contour calibrated from the original exposed blue edge and
  // the isolated outline in the upright source. The leaning panel's shirt
  // joins that outline near rows 413–443; it must never enter the fixed layer.
  // Exclusive right-edge coordinates include the chair's own dark stroke.
  const edge=[[367,185],[368,186],[369,187],[370,189],[371,190],[372,191],
    [373,192],[374,193],[375,194],[378,196],[384,199],[388,201],
    [396,204],[404,207],[412,209],[420,211],[428,213],[436,215],
    [444,217],[452,219],[460,221],[468,222],[476,224],[484,226],
    [492,227],[500,229],[508,230],[516,231],[526,233]] as const;
  function chairEdge(y:number){for(let i=1;i<edge.length;i++){
    const [ay,ax]=edge[i-1],[by,bx]=edge[i];if(y<=by)return Math.round(lerp(ax,bx,(y-ay)/(by-ay)));
  }return 233;}
  for(let y=367;y<=Y1+6;y++){
    const z=Math.max(chairEdge(y),rails[y][1]);
    for(let x=145;x<z;x++){
      const k=(y*W+x)*4;chairPixels.data.set(original.data.slice(k,k+4),k);
    }
  }
  ch.putImageData(chairPixels,0,0);
  // Clear the complete upper region (including pale antialiased outline
  // fringes), then restore exact source chair pixels. Below Y1 all source
  // pelvis, chair, legs and shoes remain byte-identical.
  for(let y=Y0;y<Y1;y++)for(let x=145;x<437;x++){
    const i=(y*W+x)*4,k=(y*W+670)*4;
    fixed.data[i]=original.data[k];fixed.data[i+1]=original.data[k+1];fixed.data[i+2]=original.data[k+2];fixed.data[i+3]=255;
  }
  b.putImageData(fixed,0,0);b.drawImage(chair,0,0);
  const valid=(frame:number)=>Number.isInteger(frame)&&frame>=0&&frame<FRAMES&&!signal?.aborted;
  function draw(frame:number){
    if(!valid(frame))throw Error('Thoracic-extension frame unavailable');const p=thoracicExtensionProgress(frame);
    c.clearRect(0,0,W,H);c.drawImage(base,0,0);m.clearRect(0,0,W,H);
    // Continuous sparse-field raster warp. One source supplies all
    // moving features, so crossed arms and body retain coherent outlines.
    // The lower waist is registered into the fixed seated panel.
    for(let y=Y0;y<Y1;y++){
      const waist=smooth((y-477)/43),q=lerp(p,1,waist),[ly,ry]=sourceRows(y,q);
      const [anchor,target,terminalScale]=xField(ly),scale=lerp(1,terminalScale,q);
      const x=lerp(anchor+LEFT_SHIFT,target,q)-anchor*scale;
      m.globalAlpha=1;
      m.drawImage(a,0,ly,W,1,x,y,W*scale,1);
      const waistBlend=smooth((y-506)/14);
      if(waistBlend>0){m.globalAlpha=waistBlend;m.drawImage(z,0,ry,W,1,0,y,W,1);}
    }
    m.globalAlpha=1;c.drawImage(moving,0,0);c.drawImage(chair,0,0);
    out!.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);out!.clearRect(0,0,W,H);out!.drawImage(composite,0,0);out!.resetTransform();
  }
  signal?.addEventListener('abort',()=>{for(const layer of [originalLeft,originalRight,base,composite,chair,moving,a,z])layer.width=layer.height=1;},{once:true});
  return {has:valid,prepare:async frame=>{if(!valid(frame))throw Error('Thoracic-extension frame unavailable');},draw};
}
