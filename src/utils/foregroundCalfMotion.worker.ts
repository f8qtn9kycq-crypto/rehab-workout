/// <reference lib="webworker" />
import { prepareForegroundCalf, createForegroundCalfPatchComputer, type ForegroundCalfId } from './foregroundCalfPixels';
const scope=globalThis as unknown as DedicatedWorkerGlobalScope;
let id:ForegroundCalfId|null=null,subject:Uint8ClampedArray|null=null;
let compute:ReturnType<typeof createForegroundCalfPatchComputer>|null=null;
scope.onmessage=({data})=>{
  try{
    if(data.type==='init'){
      id=data.id as ForegroundCalfId;
      if(id!=='standing'&&id!=='knee')throw new Error('Invalid calf worker source');
      const prepared=prepareForegroundCalf(id,new Uint8ClampedArray(data.raw),new Uint8ClampedArray(data.mask));
      subject=prepared.subject;
      scope.postMessage({background:prepared.background.buffer},[prepared.background.buffer]);
    }else if(data.type==='base'&&id&&subject){
      compute=createForegroundCalfPatchComputer(id,subject,new Uint8ClampedArray(data.base));
      subject=null;
      scope.postMessage({ready:true});
    }else if(data.type==='frame'&&compute){
      const phase=Number(data.phase),patch=compute(phase);
      scope.postMessage({phase,patch},[patch.buffer]);
    }else throw new Error('Unexpected worker request');
  }catch{scope.postMessage({error:true});}
};
