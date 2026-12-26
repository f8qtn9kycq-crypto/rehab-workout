// Optional guide-only demonstration. Exact approved transparent WebP:
// 123dee9f63e5e2a322687ddf8fa7a7258f06760da6f0aad3821463b180db1ba2.
// The final phase is the original image. Timing is visual only, not breathing cadence.
export const HIP_LIFT_SOURCE = 'assets/exercises/supine-9090-hip-lift-pose.webp';
export const HIP_LIFT_SOURCE_SHA256 = '123dee9f63e5e2a322687ddf8fa7a7258f06760da6f0aad3821463b180db1ba2';
const W=1584,H=993,S=.48,frameCount=28,frameInterval=100;
const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t)};
// The near forearm and wrist lie entirely left of x=810 in this approved
// source region (y>=730). Keep their pixels, waistband seam, and ground line
// fixed. Only the visible lower pelvic contour has a small vertical transition.
const left=Math.floor(810*S),right=Math.ceil(1000*S),top=Math.floor(730*S),bottom=Math.ceil(884*S),w=right-left,h=bottom-top;
const pelvisWeight=(x,y)=>smooth(812,863,x)*(1-smooth(927,995,x))*smooth(730,820,y)*(1-smooth(858,884,y));
export function createHipLiftRenderer(canvas,image){
  if(image.naturalWidth!==W||image.naturalHeight!==H)throw new Error('Unexpected hip-lift art dimensions');
  const ctx=canvas.getContext('2d');
  if(!ctx)throw new Error('Canvas unavailable');
  ctx.setTransform(S,0,0,S,0,0);ctx.drawImage(image,0,0);ctx.setTransform(1,0,0,1,0,0);
  // Sample the exact display-resolution baseline, not an independently
  // resampled full-resolution image. An unchanged sample is byte-identical.
  const baseline=ctx.getImageData(left,top-1,w,h+2);
  const source=baseline.data,patches=new Map();
  function sample(x,y,out,o){
    const sy=Math.max(0,Math.min(h,y-top)),yi=Math.floor(sy),f=sy-yi,
      k=(yi*w+x)*4,j=k+w*4;
    const a=source[k+3]*(1-f),b=source[j+3]*f,sum=a+b;
    out[o+3]=sum;
    for(let z=0;z<3;z++)out[o+z]=sum>0?(source[k+z]*a+source[j+z]*b)/sum:0;
  }
  return frame=>{
    if(!Number.isInteger(frame)||frame<0||frame>=frameCount)throw new Error('Invalid hip-lift frame');
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.setTransform(S,0,0,S,0,0);ctx.drawImage(image,0,0);ctx.setTransform(1,0,0,1,0,0);
    if(frame===frameCount-1)return;
    let patch=patches.get(frame);
    if(!patch){
      const amplitude=14*(1+Math.cos(Math.PI*frame/(frameCount-1)))/2;
      patch=ctx.createImageData(w,h);const out=patch.data;
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        const X=(left+i+.5)/S,Y=(top+j+.5)/S,o=(j*w+i)*4;
        if(pelvisWeight(X,Y)===0){
          const k=((j+1)*w+i)*4;
          out.set(source.subarray(k,k+4),o);continue;
        }
        // y -> y+amplitude*weight is monotone (worst slope >0.19).
        // Bisection therefore cannot fold or duplicate the pelvic hem.
        let lo=Y-amplitude,hi=Y;
        for(let k=0;k<14;k++){const mid=(lo+hi)/2;if(mid+amplitude*pelvisWeight(X,mid)<Y)lo=mid;else hi=mid;}
        const y=(lo+hi)/2;
        const sampleY=y*S+.5;
        if(Math.abs(sampleY-(top+j+1))<.0001){
          const k=((j+1)*w+i)*4;out.set(source.subarray(k,k+4),o);
        }else sample(i,sampleY,out,o);
      }
      patches.set(frame,patch);
    }
    ctx.putImageData(patch,left,top);
  };
}
export function createHipLiftPreview(button,{initialReduced=false}={}){
  const host=button.closest('figure'),visual=host.querySelector('.figure-visual'),picture=visual.querySelector('picture');
  const restore=host.querySelector('[data-hip-lift-restore]'),status=host.querySelector('[data-hip-lift-status]');
  let mode='idle',timer=null,frame=0,draw=null,canvas=null,image=null,disposed=false,firstRequestReduced=initialReduced;
  const labels={idle:'播放姿勢示意',loading:'取消載入',playing:'暫停動畫',paused:'繼續播放',held:'重播姿勢示意'};
  function refresh(){button.textContent=labels[mode];restore.hidden=mode==='idle';}
  function stop(){
    clearInterval(timer);timer=null;
    if(image){image.onload=null;image.onerror=null;image=null;}
    canvas?.remove();canvas=null;draw=null;frame=0;mode='idle';
    picture.removeAttribute('aria-hidden');visual.classList.remove('is-hip-lift-preview');
    status.textContent='';refresh();
  }
  function fail(){
    stop();
    const original=picture.querySelector('img');
    if(original?.complete&&!original.naturalWidth)picture.querySelector('source')?.removeAttribute('srcset');
    status.textContent='動畫無法載入，請參考原圖或文字步驟。';
  }
  function pause(){
    if(mode==='loading'){stop();return;}
    if(mode!=='playing')return;
    clearInterval(timer);timer=null;mode='paused';refresh();
  }
  function play(){
    mode='playing';status.textContent='';refresh();
    timer=setInterval(()=>{
      if(!host.isConnected||!host.classList.contains('is-selected')&&getComputedStyle(host).display==='none'){stop();return;}
      if(document.hidden){pause();return;}
      try{
        frame=Math.min(frame+1,frameCount-1);draw(frame);
        if(frame===frameCount-1){clearInterval(timer);timer=null;mode='held';refresh();}
      }catch{fail();}
    },frameInterval);
  }
  function load(){
    const mustPause=firstRequestReduced||motionPreference.matches;firstRequestReduced=false;
    mode='loading';refresh();status.textContent='';
    const requested=new Image();image=requested;
    requested.onerror=()=>{if(image===requested&&!disposed)fail();};
    requested.onload=()=>{
      if(image!==requested||disposed||!host.isConnected)return;
      try{
        canvas=document.createElement('canvas');canvas.width=760;canvas.height=480;
        canvas.setAttribute('role','img');canvas.setAttribute('aria-label','尾骨輕微抬升後停留的姿勢示意');
        canvas.className='hip-lift-preview-canvas';draw=createHipLiftRenderer(canvas,requested);draw(0);
        visual.append(canvas);picture.setAttribute('aria-hidden','true');visual.classList.add('is-hip-lift-preview');
        if(mustPause||motionPreference.matches){
          mode='paused';refresh();
          status.textContent='已依減少動態效果設定暫停。可按繼續播放，或查看原圖。';
        }else if(document.hidden){mode='paused';refresh();}else play();
      }catch{fail();}
    };
    requested.src=HIP_LIFT_SOURCE;
  }
  function toggle(){
    if(disposed)return;
    if(mode==='idle')load();
    else if(mode==='loading')stop();
    else if(mode==='playing')pause();
    else if(mode==='paused')play();
    else if(mode==='held'){try{frame=0;draw(0);play();}catch{fail();}}
  }
  const visibility=()=>{if(document.hidden)pause();};
  const motionPreference=window.matchMedia('(prefers-reduced-motion: reduce)');
  const preferenceChange=event=>{
    if(event.matches&&(mode==='playing'||mode==='loading')){
      pause();
      status.textContent=mode==='paused'?'已依減少動態效果設定暫停。可按繼續播放，或查看原圖。':'已依減少動態效果設定取消載入。可查看原圖。';
    }
  };
  window.addEventListener('pagehide',pause);document.addEventListener('visibilitychange',visibility);
  if(motionPreference.addEventListener)motionPreference.addEventListener('change',preferenceChange);
  else motionPreference.addListener?.(preferenceChange);
  return {toggle,stop,dispose(){disposed=true;stop();window.removeEventListener('pagehide',pause);document.removeEventListener('visibilitychange',visibility);
    if(motionPreference.removeEventListener)motionPreference.removeEventListener('change',preferenceChange);
    else motionPreference.removeListener?.(preferenceChange);
  }};
}
