import type { PreparedMotionRenderer } from './exerciseMotionRenderer';

const WIDTH = 828, HEIGHT = 950, FRAMES = 40;
const KNEE = [267, 604] as const, SOURCE_KNEE = [238,615] as const, SOURCE_ANKLE = [212,803] as const;
// The two authored poses differ slightly in projection. Register apparent
// shin length to both, while rotating the original shoe rigidly around its
// ankle; never stretch the shoe, chair, torso or planted leg.
export function hamstringCurlPose(frame: number) {
  if (!Number.isInteger(frame) || frame < 0 || frame >= FRAMES) throw Error('Invalid hamstring curl frame');
  const progress = (1-Math.cos(2*Math.PI*frame/FRAMES))/2;
  const angle = progress*Math.PI/2, shinScale = 1-.37*progress;
  const dx=SOURCE_ANKLE[0]-SOURCE_KNEE[0], dy=(SOURCE_ANKLE[1]-SOURCE_KNEE[1])*shinScale;
  return { angle, shinScale, ankleX:KNEE[0]+dx*Math.cos(angle)-dy*Math.sin(angle), ankleY:KNEE[1]+dx*Math.sin(angle)+dy*Math.cos(angle) };
}

export async function createStandingHamstringCurlRenderer(canvas:HTMLCanvasElement,image:HTMLImageElement,signal?:AbortSignal):Promise<PreparedMotionRenderer> {
  if(signal?.aborted||image.naturalWidth!==1655||image.naturalHeight!==950||canvas.width!==414||canvas.height!==475)throw Error('Unexpected hamstring curl source');
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
  const make=()=>{const layer=document.createElement('canvas');layer.width=WIDTH;layer.height=HEIGHT;return layer};
  const fixed=make(),calf=make(),shoe=make(),thigh=make(),near=make();
  const f=fixed.getContext('2d'),c=calf.getContext('2d'),u=shoe.getContext('2d'),t=thigh.getContext('2d'),n=near.getContext('2d');
  if(!f||!c||!u||!t||!n)throw Error('Layer canvas unavailable');
  const mask=(layer:CanvasRenderingContext2D,path:string,offset:number)=>{layer.save();layer.clip(new Path2D(path));layer.drawImage(image,-offset,0);layer.restore()};
  // Individual registered neutral-pose layers: trousers and original shoe.
  mask(c,'M210 581 Q216 611 204 638 Q190 672 190 711 L191 792 Q208 804 238 798 Q240 761 250 705 Q255 665 267 633 L278 594 Q263 583 246 580Z',0);
  mask(u,'M191 789 L239 789 L238 807 Q241 808 243 813 Q246 822 258 832 Q266 840 277 844 Q287 848 290 857 Q294 866 291 872 Q287 878 268 879 Q241 882 220 877 Q210 873 195 872 Q177 871 178 861 Q177 849 181 835 Q183 820 187 813 Q191 809 191 799Z',0);
  // Keep the exact right pose support and person, removing only the bent-leg
  // silhouette. Restore exposed background from the same original rows.
  f.drawImage(image,-827,0);f.save();f.beginPath();f.moveTo(62,517);f.lineTo(151,523);f.lineTo(217,539);f.lineTo(232,551);f.lineTo(258,567);f.lineTo(289,627);f.lineTo(258,644);f.lineTo(174,625);f.lineTo(60,660);f.closePath();f.clip();f.drawImage(image,865,510,24,160,55,510,245,160);f.restore();
  // Restore the occluded support-leg fabric in the small region uncovered
  // by the moving knee; leave its original shoe and lower contour untouched.
  f.save();f.clip(new Path2D('M289 580 Q285 608 270 628 Q263 640 262 650 L291 650 L306 601 L306 579 Z'));
  f.drawImage(image,1117,650,17,40,260,578,48,74);f.restore();
  f.strokeStyle='#263e39';f.lineWidth=3.5;f.lineCap='round';f.stroke(new Path2D('M285 598 Q269 623 264 640 Q262 651 262 665'));
  // Remove source panel separator, outside every body/contact region.
  f.drawImage(image,842,0,12,950,0,0,8,950);
  mask(t,'M210 427 Q202 449 208 484 Q214 522 227 552 Q233 578 252 609 Q258 625 273 625 Q290 618 298 596 Q307 562 310 517 L309 429 Q261 446 210 427Z',827);
  // The lower thigh mask preserves the authored upper garment only. The
  // curled-pose knee seam must not be copied into a different bend.
  t.clearRect(0,534,WIDTH,HEIGHT-534);
  c.clearRect(0,0,WIDTH,694);
  // A mask includes edge antialiasing but must never carry opaque background
  // across the moving joint; these two layers contain only dark trousers.
  for(const layer of [c,t]){
    const data=layer.getImageData(0,0,WIDTH,HEIGHT),d=data.data;
    for(let i=0;i<d.length;i+=4)if(d[i]>185&&d[i+1]>175&&d[i+2]>165)d[i+3]=0;
    layer.putImageData(data,0,0);
  }
  const valid=(frame:number)=>Number.isInteger(frame)&&frame>=0&&frame<FRAMES&&!signal?.aborted;
  function draw(frame:number){
    if(!valid(frame))throw Error('Hamstring curl frame unavailable');const p=hamstringCurlPose(frame);
    ctx!.setTransform(canvas.width/WIDTH,0,0,canvas.height/HEIGHT,0,0);ctx!.clearRect(0,0,WIDTH,HEIGHT);ctx!.drawImage(fixed,0,0);
    n!.clearRect(0,0,WIDTH,HEIGHT);n!.save();n!.translate(...KNEE);n!.rotate(p.angle);n!.scale(1,p.shinScale);n!.translate(-SOURCE_KNEE[0],-SOURCE_KNEE[1]);n!.drawImage(calf,0,0);n!.restore();
    n!.save();n!.translate(p.ankleX,p.ankleY);n!.rotate(p.angle);n!.translate(-SOURCE_ANKLE[0],-SOURCE_ANKLE[1]);n!.drawImage(shoe,0,0);n!.restore();n!.drawImage(thigh,0,0);
    // One continuous fabric surface, with tangents matched to the original
    // calf's outer edges. The open top and bottom never receive a stroke.
    const a=p.angle, q=(x:number,y:number)=>[KNEE[0]+(x-SOURCE_KNEE[0])*Math.cos(a)-(y-SOURCE_KNEE[1])*p.shinScale*Math.sin(a),KNEE[1]+(x-SOURCE_KNEE[0])*Math.sin(a)+(y-SOURCE_KNEE[1])*p.shinScale*Math.cos(a)] as const;
    const L=q(190.5,694),R=q(251.5,694),L2=q(190.5,702),R2=q(250.5,702);
    const dx=-Math.sin(a),dy=Math.cos(a),bend=Math.sin(a);
    const lControl=42-23*bend,rControl=44;
    const left=new Path2D(`M 225.5 533 C ${225+6*bend} ${555-9*bend} ${L[0]-dx*lControl} ${L[1]-dy*lControl} ${L[0]} ${L[1]} L ${L2[0]} ${L2[1]}`);
    const right=new Path2D(`M ${R2[0]} ${R2[1]} L ${R[0]} ${R[1]} C ${R[0]-dx*rControl} ${R[1]-dy*rControl} ${303+2*bend} ${582+8*bend} 305.5 533`);
    const shape=new Path2D(`M 225.5 533 C ${225+6*bend} ${555-9*bend} ${L[0]-dx*lControl} ${L[1]-dy*lControl} ${L[0]} ${L[1]} L ${L2[0]} ${L2[1]} L ${R2[0]} ${R2[1]} L ${R[0]} ${R[1]} C ${R[0]-dx*rControl} ${R[1]-dy*rControl} ${303+2*bend} ${582+8*bend} 305.5 533 Z`);
    n!.save();n!.clip(shape);
    // Use original trouser fabric, sampled from a flat unmarked source area.
    n!.drawImage(image,245,540,26,35,Math.min(175,L[0]-10),527,145,175);n!.restore();
    n!.strokeStyle='#263e39';n!.lineWidth=3.6;n!.lineCap='round';n!.lineJoin='round';n!.stroke(left);n!.stroke(right);
    ctx!.drawImage(near,0,0);ctx!.resetTransform();
  }
  signal?.addEventListener('abort',()=>{for(const layer of [fixed,calf,shoe,thigh,near]){layer.width=1;layer.height=1}},{once:true});
  return {has:valid,prepare:async frame=>{if(!valid(frame))throw Error('Hamstring curl frame unavailable')},draw};
}
