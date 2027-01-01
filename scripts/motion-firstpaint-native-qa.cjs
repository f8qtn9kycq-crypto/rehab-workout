// Actual changed-canvas timing. Record whether the original source response
// ended before 25% visibility rather than treating an uncached context as cold entry.
const {chromium,webkit,devices}=require(process.env.PW_PACKAGE||'playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const root=process.env.QA_DIST||path.join(__dirname,'../dist'),asset='/exercise-visuals/detail/shoulder-standing-arm-swings/breathing-style-v2.webp';
const mime={'.js':'text/javascript','.png':'image/png','.webp':'image/webp','.css':'text/css'},results=[];
const server=http.createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname;try{const f=root+(path.extname(p)?p:'/index.html');res.setHeader('Content-Type',mime[path.extname(f)]||'text/html');res.setHeader('Cache-Control',p===asset?'public,max-age=3600':'no-store');const b=fs.readFileSync(f);if(p===asset)setTimeout(()=>res.end(b),req.headers['x-qa-motion-delay']==='300'?300:100);else res.end(b)}catch{res.writeHead(404);res.end()}});
const locales=['zh-TW','en'];
async function checkLanguage(p,locale){
 const active=await p.locator('.app-language-switch [role="group"] button[aria-pressed="true"]').innerText();
 if(active.trim()!==(locale==='en'?'EN':'TW'))throw Error('Unexpected language for '+locale+': '+active);
}
const card=p=>p.locator('article').filter({has:p.locator('a[href^="/exercise/shoulder-standing-arm-swings"]')}).first().locator('[data-exercise-motion]');
const context=(b,locale)=>b.newContext({...devices['iPhone 13'],defaultBrowserType:undefined,locale,reducedMotion:'no-preference',serviceWorkers:'block'});
async function fixture(p,locale){
 await p.addInitScript(({language,asset})=>{
  localStorage.setItem('rehab.language.v1',language);localStorage.setItem('rehab.onboardingSeen.v1','true');
  window.__frames=[];window.__actual=[];window.__domDecodes=[];let base;
  const target=el=>el.closest('article')?.querySelector('a[href^="/exercise/shoulder-standing-arm-swings"]');
  const decode=HTMLImageElement.prototype.decode;
  HTMLImageElement.prototype.decode=function(){if(this.isConnected&&target(this)&&this.currentSrc===new URL(asset,location.href).href)window.__domDecodes.push(performance.now());return decode.call(this)};
  const prior=CanvasRenderingContext2D.prototype.resetTransform;
  CanvasRenderingContext2D.prototype.resetTransform=function(){const v=prior.call(this);if(this.canvas.width===394&&this.canvas.height===591&&this.canvas.closest('[data-exercise-motion]')&&target(this.canvas)&&window.__frames.length<4){const time=performance.now();window.__frames.push(time);const data=this.getImageData(0,0,394,591).data;if(!base){base=data.slice();window.__actual.push({time,changed:0})}else{let changed=0;for(let i=0;i<data.length;i+=4)if(Math.max(Math.abs(data[i]-base[i]),Math.abs(data[i+1]-base[i+1]),Math.abs(data[i+2]-base[i+2]))>8)changed++;window.__actual.push({time,changed})}}return v};
 },{language:locale,asset});
}
async function positionNear(m){await m.evaluate(el=>{const fig=el.querySelector('[data-motion-figure]')||el;window.scrollTo(0,Math.max(0,window.scrollY+fig.getBoundingClientRect().top-innerHeight-300))})}
async function holdSource(c,origin,delay=100){
 let release,requested=0;const gate=new Promise(r=>release=r);
 await c.route(origin+asset,async route=>{requested++;await gate;await route.continue({headers:{...route.request().headers(),'x-qa-motion-delay':String(delay)}}).catch(()=>{})});
 return {release,requested:()=>requested};
}
async function run(b,origin,mode,n,locale){
 const c=await context(b,locale);let gate;
 try{
  if(mode==='pending')gate=await holdSource(c,origin);
  const p=await c.newPage();await fixture(p,locale);await p.goto(origin+'/exercises?mode=all&bodyArea=shoulder',{waitUntil:'domcontentloaded'});
  const m=card(p);await m.waitFor();
  if(mode==='prefetch'){await positionNear(m);await p.waitForTimeout(400);if(await p.evaluate(()=>window.__frames.length)!==0)throw Error('offscreen frames present');}
  await m.evaluate(el=>{window.__enter=0;new IntersectionObserver((a,o)=>{if(a[0].intersectionRatio>=.25&&!window.__enter){window.__enter=a[0].time;o.disconnect()}},{threshold:[.25]}).observe(el.querySelector('[data-motion-figure]')||el)});
  await m.scrollIntoViewIfNeeded();
  if(gate){await p.waitForFunction(()=>window.__enter>0,{},{timeout:5000});gate.release();}
  await p.waitForFunction(()=>window.__enter>0&&window.__actual.some(x=>x.changed>=30),{},{timeout:5000});
  const result=await p.evaluate(asset=>{
   const entry=window.__enter,actual=window.__actual.find(x=>x.changed>=30);
   const ends=performance.getEntriesByName(new URL(asset,location.href).href,'resource').map(x=>x.responseEnd).filter(x=>x>0);
   const responseEnd=ends.length?Math.min(...ends):null;
   return {ms:actual.time-entry,firstDraw:window.__frames[0]-entry,changed:actual.changed,drawsUntilMotion:window.__actual.indexOf(actual)+1,entry,responseEnd,responseDelta:responseEnd===null?null:responseEnd-entry,downloadState:responseEnd===null?'unknown':responseEnd<=entry?'downloaded':'pending',domDecodeBeforeEntry:window.__domDecodes.filter(t=>t<entry).length};
  },asset);
  await checkLanguage(p,locale);return {mode,n,locale,...result};
 }finally{gate?.release();await c.close();}
}
// Abortable near-image warmup: force the original request to remain in
// flight until the figure actually sits near, then delay its response 300ms.
async function warmLoadCase(b,origin,name,locale,kind){
 const c=await context(b,locale),gate=await holdSource(c,origin,300);
 try{
  const p=await c.newPage();await fixture(p,locale);await p.goto(origin+'/exercises?mode=all&bodyArea=shoulder',{waitUntil:'domcontentloaded'});
  const m=card(p);await m.waitFor();await positionNear(m);await p.waitForTimeout(100);
  if(!gate.requested())throw Error('original request did not start in near band');
  if(await p.evaluate(()=>window.__domDecodes.length||window.__frames.length))throw Error('decode/draw occurred before source response');
  if(kind==='pagehide')await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide')));
  if(kind==='reduced')await p.emulateMedia({reducedMotion:'reduce'});
  if(kind==='unmount'){
   await p.locator('a[href="/"]:visible').first().click();
   await m.waitFor({state:'detached'});
  }
  gate.release();
  if(kind==='ready'){
   await p.waitForFunction(()=>window.__domDecodes.length===1,{},{timeout:5000});
   await p.waitForTimeout(150);
  }else await p.waitForTimeout(650);
  const stats=await p.evaluate(()=>({decodes:window.__domDecodes.length,draws:window.__frames.length}));
  if(stats.decodes!==(kind==='ready'?1:0)||stats.draws!==0)throw Error(kind+' near response: '+JSON.stringify(stats));
  console.log(JSON.stringify({name,locale,case:'near lazy response '+kind,...stats,pass:true}));
 }finally{gate.release();await c.close();}
}
async function earlyCancel(b,origin,name,locale){
 const c=await b.newContext({...devices['iPhone 13'],defaultBrowserType:undefined,locale,reducedMotion:'no-preference',serviceWorkers:'block'});
 try{
 const p=await c.newPage();
 await p.addInitScript(language=>{
  localStorage.setItem('rehab.language.v1',language);localStorage.setItem('rehab.onboardingSeen.v1','true');
  window.__drawCount=0;const reset=CanvasRenderingContext2D.prototype.resetTransform;
  CanvasRenderingContext2D.prototype.resetTransform=function(){const value=reset.call(this);if(this.canvas.width===394&&this.canvas.height===591&&this.canvas.closest('[data-exercise-motion]')&&this.canvas.closest('article')?.querySelector('a[href^="/exercise/shoulder-standing-arm-swings"]')){window.__drawCount++;if(window.__drawCount===1)queueMicrotask(()=>window.dispatchEvent(new PageTransitionEvent('pagehide')))}return value};
 },locale);
 await p.goto(origin+'/exercises?mode=all&bodyArea=shoulder',{waitUntil:'domcontentloaded'});
 const m=p.locator('article').filter({has:p.locator('a[href^="/exercise/shoulder-standing-arm-swings"]')}).first().locator('[data-exercise-motion]');
 await m.scrollIntoViewIfNeeded();await p.waitForFunction(()=>window.__drawCount===1,{},{timeout:5000});
 await p.waitForTimeout(350);const count=await p.evaluate(()=>window.__drawCount);
 if(count!==1)throw Error(name+' drew after pagehide: '+count);
 if(await m.locator('canvas').isVisible())throw Error(name+' canvas still visible after pagehide');
 await checkLanguage(p,locale);
 console.log(JSON.stringify({name,locale,case:'pagehide between neutral and first transition',draws:count,pass:true}));
 }finally{await c.close()}
}

