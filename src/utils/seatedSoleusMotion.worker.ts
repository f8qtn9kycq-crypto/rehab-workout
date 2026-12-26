/// <reference lib="webworker" />
import {createSeatedSoleusPatchComputer} from './seatedSoleusPixels';
const scope=globalThis as unknown as DedicatedWorkerGlobalScope;
let compute:ReturnType<typeof createSeatedSoleusPatchComputer>|null=null;
scope.onmessage=({data})=>{
  try{
    if(data.type==='init'){
      compute=createSeatedSoleusPatchComputer(new Uint8ClampedArray(data.source),data.width,data.height);
      scope.postMessage({ready:true});
    }else if(data.type==='frame'&&compute){
      const phase=Number(data.phase),patch=compute(phase);
      scope.postMessage({phase,patch},[patch.buffer]);
    }else throw new Error('Unexpected worker request');
  }catch{scope.postMessage({error:true});}
};
