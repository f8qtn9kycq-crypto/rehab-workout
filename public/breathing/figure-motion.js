// Repeated illustrative expansion/recovery, not a breathing timer or dose.
// Body motion is limited to the lower trunk and its resting hand(s), using the
// approved WebP of the selected setup. The written steps and static arrow
// overlays on other steps, modal enlargement and active training stay intact.
const W=792,H=497,frames=33,interval=80,cap=12*1024*1024;
const specs={
 'wall-kneel-hinge.webp':{finite:true},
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
// One page preference shared by guide and picker; never persisted or counted.
let motionEnabled=true;
const motionListeners=new Set();
function setMotionEnabled(value){motionEnabled=value;for(const listener of motionListeners)listener();}
export function mountGuideMotion(root){
 const pref=matchMedia('(prefers-reduced-motion: reduce)'), controllers=[],pending=new Set();
 let active=null,disposed=false,halted=false,observer=null,observerEpoch=0,restoreFromCache=false;
 const allowed=()=>!disposed&&!halted&&motionEnabled&&!document.hidden&&!pref.matches&&(root instanceof HTMLDialogElement?root.open:!document.querySelector('dialog[open]'));
 function drain(){
  if(active||!allowed())return;
  for(const c of pending){pending.delete(c);if(!c.visible||c.finished||!c.sourceReady())continue;active=c;void c.prepare();break;}
 }
 function release(c){if(active===c)active=null;drain();}
 for(const stage of root.querySelectorAll('[data-guide-motion]')){
  const spec=specs[stage.dataset.guideMotion];if(!spec)continue;
  const original=stage.querySelector('img'),picture=stage.querySelector('picture'),source=stage.querySelector('source');
  const canvas=stage.querySelector('canvas'),error=stage.querySelector('.guide-motion-error'),ctx=canvas.getContext('2d',{willReadFrequently:true});
  let png=false,clock,limit,base=null,patches=[],started=false,frame=0,generation=0,finiteAbort=null,finiteRenderer=null;
  const c={stage,visible:false,finished:false,retry:false,held:false,prepare,stop,resume,sourceReady};
  const state=value=>{stage.dataset.guideMotionState=value;};
  // A visible lazy picture may not have selected or loaded its responsive
  // source yet. Wait for bitmap readiness before occupying the render slot.
  function sourceReady(){return !png&&original.complete&&original.naturalWidth>0&&!!source&&original.currentSrc===new URL(source.getAttribute('srcset'),document.baseURI).href;}
  function imageLoad(){
   if(!sourceReady()||!c.visible||disposed)return;
   if(c.retry)c.resume();else if(!c.finished){pending.add(c);drain();}
  }
  function imageError(){
   if(!png){png=true;source?.remove();original.src=original.getAttribute('src');stop('fallback');}
   else if(original.complete&&!original.naturalWidth){picture.classList.add('guide-motion-source-hidden');error.hidden=false;}
  }
  original.addEventListener('load',imageLoad);
  original.addEventListener('error',imageError);
  if(original.currentSrc&&original.complete&&!original.naturalWidth)imageError();
  function clear(){clearInterval(clock);clearTimeout(limit);finiteAbort?.abort();finiteAbort=null;finiteRenderer?.dispose();finiteRenderer=null;patches=[];base=null;pending.delete(c);}
  function staticArt(value){
   canvas.hidden=true;
   if(error.hidden)picture.classList.remove('guide-motion-source-hidden');
   stage.removeAttribute('aria-busy');state(value);
  }
  function stop(value='fallback',retry=false){
   generation++;c.finished=true;c.retry=retry;c.held=false;clear();staticArt(value);canvas.width=1;canvas.height=1;release(c);
  }
  function resume(){
   if(!c.retry||!c.visible||!allowed()||png||!ctx)return;
   c.finished=false;c.retry=false;c.held=false;started=false;frame=0;stage.removeAttribute('data-guide-motion-phase');state('idle');pending.add(c);drain();
  }
  function display(index){ctx.putImageData(base,0,0);const [x,y]=spec.roi;ctx.putImageData(patches[index],x,y);stage.dataset.guideMotionPhase=String(index);}
  async function prepareFinite(valid){
   // Step 2 uses the already-reviewed authored partial entry mesh and
   // worker. Share this controller's visible slot, preference and cleanup;
   // do not instantiate a second playback controller or a hidden worker.
   canvas.width=510;canvas.height=320;
   finiteAbort=new AbortController();
   const signal=finiteAbort.signal;
   const {createWallBreathRenderer}=await import('./wall-breath-preview.js');
   if(!valid()||signal.aborted)return;
   const renderer=await createWallBreathRenderer(canvas,original,signal);
   if(!valid()||signal.aborted){renderer.dispose();return;}
   finiteRenderer=renderer;
   if(!allowed()||!c.visible)return stop('fallback',true);
   clearTimeout(limit);
   renderer.draw(0);stage.dataset.guideMotionPhase='0';
   picture.classList.add('guide-motion-source-hidden');canvas.hidden=false;
   stage.removeAttribute('aria-busy');state('playing');
   async function advance(){
    if(!valid())return;
    if(!allowed()||!c.visible)return stop(pref.matches?'reduced':'fallback',true);
    const next=frame+1,t0=performance.now();
    limit=setTimeout(()=>{if(valid())stop('failed');},2000);
    try{
     await renderer.prepare(next);
     if(!valid())return;
     clearTimeout(limit);
     clock=setTimeout(()=>{
      if(!valid())return;
      if(!allowed()||!c.visible)return stop(pref.matches?'reduced':'fallback',true);
      try{
       renderer.draw(next);frame=next;stage.dataset.guideMotionPhase=String(frame);
       if(frame===48){
        // The terminal authored image stays visible; no repeated inhale,
        // exhale, rocking, frame timer or worker after the finite entry.
        c.finished=true;c.held=true;clear();state('held');release(c);
       }else void advance();
      }catch{stop('failed');}
     },Math.max(0,100-(performance.now()-t0)));
    }catch{if(valid())stop('failed');}
   }
   void advance();
  }
  async function prepare(){
   if(started||c.finished||!ctx||!allowed()||!c.visible||!sourceReady())return stop();
   const run=++generation,valid=()=>run===generation&&!c.finished&&!disposed;
   started=true;canvas.width=W;canvas.height=H;state('loading');stage.setAttribute('aria-busy','true');
   limit=setTimeout(()=>{if(valid())stop('failed');},4000);
   try{
    await original.decode();if(!valid())return;if(!allowed()||!c.visible)return stop('fallback',true);
    if(png)return stop();
    if(original.naturalWidth!==1584||original.naturalHeight!==993)throw Error('Unexpected source size');
    if(spec.finite){await prepareFinite(valid);return;}
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,W,H);ctx.drawImage(original,0,0,W,H);base=ctx.getImageData(0,0,W,H);
    let memory=base.data.byteLength;
    for(let i=0;i<frames;i++){
     if(!valid())return;if(!allowed()||!c.visible)return stop('fallback',true);
     const p=(1-Math.cos(2*Math.PI*i/(frames-1)))/2,patch=phaseImage(spec,base,p);
     memory+=patch.data.byteLength;if(memory>cap)throw Error('Motion budget');
     patches.push(patch);await new Promise(r=>setTimeout(r,0));
    }
    if(!valid())return;if(!allowed()||!c.visible)return stop('fallback',true);
    clearTimeout(limit);display(0);picture.classList.add('guide-motion-source-hidden');canvas.hidden=false;
    stage.removeAttribute('aria-busy');state('playing');
    clock=setInterval(()=>{
     if(!valid())return;if(!allowed()||!c.visible)return stop(pref.matches?'reduced':'fallback',true);
     try{
      display(++frame);
      if(frame===frames-1){
       // Exact source recovery at phase32. Next phase1 avoids a duplicate
       // neutral frame and changes neither the authored timing nor amplitude.
       frame=0;
       if(pending.size){stop('fallback',true);resume();}
      }
     }catch{stop('failed');}
    },interval);
   }catch{if(!valid())return;stop('failed');}
  }
  c.cleanup=()=>{original.removeEventListener('load',imageLoad);original.removeEventListener('error',imageError);};
  controllers.push(c);if(pref.matches)stop('reduced',true);else if(!motionEnabled)stop('paused',true);else if(!ctx||typeof IntersectionObserver!=='function')stop();
 }
 if(!controllers.length)return ()=>{};
 // Exactly one reachable display-options disclosure in the currently active guide/picker scope.
 const control=document.createElement('div');control.className='guide-motion-control';
 const options=document.createElement('details');options.dataset.guideMotionOptions='';
 const summary=document.createElement('summary');summary.textContent='⋯';summary.setAttribute('aria-label','顯示選項 / Display options');summary.title='顯示選項 / Display options';
 const button=document.createElement('button');button.type='button';button.dataset.guideMotionControl='';options.append(summary,button);control.append(options);
 options.addEventListener('keydown',event=>{if(event.key==='Escape'&&options.open){event.preventDefault();event.stopPropagation();options.open=false;summary.focus();}});
 if(root instanceof HTMLDialogElement)root.querySelector('.dialog-head')?.after(control);else root.prepend(control);
 function updateControl(){
  const reduced=pref.matches,on=motionEnabled&&!reduced;
  button.disabled=reduced;button.dataset.motionEnabled=String(on);
  const label=reduced?'依減少動態效果設定暫停 / Reduced motion preference':on?'暫停示範 / Pause demonstration':'繼續示範 / Resume demonstration';
  button.textContent=label;
  button.setAttribute('aria-label',reduced?`${label}（依減少動態效果設定 / Reduced motion preference）`:label);
 }
 function toggle(){if(!pref.matches){setMotionEnabled(!motionEnabled);options.open=false;summary.focus();}}
 function onToggle(){updateControl();if(!motionEnabled)for(const c of controllers){if(!c.finished||c.retry||c.held)c.stop(pref.matches?'reduced':'paused',true);}else for(const c of controllers)c.resume();}
 button.addEventListener('click',toggle);motionListeners.add(onToggle);updateControl();
 if(pref.matches&&motionEnabled)setMotionEnabled(false);
 function stopObserving(){observerEpoch++;observer?.takeRecords();observer?.disconnect();observer=null;}
 function observeEligible(){
  if(typeof IntersectionObserver!=='function'||!controllers.some(c=>!c.finished||c.retry))return;
  const epoch=++observerEpoch;
  observer=new IntersectionObserver(entries=>{
   if(disposed||halted||epoch!==observerEpoch)return;
   for(const entry of entries){
    const c=controllers.find(x=>x.stage===entry.target);if(!c)continue;
    c.visible=entry.intersectionRatio>=.25;
    if(!c.visible){pending.delete(c);if(active===c||c.held)c.stop('fallback',true);}
    else if(c.retry)c.resume();else if(!c.finished)pending.add(c);
   }
   drain();
  },{threshold:[0,.25]});
  for(const c of controllers)if(!c.finished||c.retry)observer.observe(c.stage);
 }
 observeEligible();
 function resumeVisible(){if(allowed()){for(const c of controllers)c.resume();drain();}}
 function pause(){if(document.hidden){for(const c of controllers)if(!c.finished||c.held)c.stop('fallback',true);}else resumeVisible();}
 function hide(event){
  halted=true;restoreFromCache=event.persisted===true;stopObserving();
  for(const c of controllers){
   c.visible=false;
   if(!c.finished||c.retry||c.held)c.stop(pref.matches?'reduced':!motionEnabled?'paused':'fallback',restoreFromCache);
  }
 }
 function show(event){
  // Only the matching BFCache restore may restart a halted mount. Re-observe
  // the current viewport instead of trusting visibility from the old epoch.
  if(disposed||!halted||!restoreFromCache||event.persisted!==true)return;
  restoreFromCache=false;halted=false;if(pref.matches)setMotionEnabled(false);else updateControl();observeEligible();
 }
 function preference(){if(pref.matches){setMotionEnabled(false);for(const c of controllers)if(c.retry)c.stop('reduced',true);}else updateControl();}
 document.addEventListener('close',resumeVisible,true);
 document.addEventListener('visibilitychange',pause);
 window.addEventListener('pagehide',hide);
 window.addEventListener('pageshow',show);
 if(pref.addEventListener)pref.addEventListener('change',preference);else pref.addListener?.(preference);
 return ()=>{disposed=true;restoreFromCache=false;stopObserving();for(const c of controllers){c.stop('disposed');c.cleanup();}pending.clear();document.removeEventListener('visibilitychange',pause);window.removeEventListener('pagehide',hide);window.removeEventListener('pageshow',show);document.removeEventListener('close',resumeVisible,true);motionListeners.delete(onToggle);button.removeEventListener('click',toggle);control.remove();if(pref.removeEventListener)pref.removeEventListener('change',preference);else pref.removeListener?.(preference);};
}
