// Build first; optional PW_PACKAGE. Local browser + real worker only.
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve('dist'),mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.html':'text/html'};
const server=http.createServer((q,r)=>{const p=new URL(q.url,'http://localhost').pathname,ext=path.extname(p);try{r.setHeader('Content-Type',mime[ext]||'text/html');r.end(fs.readFileSync(path.join(root,ext?p:'index.html')));}catch{r.writeHead(404);r.end();}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
try{for(const engine of [chromium,webkit]){const b=await engine.launch();try{
 // Independently rasterize the exact source; the test does not use the mesh's
 // masks to discover the fixed wall/foot strips. These are registered visual
 // landmarks from the approved left preparation panel.
 const check=await b.newPage();await check.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());await check.goto(origin+'/ankle-mobility');
 const module='/assets/'+fs.readdirSync(path.join(root,'assets')).find(n=>n.startsWith('ankleAssessmentMotionRenderer-'));
 const raw=await check.evaluate(async module=>{
  const {createAnkleAssessmentMotionRenderer}=await import(module),im=new Image();im.src='/assessment-visuals/ankle-mobility-standalone-stance.webp';await im.decode();
  const c=document.createElement('canvas');c.width=510;c.height=610;const ref=document.createElement('canvas');ref.width=510;ref.height=610;const g=ref.getContext('2d');g.setTransform(.72,0,0,.72,0,0);g.drawImage(im,0,0);
  const baseline=g.getImageData(0,0,510,610).data,controller=new AbortController(),renderer=await createAnkleAssessmentMotionRenderer(c,im,controller.signal),ctx=c.getContext('2d'),frames=[];
  try{for(let f=0;f<=32;f++){await renderer.prepare(f);renderer.draw(f);const actual=ctx.getImageData(0,0,510,610).data;let moved=0,fixed=0;
   for(let y=0;y<610;y++)for(let x=0;x<510;x++){const k=(y*510+x)*4;if(![0,1,2,3].some(z=>actual[k+z]!==baseline[k+z]))continue;moved++;if(x>=474||y>=558)fixed++;}
   frames.push({f,moved,fixed});
  }}finally{controller.abort();}
  return frames;
 },module);assert.equal(raw[0].moved,0);assert(raw.slice(1).every(r=>r.moved>0&&r.fixed===0));console.log(engine.name(),'33 source/fixed support pixel phases PASS');await check.close();
 for(const action of ['cancel','navigation','failure']){
 const c=await b.newContext({viewport:{width:320,height:800},serviceWorkers:'block'});
 try{
 await c.addInitScript(()=>{localStorage.setItem('rehab.language.v1','en');localStorage.setItem('rehab.onboardingSeen.v1','true');const Native=window.Worker;window.__ankleWorkers=[];window.Worker=function(url,opts){const w=new Native(url,opts);if(String(url).includes('ankleAssessmentMotion.worker')){const item={terminated:0};window.__ankleWorkers.push(item);const terminate=w.terminate.bind(w);w.terminate=()=>{item.terminated++;return terminate();};}return w;};window.Worker.prototype=Native.prototype;});
 let release,requested;const gate=new Promise(r=>release=r),hit=new Promise(r=>requested=r);
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();if(u.pathname.includes('ankleAssessmentMotion.worker')){requested();if(action==='failure')return r.fulfill({status:404,contentType:'text/javascript',body:'missing'});await gate;try{return await r.continue();}catch{return;}}return r.continue();});
 const p=await c.newPage();await p.goto(origin+'/ankle-mobility');const wrap=p.locator('#ankle-diagram [data-exercise-motion]'),button=wrap.locator('button').first();await wrap.locator('img').evaluate(i=>i.decode());assert.equal(await p.evaluate(()=>window.__ankleWorkers.length),0);
 await button.focus();await p.keyboard.press('Enter');await hit;
 if(action==='failure'){await wrap.getByText('Animation unavailable. Refer to the original illustration or written steps.').waitFor();assert(await button.evaluate(e=>document.activeElement===e));}
 else if(action==='cancel'){await p.keyboard.press('Space');await wrap.getByRole('button',{name:'Play animation',exact:true}).waitFor();assert(await button.evaluate(e=>document.activeElement===e));release();}
 else{await p.locator('nav[aria-label] a').nth(1).click();await wrap.locator('canvas').waitFor({state:'detached'});release();await p.goBack();await wrap.getByRole('button',{name:'Play animation',exact:true}).waitFor();}
 await p.waitForTimeout(300);assert.equal(await wrap.locator('canvas').count(),0);assert(await wrap.locator('figure').isVisible());assert.deepEqual(await p.evaluate(()=>window.__ankleWorkers.map(w=>w.terminated)),[1]);
 console.log(engine.name(),action,'PASS');
 }finally{await c.close();}
}}finally{await b.close();}}}finally{await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1});
