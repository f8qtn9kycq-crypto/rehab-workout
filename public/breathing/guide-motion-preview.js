// Guide-only optional preview lifecycle; independent of the movement renderer.
export function createGuideMotionPreview(button,{initialReduced=false,preview}){
  const host=button.closest('figure'),visual=host.querySelector('.figure-visual'),picture=visual.querySelector('picture');
  const restore=host.querySelector(preview.restoreSelector),status=host.querySelector(preview.statusSelector);
  const playbackFrames=preview.frames, playbackInterval=preview.interval;
  let mode='idle',timer=null,frame=0,draw=null,canvas=null,image=null,disposed=false,firstRequestReduced=initialReduced;
  const labels={idle:'播放姿勢示意',loading:'取消載入',playing:'暫停動畫',paused:'繼續播放',held:'重播姿勢示意'};
  function refresh(){button.textContent=labels[mode];restore.hidden=mode==='idle'||mode==='loading';}
  function stop(){
    clearInterval(timer);timer=null;
    if(image){image.onload=null;image.onerror=null;image=null;}
    canvas?.remove();canvas=null;draw=null;frame=0;mode='idle';
    picture.removeAttribute('aria-hidden');visual.classList.remove('is-guide-motion-preview');
    status.textContent='';refresh();
  }
  function fail(){
    const returnFocus=document.activeElement===restore;
    stop();
    if(returnFocus)button.focus({preventScroll:true});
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
        frame=Math.min(frame+1,playbackFrames-1);draw(frame);
        if(frame===playbackFrames-1){clearInterval(timer);timer=null;mode='held';refresh();}
      }catch{fail();}
    },playbackInterval);
  }
  function load(){
    const mustPause=firstRequestReduced||motionPreference.matches;firstRequestReduced=false;
    mode='loading';refresh();status.textContent='';
    const requested=new Image();image=requested;
    requested.onerror=()=>{if(image===requested&&!disposed)fail();};
    requested.onload=()=>{
      if(image!==requested||disposed||!host.isConnected)return;
      try{
        canvas=document.createElement('canvas');canvas.width=preview.width;canvas.height=preview.height;
        canvas.setAttribute('role','img');canvas.setAttribute('aria-label',preview.label);
        canvas.className='guide-motion-preview-canvas';draw=preview.createRenderer(canvas,requested);draw(0);
        visual.append(canvas);picture.setAttribute('aria-hidden','true');visual.classList.add('is-guide-motion-preview');
        if(mustPause||motionPreference.matches){
          mode='paused';refresh();
          status.textContent='已依減少動態效果設定暫停。可按繼續播放，或查看原圖。';
        }else if(document.hidden){mode='paused';refresh();}else play();
      }catch{fail();}
    };
    requested.src=preview.source;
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
