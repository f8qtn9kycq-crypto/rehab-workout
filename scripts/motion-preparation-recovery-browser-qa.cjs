// Browser regression for bounded recovery after a cyclic preparation deadline.
// Synthetic localhost fixture: no actual exercise/session data or external calls.
const { chromium, webkit, devices } = require(process.env.PW_PACKAGE || 'playwright');
const assert = require('node:assert/strict'), http=require('node:http'), fs=require('node:fs'), path=require('node:path');
const root=process.env.QA_DIST||path.join(__dirname,'../dist');
const id='shoulder-standing-arm-swings', asset='/exercise-visuals/detail/'+id+'/breathing-style-v2.webp';
const types={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname;try{res.setHeader('Content-Type',types[path.extname(p)]||'text/html');res.setHeader('Cache-Control','no-store');res.end(fs.readFileSync(path.join(root,path.extname(p)?p:'index.html')))}catch{res.writeHead(404);res.end()}});
async function run(b,engine,origin,surface,mode,width,locale='zh-TW'){
 const c=await b.newContext({...devices['iPhone 13'],defaultBrowserType:undefined,viewport:{width,height:844},serviceWorkers:'block',locale,reducedMotion:mode==='reduced'?'reduce':'no-preference'});
 const errors=[],states=[];let requests=0,unique=0,cycleDraws=0;
 try{
  await c.addInitScript(({language,surface,id})=>{localStorage.setItem('rehab.language.v1',language);localStorage.setItem('rehab.onboardingSeen.v1','true');localStorage.setItem('rehab.trainingLogs.v2','[]');localStorage.setItem('rehab.manualWorkouts.v1','[]');window.__motionFrames=[];const prior=CanvasRenderingContext2D.prototype.resetTransform;CanvasRenderingContext2D.prototype.resetTransform=function(){const result=prior.call(this);if(this.canvas.width===394&&this.canvas.height===591&&this.canvas.closest('[data-exercise-motion]')&&(
    surface!=='detail'
     ? this.canvas.closest('article')?.querySelector('a[href^="/exercise/'+id+'"]')
     : this.canvas.closest('#overview')
   )){let v=2166136261;const d=this.getImageData(0,0,394,591).data;for(let i=0;i<d.length;i+=31)v=Math.imul(v^d[i],16777619);if(window.__motionFrames.length<160)window.__motionFrames.push(v>>>0);}return result;};},{language:locale,surface,id});
  await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();if(u.pathname===asset){requests++;if(mode==='error')return r.fulfill({status:404,body:'missing'});if(mode==='persistent'||(['transient','paused','hidden'].includes(mode)&&requests===1)){await new Promise(resolve=>setTimeout(resolve,mode==='persistent'?19000:9500));try{return await r.continue()}catch{return;}}}return r.continue()});
  const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
  await p.goto(origin+(surface==='search'?'/exercises?view=search&mode=all&bodyArea=all&q=qaNoSwingMatch7265':surface==='catalog'?'/exercises?mode=all&bodyArea=shoulder':'/exercise/'+id),{waitUntil:'domcontentloaded'});
  const target=surface!=='detail'?p.locator('article').filter({has:p.locator('a[href^="/exercise/'+id+'"]')}).first():p.locator('#overview');
  if(surface==='search'){
   const field=p.locator('input[type="search"]:visible'),query=locale==='en'?'Standing arm swings':'站姿擺臂';
   assert.equal(await field.inputValue(),'qaNoSwingMatch7265');
   assert.equal(await target.count(),0,'target mounted before search');
   assert.equal(requests,0,'target source preloaded before search');
   assert.equal(await p.evaluate(()=>window.__motionFrames.length),0);
   await field.fill(query);
   await target.waitFor({state:'visible'});
   assert.equal(await field.inputValue(),query);
   assert.equal(new URL(p.url()).searchParams.get('q'),query);
   assert((await target.innerText()).includes(query),'missing localized search title');
  }
  const m=target.locator('[data-exercise-motion]');await m.evaluate(el=>{window.__motionStates=[el.dataset.motionState];new MutationObserver(()=>window.__motionStates.push(el.dataset.motionState)).observe(el,{attributes:true,attributeFilter:['data-motion-state']});});await m.scrollIntoViewIfNeeded();
  const activeLanguage=await p.locator('.app-language-switch [role="group"] button[aria-pressed="true"]').innerText();
  assert.equal(activeLanguage.trim(),locale==='en'?'EN':'TW','unexpected active UI language');
  const sample=async(label)=>states.push([label,await m.getAttribute('data-motion-state')]);
  if(mode==='transient'||mode==='normal'){
   await p.waitForFunction(()=>window.__motionFrames.length>=121,{},{timeout:30000});
   const frames=await p.evaluate(()=>window.__motionFrames);cycleDraws=frames.length;unique=new Set(frames.slice(0,40)).size;assert(unique>=20);for(let i=0;i<121;i++)assert.equal(frames[i],frames[i%40]);
   await sample('three exact cycles');assert.equal(states.at(-1)[1],'playing');if(mode==='transient'){const events=await p.evaluate(()=>window.__motionStates);states.push(['events',events]);
    const transitions=events.filter((state,i)=>state!==events[i-1]);
    const retries=transitions.filter(state=>state==='loading'||state==='fallback');
    assert.deepEqual(retries,['loading','fallback','loading'],'expected exactly one timeout and retry');
    assert(requests>=1&&requests<=2,'unexpected source requests='+requests);
   }
  }else if(mode==='persistent'){
   await p.waitForTimeout(19500);await sample('after bounded retry');assert.equal(states.at(-1)[1],'failed');assert(requests>=1&&requests<=2,'unexpected source requests='+requests);const n=requests;
   await p.waitForTimeout(3500);assert.equal(requests,n);assert.equal(await m.getAttribute('data-motion-state'),'failed');
   const events=await p.evaluate(()=>window.__motionStates);
   states.push(['events',events]);
   const sequence=events.filter((state,i)=>state!==events[i-1]).filter(state=>state!=='idle');
   assert.deepEqual(sequence,['loading','fallback','loading','failed'],'persistent timeout must retry once then fail');
  }else if(mode==='paused'){
   await p.waitForFunction(()=>window.__motionStates.some((state,i,events)=>state==='fallback'&&events.slice(0,i).includes('loading')),null,{timeout:15000,polling:20});
   await p.locator('button[data-motion-more-trigger]').click();
   await p.locator('#mobile-more-nav button[data-motion-page-control]').click();
   await p.waitForTimeout(2500);await sample('paused after timeout');assert.equal(states.at(-1)[1],'paused');assert.equal(await p.evaluate(()=>window.__motionFrames.length),0);
  }else if(mode==='hidden'){
   await p.waitForFunction(()=>window.__motionStates.some((state,i,events)=>state==='fallback'&&events.slice(0,i).includes('loading')),null,{timeout:15000,polling:20});
   await p.evaluate(()=>window.scrollTo(0,0));
   const outsideViewport=el=>{const rect=el.getBoundingClientRect();return rect.height>0&&(rect.bottom<=0||rect.top>=innerHeight);};
   await p.waitForFunction(outsideViewport,await m.elementHandle(),{timeout:1500});
   await p.waitForTimeout(2500);assert(await m.evaluate(outsideViewport),'target re-entered viewport');await sample('offscreen after timeout');assert.notEqual(states.at(-1)[1],'playing');assert.equal(await p.evaluate(()=>window.__motionFrames.length),0);await m.scrollIntoViewIfNeeded();await p.waitForFunction(()=>window.__motionFrames.length>=5,{},{timeout:15000});await sample('returned');assert.equal(states.at(-1)[1],'playing');
  }else if(mode==='reduced'||mode==='error'){
   const expectedState=mode==='reduced'?'reduced':'failed';
   await p.waitForFunction(({el,state})=>el.dataset.motionState===state,{el:await m.elementHandle(),state:expectedState},{timeout:12000});
   const image=m.locator('picture[data-frozen-art-picture="catalog"] img');
   const expected=mode==='error'?'/exercise-visuals/movements/'+id+'.png':asset;
   await image.waitFor({state:'visible',timeout:12000});
   await p.waitForFunction(({img,url})=>img.complete&&img.naturalWidth>0&&img.naturalHeight>0&&img.currentSrc===url,
     {img:await image.elementHandle(),url:origin+expected},{timeout:12000});
   await image.evaluate(img=>img.decode());
   assert.equal(await image.evaluate(img=>img.currentSrc),origin+expected);
   assert(await image.isVisible());assert.equal(await m.locator('canvas').count(),1);assert(!(await m.locator('canvas').isVisible()));
   if(mode==='error')assert(requests>0,'source 404 was not exercised');
   await p.waitForTimeout(2300);await sample(mode);assert.equal(states.at(-1)[1],mode==='reduced'?'reduced':'failed');assert.equal(await p.evaluate(()=>window.__motionFrames.length),0);
  }
  assert(!(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth)));assert.deepEqual(errors,[]);assert.deepEqual(await p.evaluate(()=>[localStorage.getItem('rehab.trainingLogs.v2'),localStorage.getItem('rehab.manualWorkouts.v1')]),['[]','[]']);
  console.log(JSON.stringify({pass:true,engine,surface,mode,width,locale,states,requests,cycleDraws,unique}));
 }catch(e){console.log(JSON.stringify({pass:false,engine,surface,mode,width,locale,states,requests,error:String(e)}));throw e;}finally{await c.close();}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;try{
 const engines=[['chromium',chromium],['webkit',webkit]], all=await Promise.allSettled(engines.map(async([name,type])=>{const b=await type.launch();try{if(process.env.RED_ONLY)await run(b,name,origin,'catalog','transient',390);else{for(const locale of ['zh-TW','en']){
   for(const surface of ['catalog','detail','search'])for(const width of [320,375,390])await run(b,name,origin,surface,'transient',width,locale);
   for(const mode of ['normal','persistent','paused','hidden','reduced','error'])await run(b,name,origin,'catalog',mode,390,locale);
  }}}finally{await b.close()}}));for(const v of all)if(v.status==='rejected'){console.error(v.reason);process.exitCode=1;}
}finally{server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
