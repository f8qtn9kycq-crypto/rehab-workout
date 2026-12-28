// Real built /exercises entry, original card/static fallbacks, bounded automatic
// motion; no personal data. QA only, no runtime fixture in application bundles.
const {chromium,webkit}=require('playwright');
const {launchBrowser,enginesFor}=require('./motion-qa-autoplay-fixture.cjs');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.QA_DIST||path.join(__dirname,'../dist'),out=process.env.QA_OUTPUT;
const mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((q,r)=>{const p=new URL(q.url,'http://localhost').pathname;try{r.setHeader('Content-Type',mime[path.extname(p)]||'text/html');r.end(fs.readFileSync(path.join(root,path.extname(p)?p:'index.html')))}catch{r.writeHead(404);r.end()}});
const ids=['knee-calf-raise','ankle-calf-raise','ankle-seated-soleus-raise'];
const terms=['Knee-friendly calf raise','Standing calf raise','Seated bent-knee calf raise'];
const base='/exercises?mode=all&bodyArea=all&q=';
const route=q=>base+encodeURIComponent(q);
function fixture({origin,locale,disableWorker,splitSource,holdInit}){
 if(location.origin!==origin)return;
 localStorage.setItem('rehab.language.v1',locale);localStorage.setItem('rehab.onboardingSeen.v1','true');localStorage.setItem('rehab.trainingLogs.v2','[]');
 const qa=window.__catalogQA={writes:[],started:0,terminated:0,active:0,peak:0,inits:[],violations:[],events:[],maxModes:0,sourceLoads:0};
 const set=Storage.prototype.setItem,remove=Storage.prototype.removeItem;Storage.prototype.setItem=function(k,v){qa.writes.push(k);return set.call(this,k,v)};Storage.prototype.removeItem=function(k){qa.writes.push(k);return remove.call(this,k)};
 window.addEventListener('unhandledrejection',e=>qa.violations.push(String(e.reason)));
 const nativeImage=window.Image,src=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
 window.Image=function(...args){const i=new nativeImage(...args);Object.defineProperty(i,'src',{get:()=>src.get.call(i),set:v=>{if(/(?:ankle-(?:calf|seated-soleus)-raise|knee-calf-raise)\/breathing-style-v2\.webp$/.test(v)){qa.sourceLoads++;if(splitSource)v+='?qa-detached-source=1'}src.set.call(i,v)}});return i};
 const Native=window.Worker;
 class W extends Native{
   constructor(...args){super(...args);qa.started++;qa.active++;qa.peak=Math.max(qa.peak,qa.active);this.closed=false}
   terminate(){if(!this.closed){this.closed=true;qa.terminated++;qa.active--}super.terminate()}
   postMessage(data,transfer){if(holdInit&&data.type==='init'){qa.inits.push(()=>super.postMessage(data,transfer??[]));return}return super.postMessage(data,transfer??[])}
 }
 window.Worker=disableWorker?undefined:W;
 new MutationObserver(records=>{for(const m of records){const e=m.target;if(e.dataset.motionSurface==='catalog')qa.events.push({kind:e.dataset.motionState,id:e.closest('article')?.querySelector('a[href^=\"/exercise/\"]')?.getAttribute('href')?.split('?')[0],ts:performance.now()})}qa.maxModes=Math.max(qa.maxModes,document.querySelectorAll('[data-motion-surface=catalog][data-motion-state=loading], [data-motion-surface=catalog][data-motion-state=playing]').length)}).observe(document,{subtree:true,attributes:true,attributeFilter:['data-motion-state']});
}
const state=w=>w.getAttribute('data-motion-state');
const wrap=(p,id)=>p.locator('article').filter({has:p.locator('a[href^="/exercise/'+id+'?"]')}).locator('[data-motion-surface=catalog]');
const hash=c=>c.evaluate(e=>{const d=e.getContext('2d').getImageData(0,0,e.width,e.height).data;let h=2166136261;for(const x of d)h=Math.imul(h^x,16777619)>>>0;return h});
const snapshot=p=>p.evaluate(()=>{const {writes,started,terminated,active,peak,violations,events,maxModes,sourceLoads}=window.__catalogQA;return {writes,started,terminated,active,peak,violations,events,maxModes,sourceLoads}});
const waitState=async(p,w,s)=>{await w.locator('xpath=self::*[@data-motion-state="'+s+'"]').waitFor({state:'attached',timeout:20000})};
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,rows=[];if(out)fs.mkdirSync(out,{recursive:true});
 let browser;
 const record=r=>{rows.push(r);console.log('PASS',JSON.stringify(r));if(out)fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(rows,null,2))};
 try{
  for(const engine of enginesFor(chromium,webkit)){
   browser=await launchBrowser(engine);console.log('Browser',engine.name(),browser.version());
   async function run({width=390,height=844,locale='en',reduced=false,disableWorker=false,splitSource=false,holdInit=false,failWebp=false,failPng=false}={},task){
    const c=await browser.newContext({viewport:{width,height},locale,reducedMotion:reduced?'reduce':'no-preference',serviceWorkers:'block'});try{
     await c.addInitScript(fixture,{origin,locale,disableWorker,splitSource,holdInit});const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
     await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();if(u.searchParams.has('qa-detached-source'))return r.fulfill({status:404,body:'motion missing'});if(failWebp&&u.pathname.endsWith('/breathing-style-v2.webp'))return r.fulfill({status:404,body:'missing'});if(failPng&&/\/exercise-visuals\/movements\/.+\.png$/.test(u.pathname))return r.fulfill({status:404,body:'missing'});return r.continue()});
     await task(p);assert.deepEqual(errors,[]);assert.deepEqual((await snapshot(p)).violations,[]);assert(!(await snapshot(p)).writes.some(k=>/log|record|session|safety|assessment/i.test(k)));
    }finally{await c.close()}
   }
   for(const width of [320,375,390])for(const locale of ['zh-TW','en'])for(const id of ids){
    if(process.env.QA_LIFECYCLE_ONLY)continue;
    if(process.env.QA_SHORT&&id!==ids[(width===320?0:width===375?1:2)])continue;
    const q=terms[ids.indexOf(id)];
    await run({width,locale},async p=>{
     await p.goto(origin+route(q));const w=wrap(p,id),pic=w.locator('picture img'),canvas=w.locator('canvas');await w.waitFor();await w.scrollIntoViewIfNeeded();await waitState(p,w,'playing');
     assert(!(await pic.isVisible()));assert(await canvas.isVisible());assert.equal(await w.getByRole('button').count(),0);assert(await canvas.getAttribute('aria-describedby'));
     const a=await hash(canvas),box=await w.boundingBox(),canvasBox=await canvas.boundingBox();
     assert(Math.abs(canvasBox.width/canvasBox.height-40/23)<0.04);assert.equal(await canvas.evaluate(x=>getComputedStyle(x).objectFit),'contain');
     assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.waitForTimeout(750);assert.notEqual(a,await hash(canvas));
     if(out&&width===320&&locale==='zh-TW')await w.screenshot({path:path.join(out,id+'-active.png')});
     await p.waitForTimeout(5200);await waitState(p,w,'playing');const qa=await snapshot(p);assert.equal(qa.started,1);assert.equal(qa.terminated,1);assert.equal(qa.peak,1);assert.equal(qa.active,0);assert.equal(qa.sourceLoads,1);const control=p.locator('[data-motion-page-control]');assert(await control.isVisible());assert.equal(await control.getAttribute('aria-checked'),'true');assert.deepEqual(await w.boundingBox(),box);
     await p.emulateMedia({reducedMotion:'reduce'});await waitState(p,w,'reduced');await pic.evaluate(i=>i.decode()); await pic.waitFor({state:'visible',timeout:2000});assert(!(await canvas.isVisible()));assert.equal(await canvas.evaluate(x=>x.width*x.height),1);assert.deepEqual(await w.boundingBox(),box);
     assert((await pic.evaluate(i=>new URL(i.currentSrc).pathname)).includes('/'+id+'/breathing-style-v2.webp'));
     await p.emulateMedia({reducedMotion:'no-preference'});await p.waitForTimeout(300);assert.equal((await snapshot(p)).started,1);
     const link=w.locator('xpath=ancestor::article').locator('a[href^="/exercise/'+id+'?"]').filter({hasNot:p.locator('svg')}).first();const href=await link.getAttribute('href');assert(href.includes('mode=all')&&href.includes('bodyArea=all')&&href.includes('q='));
     assert.equal(await p.evaluate(()=>localStorage.getItem('rehab.trainingLogs.v2')),'[]');
     record({engine:engine.name(),case:'mobile',id,width,locale,box,canvasBox,qa});
    });
   }
   // Three genuine visible cards repeat concurrently after serialized preparation;
   // at most three bounded cache slots, one preparing worker.
   await run({width:1440,height:1300},async p=>{
    await p.goto(origin+route('calf raise'));await p.locator('[data-motion-surface=catalog]').first().waitFor();assert.equal(await p.locator('[data-motion-surface=catalog]').count(),3);
    await p.locator('[data-motion-surface=catalog]').first().scrollIntoViewIfNeeded();
    await p.waitForFunction(()=>Array.from(document.querySelectorAll('[data-motion-surface=catalog]')).every(e=>{const b=e.querySelector('[data-motion-figure]').getBoundingClientRect();return b.bottom>0&&b.top<innerHeight}));
    await p.waitForFunction(()=>document.querySelectorAll('[data-motion-surface=catalog][data-motion-state=playing]').length===3,{}, {timeout:45000});
    await p.waitForTimeout(5500);
    const qa=await snapshot(p);console.log('multi cyclic',JSON.stringify(qa));assert.equal(qa.started,3);assert.equal(qa.terminated,3);assert.equal(qa.active,0);assert.equal(qa.peak,1);assert.equal(qa.maxModes,3);assert.equal(qa.sourceLoads,3);
    await p.setViewportSize({width:1440,height:250});await p.evaluate(()=>window.scrollTo(0,0));await p.waitForFunction(()=>document.querySelectorAll('[data-motion-surface=catalog][data-motion-state=fallback]').length===3);
    assert(await p.evaluate(()=>[...document.querySelectorAll('[data-motion-surface=catalog] canvas')].every(x=>x.width*x.height===1)));
    await p.setViewportSize({width:1440,height:1300});await p.locator('[data-motion-surface=catalog]').first().scrollIntoViewIfNeeded();await p.waitForFunction(()=>document.querySelectorAll('[data-motion-surface=catalog][data-motion-state=playing]').length===3,{}, {timeout:45000});assert.equal((await snapshot(p)).started,6);
    record({engine:engine.name(),case:'multi-visible',qa});
   });
   for(const options of [{reduced:true},{disableWorker:true},{splitSource:true},{failWebp:true},{failWebp:true,failPng:true}]){
    await run(options,async p=>{
     const id=ids[2];await p.goto(origin+route(terms[2]));const w=wrap(p,id),canvas=w.locator('canvas'),pic=w.locator('picture img');await w.waitFor();await w.scrollIntoViewIfNeeded();await waitState(p,w,options.reduced?'reduced':'failed');
     assert(!(await canvas.isVisible()));assert.equal(await canvas.evaluate(e=>e.width*e.height),1);
     if(options.failPng){assert(await w.locator('[data-frozen-art-fallback=catalog]').isVisible())}else{await pic.evaluate(i=>i.decode());await pic.waitFor({state:'visible'});assert((await pic.evaluate(i=>new URL(i.currentSrc).pathname)).endsWith(options.failWebp?'/'+id+'.png':'/breathing-style-v2.webp'));}
     const qa=await snapshot(p);assert.equal(qa.active,0);assert.equal(qa.started,0);if(options.reduced)assert.equal(qa.sourceLoads,0);record({engine:engine.name(),case:'fallback',options,qa});
    });
   }
   await run({holdInit:true,height:600},async p=>{
    await p.goto(origin+route('calf raise')+'&view=search');const w=wrap(p,ids[0]);await w.waitFor();await w.scrollIntoViewIfNeeded();await p.waitForFunction(()=>window.__catalogQA.inits.length===1);const qa=await snapshot(p);assert.equal(qa.active,1);
    const filter=p.locator('input[type=search]').first();await filter.fill('seated bent-knee calf raise');await p.waitForFunction(()=>document.querySelectorAll('[data-motion-surface=catalog]').length===1);
    assert((await snapshot(p)).terminated>=1);assert.equal(await w.count(),0);await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));await p.waitForTimeout(200);assert.equal((await snapshot(p)).active,0);
    record({engine:engine.name(),case:'filter-unmount',qa:await snapshot(p)});
   });
   await browser.close();browser=null;
  }
  console.log('PASS total',rows.length);
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
