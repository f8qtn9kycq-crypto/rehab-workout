// Real same-document BFCache test. Fresh Back navigation is not BFCache evidence.
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.QA_DIST||path.resolve(__dirname,'../dist'),out=process.env.QA_RESULT||path.join(require('node:os').tmpdir(),'exercise-motion-bfcache-results.json'),mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((q,r)=>{const p=new URL(q.url,'http://localhost').pathname;if(p==='/away'){r.setHeader('Content-Type','text/html');return r.end('<html><body>Local QA away fixture</body></html>');}try{r.setHeader('Content-Type',mime[path.extname(p)]||'text/html');r.end(fs.readFileSync(path.join(root,path.extname(p)?p:'index.html')))}catch{r.writeHead(404);r.end()}});
const snapshot=async(p,selector)=>p.locator(selector).evaluate(e=>({state:e.dataset.motionState,canvas:e.querySelector('canvas')?.width,control:document.querySelector('[data-motion-page-control]')?.getAttribute('aria-checked'),draws:window.__draws,workers:window.__workers,events:window.__navEvents,epoch:window.__epoch,visible:e.querySelector('[data-motion-figure]').getBoundingClientRect().bottom>0&&e.querySelector('[data-motion-figure]').getBoundingClientRect().top<innerHeight,storage:JSON.stringify(Object.entries(localStorage).sort())}));
async function test(b,origin,engine,surface,kind){
 const c=await b.newContext({viewport:{width:375,height:844},locale:'en',serviceWorkers:'block'});try{
 await c.addInitScript(({origin,kind})=>{if(location.origin!==origin)return;localStorage.setItem('rehab.language.v1','en');localStorage.setItem('rehab.onboardingSeen.v1','true');window.__draws=0;window.__workers=0;window.__epoch=Math.random();window.__navEvents=[];for(const type of ['pagehide','pageshow'])addEventListener(type,e=>window.__navEvents.push({type,trust:e.isTrusted,persisted:e.persisted,draws:window.__draws}));
 for(const f of ['drawImage','putImageData']){const native=CanvasRenderingContext2D.prototype[f];CanvasRenderingContext2D.prototype[f]=function(...args){const ret=native.apply(this,args);if(this.canvas.closest('[data-exercise-motion]'))window.__draws++;return ret;};}
 const native=window.Worker;window.Worker=function(...args){window.__workers++;return new native(...args)};window.Worker.prototype=native.prototype;
 },{origin,kind});
 // Only loopback traffic; full document navigation via a local same-origin anchor.
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();if(kind==='worker404'&&u.pathname.includes('seatedSoleusMotion.worker'))return r.fulfill({status:404,body:'missing'});return r.continue();});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));const id=kind==='finite'?'ankle-gastrocnemius-stretch':'ankle-seated-soleus-raise';
 const url=surface==='detail'?'/exercise/'+id:'/exercises?mode=all&bodyArea=all&view=search&q='+encodeURIComponent('Seated bent-knee calf raise');
 const selector=surface==='detail'?'#overview [data-exercise-motion]':'article:has(a[href^="/exercise/'+id+'?"]) [data-exercise-motion]';
 await p.goto(origin+url);const wrap=p.locator(selector);await wrap.waitFor({timeout:10000});await wrap.scrollIntoViewIfNeeded();
 const waiting=async(states)=>p.waitForFunction(({selector,states})=>states.includes(document.querySelector(selector)?.dataset.motionState),{selector,states},{timeout:15000});
 await waiting([kind==='finite'?'held':kind==='worker404'?'failed':'playing']);
 if(kind==='offscreen'){await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));await waiting(['fallback']);}
 if(kind==='paused'){await p.locator('[data-motion-page-control]').click();await waiting(['paused']);}
 if(kind==='reduced'){await p.emulateMedia({reducedMotion:'reduce'});await waiting(['reduced']);}
 const before=await snapshot(p,selector);
 if(kind==='synthetic') {await p.evaluate(()=>{dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));});}
 else{
  await p.evaluate(href=>{const a=document.createElement('a');a.href=href;document.body.append(a);a.click()},origin+'/away');
  await p.waitForURL('**/away',{waitUntil:'commit'});await p.goBack({waitUntil:'commit'});await p.waitForURL(origin+url,{waitUntil:'commit'});
 }
 await p.waitForTimeout(9500);
 const after=await snapshot(p,selector);
 const genuine=before.epoch===after.epoch&&after.events.some(e=>e.type==='pagehide'&&e.trust&&e.persisted)&&after.events.some(e=>e.type==='pageshow'&&e.trust&&e.persisted);
 const restored=after.state==='playing'&&after.canvas>1&&after.draws>before.draws;
 assert.deepEqual(errors,[]);assert.equal(before.storage,after.storage);
 const baseline=process.env.QA_BASELINE==='1';
 let classification='NOT VERIFIED genuine BFCache';
 if(kind==='synthetic'){
   assert.equal(after.state,'fallback');assert.equal(after.workers,before.workers);assert.equal(after.draws,before.draws);classification='synthetic negative PASS';
 } else if(genuine){
   if(kind==='active'){
     if(baseline){assert.equal(after.state,'fallback');assert.equal(after.workers,before.workers);assert.equal(after.draws,before.draws);}
     else{assert.equal(after.state,'playing');assert.equal(after.control,'true');assert.equal(after.workers,before.workers+1);assert(after.draws-before.draws>100);assert(after.canvas>1);}
   }else if(kind==='offscreen'){
     assert.equal(after.state,'fallback');assert.equal(after.workers,before.workers);assert.equal(after.draws,before.draws);assert.equal(after.visible,false);
     if(!baseline){await wrap.scrollIntoViewIfNeeded();await waiting(['playing']);const resumed=await snapshot(p,selector);assert.equal(resumed.workers,before.workers+1);}
   }else{
     assert.equal(after.state,before.state);assert.equal(after.workers,before.workers);assert.equal(after.draws,before.draws);
   }
   classification=baseline?'expected baseline evidence':'trusted PASS';
 }
 return {engine,surface,kind,genuine,restored,classification,before,after,errors};
 }finally{await c.close();}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,rows=[];try{
 for(const engine of [chromium,webkit].filter(e=>!process.env.QA_ENGINE||e.name()===process.env.QA_ENGINE)){const b=await engine.launch(engine.name()==='chromium'?{ignoreDefaultArgs:['--disable-back-forward-cache'],channel:'chromium'}:{});try{for(const [surface,kind] of (process.env.QA_CASES||'detail:active,detail:paused,detail:reduced,detail:finite,catalog:active,detail:synthetic,detail:worker404,detail:offscreen').split(',').map(c=>c.split(':'))){try{const row=await test(b,origin,engine.name(),surface,kind);rows.push(row);console.log(JSON.stringify(row));}catch(e){rows.push({engine:engine.name(),surface,kind,error:String(e)});console.error(engine.name(),surface,kind,e.message);}fs.writeFileSync(out,JSON.stringify(rows,null,2));}}finally{await b.close();}}
}finally{server.close();}if(rows.some(r=>r.error))process.exitCode=1;if(process.env.QA_REQUIRE_TRUSTED==='1'){const active=rows.filter(r=>r.engine==='chromium'&&r.kind==='active');if(!active.length||!active.every(r=>r.genuine))process.exitCode=1;}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
