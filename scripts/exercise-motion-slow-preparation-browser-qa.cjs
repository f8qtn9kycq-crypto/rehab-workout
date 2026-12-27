// Actual browser timing, synthetic localhost and delayed frame requests only.
// Slow serialized preparation must not evict an already-playing cache while
// unused capacity remains. No real-device performance claim.
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const {launchBrowser,enginesFor}=require('./motion-qa-autoplay-fixture.cjs');
const assert=require('node:assert/strict'), http=require('node:http'), fs=require('node:fs'), path=require('node:path');
const dist=process.env.QA_DIST||path.join(__dirname,'../dist');
const types={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((q,r)=>{const p=new URL(q.url,'http://localhost').pathname;try{r.setHeader('Content-Type',types[path.extname(p)]||'text/html');r.end(fs.readFileSync(path.join(dist,path.extname(p)?p:'index.html')))}catch{r.writeHead(404);r.end()}});
const delay=230;
function fixture({origin,delay}){
  if(location.origin!==origin)return;
  localStorage.setItem('rehab.language.v1','en');localStorage.setItem('rehab.onboardingSeen.v1','true');localStorage.setItem('rehab.trainingLogs.v2','[]');
  const q=window.__slowMotionQA={workers:0,active:0,peak:0,stopped:0,delayed:0};const Native=window.Worker;
  window.Worker=class extends Native{
    constructor(...args){super(...args);this._timers=new Set();this._terminated=false;q.workers++;q.active++;q.peak=Math.max(q.peak,q.active);}
    postMessage(...args){if(args[0]?.type!=='frame')return super.postMessage(...args);q.delayed++;const id=setTimeout(()=>{this._timers.delete(id);if(!this._terminated)super.postMessage(...args)},delay);this._timers.add(id);}
    terminate(){if(!this._terminated){this._terminated=true;for(const id of this._timers)clearTimeout(id);this._timers.clear();q.active--;q.stopped++;}return super.terminate();}
  };
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let failed=0;try{
 for(const engine of enginesFor(chromium,webkit)){
  const b=await launchBrowser(engine);const c=await b.newContext({viewport:{width:1440,height:1300},serviceWorkers:'block',reducedMotion:'no-preference'});const samples=[];
  try{
   await c.addInitScript(fixture,{origin,delay});await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(String(e.message)));
   await p.goto(origin+'/exercises?mode=all&bodyArea=all&view=search&q=calf%20raise');const cards=p.locator('[data-motion-surface=catalog]');await cards.first().waitFor();assert.equal(await cards.count(),3);await cards.first().scrollIntoViewIfNeeded();
   const snapshot=()=>p.evaluate(()=>({...window.__slowMotionQA,modes:[...document.querySelectorAll('[data-motion-surface=catalog]')].map(e=>e.dataset.motionState)}));
   // Await convergence, or detect the exact defect early: >3 workers means
   // a completed cycle destroyed and re-created a cache despite 3 visible cards.
   const start=Date.now();let converged=false;
   while(Date.now()-start<45000){const s=await snapshot();samples.push({elapsed:Date.now()-start,...s});if(s.workers>3)break;if(s.modes.every(m=>m==='playing')){converged=true;break;}await p.waitForTimeout(500);}
   const reached=await snapshot();assert(converged,'three visible cards did not converge without recreating workers: '+JSON.stringify(reached));assert.equal(reached.workers,3);assert.equal(reached.stopped,3);assert.equal(reached.peak,1);assert(reached.delayed>0);
   // Eight real seconds exceed two full 3.4s cycles and two 4s cycles with
   // tolerance; stability is checked repeatedly, not only at convergence.
   for(let i=0;i<18;i++){await p.waitForTimeout(500);const s=await snapshot();samples.push({elapsed:Date.now()-start,...s});assert.equal(s.workers,3);assert(s.modes.every(m=>m==='playing'),'playing cache unexpectedly yielded');}
   await p.locator('[data-motion-page-control]').click();await p.waitForFunction(()=>document.querySelectorAll('[data-motion-state=paused]').length===3);assert.equal(await p.evaluate(()=>localStorage.getItem('rehab.trainingLogs.v2')),'[]');assert.deepEqual(errors,[]);
   console.log('PASS',JSON.stringify({engine:engine.name(),delay,convergedMs:samples.find(s=>s.modes.every(m=>m==='playing')).elapsed,stableMs:9000,...await snapshot(),samples}));
  }catch(e){failed++;console.log('FAIL',JSON.stringify({engine:engine.name(),delay,error:String(e),samples}));}finally{await c.close();await b.close();}
 }
}finally{server.close();}if(failed)process.exitCode=1;})().catch(e=>{console.error(e);process.exitCode=1});
