// Actual built browser regression: npm run build; node scripts/machine-leg-extension-motion-browser-qa.cjs.
// Optional PW_PACKAGE, QA_DIST, QA_RESULT. Test-only isolated synthetic storage.
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.QA_DIST||path.join(__dirname,'../dist');
const id='catalog-leg-extension',asset='/exercise-visuals/detail/'+id+'/breathing-style-v2.webp',png='/exercise-visuals/movements/legExtension.png';
const mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname;try{res.setHeader('Content-Type',mime[path.extname(p)]||'text/html');res.setHeader('Cache-Control','no-store');res.end(fs.readFileSync(path.join(root,path.extname(p)?p:'index.html')))}catch{res.writeHead(404);res.end()}});
const rows=[];
function fixture({origin,locale}){
 if(location.origin!==origin)return;
 localStorage.setItem('rehab.language.v1',locale);localStorage.setItem('rehab.onboardingSeen.v1','true');
 window.__machineFrames=[];
 const reset=CanvasRenderingContext2D.prototype.resetTransform;
 const fingerprint=(g,x,y,w,h)=>{const d=g.getImageData(x,y,w,h).data;let v=2166136261;for(let i=0;i<d.length;i++)v=Math.imul(v^d[i],16777619);return v>>>0};
 CanvasRenderingContext2D.prototype.resetTransform=function(){const r=reset.call(this);if(this.canvas.width===444&&this.canvas.height===444&&this.canvas.closest('[data-exercise-motion]')){
  const a=window.__machineFrames;if(a.length<160)a.push([fingerprint(this,234,228,195,185),fingerprint(this,78,20,135,190),fingerprint(this,80,298,130,117),fingerprint(this,237,50,105,170)]);
 }return r;};
}
async function setup(b,origin,width,locale,mode){
 const c=await b.newContext({viewport:{width,height:844},locale,reducedMotion:mode==='reduced'?'reduce':'no-preference',serviceWorkers:'block'});
 const errors=[];await c.addInitScript(fixture,{origin,locale});
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();if(mode==='source404'&&u.pathname===asset)return r.fulfill({status:404,body:'missing'});if(mode==='renderer404'&&u.pathname.includes('machineLegExtensionRenderer')&&u.pathname.endsWith('.js'))return r.fulfill({status:404,body:'missing'});return r.continue()});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));return {p,c,errors};
}
async function mount(p,origin,surface){
 await p.goto(origin+(surface==='catalog'?'/exercises?mode=all&bodyArea=all':'/exercise/'+id),{waitUntil:'domcontentloaded'});
 const target=surface==='catalog'?p.locator('article').filter({has:p.locator('a[href^="/exercise/'+id+'"]')}).first():p.locator('#overview');
 const m=target.locator('[data-exercise-motion]');await m.scrollIntoViewIfNeeded();return {m,canvas:m.locator('canvas'),image:m.locator('picture img').first()};
}
async function live(b,engine,origin,width,locale,surface){
 const {p,c,errors}=await setup(b,origin,width,locale,'normal');try{
  const {m,canvas}=await mount(p,origin,surface);
  await p.waitForFunction(()=>window.__machineFrames.length>=121,{},{timeout:25000});
  const frames=await p.evaluate(()=>window.__machineFrames);assert(frames.length>=121);
  const head=new Set(frames.map(f=>f[1])),seat=new Set(frames.map(f=>f[2])),rail=new Set(frames.map(f=>f[3]));assert.equal(head.size,1);assert.equal(seat.size,1);assert.equal(rail.size,1);
  assert(new Set(frames.slice(0,40).map(f=>f[0])).size>=20);
  for(let i=0;i<121;i++)assert.deepEqual(frames[i],frames[i%40],'exact deterministic 3-cycle pixel sequence');
  assert.equal(await m.getAttribute('data-motion-state'),'playing');
  const box=await canvas.boundingBox();assert(box.width<=width+1&&box.height>0);
  assert(!(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth)));assert.deepEqual(errors,[]);
  const logs=await p.evaluate(()=>[localStorage.getItem('rehab.trainingLogs.v2'),localStorage.getItem('rehab.manualWorkouts.v1')]);assert(logs.every(x=>x===null||x==='[]'));
  rows.push({engine,width,locale,surface,case:'3 exact cycles',draws:frames.length,unique:new Set(frames.slice(0,40).map(f=>f[0])).size,head:head.size,seat:seat.size,rail:rail.size,view:[Math.round(box.width),Math.round(box.height)]});console.log(JSON.stringify(rows.at(-1)));
 }finally{await c.close()}
}
async function toggleMotion(p){
 const more=p.locator('button[data-motion-more-trigger]');
 if(await more.count()){
  const control=p.locator('#mobile-more-nav button[data-motion-page-control]');
  if(!(await control.isVisible()))await more.click();
  await control.click();
  if(await control.isVisible())await more.click();
 }else{
  const options=p.locator('details[data-motion-options]');
  await options.locator('summary').click();await options.locator('button[data-motion-page-control]').click();
 }
}
async function fallback(b,engine,origin,mode){
 const {p,c,errors}=await setup(b,origin,375,'zh-TW',mode);try{
  const {m,canvas,image}=await mount(p,origin,'detail');
  if(mode==='normal'){
   await p.waitForFunction(()=>window.__machineFrames.length>=5);
   await toggleMotion(p);
   await p.waitForFunction(()=>document.querySelector('#overview [data-exercise-motion]')?.getAttribute('data-motion-state')==='paused');
   assert(!(await canvas.isVisible()));assert(await image.isVisible());const n=await p.evaluate(()=>window.__machineFrames.length);await p.waitForTimeout(300);assert.equal(await p.evaluate(()=>window.__machineFrames.length),n);
   await toggleMotion(p);
   await m.scrollIntoViewIfNeeded();await p.waitForFunction(n=>window.__machineFrames.length>n,n);
  }else{
   await p.waitForFunction(mode=>{const w=document.querySelector('#overview [data-exercise-motion]');return mode==='reduced'?w?.getAttribute('data-motion-state')==='reduced':['failed','fallback'].includes(w?.getAttribute('data-motion-state'))},mode,{timeout:12000});
   assert(!(await canvas.isVisible()));assert(await image.isVisible());const expected=mode==='source404'?png:asset;await p.waitForFunction(expected=>{const i=document.querySelector('#overview [data-exercise-motion] picture img');return i?.complete&&i.naturalWidth>0&&i.currentSrc&&new URL(i.currentSrc).pathname===expected},expected,{timeout:12000});const actual=await image.evaluate(i=>new URL(i.currentSrc).pathname);assert.equal(actual,expected);assert.equal(await p.evaluate(()=>window.__machineFrames.length),0);
  }
  assert.deepEqual(errors,[]);rows.push({engine,width:375,locale:'zh-TW',surface:'detail',case:mode});console.log(JSON.stringify(rows.at(-1)));
 }finally{await c.close()}
}
// Actual all-frame render; inspect pixel-stable supports and grounded-start /
// raised-end movement, not merely a pose function. No medical range claim.
async function geometry(b,engine,origin){
 const c=await b.newContext({viewport:{width:375,height:844},serviceWorkers:'block'});try{
  await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const p=await c.newPage();await p.goto(origin,{waitUntil:'domcontentloaded'});
  const module='/assets/'+fs.readdirSync(path.join(root,'assets')).find(n=>n.startsWith('machineLegExtensionRenderer-')&&n.endsWith('.js'));
  const frames=await p.evaluate(async({module,asset})=>{
   const {createMachineLegExtensionRenderer,machineLegExtensionPose}=await import(module);const img=new Image();img.src=asset;await img.decode();
   const canvas=document.createElement('canvas');canvas.width=canvas.height=444;const r=await createMachineLegExtensionRenderer(canvas,img);const g=canvas.getContext('2d',{willReadFrequently:true});
   // At the raised endpoint the original extended panel exposes the entire
   // lower machine/footprint. Compare the same native two-stage resample.
   const normalized=document.createElement('canvas');normalized.width=normalized.height=600;
   normalized.getContext('2d').drawImage(img,887,0,887,887,0,0,600,600);
   const lowerRef=document.createElement('canvas');lowerRef.width=lowerRef.height=444;
   const rg=lowerRef.getContext('2d');rg.drawImage(normalized,0,0,444,444);
   const lowerSource=rg.getImageData(226,320,112,93).data;
   const hash=(x,y,w,h)=>{let v=2166136261;for(const byte of g.getImageData(x,y,w,h).data)v=Math.imul(v^byte,16777619);return v>>>0};
   const out=[];for(let k=0;k<40;k++){
    await r.prepare(k);r.draw(k);const pixels=g.getImageData(0,0,444,444).data;let opaque=true;for(let i=3;i<pixels.length;i+=4)if(pixels[i]!==255)opaque=false;
    const area=(x,y,w,h)=>{const d=g.getImageData(x,y,w,h).data;let n=0;for(let i=0;i<d.length;i+=4)if(Math.max(d[i],d[i+1],d[i+2])<135)n++;return n};
    const pose=machineLegExtensionPose(k),radius=Math.hypot(pose.rollerX-321,pose.rollerY-357),rollerOutline=area(Math.round(pose.rollerX*.74)-6,Math.round(pose.rollerY*.74)-6,13,13);
    let lowerRailMismatch=null;if(k===20){const actual=g.getImageData(226,320,112,93).data;lowerRailMismatch=0;for(let i=0;i<actual.length;i+=4)if(actual[i]!==lowerSource[i]||actual[i+1]!==lowerSource[i+1]||actual[i+2]!==lowerSource[i+2]||actual[i+3]!==lowerSource[i+3])lowerRailMismatch++;}
    // Mid-tower band was not covered by earlier fixed-region masks. Compare
    // only the wholly exposed corridor during near-peak frames; intentional
    // moving-leg occlusion in other phases must not count as rail drift.
    const regionMismatch=(x,y,w,h,tol)=>{const a=rg.getImageData(x,y,w,h).data,b=g.getImageData(x,y,w,h).data;let n=0;for(let i=0;i<a.length;i+=4)if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]),Math.abs(a[i+3]-b[i+3]))>tol)n++;return n};
    const middleGuideMismatch=regionMismatch(294,291,11,22,0),seatEdgeOver8=regionMismatch(230,282,17,26,8);
    out.push({frame:k,lowerRailMismatch,middleGuideMismatch,seatEdgeOver8,head:hash(78,20,135,190),seat:hash(80,298,130,117),rail:hash(237,50,105,170),moving:hash(234,228,195,185),rollerOutline,shoeFloor:area(232,386,100,25),shoeRaised:area(348,235,80,80),radius,opaque,pose});
   }return out;
  },{module,asset});
  assert.equal(frames[20].lowerRailMismatch,0,'raised endpoint original lower machine rail and floor exact');
  for(const f of frames.slice(18,23))assert.equal(f.middleGuideMismatch,0,'exposed mid-tower guide source exact '+f.frame);
  for(const f of frames.slice(15,26))assert(f.seatEdgeOver8<=5,'seat underside source continuity '+f.frame);
  assert.equal(frames.length,40);for(const key of ['head','seat','rail'])assert.equal(new Set(frames.map(x=>x[key])).size,1,key+' fixed region drift');
  assert(new Set(frames.map(x=>x.moving)).size>=20);assert(frames.every(x=>x.opaque&&Math.abs(x.radius-109)<1e-8&&x.rollerOutline>8));
  assert(frames[0].shoeFloor>frames[20].shoeFloor+50,JSON.stringify([frames[0],frames[20]]));
  assert(frames[20].shoeRaised>frames[0].shoeRaised+50,JSON.stringify([frames[0],frames[20]]));
  assert(Math.abs(frames[0].pose.rollerY-466)<.1&&Math.abs(frames[20].pose.rollerX-428)<1.0&&Math.abs(frames[20].pose.rollerY-380)<1.0);
  rows.push({engine,case:'40-frame actual source/contacts',frames});console.log(engine,'40-frame fixed machine/actual moving region PASS');
 }finally{await c.close()}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{await Promise.all([['chromium',chromium],['webkit',webkit]].map(async([name,engine])=>{const b=await engine.launch();try{await geometry(b,name,origin);for(const w of [320,375,390])for(const locale of ['zh-TW','en'])for(const surface of ['catalog','detail'])await live(b,name,origin,w,locale,surface);for(const mode of ['normal','reduced','source404','renderer404'])await fallback(b,name,origin,mode)}finally{await b.close()}}));assert.equal(rows.length,34);if(process.env.QA_RESULT)fs.writeFileSync(process.env.QA_RESULT,JSON.stringify(rows,null,2));console.log('PASS',rows.length)}finally{server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
