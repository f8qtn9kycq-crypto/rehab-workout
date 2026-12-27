// One illustrative expansion/recovery cycle, not a breathing timer or dose.
// Body motion is limited to the lower trunk and its resting hand(s), using the
// approved WebP of the selected setup. The written steps and static arrow
// overlays on other steps, modal enlargement and active training stay intact.
const W=792,H=497,frames=33,interval=80,cap=12*1024*1024;
const specs={
 'seated-breath-pose.webp':{roi:[270,204,170,80],bounds:[555,695,775,845,418,450,517,558],axis:'x'},
 'supine-breath-pose.webp':{roi:[270,237,153,153],bounds:[550,690,770,815,500,550,645,745],axis:'y'},
 'supine-9090-supported-pose.webp':{roi:[260,290,151,158],bounds:[540,670,760,800,600,650,756,850],axis:'y'},
 'supine-9090-hip-lift-pose.webp':{roi:[245,298,163,155],bounds:[510,645,765,795,615,660,755,845],axis:'y'},
};
export const hasGuideMotion=source=>Object.hasOwn(specs,source);
const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t)};
function phaseImage(spec,base,p){
 const [rx,ry,rw,rh]=spec.roi;
 const [a,b,c,d,e,f,g,h]=spec.bounds;
 const weight=(x,y)=>{const X=x*2,Y=y*993/497;return smooth(a,b,X)*(1-smooth(c,d,X))*smooth(e,f,Y)*(1-smooth(g,h,Y));};
 const out=new Uint8ClampedArray(rw*rh*4),src=base.data,horizontal=spec.axis==='x';
 for(let j=0;j<rh;j++)for(let i=0;i<rw;i++){
  const x=rx+i,y=ry+j,o=(j*rw+i)*4,at=(y*W+x)*4;
  if(!p||!weight(x,y)){out.set(src.subarray(at,at+4),o);continue;}
  let pos=horizontal?x:y;
  for(let iter=0;iter<(horizontal?9:16);iter++)pos=horizontal?x-9*p*weight(pos,y):y+9*p*weight(x,pos);
  const lo=Math.max(0,Math.min((horizontal?W:H)-2,Math.floor(pos))),mix=pos-lo;
  const u=horizontal?(y*W+lo)*4:(lo*W+x)*4,v=u+(horizontal?4:W*4);
  const aa=src[u+3]*(1-mix),bb=src[v+3]*mix,sum=aa+bb;
  out[o+3]=sum;if(sum)for(let k=0;k<3;k++)out[o+k]=(src[u+k]*aa+src[v+k]*bb)/sum;
 }
 return new ImageData(out,rw,rh);
}
export function mountGuideMotion(root){
 const pref=matchMedia('(prefers-reduced-motion: reduce)'), controllers=[],pending=new Set();
 let active=null,disposed=false,observer=null;
 const allowed=()=>!disposed&&!document.hidden&&!pref.matches&&(root instanceof HTMLDialogElement?root.open:!document.querySelector('dialog[open]'));
 function drain(){
  if(active||!allowed())return;
  for(const c of pending){pending.delete(c);if(!c.visible||c.finished)continue;active=c;void c.prepare();break;}
 }
 function release(c){if(active===c)active=null;drain();}
 for(const stage of root.querySelectorAll('[data-guide-motion]')){
  const spec=specs[stage.dataset.guideMotion];if(!spec)continue;
  const original=stage.querySelector('img'),picture=stage.querySelector('picture'),source=stage.querySelector('source');
  const canvas=stage.querySelector('canvas'),error=stage.querySelector('.guide-motion-error'),ctx=canvas.getContext('2d',{willReadFrequently:true});
  let png=false,clock,limit,base=null,patches=[],started=false,frame=0,activeAt=0;
  const c={stage,visible:false,finished:false,prepare,stop};
  const state=value=>{stage.dataset.guideMotionState=value;};
  function imageError(){
   if(!png){png=true;source?.remove();original.src=original.getAttribute('src');}
   else if(original.complete&&!original.naturalWidth){picture.classList.add('guide-motion-source-hidden');error.hidden=false;}
  }
  original.addEventListener('error',imageError);
  if(original.complete&&!original.naturalWidth)imageError();
  function clear(){clearInterval(clock);clearTimeout(limit);patches=[];base=null;pending.delete(c);}
  function staticArt(value){
   canvas.hidden=true;
   if(error.hidden)picture.classList.remove('guide-motion-source-hidden');
   stage.removeAttribute('aria-busy');state(value);
  }
  function stop(value='fallback'){
   if(!c.finished){c.finished=true;clear();staticArt(value);release(c);}
   else if(value==='reduced'||value==='disposed')staticArt(value);
  }
  function display(index){ctx.putImageData(base,0,0);const [x,y]=spec.roi;ctx.putImageData(patches[index],x,y);stage.dataset.guideMotionPhase=String(index);}
  async function prepare(){
   if(started||c.finished||!ctx||!allowed()||!c.visible)return stop();
   started=true;state('loading');stage.setAttribute('aria-busy','true');
   limit=setTimeout(()=>stop('failed'),4000);
   try{
    await original.decode();if(c.finished||!allowed()||!c.visible)return stop();
    if(png)return stop();
    if(original.naturalWidth!==1584||original.naturalHeight!==993)throw Error('Unexpected source size');
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,W,H);ctx.drawImage(original,0,0,W,H);base=ctx.getImageData(0,0,W,H);
    let memory=base.data.byteLength;
    for(let i=0;i<frames;i++){
     if(c.finished||!allowed()||!c.visible)return stop();
     const p=(1-Math.cos(2*Math.PI*i/(frames-1)))/2,patch=phaseImage(spec,base,p);
     memory+=patch.data.byteLength;if(memory>cap)throw Error('Motion budget');
     patches.push(patch);await new Promise(r=>setTimeout(r,0));
    }
    if(c.finished||!allowed()||!c.visible)return stop();
    clearTimeout(limit);display(0);picture.classList.add('guide-motion-source-hidden');canvas.hidden=false;
    stage.removeAttribute('aria-busy');state('playing');activeAt=performance.now();
    limit=setTimeout(()=>stop('failed'),5000);
    clock=setInterval(()=>{
     if(!allowed()||!c.visible||performance.now()-activeAt>=5000)return stop();
     display(++frame);
     if(frame===frames-1){c.finished=true;clear();state('held');release(c);}
    },interval);
   }catch{if(!original.naturalWidth&&!png)imageError();stop('failed');}
  }
  c.cleanup=()=>original.removeEventListener('error',imageError);
  controllers.push(c);if(pref.matches)stop('reduced');else if(!ctx||typeof IntersectionObserver!=='function')stop();
 }
 if(!controllers.length)return ()=>{};
 if(typeof IntersectionObserver==='function'&&controllers.some(c=>!c.finished)){
  observer=new IntersectionObserver(entries=>{
   for(const entry of entries){
    const c=controllers.find(x=>x.stage===entry.target);if(!c)continue;
    c.visible=entry.intersectionRatio>=.25;
    if(!c.visible){pending.delete(c);if(active===c) c.stop();}
    else if(!c.finished)pending.add(c);
   }
   drain();
  },{threshold:[0,.25]});
  for(const c of controllers)if(!c.finished)observer.observe(c.stage);
 }
 function pause(){if(document.hidden)for(const c of controllers)if(!c.finished)c.stop();}
 function hide(){for(const c of controllers)if(!c.finished)c.stop();}
 function preference(){if(pref.matches)for(const c of controllers)c.stop('reduced');}
 document.addEventListener('visibilitychange',pause);
 window.addEventListener('pagehide',hide);
 pref.addEventListener?.('change',preference);
 return ()=>{disposed=true;observer?.disconnect();for(const c of controllers){c.stop('disposed');c.cleanup();}pending.clear();document.removeEventListener('visibilitychange',pause);window.removeEventListener('pagehide',hide);pref.removeEventListener?.('change',preference);};
}
