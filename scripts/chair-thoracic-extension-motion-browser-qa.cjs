// Exact native Chromium/WebKit source-art animation, catalogue/detail and lifecycle QA.
// npm run build; node scripts/chair-thoracic-extension-motion-browser-qa.cjs
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.QA_DIST||path.join(__dirname,'../dist'),dir=process.env.QA_ARTIFACT_DIR;
const id='shoulder-neck-thoracic-extension-chair',asset='/exercise-visuals/detail/'+id+'/breathing-style-v2.webp',png='/exercise-visuals/movements/'+id+'.png';
const mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname;try{res.setHeader('Content-Type',mime[path.extname(p)]||'text/html');res.setHeader('Cache-Control','no-store');res.end(fs.readFileSync(path.join(root,path.extname(p)?p:'index.html')))}catch{res.writeHead(404);res.end()}});
const rows=[];
async function geometry(b,engine,origin){
 const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});try{
  await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const p=await c.newPage();await p.goto(origin,{waitUntil:'domcontentloaded'});
  const module='/assets/'+fs.readdirSync(path.join(root,'assets')).find(n=>n.startsWith('chairThoracicExtensionRenderer-')&&n.endsWith('.js'));
  const result=await p.evaluate(async({module,asset})=>{
   const {createChairThoracicExtensionRenderer}=await import(module),img=new Image();img.src=asset;await img.decode();
   const make=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a;};
   const canvas=make(414,475),g=canvas.getContext('2d',{willReadFrequently:true});
   const source=make(827,951),sg=source.getContext('2d',{willReadFrequently:true});sg.drawImage(img,827,0,827,951,0,0,827,951);sg.drawImage(source,8,0,8,951,0,0,8,951);
   // Match the renderer's readback + opaque raster compositing and final
   // setTransform resampling; WebKit uses a different direct resize path.
   const sourceBase=make(827,951),sb=sourceBase.getContext('2d',{willReadFrequently:true});sb.putImageData(sg.getImageData(0,0,827,951),0,0);
   const sourceComposite=make(827,951),sc=sourceComposite.getContext('2d',{willReadFrequently:true});sc.drawImage(sourceBase,0,0);
   const right=make(414,475),rg=right.getContext('2d',{willReadFrequently:true});rg.setTransform(414/827,0,0,475/951,0,0);rg.drawImage(sourceComposite,0,0);rg.resetTransform();
   const W=414,H=475,ref=rg.getImageData(0,0,W,H).data;
   const started=performance.now(),r=await createChairThoracicExtensionRenderer(canvas,img),created=performance.now()-started;
   const hash=(d,x,y,w,h)=>{let n=2166136261;for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)for(let k=0;k<4;k++)n=Math.imul(n^d[(yy*W+xx)*4+k],16777619);return n>>>0;};
   const bbox=(d,x0,y0,x1,y1)=>{let minX=x1,minY=y1,maxX=-1,maxY=-1;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const k=(y*W+x)*4;if(Math.min(d[k],d[k+1],d[k+2])<185){minX=Math.min(x,minX);minY=Math.min(y,minY);maxX=Math.max(x,maxX);maxY=Math.max(y,maxY);}}return [minX,minY,maxX,maxY];};
   function components(d){
    const bits=new Uint8Array(W*H),outside=new Uint8Array(W*H),queue=[];for(let i=0;i<bits.length;i++)bits[i]=Number(Math.min(d[i*4],d[i*4+1],d[i*4+2])<187);
    const neighbor=(i,dx,dy)=>{const x=i%W+dx,y=Math.floor(i/W)+dy;return x>=0&&x<W&&y>=0&&y<H?y*W+x:-1;};
    for(let i=0;i<bits.length;i++)if((i<W||i>=(H-1)*W||i%W===0||i%W===W-1)&&!bits[i]){outside[i]=1;queue.push(i);}
    for(let i=0;i<queue.length;i++)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const j=neighbor(queue[i],dx,dy);if(j>=0&&!bits[j]&&!outside[j]){outside[j]=1;queue.push(j);}}
    const parts=[];for(let i=0;i<bits.length;i++)if(bits[i]){const q=[i];bits[i]=0;let exterior=false;for(let k=0;k<q.length;k++)for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const j=neighbor(q[k],dx,dy);if(j<0)continue;if(Math.abs(dx)+Math.abs(dy)===1&&outside[j])exterior=true;if(bits[j]){bits[j]=0;q.push(j);}}if(exterior)parts.push(q.length);}return parts.sort((a,b)=>b-a).slice(0,8);
   }
   const chairIndices=[];for(let y=188;y<259;y++)for(let x=76;x<124;x++){const i=(y*W+x)*4;if(ref[i+2]>=ref[i+1]&&ref[i+1]>ref[i]+5&&ref[i]>135&&ref[i+2]>180)chairIndices.push(i);}
   const sheet=make(W*3,H*2),sh=sheet.getContext('2d'),edges=make(8*112,5*184),eg=edges.getContext('2d'),frames=[];let first,outlineIndices=[];
   for(let frame=0;frame<40;frame++){
    await r.prepare(frame);const t=performance.now();r.draw(frame);const draw=performance.now()-t;
    const d=g.getImageData(0,0,W,H).data;if(!first)first=d.slice();
    let lowerDiff=0,chairDiff=0,chairSourceDiff=0;for(let i=262*W*4;i<d.length;i++)if(d[i]!==ref[i])lowerDiff++;
    for(const i of chairIndices)for(let k=0;k<4;k++){if(d[i+k]!==first[i+k])chairDiff++;if(d[i+k]!==ref[i+k])chairSourceDiff++;}
    // The chair-only outline must remain a narrow continuous stroke. The
    // upright source leaves a visible gap to the body in this band; include
    // the neighboring paper so a dark wedge or detached shirt tick fails.
    let maxExposedDark=0,minExposedDark=Infinity,outlineDiff=0;
    const isDark=(x,y)=>Math.max(d[(y*W+x)*4],d[(y*W+x)*4+1],d[(y*W+x)*4+2])<145;
    for(let y=206;y<=219;y++){
      let dark=0;for(let x=100;x<110;x++)if(isDark(x,y)){dark++;if(frame===0&&x<108)outlineIndices.push((y*W+x)*4);}
      maxExposedDark=Math.max(maxExposedDark,dark);minExposedDark=Math.min(minExposedDark,dark);
    }
    for(const i of outlineIndices)for(let k=0;k<4;k++)if(d[i+k]!==first[i+k])outlineDiff++;
    eg.drawImage(canvas,75,180,56,78,frame%8*112,Math.floor(frame/8)*184,112,156);
    eg.fillStyle='#333';eg.font='16px sans-serif';eg.fillText('Frame '+frame,frame%8*112+2,Math.floor(frame/8)*184+176);
    frames.push({frame,draw,maxExposedDark,minExposedDark,outlineDiff,lower:hash(d,0,262,W,H-262),lowerDiff,chairDiff,chairSourceDiff,head:bbox(d,50,40,220,122),upper:bbox(d,60,123,245,180),arm:bbox(d,110,145,245,230),parts:components(d),imageHash:hash(d,0,0,W,H)});
    const i=[0,5,10,15,20,25].indexOf(frame);if(i>=0){sh.drawImage(canvas,i%3*W,Math.floor(i/3)*H);sh.fillStyle='#333';sh.font='18px sans-serif';sh.fillText('Frame '+frame,i%3*W+8,Math.floor(i/3)*H+24);}
   }
   return {created,chairPixelCount:chairIndices.length,reference:{head:bbox(ref,50,40,220,122),upper:bbox(ref,60,123,245,180),arm:bbox(ref,110,145,245,230),components:components(ref)},frames,sheet:sheet.toDataURL('image/png'),edgeSheet:edges.toDataURL('image/png')};
  },{module,asset});
  if(dir){fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,engine+'-contact.png'),Buffer.from(result.sheet.split(',')[1],'base64'));fs.writeFileSync(path.join(dir,engine+'-chair-outline.png'),Buffer.from(result.edgeSheet.split(',')[1],'base64'));}
  delete result.sheet;delete result.edgeSheet;
  console.log(JSON.stringify({engine,case:'source geometry',created:result.created,chairPixels:result.chairPixelCount,reference:result.reference,frame0:result.frames[0],frame10:result.frames[10],frame20:result.frames[20],maxLowerDiff:Math.max(...result.frames.map(f=>f.lowerDiff)),maxChairDiff:Math.max(...result.frames.map(f=>f.chairDiff)),maxChairSourceDiff:Math.max(...result.frames.map(f=>f.chairSourceDiff)),maxDetached:Math.max(...result.frames.map(f=>f.parts[1]||0)),maxDraw:Math.max(...result.frames.map(f=>f.draw))}));
  rows.push({engine,case:'source geometry',...result});
  assert.equal(new Set(result.frames.map(f=>f.lower)).size,1,'fixed pelvis/chair/feet drift');
  assert(result.frames.every(f=>f.lowerDiff===0),'lower fixed region differs from original source');
  assert(result.frames.every(f=>f.chairDiff===0&&f.chairSourceDiff===0),'fixed chair blue region drift from original');
  assert(result.chairPixelCount>500);
  assert(result.frames.filter(f=>f.frame<=5||f.frame>=35).every(f=>f.maxExposedDark<=3&&f.minExposedDark>=1),'exposed chair edge has extra or missing dark stroke pixels');
  assert(result.frames.every(f=>f.outlineDiff===0),'chair dark outline drift');
  const a=result.frames[0],z=result.frames[20],ref=result.reference;
  assert(a.head[0]-z.head[0]>=18&&a.head[2]-z.head[2]>=18,'head does not move visibly backward');
  assert(Math.abs(z.head[0]-ref.head[0])<=4&&Math.abs(z.head[2]-ref.head[2])<=4,'terminal head horizontal outline source mismatch');
  assert(Math.abs(z.head[1]-ref.head[1])<=3&&Math.abs(z.head[3]-ref.head[3])<=3,'terminal head vertical outline source mismatch');
  assert(Math.abs(z.arm[2]-ref.arm[2])<=6,'terminal crossed arms source mismatch');
  assert(result.frames.every(f=>(f.parts[1]||0)<=Math.max(5,ref.components[1]||0)),'detached exterior contour');
  assert(new Set(result.frames.map(f=>f.imageHash)).size>=20,'insufficient actual motion');
  for(let i=0;i<40;i++)for(let j=0;j<4;j++)assert(Math.abs(result.frames[i].head[j]-result.frames[(i+1)%40].head[j])<=2,'head outline jumps between frames');
  for(let i=1;i<20;i++)assert.equal(result.frames[i].imageHash,result.frames[40-i].imageHash,'symmetric return differs');
 }finally{await c.close();}
}
function fixture({origin,locale,id}){
 if(location.origin!==origin)return;
 localStorage.setItem('rehab.language.v1',locale);localStorage.setItem('rehab.onboardingSeen.v1','true');
 window.__thoracicFrames=[];
 const reset=CanvasRenderingContext2D.prototype.resetTransform;
 const fingerprint=(g,x,y,w,h)=>{const d=g.getImageData(x,y,w,h).data;let v=2166136261;for(let i=0;i<d.length;i++)v=Math.imul(v^d[i],16777619);return v>>>0;};
 CanvasRenderingContext2D.prototype.resetTransform=function(){const result=reset.call(this),t=this.canvas;
  if(t.width===414&&t.height===475&&t.closest('[data-exercise-motion]')&&(location.pathname==='/exercise/'+id||t.closest('article')?.querySelector('a[href^="/exercise/'+id+'"]'))){
   const a=window.__thoracicFrames;if(a.length<300)a.push([fingerprint(this,65,35,175,218),fingerprint(this,0,262,414,213),fingerprint(this,76,185,9,40)]);
  }return result;
 };
}
async function setup(b,origin,width,locale,mode){
 const c=await b.newContext({viewport:{width,height:844},locale,reducedMotion:mode==='reduced'?'reduce':'no-preference',serviceWorkers:'block'}),errors=[];
 await c.addInitScript(fixture,{origin,locale,id});
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();if(mode==='source404'&&u.pathname===asset)return r.fulfill({status:404,body:'missing'});if(mode==='renderer404'&&u.pathname.includes('chairThoracicExtensionRenderer')&&u.pathname.endsWith('.js'))return r.fulfill({status:404,body:'missing'});return r.continue();});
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
  await p.waitForFunction(()=>window.__thoracicFrames.length>=121,{},{timeout:25000});
  const frames=await p.evaluate(()=>window.__thoracicFrames);assert(frames.length>=121);
  const lower=new Set(frames.map(f=>f[1])),chair=new Set(frames.map(f=>f[2]));assert.equal(lower.size,1);assert.equal(chair.size,1);
  assert(new Set(frames.slice(0,40).map(f=>f[0])).size>=20);
  for(let i=0;i<121;i++)assert.deepEqual(frames[i],frames[i%40],'exact deterministic 3-cycle pixel sequence');
  assert.equal(await m.getAttribute('data-motion-state'),'playing');
  const box=await canvas.boundingBox();assert(box.width<=width+1&&box.height>0);
  assert(!(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth)));assert.deepEqual(errors,[]);
  assert(!await m.getByRole('button',{name:/Play animation|播放動畫/}).count());
  const logs=await p.evaluate(()=>[localStorage.getItem('rehab.trainingLogs.v2'),localStorage.getItem('rehab.manualWorkouts.v1')]);assert(logs.every(x=>x===null||x==='[]'));
  if(dir&&width===390&&locale==='zh-TW')await m.screenshot({path:path.join(dir,engine+'-'+surface+'-390.png')});
  rows.push({engine,width,locale,surface,case:'3 exact cycles',draws:frames.length,unique:new Set(frames.slice(0,40).map(f=>f[0])).size,lower:lower.size,chair:chair.size,view:[Math.round(box.width),Math.round(box.height)]});console.log(JSON.stringify(rows.at(-1)));
 }finally{await c.close();}
}
async function toggleMotion(p){
 const more=p.locator('button[data-motion-more-trigger]'),control=p.locator('#mobile-more-nav button[data-motion-page-control]');
 if(!(await control.isVisible()))await more.click();await control.click();if(await control.isVisible())await more.click();
}
async function fallback(b,engine,origin,mode){
 const {p,c,errors}=await setup(b,origin,375,'zh-TW',mode);try{
  const {m,canvas,image}=await mount(p,origin,'detail');
  if(mode==='normal'){
   await p.waitForFunction(()=>window.__thoracicFrames.length>=5);await toggleMotion(p);
   await p.waitForFunction(()=>document.querySelector('#overview [data-exercise-motion]')?.getAttribute('data-motion-state')==='paused');
   assert(!(await canvas.isVisible()));assert(await image.isVisible());const n=await p.evaluate(()=>window.__thoracicFrames.length);await p.waitForTimeout(350);assert.equal(await p.evaluate(()=>window.__thoracicFrames.length),n);
   await toggleMotion(p);await m.scrollIntoViewIfNeeded();await p.waitForFunction(n=>window.__thoracicFrames.length>n,n);
  }else{
   await p.waitForFunction(mode=>{const w=document.querySelector('#overview [data-exercise-motion]');return mode==='reduced'?w?.getAttribute('data-motion-state')==='reduced':['failed','fallback'].includes(w?.getAttribute('data-motion-state'));},mode,{timeout:12000});
   assert(!(await canvas.isVisible()));assert(await image.isVisible());const expected=mode==='source404'?png:asset;
   await p.waitForFunction(expected=>{const i=document.querySelector('#overview [data-exercise-motion] picture img');return i?.complete&&i.naturalWidth>0&&i.currentSrc&&new URL(i.currentSrc).pathname===expected;},expected,{timeout:12000});
   assert.equal(await image.evaluate(i=>new URL(i.currentSrc).pathname),expected);assert.equal(await p.evaluate(()=>window.__thoracicFrames.length),0);
  }
  assert.deepEqual(errors,[]);rows.push({engine,width:375,locale:'zh-TW',surface:'detail',case:mode});console.log(JSON.stringify(rows.at(-1)));
 }finally{await c.close();}
}
async function offscreen(b,engine,origin){
 const {p,c,errors}=await setup(b,origin,390,'zh-TW','normal');try{
  const {m,canvas,image}=await mount(p,origin,'catalog');await p.waitForFunction(()=>window.__thoracicFrames.length>=5);
  await p.evaluate(()=>window.scrollTo(0,0));
  await p.waitForFunction(id=>{const target=[...document.querySelectorAll('article')].find(a=>a.querySelector('a[href^="/exercise/'+id+'"]'));const w=target?.querySelector('[data-exercise-motion]'),cv=w?.querySelector('canvas');const r=w?.getBoundingClientRect();return r&&(r.bottom<=0||r.top>=innerHeight)&&cv?.width===1&&!['playing','held'].includes(w.getAttribute('data-motion-state'));},id,{timeout:12000});
  assert(!(await canvas.isVisible()));assert(await image.isVisible());const n=await p.evaluate(()=>window.__thoracicFrames.length);await p.waitForTimeout(400);assert.equal(await p.evaluate(()=>window.__thoracicFrames.length),n);
  await m.scrollIntoViewIfNeeded();await p.waitForFunction(n=>window.__thoracicFrames.length>n,n,{timeout:12000});
  assert.deepEqual(errors,[]);rows.push({engine,width:390,locale:'zh-TW',surface:'catalog',case:'offscreen releases canvas/no draws/resume'});console.log(JSON.stringify(rows.at(-1)));
 }finally{await c.close();}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{await Promise.all([['chromium',chromium],['webkit',webkit]].map(async([name,e])=>{const b=await e.launch();try{await geometry(b,name,origin);if(!process.env.QA_GEOMETRY_ONLY){for(const w of [320,375,390])for(const locale of ['zh-TW','en'])for(const surface of ['catalog','detail'])await live(b,name,origin,w,locale,surface);for(const mode of ['normal','reduced','source404','renderer404'])await fallback(b,name,origin,mode);await offscreen(b,name,origin);}}finally{await b.close();}}));assert.equal(rows.length,process.env.QA_GEOMETRY_ONLY?2:36);}finally{server.close();}if(process.env.QA_RESULT)fs.writeFileSync(process.env.QA_RESULT,JSON.stringify(rows,null,2));console.log('PASS',rows.length);
})().catch(e=>{console.error(e);if(process.env.QA_RESULT)fs.writeFileSync(process.env.QA_RESULT,JSON.stringify(rows,null,2));process.exitCode=1;});
