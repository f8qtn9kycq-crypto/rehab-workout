// Build first. PW_PACKAGE=/path/to/playwright node scripts/ankle-assessment-motion-keyboard-qa.cjs
// Disposable localhost-only contexts, no user records.
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve('dist'),mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((q,r)=>{const p=new URL(q.url,'http://localhost').pathname,ext=path.extname(p);try{const data=fs.readFileSync(path.resolve(root,'.'+(ext?p:'/index.html')));r.setHeader('Content-Type',mime[ext]||'text/html');r.end(data);}catch{r.writeHead(404);r.end();}});
const labels={en:['Play animation','Cancel loading','Pause animation','Resume animation','Show original illustration'],'zh-TW':['播放動畫','取消載入','暫停動畫','繼續動畫','查看原圖']};
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{for(const engine of [chromium,webkit]){
  const browser=await engine.launch();try{for(const width of [320,375,390])for(const locale of ['en','zh-TW']){
   const c=await browser.newContext({viewport:{width,height:844},reducedMotion:'no-preference',serviceWorkers:'block'});
   try{
    await c.addInitScript(locale=>{localStorage.setItem('rehab.language.v1',locale);localStorage.setItem('rehab.onboardingSeen.v1','true');},locale);
    let release,requested;const delayed=new Promise(r=>release=r),hit=new Promise(r=>requested=r);
    await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();if(u.pathname.includes('ankleAssessmentMotionRenderer')){requested();await delayed;}return r.continue();});
    const p=await c.newPage();await p.goto(origin+'/ankle-mobility');
    const [play,cancel,pause,resume,restore]=labels[locale],wrap=p.locator('#ankle-diagram [data-exercise-motion]'),button=wrap.locator('button').first(),canvas=wrap.locator('canvas'),focus=()=>button.evaluate(e=>document.activeElement===e&&!e.disabled);
    await wrap.locator('img').evaluate(i=>i.decode());
    await button.focus();await p.keyboard.press('Enter');await hit;await wrap.getByRole('button',{name:cancel,exact:true}).waitFor();assert(await focus());
    await p.keyboard.press('Space');await wrap.getByRole('button',{name:play,exact:true}).waitFor();assert(await focus());
    await p.keyboard.press('Enter');await wrap.getByRole('button',{name:cancel,exact:true}).waitFor();
    await p.emulateMedia({reducedMotion:'reduce'});await wrap.getByRole('button',{name:play,exact:true}).waitFor();assert(await focus());assert.equal(await wrap.locator('[role=status]').count(),1);
    await p.emulateMedia({reducedMotion:'no-preference'});await p.keyboard.press('Enter');await wrap.getByRole('button',{name:cancel,exact:true}).waitFor();assert.equal(await wrap.locator('[role=status]').count(),0);
    await p.keyboard.press('Space');await wrap.getByRole('button',{name:play,exact:true}).waitFor();release();
    await p.waitForTimeout(400);assert.equal(await canvas.count(),0);assert(await focus());assert(await wrap.locator('figure').isVisible());
    await p.keyboard.press('Enter');await wrap.getByRole('button',{name:pause,exact:true}).waitFor();assert(await focus());
    await p.keyboard.press('Space');await wrap.getByRole('button',{name:resume,exact:true}).waitFor();assert(await focus());
    const held=await canvas.evaluate(e=>e.toDataURL());await p.waitForTimeout(220);assert.equal(await canvas.evaluate(e=>e.toDataURL()),held);
    await p.keyboard.press('Enter');await wrap.getByRole('button',{name:pause,exact:true}).waitFor();assert(await focus());
    await p.emulateMedia({reducedMotion:'reduce'});await wrap.getByRole('button',{name:resume,exact:true}).waitFor();assert(await focus());
    await wrap.getByRole('button',{name:restore,exact:true}).focus();await p.keyboard.press('Enter');assert.equal(await canvas.count(),0);assert(await focus());assert(await wrap.locator('figure svg').isVisible());
    console.log(engine.name(),width,locale,'PASS');
   }finally{await c.close();}
  }}finally{await browser.close();}
 }}finally{await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
