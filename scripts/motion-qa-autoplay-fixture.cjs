// Deterministic browser-only fixture for inspecting *every* drawn phase.
// The actual timed autoplay regression never uses this fixture. Holding the
// observation permits the original picture/arrow to decode before automatic
// entry. Geometry inspection ticks are explicitly synthetic, not cadence QA.
function holdMotionObservation({origin, syntheticTicks=false}) {
  if(location.origin!==origin)return;
  let released=false;const queued=[];
  const Native=window.IntersectionObserver;
  window.IntersectionObserver=class extends Native{
    constructor(callback,options){super((entries,observer)=>{
      if(!released&&entries.some(entry=>entry.target.closest('[data-exercise-motion]')))queued.push(()=>callback(entries,observer));
      else callback(entries,observer);
    },options)}
  };
  window.__releaseMotionObserver=()=>{released=true;queued.splice(0).forEach(f=>f())};
  if(!syntheticTicks)return;
  const si=window.setInterval.bind(window),ci=window.clearInterval.bind(window),st=window.setTimeout.bind(window),ct=window.clearTimeout.bind(window);
  // Preserve the old exact one-tick-per-frame test, even if screenshot
  // readback takes longer than the independently-tested five-second deadline.
  const heldTime=performance.now();
  Object.defineProperty(performance,'now',{configurable:true,value:()=>heldTime});
  window.__motionDraws=window.__draws=0;window.__motionTick=window.__tick=null;
  window.setInterval=(cb,ms,...args)=>{if(ms===100){window.__motionTick=window.__tick=()=>cb(...args);return 900001;}return si(cb,ms,...args)};
  window.clearInterval=id=>{if(id===900001){window.__motionTick=window.__tick=null;return;}return ci(id)};
  window.setTimeout=(cb,ms,...args)=>ms===5000?900002:st(cb,ms,...args);
  window.clearTimeout=id=>{if(id!==900002)return ct(id)};
  const draw=CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage=function(...args){const value=draw.apply(this,args);if(this.canvas.matches('[data-exercise-motion] canvas')){window.__motionDraws++;window.__draws++}return value};
}
async function launchBrowser(engine){
  if(engine.name()==='chromium'&&process.env.PW_CHROMIUM_PACKAGE){const spec=(await import(process.env.PW_CHROMIUM_PACKAGE)).default;return engine.launch({executablePath:await spec.executablePath(),args:spec.args})}
  return engine.launch(engine.name()==='chromium'&&process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM,args:['--no-sandbox']}:undefined);
}
function enginesFor(chromium,webkit){return process.env.PW_ENGINE==='chromium'?[chromium]:process.env.PW_ENGINE==='webkit'?[webkit]:[chromium,webkit]}
module.exports={holdMotionObservation,launchBrowser,enginesFor};
