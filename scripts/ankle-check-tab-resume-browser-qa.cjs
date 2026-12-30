// Disposable synthetic localhost contexts; never use a real user's browser or records.
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const {launchBrowser,enginesFor}=require('./motion-qa-autoplay-fixture.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(process.env.APP_DIST||path.join(__dirname,'../dist'));
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');
 if(u.pathname==='/fixture.html'){res.writeHead(200,{'Content-Type':'text/html'});return res.end('<html>synthetic fixture</html>')}
 let f=path.join(root,u.pathname);if(!f.startsWith(root+'/')||!fs.existsSync(f)||fs.statSync(f).isDirectory())f=path.join(root,'index.html');
 res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);
});
const check=p=>p.locator('nav [aria-controls="ankle-panel-method"]'), why=p=>p.locator('nav [aria-controls="ankle-panel-why"]'), next=p=>p.locator('nav [aria-controls="ankle-panel-next"]');
const rightValue=process.env.QA_ONE_SIDE ? '' : '9.1';
const field=p=>p.locator('#ankle-cm-left'), form=p=>p.locator('#ankle-mobility form'), submit=p=>form(p).locator('button[type=submit]');
const hero=p=>p.locator('section[aria-labelledby="ankle-title"]'), prep=p=>p.locator('#ankle-method'), screening=p=>p.locator('#none-of-above-label');
const hash=(p,want)=>p.waitForFunction(want=>location.hash===want,want);
const go=async(p,link,want)=>{await link.click();await hash(p,want)};
const resume=async(p,want)=>{
 assert.equal(await check(p).getAttribute('href'),'/ankle-mobility'+want,'Check tab must point to last Check step');
 await go(p,check(p),want);await p.locator('nav [aria-controls="ankle-panel-method"][aria-current="page"]').waitFor();
};
const bothTabs=async(p,want)=>{await go(p,why(p),'#ankle-why');await go(p,next(p),'#ankle-next');await resume(p,want)};
const permit=async p=>{await screening(p).waitFor();await screening(p).click();await p.locator('button[aria-describedby=safety-ready-message]').click();await field(p).waitFor()};
const state=p=>p.evaluate(()=>new Promise((resolve,reject)=>{
 const q=indexedDB.open('rehab.functionalTests.v2',1);q.onerror=()=>reject(q.error);
 q.onupgradeneeded=()=>q.transaction.abort();
 q.onsuccess=()=>{const c=q.result,t=c.transaction('records','readonly'),r=t.objectStore('records').get('state');t.oncomplete=()=>{c.close();resolve(r.result)};t.onabort=()=>{c.close();reject(t.error)}};
}));
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port,url=base+'/ankle-mobility';
 const failures=[];let profiles=0;
 try{for(const driver of enginesFor(chromium,webkit)){const engine=driver.name(),browser=await launchBrowser(driver);try{for(const width of process.env.BASELINE?[375]:[320,375,390])for(const lang of process.env.BASELINE?['en']:['en','zh-TW']){
  const c=await browser.newContext({viewport:{width,height:780},locale:lang});try{
   await c.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
   const [o,p]=await Promise.all([c.newPage(),c.newPage()]);await o.goto(base+'/fixture.html');await o.evaluate(l=>{localStorage.setItem('rehab.language.v1',l);localStorage.setItem('rehab.onboardingSeen.v1','true')},lang);
   // A new direct educational visit has no prior check step and must show the hero on Check.
   await p.goto(url+'#ankle-why');await resume(p,'#ankle-title');await hero(p).waitFor();assert.equal(await field(p).count(),0);
   await p.goto(url);await hero(p).waitFor();
   await go(p,hero(p).locator('a[href="/ankle-mobility#ankle-check"]'),'#ankle-check');await prep(p).waitFor();
   await bothTabs(p,'#ankle-check');await prep(p).waitFor();assert.equal(await field(p).count(),0);
   await p.goBack();await hash(p,'#ankle-next');await p.goForward();await hash(p,'#ankle-check');await prep(p).waitFor();
   await go(p,prep(p).locator('a[href="/ankle-mobility#ankle-record-entry"]'),'#ankle-record-entry');await screening(p).waitFor();assert.equal(await field(p).count(),0);
   await bothTabs(p,'#ankle-record-entry');await screening(p).waitFor();assert.equal(await field(p).count(),0);
   await permit(p);await field(p).fill('5.5');await p.locator('#ankle-cm-right').fill(rightValue);await p.locator('#ankle-symptom-left').selectOption('none');await p.evaluate(()=>document.activeElement instanceof HTMLElement && document.activeElement.blur());
   const before=await state(o);assert.equal(before.records.length,0);
   await go(p,why(p),'#ankle-why');await form(p).waitFor({state:'hidden'});await form(p).evaluate(f=>f.requestSubmit());
   await p.waitForTimeout(150);assert.deepEqual(await state(o),before);
   await go(p,next(p),'#ankle-next');await resume(p,'#ankle-record-entry');await field(p).waitFor();assert.equal(await field(p).inputValue(),'5.5');assert.equal(await p.locator('#ankle-cm-right').inputValue(),rightValue);assert.equal(await p.locator('#ankle-symptom-left').inputValue(),'none');
   await p.goBack();await hash(p,'#ankle-next');await p.goForward();await hash(p,'#ankle-record-entry');await field(p).waitFor();assert.equal(await field(p).inputValue(),'5.5');
   // Expired/removed screening while hidden cannot be bypassed by the resumed Check route.
   await go(p,why(p),'#ankle-why');await o.evaluate(()=>localStorage.removeItem('rehab.safetyGate.v1'));await resume(p,'#ankle-record-entry');await screening(p).waitFor();
   assert.equal(await form(p).isVisible(),false);assert.equal(await field(p).inputValue(),'5.5');await form(p).evaluate(f=>f.requestSubmit());assert.deepEqual(await state(o),before);
   await permit(p);assert.equal(await field(p).inputValue(),'5.5');assert.equal(await p.locator('#ankle-cm-right').inputValue(),rightValue);
   await submit(p).click();await hash(p,'#ankle-result');const saved=await state(o);assert.equal(saved.records.length,1);assert.deepEqual(saved.records[0].entry.left,{cm:5.5,symptom:'none'});assert.deepEqual(saved.records[0].entry.right,{cm:process.env.QA_ONE_SIDE?null:9.1,symptom:null});await form(p).waitFor({state:'hidden'});
   await bothTabs(p,'#ankle-result');assert.equal(await form(p).isVisible(),false);assert.equal((await state(o)).records.length,1);
   // Explicit retest/back/diagram links still navigate exactly where they say.
   await go(p,p.locator('#ankle-check a[href="/ankle-mobility#ankle-record-entry"]'),'#ankle-record-entry');await field(p).waitFor();assert.equal(await field(p).inputValue(),'');
   await go(p,p.locator('#ankle-check a[href="/ankle-mobility#ankle-check"]'),'#ankle-check');await prep(p).waitFor();
   await go(p,prep(p).locator('a[href="/ankle-mobility#ankle-diagram"]'),'#ankle-diagram');await hero(p).waitFor();await bothTabs(p,'#ankle-diagram');await hero(p).waitFor();
   assert.equal(new URL(p.url()).search,'');assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert((await check(p).boundingBox()).height>=44);
   // Direct reload and explicit deep links remain authoritative; no persisted tab shortcut.
   await p.goto(url+'#ankle-method');await prep(p).waitFor();await bothTabs(p,'#ankle-method');await prep(p).waitFor();
   await p.goto(url+'#ankle-record-entry');await p.reload();await field(p).waitFor();assert.equal(new URL(p.url()).hash,'#ankle-record-entry');
   await p.goto(url+'#ankle-why');await p.reload();await resume(p,'#ankle-title');await hero(p).waitFor();
   await o.evaluate(()=>localStorage.removeItem('rehab.safetyGate.v1'));await p.goto(url+'#ankle-result');await p.reload();await screening(p).waitFor();assert.equal(await field(p).count(),0);
   await bothTabs(p,'#ankle-result');await screening(p).waitFor();assert.equal(await field(p).count(),0);
   assert.equal((await state(o)).records.length,1);profiles++;
   console.log(engine,width,lang,'PASS hero / prepare / guarded record / draft / blocked hidden submit / safety recheck / result / explicit links / deep reload / history');
  }catch(e){failures.push(engine+' '+width+' '+lang);console.error(engine,width,lang,'FAIL',e.stack??e.message)}finally{await c.close()}
 }}finally{await browser.close()}}}finally{server.close()}
 assert.equal(failures.length,0,failures.join('; '));assert.equal(profiles,enginesFor(chromium,webkit).length*(process.env.BASELINE?1:6));console.log('ALL PASS',profiles);
})().catch(e=>{console.error(e);process.exitCode=1});