// Strict raw timing validation. Invalid, duplicated or missing samples may
// not disappear from a P95 calculation; report all attempted trials.
function summarize(rows,attempts=31){
 const seen=new Set();
 const valid=rows.filter(r=>{if(!Number.isFinite(r.entry)||!Number.isFinite(r.responseEnd)||!Number.isFinite(r.responseDelta)||Math.abs((r.responseEnd-r.entry)-r.responseDelta)>1e-6||r.downloadState!==(r.responseDelta<=0?'downloaded':'pending')||r.responseDelta>r.firstDraw||(r.mode==='pending'&&(r.downloadState!=='pending'||r.responseDelta<100))||!Number.isInteger(r.n)||r.n<0||r.n>=attempts||seen.has(r.n)||r.error||!Number.isFinite(r.ms)||!Number.isFinite(r.firstDraw)||r.ms<0||r.firstDraw<0||r.firstDraw>r.ms||!Number.isInteger(r.changed)||r.changed<30||!Number.isInteger(r.drawsUntilMotion)||r.drawsUntilMotion<2||r.drawsUntilMotion>4)return false;seen.add(r.n);return true;});
 const values=valid.map(r=>r.ms).sort((a,b)=>a-b);
 const p95=values[Math.ceil(.95*values.length)-1];
 return {attempts:rows.length,valid:values.length,p95,within200:values.filter(x=>x<=200).length,pass:rows.length===attempts&&values.length===attempts&&Number.isFinite(p95)&&p95<=200};
}
const sample={n:0,ms:200,firstDraw:100,changed:30,drawsUntilMotion:2,entry:500,responseEnd:400,responseDelta:-100,downloadState:'downloaded',mode:'baseline'};
if(!summarize([sample],1).pass)throw Error('positive timing control failed');
for(const invalid of [{ms:200.4},{ms:-1},{ms:NaN},{firstDraw:-.1},{firstDraw:201},{changed:29},{drawsUntilMotion:1},{drawsUntilMotion:5},{n:1},{error:'timeout'},{responseEnd:null},{responseDelta:5},{downloadState:'pending'},{mode:'pending'},{responseEnd:650,responseDelta:150,downloadState:'pending'},{mode:'pending',responseEnd:550,responseDelta:50,downloadState:'pending'}]){
 if(summarize([{...sample,...invalid}],1).pass)throw Error('negative timing control escaped: '+JSON.stringify(invalid));
}
if(summarize([sample,sample],2).pass||summarize([sample],2).pass)throw Error('duplicate/missing timing control escaped');
if(process.env.QA_GUARD_ONLY){console.log('timing guard positive 1/1 negative 18/18');process.exit(0);}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{
  const engines=[['chromium',chromium],['webkit',webkit]],attempts=Number(process.env.QA_TRIALS||31),modes=['baseline','prefetch','pending'];
  if(!Number.isInteger(attempts)||attempts<1||attempts>31)throw Error('invalid trial count');
  await Promise.all(engines.map(async([name,e])=>{const b=await e.launch();try{
   for(const locale of locales){
    for(const kind of ['ready','pagehide','reduced','unmount'])await warmLoadCase(b,origin,name,locale,kind);
    if(!process.env.QA_WARM_ONLY){for(let n=0;n<attempts;n++)for(const mode of modes){
     try{const r={name,...await run(b,origin,mode,n,locale)};results.push(r);console.log(JSON.stringify(r))}
     catch(e){const r={name,locale,mode,n,error:String(e)};results.push(r);console.log(JSON.stringify(r))}
    }await earlyCancel(b,origin,name,locale);}
   }
  }finally{await b.close()}}));
  if(!process.env.QA_WARM_ONLY)for(const [name] of engines)for(const locale of locales)for(const mode of modes){
   const rows=results.filter(r=>r.name===name&&r.locale===locale&&r.mode===mode),summary=summarize(rows,attempts);
   const downloaded=rows.filter(r=>r.downloadState==='downloaded').length,pending=rows.filter(r=>r.downloadState==='pending').length;
   console.log(JSON.stringify({name,locale,mode,...summary,downloaded,pending}));
   // Pending is an explicit diagnostic of the broader requirement; never
   // pretend its misses constitute a pass. Same integrity rules apply.
   if(summary.valid!==attempts||!summary.pass)process.exitCode=1;
  }
  if(process.env.QA_RESULT)fs.writeFileSync(process.env.QA_RESULT,JSON.stringify(results,null,2));
 }finally{server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
