// Actual built details, synthetic localhost only. Run npm run build first.
// PW_ENGINE=chromium PW_CHROMIUM=/usr/bin/chromium QA_DIST=/absolute/dist node scripts/exercise-motion-autoplay-browser-qa.cjs
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=process.env.QA_DIST||path.join(__dirname,'../dist'),out=process.env.QA_OUTPUT,resultFile=process.env.QA_RESULT;
const mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((q,r)=>{const p=new URL(q.url,'http://localhost').pathname;try{r.setHeader('Content-Type',mime[path.extname(p)]||'text/html');r.end(fs.readFileSync(path.join(root,path.extname(p)?p:'index.html')))}catch{r.writeHead(404);r.end()}});
const ids=['ankle-seated-soleus-raise','ankle-calf-raise','knee-calf-raise'];
const targets={
  'ankle-seated-soleus-raise':{frames:34,hash:'9b3d7811c6002157ebd0cdcc7c460c6c0baacd1643bed5d3c2196483835da7f2'},
  'ankle-calf-raise':{frames:34,hash:'69d61dc68e43d315e5828a9714b383256ae64698fde7185890dee4d54ec43bf9'},
  'knee-calf-raise':{frames:40,hash:'9cbcf4a1744259a33df9a971c2bd3ebccf2d03ce3cf6b5145892bb46f12700dd'},
};
const labels={en:{playing:title=>title+': animation playing',held:title=>title+': animation complete',failure:'Animation unavailable. Refer to the original illustration or written steps.'},'zh-TW':{playing:title=>title+'動作示範（播放中）',held:title=>title+'動作示範（已完成）',failure:'動畫無法載入，請參考原圖或文字步驟。'}};
const qaType=process.env.QA_CASE||'all';
function fixture({origin,locale,holdInit,holdFrame,slowVisible,disableWorker,noObserver,initiallyHidden,splitSource}) {
  if(location.origin!==origin)return;
  localStorage.setItem('rehab.language.v1',locale);localStorage.setItem('rehab.onboardingSeen.v1','true');
  if(noObserver)window.IntersectionObserver=undefined;
  if(initiallyHidden)Object.defineProperty(document,'hidden',{configurable:true,value:true});
  // Separate only the motion loader's detached new Image() request from
  // <picture>'s same-URL request; browser test fixture, never production code.
  if(splitSource){
    const NativeImage=window.Image,src=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
    window.Image=function(...args){const i=new NativeImage(...args);Object.defineProperty(i,'src',{get:()=>src.get.call(i),set:v=>src.set.call(i,v+'?qa-motion-source=1')});return i};
  }
  if(slowVisible){const si=window.setInterval.bind(window);window.setInterval=(cb,ms,...args)=>si(cb,ms===100?600:ms,...args)}
  const s=window.__motionQA={documentToken:String(performance.timeOrigin)+':'+Math.random(),started:0,terminated:0,framePosts:0,heldInit:[],heldFrame:[],draws:[],violations:[],holdInit,holdFrame};
  window.addEventListener('unhandledrejection',event=>s.violations.push(String(event.reason)));
  const Native=Worker;
  class W extends Native {
    constructor(...args){super(...args);s.started++}
    terminate(){s.terminated++;super.terminate()}
    postMessage(data,transfer){
      if(data.type==='init'&&s.holdInit){s.heldInit.push(()=>super.postMessage(data,transfer??[]));return}
      if(data.type==='frame'){
        s.framePosts++;
        if(s.holdFrame){
          s.heldFrame.push({
            release:()=>super.postMessage(data,transfer??[]),
            error:()=>this.dispatchEvent(new MessageEvent('message',{data:{phase:data.phase,patch:{left:-1,top:-1,w:1,h:1,buffer:new ArrayBuffer(4)}}}))
          });return;
        }
      }
      return super.postMessage(data,transfer??[]);
    }
  }
  window.Worker=disableWorker?undefined:W;
  const draw=CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage=function(...args){
    const result=draw.apply(this,args);
    const el=this.canvas.closest('[data-exercise-motion]');
    if(el?.dataset.motionState==='playing')s.draws.push(performance.now());
    return result;
  };
}
const snapshot=p=>p.evaluate(()=>{const {documentToken,started,terminated,framePosts,draws,violations,heldInit,heldFrame}=window.__motionQA;return {documentToken,started,terminated,framePosts,draws:draws.length,first:draws[0],last:draws.at(-1),violations:[...violations],heldInit:heldInit.length,heldFrame:heldFrame.length}});
const readCanvas=async c=>c.evaluate(e=>{const d=e.getContext('2d').getImageData(0,0,e.width,e.height).data;let h=2166136261;for(const x of d)h=Math.imul(h^x,16777619)>>>0;return h});
const delay=(p,ms)=>p.waitForTimeout(ms);
async function launch(engine){
  if(engine===chromium&&process.env.PW_CHROMIUM_PACKAGE){const spec=(await import(process.env.PW_CHROMIUM_PACKAGE)).default;return engine.launch({executablePath:await spec.executablePath(),args:spec.args});}
  const opts=engine===chromium&&process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM,args:['--no-sandbox']}:undefined;
  return engine.launch(opts);
}
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,rows=[];
  const engines=process.env.PW_ENGINE==='chromium'?[chromium]:process.env.PW_ENGINE==='webkit'?[webkit]:[chromium,webkit];
  const selected=process.env.QA_ID?[process.env.QA_ID]:ids, widths=process.env.QA_WIDTH?[Number(process.env.QA_WIDTH)]:[320,375,390], locales=process.env.QA_LOCALE?[process.env.QA_LOCALE]:['zh-TW','en'];
  if(out)fs.mkdirSync(out,{recursive:true});
  const addRow=(row)=>{rows.push(row);console.log('PASS',JSON.stringify(row));if(out)fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(rows,null,2));if(resultFile)fs.writeFileSync(resultFile,JSON.stringify(rows,null,2));};
  try{
    for(const engine of engines){
      const browser=await launch(engine);console.log('Browser',engine.name(),browser.version());
      try{
        for(const id of selected)for(const width of widths)for(const locale of locales){
          const url=origin+'/exercise/'+id,webp='/exercise-visuals/detail/'+id+'/breathing-style-v2.webp',png='/exercise-visuals/movements/'+id+'.png';
          assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,webp))).digest('hex'),targets[id].hash);
          async function context(options={},task){
            const c=await browser.newContext({viewport:{width,height:options.height||844},locale,reducedMotion:options.reduced?'reduce':'no-preference',serviceWorkers:'block'});
            try{
              await c.addInitScript(fixture,{origin,locale,holdInit:!!options.holdInit,holdFrame:!!options.holdFrame,slowVisible:!!options.slowVisible,disableWorker:!!options.disableWorker,noObserver:!!options.noObserver,initiallyHidden:!!options.initiallyHidden,splitSource:!!options.splitSource});
              const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
              await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();if(options.splitSource&&u.pathname===webp&&u.searchParams.has('qa-motion-source'))return r.continue();if(options.failWebp&&u.pathname===webp)return options.failWebp==='404'?r.fulfill({status:404,body:'missing'}):r.fulfill({status:200,contentType:'image/webp',body:options.failWebp==='corrupt'?'bad webp':fs.readFileSync(path.join(root,png))});if(options.failPng&&u.pathname===png)return r.fulfill({status:404,body:'missing'});return r.continue()});
              const wrap=p.locator('#overview [data-exercise-motion]'),canvas=wrap.locator('canvas'),pic=wrap.locator('picture img'),state=s=>wrap.locator('[data-motion-state="'+s+'"]');
              await task({c,p,wrap,canvas,pic,url,state,webp,png});
              assert.deepEqual(errors,[],'page exceptions');
              if(p.url().startsWith(origin))assert.deepEqual((await snapshot(p)).violations,[],'unhandled renderer rejection');
            }finally{await c.close()}
          }
          if(['all','normal','accessibility','red'].includes(qaType)){
            await context({},async({p,wrap,canvas,pic,url})=>{
              await p.goto(url,{waitUntil:'domcontentloaded'});await wrap.waitFor();
              // The released base is deliberately expected to fail this exact requirement.
              assert.equal(await wrap.getByRole('button',{name:/Play animation|播放動畫/}).count(),0,'AUTO-01: Play button is still present');
              if(qaType==='red')throw Error('RED control: base unexpectedly passed missing Play assertion');
              await canvas.waitFor({state:'visible'});
              const title=await p.locator('#overview h1').textContent();
              assert.equal(await canvas.getAttribute('aria-label'),labels[locale].playing(title));
              assert(await canvas.getAttribute('aria-describedby'),'animation should describe written guidance');
              assert.equal(await canvas.getAttribute('aria-live'),null);
              assert(!(await pic.isVisible()),'duplicate original while active');assert.equal(await wrap.getByRole('button').count(),0,'visible playback controls remain');
              const initial=await readCanvas(canvas),box=await wrap.boundingBox();
              const [visual,figure]=await Promise.all([canvas.boundingBox(),wrap.locator('[data-motion-figure]').boundingBox()]);
              assert(visual.x>=figure.x-0.5&&visual.y>=figure.y-0.5&&visual.x+visual.width<=figure.x+figure.width+0.5&&visual.y+visual.height<=figure.y+figure.height+0.5,'visual exceeds reserved illustration slot');
              assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');
              assert.equal(await pic.getAttribute('alt'),'','static decorative alt changed');
              const changes=await canvas.evaluate(c=>new Promise(resolve=>{let n=0;const o=new MutationObserver(es=>{n+=es.length});o.observe(c,{attributes:true,attributeFilter:['aria-label']});setTimeout(()=>{o.disconnect();resolve(n)},350)}));
              assert.equal(changes,0,'per-frame label mutation');
              await p.waitForFunction(()=>window.__motionQA.draws.length>=6);
              const progress=await readCanvas(canvas);assert.notEqual(initial,progress,'visible canvas did not move');
              if(out)await canvas.screenshot({path:path.join(out,engine.name()+'-'+width+'-'+locale+'-'+id+'-motion.png')});
              await p.waitForFunction(count=>window.__motionQA.draws.length>count*2,targets[id].frames,{timeout:15000});
              const before=await snapshot(p);assert.equal(await canvas.getAttribute('aria-label'),labels[locale].playing(title));
              assert(before.last-before.first>5000,'repeat must continue beyond the former deadline');
              const control=p.locator('[data-motion-page-control]');assert(await control.isVisible());assert.equal(await control.getAttribute('aria-checked'),'true');
              assert.deepEqual(await wrap.boundingBox(),box,'illustration layout shifted while demonstrating');
              // Relocalize a running animation without new renderer work or label mismatch.
              const newLocale=locale==='en'?'zh-TW':'en';
              await p.locator('.app-language-switch').getByRole('button').filter({hasText:newLocale==='en'?'EN':'TW'}).click();
              const newTitle=await p.locator('#overview h1').textContent();
              assert.equal(await canvas.getAttribute('aria-label'),labels[newLocale].playing(newTitle));
              assert.equal((await snapshot(p)).started,1);
              await control.focus();await p.keyboard.press('Space');
              await p.waitForFunction(()=>document.querySelector('[data-exercise-motion]')?.dataset.motionState==='paused');
              await pic.waitFor({state:'visible'});assert(!(await canvas.isVisible()));assert.equal(await control.getAttribute('aria-checked'),'false');assert(await control.evaluate(e=>e===document.activeElement));
              const paused=await snapshot(p);await delay(p,600);const after=await snapshot(p);assert.equal(after.draws,paused.draws);assert.equal(after.framePosts,paused.framePosts);assert.equal(after.started,1);
              assert.equal(await p.locator('#steps,#safety,#start,#record').count(),4);
              const storage=await p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)])));
              assert(!Object.keys(storage).some(k=>/logs|records|session/i.test(k)),'unexpected training record storage');
              if(out)await pic.screenshot({path:path.join(out,engine.name()+'-'+width+'-'+locale+'-'+id+'-paused.png')});
              addRow({case:'normal',engine:engine.name(),id,width,locale,frames:before.draws,activeMs:before.last-before.first,workerStarts:after.started,canvas:[visual.width,visual.height],labelMutations:changes});
            });
          }
          if(['all','reduced','accessibility'].includes(qaType)){
            await context({reduced:true},async({p,wrap,canvas,pic,url})=>{
              await p.goto(url);await wrap.waitFor();await pic.evaluate(i=>i.decode());assert(await pic.isVisible());assert(!(await canvas.isVisible()));assert.equal(await wrap.getByRole('button').count(),0);
              const a=await snapshot(p);assert.equal(a.started,0);await p.emulateMedia({reducedMotion:'no-preference'});await delay(p,650);assert.equal((await snapshot(p)).started,0,'preference resumed without navigation');
              addRow({case:'reduced',engine:engine.name(),id,width,locale,workerStarts:a.started});
            });
          }
          // The remaining lifecycle/failure cases run once per target and engine at a common mobile width, plus the full normal/reduced matrix.
          if(!process.env.QA_ALL_PROFILES&&(width!==390||locale!=='en'))continue;
          if(['all','lifecycle','keyboard'].includes(qaType)){
            for(const ending of ['reduce','offscreen','pagehide','unmount','error']){
              await context({holdFrame:true},async({p,wrap,canvas,pic,url})=>{
                await p.goto(url);await wrap.waitFor();await p.waitForFunction(()=>window.__motionQA.heldFrame.length>0);
                const a=await snapshot(p);
                if(ending==='reduce')await p.emulateMedia({reducedMotion:'reduce'});
                else if(ending==='offscreen')await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
                else if(ending==='pagehide')await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));
                else if(ending==='unmount'){const back=p.locator('a[href="/exercises"]:visible').first();await back.click();await p.waitForURL('**/exercises')}
                else {
                  const back=p.locator('a[href="/exercises"]:visible').first();await back.evaluate(e=>e.focus({preventScroll:true}));assert(await back.evaluate(e=>e===document.activeElement));
                  await p.evaluate(()=>window.__motionQA.heldFrame.shift().error());
                  await wrap.getByText(labels[locale].failure,{exact:true}).waitFor();assert(await back.evaluate(e=>e===document.activeElement),'failure stole focus');
                }
                await delay(p,300);if(ending!=='unmount'){assert(!(await canvas.isVisible()));await p.evaluate(()=>window.__motionQA.heldFrame.splice(0).forEach(f=>{try{f.release()}catch{}}));await delay(p,300);assert(await pic.isVisible());const b=await snapshot(p);assert.equal(b.started,a.started);assert.equal(b.framePosts,a.framePosts);assert.equal(b.draws,a.draws);assert(b.terminated>=1);if(ending==='offscreen'){await p.evaluate(()=>window.__motionQA.holdFrame=false);await wrap.scrollIntoViewIfNeeded();await canvas.waitFor({state:'visible'});assert.equal((await snapshot(p)).started,a.started+1);}if(ending==='reduce'){await p.emulateMedia({reducedMotion:'no-preference'});await delay(p,300);assert.equal((await snapshot(p)).started,a.started);}}
                else {const b=await snapshot(p);assert(b.terminated>=1);assert.equal(await p.locator('[data-exercise-motion]').count(),0)}
                addRow({case:'loading-'+ending,engine:engine.name(),id,width,locale});
              });
            }
            await context({holdInit:true},async({p,wrap,canvas,pic,url})=>{
              await p.goto(url);await p.waitForFunction(()=>window.__motionQA.heldInit.length===1);
              assert(await pic.isVisible());assert(!(await canvas.isVisible()));
              const baseline=await wrap.boundingBox();await p.emulateMedia({reducedMotion:'reduce'});await delay(p,300);
              const a=await snapshot(p);assert.equal(a.started,1);assert(a.terminated>=1);assert.equal(a.framePosts,0);
              assert(await pic.isVisible());assert.deepEqual(await wrap.boundingBox(),baseline);
              await p.emulateMedia({reducedMotion:'no-preference'});await delay(p,300);assert.equal((await snapshot(p)).started,1);
              addRow({case:'initial-cancel',engine:engine.name(),id,width,locale});
            });
            // Full preparation is verified separately; cancel *visible* motion,
            // not only the previously tested pending worker request.
            for(const ending of ['reduce','offscreen','pagehide','unmount','hidden']){
              await context({},async({p,wrap,canvas,pic,url})=>{
                await p.goto(url);await canvas.waitFor({state:'visible'});await p.waitForFunction(()=>window.__motionQA.draws.length>=2);
                if(ending==='reduce')await p.emulateMedia({reducedMotion:'reduce'});
                else if(ending==='offscreen')await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
                else if(ending==='pagehide')await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));
                else if(ending==='hidden')await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))});
                else {await p.locator('a[href="/exercises"]:visible').first().click();await p.waitForURL('**/exercises')}
                await canvas.waitFor({state:'hidden'});const a=await snapshot(p);
                await delay(p,350);const stopped=await snapshot(p);
                assert.equal(stopped.draws,a.draws);assert.equal(stopped.framePosts,a.framePosts);assert.equal(stopped.started,a.started);assert(stopped.terminated>=1);
                if(ending==='unmount')assert.equal(await p.locator('[data-exercise-motion]').count(),0);
                else {assert(await pic.isVisible());
                  if(ending==='offscreen'){await wrap.scrollIntoViewIfNeeded();await canvas.waitFor({state:'visible'});assert.equal((await snapshot(p)).started,a.started+1);}
                  if(ending==='hidden'){await p.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))});await canvas.waitFor({state:'visible'});assert.equal((await snapshot(p)).started,a.started+1);}
                  if(ending==='reduce'){await p.emulateMedia({reducedMotion:'no-preference'});await delay(p,350);assert.equal((await snapshot(p)).started,a.started);}
                  if(ending==='pagehide'){await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));await delay(p,350);assert.equal((await snapshot(p)).started,a.started);}
                }
                addRow({case:'playing-'+ending,engine:engine.name(),id,width,locale});
              });
            }
            await context({holdInit:true},async({p,wrap,canvas,pic,url})=>{
              await p.goto(url);await p.waitForFunction(()=>window.__motionQA.heldInit.length===1);
              const box=await wrap.boundingBox();assert(await pic.isVisible());
              await p.evaluate(()=>{const s=window.__motionQA;s.holdInit=false;s.heldInit.splice(0).forEach(f=>f())});
              await canvas.waitFor({state:'visible'});assert.deepEqual(await wrap.boundingBox(),box,'layout shifted as loading completed');
              addRow({case:'delayed-preparation-layout',engine:engine.name(),id,width,locale});
            });
            // Cyclic auto-motion may exceed five seconds only with the
            // always available page-level stop; deliberately slow ticks
            // must not speed up or skip phases to catch up.
            await context({slowVisible:true},async({p,wrap,canvas,pic,url})=>{
              await p.goto(url);await canvas.waitFor({state:'visible'});await delay(p,5500);
              const a=await snapshot(p);assert(a.draws>0&&a.draws<targets[id].frames);
              assert.equal(await wrap.getAttribute('data-motion-state'),'playing');
              const control=p.locator('[data-motion-page-control]');assert(await control.isVisible());assert.equal(await control.getAttribute('aria-checked'),'true');
              await control.focus();await p.keyboard.press('Space');await pic.waitFor({state:'visible'});assert(!(await canvas.isVisible()));
              const stopped=await snapshot(p);await delay(p,650);assert.equal((await snapshot(p)).draws,stopped.draws);
              addRow({case:'slow-visible-accessible-stop',engine:engine.name(),id,width,locale,frames:a.draws});
            });
            // A short viewport must not prepare an illustration that has not
            // been reached. Scroll into view and verify automatic first start.
            await context({height:180},async({p,wrap,canvas,url})=>{
              await p.goto(url);await wrap.waitFor();await delay(p,500);
              assert.equal((await snapshot(p)).started,0,'offscreen initial figure started a worker');
              await wrap.locator('[data-motion-figure]').scrollIntoViewIfNeeded();
              await canvas.waitFor({state:'visible'});
              addRow({case:'initial-offscreen-entry',engine:engine.name(),id,width,locale});
            });
          }
          if(['all','supplemental'].includes(qaType)){
            await context({},async({p,canvas,url})=>{
              await p.goto(url);await canvas.waitFor({state:'visible'});await p.waitForFunction(()=>window.__motionQA.draws.length>=2);
              const nextLocale=locale==='en'?'zh-TW':'en';
              await p.locator('.app-language-switch').getByRole('button').filter({hasText:nextLocale==='en'?'EN':'TW'}).click();
              const title=await p.locator('#overview h1').textContent();assert.equal(await canvas.getAttribute('aria-label'),labels[nextLocale].playing(title));
              await p.waitForFunction(count=>window.__motionQA.draws.length>count,targets[id].frames);
              const a=await snapshot(p);assert.equal(a.started,1);assert(a.draws>targets[id].frames);
              assert.equal(await canvas.getAttribute('aria-label'),labels[nextLocale].playing(title));
              addRow({case:'locale-during-motion',engine:engine.name(),id,width,locale});
            });
            await context({},async({p,canvas,url})=>{
              await p.goto(url);await canvas.waitFor({state:'visible'});const a=await snapshot(p);
              await p.locator('a[href="/exercises"]:visible').first().click();await p.waitForURL('**/exercises');
              // Router history can change before React commits the destination.
              // Wait for genuine route teardown, not just the URL mutation.
              await p.locator('[data-exercise-motion]').waitFor({state:'detached'});
              await p.goBack();await p.waitForURL('**/exercise/'+id);await canvas.waitFor({state:'visible'});
              const b=await snapshot(p);const freshDocument=a.documentToken!==b.documentToken;assert.equal(b.started,freshDocument?1:a.started+1,'deliberate route re-entry did not create one new demo');
              addRow({case:'deliberate-route-reentry',engine:engine.name(),id,width,locale,freshDocument});
            });
            await context({disableWorker:true},async({p,wrap,canvas,pic,url})=>{
              await p.goto(url);await wrap.getByText(labels[locale].failure,{exact:true}).waitFor();
              assert(await pic.isVisible());assert(!(await canvas.isVisible()));assert.equal((await snapshot(p)).started,0);
              addRow({case:'worker-unavailable',engine:engine.name(),id,width,locale});
            });
            await context({holdFrame:true},async({p,wrap,canvas,pic,url})=>{
              await p.goto(url);await p.waitForFunction(()=>window.__motionQA.heldFrame.length===1);
              assert(await pic.isVisible());assert(!(await canvas.isVisible()));
              await wrap.getByText(labels[locale].failure,{exact:true}).waitFor({timeout:10000});
              const a=await snapshot(p);assert(a.terminated>=1);assert.equal(a.draws,0);assert(await pic.isVisible());
              await p.evaluate(()=>window.__motionQA.heldFrame.splice(0).forEach(f=>{try{f.release()}catch{}}));await delay(p,350);
              const b=await snapshot(p);assert.equal(b.framePosts,a.framePosts);assert.equal(b.draws,0);assert(!(await canvas.isVisible()));
              addRow({case:'preparation-deadline',engine:engine.name(),id,width,locale});
            });
          }

          if(['all','visibility','accessibility'].includes(qaType)){
            // Actual viewport geometry, not synthetic intersection ratios.
            // Position a known sliver of the illustration at the viewport bottom.
            const setVisible=async(p,fraction)=>p.evaluate(fraction=>{
              const el=document.querySelector('[data-motion-figure]'),r=el.getBoundingClientRect();
              window.scrollTo(0,window.scrollY+r.top-innerHeight+r.height*fraction);
              const b=el.getBoundingClientRect();
              return Math.max(0,Math.min(b.bottom,innerHeight)-Math.max(b.top,0))/b.height;
            },fraction);
            for(const noObserver of [false,true]){
              await context({height:180,noObserver,holdInit:true},async({p,wrap,canvas,pic,url})=>{
                await p.goto(url);await wrap.waitFor();await delay(p,300);
                assert.equal((await snapshot(p)).started,0,'initial offscreen preparation');
                const sliver=await setVisible(p,.15);
                assert(sliver>.1&&sliver<.25,'fixture did not reach subthreshold intersection');
                await delay(p,400);assert.equal((await snapshot(p)).started,0,'subthreshold viewport started preparation');
                const enough=await setVisible(p,.35);
                assert(enough>=.25&&enough<.5,'fixture did not reach sufficient intersection');
                await p.waitForFunction(()=>window.__motionQA.heldInit.length===1);
                assert(await pic.isVisible());assert(!(await canvas.isVisible()));
                // A scroll-away cancels all preparation. A visible re-entry
                // requests a fresh bounded worker, never catches up old work.
                await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
                await p.waitForFunction(()=>document.querySelector('[data-exercise-motion]').dataset.motionState==='fallback');
                const a=await snapshot(p);assert.equal(a.started,1);assert(a.terminated>=1);assert.equal(a.framePosts,0);assert(!(await canvas.isVisible()));
                await setVisible(p,.35);await p.waitForFunction(()=>window.__motionQA.started===2);assert.equal((await snapshot(p)).framePosts,0);
                addRow({case:noObserver?'no-observer-threshold':'observer-threshold',engine:engine.name(),id,width,locale,sliver,enough,workerStarts:a.started});
              });
              await context({initiallyHidden:true,noObserver,holdInit:true},async({p,wrap,canvas,pic,url})=>{
                await p.goto(url);await wrap.waitFor();await delay(p,400);
                assert.equal((await snapshot(p)).started,0,'hidden document started preparation');
                assert(await pic.isVisible());assert(!(await canvas.isVisible()));
                await p.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))});
                await p.waitForFunction(()=>window.__motionQA.heldInit.length===1);
                const a=await snapshot(p);assert.equal(a.started,1);assert.equal(a.framePosts,0);
                addRow({case:noObserver?'no-observer-initially-hidden':'observer-initially-hidden',engine:engine.name(),id,width,locale});
              });
            }
            await context({holdInit:true,splitSource:true,failWebp:'404',failPng:true},async({p,wrap,canvas,url})=>{
              await p.goto(url);await p.waitForFunction(()=>window.__motionQA.heldInit.length===1);
              const steps=wrap.locator('a[href="#steps"]');await steps.waitFor();
              await steps.focus();assert(await steps.evaluate(e=>e===document.activeElement));
              const box=await wrap.boundingBox();
              await p.evaluate(()=>{const s=window.__motionQA;s.holdInit=false;s.heldInit.splice(0).forEach(f=>f())});
              await p.waitForFunction(()=>document.querySelector('[data-exercise-motion]').dataset.motionState==='fallback');
              const a=await snapshot(p);assert(a.framePosts>0,'fixture did not prepare successful animation source');
              assert.equal(a.draws,0);assert(!(await canvas.isVisible()));assert(await steps.evaluate(e=>e===document.activeElement));
              assert.deepEqual(await wrap.boundingBox(),box,'focused fallback changed layout');
              await p.keyboard.press('Enter');await p.waitForURL('**#steps');
              addRow({case:'successful-motion-preserves-focused-steps',engine:engine.name(),id,width,locale});
            });
          }

          if(['all','visual-fallback'].includes(qaType)){
            await context({holdInit:true},async({p,wrap,canvas,pic,url})=>{
              await p.goto(url);await p.waitForFunction(()=>window.__motionQA.heldInit.length===1);
              assert.equal(await wrap.getByRole('status').count(),0,'inactive status exposed to accessibility tree');
              await pic.evaluate(i=>i.decode());const cue=wrap.locator('[data-heel-lift-cue]');await cue.waitFor();
              const picture=wrap.locator('picture[data-frozen-art-picture]'),figure=wrap.locator('[data-motion-figure]');
              const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
              const before=await picture.screenshot(),pictureBox=await picture.boundingBox(),slot=await figure.boundingBox(),cuePath=await cue.locator('path').getAttribute('d');
              if(out)fs.writeFileSync(path.join(out,engine.name()+'-'+width+'-'+locale+'-'+id+'-picture-before.png'),before);
              await p.evaluate(()=>{const s=window.__motionQA;s.holdInit=false;s.heldInit.splice(0).forEach(f=>f())});
              await canvas.waitFor({state:'visible'});await p.waitForFunction(count=>window.__motionQA.draws.length>=count,targets[id].frames);
              await p.emulateMedia({reducedMotion:'reduce'});await cue.waitFor();
              assert.equal(await wrap.getByRole('status').count(),1,'duplicate or missing active fallback status');
              const restored=await picture.screenshot(),after=await picture.boundingBox();
              if(out)fs.writeFileSync(path.join(out,engine.name()+'-'+width+'-'+locale+'-'+id+'-picture-restore.png'),restored);
              assert.equal(hash(restored),hash(before),'restored rendered picture bytes differ');
              assert.equal(await cue.locator('path').getAttribute('d'),cuePath,'restored cue geometry differs');
              assert.deepEqual(await figure.boundingBox(),slot,'fallback illustration slot changed');
              assert.deepEqual(after,pictureBox,'restored picture moved within the stable slot');
              // Record whitespace honestly: native portrait slot is taller than
              // the unchanged approved landscape paired screenshot.
              addRow({case:'visual-fallback',engine:engine.name(),id,width,locale,picture:[pictureBox.width,pictureBox.height],slot:[slot.width,slot.height],pictureSha256:hash(before)});
            });
          }
          if(['all','failure','keyboard'].includes(qaType))for(const failWebp of ['404','corrupt','wrong-size'])for(const failPng of failWebp==='wrong-size'?[false]:[false,true]){
            await context({failWebp,failPng},async({p,wrap,canvas,url,png})=>{
              await p.goto(url);await wrap.getByText(labels[locale].failure,{exact:true}).waitFor();assert(!(await canvas.isVisible()));
              if(failPng){const steps=wrap.locator('a[href="#steps"]');await steps.waitFor();assert(await steps.isVisible());await steps.focus();assert(await steps.evaluate(e=>e===document.activeElement),'original steps link lost keyboard access');await p.keyboard.press('Enter');await p.waitForURL('**#steps');}
              else {const img=wrap.locator('img');await img.evaluate(i=>i.decode());assert(await img.isVisible());assert.equal(new URL(await img.evaluate(i=>i.currentSrc)).pathname,failWebp==='wrong-size'?webp:png)}
              addRow({case:'failure-'+failWebp+(failPng?'-both':''),engine:engine.name(),id,width,locale});
            });
          }
          if(['all','catalog'].includes(qaType)){
            // All supported catalogue cards mount a motion shell even offscreen.
            // Reduced motion makes this inventory check deterministic; normal
            // autoplay, visibility and queue behavior are covered by the dedicated
            // catalogue browser suite.
            await context({reduced:true},async({p})=>{
              await p.goto(origin+'/exercises?mode=all&bodyArea=all');
              await p.waitForSelector('a[href^="/exercise/'+id+'"]');
              const wraps=p.locator('[data-exercise-motion][data-motion-surface=catalog]');
              assert.equal(await wraps.count(),ids.length+3);
              assert.equal(await p.locator('[data-exercise-motion]').count(),ids.length+3);
              assert.equal(await p.locator('canvas[role=img]').count(),ids.length+3);
              for(const target of [...ids,'ankle-circles','ankle-gastrocnemius-stretch','ankle-soleus-stretch']){
                const card=p.locator('article').filter({has:p.locator('a[href^="/exercise/'+target+'?"]')});
                const motion=card.locator('[data-exercise-motion][data-motion-surface=catalog]');
                assert.equal(await motion.count(),1);
                assert.equal(await motion.getAttribute('data-motion-state'),'reduced');
                assert.equal(await motion.locator('canvas[role=img]').count(),1);
                assert(!(await motion.locator('canvas[role=img]').isVisible()));
              }
              assert.equal((await snapshot(p)).started,0);
            });
            await context({},async({p})=>{
              await p.goto(origin+'/exercise/neck-heat-relax');await p.waitForSelector('#overview h1');assert.equal(await p.locator('[data-exercise-motion],canvas[role=img]').count(),0);assert.equal((await snapshot(p)).started,0);
              addRow({case:'catalog/non-target',engine:engine.name(),id,width,locale});
            });
          }
        }
      }finally{await browser.close()}
    }
    console.log('TOTAL PASS',rows.length);
  }finally{server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
