// Actual accessible switch-name regression (WCAG 2.5.3), isolated synthetic browser contexts.
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const {launchBrowser,enginesFor}=require('./motion-qa-autoplay-fixture.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=process.env.QA_DIST||path.join(__dirname,'../dist');
const mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((q,r)=>{const p=new URL(q.url,'http://localhost').pathname;try{r.setHeader('Content-Type',mime[path.extname(p)]||'text/html');r.end(fs.readFileSync(path.join(root,path.extname(p)?p:'index.html')))}catch{r.writeHead(404);r.end()}});
const labels={
 en:{visible:'Motion',on:'On',off:'Off',normal:'Motion: exercise animations',reduced:'Motion: off to respect reduced-motion preference'},
 'zh-TW':{visible:'動畫',on:'開啟',off:'關閉',normal:'動作動畫',reduced:'已依減少動態效果設定關閉動作動畫'}
};
async function verify(browser,origin,locale,surface,reduced){
 const l=labels[locale],c=await browser.newContext({viewport:{width:375,height:844},locale,reducedMotion:reduced?'reduce':'no-preference',serviceWorkers:'block'});
 try{
  await c.addInitScript(({origin,locale})=>{if(location.origin!==origin)return;localStorage.setItem('rehab.language.v1',locale);localStorage.setItem('rehab.onboardingSeen.v1','true');localStorage.setItem('rehab.trainingLogs.v2','[]')},{origin,locale});
  await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const p=await c.newPage();
  const route=surface==='detail'?'/exercise/ankle-calf-raise':'/exercises?mode=all&bodyArea=all&view=search&q='+encodeURIComponent(locale==='en'?'Standing calf raise':'站姿小腿提踵');
  await p.goto(origin+route,{waitUntil:'domcontentloaded'});
  const control=p.locator('[data-motion-page-control]');
  await control.waitFor({state:'visible'});
  const name=reduced?l.reduced:l.normal;
  assert.equal(await control.locator('span').first().innerText(),l.visible);
  // getByRole uses the computed accessible name, not just the raw aria-label.
  assert.equal(await p.getByRole('switch',{name,exact:true}).count(),1);
  assert.equal(await control.getAttribute('aria-label'),name);
  assert.equal(await control.getAttribute('title'),name);
  assert.equal(await control.getAttribute('aria-checked'),String(!reduced));
  assert.equal(await control.locator('span').last().innerText(),reduced?l.off:l.on);
  assert.equal(await control.isDisabled(),reduced);
  if(!reduced){
   await control.focus();await p.keyboard.press('Space');
   assert.equal(await control.getAttribute('aria-checked'),'false');
   assert.equal(await control.locator('span').last().innerText(),l.off);
   assert.equal(await p.getByRole('switch',{name,exact:true}).count(),1);
   assert(await control.evaluate(e=>document.activeElement===e));
  }
  assert.equal(await p.evaluate(()=>localStorage.getItem('rehab.trainingLogs.v2')),'[]');
 }finally{await c.close()}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let pass=0,fail=0;try{
 for(const engine of enginesFor(chromium,webkit)){const b=await launchBrowser(engine);try{
  for(const locale of ['en','zh-TW'])for(const surface of ['catalog','detail'])for(const reduced of [false,true])try{
   await verify(b,origin,locale,surface,reduced);pass++;console.log('PASS',engine.name(),locale,surface,reduced?'reduced':'normal')
  }catch(e){fail++;console.log('FAIL',engine.name(),locale,surface,reduced?'reduced':'normal',String(e))}
 }finally{await b.close()}}
}finally{server.close()}console.log('TOTAL',pass,fail);if(fail)process.exitCode=1})().catch(e=>{console.error(e);process.exitCode=1});
