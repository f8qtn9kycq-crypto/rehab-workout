// Real built standalone Method; synthetic localhost only. Build first.
// PW_ENGINE=chromium PW_CHROMIUM=/usr/bin/chromium QA_RESULT=/tmp/result.json node scripts/ankle-assessment-motion-composite-browser-qa.cjs
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const {launchBrowser,enginesFor}=require('./motion-qa-autoplay-fixture.cjs');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=process.env.QA_DIST||path.resolve('dist'),out=process.env.QA_OUTPUT,result=process.env.QA_RESULT;
const mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((q,r)=>{const p=new URL(q.url,'http://localhost').pathname;try{r.setHeader('Content-Type',mime[path.extname(p)]||'text/html');r.end(fs.readFileSync(path.join(root,path.extname(p)?p:'index.html')))}catch{r.writeHead(404);r.end()}});
const source='/assessment-visuals/ankle-mobility-standalone-stance.webp',png='/assessment-visuals/ankle-mobility-standalone-stance.png';
const labels={
 en:{left:'Approach (motion)',right:'Wall contact (still)',cue:'Rear knee on the floor, front heel flat',note:'not the animation’s endpoint',step:'Read the measurement steps',missing:'Illustration unavailable. Follow the written measurement steps.',fail:'Animation unavailable. Refer to the original illustration or written steps.'},
 'zh-TW':{left:'接近牆面（動畫）',right:'碰牆量測（靜態）',cue:'後膝跪地、前腳跟貼地',note:'不是動畫終點',step:'查看文字測量步驟',missing:'圖解無法載入，請依文字步驟測量。',fail:'動畫無法載入，請參考原圖或文字步驟。'}
};
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function init({locale,origin}){
 if(location.origin!==origin)return;
 localStorage.setItem('rehab.language.v1',locale);
 localStorage.setItem('rehab.onboardingSeen.v1','true');
 const state=window.__ankleComposite={workers:0,live:0,draws:0,posts:0,frames:{},errors:[]};
 const Native=Worker;
 window.Worker=function(url,opts){const w=new Native(url,opts);if(String(url).includes('ankleAssessmentMotion.worker')){
  state.workers++;state.live++;let ended=false;const terminate=w.terminate.bind(w);
  w.terminate=()=>{if(!ended){state.live--;ended=true;}return terminate();};
  const post=w.postMessage.bind(w);w.postMessage=(msg,...args)=>{if(msg?.type==='frame')state.posts++;return post(msg,...args);};
 }return w;};window.Worker.prototype=Native.prototype;
 const draw=CanvasRenderingContext2D.prototype.drawImage;
 CanvasRenderingContext2D.prototype.drawImage=function(...args){const ret=draw.apply(this,args);if(this.canvas.closest('#ankle-diagram [data-exercise-motion]')&&!state.frames[0])state.frames[0]=this.canvas.toDataURL();return ret;};
 const put=CanvasRenderingContext2D.prototype.putImageData;
 CanvasRenderingContext2D.prototype.putImageData=function(...args){const ret=put.apply(this,args);if(this.canvas.closest('#ankle-diagram [data-exercise-motion]')){
  state.draws++;if([8,16,24,32].includes(state.draws))state.frames[state.draws]=this.canvas.toDataURL();
 }return ret;};
 window.addEventListener('unhandledrejection',e=>state.errors.push(String(e.reason)));
}
const stats=p=>p.evaluate(()=>{const {frames,...s}=window.__ankleComposite;return s;});
const rows=[],engines=enginesFor(chromium,webkit);
const cases=(process.env.QA_CASE||'normal,reduced,live-reduced,offscreen,worker404,webp404,both404,wrongsize').split(',');
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{for(const engine of engines){const b=await launchBrowser(engine);
 try{for(const width of (process.env.QA_WIDTH||'320,375,390').split(',').map(Number))for(const locale of (process.env.QA_LOCALE||'zh-TW,en').split(','))for(const name of cases){
  const c=await b.newContext({viewport:{width,height:844},locale,serviceWorkers:'block',reducedMotion:name==='reduced'?'reduce':'no-preference'});
  const q=labels[locale],errors=[];
  let release,hitResolve;const gate=new Promise(r=>release=r),hit=new Promise(r=>hitResolve=r);
  try{
   await c.addInitScript(init,{locale,origin});
   await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();
    if(u.pathname.includes('ankleAssessmentMotionRenderer')&&['normal','offscreen','pagehide','cancel-route','focus'].includes(name)){hitResolve();await gate;try{return await r.continue();}catch{return;}}
    if(u.pathname.includes('ankleAssessmentMotion.worker')&&name==='worker-stall'){hitResolve();await gate;try{return await r.continue();}catch{return;}}
    if(u.pathname.includes('ankleAssessmentMotion.worker')&&name==='worker404')return r.fulfill({status:404,contentType:'text/javascript',body:'missing'});
    if((u.pathname===source&&['webp404','both404'].includes(name))||(u.pathname===png&&name==='both404'))return r.fulfill({status:404,body:'missing'});
    if(u.pathname===source&&name==='wrongsize')return r.fulfill({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+U5aQAAAAASUVORK5CYII=','base64')});
    return r.continue();
   });
   const p=await c.newPage();p.on('pageerror',e=>errors.push(String(e)));
   await p.goto(origin+'/ankle-mobility'+(name==='hidden'?'#ankle-why':''),{waitUntil:'domcontentloaded'});
   const wrap=p.locator('#ankle-diagram [data-exercise-motion]'),canvas=wrap.locator('canvas'),original=wrap.locator('figure').first(),composite=wrap.locator('[data-ankle-motion-composite]'),crop=wrap.locator('[data-ankle-endpoint-crop]'),image=wrap.locator('[data-ankle-endpoint-image]'),stage=wrap.locator('[data-motion-figure]');
   if(name!=='hidden') await wrap.scrollIntoViewIfNeeded();
   const state=s=>p.waitForFunction(s=>document.querySelector('#ankle-diagram [data-exercise-motion]')?.dataset.motionState===s,s,{timeout:20000});
   const noPlay=async()=>{assert.equal(await wrap.getByRole('button',{name:/Play animation|播放動畫/}).count(),0);assert.equal(await wrap.getByRole('button').count(),0);};
   // Mode attribute can update before descendant computed visibility paints.
   // Wait for the actual visible/hidden surfaces, not just the React state.
   const staticSource=async expected=>{await original.locator('img').evaluate(i=>i.decode());await original.waitFor({state:'visible',timeout:1000});await composite.waitFor({state:'hidden',timeout:1000});assert(await original.isVisible());assert(!(await composite.isVisible()));assert.equal(await original.locator('img').getAttribute('src'),expected);};
   const active=async()=>{await composite.waitFor({state:'visible',timeout:1000});await original.waitFor({state:'hidden',timeout:1000});assert(await composite.isVisible());assert(!(await original.isVisible()));assert(await canvas.isVisible());assert(await image.isVisible());assert.equal(await wrap.locator('[data-ankle-preparation-label]').textContent(),q.left);assert.equal(await wrap.locator('[data-ankle-endpoint-label]').textContent(),q.right);assert.equal(await image.getAttribute('src'),source);assert.match(await canvas.getAttribute('aria-label'),new RegExp(q.cue));const id=await canvas.getAttribute('aria-describedby');assert(id);const note=p.locator('[id="'+id+'"]');assert(await note.isVisible());assert((await note.textContent()).includes(q.note));assert.equal(await wrap.locator('canvas[aria-live]').count(),0);await noPlay();};
   await noPlay();
   let detail={};
   if(name==='normal'){
    await hit;await state('loading');await staticSource(source);const before=await stage.boundingBox();release();
    await state('playing');const t=Date.now();await active();
    const geometry=await crop.evaluate(e=>{const c=e.getBoundingClientRect(),img=e.querySelector('img'),r=img.getBoundingClientRect(),scale=r.width/img.naturalWidth;return {width:c.width,height:c.height,nw:img.naturalWidth,nh:img.naturalHeight,sourceX:(c.left-r.left)/scale,sourceWidth:c.width/scale,sourceHeight:c.height/scale,sourceY:(c.top-r.top)/scale,ratio:r.width/r.height};});
    assert.equal(geometry.nw,1774);assert.equal(geometry.nh,887);assert(Math.abs(geometry.sourceX-944)<1);assert(Math.abs(geometry.sourceWidth-510/.72)<1);assert(Math.abs(geometry.sourceHeight-610/.72)<1);assert(Math.abs(geometry.sourceY)<1);assert(Math.abs(geometry.ratio-2)<.01);assert(geometry.width>=110,'endpoint too small to inspect');
    const right0=hash(await crop.screenshot());const box=await stage.boundingBox();assert(Math.abs(before.height-box.height)<=1&&Math.abs(before.width-box.width)<=1,'visual stage shifted');
    await state('held');await active();assert(Date.now()-t<5000,'visible motion exceeded budget');const right1=hash(await crop.screenshot());assert.equal(right0,right1,'right crop changed');
    const s=await stats(p);assert.equal(s.draws,32);assert.equal(s.posts,32);assert.equal(s.workers,1);assert.equal(s.live,0);
    const captured=await p.evaluate(()=>window.__ankleComposite.frames),frameHashes={};
    for(const phase of [0,8,16,24,32]){
      assert(captured[phase]);const bytes=Buffer.from(captured[phase].split(',')[1],'base64');frameHashes[phase]=hash(bytes);
      if(process.env.QA_MOUNTED_FRAMES){fs.mkdirSync(process.env.QA_MOUNTED_FRAMES,{recursive:true});fs.writeFileSync(path.join(process.env.QA_MOUNTED_FRAMES,engine.name()+'-'+width+'-'+locale+'-'+phase+'.png'),bytes);}
      if(process.env.QA_CONTOUR_IMAGES)assert.equal(frameHashes[phase],hash(fs.readFileSync(path.join(process.env.QA_CONTOUR_IMAGES,engine.name()+'-'+phase+'-full.png'))),'mounted/raw phase mismatch '+phase);
    }
    const frame=await canvas.evaluate(e=>e.toDataURL());await p.waitForTimeout(450);assert.equal(await canvas.evaluate(e=>e.toDataURL()),frame);assert.equal((await stats(p)).draws,32);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');
    if(out){fs.mkdirSync(out,{recursive:true});await wrap.screenshot({path:path.join(out,engine.name()+'-'+width+'-'+locale+'-held.png')});}
    // No replay on a locale rerender; only deliberate Method reentry can create another worker.
    await p.locator('header button').filter({hasText:locale==='en'?'TW':'EN'}).click();await p.waitForTimeout(200);assert.equal((await stats(p)).workers,1);assert.equal((await stats(p)).draws,32);
    await p.locator('nav[aria-label] a').nth(1).click();await state('idle');assert(!(await composite.isVisible()));assert.equal((await stats(p)).live,0);
    await p.locator('nav[aria-label] a').nth(0).click();await wrap.scrollIntoViewIfNeeded();await state('held');assert.equal((await stats(p)).workers,2);assert.equal((await stats(p)).draws,64);assert.equal((await stats(p)).live,0);
    detail={geometry,rightHash:right1,frameHashes,rawParity:!!process.env.QA_CONTOUR_IMAGES,draws:s.draws,reentry:true,layoutStable:true};
   }else if(name==='switch'){
    await state('held');await active();const toggle=p.locator('[data-motion-page-control]');assert.equal(await toggle.count(),1);
    await toggle.scrollIntoViewIfNeeded();assert.equal(await toggle.getAttribute('aria-checked'),'true');
    const box=await toggle.boundingBox();assert(box.width>=44&&box.height>=44);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await toggle.focus();await p.keyboard.press('Space');await state('paused');await staticSource(source);assert.equal(await toggle.getAttribute('aria-checked'),'false');assert(await toggle.evaluate(e=>e===document.activeElement));
    await toggle.click();await wrap.scrollIntoViewIfNeeded();await state('held');await active();assert.equal((await stats(p)).workers,2);assert.equal((await stats(p)).draws,64);
   }else if(name==='reduced'){
    await state('reduced');await staticSource(source);assert.equal((await stats(p)).workers,0);assert(await p.locator('[data-motion-page-control]').isDisabled());await p.emulateMedia({reducedMotion:'no-preference'});await p.waitForTimeout(350);assert.equal((await stats(p)).workers,0);await staticSource(source);
   }else if(name==='live-reduced'){
    await state('playing');await active();await p.emulateMedia({reducedMotion:'reduce'});await state('reduced');await staticSource(source);const s=await stats(p);await p.emulateMedia({reducedMotion:'no-preference'});await p.waitForTimeout(350);assert.deepEqual(await stats(p),s);assert.equal(s.live,0);
   }else if(name==='offscreen'){
    await hit;await state('loading');await staticSource(source);await p.evaluate(()=>{const e=document.createElement('div');e.style.height='150vh';e.setAttribute('aria-hidden','true');document.body.append(e);window.scrollTo(0,document.documentElement.scrollHeight);});
    await state('fallback');release();await p.waitForTimeout(350);assert.equal((await stats(p)).workers,0);await staticSource(source);await wrap.scrollIntoViewIfNeeded();await p.waitForTimeout(300);assert.equal((await stats(p)).workers,0);
   }else if(name==='pagehide'||name==='cancel-route'||name==='focus'){
    await hit;await state('loading');await staticSource(source);
    if(name==='pagehide'){
      await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));await state('fallback');release();await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));await p.waitForTimeout(400);assert.equal((await stats(p)).workers,0);await staticSource(source);
    }else if(name==='cancel-route'){
      await p.locator('nav[aria-label] a').nth(1).click();await state('idle');release();await p.waitForTimeout(400);assert.equal((await stats(p)).workers,0);await p.locator('nav[aria-label] a').nth(0).click();await wrap.scrollIntoViewIfNeeded();await state('held');assert.equal((await stats(p)).workers,1);assert.equal((await stats(p)).live,0);
    }else{
      await p.locator('#ankle-diagram').focus();release();await state('held');await active();assert(await p.locator('#ankle-diagram').evaluate(e=>e===document.activeElement),'autoplay stole anchor focus');
    }
   }else if(name==='worker-stall'){
    await hit;await state('loading');await staticSource(source);await state('failed');release();await p.waitForTimeout(300);await staticSource(source);assert.equal((await stats(p)).live,0);assert.equal((await stats(p)).draws,0);
   }else if(name==='hidden'){
    for(const hash of ['#ankle-why','#ankle-next','#ankle-method','#ankle-record-entry','#ankle-result']){
      await p.goto(origin+'/ankle-mobility'+hash,{waitUntil:'domcontentloaded'});await state('idle');
      assert(!(await wrap.isVisible()));assert.equal(await p.locator('[data-motion-page-control]').count(),0);assert.equal(await image.getAttribute('src'),null,'hidden entry must not request endpoint source');assert.equal((await stats(p)).workers,0);
      await p.waitForTimeout(150);assert.equal((await stats(p)).workers,0);
    }
    await p.evaluate(()=>localStorage.setItem('rehab.safetyGate.v1',JSON.stringify({completed:true,blocked:false,redFlags:[],safetyDate:new Date().toLocaleDateString('en-CA')})));
    await p.goto(origin+'/assessment?bodyArea=ankle&tool=ankle-mobility#ankle-mobility');
    const embedded=p.locator('img[src="/assessment-visuals/ankle-mobility-half-kneeling.webp"]');await embedded.scrollIntoViewIfNeeded();await embedded.evaluate(i=>i.decode());assert(await embedded.isVisible());assert.equal(await p.locator('[data-ankle-motion-composite]').count(),0);assert.equal((await stats(p)).workers,0);
   }else if(name==='worker404'){
    await state('failed');await staticSource(source);assert(await wrap.getByText(q.fail,{exact:true}).isVisible());assert.equal((await stats(p)).live,0);
   }else if(name==='webp404'||name==='wrongsize'){
    await original.locator('img[src="'+png+'"]').waitFor();await staticSource(png);assert.equal((await stats(p)).workers,0);assert(await wrap.getByText(q.fail,{exact:true}).isVisible());
   }else if(name==='both404'){
    await wrap.getByText(q.missing,{exact:true}).waitFor();assert(await original.isVisible());assert(!(await composite.isVisible()));assert.equal(await original.locator('img,svg').count(),0);assert.equal((await stats(p)).workers,0);
    const a=wrap.getByRole('link',{name:q.step,exact:true});await a.focus();await p.keyboard.press('Enter');await p.waitForFunction(()=>location.hash==='#ankle-method');await p.locator('[data-ankle-test-steps]').waitFor({state:'visible'});assert.equal((await stats(p)).workers,0);
   }
   assert.deepEqual(errors,[]);assert.deepEqual((await stats(p)).errors,[]);
   rows.push({engine:engine.name(),width,locale,name,...detail});console.log('PASS',engine.name(),width,locale,name);
  }finally{release();await c.close();}
 }}finally{await b.close();}}
 if(result)fs.writeFileSync(result,JSON.stringify(rows,null,2));console.log('ALL PASS',rows.length);
 }finally{server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
