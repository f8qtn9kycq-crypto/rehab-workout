// Manually run on a built local-only app, with Playwright installed separately:
// PLAYWRIGHT_MODULE=/path/to/playwright node scripts/safety-preflight-browser-qa.cjs <base-dist> <candidate-dist>
// Synthetic isolated contexts only. Never press Start or access real records.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, webkit } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const key = 'rehab.safetyGate.v1';
const names = {
  'zh-TW': { zero:'0｜沒有疼痛', start:'開始訓練', redo:'重新安全確認', save:'記下警訊' },
  en: { zero:'0 | No pain', start:'Start training', redo:'Redo safety check', save:'Save warning signs' }
};
const route='/session/knee-wall-squat';
const result=[];
async function serve(dist) {
  const root = path.resolve(dist);
  const server = http.createServer((req,res) => {
    const url = new URL(req.url,'http://127.0.0.1');
    const f=path.resolve(root,'.'+decodeURIComponent(url.pathname));
    if(!f.startsWith(root+path.sep)&&f!==root) {res.writeHead(403);return res.end();}
    let target=f;
    if(!fs.existsSync(f)||!fs.statSync(f).isFile()) target=path.join(root,'index.html');
    const ext=path.extname(target);
    const content={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'}[ext] || 'application/octet-stream';
    res.writeHead(200,{'Content-Type':content}); fs.createReadStream(target).pipe(res);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  return {server,url:'http://127.0.0.1:'+server.address().port};
}
async function launchProfile(browser, url, lang, width) {
  const ctx=await browser.newContext({viewport:{width,height:844},deviceScaleFactor:3});
  await ctx.route('**/*', route=>route.request().url().startsWith(url+'/')?route.continue():route.abort());
  const p=await ctx.newPage();
  await p.goto(url+'/exercises?mode=all');
  const raw=await p.evaluate(({lang,key})=>{
    const val=JSON.stringify({completed:true,blocked:false,redFlags:[],safetyDate:new Date().toLocaleDateString('en-CA'),completedAt:new Date().toISOString()});
    localStorage.setItem('rehab.language.v1',lang);
    localStorage.setItem('rehab.onboardingSeen.v1','true');
    localStorage.setItem(key,val);
    localStorage.setItem('qa-unrelated','preserve');
    return val;
  },{lang,key});
  await p.goto(url+route);
  const t=names[lang], a=p.getByRole('button',{name:t.start,exact:true});
  await a.waitFor(); assert.equal(await a.isEnabled(),false,'unset pain enables preflight');
  await p.getByRole('button',{name:t.zero,exact:true}).click({timeout:6000});
  assert.equal(await a.isEnabled(),true,'explicit pain 0 should enable untouched preflight');
  return {ctx,p,a,t,raw};
}
(async()=>{
  assert(process.argv.length===4,'expected baseline and candidate dist directories');
  const baseline=await serve(process.argv[2]), candidate=await serve(process.argv[3]);
  try {
    for(const engine of [chromium,webkit]) {
      const browser=await engine.launch({headless:true});
      try {
        for(const lang of ['zh-TW','en']) for(const width of [320,375,390]) for(const [stage,site] of [['baseline',baseline],['candidate',candidate]]) {
          console.error('case',engine.name(),stage,lang,width);
          const {ctx,p,a,t,raw}=await launchProfile(browser,site.url,lang,width);
          try{
            // Genuine second-tab save, not a simulated storage event.
            const writer=await ctx.newPage(); await writer.goto(site.url+'/safety');
            await writer.locator('input[aria-labelledby="acute-severe-pain-label"]').check();
            await writer.getByRole('button',{name:t.save,exact:true}).click();
            const warning=await writer.evaluate(key=>localStorage.getItem(key),key);
            assert(JSON.parse(warning).blocked&&JSON.parse(warning).redFlags.includes('acute-severe-pain'),'actual confirmed red flag not saved');
            if(stage==='candidate') {
              await p.bringToFront();
              await p.waitForFunction(n=>Array.from(document.querySelectorAll('button')).some(b=>b.textContent.trim()===n&&b.disabled),t.start);
              assert(await p.locator('#preflight-safety-required').isVisible());
              assert(await p.getByRole('link',{name:t.redo,exact:true}).isVisible());
              assert.equal(await a.getAttribute('aria-describedby'),'preflight-safety-required');
              assert.equal(await p.evaluate(key=>localStorage.getItem(key),key),warning,'reader writes back stale affirmative');
              // Even a second-tab old affirmative cannot auto-reenable preflight
              // after warning was actually observed in this mounted candidate.
              await writer.evaluate(({key,raw})=>localStorage.setItem(key,raw),{key,raw});
              await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
              assert.equal(await a.isEnabled(),false,'mounted reader auto-reenabled after stale affirmation');
              assert.equal(await p.evaluate(()=>localStorage.getItem('qa-unrelated')),'preserve');
              assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'overflow');
              await p.getByRole('link',{name:t.redo,exact:true}).click();
              await p.waitForURL('**/safety'); // never press Start
            } else {
              await p.bringToFront(); await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
              assert.equal(await a.isEnabled(),true,'baseline expected stale enabled preflight (no start action)');
            }
            // Confirm direct entry guard still blocks when v1 warning is stored.
            await writer.evaluate(({key,warning})=>localStorage.setItem(key,warning),{key,warning});
            const fresh=await ctx.newPage(); await fresh.goto(site.url+route);
            await fresh.waitForURL('**/safety');
            await fresh.goto(site.url+'/exercises?mode=all'); await fresh.waitForURL('**/exercises?mode=all');
            assert.equal(await fresh.evaluate(key=>localStorage.getItem(key),key),warning);
            assert.equal(await fresh.evaluate(()=>localStorage.getItem('qa-unrelated')),'preserve');
            await fresh.goto(site.url+'/logs'); await fresh.waitForURL('**/logs');
            // Record route stays browseable; no record writes; no training starts.
            result.push({engine:engine.name(),lang,width,stage,actualConfirmedWarning:stage==='baseline'?'RED stale enabled':'GREEN disabled+alert+sticky',directGuard:'PASS',browse:'PASS'});
          } finally{ await ctx.close(); }
        }
        for(const lang of ['zh-TW','en'])for(const width of [320,375,390]){
          const {ctx,p,a,t}=await launchProfile(browser,candidate.url,lang,width);
          try{
            // No storage event is fired in same tab. Model a local change and
            // trigger viewport visibility/focus recheck via actual focus event
            // listener; this is synthetic lifecycle, not real BFCache evidence.
            const raw=await p.evaluate(key=>{const x=JSON.parse(localStorage.getItem(key));x.blocked=true;x.redFlags=['acute-severe-pain'];const s=JSON.stringify(x);localStorage.setItem(key,s);window.dispatchEvent(new Event('pageshow'));return s;},key);
            await p.waitForFunction(n=>Array.from(document.querySelectorAll('button')).some(b=>b.textContent.trim()===n&&b.disabled),t.start);
            assert.equal(await p.evaluate(key=>localStorage.getItem(key),key),raw);
            assert(await p.locator('#preflight-safety-required').isVisible());
            result.push({engine:engine.name(),lang,width,stage:'candidate',sameTabSyntheticLifecycle:'PASS no write'});
          } finally{await ctx.close();}
          const ctl=await launchProfile(browser,candidate.url,lang,width);
          try{
            const range=ctl.p.locator('input[type=range]').first(); await range.focus();
            // Keyboard from real zero -> 6 confirms unchanged existing cutoff.
            for(let i=0;i<6;i++) await range.press('ArrowRight');
            assert.equal(await ctl.a.isEnabled(),false,'pain >= 6 permits start');
            assert.equal(await ctl.p.locator('#preflight-safety-required').count(),0,'pain incorrectly made safety invalidated');
            result.push({engine:engine.name(),lang,width,stage:'candidate',painCutoff6:'PASS'});
          }finally{await ctl.ctx.close();}
        }
      }finally{await browser.close();}
    }
  }finally{await Promise.all([baseline,candidate].map(x=>new Promise(r=>x.server.close(r))));}
  console.log(JSON.stringify({cases:result,counts:result.reduce((a,x)=>(a[x.stage]=(a[x.stage]||0)+1,a),{})},null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
