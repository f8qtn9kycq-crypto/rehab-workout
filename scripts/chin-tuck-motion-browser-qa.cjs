// Exact native Chromium/WebKit source-art animation, catalogue/search/detail and lifecycle QA.
// npm run build; node scripts/chin-tuck-motion-browser-qa.cjs
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.QA_DIST||path.join(__dirname,'../dist'),dir=process.env.QA_ARTIFACT_DIR;
const id='shoulder-neck-chin-tuck',asset='/exercise-visuals/detail/'+id+'/chin-start.webp',fallbackAsset='/exercise-visuals/detail/'+id+'/fallback.webp',retractAsset='/exercise-visuals/detail/'+id+'/chin-retract.webp';
const mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname;try{res.setHeader('Content-Type',mime[path.extname(p)]||'text/html');res.setHeader('Cache-Control','no-store');res.end(fs.readFileSync(path.join(root,path.extname(p)?p:'index.html')))}catch{res.writeHead(404);res.end()}});
const rows=[];
async function geometry(b,engine,origin){
 const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});try{
  await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const p=await c.newPage();await p.goto(origin,{waitUntil:'domcontentloaded'});
  const module='/assets/'+fs.readdirSync(path.join(root,'assets')).find(n=>n.startsWith('chinTuckMotionRenderer-')&&n.endsWith('.js'));
  const result=await p.evaluate(async({module,asset})=>{
   const {createChinTuckMotionRenderer}=await import(module),img=new Image();img.src=asset;await img.decode();
   const make=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a;};
   const canvas=make(384,384),g=canvas.getContext('2d',{willReadFrequently:true});
   const source=make(384,384),sg=source.getContext('2d',{willReadFrequently:true});sg.drawImage(img,0,0);
   const end=new Image();end.src='/exercise-visuals/detail/shoulder-neck-chin-tuck/chin-retract.webp';await end.decode();
   const right=make(384,384),rg=right.getContext('2d',{willReadFrequently:true});rg.drawImage(end,0,0);
   const W=384,H=384,ref=rg.getImageData(0,0,W,H).data,upright=sg.getImageData(0,0,W,H).data;
   const started=performance.now(),r=await createChinTuckMotionRenderer(canvas,img),created=performance.now()-started;
   const hash=(d,x,y,w,h)=>{let n=2166136261;for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)for(let k=0;k<4;k++)n=Math.imul(n^d[(yy*W+xx)*4+k],16777619);return n>>>0;};
   const bbox=(d,x0,y0,x1,y1)=>{let minX=x1,minY=y1,maxX=-1,maxY=-1;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const k=(y*W+x)*4;if(Math.min(d[k],d[k+1],d[k+2])<185){minX=Math.min(x,minX);minY=Math.min(y,minY);maxX=Math.max(x,maxX);maxY=Math.max(y,maxY);}}return [minX,minY,maxX,maxY];};
   function components(d){
    const bits=new Uint8Array(W*H),outside=new Uint8Array(W*H),queue=[];for(let i=0;i<bits.length;i++)bits[i]=Number(Math.min(d[i*4],d[i*4+1],d[i*4+2])<187);
    const neighbor=(i,dx,dy)=>{const x=i%W+dx,y=Math.floor(i/W)+dy;return x>=0&&x<W&&y>=0&&y<H?y*W+x:-1;};
    for(let i=0;i<bits.length;i++)if((i<W||i>=(H-1)*W||i%W===0||i%W===W-1)&&!bits[i]){outside[i]=1;queue.push(i);}
    for(let i=0;i<queue.length;i++)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const j=neighbor(queue[i],dx,dy);if(j>=0&&!bits[j]&&!outside[j]){outside[j]=1;queue.push(j);}}
    const parts=[];for(let i=0;i<bits.length;i++)if(bits[i]){const q=[i];bits[i]=0;let exterior=false;for(let k=0;k<q.length;k++)for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const j=neighbor(q[k],dx,dy);if(j<0)continue;if(Math.abs(dx)+Math.abs(dy)===1&&outside[j])exterior=true;if(bits[j]){bits[j]=0;q.push(j);}}if(exterior)parts.push(q.length);}return parts.sort((a,b)=>b-a).slice(0,8);
   }
   const sheet=make(W*3,H*2),sh=sheet.getContext('2d'),frames=[];let first;
   for(let frame=0;frame<40;frame++){
    await r.prepare(frame);const t=performance.now();r.draw(frame);const draw=performance.now()-t;
    const d=g.getImageData(0,0,W,H).data;if(!first)first=d.slice();
    let supportDiff=0,support=2166136261,supportPixels=0;
    for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(y<20||y>=160||x<=90||x>=250){supportPixels++;const i=(y*W+x)*4;for(let k=0;k<4;k++){if(d[i+k]!==upright[i+k])supportDiff++;support=Math.imul(support^d[i+k],16777619);}}
    const bounds={head:bbox(d,105,25,225,105),neck:bbox(d,105,105,215,125),face:bbox(d,170,55,225,100)};
    frames.push({frame,draw,support:support>>>0,supportPixels,supportDiff,...bounds,parts:components(d),imageHash:hash(d,0,0,W,H)});
    const i=[0,5,10,15,20,25].indexOf(frame);if(i>=0){sh.drawImage(canvas,i%3*W,Math.floor(i/3)*H);sh.fillStyle='#333';sh.font='18px sans-serif';sh.fillText('Frame '+frame,i%3*W+8,Math.floor(i/3)*H+24);}
   }
   const testImage=new Uint8ClampedArray(W*H*4).fill(255);
   for(let y=30;y<40;y++)for(let x=30;x<40;x++)testImage[(y*W+x)*4]=0;
   for(let y=65;y<69;y++)for(let x=70;x<74;x++)testImage[(y*W+x)*4]=0;
   return {created,supportPixels:frames[0].supportPixels,negativeControl:components(testImage),reference:{head:bbox(ref,105,25,225,105),neck:bbox(ref,105,105,215,125),face:bbox(ref,170,55,225,100),components:components(ref)},frames,sheet:sheet.toDataURL('image/png')};
  },{module,asset});
  if(dir){fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,engine+'-contact.png'),Buffer.from(result.sheet.split(',')[1],'base64'));}
  delete result.sheet;
  console.log(JSON.stringify({engine,case:'source geometry',created:result.created,supportPixels:result.supportPixels,negativeControl:result.negativeControl,reference:result.reference,frame0:result.frames[0],frame10:result.frames[10],frame20:result.frames[20],maxSupportDiff:Math.max(...result.frames.map(f=>f.supportDiff)),maxDetached:Math.max(...result.frames.map(f=>f.parts[1]||0)),maxDraw:Math.max(...result.frames.map(f=>f.draw))}));
  rows.push({engine,case:'source geometry',...result});
  assert.deepEqual(result.negativeControl,[100,16],'foreground negative control failed');
  assert.equal(new Set(result.frames.map(f=>f.support)).size,1,'stationary support drift');
  assert(result.frames.every(f=>f.supportDiff===0),'exact shoulders/torso/chair/hands differ from source');
  const a=result.frames[0],z=result.frames[20],ref=result.reference;
  assert(a.head[0]-z.head[0]>=12&&a.head[2]-z.head[2]>=12,'head does not retract visibly');
  assert(Math.abs(z.head[0]-ref.head[0])<=2&&Math.abs(z.head[2]-ref.head[2])<=2,'terminal head horizontal outline source mismatch');
  assert.equal(z.head[1],a.head[1],'head top tilts');assert.equal(z.head[3],a.head[3],'head bottom tilts');
  assert(Math.abs(z.neck[0]-ref.neck[0])<=3&&Math.abs(z.neck[2]-ref.neck[2])<=3,'terminal neck mismatch');
  assert(result.frames.every(f=>(f.parts[1]||0)<=Math.max(5,ref.components[1]||0,a.parts[1]||0)),'detached exterior contour');
  assert(new Set(result.frames.map(f=>f.imageHash)).size>=20,'insufficient actual motion');
  for(let i=1;i<20;i++)assert.equal(result.frames[i].imageHash,result.frames[40-i].imageHash,'symmetric return differs');
 }finally{await c.close();}
}
function fixture({origin,locale,id}){
 if(location.origin!==origin)return;
 localStorage.setItem('rehab.language.v1',locale);localStorage.setItem('rehab.onboardingSeen.v1','true');
 window.__chinFrames=[];
 const reset=CanvasRenderingContext2D.prototype.resetTransform;
 const fingerprint=(g,x,y,w,h)=>{const d=g.getImageData(x,y,w,h).data;let v=2166136261;for(let i=0;i<d.length;i++)v=Math.imul(v^d[i],16777619);return v>>>0;};
 CanvasRenderingContext2D.prototype.resetTransform=function(){const result=reset.call(this),t=this.canvas;
  if(t.width===384&&t.height===384&&t.closest('[data-exercise-motion]')&&(location.pathname==='/exercise/'+id||t.closest('article')?.querySelector('a[href^="/exercise/'+id+'"]'))){
   const a=window.__chinFrames;if(a.length<300)a.push([fingerprint(this,90,20,160,140),fingerprint(this,0,160,384,224),fingerprint(this,0,0,90,160)]);
  }return result;
 };
}
async function setup(b,origin,width,locale,mode){
 const c=await b.newContext({viewport:{width,height:844},locale,reducedMotion:mode==='reduced'?'reduce':'no-preference',serviceWorkers:'block'}),errors=[];
 await c.addInitScript(fixture,{origin,locale,id});
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();if(mode==='source404'&&u.pathname===asset)return r.fulfill({status:404,body:'missing'});if(mode==='renderer404'&&u.pathname.includes('chinTuckMotionRenderer')&&u.pathname.endsWith('.js'))return r.fulfill({status:404,body:'missing'});return r.continue();});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));return {p,c,errors};
}
async function verifyLocale(p,locale){
 const active=await p.locator('.app-language-switch [role="group"] button[aria-pressed="true"]').innerText();
 assert.equal(active.trim(),locale==='en'?'EN':'TW','unexpected active UI language');
}
async function mount(p,origin,surface,locale){
 const query=locale==='en'?'Chin':'下巴內收';
 await p.goto(origin+(surface==='search'?'/exercises?view=search&mode=all&bodyArea=all&q='+encodeURIComponent(query):surface==='catalog'?'/exercises?mode=all&bodyArea=all':'/exercise/'+id),{waitUntil:'domcontentloaded'});
 await verifyLocale(p,locale);
 if(surface==='search')assert.equal(await p.locator('input[type="search"]').inputValue(),query);
 const target=surface!=='detail'?p.locator('article').filter({has:p.locator('a[href^="/exercise/'+id+'"]')}).first():p.locator('#overview');
 const m=target.locator('[data-exercise-motion]');await m.scrollIntoViewIfNeeded();return {m,canvas:m.locator('canvas'),image:m.locator('img').first()};
}
async function live(b,engine,origin,width,locale,surface){
 const {p,c,errors}=await setup(b,origin,width,locale,'normal');try{
  const {m,canvas}=await mount(p,origin,surface,locale);
  await p.waitForFunction(()=>window.__chinFrames.length>=121,{},{timeout:25000});
  const frames=await p.evaluate(()=>window.__chinFrames);assert(frames.length>=121);
  const support=new Set(frames.map(f=>f[1])),shoes=new Set(frames.map(f=>f[2]));assert.equal(support.size,1);assert.equal(shoes.size,1);
  assert(new Set(frames.slice(0,40).map(f=>f[0])).size>=20);
  for(let i=0;i<121;i++)assert.deepEqual(frames[i],frames[i%40],'exact deterministic 3-cycle pixel sequence');
  assert.equal(await m.getAttribute('data-motion-state'),'playing');if(surface==='detail'){assert(await m.locator('[data-chin-direction=backward]').last().isVisible());assert(!await m.locator('[data-chin-hero] button').first().isVisible());}else assert(await p.locator('article:has(a[href^="/exercise/shoulder-neck-chin-tuck"]) .chin-catalog-motion-cue').isVisible());
  const box=await canvas.boundingBox();assert(box.width<=width+1&&box.height>0);
  assert(!(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth)));assert.deepEqual(errors,[]);
  assert(!await m.getByRole('button',{name:/Play animation|播放動畫/}).count());
  const logs=await p.evaluate(()=>[localStorage.getItem('rehab.trainingLogs.v2'),localStorage.getItem('rehab.manualWorkouts.v1')]);assert(logs.every(x=>x===null||x==='[]'));
  if(dir&&(width===390||width===320)&&locale==='zh-TW'){await p.waitForFunction(()=>window.__chinFrames.length%40>=9&&window.__chinFrames.length%40<=13);await m.screenshot({path:path.join(dir,engine+'-'+surface+'-'+width+'.png')});}
  rows.push({engine,width,locale,surface,case:'3 exact cycles',draws:frames.length,unique:new Set(frames.slice(0,40).map(f=>f[0])).size,support:support.size,shoes:shoes.size,view:[Math.round(box.width),Math.round(box.height)]});console.log(JSON.stringify(rows.at(-1)));
 }finally{await c.close();}
}
async function toggleMotion(p){
 const more=p.locator('button[data-motion-more-trigger]'),control=p.locator('#mobile-more-nav button[data-motion-page-control]');
 if(!(await control.isVisible()))await more.click();await control.click();if(await control.isVisible())await more.click();
}
async function fallback(b,engine,origin,mode,locale){
 const {p,c,errors}=await setup(b,origin,375,locale,mode);try{
  const {m,canvas,image}=await mount(p,origin,'detail',locale);
  if(mode==='normal'){
   await p.waitForFunction(()=>window.__chinFrames.length>=5);await toggleMotion(p);
   await p.waitForFunction(()=>document.querySelector('#overview [data-exercise-motion]')?.getAttribute('data-motion-state')==='paused');
   assert(!(await canvas.isVisible()));assert(await image.isVisible());const n=await p.evaluate(()=>window.__chinFrames.length);await p.waitForTimeout(350);assert.equal(await p.evaluate(()=>window.__chinFrames.length),n);
   await m.locator('[data-chin-hero] button').last().click();await p.waitForFunction(src=>document.querySelector('[data-chin-hero] img')?.complete&&document.querySelector('[data-chin-hero] img')?.currentSrc.endsWith(src),retractAsset);
   // Image.complete can precede React's onLoad state commit in WebKit.
   await m.locator('[data-chin-hero] [data-chin-direction=backward]').waitFor({state:'visible',timeout:3000});
   assert.equal(await m.locator('[data-chin-hero] button').last().getAttribute('aria-pressed'),'true');
   await toggleMotion(p);await m.scrollIntoViewIfNeeded();await p.waitForFunction(n=>window.__chinFrames.length>n,n);
  }else{
   await p.waitForFunction(mode=>{const w=document.querySelector('#overview [data-exercise-motion]');return mode==='reduced'?w?.getAttribute('data-motion-state')==='reduced':['failed','fallback'].includes(w?.getAttribute('data-motion-state'));},mode,{timeout:12000});
   assert(!(await canvas.isVisible()));assert(await image.isVisible());const expected=mode==='source404'?fallbackAsset:asset;
   await p.waitForFunction(expected=>[...document.querySelectorAll('#overview [data-exercise-motion] img')].some(i=>i.complete&&i.naturalWidth>0&&i.currentSrc&&new URL(i.currentSrc).pathname===expected),expected,{timeout:12000});
   assert.equal(await p.evaluate(()=>window.__chinFrames.length),0);
   if(mode!=='source404'){assert.equal(await m.locator('[data-chin-hero] button').count(),2);await m.locator('[data-chin-hero] button').last().click();await p.waitForFunction(src=>document.querySelector('[data-chin-hero] img')?.complete&&document.querySelector('[data-chin-hero] img')?.currentSrc.endsWith(src),retractAsset);// Image.complete can precede React's onLoad state commit in WebKit.
   await m.locator('[data-chin-hero] [data-chin-direction=backward]').waitFor({state:'visible',timeout:3000});
   assert.equal(await m.locator('[data-chin-hero] button').last().getAttribute('aria-pressed'),'true');}
  }
  assert.deepEqual(errors,[]);rows.push({engine,width:375,locale,surface:'detail',case:mode});console.log(JSON.stringify(rows.at(-1)));
 }finally{await c.close();}
}
async function offscreen(b,engine,origin,locale){
 const {p,c,errors}=await setup(b,origin,390,locale,'normal');try{
  const {m,canvas,image}=await mount(p,origin,'catalog',locale);await p.waitForFunction(()=>window.__chinFrames.length>=5);
  await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
  await p.waitForFunction(id=>{const target=[...document.querySelectorAll('article')].find(a=>a.querySelector('a[href^="/exercise/'+id+'"]'));const w=target?.querySelector('[data-exercise-motion]'),cv=w?.querySelector('canvas');const r=w?.getBoundingClientRect();return r&&(r.bottom<=0||r.top>=innerHeight)&&cv?.width===1&&!['playing','held'].includes(w.getAttribute('data-motion-state'));},id,{timeout:12000});
  assert(!(await canvas.isVisible()));assert(await image.isVisible());const n=await p.evaluate(()=>window.__chinFrames.length);await p.waitForTimeout(400);assert.equal(await p.evaluate(()=>window.__chinFrames.length),n);
  await m.scrollIntoViewIfNeeded();await p.waitForFunction(n=>window.__chinFrames.length>n,n,{timeout:12000});
  assert.deepEqual(errors,[]);rows.push({engine,width:390,locale,surface:'catalog',case:'offscreen releases canvas/no draws/resume'});console.log(JSON.stringify(rows.at(-1)));
 }finally{await c.close();}
}
async function catalogFallback(b,engine,origin,mode,locale){
 const {p,c,errors}=await setup(b,origin,375,locale,mode);try{
  const {m,canvas}=await mount(p,origin,'catalog',locale);
  await p.waitForFunction(([id,mode])=>{const w=[...document.querySelectorAll('article')].find(a=>a.querySelector('a[href^="/exercise/'+id+'"]'))?.querySelector('[data-exercise-motion]');return mode==='reduced'?w?.getAttribute('data-motion-state')==='reduced':['failed','fallback'].includes(w?.getAttribute('data-motion-state'));},[id,mode],{timeout:12000});
  assert(!(await canvas.isVisible()));assert.equal(await p.evaluate(()=>window.__chinFrames.length),0);
  const outer=p.locator('article:has(a[href^="/exercise/'+id+'"])');
  assert(!(await outer.locator('.chin-catalog-motion-cue').isVisible()));
  if(mode==='reduced'){
    await p.waitForFunction(id=>[...document.querySelectorAll('article')].find(a=>a.querySelector('a[href^="/exercise/'+id+'"]'))?.querySelector('[data-catalog-frame-pair] [data-chin-direction=backward]'),id);
    assert.equal(await outer.locator('[data-catalog-frame-pair] img').count(),2);
    assert(await outer.locator('[data-catalog-frame-pair] [data-chin-direction=backward]').isVisible());
  }else{
    await p.waitForFunction(src=>[...document.querySelectorAll('img')].some(i=>i.complete&&i.naturalWidth>0&&i.currentSrc.endsWith(src)),fallbackAsset,{timeout:12000});
    assert(await outer.locator('img[src="'+fallbackAsset+'"]').isVisible());
  }
  assert.deepEqual(errors,[]);rows.push({engine,width:375,locale,surface:'catalog',case:'paired fallback '+mode});console.log(JSON.stringify(rows.at(-1)));
 }finally{await c.close();}
}
async function routeIsolation(b,engine,origin,locale){
 const {p,c,errors}=await setup(b,origin,390,locale,'normal');try{
  await p.goto(origin+'/shoulder-neck',{waitUntil:'domcontentloaded'});
  const card=p.locator('article').filter({has:p.locator('a[href^="/exercise/'+id+'"]')});
  await card.first().waitFor();assert.equal(await card.locator('[data-exercise-motion]').count(),0);
  assert(await card.locator('img[src="/exercise-visuals/movements/'+id+'.png"]').first().isVisible());
  await card.locator('a[href^="/exercise/'+id+'"]').first().click();
  await p.waitForURL('**/exercise/'+id+'?from=shoulder-neck');
  await p.locator('#overview [data-exercise-motion]').waitFor({state:'attached'});
  await p.locator('a[href="/shoulder-neck"]').first().waitFor({state:'attached'});
  assert.deepEqual(errors,[]);await verifyLocale(p,locale);rows.push({engine,locale,case:'nonlibrary route isolated, existing detail return context'});console.log(JSON.stringify(rows.at(-1)));
 }finally{await c.close();}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{await Promise.all([['chromium',chromium],['webkit',webkit]].map(async([name,e])=>{const b=await e.launch();try{await geometry(b,name,origin);if(!process.env.QA_GEOMETRY_ONLY){for(const w of [320,375,390])for(const locale of ['zh-TW','en'])for(const surface of ['catalog','search','detail'])await live(b,name,origin,w,locale,surface);
 for(const locale of ['zh-TW','en']){for(const mode of ['normal','reduced','source404','renderer404'])await fallback(b,name,origin,mode,locale);await offscreen(b,name,origin,locale);for(const mode of ['reduced','source404'])await catalogFallback(b,name,origin,mode,locale);await routeIsolation(b,name,origin,locale);}}}finally{await b.close();}}));assert.equal(rows.length,process.env.QA_GEOMETRY_ONLY?2:70);}finally{server.close();}if(process.env.QA_RESULT)fs.writeFileSync(process.env.QA_RESULT,JSON.stringify(rows,null,2));console.log('PASS',rows.length);
})().catch(e=>{console.error(e);if(process.env.QA_RESULT)fs.writeFileSync(process.env.QA_RESULT,JSON.stringify(rows,null,2));process.exitCode=1;});
