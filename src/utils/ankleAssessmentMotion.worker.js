import { prepareAnkleAssessment, createAnkleAssessmentPatchComputer } from './ankleAssessmentMotionPixels';
let subject=null,compute=null;
self.onmessage=({data})=>{
 try{
  if(data.type==='init'){
   const prepared=prepareAnkleAssessment(new Uint8ClampedArray(data.raw),new Uint8ClampedArray(data.mask));
   subject=prepared.subject;
   self.postMessage({background:prepared.background.buffer},[prepared.background.buffer]);
  }else if(data.type==='base'&&subject){
   compute=createAnkleAssessmentPatchComputer(subject,new Uint8ClampedArray(data.base));
   subject=null;self.postMessage({ready:true});
  }else if(data.type==='frame'&&compute){
   const phase=Number(data.phase),patch=compute(phase);
   self.postMessage({phase,patch},[patch.buffer]);
  }else throw new Error('Unexpected worker request');
 }catch{self.postMessage({error:true});}
};
