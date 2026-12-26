// Exact calibrated foreground preparation and alpha-composited patch raster.
// Pure byte arrays only; DOM canvas masking/scaling stays in the same engine.
import { standingCalf } from '../data/standingCalfMotion';
import { kneeCalfMotion, kneeCalfProgress, kneeCalfWarp } from './kneeCalfMotionGeometry';
export type ForegroundCalfId='standing'|'knee';
function smooth(a:number,b:number,v:number){const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t);}
export function foregroundCalfConfig(id:ForegroundCalfId){return id==='standing'?standingCalf:kneeCalfMotion;}
export function prepareForegroundCalf(id:ForegroundCalfId,raw:Uint8ClampedArray,mask:Uint8ClampedArray){
  const [width,height]=foregroundCalfConfig(id).sourceSize;
  if(raw.length!==width*height*4||mask.length!==raw.length)throw new Error('Unexpected source/mask dimensions');
  const background=new Uint8ClampedArray(raw);
  const subject=id==='standing'?new Uint8ClampedArray(raw):new Uint8ClampedArray(raw.length);
  if(id==='standing'){
    const foreground=standingCalf.foreground!;
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const index=(y*width+x)*4,a=mask[index+3];
      if(a>0){
        const [bx,by]=foreground.backgroundSample(x,y),sample=(by*width+bx)*4;
        for(let channel=0;channel<3;channel++)background[index+channel]=(raw[index+channel]*(255-a)+raw[sample+channel]*a)/255;
      }
      subject[index+3]=foreground.alphaAt(x,y,a);
    }
  }else{
    // Same row/shadow samples from the approved image as the prior knee renderer.
    for(let y=47;y<=890;y++)for(let x=155;x<=460;x++){
      const offset=(y*width+x)*4;let alpha=mask[offset+3];
      if(alpha){
        let sample=(y*width+126)*4;
        if(y>=861&&y<=879)sample=(y*width+90)*4;
        const active=1-(y>780?smooth(390,396,x):smooth(375,395,x));
        if(y>=862&&(x<174||x>387))alpha=0;
        alpha=Math.round(alpha*active);
        const red=raw[offset],green=raw[offset+1],blue=raw[offset+2];
        if(y>=879&&red>150&&red<244&&red>green+8&&green>blue+8)alpha=0;
        for(let channel=0;channel<3;channel++){
          background[offset+channel]=(raw[offset+channel]*(255-alpha)+raw[sample+channel]*alpha)/255;
          subject[offset+channel]=raw[offset+channel];
        }
        subject[offset+3]=alpha;
      }
      if(y>=858&&x<=397){
        const sample=(y*width+90)*4,shadow=(y*width+x+827)*4;
        const red=raw[shadow],green=raw[shadow+1],blue=raw[shadow+2];
        const fromApprovedShadow=y>=863&&red>150&&red<244&&red>green+8&&green>blue+8;
        for(let channel=0;channel<3;channel++)background[offset+channel]=raw[(fromApprovedShadow?shadow:sample)+channel];
      }
    }
  }
  return {background,subject};
}
export function foregroundCalfRect(id:ForegroundCalfId){
  const cfg=foregroundCalfConfig(id),[offsetX,offsetY]=cfg.offset,[x1,y1,x2,y2]=cfg.affectedBounds,scale=cfg.scale;
  const left=Math.max(0,Math.floor((x1-offsetX)*scale)),top=Math.max(0,Math.floor((y1-offsetY)*scale));
  const right=Math.min(cfg.canvasSize[0],Math.ceil((x2-offsetX)*scale)),bottom=Math.min(cfg.canvasSize[1],Math.ceil((y2-offsetY)*scale));
  return {left,top,width:right-left,height:bottom-top};
}
export function createForegroundCalfPatchComputer(id:ForegroundCalfId,subject:Uint8ClampedArray,baseline:Uint8ClampedArray){
  const cfg=foregroundCalfConfig(id),[sourceWidth,sourceHeight]=cfg.sourceSize,[offsetX,offsetY]=cfg.offset,scale=cfg.scale;
  const {left,top,width,height}=foregroundCalfRect(id);
  if(subject.length!==sourceWidth*sourceHeight*4||baseline.length!==width*height*4)throw new Error('Unexpected patch dimensions');
  return (phase:number)=>{
    if(!Number.isInteger(phase)||phase<1||phase>(id==='standing'?17:16))throw new Error('Invalid calf phase');
    const destination=new Uint8ClampedArray(baseline);
    const progress=id==='standing'?(1-Math.cos((phase/17)*Math.PI))/2:kneeCalfProgress(phase/kneeCalfMotion.frameCount);
    const warp=id==='standing'?(x:number,y:number)=>standingCalf.warp(x,y,progress):kneeCalfWarp(progress);
    for(let j=0;j<height;j++)for(let i=0;i<width;i++){
      const X=(left+i+0.5)/scale+offsetX,Y=(top+j+0.5)/scale+offsetY;
      let x=X,y=Y;
      for(let k=0;k<7;k++){const [xx,yy]=warp(x,y);x+=X-xx;y+=Y-yy;}
      x=Math.max(0,Math.min(sourceWidth-2,x-0.5));y=Math.max(0,Math.min(sourceHeight-2,y-0.5));
      const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,output=(j*width+i)*4;
      const q0=(yi*sourceWidth+xi)*4,q1=q0+4,q2=q0+sourceWidth*4,q3=q2+4;
      const a0=(1-fx)*(1-fy)*subject[q0+3],a1=fx*(1-fy)*subject[q1+3],a2=(1-fx)*fy*subject[q2+3],a3=fx*fy*subject[q3+3];
      const alpha=(a0+a1+a2+a3)/255;
      if(alpha>0)for(let channel=0;channel<3;channel++){
        destination[output+channel]=(a0*subject[q0+channel]+a1*subject[q1+channel]+a2*subject[q2+channel]+a3*subject[q3+channel])/255+destination[output+channel]*(1-alpha);
      }
    }
    return {left,top,w:width,h:height,buffer:destination.buffer};
  };
}
