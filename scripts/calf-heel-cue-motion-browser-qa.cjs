// #523: persistent positive/negative decoded heel-cue + direct-motion QA.
// npm run build; PW_PACKAGE=/absolute/path/to/playwright node scripts/calf-heel-cue-motion-browser-qa.cjs
// Same optional Playwright convention as existing browser QA; no new dependency.
// Local loopback and disposable synthetic browser contexts only.
const { chromium, webkit } = require(process.env.PW_PACKAGE || 'playwright');
const {holdMotionObservation,launchBrowser,enginesFor}=require('./motion-qa-autoplay-fixture.cjs');
const assert = require('node:assert/strict');
const { readFileSync, writeFileSync } = require('node:fs');
const { createHash } = require('node:crypto');
const { createServer } = require('node:http');
const path = require('node:path');
const root = process.env.QA_DIST || path.join(__dirname, '..', 'dist');
const mime = { '.js':'text/javascript', '.css':'text/css', '.webp':'image/webp', '.png':'image/png', '.svg':'image/svg+xml', '.html':'text/html', '.json':'application/json' };
const server = createServer((request,response)=>{
  const name=new URL(request.url,'http://localhost').pathname;
  try {
    response.setHeader('Content-Type',mime[path.extname(name)]||'text/html');
    response.end(readFileSync(path.join(root,path.extname(name)?name:'index.html')));
  } catch { response.writeHead(404);response.end(); }
});
const fixtures = [
  { id:'ankle-seated-soleus-raise', sha:'9b3d7811c6002157ebd0cdcc7c460c6c0baacd1643bed5d3c2196483835da7f2', size:[1654,951], arrow:'M1184 858V809m-13 14 13 -14 13 14' },
  { id:'ankle-calf-raise', sha:'69d61dc68e43d315e5828a9714b383256ae64698fde7185890dee4d54ec43bf9', size:[1654,951], arrow:'M1397 834V785m-13 14 13 -14 13 14' },
  { id:'knee-calf-raise', sha:'9cbcf4a1744259a33df9a971c2bd3ebccf2d03ce3cf6b5145892bb46f12700dd', size:[1655,950], arrow:'M967 822V773m-13 14 13 -14 13 14' },
];
const labels = {
  en: ['Play animation','Animation unavailable. Refer to the original illustration or written steps.'],
  'zh-TW': ['播放動畫','動畫無法載入，請參考原圖或文字步驟。'],
};
const paths=id=>({webp:'/exercise-visuals/detail/'+id+'/breathing-style-v2.webp',png:'/exercise-visuals/movements/'+id+'.png'});
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
for(const fixture of fixtures){
  const {webp}=paths(fixture.id);
  assert.equal(digest(readFileSync(path.join(__dirname,'..','public',webp))),fixture.sha);
  assert.equal(digest(readFileSync(path.join(root,webp))),fixture.sha);
}
function setup(locale){
  localStorage.setItem('rehab.language.v1',locale);
  localStorage.setItem('rehab.onboardingSeen.v1','true');
}
async function decoded(scope,source,size){
  const image=scope.locator('picture img');
  await image.waitFor();
  await image.page().waitForFunction(({name,expected})=>{
    return [...document.querySelectorAll('picture img')].some(i=>i.complete&&new URL(i.currentSrc||location.href).pathname===name&&i.naturalWidth===expected[0]&&i.naturalHeight===expected[1]);
  },{name:source,expected:size});
  assert.equal(new URL(await image.evaluate(i=>i.currentSrc)).pathname,source);
  assert.deepEqual(await image.evaluate(i=>[i.naturalWidth,i.naturalHeight]),size);
}
async function positiveCue(scope,fixture){
  const arrow=scope.locator('[data-heel-lift-cue]');
  await arrow.waitFor({state:'visible'});
  assert.equal(await arrow.count(),1);
  assert.equal(await arrow.getAttribute('viewBox'),'0 0 '+fixture.size.join(' '));
  assert.equal(await arrow.locator('path').getAttribute('d'),fixture.arrow);
  assert.equal(await arrow.getAttribute('aria-hidden'),'true');
}
const rows=[];
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 try {
  await Promise.all(enginesFor(chromium,webkit).map(async engine=>{
   const browser=await launchBrowser(engine);
   try {
    for(const locale of ['zh-TW','en'])for(const fixture of fixtures){
     const {id,size}=fixture,{webp,png}=paths(id),[play,unavailable]=labels[locale];
     const wrongDimensions=readFileSync(path.join(root,png));
     for(const mode of ['normal','pending','webp404','corrupt','wrong-dimensions','both404']){
      const context=await browser.newContext({viewport:{width:390,height:844},locale,reducedMotion:'no-preference',serviceWorkers:'block'});
      try{
       await context.addInitScript(setup,locale);
       if(mode==='normal')await context.addInitScript(holdMotionObservation,{origin:base});
       let unblock,requested;const gate=new Promise(resolve=>unblock=resolve),seen=new Promise(resolve=>requested=resolve);
       await context.route('**/*',async route=>{
        const url=new URL(route.request().url());if(url.origin!==base)return route.abort();
        if(url.pathname===webp){
         if(mode==='pending'){requested();await gate;return route.continue();}
         if(mode==='webp404'||mode==='both404')return route.fulfill({status:404,body:''});
         if(mode==='corrupt')return route.fulfill({status:200,contentType:'image/webp',body:'not a WebP'});
         if(mode==='wrong-dimensions')return route.fulfill({status:200,contentType:'image/png',body:wrongDimensions});
        }
        if(url.pathname===png&&mode==='both404')return route.fulfill({status:404,body:''});
        return route.continue();
       });
       const page=await context.newPage();
       await page.goto(base+'/exercise/'+id,{waitUntil:'domcontentloaded'});
       const motion=page.locator('#overview [data-exercise-motion]'),cue=motion.locator('[data-heel-lift-cue]'),canvas=motion.locator('canvas'),button=label=>motion.getByRole('button',{name:label,exact:true});
       await motion.waitFor();assert.equal(await button(play).count(),0,'no Play interaction');
       if(mode==='pending'){
        await seen;assert.equal(await cue.count(),0);
        assert.equal(await motion.locator('canvas:visible').count(),0);
        await page.emulateMedia({reducedMotion:'reduce'});unblock();
        await decoded(motion,webp,size);await positiveCue(motion,fixture);
        await canvas.waitFor({state:'hidden'});
       }else if(mode==='normal'){
        await decoded(motion,webp,size);await positiveCue(motion,fixture);assert(!(await canvas.isVisible()));
        await page.evaluate(()=>window.__releaseMotionObserver());await canvas.waitFor({state:'visible'});assert.equal(await motion.locator('[data-heel-lift-cue]:visible').count(),0);
        await page.emulateMedia({reducedMotion:'reduce'});await canvas.waitFor({state:'hidden'});await positiveCue(motion,fixture);
       }else{
        if(mode==='both404')await motion.locator('[data-frozen-art-fallback="detail"] a[href="#steps"]').waitFor();
        else await decoded(motion,mode==='wrong-dimensions'?webp:png,[320,184]);
        assert.equal(await cue.count(),0);await motion.getByText(unavailable,{exact:true}).waitFor();await canvas.waitFor({state:'hidden'});
        assert.equal(await cue.count(),0);assert(await page.locator('#steps').isVisible());
        if(mode==='both404')assert(await motion.locator('[data-frozen-art-fallback="detail"] a[href="#steps"]').isVisible());
       }
       if(mode==='normal'||mode==='webp404'){
        // Catalogue and actual search use the same approved decoded cue and
        // automatic wrapper. The original is visible here because motion is
        // reduced (normal case above) or its approved WebP is unavailable.
        const title=await page.locator('#overview h1').innerText();
        for(const url of ['/exercises?mode=all&bodyArea=all','/exercises?view=search&mode=all&bodyArea=all&q='+encodeURIComponent(title)]){
         await page.goto(base+url,{waitUntil:'domcontentloaded'});
         const card=page.locator('article').filter({has:page.locator('a[href^="/exercise/'+id+'"]')});
         await card.waitFor();await card.scrollIntoViewIfNeeded();
         await decoded(card,mode==='normal'?webp:png,mode==='normal'?size:[320,184]);
         if(mode==='normal')await positiveCue(card,fixture);else assert.equal(await card.locator('[data-heel-lift-cue]').count(),0);
         const catalogMotion=card.locator('[data-exercise-motion][data-motion-surface="catalog"]');
         assert.equal(await catalogMotion.count(),1,'the eligible card must support automatic motion');
         assert.equal(await catalogMotion.locator('canvas[role="img"]').count(),1);
         assert.equal(await catalogMotion.locator('canvas:visible').count(),0,'reduced or unavailable motion must keep the original visible');
         assert.equal(await catalogMotion.getByRole('button').count(),0,'no Play interaction on eligible catalogue cards');
         if(mode==='normal')assert.equal(await catalogMotion.getAttribute('data-motion-state'),'reduced');
        }
       }
       rows.push({engine:engine.name(),locale,id,mode,sourceSha256:fixture.sha});
       console.log('PASS',engine.name(),locale,id,mode);
      }finally{await context.close();}
     }
    }
    // A stretch now has its own animation, but must never acquire a heel-raise cue.
    // Reduced motion keeps both original source pictures visible and starts no worker.
    for(const locale of ['zh-TW','en']){
     const c=await browser.newContext({viewport:{width:390,height:844},locale,reducedMotion:'reduce',serviceWorkers:'block'});
     try{await c.addInitScript(setup,locale);await c.addInitScript(()=>{window.__heelCueWorkerStarts=0;const Native=window.Worker;window.Worker=class extends Native{constructor(...args){super(...args);window.__heelCueWorkerStarts++}}});await c.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
      const p=await c.newPage();await p.goto(base+'/exercise/ankle-gastrocnemius-stretch');await p.locator('#overview picture img').evaluate(i=>i.decode());
      const detailMotion=p.locator('#overview [data-exercise-motion]');
      assert.equal(await detailMotion.count(),1);assert.equal(await detailMotion.getAttribute('data-motion-state'),'reduced');
      assert.equal(await p.locator('[data-heel-lift-cue]').count(),0);assert(!(await detailMotion.locator('canvas').isVisible()));assert.equal(await p.evaluate(()=>window.__heelCueWorkerStarts),0);
      const title=await p.locator('#overview h1').innerText();await p.goto(base+'/exercises?view=search&mode=all&bodyArea=all&q='+encodeURIComponent(title));
      const other=p.locator('article').filter({has:p.locator('a[href^="/exercise/ankle-gastrocnemius-stretch"]')});await other.scrollIntoViewIfNeeded();await other.locator('picture img').evaluate(i=>i.decode());
      const catalogMotion=other.locator('[data-exercise-motion]');
      assert.equal(await catalogMotion.count(),1);assert.equal(await catalogMotion.getAttribute('data-motion-state'),'reduced');
      assert.equal(await other.locator('[data-heel-lift-cue]').count(),0);assert(!(await catalogMotion.locator('canvas').isVisible()));assert.equal(await p.evaluate(()=>window.__heelCueWorkerStarts),0);
      rows.push({engine:engine.name(),locale,id:'ankle-gastrocnemius-stretch',mode:'stretch-reduced-no-heel-cue'});
     }finally{await c.close()}
    }
   }finally{await browser.close();}
  }));
  if(process.env.QA_RESULT)writeFileSync(process.env.QA_RESULT,JSON.stringify(rows,null,2));
  console.log('ALL PASS',rows.length);
 }finally{server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
