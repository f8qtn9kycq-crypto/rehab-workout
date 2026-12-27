// Timed actual catalogue/detail and original-art fallback QA for the four next motions.
// npm run build; PW_ENGINE=chromium PW_CHROMIUM=/path/to/chromium QA_OUTPUT=/tmp/motion-qa node scripts/next-four-motion-browser-qa.cjs
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const {launchBrowser,enginesFor}=require('./motion-qa-autoplay-fixture.cjs');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.QA_DIST||path.join(__dirname,'../dist'),out=process.env.QA_OUTPUT;if(out)fs.mkdirSync(out,{recursive:true});
const mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((q,r)=>{const p=new URL(q.url,'http://localhost').pathname;try{r.setHeader('Content-Type',mime[path.extname(p)]||'text/html');r.end(fs.readFileSync(path.join(root,path.extname(p)?p:'index.html')))}catch{r.writeHead(404);r.end()}});
const defs={
 'ankle-alphabet':{tw:'坐姿腳踝字母',en:'Seated ankle alphabet',frames:48,kind:'sample',png:'ankle-alphabet.png',note:/Sample letter L|示範字母 L/},
 'ankle-circles':{tw:'坐姿腳踝畫圓',en:'Seated ankle circles',frames:33,kind:'cycle',png:'ankle-circles.png',note:/2D|二維/},
 'ankle-gastrocnemius-stretch':{tw:'靠牆直膝小腿伸展',en:'Wall gastrocnemius stretch',frames:28,kind:'stretch',png:'ankle-gastrocnemius-stretch.png',note:/remains still|停留/},
 'ankle-soleus-stretch':{tw:'靠牆屈膝小腿伸展',en:'Wall soleus stretch',frames:28,kind:'stretch',png:'ankle-soleus-stretch.png',note:/remains still|停留/},
 'catalog-seated-row':{tw:'機械坐姿划船',en:'Machine seated row',frames:35,kind:'cycle',png:'seatedRow.png',note:/Visual demonstration|僅供動作示意/},
};
let engineName;const rows=[],failures=[];const add=x=>{x.engine=engineName;rows.push(x);console.log('PASS',JSON.stringify(x));if(out)fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({rows,failures},null,2)+'\n')};const fail=(x,error)=>{failures.push({...x,engine:engineName,error:String(error)});console.log('FAIL',JSON.stringify(failures.at(-1)));if(out)fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({rows,failures},null,2)+'\n')};
async function initContext(browser,origin,width,locale,options={}){
 const c=await browser.newContext({viewport:{width,height:844},locale,reducedMotion:options.reduced?'reduce':'no-preference',serviceWorkers:'block'});
 await c.addInitScript(({origin,locale,disableWorker,stallCadence})=>{if(location.origin!==origin)return;localStorage.setItem('rehab.language.v1',locale);localStorage.setItem('rehab.onboardingSeen.v1','true');localStorage.setItem('rehab.trainingLogs.v2','[]');
  const state=window.__batchMotion={starts:0,stops:0,violations:[],figures:[],circleRasters:[],alphabetNative:[]};window.addEventListener('unhandledrejection',e=>state.violations.push(String(e.reason)));
  if(stallCadence){const nativeInterval=window.setInterval.bind(window);window.setInterval=(fn,ms,...args)=>nativeInterval(fn,ms===100?125:ms,...args);}
  const Native=window.Worker;window.Worker=disableWorker?undefined:class extends Native{constructor(...a){super(...a);state.starts++}terminate(){state.stops++;return super.terminate()}};
  const hash=c=>{const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let h=2166136261;for(let x of data)h=Math.imul(h^x,16777619)>>>0;return h};
  // The circle's detached native raster has a fractional source edge.
  // Verify independent frames, no fixed-region edge drift and the existing cache budget.
  const nativeGet=CanvasRenderingContext2D.prototype.getImageData, circleBase=new WeakMap();
  CanvasRenderingContext2D.prototype.getImageData=function(x,y,w,h,...opts){
    const pixels=nativeGet.call(this,x,y,w,h,...opts);
    if(!this.canvas.isConnected&&x===0&&y===0&&w===505&&h===610){
      if(location.pathname==='/exercise/ankle-alphabet'||decodeURIComponent(location.search.replace(/\+/g,' ')).includes('ankle alphabet')||decodeURIComponent(location.search).includes('腳踝字母'))state.alphabetNative.push(new Uint32Array(pixels.data.buffer.slice(0)));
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
  const lookup=e=>{let f=state.figures.find(x=>x.e===e);if(!f){f={e,draws:[],first:null,started:null,held:null,pending:false};state.figures.push(f)}return f};
  for(const name of ['drawImage','putImageData']){const orig=CanvasRenderingContext2D.prototype[name];CanvasRenderingContext2D.prototype[name]=function(...args){const result=orig.apply(this,args),e=this.canvas.closest?.('[data-exercise-motion]');if(e?.dataset.motionState==='playing'){const f=lookup(e);if(!f.pending){f.pending=true;queueMicrotask(()=>{f.draws.push(performance.now());f.pending=false})}}return result}}
  const observe=new MutationObserver(events=>{for(const event of events){const e=event.target;if(e.dataset?.motionState==='playing'){const f=lookup(e);if(f.started===null){f.started=performance.now();f.first=hash(e.querySelector('canvas'));}}else if(e.dataset?.motionState==='held'){const f=lookup(e);if(f.held===null)f.held=performance.now();}}});
  addEventListener('DOMContentLoaded',()=>observe.observe(document.body,{subtree:true,attributes:true,attributeFilter:['data-motion-state']}));
  window.__batchSnapshot=e=>{const f=state.figures.find(x=>x.e===e);return {starts:state.starts,stops:state.stops,violations:state.violations.slice(),history:f?{first:f.first,draws:f.draws.length,started:f.started,held:f.held,activeMs:f.held-f.started}:null}};
 },{origin,locale,disableWorker:!!options.disableWorker,stallCadence:!!options.stallCadence});
 await c.route('**/*',async r=>{const url=new URL(r.request().url());if(url.origin!==origin)return r.abort();if(options.failWebp&&url.pathname===options.failWebp)return r.fulfill({status:404,body:'missing'});if(options.failPng&&url.pathname===options.failPng)return r.fulfill({status:404,body:'missing'});return r.continue()});
 return c;
}
async function loadTarget(c,origin,id,def,locale,surface){const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));const webp='/exercise-visuals/detail/'+id+'/breathing-style-v2.webp';const title=locale==='en'?def.en:def.tw;const url=surface==='detail'?origin+'/exercise/'+id:origin+'/exercises?mode=all&bodyArea=all&view=search&q='+encodeURIComponent(title);await p.goto(url,{waitUntil:'domcontentloaded'});const wrap=surface==='detail'?p.locator('#overview [data-exercise-motion]'):p.locator('article').filter({has:p.locator('a[href^="/exercise/'+id+'"]')}).locator('[data-exercise-motion]');await wrap.waitFor({state:'attached',timeout:8000});const figure=wrap.locator('[data-motion-figure]');await figure.scrollIntoViewIfNeeded();return {p,wrap,figure,canvas:wrap.locator('canvas'),pic:wrap.locator('picture img'),webp,title,errors,url};}
async function waitState(wrap,s,timeout=15000){await wrap.evaluate((e,s)=>{if(!e.isConnected)throw new Error('unmounted')},s);const handle=wrap.page();await handle.waitForFunction(({surface,state})=>[...document.querySelectorAll('[data-exercise-motion][data-motion-surface="'+surface+'"]')].some(e=>e.dataset.motionState===state),{surface:await wrap.getAttribute('data-motion-surface'),state:s},{timeout});assert.equal(await wrap.getAttribute('data-motion-state'),s);}
async function hashCanvas(c){return c.evaluate(e=>{const data=e.getContext('2d').getImageData(0,0,e.width,e.height).data;let h=2166136261;for(let x of data)h=Math.imul(h^x,16777619)>>>0;return h})}
async function verifyTerminal(canvas,def,source){return canvas.evaluate(async(e,{def,source})=>{const im=new Image();im.src=source;await im.decode();const c=document.createElement('canvas');c.width=e.width;c.height=e.height;const g=c.getContext('2d');g.setTransform(.73,0,0,.73,-450*.73,0);g.drawImage(im,0,0);const a=e.getContext('2d').getImageData(0,0,e.width,e.height).data,b=g.getImageData(0,0,c.width,c.height).data;let diff=0,max=0;for(let i=0;i<a.length;i++)if(a[i]!==b[i]){diff++;max=Math.max(max,Math.abs(a[i]-b[i]))};return {diff,max};},{def,source})}
async function normal(browser,origin,id,def,width,locale,surface){const c=await initContext(browser,origin,width,locale);try{const {p,wrap,figure,canvas,pic,webp,title,errors}=await loadTarget(c,origin,id,def,locale,surface);await waitState(wrap,'playing');const initialBox=await figure.boundingBox(),initial=await hashCanvas(canvas);assert.equal(await wrap.getByRole('button',{name:/Play animation|播放動畫|Replay animation|重播動畫/}).count(),0);assert(!(await pic.isVisible()),'duplicate fallback visible');assert(await canvas.isVisible());const described=await canvas.getAttribute('aria-describedby');assert(described);assert.match(await p.locator('[id="'+described+'"]').innerText(),def.note);const initialLabel=await canvas.getAttribute('aria-label');assert(initialLabel.includes(title));await p.waitForTimeout(450);assert.notEqual(await hashCanvas(canvas),initial,'no visual motion');await waitState(wrap,'held');const held=await hashCanvas(canvas),snapshot=await wrap.evaluate(e=>window.__batchSnapshot(e));assert(snapshot.history);assert.equal(snapshot.history.draws,def.frames-1,'exact number of visible transitions');assert(snapshot.history.activeMs<=5000,'active duration >5s');assert(snapshot.starts>=1&&snapshot.stops>=1,'worker not created/terminated');assert.deepEqual(snapshot.violations,[]);if(id==='ankle-circles'){const rasters=await p.evaluate(()=>window.__batchMotion.circleRasters);assert.equal(rasters.length,1);assert.equal(rasters[0].phases,33);assert.equal(rasters[0].edge,0,'fractional-edge alpha drift');assert.equal(rasters[0].terminalDiff,0,'native loop terminal differs');assert(rasters[0].bytes<=12*1024*1024,'circle dirty cache exceeds cap');}if(id==='ankle-alphabet'){const measured=await canvas.evaluate(e=>{const {alphabetNative:frames,circleRasters:rasters}=window.__batchMotion;const actual=new Uint32Array(e.getContext('2d').getImageData(0,0,e.width,e.height).data.buffer),expected=frames.at(-1);let diff=0,rigid=0;for(let i=0;i<actual.length;i++){if(actual[i]!==expected[i])diff++;const x=i%e.width,y=Math.floor(i/e.width);if(x<280||y<300||y>=600)for(const frame of frames)if(frame[i]!==frames[0][i])rigid++;}return {frames:frames.length,diff,rigid,cache:rasters[0]};});assert.equal(measured.frames,48);assert.equal(measured.diff,0,'mounted terminal raw pixel delta');assert.equal(measured.rigid,0,'fixed native region drift');assert.equal(measured.cache.edge,0);assert(measured.cache.bytes<=12*1024*1024);assert.notEqual(held,snapshot.history.first,'L terminal sample must hold the completed trace');assert.equal(await wrap.locator('select').count(),0);if(surface==='catalog')assert(await wrap.getByText(locale==='en'?'Sample letter L (illustration only)':'示範字母 L（僅動作示意）',{exact:true}).isVisible());console.log('ALPHABET_NATIVE',JSON.stringify(measured));if(out&&width===320&&locale==='zh-TW'){const capture=await canvas.evaluate(e=>{const raw=window.__batchMotion.alphabetNative;return [0,16,30,47].map(phase=>{const c=document.createElement('canvas');c.width=e.width;c.height=e.height;c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(raw[phase].buffer.slice(0)),c.width,c.height),0,0);return {phase,png:c.toDataURL().split(',')[1]}});});for(const frame of capture)fs.writeFileSync(path.join(out,engineName+'-'+surface+'-phase-'+frame.phase+'.png'),Buffer.from(frame.png,'base64'));}}else if(def.kind==='cycle')assert.equal(held,snapshot.history.first,'cycle terminal must equal original motion phase0');else{assert.notEqual(held,snapshot.history.first,'one-way terminal returned to initial pose');assert.deepEqual(await verifyTerminal(canvas,def,webp),{diff:0,max:0},'held stretch differs from exact approved source');}assert.deepEqual(await figure.boundingBox(),initialBox,'figure layout changed during animation');assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');await p.waitForTimeout(500);assert.equal(await hashCanvas(canvas),held,'held frame changed');assert.equal((await wrap.evaluate(e=>window.__batchSnapshot(e))).history.draws,def.frames-1);assert.deepEqual(errors,[]);const storage=await p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).filter(k=>/logs|records|session/i.test(k)).map(k=>[k,localStorage.getItem(k)])));assert.deepEqual(storage,{'rehab.trainingLogs.v2':'[]'},'synthetic empty records changed');if(out&&width===320&&locale==='zh-TW')await figure.screenshot({path:path.join(out,id+'-'+surface+'-held.png')});if(surface==='detail'){assert.equal(await p.locator('#steps,#safety,#record').count(),3);assert.equal(await p.locator('#start').count(),id==='catalog-seated-row'?0:1);}else{await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(150);if((await figure.boundingBox()).y>844||((await figure.boundingBox()).y+(await figure.boundingBox()).height)<0){await waitState(wrap,'fallback');assert.equal(await canvas.evaluate(c=>[c.width,c.height]).then(x=>x.join(',')),'1,1');await figure.scrollIntoViewIfNeeded();await p.waitForTimeout(250);assert.equal(await wrap.getAttribute('data-motion-state'),'fallback','offscreen held must not replay');}}add({case:'normal',id,surface,width,locale,frames:snapshot.history.draws+1,activeMs:Math.round(snapshot.history.activeMs),starts:snapshot.starts,stops:snapshot.stops,terminal:held,sourceTerminal:def.kind==='sample'?'exact original L phase47 native raster (partial sample)':def.kind==='stretch'?'exact RGBA':'same initial motion frame'});}finally{await c.close()}}
async function fallback(browser,origin,id,def,surface,kind){const webp='/exercise-visuals/detail/'+id+'/breathing-style-v2.webp',png='/exercise-visuals/movements/'+def.png;const c=await initContext(browser,origin,375,'en',{reduced:kind==='reduced',disableWorker:kind==='worker',failWebp:kind==='webp'||kind==='dual'?webp:undefined,failPng:kind==='dual'?png:undefined});try{const {p,wrap,canvas,pic,errors}=await loadTarget(c,origin,id,def,'en',surface);await waitState(wrap,kind==='reduced'?'reduced':'failed');assert(!(await canvas.isVisible()));if(id==='ankle-circles'&&surface==='detail'){await p.waitForFunction(()=>document.querySelector('[data-ankle-projected-path] select')?.disabled);assert(await p.locator('[data-ankle-projected-path] select').isDisabled());}if(kind==='dual'){await wrap.locator('[data-frozen-art-fallback]').waitFor({state:'visible'});if(surface==='detail')assert(await wrap.locator('a[href="#steps"]').isVisible());}else{await pic.waitFor({state:'visible'});await p.waitForFunction(png=>[...document.querySelectorAll('[data-exercise-motion] picture img')].some(i=>i.complete&&i.naturalWidth>0&&new URL(i.currentSrc).pathname===png),kind==='webp'?png:webp);}if(kind==='reduced'){const before=await wrap.evaluate(e=>window.__batchSnapshot(e));assert.equal(before.starts,0);await p.emulateMedia({reducedMotion:'no-preference'});await p.waitForTimeout(300);assert.equal((await wrap.evaluate(e=>window.__batchSnapshot(e))).starts,0);}assert.deepEqual(errors,[]);add({case:kind,id,surface});}finally{await c.close()}}

