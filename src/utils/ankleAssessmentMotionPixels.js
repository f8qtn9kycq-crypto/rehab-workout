// Original left-panel raster only. Each row is remapped exactly once by a
// strictly increasing horizontal map; no separate erase or alpha-faded layer.
// This keeps the face/hair/upper body rigid and eliminates the foot-strip seam.
const S=.72,W=510,H=610,PATCH_W=474,PATCH_H=558;
// Near-linear bend through the shin, with short eased joins to the rigid
// upper body and stationary lower support. Unlike a full smoothstep this
// avoids curving the entire tibia into an S-shaped silhouette.
const supportFade=(y)=>{
 const t=Math.min(1,Math.max(0,(y-595)/(740-595))),e=.15;
 if(t<e)return 1-t*t/(2*e*(1-e));
 if(t>1-e)return (1-t)*(1-t)/(2*e*(1-e));
 return 1-(t-e/2)/(1-e);
};
export function ankleAssessmentRowMap(frame,y){
 if(!Number.isInteger(frame)||frame<0||frame>32)throw new Error('Invalid ankle pose frame');
 const p=(1-Math.cos(Math.PI*frame/32))/2;
 const sourceY=(y+.5)/S;
 // Preserve the rear knee, both feet, and floor. Motion gradually dissipates
 // through the lower thighs/shins rather than fading their opacity.
 const support=supportFade(sourceY);
 const shift=Math.max(frame>0?1:0,Math.round(34*p))*support;
 // The whole upper contour and visible front thigh share one translation.
 // No differential knee/hip stretching or separate foreground compositing.
 const xs=[0,150*S,580*S,650*S];
 const ds=[0,shift,shift,0];
 return xs.map((x,i)=>[x,x+ds[i]]);
}
export function createAnkleAssessmentPatchComputer(base){
 if(base.length!==W*H*4)throw new Error('Unexpected base');
 return frame=>{
  if(!Number.isInteger(frame)||frame<1||frame>32)throw new Error('Invalid ankle pose frame');
  const patch=new Uint8ClampedArray(PATCH_W*PATCH_H*4);
  for(let y=0;y<PATCH_H;y++){
   patch.set(base.subarray(y*W*4,(y*W+PATCH_W)*4),y*PATCH_W*4);
   const map=ankleAssessmentRowMap(frame,y);
   for(let i=0;i<map.length-1;i++){
    const [x0,d0]=map[i],[x1,d1]=map[i+1];
    if(d1<=d0)throw new Error('Folded ankle pose row');
    if(d0===x0&&d1===x1)continue;
    for(let x=Math.max(0,Math.ceil(d0));x<Math.min(PATCH_W,Math.ceil(d1));x++){
     const sx=x0+(x-d0)*(x1-x0)/(d1-d0),lo=Math.floor(sx),hi=Math.min(W-1,lo+1),f=sx-lo;
     const a=(y*W+lo)*4,b=(y*W+hi)*4,o=(y*PATCH_W+x)*4;
     for(let k=0;k<4;k++)patch[o+k]=base[a+k]*(1-f)+base[b+k]*f;
    }
   }
  }
  return {left:0,top:0,w:PATCH_W,h:PATCH_H,buffer:patch.buffer};
 };
}
