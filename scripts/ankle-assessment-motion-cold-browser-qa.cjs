// Synthetic localhost: simulate an uncached detached Image request independently
// of the already decoded endpoint DOM image. Cold delivery, not clinical QA.
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const {launchBrowser,enginesFor}=require('./motion-qa-autoplay-fixture.cjs');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(process.env.QA_DIST||'dist'),out=process.env.QA_RESULT;
const source='/assessment-visuals/ankle-mobility-standalone-stance.webp';
const mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((q,r)=>{const p=new URL(q.url,'http://localhost').pathname,ext=path.extname(p);try{r.setHeader('Cache-Control','no-store');r.setHeader('Content-Type',mime[ext]||'text/html');r.end(fs.readFileSync(path.join(root,ext?p:'index.html')));}catch{r.writeHead(404);r.end();}});
function init(origin){if(location.origin!==origin)return;localStorage.setItem('rehab.language.v1','en');localStorage.setItem('rehab.onboardingSeen.v1','true');
 const q=window.__cold={detached:0,workers:0,terminated:0,errors:[],draws:0};const NativeImage=Image;
 window.Image=function(...args){const el=new NativeImage(...args),desc=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');Object.defineProperty(el,'src',{configurable:true,get(){return desc.get.call(this)},set(v){if(String(v).endsWith('/assessment-visuals/ankle-mobility-standalone-stance.webp')){q.detached++;v+='?synthetic-detached='+q.detached;}desc.set.call(this,v);}});return el;};window.Image.prototype=NativeImage.prototype;
 const NativeWorker=Worker;window.Worker=function(...args){const w=new NativeWorker(...args);if(String(args[0]).includes('ankleAssessmentMotion.worker')){q.workers++;let ended=false;const term=w.terminate.bind(w);w.terminate=()=>{if(!ended){ended=true;q.terminated++;}return term();};}return w;};window.Worker.prototype=NativeWorker.prototype;
 const put=CanvasRenderingContext2D.prototype.putImageData;CanvasRenderingContext2D.prototype.putImageData=function(...args){const result=put.apply(this,args);if(this.canvas.closest('#ankle-diagram [data-exercise-motion]'))q.draws++;return result;};
 window.addEventListener('unhandledrejection',e=>q.errors.push(String(e.reason)));
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,rows=[];
 try{for(const engine of enginesFor(chromium,webkit)){const b=await launchBrowser(engine);try{for(const kind of (process.env.QA_CASE||'duplicate-source,dom-source-delayed,dom-source-toggle,worker-moderate,worker-stall').split(',')){
 const c=await b.newContext({viewport:{width:375,height:844},locale:'en',serviceWorkers:'block'});let releaseDom,domHitResolve,releaseWorker,workerHitResolve;
 const domGate=new Promise(r=>releaseDom=r),domHit=new Promise(r=>domHitResolve=r),workerGate=new Promise(r=>releaseWorker=r),workerHit=new Promise(r=>workerHitResolve=r);
 try{await c.addInitScript(init,origin);await c.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();
 if(u.pathname===source&&u.searchParams.has('synthetic-detached')&&kind==='duplicate-source'){await new Promise(r=>setTimeout(r,9000));}
 if(u.pathname===source&&!u.search&&['dom-source-toggle','dom-source-delayed'].includes(kind)){domHitResolve();await domGate;}
 if(u.pathname.includes('ankleAssessmentMotion.worker')&&['worker-stall','worker-moderate'].includes(kind)){workerHitResolve();await workerGate;}
 try{return await route.continue()}catch{return;}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));await p.goto(origin+'/ankle-mobility',{waitUntil:'domcontentloaded'});
 const wrap=p.locator('#ankle-diagram [data-exercise-motion]'),canvas=wrap.locator('canvas'),toggle=p.locator('[data-motion-page-control]'),original=wrap.locator('figure').first(),composite=wrap.locator('[data-ankle-motion-composite]');
 const state=s=>p.waitForFunction(s=>document.querySelector('#ankle-diagram [data-exercise-motion]')?.dataset.motionState===s,s,{timeout:18000});
 await wrap.scrollIntoViewIfNeeded();const start=Date.now();
 if(kind==='duplicate-source'){
  await p.waitForFunction(()=>['failed','held'].includes(document.querySelector('#ankle-diagram [data-exercise-motion]')?.dataset.motionState),null,{timeout:18000});
  const mode=await wrap.getAttribute('data-motion-state'),q=await p.evaluate(()=>window.__cold);
  const images=await wrap.locator('img').evaluateAll(a=>a.map(i=>[i.complete,i.naturalWidth,i.naturalHeight]));
  assert(images.every(i=>i[0]&&i[1]===1774&&i[2]===887));
  if(process.env.QA_BASELINE==='1'){assert.equal(mode,'failed');assert.equal(q.detached,1);assert.equal(q.workers,0);assert(await original.isVisible());assert.equal(await canvas.evaluate(c=>c.width),1);}else{assert.equal(mode,'held');assert.equal(q.detached,0);assert.equal(q.draws,32);assert.equal(q.workers,1);assert.equal(q.terminated,1);assert(await composite.isVisible());}
  rows.push({engine:engine.name(),kind,mode,elapsed:Date.now()-start,images,...q});
 }else if(kind==='dom-source-delayed'){
  await domHit;await p.waitForTimeout(8500);await state('idle');assert.equal((await p.evaluate(()=>window.__cold)).workers,0);releaseDom();await state('held');const q=await p.evaluate(()=>window.__cold);assert.equal(q.detached,0);assert.equal(q.workers,1);assert.equal(q.draws,32);assert(await composite.isVisible());rows.push({engine:engine.name(),kind,elapsed:Date.now()-start,...q});
 }else if(kind==='dom-source-toggle'){
  await domHit;await toggle.click();assert.equal(await toggle.getAttribute('aria-checked'),'false');await wrap.scrollIntoViewIfNeeded();await p.waitForTimeout(8500);assert.equal((await p.evaluate(()=>window.__cold)).workers,0);releaseDom();await original.locator('img').evaluate(i=>i.decode());await state('paused');assert(await original.isVisible());assert.equal((await p.evaluate(()=>window.__cold)).workers,0);
  await toggle.click();await wrap.scrollIntoViewIfNeeded();await state('held');const q=await p.evaluate(()=>window.__cold);assert.equal(q.detached,0);assert.equal(q.workers,1);assert.equal(q.draws,32);rows.push({engine:engine.name(),kind,elapsed:Date.now()-start,...q});
 }else if(kind==='worker-moderate'){
  await workerHit;await p.waitForTimeout(2500);releaseWorker();await state('held');const q=await p.evaluate(()=>window.__cold);assert.equal(q.detached,0);assert.equal(q.workers,1);assert.equal(q.terminated,1);assert.equal(q.draws,32);rows.push({engine:engine.name(),kind,elapsed:Date.now()-start,...q});
 }else if(kind==='worker-stall'){
  await workerHit;await state('failed');releaseWorker();await p.waitForTimeout(300);assert(await original.isVisible());assert(!(await composite.isVisible()));const q=await p.evaluate(()=>window.__cold);assert.equal(q.draws,0);assert.equal(q.workers,q.terminated);rows.push({engine:engine.name(),kind,elapsed:Date.now()-start,...q});
 }
 assert.deepEqual(errors,[]);assert.deepEqual((await p.evaluate(()=>window.__cold)).errors,[]);console.log('PASS',JSON.stringify(rows.at(-1)));
 }finally{releaseDom();releaseWorker();await c.close();}
 }}finally{await b.close();}}if(out)fs.writeFileSync(out,JSON.stringify(rows,null,2));console.log('ALL PASS',rows.length);
 }finally{server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
