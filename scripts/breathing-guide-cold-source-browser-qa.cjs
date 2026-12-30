const {chromium,webkit}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=process.env.BREATHING_MOTION_QA_ROOT||path.resolve(__dirname,'../dist');
const source='seated-breath-pose.webp',sel='[data-guide-motion="'+source+'"]';
const mime={'.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname,f=path.join(dir,p);try{res.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f))}catch{res.writeHead(404);res.end()}});
const state=stage=>stage.evaluate(el=>({state:el.dataset.guideMotionState,phase:el.dataset.guideMotionPhase,canvasHidden:el.querySelector('canvas').hidden,width:el.querySelector('img').naturalWidth,src:el.querySelector('img').currentSrc,errorHidden:el.querySelector('.guide-motion-error').hidden,sourceVisible:getComputedStyle(el.querySelector('picture')).opacity==='1'}));
async function run(browser,origin,engine,test){
 const context=await browser.newContext({viewport:{width:1280,height:900},serviceWorkers:'block'});
 let unblock,requested;const blocked=new Promise(r=>unblock=r),imageRequested=new Promise(r=>requested=r);
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();
  if(u.pathname.endsWith('/'+source)){
   requested();
   if(test==='slow'||test==='offscreen')await blocked;
   if(test==='webp404'||test==='dual404')return route.fulfill({status:404,body:'missing'});
  }
  if(test==='dual404'&&u.pathname.endsWith('/'+source.replace('.webp','.png')))return route.fulfill({status:404,body:'missing'});
  return route.continue();
 });
 const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.goto(origin+'/breathing/index.html');
  await p.locator('button[data-tab="guide"]:visible').click();
  const stage=p.locator(sel);await stage.waitFor({state:'visible'});
  // Real cold click first, with scroll only when the full image is outside the viewport.
  const initial=await stage.evaluate(el=>({rect:el.getBoundingClientRect().toJSON(),viewport:innerHeight,source:el.querySelector('img').currentSrc,state:el.dataset.guideMotionState}));
  console.log('COLD',engine,test,JSON.stringify(initial));
  await stage.scrollIntoViewIfNeeded();
  if(test==='slow'||test==='offscreen'){
   await Promise.race([imageRequested,new Promise((_,reject)=>setTimeout(()=>reject(Error('No image request')),8000))]);
   if(test==='offscreen'){
    const other='[data-guide-motion="supine-breath-pose.webp"]';
    await p.locator(other).scrollIntoViewIfNeeded();
    await p.waitForFunction(s=>{const r=document.querySelector(s).getBoundingClientRect();return r.bottom<=0||r.top>=innerHeight},sel);
    // Delayed first image must not consume the sole active motion slot.
    await p.waitForFunction(s=>document.querySelector(s)?.dataset.guideMotionState==='playing',other,{timeout:14000});
    console.log('OTHER PLAYING WHILE SEATED REQUEST BLOCKED',engine);
   }
   await p.waitForTimeout(4700);
   const before=await state(stage);console.log('DELAY',engine,test,JSON.stringify(before));
   assert.notEqual(before.state,'failed');assert(before.canvasHidden);
   assert.notEqual(before.state,'loading','unloaded image must not occupy active render slot');
   unblock();
   await p.waitForFunction(s=>document.querySelector(s+' img').naturalWidth===1584,sel,{timeout:10000});
   if(test==='offscreen'){
    await p.waitForTimeout(250);assert((await state(stage)).canvasHidden);
    await stage.scrollIntoViewIfNeeded();
   }
  }
  if(test==='webp404'){
   await p.waitForFunction(s=>{const i=document.querySelector(s+' img');return i.naturalWidth===1584&&i.currentSrc.endsWith('.png')},sel,{timeout:10000});
   const result=await state(stage);assert(result.canvasHidden&&result.sourceVisible&&result.errorHidden);console.log('PASS',engine,test,JSON.stringify(result));
  }else if(test==='dual404'){
   await stage.locator('.guide-motion-error').waitFor({state:'visible',timeout:10000});const result=await state(stage);assert(result.canvasHidden&&!result.errorHidden);console.log('PASS',engine,test,JSON.stringify(result));
  }else{
   await p.waitForFunction(s=>document.querySelector(s)?.dataset.guideMotionState==='playing',sel,{timeout:14000});
   const first=await state(stage);await p.waitForFunction(({s,phase})=>document.querySelector(s)?.dataset.guideMotionPhase!==phase,{s:sel,phase:first.phase},{timeout:3000});
   const result=await state(stage);assert.equal(result.state,'playing');assert.equal(result.width,1584);assert(result.src.endsWith(source)&&!result.canvasHidden&&result.errorHidden&&!result.sourceVisible);console.log('PASS',engine,test,JSON.stringify(result));
  }
  assert.deepEqual(errors,[]);assert.equal(await p.evaluate(()=>localStorage.length),0);
 }finally{unblock();await context.close();}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{for(const engine of [chromium,webkit]){const browser=await engine.launch();try{for(const test of process.env.BREATHING_COLD_CASE?[process.env.BREATHING_COLD_CASE]:['normal','slow','offscreen','webp404','dual404'])await run(browser,origin,engine.name(),test);}finally{await browser.close()}}}finally{server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
