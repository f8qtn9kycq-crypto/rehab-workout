/// <reference lib="webworker" />
import { createWallStretchPatchComputer, type WallStretchId } from './wallStretchMotionPixels';

const scope=globalThis as unknown as DedicatedWorkerGlobalScope;
let compute: ReturnType<typeof createWallStretchPatchComputer>|null=null;
scope.onmessage=({data})=>{
  try{
    if(data.type==='init'){
      const {id,source,width,height}=data as {id:WallStretchId;source:ArrayBuffer;width:number;height:number};
      compute=createWallStretchPatchComputer(new Uint8ClampedArray(source),width,height,id);
    }else if(data.type==='frame'&&compute){
      const frame=Number(data.frame);
      const patch=compute(frame);
      scope.postMessage({frame,patch},[patch.buffer]);
    }else throw new Error('Unexpected worker request');
  }catch{scope.postMessage({error:true});}
};
