// npm run build; PW_PACKAGE=/absolute/path/to/playwright node scripts/calf-motion-accessible-label-browser-qa.cjs
// Isolated synthetic browser contexts and loopback only; no real records.
const { chromium, webkit } = require(process.env.PW_PACKAGE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createServer } = require('node:http');
const root = process.env.QA_DIST || path.join(__dirname,'..','dist');
const mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=createServer((q,r)=>{
 const name=new URL(q.url,'http://localhost').pathname;
 try{r.setHeader('Content-Type',mime[path.extname(name)]||'text/html');r.end(fs.readFileSync(path.join(root,path.extname(name)?name:'index.html')))}
 catch{r.writeHead(404);r.end()}
});
const ids=['ankle-seated-soleus-raise','ankle-calf-raise','knee-calf-raise'];
const labels={
 'en':{play:'Play animation',pause:'Pause animation',resume:'Resume animation',restore:'Show original illustration',playing:title=>title+': animation playing',paused:title=>title+': animation paused'},
 'zh-TW':{play:'播放動畫',pause:'暫停動畫',resume:'繼續動畫',restore:'查看原圖',playing:title=>title+'動作示範（播放中）',paused:title=>title+'動作示範（已暫停）'},
};
const rows=[];
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port;
 try{await Promise.all([chromium,webkit].map(async eng=>{
   const browser=await eng.launch();
   try{for(const width of [320,375,390])for(const id of ids)for(const locale of ['zh-TW','en'])for(const reducedMotion of ['no-preference','reduce']){
     const context=await browser.newContext({viewport:{width,height:844},locale,reducedMotion,serviceWorkers:'block'});
     try{
       await context.addInitScript(({origin,locale})=>{if(location.origin===origin){localStorage.setItem('rehab.language.v1',locale);localStorage.setItem('rehab.onboardingSeen.v1','true')}},{origin,locale});
       await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
       const page=await context.newPage();await page.goto(origin+'/exercise/'+id,{waitUntil:'domcontentloaded'});
       const wrap=page.locator('#overview [data-exercise-motion]'),canvas=wrap.locator('canvas'),picture=wrap.locator('picture img');
       const title=()=>page.locator('#overview h1').innerText();
       let language=locale;
       const button=key=>wrap.getByRole('button',{name:labels[language][key],exact:true});
       const nameFor=async state=>labels[language][state](await title());
       const expectLabel=async state=>{
         const expected=await nameFor(state);
         await wrap.getByRole('img',{name:expected,exact:true}).waitFor({timeout:4000});
         assert.equal(await canvas.getAttribute('aria-label'),expected);
         assert.equal(await canvas.getAttribute('aria-live'),null,'frame canvas must not become a live region');
         assert.equal(await wrap.locator('[aria-live]').count(),0,'avoid new live announcement channels');
         return expected;
       };
       await picture.evaluate(i=>i.decode());assert.equal(await canvas.count(),0);
       const sourceAlt=await picture.getAttribute('alt');assert.equal(sourceAlt,'','existing static picture is decorative');assert(await picture.evaluate(i=>Boolean(i.closest('[aria-hidden=true]'))),'existing static art hidden from accessibility tree');
       await button('play').click();
       if(reducedMotion==='reduce'){await button('resume').waitFor();await expectLabel('paused');await button('resume').click()}
       await button('pause').waitFor();const playing=await expectLabel('playing');
       await canvas.scrollIntoViewIfNeeded();
       // While the renderer draws, its name must stay unchanged (not one label per phase).
       const changes=await canvas.evaluate(c=>new Promise(resolve=>{
         let n=0;const o=new MutationObserver(entries=>{n+=entries.length});
         o.observe(c,{attributes:true,attributeFilter:['aria-label']});setTimeout(()=>{o.disconnect();resolve(n)},350)
       }));
       assert.equal(changes,0,'frame playback triggered a name mutation');
       await button('pause').click();await button('resume').waitFor();const paused=await expectLabel('paused');
       assert.notEqual(playing,paused);
       // Actual app language switch while paused and then resumed; title and status must relocalize without resetting mode.
       language=locale==='en'?'zh-TW':'en';
       const languageButton=page.locator('.app-language-switch').getByRole('button').filter({hasText:language==='en'?'EN':'TW'});
       await languageButton.click();
       await button('resume').waitFor();const switchedPaused=await expectLabel('paused');assert.notEqual(switchedPaused,paused);
       await button('resume').click();await button('pause').waitFor();const switchedPlaying=await expectLabel('playing');
       assert.notEqual(switchedPlaying,switchedPaused);
       const switchedAlt=await picture.getAttribute('alt');assert.equal(switchedAlt,sourceAlt,'static art alt must survive switching');
       await button('restore').click();await canvas.waitFor({state:'detached'});
       await button('play').waitFor();assert.equal(await picture.getAttribute('alt'),switchedAlt,'static alt altered by restore');
       assert(await picture.isVisible());
       rows.push({engine:eng.name(),width,id,locale,reducedMotion,playing,paused,switchedPaused,switchedPlaying,sourceAlt,switchedAlt,frameNameMutations:changes});
       console.log('PASS',eng.name(),width,id,locale,reducedMotion);
     }finally{await context.close()}
   }}finally{await browser.close()}
 }));assert.equal(rows.length,72);if(process.env.QA_RESULT)fs.writeFileSync(process.env.QA_RESULT,JSON.stringify(rows,null,2));console.log('ALL PASS',rows.length)}
 finally{server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
