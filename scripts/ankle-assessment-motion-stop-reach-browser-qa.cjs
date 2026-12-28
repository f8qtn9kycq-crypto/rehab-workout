// Verify the single page-level stop is actually reachable during slow playback. Synthetic localhost, no personal data.
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const {launchBrowser,enginesFor}=require('./motion-qa-autoplay-fixture.cjs');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(process.env.QA_DIST||'dist'),out=process.env.QA_RESULT;
const mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((q,r)=>{const p=new URL(q.url,'http://localhost').pathname,ext=path.extname(p);try{r.setHeader('Content-Type',mime[ext]||'text/html');r.end(fs.readFileSync(path.join(root,ext?p:'index.html')))}catch{r.writeHead(404);r.end()}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,rows=[];
try{for(const engine of enginesFor(chromium,webkit)){const b=await launchBrowser(engine);try{for(const [width,height] of [[320,568],[375,667],[390,844],[1024,768]])for(const locale of ['zh-TW','en']){
 const c=await b.newContext({viewport:{width,height},locale,serviceWorkers:'block'});try{
 await c.addInitScript(({origin,locale})=>{if(location.origin!==origin)return;localStorage.setItem('rehab.language.v1',locale);localStorage.setItem('rehab.onboardingSeen.v1','true');localStorage.setItem('rehab.trainingLogs.v2','[]');const q=window.__stopQA={draws:0};const i=window.setInterval.bind(window);window.setInterval=(cb,ms,...a)=>i(cb,ms===100?200:ms,...a);const put=CanvasRenderingContext2D.prototype.putImageData;CanvasRenderingContext2D.prototype.putImageData=function(...a){const res=put.apply(this,a);if(this.canvas.closest('#ankle-diagram [data-exercise-motion]'))q.draws++;return res};},{origin,locale});
 await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(origin+'/ankle-mobility#ankle-diagram',{waitUntil:'domcontentloaded'});
 const wrap=p.locator('#ankle-diagram [data-exercise-motion]'),control=p.locator('[data-motion-page-control]');await wrap.waitFor();await wrap.scrollIntoViewIfNeeded();await p.waitForFunction(()=>document.querySelector('#ankle-diagram [data-exercise-motion]')?.dataset.motionState==='playing',null,{timeout:15000});await p.waitForFunction(()=>window.__stopQA.draws>=2);
 const snap=()=>p.evaluate(()=>{const t=document.querySelector('[data-motion-page-control]'),r=t.getBoundingClientRect(),f=document.querySelector('#ankle-diagram [data-motion-figure]').getBoundingClientRect(),h=t.closest('header').getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return {control:[r.x,r.y,r.width,r.height],header:[h.x,h.y,h.width,h.height],figure:[f.x,f.y,f.width,f.height],viewport:[innerWidth,innerHeight],scrollY,hit:t.contains(document.elementFromPoint(x,y)),inViewport:r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth,checked:t.getAttribute('aria-checked'),draws:window.__stopQA.draws,overflow:document.documentElement.scrollWidth>innerWidth,storage:JSON.stringify(Object.entries(localStorage).sort())}});
 const pre=await snap();let post=null;
 if(!process.env.QA_BASELINE){
  assert(pre.inViewport&&pre.hit,'stop not visible and hit-testable');assert.equal(pre.checked,'true');assert(!pre.overflow);assert(pre.control[2]>=44&&pre.control[3]>=44);assert.equal(await control.count(),1);assert(pre.figure[1]>=pre.header[1]+pre.header[3]-1,'header overlays figure');
  await p.mouse.click(pre.control[0]+pre.control[2]/2,pre.control[1]+pre.control[3]/2);
  await p.waitForFunction(()=>document.querySelector('#ankle-diagram [data-exercise-motion]')?.dataset.motionState==='paused');const paused=await snap();await p.waitForTimeout(450);post=await snap();assert.equal(post.checked,'false');assert.equal(post.scrollY,pre.scrollY);assert.equal(post.draws,paused.draws);assert.equal(post.storage,pre.storage);assert.equal(await wrap.locator('canvas').evaluate(e=>e.width),1);assert.deepEqual(errors,[]);
 }
 rows.push({engine:engine.name(),width,height,locale,pre,post});console.log(JSON.stringify(rows.at(-1)));
 }finally{await c.close()}
 }}finally{await b.close()}}}finally{server.close();if(out)fs.writeFileSync(out,JSON.stringify(rows,null,2))}})().catch(e=>{console.error(e);process.exitCode=1});
