// Actual built browser regression: npm run build; node scripts/standing-arm-swing-motion-browser-qa.cjs.
// Optional PW_PACKAGE, QA_DIST, QA_RESULT. Test-only isolated synthetic storage.
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.QA_DIST||path.join(__dirname,'../dist');
const id='shoulder-standing-arm-swings',asset='/exercise-visuals/detail/'+id+'/breathing-style-v2.webp',png='/exercise-visuals/movements/'+id+'.png';
const mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname;try{if(p==='/__qa-arm-renderer.js'&&qaRendererModule){res.setHeader('Content-Type','text/javascript');return res.end(qaRendererModule)}res.setHeader('Content-Type',mime[path.extname(p)]||'text/html');res.setHeader('Cache-Control','no-store');res.end(fs.readFileSync(path.join(root,path.extname(p)?p:'index.html')))}catch{res.writeHead(404);res.end()}});
const rows=[];
const rendererChunk=()=>fs.readdirSync(path.join(root,'assets')).find(n=>n.startsWith('standingArmSwingRenderer-')&&n.endsWith('.js'));
let qaRendererModule;
function fixture({origin,locale}){
 if(location.origin!==origin)return;
 localStorage.setItem('rehab.language.v1',locale);localStorage.setItem('rehab.onboardingSeen.v1','true');
 window.__armFrames=[];
 const reset=CanvasRenderingContext2D.prototype.resetTransform;
 const fingerprint=(g,x,y,w,h)=>{const d=g.getImageData(x,y,w,h).data;let v=2166136261;for(let i=0;i<d.length;i++)v=Math.imul(v^d[i],16777619);return v>>>0};
 CanvasRenderingContext2D.prototype.resetTransform=function(){const r=reset.call(this);if(this.canvas.width===394&&this.canvas.height===591&&this.canvas.closest('[data-exercise-motion]')){
  const a=window.__armFrames;if(a.length<160)a.push([fingerprint(this,0,120,394,235),fingerprint(this,140,24,100,90),fingerprint(this,120,500,190,65)]);
 }return r;};
}
async function setup(b,origin,width,locale,mode){
 const c=await b.newContext({viewport:{width,height:844},locale,reducedMotion:mode==='reduced'?'reduce':'no-preference',serviceWorkers:'block'});
 const errors=[];await c.addInitScript(fixture,{origin,locale});
 if(mode==='renderer404'&&!rendererChunk())await c.addInitScript(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){if(type==='2d'&&this.width===394&&this.height===591&&this.closest('[data-exercise-motion]'))return null;return original.call(this,type,...args)}});
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();if(mode==='source404'&&u.pathname===asset)return r.fulfill({status:404,body:'missing'});if(mode==='renderer404'&&u.pathname.includes('standingArmSwingRenderer')&&u.pathname.endsWith('.js'))return r.fulfill({status:404,body:'missing'});return r.continue()});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));return {p,c,errors};
}
async function mount(p,origin,surface){
 await p.goto(origin+(surface==='catalog'?'/exercises?mode=all&bodyArea=all':'/exercise/'+id),{waitUntil:'domcontentloaded'});
 const target=surface==='catalog'?p.locator('article').filter({has:p.locator('a[href^="/exercise/'+id+'"]')}).first():p.locator('#overview');
 const m=target.locator('[data-exercise-motion]');await m.scrollIntoViewIfNeeded();return {m,canvas:m.locator('canvas'),image:m.locator('picture img').first()};
}
async function live(b,engine,origin,width,locale,surface,expected){
 const {p,c,errors}=await setup(b,origin,width,locale,'normal');try{
  const {m,canvas}=await mount(p,origin,surface);
  await p.waitForFunction(()=>window.__armFrames.length>=121,{},{timeout:25000});
  const frames=await p.evaluate(()=>window.__armFrames);assert(frames.length>=121);
  const head=new Set(frames.map(f=>f[1])),shoe=new Set(frames.map(f=>f[2]));assert.equal(head.size,1);assert.equal(shoe.size,1);
  assert(new Set(frames.slice(0,40).map(f=>f[0])).size>=20);
  for(let i=0;i<121;i++){assert.deepEqual(frames[i],frames[i%40],'exact deterministic 3-cycle pixel sequence');assert.deepEqual(frames[i].slice(1),expected[i%40].slice(1),'mounted fixed head/feet exactly match independent renderer');}
  assert.equal(await m.getAttribute('data-motion-state'),'playing');
  const box=await canvas.boundingBox();assert(box.width<=width+1&&box.height>0);
  assert(!(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth)));assert.deepEqual(errors,[]);
  const logs=await p.evaluate(()=>[localStorage.getItem('rehab.trainingLogs.v2'),localStorage.getItem('rehab.manualWorkouts.v1')]);assert(logs.every(x=>x===null||x==='[]'));
  rows.push({engine,width,locale,surface,case:'3 exact cycles',draws:frames.length,unique:new Set(frames.slice(0,40).map(f=>f[0])).size,head:head.size,shoe:shoe.size,view:[Math.round(box.width),Math.round(box.height)]});console.log(JSON.stringify(rows.at(-1)));
 }finally{await c.close()}
}
async function toggleMotion(p){
 const more=p.locator('button[data-motion-more-trigger]');
 if(await more.count()){
  const control=p.locator('#mobile-more-nav button[data-motion-page-control]');
  if(!(await control.isVisible()))await more.click();await control.click();if(await control.isVisible())await more.click();
 }else{const options=p.locator('details[data-motion-options]');await options.locator('summary').click();await options.locator('button[data-motion-page-control]').click();}
}
async function fallback(b,engine,origin,mode){
 const {p,c,errors}=await setup(b,origin,375,'zh-TW',mode);try{
  const {m,canvas,image}=await mount(p,origin,'detail');
  if(mode==='normal'){
   await p.waitForFunction(()=>window.__armFrames.length>=5);
   await toggleMotion(p);
   await p.waitForFunction(()=>document.querySelector('#overview [data-exercise-motion]')?.getAttribute('data-motion-state')==='paused');
   assert(!(await canvas.isVisible()));assert(await image.isVisible());const n=await p.evaluate(()=>window.__armFrames.length);await p.waitForTimeout(300);assert.equal(await p.evaluate(()=>window.__armFrames.length),n);
   await toggleMotion(p);
   await m.scrollIntoViewIfNeeded();await p.waitForFunction(n=>window.__armFrames.length>n,n);
  }else{
   await p.waitForFunction(mode=>{const w=document.querySelector('#overview [data-exercise-motion]');return mode==='reduced'?w?.getAttribute('data-motion-state')==='reduced':['failed','fallback'].includes(w?.getAttribute('data-motion-state'))},mode,{timeout:12000});
   assert(!(await canvas.isVisible()));assert(await image.isVisible());const expected=mode==='source404'?png:asset;await p.waitForFunction(expected=>{const i=document.querySelector('#overview [data-exercise-motion] picture img');return i?.complete&&i.naturalWidth>0&&i.currentSrc&&new URL(i.currentSrc).pathname===expected},expected,{timeout:12000});const actual=await image.evaluate(i=>new URL(i.currentSrc).pathname);assert.equal(actual,expected);assert.equal(await p.evaluate(()=>window.__armFrames.length),0);
  }
  assert.deepEqual(errors,[]);rows.push({engine,width:375,locale:'zh-TW',surface:'detail',case:mode});console.log(JSON.stringify(rows.at(-1)));
 }finally{await c.close()}
}
// Compare every real mounted phase with the exact isolated renderer in the
// same browser process. WebKit can round 1–2 antialias pixels by one channel;
// keep exact neutral and exact cycle repetition, permit only that measured
// one-level raster difference (not a geometry/texture mismatch).
async function mountedParity(b,engine,origin){
 const {p,c,errors}=await setup(b,origin,320,'zh-TW','normal');try{
  await c.addInitScript(()=>{window.__actualRaw=[];const reset=CanvasRenderingContext2D.prototype.resetTransform;CanvasRenderingContext2D.prototype.resetTransform=function(){const z=reset.call(this);if(this.canvas.width===394&&this.canvas.height===591&&this.canvas.closest('[data-exercise-motion]')&&window.__actualRaw.length<40)window.__actualRaw.push(this.getImageData(0,0,394,591).data.slice());return z}});
  await mount(p,origin,'catalog');await p.waitForFunction(()=>window.__actualRaw.length===40,{},{timeout:15000});
  const module=rendererChunk()?'/assets/'+rendererChunk():'/__qa-arm-renderer.js';
  const result=await p.evaluate(async({module,asset})=>{const {createStandingArmSwingRenderer}=await import(module);const img=new Image();img.src=asset;await img.decode();const c=document.createElement('canvas');c.width=394;c.height=591;const r=await createStandingArmSwingRenderer(c,img),g=c.getContext('2d'),out=[];for(let f=0;f<40;f++){r.draw(f);const a=g.getImageData(0,0,394,591).data,b=window.__actualRaw[f];let count=0,max=0;for(let i=0;i<a.length;i+=4){const delta=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]),Math.abs(a[i+3]-b[i+3]));if(delta){count++;max=Math.max(max,delta)}}out.push({frame:f,count,max})}return out},{module,asset});
  assert.equal(result[0].count,0,'actual first canvas must match exact neutral');
  assert(result.every(x=>x.count<=(engine==='webkit'?2:0)&&x.max<=(engine==='webkit'?1:0)),JSON.stringify(result));assert.deepEqual(errors,[]);
  rows.push({engine,case:'all40 mounted versus isolated renderer',result});console.log(engine,'full mounted pixel parity PASS');
 }finally{await c.close()}
}
// Render each exact frame separately, not just sampled playback fingerprints. A
// foreground island >5 pixels flags a detached hand/arm fragment for visual review.
async function geometry(b,engine,origin){
 const c=await b.newContext({viewport:{width:375,height:844},serviceWorkers:'block'});try{
  await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const p=await c.newPage();await p.goto(origin,{waitUntil:'domcontentloaded'});
  const module=rendererChunk()?'/assets/'+rendererChunk():'/__qa-arm-renderer.js';
  const frames=await p.evaluate(async({module,asset})=>{
   const {createStandingArmSwingRenderer}=await import(module);const img=new Image();img.src=asset;await img.decode();
   const canvas=document.createElement('canvas');canvas.width=394;canvas.height=591;
   // Independent original source reference for continuous fixed front edge.
   const originalCanvas=document.createElement('canvas');originalCanvas.width=592;originalCanvas.height=887;const originalCtx=originalCanvas.getContext('2d');originalCtx.drawImage(img,-1182,0);const source=originalCtx.getImageData(0,0,592,887).data;
   const putImageData=CanvasRenderingContext2D.prototype.putImageData;let frontContour=null,rearMask=null;
   CanvasRenderingContext2D.prototype.putImageData=function(data,x,y,...rest){
    if(x===185&&y===316&&data.width===91&&data.height===158){let skin=0,outline=0,foreign=0;const d=data.data;for(let i=0;i<d.length;i+=4){if(!d[i+3])continue;if(d[i]>120&&d[i]-d[i+1]>15&&d[i+1]-d[i+2]>9)skin++;else if(Math.max(d[i],d[i+1],d[i+2])<117)outline++;else foreign++;}rearMask={skin,outline,foreign};}
    if(x===0&&y===0&&data.width===592&&data.height===887){
     const d=data.data;let rows=0,mismatch=0,sourceSleeve=0,stationarySleeve=0,sourceFolds=0,retainedFolds=0;
     for(let y=40;y<=835;y++){let expected=-1,actual=-1;for(let x=445;x>=232;x--){const i=(y*592+x)*4;if(expected<0&&Math.max(source[i],source[i+1],source[i+2])<175)expected=x;if(actual<0&&d[i+3])actual=x;if(expected>=0&&actual>=0)break}if(expected<0)continue;rows++;if(expected!==actual){mismatch++;continue}for(let x=expected-3;x<=expected;x++){const i=(y*592+x)*4;if(d[i+3]!==255||d[i]!==source[i]||d[i+1]!==source[i+1]||d[i+2]!==source[i+2])mismatch++;}}
     for(let y=207;y<=275;y++)for(let x=265;x<=315;x++){const i=(y*592+x)*4;if(Math.max(source[i],source[i+1],source[i+2])<100)sourceSleeve++;if(d[i+3]&&Math.max(d[i],d[i+1],d[i+2])<100)stationarySleeve++;}
     for(let y=322;y<=397;y++)for(let x=330;x<=365;x++){const i=(y*592+x)*4;if(Math.max(source[i],source[i+1],source[i+2])<100){sourceFolds++;if(d[i+3]&&Math.max(d[i],d[i+1],d[i+2])<100)retainedFolds++;}}
     frontContour={rows,mismatch,sourceSleeve,stationarySleeve,sourceFolds,retainedFolds};
    }return putImageData.call(this,data,x,y,...rest);
   };
   let r;try{r=await createStandingArmSwingRenderer(canvas,img)}finally{CanvasRenderingContext2D.prototype.putImageData=putImageData}
   const g=canvas.getContext('2d',{willReadFrequently:true}),w=394,h=235,out=[];
   // Compare the final composited rear-swing outline to the original scaled
   // source (where the moving arms are behind, not in front). Baseline #543
   // differed >2px on 144/475 visible rows, up to 12px in each browser.
   const reference=document.createElement('canvas');reference.width=394;reference.height=591;const rg=reference.getContext('2d');rg.fillStyle='#fcf4ec';rg.fillRect(0,0,394,591);rg.drawImage(img,1182,0,592,887,0,0,394,591);const ref=rg.getImageData(0,0,394,591).data;let compositeFront=null;
   const rightEdge=(d,y)=>{for(let x=305;x>=145;x--){const i=(y*394+x)*4;if(Math.max(d[i],d[i+1],d[i+2])<180)return x}return -1};
   for(let frame=0;frame<40;frame++){
    // At draw #3 the fixed-body layer is composited over the rear arm. The
    // trousers may occlude skin, but opaque source background must never do so.
    let draws=0,backgroundOcclusion=0;const originalDraw=g.drawImage;
    g.drawImage=function(...args){
     draws++;const watch=frame>20&&draws===3,before=watch?g.getImageData(150,265,45,70).data:null;
     const result=originalDraw.apply(g,args);
     if(before){const after=g.getImageData(150,265,45,70).data;for(let i=0;i<before.length;i+=4)if(before[i]>120&&before[i]-before[i+1]>15&&before[i+1]-before[i+2]>9&&after[i]>220&&after[i+1]>210&&after[i+2]>200&&(after[i]!==before[i]||after[i+1]!==before[i+1]||after[i+2]!==before[i+2]))backgroundOcclusion++;}return result;
    };
    try{r.draw(frame)}finally{g.drawImage=originalDraw}
    if(frame===30){const actual=g.getImageData(0,0,394,591).data;let rows=0,max=0,over1=0;for(let y=26;y<=500;y++){const x=rightEdge(ref,y),z=rightEdge(actual,y);if(x<0||z<0)continue;rows++;const diff=Math.abs(x-z);max=Math.max(max,diff);if(diff>1)over1++;}compositeFront={rows,max,over1};}
    const fingerprint=(x,y,w,h)=>{const d=g.getImageData(x,y,w,h).data;let v=2166136261;for(let i=0;i<d.length;i++)v=Math.imul(v^d[i],16777619);return v>>>0};
    const hashes=[fingerprint(0,120,394,235),fingerprint(140,24,100,90),fingerprint(120,500,190,65)];
    const d=g.getImageData(0,120,w,h).data,mask=new Uint8Array(w*h),sizes=[];
    for(let i=0;i<mask.length;i++)mask[i]=Number(Math.min(d[i*4],d[i*4+1],d[i*4+2])<190);
    for(let i=0;i<mask.length;i++){if(!mask[i])continue;const q=[i];mask[i]=0;for(let t=0;t<q.length;t++){const a=q[t],x=a%w,y=Math.floor(a/w);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const u=x+dx,v=y+dy,j=u+v*w;if(u>=0&&u<w&&v>=0&&v<h&&mask[j]){mask[j]=0;q.push(j)}}}sizes.push(q.length)}
    sizes.sort((a,b)=>b-a);out.push({frame,body:sizes[0],largestSeparate:sizes[1]||0,backgroundOcclusion,hashes});
   }return {frames:out,frontContour,compositeFront,rearMask};
  },{module,asset});
  assert(frames.compositeFront&&frames.compositeFront.rows===475&&frames.compositeFront.max<=1&&frames.compositeFront.over1===0,JSON.stringify(frames.compositeFront));assert(frames.frontContour&&frames.frontContour.rows>750&&frames.frontContour.mismatch===0&&frames.frontContour.sourceSleeve>50&&frames.frontContour.stationarySleeve===0&&frames.frontContour.retainedFolds>0,JSON.stringify(frames.frontContour));assert(frames.rearMask.skin>100&&frames.rearMask.outline>100&&frames.rearMask.foreign===0,JSON.stringify(frames.rearMask));
  assert.equal(frames.frames.length,40);assert(frames.frames.every(f=>f.body>10000&&f.largestSeparate<=5&&f.backgroundOcclusion===0),JSON.stringify(frames));
  rows.push({engine,case:'40-frame connected foreground',frames});console.log(engine,'40-frame connected foreground PASS');return frames.frames.map(f=>f.hashes);
 }finally{await c.close()}
}
(async()=>{if(!rendererChunk()){
  // Bundled arm renderer deliberately has no independent network chunk. Create
  // an isolated test-only ESM from the exact source, never a runtime test hook.
  const {build}=await import('vite');const result=await build({configFile:false,logLevel:'silent',build:{lib:{entry:path.join(__dirname,'../src/utils/standingArmSwingRenderer.ts'),formats:['es'],fileName:'qa-arm'},write:false,minify:true}});const chunks=(Array.isArray(result)?result[0]:result).output.filter(x=>x.type==='chunk');assert.equal(chunks.length,1);qaRendererModule=chunks[0].code;
 }await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{await Promise.all([['chromium',chromium],['webkit',webkit]].map(async([name,engine])=>{const b=await engine.launch();try{const expected=await geometry(b,name,origin);await mountedParity(b,name,origin);for(const w of [320,375,390])for(const locale of ['zh-TW','en'])for(const surface of ['catalog','detail'])await live(b,name,origin,w,locale,surface,expected);for(const mode of ['normal','reduced','source404','renderer404'])await fallback(b,name,origin,mode)}finally{await b.close()}}));assert.equal(rows.length,36);if(process.env.QA_RESULT)fs.writeFileSync(process.env.QA_RESULT,JSON.stringify(rows,null,2));console.log('PASS',rows.length)}finally{server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
