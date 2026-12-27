// Timed actual catalogue/detail and original-art fallback QA for the three next motions with explicit cycle/entry policies.
// npm run build; PW_ENGINE=chromium PW_CHROMIUM=/path/to/chromium QA_OUTPUT=/tmp/motion-qa node scripts/next-four-motion-browser-qa.cjs
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const {launchBrowser,enginesFor}=require('./motion-qa-autoplay-fixture.cjs');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.QA_DIST||path.join(__dirname,'../dist'),out=process.env.QA_OUTPUT;if(out)fs.mkdirSync(out,{recursive:true});
const mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((q,r)=>{const p=new URL(q.url,'http://localhost').pathname;try{r.setHeader('Content-Type',mime[path.extname(p)]||'text/html');r.end(fs.readFileSync(path.join(root,path.extname(p)?p:'index.html')))}catch{r.writeHead(404);r.end()}});
const defs={
 'ankle-circles':{tw:'坐姿腳踝畫圓',en:'Seated ankle circles',frames:32,kind:'cycle',png:'ankle-circles.png',note:/2D|二維/},
 'ankle-gastrocnemius-stretch':{tw:'靠牆直膝小腿伸展',en:'Wall gastrocnemius stretch',frames:28,kind:'stretch',png:'ankle-gastrocnemius-stretch.png',note:/remains still|停留/},
 'ankle-soleus-stretch':{tw:'靠牆屈膝小腿伸展',en:'Wall soleus stretch',frames:28,kind:'stretch',png:'ankle-soleus-stretch.png',note:/remains still|停留/},
};
let engineName;const rows=[],failures=[];const add=x=>{x.engine=engineName;rows.push(x);console.log('PASS',JSON.stringify(x));if(out)fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({rows,failures},null,2)+'\n')};const fail=(x,error)=>{failures.push({...x,engine:engineName,error:String(error)});console.log('FAIL',JSON.stringify(failures.at(-1)));if(out)fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({rows,failures},null,2)+'\n')};
async function initContext(browser,origin,width,locale,options={}){
 const c=await browser.newContext({viewport:{width,height:options.height??844},locale,reducedMotion:options.reduced?'reduce':'no-preference',serviceWorkers:'block'});
 await c.addInitScript(({origin,locale,disableWorker})=>{if(location.origin!==origin)return;localStorage.setItem('rehab.language.v1',locale);localStorage.setItem('rehab.onboardingSeen.v1','true');localStorage.setItem('rehab.trainingLogs.v2','[]');
  const state=window.__batchMotion={starts:0,stops:0,violations:[],figures:[],circleRasters:[],wallRasters:[],events:[],activeWorkers:0,workerPeak:0,modePeak:0};window.addEventListener('unhandledrejection',e=>state.violations.push(String(e.reason)));
  const Native=window.Worker;window.Worker=disableWorker?undefined:class extends Native{constructor(...a){super(...a);state.starts++;state.activeWorkers++;state.workerPeak=Math.max(state.workerPeak,state.activeWorkers);this.closed=false;
   if(String(a[0]).includes('wallStretchMotion.worker')){let previous=null;const summary={phases:0,retainedBytes:0,opaque:true};state.wallRasters.push(summary);this.addEventListener('message',event=>{
    const {frame,patch}=event.data??{};if(!patch?.buffer)return;
    const raster=new Uint8Array(patch.buffer),after=new Uint32Array(patch.buffer);
    for(let i=3;i<raster.length;i+=4)if(raster[i]!==255)summary.opaque=false;
    if(!previous){summary.retainedBytes=raster.length*2}
    else{let changed=0,runs=0,inside=false;for(let i=0;i<after.length;i++){const diff=after[i]!==previous[i];if(diff){changed++;if(!inside)runs++;}inside=diff;}summary.retainedBytes+=changed*3+runs*8;}
    summary.phases++;previous=frame===26?null:new Uint32Array(after);
   })}
  }terminate(){if(!this.closed){this.closed=true;state.stops++;state.activeWorkers--}return super.terminate()}};
  const hash=c=>{const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let h=2166136261;for(let x of data)h=Math.imul(h^x,16777619)>>>0;return h};
  // The circle's detached native raster has a fractional source edge.
  // Verify independent frames, no fixed-region edge drift and the existing cache budget.
  const nativeGet=CanvasRenderingContext2D.prototype.getImageData, circleBase=new WeakMap();
  CanvasRenderingContext2D.prototype.getImageData=function(x,y,w,h,...opts){
    const pixels=nativeGet.call(this,x,y,w,h,...opts);
    if(!this.canvas.isConnected&&x===0&&y===0&&w===505&&h===610){
      const data=new Uint32Array(pixels.data.buffer);let entry=circleBase.get(this.canvas);
      if(!entry){entry={base:new Uint32Array(data),summary:{phases:1,bytes:pixels.data.byteLength,edge:0,terminalDiff:0}};circleBase.set(this.canvas,entry);state.circleRasters.push(entry.summary);}
      else {let l=w,r=-1,t=h,k=-1,edge=0,diff=0;
        for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++)if(data[yy*w+xx]!==entry.base[yy*w+xx]){
          l=Math.min(l,xx);r=Math.max(r,xx);t=Math.min(t,yy);k=Math.max(k,yy);diff++;if(yy>=600)edge++;
        }
        entry.summary.phases++;entry.summary.bytes+=r<l?0:(r-l+1)*(k-t+1)*4;
        entry.summary.edge+=edge;entry.summary.terminalDiff=diff;
      }
    }return pixels;
  };
  const lookup=e=>{let f=state.figures.find(x=>x.e===e);if(!f){f={e,draws:[],hashes:[],first:null,started:null,held:null,pending:false};state.figures.push(f)}return f};
  for(const name of ['drawImage','putImageData']){const orig=CanvasRenderingContext2D.prototype[name];CanvasRenderingContext2D.prototype[name]=function(...args){const result=orig.apply(this,args),e=this.canvas.closest?.('[data-exercise-motion]');if(e?.dataset.motionState==='playing'){const f=lookup(e);if(!f.pending){f.pending=true;queueMicrotask(()=>{f.draws.push(performance.now());f.hashes.push(hash(this.canvas));f.pending=false})}}return result}}
  const observe=new MutationObserver(events=>{for(const event of events){const e=event.target;if(e.matches?.('[data-exercise-motion]')){state.events.push({id:e.closest('article')?.querySelector('a[href^="/exercise/"]')?.getAttribute('href')?.split('?')[0].split('/').pop()||null,state:e.dataset.motionState});state.modePeak=Math.max(state.modePeak,document.querySelectorAll('[data-motion-state=loading],[data-motion-state=playing]').length);}if(e.dataset?.motionState==='playing'){const f=lookup(e);if(f.started===null){f.started=performance.now();f.first=hash(e.querySelector('canvas'));}}else if(e.dataset?.motionState==='held'){const f=lookup(e);if(f.held===null)f.held=performance.now();}}});
  addEventListener('DOMContentLoaded',()=>observe.observe(document.body,{subtree:true,attributes:true,attributeFilter:['data-motion-state']}));
  window.__batchSnapshot=e=>{const f=state.figures.find(x=>x.e===e);return {starts:state.starts,stops:state.stops,violations:state.violations.slice(),history:f?{first:f.first,draws:f.draws.length,hashes:f.hashes.slice(),started:f.started,held:f.held,activeMs:(f.held??f.draws.at(-1)??f.started)-f.started}:null}};
 },{origin,locale,disableWorker:!!options.disableWorker});
 await c.route('**/*',async r=>{const url=new URL(r.request().url());if(url.origin!==origin)return r.abort();if(options.failWebp&&url.pathname===options.failWebp)return r.fulfill({status:404,body:'missing'});if(options.failPng&&url.pathname===options.failPng)return r.fulfill({status:404,body:'missing'});return r.continue()});
 return c;
}
async function loadTarget(c,origin,id,def,locale,surface){const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));const webp='/exercise-visuals/detail/'+id+'/breathing-style-v2.webp';const title=locale==='en'?def.en:def.tw;const url=surface==='detail'?origin+'/exercise/'+id:origin+'/exercises?mode=all&bodyArea=all&view=search&q='+encodeURIComponent(title);await p.goto(url,{waitUntil:'domcontentloaded'});const wrap=surface==='detail'?p.locator('#overview [data-exercise-motion]'):p.locator('article').filter({has:p.locator('a[href^="/exercise/'+id+'"]')}).locator('[data-exercise-motion]');await wrap.waitFor({state:'attached',timeout:8000});const figure=wrap.locator('[data-motion-figure]');await figure.scrollIntoViewIfNeeded();return {p,wrap,figure,canvas:wrap.locator('canvas'),pic:wrap.locator('picture img'),webp,title,errors,url};}
async function waitState(wrap,s,timeout=15000){await wrap.evaluate((e,s)=>{if(!e.isConnected)throw new Error('unmounted')},s);const handle=wrap.page();await handle.waitForFunction(({surface,state})=>[...document.querySelectorAll('[data-exercise-motion][data-motion-surface="'+surface+'"]')].some(e=>e.dataset.motionState===state),{surface:await wrap.getAttribute('data-motion-surface'),state:s},{timeout});assert.equal(await wrap.getAttribute('data-motion-state'),s);}
async function hashCanvas(c){return c.evaluate(e=>{const data=e.getContext('2d').getImageData(0,0,e.width,e.height).data;let h=2166136261;for(let x of data)h=Math.imul(h^x,16777619)>>>0;return h})}
async function verifyTerminal(canvas,def,source){return canvas.evaluate(async(e,{def,source})=>{const im=new Image();im.src=source;await im.decode();const c=document.createElement('canvas');c.width=e.width;c.height=e.height;const g=c.getContext('2d');g.setTransform(.73,0,0,.73,-450*.73,0);g.drawImage(im,0,0);const a=e.getContext('2d').getImageData(0,0,e.width,e.height).data,b=g.getImageData(0,0,c.width,c.height).data;let diff=0,max=0;for(let i=0;i<a.length;i++)if(a[i]!==b[i]){diff++;max=Math.max(max,Math.abs(a[i]-b[i]))};return {diff,max};},{def,source})}
async function normal(browser,origin,id,def,width,locale,surface){
 const c=await initContext(browser,origin,width,locale);
 try{
  const {p,wrap,figure,canvas,pic,webp,title,errors}=await loadTarget(c,origin,id,def,locale,surface);
  await waitState(wrap,'playing');
  const initialBox=await figure.boundingBox(),control=p.locator('[data-motion-page-control]');
  assert.equal(await control.count(),1);assert(await control.isVisible());
  assert.equal(await wrap.getByRole('button',{name:/Play animation|播放動畫|Replay animation|重播動畫/}).count(),0);
  assert(!(await pic.isVisible()));assert(await canvas.isVisible());
  const described=await canvas.getAttribute('aria-describedby');assert(described);
  assert.match(await p.locator('[id="'+described+'"]').innerText(),def.note);
  assert((await canvas.getAttribute('aria-label')).includes(title));
  let snapshot,held;
  if(def.kind==='cycle'){
   await p.waitForFunction(()=>window.__batchMotion.figures.some(f=>f.e.isConnected&&f.draws.length>=65),{},{timeout:18000});
   snapshot=await wrap.evaluate(e=>window.__batchSnapshot(e));assert.equal(await wrap.getAttribute('data-motion-state'),'playing');
   assert(snapshot.history.draws>=65);assert(snapshot.history.activeMs>=6000,'projected cycle accelerated');assert.equal(snapshot.history.hashes[31],snapshot.history.first,'cycle1 closure');assert.equal(snapshot.history.hashes[63],snapshot.history.first,'cycle2 closure');
   assert.notEqual(snapshot.history.hashes[0],snapshot.history.first,'no movement');assert.deepEqual(snapshot.history.hashes.slice(0,32),snapshot.history.hashes.slice(32,64),'cycle trajectory drift');
   const rasters=await p.evaluate(()=>window.__batchMotion.circleRasters);
   assert.equal(rasters.length,1);assert.equal(rasters[0].phases,33);assert.equal(rasters[0].edge,0);assert.equal(rasters[0].terminalDiff,0);assert(rasters[0].bytes<=12*1024*1024);
   assert(snapshot.starts===1&&snapshot.stops===1); // circle preparation worker is single-use
   await control.focus();await p.keyboard.press('Space');await waitState(wrap,'paused');await pic.waitFor({state:'visible'});
   assert(!(await canvas.isVisible()));assert.equal(await canvas.evaluate(c=>c.width*c.height),1);
   const stopped=await wrap.evaluate(e=>window.__batchSnapshot(e));await p.waitForTimeout(650);assert.equal((await wrap.evaluate(e=>window.__batchSnapshot(e))).history.draws,stopped.history.draws);
   if(surface==='detail'){await p.waitForFunction(()=>document.querySelector('[data-ankle-projected-path] select')?.disabled);assert(await p.locator('[data-ankle-projected-path] select').isDisabled());}
  }else{
   await waitState(wrap,'held');held=await hashCanvas(canvas);snapshot=await wrap.evaluate(e=>window.__batchSnapshot(e));
   assert(snapshot.history);assert.equal(snapshot.history.draws,27);assert(snapshot.history.activeMs<=5000);assert(snapshot.starts>=1&&snapshot.stops>=1);assert.notEqual(held,snapshot.history.first);
   assert.deepEqual(await verifyTerminal(canvas,def,webp),{diff:0,max:0},'terminal exact approved source');
   const wallRasters=await p.evaluate(()=>window.__batchMotion.wallRasters);assert.equal(wallRasters.length,1);assert.equal(wallRasters[0].phases,27);assert(wallRasters[0].opaque);assert(wallRasters[0].retainedBytes<=12*1024*1024,'wall retained cache exceeded cap');
   await p.waitForTimeout(800);assert.equal(await hashCanvas(canvas),held);assert.equal((await wrap.evaluate(e=>window.__batchSnapshot(e))).history.draws,27);
   if(out&&width===320&&locale==='zh-TW')await figure.screenshot({path:path.join(out,id+'-'+surface+'-held.png')});
   if(surface==='catalog'){
    assert.deepEqual(await figure.boundingBox(),initialBox,'layout changed before intentional scrolling');
    await p.setViewportSize({width,height:180});await p.evaluate(()=>scrollTo(0,0));
    await waitState(wrap,'fallback');assert.equal(await canvas.evaluate(c=>c.width*c.height),1);
    const before=await wrap.evaluate(e=>window.__batchSnapshot(e));
    await p.setViewportSize({width,height:844});await figure.scrollIntoViewIfNeeded();await p.waitForTimeout(350);
    assert.equal(await wrap.getAttribute('data-motion-state'),'fallback','finite stretch replayed after reentry');assert.equal((await wrap.evaluate(e=>window.__batchSnapshot(e))).starts,before.starts);
   }
   await control.click();await waitState(wrap,'paused');await pic.waitFor({state:'visible'});assert(!(await canvas.isVisible()));
  }
  const finalBox=await figure.boundingBox();assert.deepEqual([finalBox.x,finalBox.width,finalBox.height],[initialBox.x,initialBox.width,initialBox.height],'layout changed');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(snapshot.violations,[]);assert.deepEqual(errors,[]);
  assert.equal(await p.evaluate(()=>localStorage.getItem('rehab.trainingLogs.v2')),'[]');
  if(surface==='detail')assert.equal(await p.locator('#steps,#safety,#record,#start').count(),4);
  add({case:'normal',id,surface,width,locale,frames:snapshot.history.draws,activeMs:Math.round(snapshot.history.activeMs),starts:snapshot.starts,stops:snapshot.stops,terminal:held,retainedBytes:await p.evaluate(()=>window.__batchMotion.wallRasters[0]?.retainedBytes??window.__batchMotion.circleRasters[0]?.bytes),policy:def.kind==='cycle'?'2+ repeat cycles and pause':'exact terminal hold and pause'});
 }finally{await c.close()}
}
async function fallback(browser,origin,id,def,surface,kind){const webp='/exercise-visuals/detail/'+id+'/breathing-style-v2.webp',png='/exercise-visuals/movements/'+def.png;const c=await initContext(browser,origin,375,'en',{reduced:kind==='reduced',disableWorker:kind==='worker',failWebp:kind==='webp'||kind==='dual'?webp:undefined,failPng:kind==='dual'?png:undefined});try{const {p,wrap,canvas,pic,errors}=await loadTarget(c,origin,id,def,'en',surface);await waitState(wrap,kind==='reduced'?'reduced':'failed');assert(!(await canvas.isVisible()));if(id==='ankle-circles'&&surface==='detail'){await p.waitForFunction(()=>document.querySelector('[data-ankle-projected-path] select')?.disabled);assert(await p.locator('[data-ankle-projected-path] select').isDisabled());}if(kind==='dual'){await wrap.locator('[data-frozen-art-fallback]').waitFor({state:'visible'});if(surface==='detail')assert(await wrap.locator('a[href="#steps"]').isVisible());}else{await pic.waitFor({state:'visible'});await p.waitForFunction(png=>[...document.querySelectorAll('[data-exercise-motion] picture img')].some(i=>i.complete&&i.naturalWidth>0&&new URL(i.currentSrc).pathname===png),kind==='webp'?png:webp);}if(kind==='reduced'){const before=await wrap.evaluate(e=>window.__batchSnapshot(e));assert.equal(before.starts,0);await p.emulateMedia({reducedMotion:'no-preference'});await p.waitForTimeout(300);assert.equal((await wrap.evaluate(e=>window.__batchSnapshot(e))).starts,0);}assert.deepEqual(errors,[]);add({case:kind,id,surface});}finally{await c.close()}}

