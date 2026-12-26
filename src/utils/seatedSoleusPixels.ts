// Exact original seated-soleus raster, isolated from other calf renderers.
// No DOM, canvas, storage, timing, or source fetching in the worker.
import { seatedSoleus as config } from '../data/seatedSoleusMotion';

export function createSeatedSoleusPatchComputer(source:Uint8ClampedArray,canvasWidth:number,canvasHeight:number){
  const [sourceWidth,sourceHeight]=config.sourceSize;
  if(source.length!==sourceWidth*sourceHeight*4||canvasWidth!==536||canvasHeight!==650)throw new Error('Unexpected seated source dimensions');
  const [offsetX,offsetY]=config.offset;
  const [x1,y1,x2,y2]=config.affectedBounds;
  const scale=config.scale;
  const left=Math.max(0,Math.floor((x1-offsetX)*scale));
  const top=Math.max(0,Math.floor((y1-offsetY)*scale));
  const right=Math.min(canvasWidth,Math.ceil((x2-offsetX)*scale));
  const bottom=Math.min(canvasHeight,Math.ceil((y2-offsetY)*scale));
  const width=right-left,height=bottom-top;
  return (phase:number)=>{
    if(!Number.isInteger(phase)||phase<1||phase>17)throw new Error('Invalid motion phase');
    const progress=(1-Math.cos((phase/17)*Math.PI))/2;
    const destination=new Uint8ClampedArray(width*height*4);
    for(let j=0;j<height;j++)for(let i=0;i<width;i++){
      const X=(left+i+0.5)/scale+offsetX,Y=(top+j+0.5)/scale+offsetY;
      let x=X,y=Y;
      for(let k=0;k<8;k++){
        const [xx,yy]=config.warp(x,y,progress);
        x+=X-xx;y+=Y-yy;
      }
      x=Math.max(0,Math.min(sourceWidth-2,x-0.5));
      y=Math.max(0,Math.min(sourceHeight-2,y-0.5));
      const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,index=(yi*sourceWidth+xi)*4,output=(j*width+i)*4;
      for(let channel=0;channel<3;channel++){
        const a=source[index+channel]*(1-fx)+source[index+4+channel]*fx;
        const b=source[index+sourceWidth*4+channel]*(1-fx)+source[index+sourceWidth*4+4+channel]*fx;
        destination[output+channel]=a*(1-fy)+b*fy;
      }
      destination[output+3]=255;
    }
    return {left,top,w:width,h:height,buffer:destination.buffer};
  };
}