async function alphabetLifecycle(browser,origin,surface,kind){
 const def=defs['ankle-alphabet'],id='ankle-alphabet';const c=await initContext(browser,origin,375,'en',{stallCadence:kind==='deadline'});
 try{const {p,wrap,figure,canvas,pic,webp,errors}=await loadTarget(c,origin,id,def,'en',surface);
  await waitState(wrap,'playing');await canvas.waitFor({state:'visible'});
  if(kind==='reduced-live')await p.emulateMedia({reducedMotion:'reduce'});
  if(kind==='hidden'){await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});}
  if(kind==='pagehide')await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));
  await waitState(wrap,kind==='deadline'?'failed':kind==='reduced-live'?'reduced':'fallback');await pic.waitFor({state:'visible'});assert(!(await canvas.isVisible()));
  assert.equal(await pic.evaluate(i=>new URL(i.currentSrc).pathname),webp);
  if(surface==='catalog')assert(!(await wrap.getByText('Sample letter L (illustration only)',{exact:true}).isVisible()),'sample label must not imply active after fallback');
  const state=await wrap.evaluate(e=>window.__batchSnapshot(e));assert(state.history.draws<47,'truncated demonstration must never hold');assert.equal(state.history.held,null);assert.equal(state.starts,state.stops);
  if(kind==='hidden')await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));});
  if(kind==='pagehide')await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
  if(kind==='reduced-live')await p.emulateMedia({reducedMotion:'no-preference'});
  await figure.scrollIntoViewIfNeeded();await p.waitForTimeout(350);assert.equal((await wrap.evaluate(e=>window.__batchSnapshot(e))).starts,state.starts);assert.deepEqual(errors,[]);add({case:kind,id,surface,draws:state.history.draws,staticExact:true,noReplay:true});
 }finally{await c.close();}
}

