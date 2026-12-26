import { createAnkleAssessmentPatchComputer } from './ankleAssessmentMotionPixels';
let compute=null;
self.onmessage=({data})=>{
 try{
  if(data.type==='base'){
   compute=createAnkleAssessmentPatchComputer(new Uint8ClampedArray(data.base));
   self.postMessage({ready:true});
  }else if(data.type==='frame'&&compute){
   const phase=Number(data.phase),patch=compute(phase);
   self.postMessage({phase,patch},[patch.buffer]);
  }else throw new Error('Unexpected worker request');
 }catch{self.postMessage({error:true});}
};
