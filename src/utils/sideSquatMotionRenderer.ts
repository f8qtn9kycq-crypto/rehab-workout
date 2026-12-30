import type { PreparedMotionRenderer } from './exerciseMotionRenderer';

const W=414,H=475,FRAMES=40;
// Measurements in the 450×516 calibration preview of each approved panel.
// Rows correspond to hair, neck, hands, shirt hem, pelvis, crotch, knees,
// shins and ankles. Only the depicted right-side transfer is animated.
// Both shoes and their angles are retained from the exact upright panel.
const ROWS=[
  [0,0, [0,188,215,242,450],[0,188,215,242,450]],
  [12,47,[0,188,215,242,450],[0,122,150,177,450]],
  [35,69,[0,188,215,241,450],[0,123,150,176,450]],
  [75,109,[0,196,215,235,450],[0,131,150,171,450]],
  [95,129,[0,183,215,245,450],[0,117,150,185,450]],
  [125,159,[0,144,215,284,450],[0,75,150,219,450]],
  [165,199,[0,134,215,295,450],[0,64,150,232,450]],
  [190,224,[0,139,215,291,450],[0,70,150,226,450]],
  [205,235,[0,170,215,259,450],[0,101,150,196,450]],
  [225,250,[0,167,215,262,450],[0,96,150,203,450]],
  [245,270,[0,156,215,273,450],[0,82,150,220,450]],
  [260,285,[0,147,215,282,450],[0,73,150,233,450]],
  // The crotch and two legs need independent horizontal registration.
  [267,292,[0,144,181,214,216,252,286,450],[0,69,110,149,151,196,239,450]],
  [270,295,[0,142,176,212,217,252,287,450],[0,68,104,141,156,196,241,450]],
  [280,305,[0,138,172,206,224,258,291,450],[0,63,97,131,166,206,247,450]],
  [290,315,[0,135,167,199,231,263,295,450],[0,62,90,119,177,215,253,450]],
  [310,325,[0,132,157,183,247,273,298,450],[0,62,83,104,189,225,261,450]],
  [330,340,[0,123,144,165,266,287,308,450],[0,60,82,104,210,244,278,450]],
  [350,355,[0,111,133,155,276,298,320,450],[0,61,84,107,233,264,294,450]],
  [370,373,[0,106,127,149,283,304,325,450],[0,66,86,105,250,279,307,450]],
  [390,390,[0,102,119,136,296,313,330,450],[0,76,92,108,268,293,318,450]],
  // The approved left shoe has a slightly different drawing in the end
  // panel. Taper the shin registration into the original stationary ankle;
  // do not move or cross-fade either support foot.
  [405,405,[0,98,113,128,304,318,333,450],[0,85,99,113,288,308,327,450]],
  [415,415,[0,95,109,123,309,324,338,450],[0,93,107,121,306,322,338,450]],
  [420,420,[0,88,105,122,309,327,344,450],[0,88,105,122,309,327,344,450]],
  [516,516,[0,88,105,122,309,327,344,450],[0,88,105,122,309,327,344,450]],
] as const;
type Anchor={a:number[];b:number[]};
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const normalize=(a:readonly number[])=>{
  if(a.length===8)return [...a];
  const [zero,l,m,r,end]=a;
  // Distinct left/right crotch anchors gradually separate from the center.
  return [zero,l,(l+m)/2,m-.2,m+.2,(m+r)/2,r,end];
};
const FIELDS:Anchor[]=ROWS.map(row=>({a:normalize(row[2]),b:normalize(row[3])}));
export function sideSquatProgress(frame:number){
  if(!Number.isInteger(frame)||frame<0||frame>=FRAMES)throw Error('Invalid side-squat frame');
  // Demonstration speed only, never a cadence or rep/dose prescription.
  return (1-Math.cos(2*Math.PI*frame/FRAMES))/2;
}
export async function createSideSquatMotionRenderer(canvas:HTMLCanvasElement,image:HTMLImageElement,signal?:AbortSignal):Promise<PreparedMotionRenderer>{
  if(signal?.aborted||image.naturalWidth!==1655||image.naturalHeight!==950||canvas.width!==W||canvas.height!==H)throw Error('Unexpected side-squat source');
  const source=document.createElement('canvas');source.width=W;source.height=H;
  const s=source.getContext('2d',{willReadFrequently:true}),out=canvas.getContext('2d');if(!s||!out)throw Error('Canvas unavailable');
  // Unchanged source raster, normalized using the source's actual half width.
  s.drawImage(image,0,0,827.5,950,0,0,W,H);
  const sourceImage=s.getImageData(0,0,W,H),raw=sourceImage.data,composite=s.createImageData(W,H),dst=composite.data;
  const limit=Math.ceil(420*H/516);
  const valid=(frame:number)=>Number.isInteger(frame)&&frame>=0&&frame<FRAMES&&!signal?.aborted;
  function draw(frame:number){
    if(!valid(frame))throw Error('Side-squat frame unavailable');
    const p=sideSquatProgress(frame);
    if(frame===0){out!.putImageData(sourceImage,0,0);out!.resetTransform();return;}
    // Continuous, one-raster inverse piecewise-linear deformation. No
    // separate torso/limb cutouts, no doubled ghost outlines or joins.
    dst.set(raw);
    let row=1;
    for(let y=0;y<limit;y++){
      const dy=(y+.5)*516/H;
      while(row<ROWS.length-1&&dy>mix(ROWS[row][0],ROWS[row][1],p))row++;
      const previous=ROWS[row-1],current=ROWS[row],a=mix(previous[0],previous[1],p),b=mix(current[0],current[1],p),t=Math.max(0,Math.min(1,(dy-a)/(b-a)));
      const sy=Math.min(H-1,Math.max(0,mix(previous[0],current[0],t)*H/516-.5)),ly=Math.floor(sy),uy=Math.min(H-1,ly+1),fy=sy-ly;
      const u=t,old=FIELDS[row-1],next=FIELDS[row];
      const src=old.a.map((x,i)=>mix(x,next.a[i],u)),target=old.b.map((x,i)=>mix(x,next.b[i],u));
      const dest=src.map((x,i)=>mix(x,target[i],p));
      let segment=1;
      for(let x=0;x<W;x++){
        const dx=(x+.5)*450/W;
        while(segment<dest.length-1&&dx>dest[segment])segment++;
        const v=(dx-dest[segment-1])/(dest[segment]-dest[segment-1]);
        const sx=Math.min(W-1,Math.max(0,mix(src[segment-1],src[segment],v)*W/450-.5));
        const lx=Math.floor(sx),ux=Math.min(W-1,lx+1),fx=sx-lx;
        const i=(y*W+x)*4,j=(ly*W+lx)*4,k=(ly*W+ux)*4,l=(uy*W+lx)*4,m=(uy*W+ux)*4;
        for(let c=0;c<3;c++)dst[i+c]=mix(mix(raw[j+c],raw[k+c],fx),mix(raw[l+c],raw[m+c],fx),fy);
      }
    }
    out!.putImageData(composite,0,0);out!.resetTransform();
  }
  // The two source shoes and all paper rows below their upper edge are
  // byte-identical at every frame, including return and offscreen resume.
  signal?.addEventListener('abort',()=>{source.width=source.height=1;},{once:true});
  return {has:valid,prepare:async frame=>{if(!valid(frame))throw Error('Side-squat frame unavailable');},draw};
}
