// Actual built browser regression: npm run build; node scripts/standing-hamstring-curl-motion-browser-qa.cjs.
// Optional PW_PACKAGE, QA_DIST, QA_RESULT. Test-only isolated synthetic storage.
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.QA_DIST||path.join(__dirname,'../dist');
const id='knee-hamstring-curl',asset='/exercise-visuals/detail/'+id+'/breathing-style-v2.webp',png='/exercise-visuals/movements/'+id+'.png';
const mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname;try{res.setHeader('Content-Type',mime[path.extname(p)]||'text/html');res.setHeader('Cache-Control','no-store');res.end(fs.readFileSync(path.join(root,path.extname(p)?p:'index.html')))}catch{res.writeHead(404);res.end()}});
const rows=[];
function fixture({origin,locale}){
 if(location.origin!==origin)return;
 localStorage.setItem('rehab.language.v1',locale);localStorage.setItem('rehab.onboardingSeen.v1','true');
 window.__hamstringFrames=[];
 const reset=CanvasRenderingContext2D.prototype.resetTransform;
 const fingerprint=(g,x,y,w,h)=>{const d=g.getImageData(x,y,w,h).data;let v=2166136261;for(let i=0;i<d.length;i++)v=Math.imul(v^d[i],16777619);return v>>>0};
 CanvasRenderingContext2D.prototype.resetTransform=function(){const r=reset.call(this);if(this.canvas.width===414&&this.canvas.height===475&&this.canvas.closest('[data-exercise-motion]')){
  const a=window.__hamstringFrames;if(a.length<160)a.push([fingerprint(this,35,255,138,185),fingerprint(this,100,15,95,190),fingerprint(this,172,409,15,25),fingerprint(this,200,160,203,290)]);
 }return r;};
}
async function setup(b,origin,width,locale,mode){
 const c=await b.newContext({viewport:{width,height:844},locale,reducedMotion:mode==='reduced'?'reduce':'no-preference',serviceWorkers:'block'});
 const errors=[];await c.addInitScript(fixture,{origin,locale});
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();if(mode==='source404'&&u.pathname===asset)return r.fulfill({status:404,body:'missing'});if(mode==='renderer404'&&u.pathname.includes('standingHamstringCurlRenderer')&&u.pathname.endsWith('.js'))return r.fulfill({status:404,body:'missing'});return r.continue()});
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
  await p.waitForFunction(()=>window.__hamstringFrames.length>=121,{},{timeout:25000});
  const frames=await p.evaluate(()=>window.__hamstringFrames);assert(frames.length>=121);
  const head=new Set(frames.map(f=>f[1])),shoe=new Set(frames.map(f=>f[2])),chair=new Set(frames.map(f=>f[3]));assert.equal(head.size,1);assert.equal(shoe.size,1);assert.equal(chair.size,1);
  assert(new Set(frames.slice(0,40).map(f=>f[0])).size>=20);
  for(let i=0;i<121;i++)assert.deepEqual(frames[i],frames[i%40],'exact deterministic 3-cycle pixel sequence');
  assert.equal(await m.getAttribute('data-motion-state'),'playing');
  const box=await canvas.boundingBox();assert(box.width<=width+1&&box.height>0);
  assert(!(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth)));assert.deepEqual(errors,[]);
  const logs=await p.evaluate(()=>[localStorage.getItem('rehab.trainingLogs.v2'),localStorage.getItem('rehab.manualWorkouts.v1')]);assert(logs.every(x=>x===null||x==='[]'));
  rows.push({engine,width,locale,surface,case:'3 exact cycles',draws:frames.length,unique:new Set(frames.slice(0,40).map(f=>f[0])).size,head:head.size,shoe:shoe.size,chair:chair.size,view:[Math.round(box.width),Math.round(box.height)]});console.log(JSON.stringify(rows.at(-1)));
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
   await p.waitForFunction(()=>window.__hamstringFrames.length>=5);
   await toggleMotion(p);
   await p.waitForFunction(()=>document.querySelector('#overview [data-exercise-motion]')?.getAttribute('data-motion-state')==='paused');
   assert(!(await canvas.isVisible()));assert(await image.isVisible());const n=await p.evaluate(()=>window.__hamstringFrames.length);await p.waitForTimeout(300);assert.equal(await p.evaluate(()=>window.__hamstringFrames.length),n);
   await toggleMotion(p);
   await m.scrollIntoViewIfNeeded();await p.waitForFunction(n=>window.__hamstringFrames.length>n,n);
  }else{
   await p.waitForFunction(mode=>{const w=document.querySelector('#overview [data-exercise-motion]');return mode==='reduced'?w?.getAttribute('data-motion-state')==='reduced':['failed','fallback'].includes(w?.getAttribute('data-motion-state'))},mode,{timeout:12000});
   assert(!(await canvas.isVisible()));assert(await image.isVisible());const expected=mode==='source404'?png:asset;await p.waitForFunction(expected=>{const i=document.querySelector('#overview [data-exercise-motion] picture img');return i?.complete&&i.naturalWidth>0&&i.currentSrc&&new URL(i.currentSrc).pathname===expected},expected,{timeout:12000});const actual=await image.evaluate(i=>new URL(i.currentSrc).pathname);assert.equal(actual,expected);assert.equal(await p.evaluate(()=>window.__hamstringFrames.length),0);
  }
  assert.deepEqual(errors,[]);rows.push({engine,width:375,locale:'zh-TW',surface:'detail',case:mode});console.log(JSON.stringify(rows.at(-1)));
 }finally{await c.close()}
}
// Inspect every actual composite frame for connected body, fixed supporting
// shoe/chair, full knee movement, and source-calibrated endpoint geometry.
async function geometry(b,engine,origin){
 const c=await b.newContext({viewport:{width:375,height:844},serviceWorkers:'block'});try{
  await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const p=await c.newPage();await p.goto(origin,{waitUntil:'domcontentloaded'});
  const module='/assets/'+fs.readdirSync(path.join(root,'assets')).find(n=>n.startsWith('standingHamstringCurlRenderer-')&&n.endsWith('.js'));
  const frames=await p.evaluate(async({module,asset})=>{
   const {createStandingHamstringCurlRenderer,hamstringCurlPose}=await import(module);const img=new Image();img.src=asset;await img.decode();
   const canvas=document.createElement('canvas');canvas.width=414;canvas.height=475;const r=await createStandingHamstringCurlRenderer(canvas,img);const g=canvas.getContext('2d',{willReadFrequently:true});
   const hash=(x,y,w,h)=>{let v=2166136261;for(const byte of g.getImageData(x,y,w,h).data)v=Math.imul(v^byte,16777619);return v>>>0};
   const out=[];for(let k=0;k<40;k++){
    await r.prepare(k);r.draw(k);const w=414,h=430,d=g.getImageData(0,0,w,h).data,mask=new Uint8Array(w*h),parts=[];
    for(let i=0;i<mask.length;i++)mask[i]=Number(Math.min(d[i*4],d[i*4+1],d[i*4+2])<170);
    // Dark interior details (e.g. the original shoelace) can legitimately
    // be separate at this threshold. Only count contours bordering background
    // reachable from the canvas edge; do not relax exterior fragment limits.
    const outside=new Uint8Array(w*h),edge=[];
    for(let i=0;i<w*h;i++){if((i<w||i>=w*(h-1)||i%w===0||i%w===w-1)&&!mask[i]){outside[i]=1;edge.push(i)}}
    for(let z=0;z<edge.length;z++){const a=edge[z],x=a%w,y=Math.floor(a/w);for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const u=x+dx,v=y+dy,j=u+v*w;if(u>=0&&u<w&&v>=0&&v<h&&!mask[j]&&!outside[j]){outside[j]=1;edge.push(j)}}}
    for(let i=0;i<mask.length;i++){if(!mask[i])continue;const q=[i];mask[i]=0;for(let t=0;t<q.length;t++){const a=q[t],x=a%w,y=Math.floor(a/w);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const u=x+dx,v=y+dy,j=u+v*w;if(u>=0&&u<w&&v>=0&&v<h&&mask[j]){mask[j]=0;q.push(j)}}}if(q.some(a=>{const x=a%w,y=Math.floor(a/w);return [[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>x+dx>=0&&x+dx<w&&y+dy>=0&&y+dy<h&&outside[a+dx+dy*w])}))parts.push(q.length)}
    parts.sort((a,b)=>b-a);let nearGround=0;const ground=g.getImageData(95,429,32,8).data;for(let i=0;i<ground.length;i+=4)if(Math.max(ground[i],ground[i+1],ground[i+2])<120)nearGround++;
    // Sample the interior corridor of the articulated knee itself, rather
    // than only detached components. A copied outline or exposed background
    // crossing the bend is a visible seam even when the exterior is connected.
    const pose=hamstringCurlPose(k),a=pose.angle,bend=Math.sin(a),dx=-Math.sin(a),dy=Math.cos(a),lc=42-23*bend,rc=44;
    const q=(x,y)=>[267+(x-238)*Math.cos(a)-(y-615)*pose.shinScale*Math.sin(a),604+(x-238)*Math.sin(a)+(y-615)*pose.shinScale*Math.cos(a)];
    const L=q(190.5,694),R=q(251.5,694);
    const cubic=(p0,p1,p2,p3,t)=>p0.map((v,i)=>(1-t)**3*v+3*(1-t)**2*t*p1[i]+3*(1-t)*t*t*p2[i]+t**3*p3[i]);
    const interior=new Set();for(let t=.10;t<=.94;t+=.02){
      const l=cubic([225.5,533],[225+6*bend,555-9*bend],[L[0]-dx*lc,L[1]-dy*lc],L,t);
      const r=cubic([305.5,533],[303+2*bend,582+8*bend],[R[0]-dx*rc,R[1]-dy*rc],R,t);
      for(let u=.30;u<=.70;u+=.05){const x=Math.round((l[0]+(r[0]-l[0])*u)/2),y=Math.round((l[1]+(r[1]-l[1])*u)/2);interior.add(x+y*w)}
    }
    let kneeSeams=0;for(const i of interior){const [r,g,b]=d.slice(i*4,i*4+3);if((r<75&&g<90&&b<90)||(r>185&&g>175&&b>165))kneeSeams++}
    out.push({frame:k,kneeSeams,kneeSamples:interior.size,head:hash(100,15,95,190),chair:hash(200,160,203,290),plantedToe:hash(172,409,15,25),moving:hash(35,255,138,185),largest:parts[0],detached:parts.slice(1,6),nearGround,pose:hamstringCurlPose(k)});
   }return out;
  },{module,asset});
  assert.equal(frames.length,40);for(const key of ['head','chair','plantedToe'])assert.equal(new Set(frames.map(x=>x[key])).size,1,key+' fixed region drift');
  assert(new Set(frames.map(x=>x.moving)).size>=20);assert(frames[0].nearGround>10&&frames[20].nearGround===0,JSON.stringify([frames[0],frames[20]]));
  assert(Math.abs(frames[0].pose.ankleY-792)<.1&&Math.abs(frames[20].pose.ankleX-148.56)<.1&&Math.abs(frames[20].pose.ankleY-578)<.1);
  assert(frames.every(f=>f.largest>10000&&(f.detached[0]||0)<=5),JSON.stringify(frames.map(f=>({frame:f.frame,largest:f.largest,detached:f.detached}))));
  assert(frames.every(f=>f.kneeSamples>100&&f.kneeSeams===0),JSON.stringify(frames.map(f=>[f.frame,f.kneeSeams,f.kneeSamples])));
  rows.push({engine,case:'40-frame actual source/contacts',frames});console.log(engine,'40-frame connected foreground PASS');
 }finally{await c.close()}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{await Promise.all([['chromium',chromium],['webkit',webkit]].map(async([name,engine])=>{const b=await engine.launch();try{await geometry(b,name,origin);for(const w of [320,375,390])for(const locale of ['zh-TW','en'])for(const surface of ['catalog','detail'])await live(b,name,origin,w,locale,surface);for(const mode of ['normal','reduced','source404','renderer404'])await fallback(b,name,origin,mode)}finally{await b.close()}}));assert.equal(rows.length,34);if(process.env.QA_RESULT)fs.writeFileSync(process.env.QA_RESULT,JSON.stringify(rows,null,2));console.log('PASS',rows.length)}finally{server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