async function direction(browser,origin,reduced){
 const c=await initContext(browser,origin,375,'zh-TW',{reduced});
 try {
   const {p,wrap,canvas,pic,errors}=await loadTarget(c,origin,'ankle-circles',defs['ankle-circles'],'zh-TW','detail');
   const select=p.locator('[data-ankle-projected-path] select');
   assert.equal(await select.inputValue(),'1');await waitState(wrap,reduced?'reduced':'held');
   const first=await wrap.evaluate(e=>window.__batchSnapshot(e));
   if(reduced){await p.waitForFunction(()=>document.querySelector('[data-ankle-projected-path] select')?.disabled);assert(await select.isDisabled());assert.equal(await select.inputValue(),'1');assert(await pic.isVisible());assert.equal(first.starts,0);add({case:'direction',reduced,disabled:true,first});return;}
   // Native closed-select keyboard handling differs across headless platforms.
   // Verify focusable, labelled native control and actual selection/change; do
   // not claim platform keyboard option commitment from selectOption().
   assert(await select.isEnabled());assert.equal(await select.evaluate(e=>e.tagName),'SELECT');
   assert(await select.evaluate(e=>e.tabIndex>=0));await select.focus();
   assert(await select.evaluate(e=>e===document.activeElement));
   await select.selectOption('-1');
   assert.equal(await select.inputValue(),'-1');assert(await select.evaluate(e=>e===document.activeElement));
   await waitState(wrap,reduced?'reduced':'playing');
   if(!reduced){await p.waitForTimeout(500);await waitState(wrap,'held')}else assert(await pic.isVisible());
   const second=await wrap.evaluate(e=>window.__batchSnapshot(e));assert.equal(second.starts,reduced?0:first.starts+1);
   if(!reduced){assert.equal(second.history.draws,32);assert(second.history.activeMs<5000)}
   await p.waitForTimeout(800);assert.equal((await wrap.evaluate(e=>window.__batchSnapshot(e))).starts,second.starts);
   assert.deepEqual(errors,[]);if(!reduced){const rasters=await p.evaluate(()=>window.__batchMotion.circleRasters);assert.equal(rasters.length,2);for(const raster of rasters){assert.equal(raster.phases,33);assert.equal(raster.edge,0);assert.equal(raster.terminalDiff,0);assert(raster.bytes<=12*1024*1024);}}add({case:'direction',reduced,nativeSelectChange:true,focusable:true,headlessKeyboardOptionCommit:'not asserted',first,second});
 }finally{await c.close()}
}
async function directionFallback(browser,origin){
 const c=await initContext(browser,origin,375,'zh-TW');
 try{const {p,wrap,pic,errors}=await loadTarget(c,origin,'ankle-circles',defs['ankle-circles'],'zh-TW','detail');await waitState(wrap,'playing');
 const select=p.locator('[data-ankle-projected-path] select');assert(await select.isEnabled());
 await p.evaluate(()=>dispatchEvent(new Event('pagehide')));await waitState(wrap,'fallback');await p.waitForFunction(()=>document.querySelector('[data-ankle-projected-path] select')?.disabled);assert(await select.isDisabled());assert(await pic.isVisible());assert.deepEqual(errors,[]);add({case:'directionFallback',disabled:true});
 }finally{await c.close();}
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{
   for(const engine of enginesFor(chromium,webkit)){
     engineName=engine.name();const browser=await launchBrowser(engine);
     try{
       console.log('BROWSER',engineName,browser.version());
       const selected=process.env.QA_ID?Object.entries(defs).filter(([id])=>id===process.env.QA_ID):Object.entries(defs);
       const widths=process.env.QA_WIDTH?[Number(process.env.QA_WIDTH)]:[320,375,390],locales=process.env.QA_LOCALE?[process.env.QA_LOCALE]:['zh-TW','en'];
       for(const [id,def] of selected)for(const surface of ['catalog','detail']){
         for(const width of widths)for(const locale of locales)try{if(!process.env.QA_FOCUSED||(width===320&&locale==='zh-TW')||(width===390&&locale==='en'))await normal(browser,origin,id,def,width,locale,surface)}catch(e){fail({case:'normal',id,surface,width,locale},e)}
         if(process.env.QA_SKIP_FALLBACK!=='1')for(const kind of ['reduced','worker','webp','dual'])try{await fallback(browser,origin,id,def,surface,kind)}catch(e){fail({case:kind,id,surface},e)}
       }
       if(process.env.QA_LIFECYCLE==='1')for(const surface of ['catalog','detail'])for(const kind of ['deadline','hidden','pagehide','reduced-live'])try{await alphabetLifecycle(browser,origin,surface,kind)}catch(e){fail({case:kind,id:'ankle-alphabet',surface},e)}
       if(!process.env.QA_ID||process.env.QA_ID==='ankle-circles'){for(const reduced of [false,true])try{await direction(browser,origin,reduced)}catch(e){fail({case:'direction',reduced},e)}try{await directionFallback(browser,origin)}catch(e){fail({case:'directionFallback'},e)}}
     }finally{await browser.close()}
   }
 }finally{server.close()}
 console.log('END',rows.length,failures.length);if(failures.length)process.exitCode=1;
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
