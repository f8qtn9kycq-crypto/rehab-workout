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
  const joint=document.createElement('canvas');joint.width=150;joint.height=155;
  const f=fixed.getContext('2d'),c=calf.getContext('2d'),u=shoe.getContext('2d'),t=thigh.getContext('2d'),n=near.getContext('2d'),j=joint.getContext('2d');
  if(!f||!c||!u||!t||!n||!j)throw Error('Layer canvas unavailable');
  const mask=(layer:CanvasRenderingContext2D,path:string,offset:number)=>{layer.save();layer.clip(new Path2D(path));layer.drawImage(image,-offset,0);layer.restore()};
  // Individual registered neutral-pose layers: trousers and original shoe.
  mask(c,'M210 581 Q216 611 204 638 Q190 672 190 711 L191 792 Q208 804 238 798 Q240 761 250 705 Q255 665 267 633 L278 594 Q263 583 246 580Z',0);
  mask(u,'M191 789 L239 789 L238 807 Q241 808 243 813 Q246 822 258 832 Q266 840 277 844 Q287 848 290 857 Q294 866 291 872 Q287 878 268 879 Q241 882 220 877 Q210 873 195 872 Q177 871 178 861 Q177 849 181 835 Q183 820 187 813 Q191 809 191 799Z',0);
  // Keep the exact right pose support and person, removing only the bent-leg
  // silhouette. Restore exposed background from the same original rows.
  f.drawImage(image,-827,0);f.save();f.beginPath();f.moveTo(62,517);f.lineTo(151,523);f.lineTo(217,539);f.lineTo(232,551);f.lineTo(258,567);f.lineTo(289,627);f.lineTo(258,644);f.lineTo(174,625);f.lineTo(60,660);f.closePath();f.clip();f.drawImage(image,865,510,24,160,55,510,245,160);f.restore();
  // Remove source panel separator, outside every body/contact region.
  f.drawImage(image,842,0,12,950,0,0,8,950);
  mask(t,'M210 427 Q202 449 208 484 Q214 522 227 552 Q233 578 252 609 Q258 625 273 625 Q290 618 298 596 Q307 562 310 517 L309 429 Q261 446 210 427Z',827);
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
    // Outline only the newly exposed, unioned knee contour. Draw behind the
    // actual pixels; this cannot create an internal seam or paint background.
    j!.clearRect(0,0,150,155);j!.drawImage(near,185,515,150,155,0,0,150,155);j!.globalCompositeOperation='source-in';j!.fillStyle='#263e39';j!.fillRect(0,0,150,155);j!.globalCompositeOperation='source-over';
    for(const [dx,dy] of [[-1.4,0],[1.4,0],[0,-1.4],[0,1.4]])ctx!.drawImage(joint,185+dx,515+dy);
    ctx!.drawImage(near,0,0);ctx!.resetTransform();
  }
  signal?.addEventListener('abort',()=>{for(const layer of [fixed,calf,shoe,thigh,near,joint]){layer.width=1;layer.height=1}},{once:true});
  return {has:valid,prepare:async frame=>{if(!valid(frame))throw Error('Hamstring curl frame unavailable')},draw};
}