async function direction(browser,origin,reduced){
 const c=await initContext(browser,origin,375,'zh-TW',{reduced});
 try {
  const {p,wrap,pic,errors}=await loadTarget(c,origin,'ankle-circles',defs['ankle-circles'],'zh-TW','detail');
  const select=p.locator('[data-ankle-projected-path] select');assert.equal(await select.inputValue(),'1');
  await waitState(wrap,reduced?'reduced':'playing');
  if(reduced){assert(await select.isDisabled());assert(await pic.isVisible());assert.equal((await wrap.evaluate(e=>window.__batchSnapshot(e))).starts,0);add({case:'direction',reduced,disabled:true});return;}
  await p.waitForFunction(()=>window.__batchMotion.figures.some(f=>f.e.isConnected&&f.draws.length>=33),{},{timeout:15000});
  const first=await wrap.evaluate(e=>window.__batchSnapshot(e));assert.equal(first.history.hashes[31],first.history.first);assert(await select.isEnabled());assert.equal(await select.evaluate(e=>e.tagName),'SELECT');assert(await select.evaluate(e=>e.tabIndex>=0));
  await select.focus();assert(await select.evaluate(e=>e===document.activeElement));await select.selectOption('-1');assert.equal(await select.inputValue(),'-1');assert(await select.evaluate(e=>e===document.activeElement));
  await waitState(wrap,'playing');await p.waitForFunction(()=>window.__batchMotion.figures.some(f=>f.e.isConnected&&f.draws.length>=65),{},{timeout:17000});
  const second=await wrap.evaluate(e=>window.__batchSnapshot(e));assert.equal(second.starts,first.starts+1);assert.equal(second.history.hashes[31],second.history.first);assert.equal(second.history.hashes[63],second.history.first);assert.notEqual(second.history.first,first.history.first,'arrow direction unchanged');assert.notEqual(second.history.hashes[0],first.history.hashes[0],'projected travel direction unchanged');
  const rasters=await p.evaluate(()=>window.__batchMotion.circleRasters);assert.equal(rasters.length,2);for(const raster of rasters){assert.equal(raster.phases,33);assert.equal(raster.edge,0);assert.equal(raster.terminalDiff,0);assert(raster.bytes<=12*1024*1024);}
  const control=p.locator('[data-motion-page-control]');await control.click();await waitState(wrap,'paused');assert(await select.isDisabled());assert(await pic.isVisible());await control.click();await waitState(wrap,'playing');assert(await select.isEnabled());assert.equal(await select.inputValue(),'-1');
  assert.deepEqual(errors,[]);add({case:'direction',reduced,nativeSelectChange:true,focusable:true,headlessKeyboardOptionCommit:'not asserted',first,second});
 }finally{await c.close()}
}
async function directionFallback(browser,origin){
 const c=await initContext(browser,origin,375,'zh-TW');
 try{const {p,wrap,pic,errors}=await loadTarget(c,origin,'ankle-circles',defs['ankle-circles'],'zh-TW','detail');await waitState(wrap,'playing');
 const select=p.locator('[data-ankle-projected-path] select');assert(await select.isEnabled());
 await p.evaluate(()=>dispatchEvent(new Event('pagehide')));await waitState(wrap,'fallback');await p.waitForFunction(()=>document.querySelector('[data-ankle-projected-path] select')?.disabled);assert(await select.isDisabled());assert(await pic.isVisible());assert.deepEqual(errors,[]);add({case:'directionFallback',disabled:true});
 }finally{await c.close();}
}
async function circleLifecycle(browser,origin,surface,test){
 const c=await initContext(browser,origin,375,'en');
 try{
  const {p,wrap,figure,canvas,pic,errors}=await loadTarget(c,origin,'ankle-circles',defs['ankle-circles'],'en',surface);
  await waitState(wrap,'playing');await p.waitForTimeout(350);
  const before=await wrap.evaluate(e=>window.__batchSnapshot(e));assert(before.history.draws>0);
  if(test==='offscreen'){await p.setViewportSize({width:375,height:180});await p.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));}
  else await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});
  await waitState(wrap,'fallback');await pic.waitFor({state:'visible'});assert.equal(await canvas.evaluate(c=>c.width*c.height),1);
  const stopped=await wrap.evaluate(e=>window.__batchSnapshot(e));await p.waitForTimeout(350);assert.equal((await wrap.evaluate(e=>window.__batchSnapshot(e))).history.draws,stopped.history.draws);
  if(surface==='detail'){await p.waitForFunction(()=>document.querySelector('[data-ankle-projected-path] select')?.disabled);assert(await p.locator('[data-ankle-projected-path] select').isDisabled());}
  if(test==='offscreen'){await p.setViewportSize({width:375,height:844});await figure.scrollIntoViewIfNeeded();}
  else await p.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});
  await waitState(wrap,'playing');assert.equal((await wrap.evaluate(e=>window.__batchSnapshot(e))).starts,before.starts+1);
  assert.deepEqual(errors,[]);add({case:'circle-lifecycle',surface,test,restartedFresh:true});
 }finally{await c.close();}
}
async function mixed(browser,origin){
 const c=await initContext(browser,origin,1440,'en',{height:3000});
 try{
  const p=await c.newPage();await p.goto(origin+'/exercises?mode=all&bodyArea=ankle');
  const wraps=p.locator('[data-motion-surface=catalog]');await wraps.first().waitFor();
  const count=await wraps.count();assert(count>=5,'expected mixed stress catalogue');
  await wraps.first().scrollIntoViewIfNeeded();
  const ids=await wraps.evaluateAll(elements=>elements.map(e=>e.closest('article').querySelector('a[href^="/exercise/"]').getAttribute('href').split('?')[0].split('/').pop()));
  for(const id of ['ankle-circles','ankle-gastrocnemius-stretch','ankle-soleus-stretch','ankle-calf-raise','ankle-seated-soleus-raise'])assert(ids.includes(id),'missing expected target '+id);
  assert(await wraps.evaluateAll(es=>es.every(e=>{const r=e.querySelector('[data-motion-figure]').getBoundingClientRect();return Math.max(0,Math.min(r.bottom,innerHeight)-Math.max(r.top,0))/r.height>=.25})),'fixture did not expose all targets');
  await p.waitForFunction(ids=>ids.every(id=>window.__batchMotion.events.some(e=>e.id===id&&e.state==='playing')),ids,{timeout:35000});
  await p.waitForFunction(()=>document.querySelectorAll('[data-motion-state=held]').length===2,{},{timeout:22000});
  const evidence=await p.evaluate(()=>({events:window.__batchMotion.events,modePeak:window.__batchMotion.modePeak,workerPeak:window.__batchMotion.workerPeak,activeWorkers:window.__batchMotion.activeWorkers,starts:window.__batchMotion.starts,stops:window.__batchMotion.stops}));
  assert(evidence.modePeak<=3);assert(evidence.workerPeak<=1);
  for(const id of ['ankle-gastrocnemius-stretch','ankle-soleus-stretch'])assert.equal(evidence.events.filter(e=>e.id===id&&e.state==='playing').length,1,'finite stretch replayed');
  await p.locator('[data-motion-page-control]').click();await p.waitForFunction(count=>document.querySelectorAll('[data-motion-state=paused]').length===count,count);
  assert(await wraps.evaluateAll(es=>es.every(e=>e.querySelector('canvas').width*e.querySelector('canvas').height===1)));
  await p.waitForTimeout(500);assert.equal(await p.evaluate(()=>window.__batchMotion.activeWorkers),0);assert.equal(await p.locator('[data-motion-state=playing]').count(),0);
  add({case:'mixed-visible-cap',ids,...evidence});
 }finally{await c.close();}
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{
   for(const engine of enginesFor(chromium,webkit)){
     engineName=engine.name();const browser=await launchBrowser(engine);
     try{
       console.log('BROWSER',engineName,browser.version());
       if(process.env.QA_MIXED_ONLY){try{await mixed(browser,origin)}catch(e){fail({case:'mixed-visible-cap'},e)}continue;}
       if(process.env.QA_LIFECYCLE_ONLY){for(const surface of ['catalog','detail'])for(const test of ['offscreen','hidden'])try{await circleLifecycle(browser,origin,surface,test)}catch(e){fail({case:'circle-lifecycle',surface,test},e)}continue;}
       const selected=process.env.QA_ID?Object.entries(defs).filter(([id])=>id===process.env.QA_ID):Object.entries(defs);
       const widths=process.env.QA_WIDTH?[Number(process.env.QA_WIDTH)]:[320,375,390],locales=process.env.QA_LOCALE?[process.env.QA_LOCALE]:['zh-TW','en'];
       for(const [id,def] of selected)for(const surface of ['catalog','detail']){
         for(const width of widths)for(const locale of locales)try{await normal(browser,origin,id,def,width,locale,surface)}catch(e){fail({case:'normal',id,surface,width,locale},e)}
         if(process.env.QA_SKIP_FALLBACK!=='1')for(const kind of ['reduced','worker','webp','dual'])try{await fallback(browser,origin,id,def,surface,kind)}catch(e){fail({case:kind,id,surface},e)}
       }
       if(!process.env.QA_ID||process.env.QA_ID==='ankle-circles'){for(const reduced of [false,true])try{await direction(browser,origin,reduced)}catch(e){fail({case:'direction',reduced},e)}try{await directionFallback(browser,origin)}catch(e){fail({case:'directionFallback'},e)}for(const surface of ['catalog','detail'])for(const test of ['offscreen','hidden'])try{await circleLifecycle(browser,origin,surface,test)}catch(e){fail({case:'circle-lifecycle',surface,test},e)}}
     }finally{await browser.close()}
   }
 }finally{server.close()}
 console.log('END',rows.length,failures.length);if(failures.length)process.exitCode=1;
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
