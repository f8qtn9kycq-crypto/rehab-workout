// Local keyboard/route regression; no personal data.
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const {launchBrowser,enginesFor}=require('./motion-qa-autoplay-fixture.cjs');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(process.env.QA_DIST||'dist'),out=process.env.QA_RESULT;
const mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((q,r)=>{const p=new URL(q.url,'http://localhost').pathname,ext=path.extname(p);try{r.setHeader('Content-Type',mime[ext]||'text/html');r.end(fs.readFileSync(path.join(root,ext?p:'index.html')))}catch{r.writeHead(404);r.end()}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,rows=[];
try{for(const engine of enginesFor(chromium,webkit)){const b=await launchBrowser(engine);try{for(const [width,height] of [[320,568],[375,667],[390,844],[1024,768]])for(const locale of ['zh-TW','en']){
 const c=await b.newContext({viewport:{width,height},locale,serviceWorkers:'block',reducedMotion:process.env.QA_MOTION==='normal'?'no-preference':'reduce'});try{
 await c.addInitScript(({origin,locale})=>{if(location.origin!==origin)return;localStorage.setItem('rehab.language.v1',locale);localStorage.setItem('rehab.onboardingSeen.v1','true');localStorage.setItem('rehab.trainingLogs.v2','[]');},{origin,locale});
 await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 const url=origin+'/ankle-mobility';await p.goto(url+'#ankle-diagram',{waitUntil:'domcontentloaded'});
 const wrap=p.locator('#ankle-diagram [data-exercise-motion]');await wrap.waitFor();await p.waitForFunction(normal=>{const state=document.querySelector('#ankle-diagram [data-exercise-motion]')?.dataset.motionState;return normal?['playing','held'].includes(state):state==='reduced'},process.env.QA_MOTION==='normal');
 const snap=()=>p.evaluate(()=>{const el=document.activeElement,r=el.getBoundingClientRect(),h=document.querySelector('header').getBoundingClientRect(),d=document.querySelector('#ankle-diagram').getBoundingClientRect();const top=Math.max(r.top,0),bottom=Math.min(r.bottom,innerHeight),headerOverlap=el.closest('header')?0:Math.max(0,Math.min(bottom,h.bottom)-Math.max(top,h.top));return {focus:el.textContent?.trim().slice(0,60),tag:el.tagName,href:el.getAttribute('href'),rect:[r.top,r.bottom],header:[h.top,h.bottom],diagram:[d.top,d.bottom],scrollY,headerOverlap,content:!!el.closest('main'),padding:getComputedStyle(document.documentElement).scrollPaddingTop,overflow:document.documentElement.scrollWidth>innerWidth,storage:JSON.stringify(Object.entries(localStorage).sort())}});
 await p.waitForTimeout(100);const anchor=await snap();
 // Focus last visible hero link, scroll to bottom as a keyboard user would do,
 // then walk backwards using actual browser Shift+Tab.
 const last=p.locator('#ankle-diagram');
 await last.focus();await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
 const focus=[];for(let i=0;i<9;i++){await p.keyboard.press('Shift+Tab');await p.waitForTimeout(80);focus.push(await snap());}
 const bad=focus.filter(x=>x.content&&x.headerOverlap>1);
 const base=!!process.env.QA_BASELINE;
 if(!base){assert.equal(bad.length,0,JSON.stringify(bad));assert(anchor.diagram[0]>=anchor.header[1]-1,'diagram anchor covered');assert(!anchor.overflow);assert.equal(await p.locator('[data-motion-page-control]').count(),1);}
 // Go to a non-motion route, then return using its actual link; test that
 // root scroll padding is not left behind and the anchor remains uncovered.
 await p.locator('section[aria-labelledby="ankle-title"] a[href="/ankle-mobility#ankle-check"]').click();await p.waitForURL('**#ankle-check');
 await p.locator('#ankle-method-title').waitFor();const method=await snap();
 if(!base){assert.equal(method.padding,'auto');assert.equal(await p.locator('[data-motion-page-control]').count(),0);}
 await p.locator('#ankle-method a[href="/ankle-mobility#ankle-diagram"]').click();await p.waitForURL('**#ankle-diagram');await wrap.waitFor();await p.waitForTimeout(100);const returned=await snap();
 if(!base){assert(returned.diagram[0]>=returned.header[1]-1,'return anchor covered');assert.equal(returned.storage,anchor.storage);assert.deepEqual(errors,[]);}
 rows.push({engine:engine.name(),width,height,locale,anchor,focus,bad,method,returned});console.log(JSON.stringify({engine:engine.name(),width,height,locale,bad:bad.map(x=>({focus:x.focus,overlap:x.headerOverlap,rect:x.rect,header:x.header})),anchor:anchor.diagram,returnAnchor:returned.diagram,padding:anchor.padding,methodPadding:method.padding}));
 }finally{await c.close()}
 }}finally{await b.close()}}}finally{server.close();if(out)fs.writeFileSync(out,JSON.stringify(rows,null,2))}})().catch(e=>{console.error(e);process.exitCode=1});
