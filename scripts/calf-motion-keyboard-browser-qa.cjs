// #525: actual keyboard activation and focus continuity in the optional calf motion player.
// npm run build; PW_PACKAGE=/absolute/path/to/playwright node scripts/calf-motion-keyboard-browser-qa.cjs
// Local loopback only; synthetic contexts. No new dependency.
const { chromium, webkit } = require(process.env.PW_PACKAGE || 'playwright');
const assert = require('node:assert/strict');
const { readFileSync, writeFileSync } = require('node:fs');
const { createServer } = require('node:http');
const path = require('node:path');
const root = path.join(__dirname, '..', 'dist');
const mime = { '.js':'text/javascript', '.css':'text/css', '.webp':'image/webp', '.png':'image/png', '.svg':'image/svg+xml', '.html':'text/html', '.json':'application/json' };
const server = createServer((request,response)=>{
  const name=new URL(request.url,'http://localhost').pathname;
  try {
    response.setHeader('Content-Type',mime[path.extname(name)]||'text/html');
    response.end(readFileSync(path.join(root,path.extname(name)?name:'index.html')));
  } catch { response.writeHead(404);response.end(); }
});
const ids=['ankle-seated-soleus-raise','ankle-calf-raise','knee-calf-raise'];
const labels={
  en:['Play animation','Pause animation','Resume animation','Cancel loading','Show original illustration','Animation unavailable. Refer to the original illustration or written steps.'],
  'zh-TW':['播放動畫','暫停動畫','繼續動畫','取消載入','查看原圖','動畫無法載入，請參考原圖或文字步驟。'],
};
function setup({origin,locale,id}){
  if(location.origin!==origin)return;
  localStorage.setItem('rehab.language.v1',locale);
  localStorage.setItem('rehab.onboardingSeen.v1','true');
  const Native=window.Image,desc=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
  window.__motionImageMode='normal';window.__heldMotionImages=[];
  function Instrumented(...args){
    const im=new Native(...args);
    Object.defineProperty(im,'src',{configurable:true,get(){return desc.get.call(im)},set(value){
      if(String(value).endsWith('/'+id+'/breathing-style-v2.webp')){
        if(window.__motionImageMode==='pending'){window.__heldMotionImages.push(()=>desc.set.call(im,value));return;}
        if(window.__motionImageMode==='error'){desc.set.call(im,'/missing-motion.webp');return;}
      }
      desc.set.call(im,value);
    }});
    return im;
  }
  Instrumented.prototype=Native.prototype;window.Image=Instrumented;
}
const focused=locator=>locator.evaluate(el=>el===document.activeElement);
async function checkFocus(locator,message){
  await locator.waitFor();
  assert(await focused(locator),message);
  assert.equal(await locator.evaluate(el=>el.disabled),false);
}
async function tabTo(page,locator,tabKey){
  for(let i=0;i<75;i++){
    if(await focused(locator))return;
    await page.keyboard.press(tabKey);
  }
  assert.fail('Could not reach '+await locator.innerText()+' by Tab');
}
async function releaseImages(page){
  await page.evaluate(()=>{window.__motionImageMode='normal';window.__heldMotionImages.splice(0).forEach(fn=>fn());});
}
const rows=[];
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 try{
  await Promise.all([chromium,webkit].map(async engine=>{
   const browser=await engine.launch();
   // macOS WebKit uses Option+Tab to traverse all form controls.
   const tabKey=engine.name()==='webkit'&&process.platform==='darwin'?'Alt+Tab':'Tab';
   try{
    for(const locale of ['zh-TW','en'])for(const width of [320,375,390])for(const id of ids){
     console.log('START',engine.name(),locale,width,id);
     const context=await browser.newContext({viewport:{width,height:844},locale,reducedMotion:'no-preference',serviceWorkers:'block'});
     try{
      await context.addInitScript(setup,{origin,locale,id});
      await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
      const page=await context.newPage();
      await page.goto(origin+'/exercise/'+id,{waitUntil:'domcontentloaded'});
      const motion=page.locator('#overview [data-exercise-motion]'),canvas=motion.locator('canvas'),buttons=labels[locale].map(name=>motion.getByRole('button',{name,exact:true}));
      const [play,pause,resume,cancel,restore]=buttons;
      const back=page.locator('a[href="/exercises"]:visible').first();
      await motion.locator('picture img').evaluate(i=>i.decode());
      await play.waitFor();
      await tabTo(page,play,tabKey);
      // Hold actual motion image loading so focus on the enabled Cancel control
      // is observable, not merely inferred from a fast state transition.
      await page.evaluate(()=>window.__motionImageMode='pending');
      await page.keyboard.press('Enter');
      await checkFocus(cancel,'Play -> Cancel must retain keyboard focus');
      await page.waitForFunction(()=>window.__heldMotionImages.length===1);
      await page.keyboard.press('Space');
      await checkFocus(play,'Cancel loading -> Play focus');
      await releaseImages(page);
      await page.keyboard.press('Space');
      await checkFocus(pause,'Play -> Pause focus after load');
      await page.keyboard.press('Enter');
      await checkFocus(resume,'Pause -> Resume focus');
      await page.keyboard.press('Space');
      await checkFocus(pause,'Resume -> Pause focus');
      await page.keyboard.press(tabKey);
      await checkFocus(restore,'Tab reaches Restore');
      await page.keyboard.press('Enter');
      await checkFocus(play,'Restore Enter returns focus to Play');
      await canvas.waitFor({state:'detached'});
      assert(await motion.locator('picture img').isVisible());
      assert(await motion.locator('[data-heel-lift-cue]').isVisible());
      await page.keyboard.press('Space');
      await checkFocus(pause,'Subsequent keyboard Play works after Restore');
      await page.keyboard.press(tabKey);
      await checkFocus(restore,'Second Tab reaches Restore');
      await page.keyboard.press('Space');
      await checkFocus(play,'Restore Space returns focus to Play');
      // Initial reduced preference: same enabled toggle remains focused while
      // first activation is paused; no automatic motion on preference changes.
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.waitForFunction(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
      await page.waitForTimeout(150); // Let the actual media-change event settle before activation.
      await page.keyboard.press('Enter');
      await checkFocus(resume,'Initial reduced activation stays focused and paused');
      await page.emulateMedia({reducedMotion:'no-preference'});
      await page.waitForFunction(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches);
      await page.waitForTimeout(150);
      await checkFocus(resume,'Reduced release must not auto-resume or move focus');
      await page.keyboard.press('Space');
      await checkFocus(pause,'Intentional reduced resume is keyboard accessible');
      await back.focus(); // Simulate focus elsewhere before external preference change.
      await page.emulateMedia({reducedMotion:'reduce'});
      await resume.waitFor();
      assert(await focused(back),'Background reduced-motion pause steals external focus');
      await page.emulateMedia({reducedMotion:'no-preference'});
      await page.waitForFunction(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches);
      await page.waitForTimeout(150);
      await restore.focus();
      await page.keyboard.press('Enter');
      await checkFocus(play,'Reduced paused restore returns focus');
      // A pending live cancellation with focus elsewhere must not steal it.
      await page.evaluate(()=>window.__motionImageMode='pending');
      await page.keyboard.press('Enter');
      await checkFocus(cancel,'Pending Play retains focus');
      await page.waitForFunction(()=>window.__heldMotionImages.length===1);
      await back.focus();
      await page.emulateMedia({reducedMotion:'reduce'});
      await play.waitFor();
      assert(await focused(back),'Background loading cancellation steals external focus');
      await releaseImages(page);
      await page.emulateMedia({reducedMotion:'no-preference'});
      await page.waitForFunction(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches);
      await page.waitForTimeout(150);
      assert(await focused(back));
      // A failing source keeps the enabled Play toggle focused and static art visible.
      await tabTo(page,play,tabKey);
      await page.evaluate(()=>window.__motionImageMode='error');
      await page.keyboard.press('Space');
      await motion.getByText(labels[locale][5],{exact:true}).waitFor();
      await checkFocus(play,'Failed load loses focused Play');
      assert(await motion.locator('picture img').isVisible());
      await page.evaluate(()=>window.__motionImageMode='normal');
      await page.keyboard.press('Enter');
      await checkFocus(pause,'Retry after error is keyboard accessible');
      await back.focus();await page.keyboard.press('Enter');
      await page.waitForURL(url=>url.pathname==='/exercises');
      await motion.waitFor({state:'detached'});
      assert.equal(await page.locator('[data-exercise-motion] canvas').count(),0);
      rows.push({engine:engine.name(),locale,width,id,keyboard:true,loading:true,reduced:true,failure:true,navigation:true});
      console.log('PASS',engine.name(),locale,width,id);
     }finally{await context.close()}
    }
   }finally{await browser.close()}
  }));
  if(process.env.QA_RESULT)writeFileSync(process.env.QA_RESULT,JSON.stringify(rows,null,2));
  console.log('ALL PASS',rows.length);
 }finally{server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
