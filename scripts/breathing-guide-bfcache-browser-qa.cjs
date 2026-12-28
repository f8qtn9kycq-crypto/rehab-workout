const {chromium,webkit}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=process.env.BREATHING_MOTION_QA_ROOT||path.resolve(__dirname,'../dist');
const source='seated-breath-pose.webp',sel='[data-guide-motion="'+source+'"]';
const mime={'.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname;if(p==='/away'){res.setHeader('Content-Type','text/html');return res.end('<html><body>Local navigation fixture</body></html>');}const f=path.join(dir,p);try{res.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}catch{res.writeHead(404);res.end();}});
const snapshot=stage=>stage.evaluate(e=>({state:e.dataset.guideMotionState,phase:e.dataset.guideMotionPhase,hidden:e.querySelector('canvas').hidden,width:e.querySelector('canvas').width,source:e.querySelector('img').naturalWidth}));
const waitPlaying=(p,selector)=>p.waitForFunction(s=>document.querySelector(s)?.dataset.guideMotionState==='playing',selector,{timeout:12000});
async function mount(p,picker){
 if(picker)await p.locator('[data-picker-move="4"]').click();
 else await p.locator('button[data-tab="guide"]:visible').click();
 const selector=picker?'#practice-picker '+sel:sel;
 const stage=p.locator(selector);await stage.waitFor({state:'visible'});await stage.scrollIntoViewIfNeeded();await waitPlaying(p,selector);return {stage,selector};
}
async function run(browser,origin,engine,test,mode){
 const c=await browser.newContext({viewport:{width:1280,height:900},serviceWorkers:'block'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await c.addInitScript(()=>{window.__cacheQA=[];window.__cacheEpoch=Math.random();for(const type of ['pagehide','pageshow'])addEventListener(type,e=>window.__cacheQA.push({type,persisted:e.persisted,trusted:e.isTrusted}));});
 try{
  if(test==='terminal404'){
   await c.route('**/'+source,r=>r.fulfill({status:404,body:'missing'}));
   await p.goto(origin+'/breathing/index.html');
   await p.locator('button[data-tab="guide"]:visible').click();
   const stage=p.locator(sel);await stage.scrollIntoViewIfNeeded();
   await p.waitForFunction(s=>{const i=document.querySelector(s+' img');return i.naturalWidth===1584&&i.currentSrc.endsWith('.png')},sel);
   const stopped=await snapshot(stage);assert(stopped.hidden);
   await p.evaluate(()=>{dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));});
   await p.waitForTimeout(350);assert.deepEqual(await snapshot(stage),stopped);
   assert.deepEqual(errors,[]);assert.equal(await p.evaluate(()=>localStorage.length),0);
   console.log('PASS',mode,engine,test,JSON.stringify(stopped));return;
  }
  await p.goto(origin+'/breathing/index.html');const {stage,selector}=await mount(p,test==='picker');
  const control=p.locator(test==='picker'?'#practice-picker [data-guide-motion-control]':'main [data-guide-motion-control]');
  if(test==='paused'){await control.click();assert.equal((await snapshot(stage)).state,'paused');}
  if(test==='reduced'){await p.emulateMedia({reducedMotion:'reduce'});await p.waitForFunction(s=>document.querySelector(s)?.dataset.guideMotionState==='reduced',selector);}
  if(mode==='trusted'){
   const epoch=await p.evaluate(()=>window.__cacheEpoch);
   await p.evaluate(url=>{const a=document.createElement('a');a.href=url;a.textContent='Local navigation fixture';document.body.append(a);a.click();},origin+'/away');
   await p.waitForURL('**/away',{waitUntil:'commit'});await p.goBack({waitUntil:'commit'});await p.waitForURL('**/breathing/index.html',{waitUntil:'commit'});
   await p.waitForTimeout(500);
   const evidence=await p.evaluate(()=>({epoch:window.__cacheEpoch,events:window.__cacheQA,nav:performance.getEntriesByType('navigation')[0]?.type}));
   const pair=evidence.epoch===epoch&&evidence.events.some(e=>e.type==='pagehide'&&e.trusted&&e.persisted)&&evidence.events.some(e=>e.type==='pageshow'&&e.trusted&&e.persisted);
   console.log('TRUSTED',engine,test,JSON.stringify(evidence));
   if(!pair){console.log('NOT VERIFIED genuine BFCache',engine,test);return;}
   try{await waitPlaying(p,selector);}catch(e){console.log('TRUSTED RESTORE RED',engine,JSON.stringify(await snapshot(stage)));throw e;}
  }else{
   await p.evaluate(persisted=>dispatchEvent(new PageTransitionEvent('pagehide',{persisted})),test!=='real-navigation');
   const stopped=await snapshot(stage);assert(stopped.hidden&&stopped.width===1);
   await p.waitForTimeout(150);assert.deepEqual(await snapshot(stage),stopped);
   // Non-persisted pageshow must never restart a halted instance.
   await p.evaluate(()=>dispatchEvent(new PageTransitionEvent('pageshow',{persisted:false})));
   await p.waitForTimeout(200);assert((await snapshot(stage)).hidden);
   if(test==='offscreen')await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
   await p.evaluate(()=>dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
   if(['paused','reduced','real-navigation'].includes(test)){
    await p.waitForTimeout(350);const d=await snapshot(stage);assert(d.hidden);
    if(test!=='real-navigation')assert.equal(await control.getAttribute('aria-checked'),'false');
   }else{
    if(test==='offscreen'){await p.waitForTimeout(350);assert((await snapshot(stage)).hidden);await stage.scrollIntoViewIfNeeded();}
    try{await waitPlaying(p,selector);}catch(e){console.log('SYNTHETIC RESTORE RED',engine,test,JSON.stringify(await snapshot(stage)));throw e;}
   }
  }
  const result=await snapshot(stage);console.log('PASS',mode,engine,test,JSON.stringify(result));
  assert.deepEqual(errors,[]);assert.equal(await p.evaluate(()=>localStorage.length),0);
 }finally{await c.close();}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{for(const engine of [chromium,webkit].filter(e=>!process.env.BREATHING_BFCACHE_ENGINE||e.name()===process.env.BREATHING_BFCACHE_ENGINE)){const browser=await engine.launch({ignoreDefaultArgs:['--disable-back-forward-cache'],...(process.env.BREATHING_BFCACHE_MODE==='trusted'&&engine.name()==='chromium'?{channel:'chromium'}:{})});try{const mode=process.env.BREATHING_BFCACHE_MODE||'synthetic';for(const test of process.env.BREATHING_BFCACHE_CASE?[process.env.BREATHING_BFCACHE_CASE]:mode==='trusted'?['active']:['active','picker','paused','reduced','offscreen','real-navigation','terminal404'])await run(browser,origin,engine.name(),test,mode);}finally{await browser.close();}}}finally{server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
