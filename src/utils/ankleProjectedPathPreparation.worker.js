// Only source-mask preparation moves off-thread. Native browser cue raster,
// inverse warp, and patch blending remain exactly as authored.
self.onmessage=({data})=>{
 try{
  const {type,width:W,height:H}=data;
  if(W!==1654||H!==951||(type!=='circle'&&type!=='alphabet'))throw new Error('Invalid ankle path source');
  const raw=new Uint8ClampedArray(data.raw),mask=new Uint8ClampedArray(data.mask);
  if(raw.length!==W*H*4||mask.length!==raw.length)throw new Error('Invalid source arrays');
  const bg=new Uint8ClampedArray(raw),sub=new Uint8ClampedArray(raw);
  const smooth=(a,b,v)=>{let t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t)};
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const o=(y*W+x)*4;let a=mask[o+3];
   if(type==='circle'){
    const rr=raw[o],gg=raw[o+1],bb=raw[o+2];
    const isArrow=x>645&&y<591&&y>493&&rr>40&&gg>80&&bb>65&&gg>rr+17&&bb>rr+17;
    if(isArrow)a=0;
    // Preserve the exact fixed trouser pixels below the renderer
    // cuff-weight threshold; cleaning that seam created a pale line.
    const movingCuff=x-569+.32*(y-619)>-18;
    if((mask[o+3]&&movingCuff)||(x>=640&&x<=730&&y>=490&&y<=591)){const bgidx=(y*W+755)*4;for(let k=0;k<3;k++)bg[o+k]=raw[bgidx+k];}
   }else if(mask[o+3]){
    a=Math.round(a*smooth(-15,-8,x-565+.32*(y-620)));
    const bgidx=(y*W+758)*4;for(let k=0;k<3;k++)bg[o+k]=(raw[o+k]*(255-a)+raw[bgidx+k]*a)/255;
   }
   sub[o+3]=a;
  }
  self.postMessage({background:bg.buffer,subject:sub.buffer},[bg.buffer,sub.buffer]);
 }catch{self.postMessage({error:true});}
};
