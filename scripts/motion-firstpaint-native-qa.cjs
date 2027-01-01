// Controlled localhost source delay 100ms; measure actual >=30 changed pixels, not merely draw callbacks. 31 cold and 31 near-warm trials in each engine and locale.
const {chromium,webkit,devices}=require(process.env.PW_PACKAGE||'playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');const root=process.env.QA_DIST||path.join(__dirname,'../dist'),asset='/exercise-visuals/detail/shoulder-standing-arm-swings/breathing-style-v2.webp',mod='/assets/'+fs.readdirSync(root+'/assets').find(x=>x.startsWith('standingArmSwingRenderer-')&&x.endsWith('.js'));const mime={'.js':'text/javascript','.png':'image/png','.webp':'image/webp','.css':'text/css'};let reqs=0;const results=[];const server=http.createServer((req,res)=>{let p=new URL(req.url,'http://localhost').pathname;try{let f=root+(path.extname(p)?p:'/index.html');res.setHeader('Content-Type',mime[path.extname(f)]||'text/html');res.setHeader('Cache-Control',p===asset||p===mod?'public,max-age=3600':'no-store');const b=fs.readFileSync(f);if(p===mod){reqs++;setTimeout(()=>res.end(b),180)}else if(p===asset){setTimeout(()=>res.end(b),100)}else res.end(b)}catch{res.writeHead(404);res.end()}});
const locales=['zh-TW','en'];
async function checkLanguage(p,locale){
 const active=await p.locator('.app-language-switch [role="group"] button[aria-pressed="true"]').innerText();
 if(active.trim()!==(locale==='en'?'EN':'TW'))throw Error('Unexpected language for '+locale+': '+active);
}
async function run(b,origin,mode,n,locale){const c=await b.newContext({...devices['iPhone 13'],defaultBrowserType:undefined,locale,reducedMotion:'no-preference',serviceWorkers:'block'});try{const p=await c.newPage();await p.addInitScript(language=>{localStorage.setItem('rehab.language.v1',language);localStorage.setItem('rehab.onboardingSeen.v1','true');window.__frames=[];window.__actual=[];let base;const prior=CanvasRenderingContext2D.prototype.resetTransform;CanvasRenderingContext2D.prototype.resetTransform=function(){const v=prior.call(this);if(this.canvas.width===394&&this.canvas.height===591&&this.canvas.closest('[data-exercise-motion]')&&this.canvas.closest('article')?.querySelector('a[href^="/exercise/shoulder-standing-arm-swings"]')&&window.__frames.length<4){const time=performance.now();window.__frames.push(time);const data=this.getImageData(0,0,394,591).data;if(!base){base=data.slice();window.__actual.push({time,changed:0})}else{let changed=0;for(let i=0;i<data.length;i+=4)if(Math.max(Math.abs(data[i]-base[i]),Math.abs(data[i+1]-base[i+1]),Math.abs(data[i+2]-base[i+2]))>8)changed++;window.__actual.push({time,changed})}}return v}},locale);await p.goto(origin+'/exercises?mode=all&bodyArea=shoulder',{waitUntil:'domcontentloaded'});const m=p.locator('article').filter({has:p.locator('a[href^="/exercise/shoulder-standing-arm-swings"]')}).first().locator('[data-exercise-motion]');await m.waitFor();if(mode==='prefetch'){await m.evaluate(el=>{const fig=el.querySelector('[data-motion-figure]')||el;window.scrollTo(0,Math.max(0,window.scrollY+fig.getBoundingClientRect().top-innerHeight-300))});await p.waitForTimeout(400);const before=await p.evaluate(()=>window.__frames.length);if(before!==0)throw Error('offscreen frames='+before);}await m.evaluate(el=>{window.__enter=0;new IntersectionObserver((a,o)=>{if(a[0].intersectionRatio>=.25&&!window.__enter){window.__enter=a[0].time;o.disconnect()}},{threshold:[.25]}).observe(el.querySelector('[data-motion-figure]')||el)});await m.scrollIntoViewIfNeeded();await p.waitForFunction(()=>window.__enter>0&&window.__actual.some(x=>x.changed>=30),{},{timeout:5000});const result=await p.evaluate(()=>({ms:window.__actual.find(x=>x.changed>=30).time-window.__enter,firstDraw:window.__frames[0]-window.__enter,changed:window.__actual.find(x=>x.changed>=30).changed,drawsUntilMotion:window.__actual.findIndex(x=>x.changed>=30)+1}));await checkLanguage(p,locale);return {mode,n,locale,...result}}finally{await c.close()}}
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
 const valid=rows.filter(r=>{if(!Number.isInteger(r.n)||r.n<0||r.n>=attempts||seen.has(r.n)||r.error||!Number.isFinite(r.ms)||!Number.isFinite(r.firstDraw)||r.ms<0||r.firstDraw<0||r.firstDraw>r.ms||!Number.isInteger(r.changed)||r.changed<30||!Number.isInteger(r.drawsUntilMotion)||r.drawsUntilMotion<2||r.drawsUntilMotion>4)return false;seen.add(r.n);return true;});
 const values=valid.map(r=>r.ms).sort((a,b)=>a-b);
 const p95=values[Math.ceil(.95*values.length)-1];
 return {attempts:rows.length,valid:values.length,p95,within200:values.filter(x=>x<=200).length,pass:rows.length===attempts&&values.length===attempts&&Number.isFinite(p95)&&p95<=200};
}
const sample={n:0,ms:200,firstDraw:100,changed:30,drawsUntilMotion:2};
if(!summarize([sample],1).pass)throw Error('positive timing control failed');
for(const invalid of [{ms:200.4},{ms:-1},{ms:NaN},{firstDraw:-.1},{firstDraw:201},{changed:29},{drawsUntilMotion:1},{drawsUntilMotion:5},{n:1},{error:'timeout'}]){
 if(summarize([{...sample,...invalid}],1).pass)throw Error('negative timing control escaped: '+JSON.stringify(invalid));
}
if(summarize([sample,sample],2).pass||summarize([sample],2).pass)throw Error('duplicate/missing timing control escaped');
if(process.env.QA_GUARD_ONLY){console.log('timing guard positive 1/1 negative 12/12');process.exit(0);}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;try{await Promise.all([['chromium',chromium],['webkit',webkit]].map(async([name,e])=>{const b=await e.launch();try{for(const locale of locales){for(let n=0;n<31;n++)for(const mode of ['baseline','prefetch']){try{const r={name,...await run(b,origin,mode,n,locale)};results.push(r);console.log(JSON.stringify(r))}catch(e){const r={name,locale,mode,n,error:String(e)};results.push(r);console.log(JSON.stringify(r))}}await earlyCancel(b,origin,name,locale)}}finally{await b.close()}}));for(const name of ['chromium','webkit'])for(const locale of locales)for(const mode of ['baseline','prefetch']){const rows=results.filter(r=>r.name===name&&r.locale===locale&&r.mode===mode),summary=summarize(rows);console.log(JSON.stringify({name,locale,mode,...summary}));if(!summary.pass)process.exitCode=1}if(process.env.QA_RESULT)fs.writeFileSync(process.env.QA_RESULT,JSON.stringify(results,null,2));}finally{server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
