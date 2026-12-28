// Controlled synthetic localhost interval delivery; not device performance or clinical QA.
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const {launchBrowser,enginesFor}=require('./motion-qa-autoplay-fixture.cjs');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(process.env.QA_DIST||'dist'),out=process.env.QA_RESULT;
const mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((q,r)=>{const p=new URL(q.url,'http://localhost').pathname,ext=path.extname(p);try{r.setHeader('Content-Type',mime[ext]||'text/html');r.end(fs.readFileSync(path.join(root,ext?p:'index.html')));}catch{r.writeHead(404);r.end();}});
function init({origin,kind}){if(location.origin!==origin)return;localStorage.setItem('rehab.language.v1','en');localStorage.setItem('rehab.onboardingSeen.v1','true');
 const q=window.__timing={draws:0,ticks:0,started:0,drawTimes:[],tickTimes:[],attempted:0,errors:[],workers:0,terminated:0};
 const interval=window.setInterval.bind(window);window.setInterval=(cb,ms,...args)=>{if(ms!==100)return interval(cb,ms,...args);q.started=performance.now();const delivery=kind==='slow'?200:kind==='severe'?400:kind==='real-stall'?12000:100;if(kind==='long-task')window.setTimeout(()=>{const until=performance.now()+2300;while(performance.now()<until){/* controlled synthetic CPU stall */}},700);return interval((...a)=>{q.ticks++;q.tickTimes.push(performance.now()-q.started);cb(...a)},delivery,...args);};
 const put=CanvasRenderingContext2D.prototype.putImageData;CanvasRenderingContext2D.prototype.putImageData=function(...args){if(this.canvas.closest('#ankle-diagram [data-exercise-motion]')){q.attempted++;if(kind==='draw-error'&&q.attempted===8)throw new Error('Synthetic draw error');const ret=put.apply(this,args);q.draws++;q.drawTimes.push(performance.now()-q.started);return ret;}return put.apply(this,args);};
 const NativeWorker=Worker;window.Worker=function(...args){const w=new NativeWorker(...args);if(String(args[0]).includes('ankleAssessmentMotion.worker')){q.workers++;let ended=false;const term=w.terminate.bind(w);w.terminate=()=>{if(!ended){ended=true;q.terminated++;}return term();};}return w;};window.Worker.prototype=NativeWorker.prototype;
 window.addEventListener('unhandledrejection',e=>q.errors.push(String(e.reason)));
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,rows=[];
 try{for(const engine of enginesFor(chromium,webkit)){const b=await launchBrowser(engine);try{for(const kind of (process.env.QA_CASE||'slow,long-task,severe,real-stall,draw-error,hidden,stop').split(',')){
 const c=await b.newContext({viewport:{width:375,height:844},locale:'en',serviceWorkers:'block'});try{await c.addInitScript(init,{origin,kind});await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));await p.goto(origin+'/ankle-mobility',{waitUntil:'domcontentloaded'});
 const wrap=p.locator('#ankle-diagram [data-exercise-motion]'),canvas=wrap.locator('canvas'),toggle=p.locator('[data-motion-page-control]'),original=wrap.locator('figure').first(),composite=wrap.locator('[data-ankle-motion-composite]');
 await wrap.scrollIntoViewIfNeeded();await p.waitForFunction(()=>document.querySelector('#ankle-diagram [data-exercise-motion]')?.dataset.motionState==='playing',null,{timeout:15000});
 const start=await p.evaluate(()=>performance.now());
 if(kind==='hidden'){await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});}
 if(kind==='stop'){await toggle.click();}
 await p.waitForFunction(()=>['failed','held','fallback','paused'].includes(document.querySelector('#ankle-diagram [data-exercise-motion]')?.dataset.motionState),null,{timeout:18000});
 const mode=await wrap.getAttribute('data-motion-state'),stats=await p.evaluate(()=>({...window.__timing,elapsed:performance.now()-window.__timing.started,hidden:document.hidden}));
 const images=await wrap.locator('img').evaluateAll(a=>a.map(i=>[i.complete,i.naturalWidth,i.naturalHeight])),width=await canvas.evaluate(e=>e.width);
 assert(images.every(i=>i[0]&&i[1]===1774&&i[2]===887));assert.equal(stats.workers,1);assert.equal(stats.terminated,1);
 const expected=['slow','long-task'].includes(kind)&&process.env.QA_BASELINE!=='1'?'held':kind==='hidden'?'fallback':kind==='stop'?'paused':'failed';assert.equal(mode,expected);
 if(mode==='held'){assert.equal(stats.draws,32);assert(stats.elapsed<8000);assert(stats.elapsed>5000);assert(stats.drawTimes.every((v,i)=>!i||v>stats.drawTimes[i-1]));assert.equal(width,510);assert(await composite.isVisible());}else{assert.equal(width,1);assert(await original.isVisible());assert(!(await composite.isVisible()));}
 if(kind==='slow'&&process.env.QA_BASELINE==='1'){assert(stats.draws>=20&&stats.draws<32);assert(stats.elapsed>=4800&&stats.elapsed<5800);}
 if(kind==='draw-error'){assert.equal(stats.attempted,8);assert.equal(stats.draws,7);assert(stats.elapsed<3000);}
 if(kind==='severe'||kind==='real-stall'){assert(stats.draws<32);assert(stats.elapsed>=7900&&stats.elapsed<9000);}
 if(kind==='real-stall')assert.equal(stats.draws,0);
 assert.deepEqual(errors,[]);assert.deepEqual(stats.errors,[]);const row={engine:engine.name(),kind,mode,width,images,globalOn:await toggle.getAttribute('aria-checked'),...stats};rows.push(row);console.log('PASS',JSON.stringify(row));
 }finally{await c.close();}}}finally{await b.close();}}if(out)fs.writeFileSync(out,JSON.stringify(rows,null,2));console.log('ALL PASS',rows.length);}finally{server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
