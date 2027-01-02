// Exact native Chromium/WebKit source-art animation, catalogue/search/detail and lifecycle QA.
// npm run build; node scripts/doorway-pec-motion-browser-qa.cjs
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.QA_DIST||path.join(__dirname,'../dist'),dir=process.env.QA_ARTIFACT_DIR;
const id='pec-doorway-stretch',asset='/exercise-visuals/detail/'+id+'/breathing-style-v2.webp',png='/exercise-visuals/movements/'+id+'.png';
const mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname;try{res.setHeader('Content-Type',mime[path.extname(p)]||'text/html');res.setHeader('Cache-Control','no-store');res.end(fs.readFileSync(path.join(root,path.extname(p)?p:'index.html')))}catch{res.writeHead(404);res.end()}});
const rows=[];
async function geometry(b,engine,origin){
 const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});try{
  await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const p=await c.newPage();await p.goto(origin,{waitUntil:'domcontentloaded'});
  const module='/assets/'+fs.readdirSync(path.join(root,'assets')).find(n=>n.startsWith('doorwayPecMotionRenderer-')&&n.endsWith('.js'));
  const result=await p.evaluate(async({module,asset})=>{
   const {createDoorwayPecMotionRenderer}=await import(module),img=new Image();img.src=asset;await img.decode();
   const make=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a;};
   const canvas=make(414,414),g=canvas.getContext('2d',{willReadFrequently:true});
   const source=make(414,414),sg=source.getContext('2d',{willReadFrequently:true});sg.drawImage(img,0,0,887,887,0,0,414,414);
   const right=make(414,414),rg=right.getContext('2d',{willReadFrequently:true});rg.drawImage(img,887,0,887,887,0,0,414,414);
   const W=414,H=414,ref=rg.getImageData(0,0,W,H).data,upright=sg.getImageData(0,0,W,H).data;
   const started=performance.now(),r=await createDoorwayPecMotionRenderer(canvas,img),created=performance.now()-started;
   const hash=(d,x,y,w,h)=>{let n=2166136261;for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)for(let k=0;k<4;k++)n=Math.imul(n^d[(yy*W+xx)*4+k],16777619);return n>>>0;};
   const bbox=(d,x0,y0,x1,y1)=>{let minX=x1,minY=y1,maxX=-1,maxY=-1;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const k=(y*W+x)*4;if(Math.min(d[k],d[k+1],d[k+2])<185){minX=Math.min(x,minX);minY=Math.min(y,minY);maxX=Math.max(x,maxX);maxY=Math.max(y,maxY);}}return [minX,minY,maxX,maxY];};
   function components(d){
    const bits=new Uint8Array(W*H),outside=new Uint8Array(W*H),queue=[];for(let i=0;i<bits.length;i++)bits[i]=Number(Math.min(d[i*4],d[i*4+1],d[i*4+2])<187);
    const neighbor=(i,dx,dy)=>{const x=i%W+dx,y=Math.floor(i/W)+dy;return x>=0&&x<W&&y>=0&&y<H?y*W+x:-1;};
    for(let i=0;i<bits.length;i++)if((i<W||i>=(H-1)*W||i%W===0||i%W===W-1)&&!bits[i]){outside[i]=1;queue.push(i);}
    for(let i=0;i<queue.length;i++)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const j=neighbor(queue[i],dx,dy);if(j>=0&&!bits[j]&&!outside[j]){outside[j]=1;queue.push(j);}}
    const parts=[];for(let i=0;i<bits.length;i++)if(bits[i]){const q=[i];bits[i]=0;let exterior=false;for(let k=0;k<q.length;k++)for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const j=neighbor(q[k],dx,dy);if(j<0)continue;if(Math.abs(dx)+Math.abs(dy)===1&&outside[j])exterior=true;if(bits[j]){bits[j]=0;q.push(j);}}if(exterior)parts.push(q.length);}return parts.sort((a,b)=>b-a).slice(0,8);
   }
   const hair=(d)=>{let x0=W,y0=H,x1=-1,y1=-1;for(let y=37;y<95;y++)for(let x=170;x<270;x++){const i=(y*W+x)*4,r=d[i],g=d[i+1],b=d[i+2];if(r<150&&g<125&&b<110&&r>g+10&&g>b+6){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}}return [x0,y0,x1,y1];};
   const movingComponents=(d)=>{const copy=d.slice();for(let y=0;y<H;y++)for(let x=0;x<W;x++){const xx=(x+.5)*450/W,yy=(y+.5)*450/H;if(xx<150||xx>=310||yy<38||yy>=402||yy<48&&xx<185||xx>=218&&yy>=374)copy.fill(255,(y*W+x)*4,(y*W+x)*4+4);}return components(copy);};
   // Source-calibrated contour and terminal-pixel checks catch attached
   // silhouette deformation that exterior connected-component counts miss.
   const torsoEdge=(d)=>{const xs=[];for(let y=165;y<=201;y++){let left=W;for(let x=145;x<286;x++){const i=(y*W+x)*4,r=d[i],g=d[i+1],b=d[i+2];if(g>r+4&&g>b+4&&r>65&&g<220)left=Math.min(left,x);}xs.push(left);}return xs;};
   const curvature=(xs)=>xs.slice(1,-1).reduce((sum,x,i)=>sum+Math.abs(xs[i+2]-2*x+xs[i]),0);
   const coreDiff=(d)=>{const rois=[[201,46,264,105],[145,108,280,165],[185,165,260,201]],counts=[];for(const [x0,y0,x1,y1] of rois){let n=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)for(let k=0;k<3;k++)if(d[(y*W+x)*4+k]!==ref[(y*W+x)*4+k])n++;counts.push(n);}return counts;};
   const neutralCurve=curvature(torsoEdge(upright)),terminalCurve=curvature(torsoEdge(ref));
   const control=ref.slice();control[(70*W+230)*4]^=1;
   const sheet=make(W*3,H*2),sh=sheet.getContext('2d'),frames=[];let first;
   for(let frame=0;frame<28;frame++){
    await r.prepare(frame);const t=performance.now();r.draw(frame);const draw=performance.now()-t;
    const d=g.getImageData(0,0,W,H).data;if(!first)first=d.slice();
    let supportDiff=0,support=2166136261,supportPixels=0;
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){const xx=(x+.5)*450/W,yy=(y+.5)*450/H;if(xx<150||xx>=310||yy<38||yy>=402||yy<48&&xx<185||xx>=218&&yy>=374){supportPixels++;const j=(y*W+x)*4;for(let k=0;k<4;k++){if(d[j+k]!==upright[j+k])supportDiff++;support=Math.imul(support^d[j+k],16777619);}}}
    const bounds={head:hair(d),hip:bbox(d,158,203,280,249),arms:bbox(d,113,120,304,175)};
    frames.push({frame,draw,support:support>>>0,supportPixels,supportDiff,...bounds,torsoCurvature:curvature(torsoEdge(d)),terminalCoreDiff:frame===27?coreDiff(d):undefined,parts:movingComponents(d),imageHash:hash(d,0,0,W,H)});
    const i=[0,5,10,15,20,27].indexOf(frame);if(i>=0){sh.drawImage(canvas,i%3*W,Math.floor(i/3)*H);sh.fillStyle='#333';sh.font='18px sans-serif';sh.fillText('Frame '+frame,i%3*W+8,Math.floor(i/3)*H+24);}
   }
   const testImage=new Uint8ClampedArray(W*H*4).fill(255);
   for(let y=30;y<40;y++)for(let x=30;x<40;x++)testImage[(y*W+x)*4]=0;
   for(let y=65;y<69;y++)for(let x=70;x<74;x++)testImage[(y*W+x)*4]=0;
   return {created,neutralCurve,terminalCurve,contourNegativeControl:coreDiff(control),supportPixels:frames[0].supportPixels,negativeControl:components(testImage),reference:{head:hair(ref),hip:bbox(ref,158,203,280,249),arms:bbox(ref,113,120,304,175),components:movingComponents(ref)},frames,sheet:sheet.toDataURL('image/png')};
  },{module,asset});
  if(dir){fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,engine+'-contact.png'),Buffer.from(result.sheet.split(',')[1],'base64'));}
  delete result.sheet;
  console.log(JSON.stringify({engine,case:'source geometry',created:result.created,supportPixels:result.supportPixels,negativeControl:result.negativeControl,reference:result.reference,frame0:result.frames[0],frame13:result.frames[13],frame27:result.frames[27],maxSupportDiff:Math.max(...result.frames.map(f=>f.supportDiff)),maxDetached:Math.max(...result.frames.map(f=>f.parts[1]||0)),maxDraw:Math.max(...result.frames.map(f=>f.draw))}));
  rows.push({engine,case:'source geometry',...result});
  assert.deepEqual(result.negativeControl,[100,16],'exterior flood-fill negative control failed');
  assert.deepEqual(result.contourNegativeControl,[1,0,0],'terminal source contour negative control');
  assert.deepEqual(result.frames[27].terminalCoreDiff,[0,0,0],'terminal face/sleeve/torso source fidelity');
  assert(result.frames.every(f=>f.torsoCurvature<=Math.max(result.neutralCurve,result.terminalCurve)+7),'scalloped torso seam');
  assert.equal(new Set(result.frames.map(f=>f.support)).size,1,'stationary support drift');
  assert(result.frames.every(f=>f.supportDiff===0),'fixed contact and door regions differ from the original');
  const a=result.frames[0],z=result.frames[27],ref=result.reference;
  assert(z.head[0]-a.head[0]>=20&&z.head[1]-a.head[1]>=4,'head does not enter shown stretch');
  assert(Math.abs(z.head[0]-ref.head[0])<=5&&Math.abs(z.head[1]-ref.head[1])<=4,'terminal head mismatch');
  assert(result.frames.every(f=>(f.parts[1]||0)<=Math.max(5,ref.components[1]||0,a.parts[1]||0)),'detached foreground contour');assert(new Set(result.frames.map(f=>f.imageHash)).size>=24,'insufficient actual motion');
 }finally{await c.close();}
}
function fixture({origin,locale,id}){
 if(location.origin!==origin)return;
 localStorage.setItem('rehab.language.v1',locale);localStorage.setItem('rehab.onboardingSeen.v1','true');
 window.__doorwayFrames=[];
 const reset=CanvasRenderingContext2D.prototype.resetTransform;
 const fingerprint=(g,x,y,w,h)=>{const d=g.getImageData(x,y,w,h).data;let v=2166136261;for(let i=0;i<d.length;i++)v=Math.imul(v^d[i],16777619);return v>>>0;};
 window.__doorwayPixels=canvas=>fingerprint(canvas.getContext('2d'),0,0,canvas.width,canvas.height);
 CanvasRenderingContext2D.prototype.resetTransform=function(){const result=reset.call(this),t=this.canvas;
  if(t.width===414&&t.height===414&&t.closest('[data-exercise-motion]')&&(location.pathname==='/exercise/'+id||t.closest('article')?.querySelector('a[href^="/exercise/'+id+'"]'))){
   const a=window.__doorwayFrames;if(a.length<300)a.push([fingerprint(this,140,38,144,300),fingerprint(this,0,0,138,414),fingerprint(this,286,0,128,414),fingerprint(this,0,0,414,414)]);
  }return result;
 };
}
async function setup(b,origin,width,locale,mode){
 const c=await b.newContext({viewport:{width,height:844},locale,reducedMotion:mode==='reduced'?'reduce':'no-preference',serviceWorkers:'block'}),errors=[];
 await c.addInitScript(fixture,{origin,locale,id});
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();if(mode==='source404'&&u.pathname===asset)return r.fulfill({status:404,body:'missing'});if(mode==='renderer404'&&u.pathname.includes('doorwayPecMotionRenderer')&&u.pathname.endsWith('.js'))return r.fulfill({status:404,body:'missing'});return r.continue();});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));return {p,c,errors};
}
async function mount(p,origin,surface,locale){
 await p.goto(origin+(surface==='search'?'/exercises?view=search&mode=all&bodyArea=all&q=qaNoDoorwayMatch7265':surface==='catalog'?'/exercises?mode=all&bodyArea=all':'/exercise/'+id),{waitUntil:'domcontentloaded'});
 const active=await p.locator('.app-language-switch [role="group"] button[aria-pressed="true"]').innerText();
 assert.equal(active.trim(),locale==='en'?'EN':'TW','unexpected active UI language');
 const target=surface!=='detail'?p.locator('article').filter({has:p.locator('a[href^="/exercise/'+id+'"]')}).first():p.locator('#overview');
 if(surface==='search'){
  const field=p.locator('input[type="search"]'),query=locale==='en'?'Doorway chest stretch':'胸大肌伸展';
  assert.equal(await field.inputValue(),'qaNoDoorwayMatch7265');
  assert.equal(await target.count(),0,'target present before search input');
  await field.fill(query);
  await target.waitFor({state:'visible'});
  assert.equal(await field.inputValue(),query);
  assert.equal(new URL(p.url()).searchParams.get('q'),query);
  assert((await target.innerText()).includes(query),'matched card lacks localized exercise title');
 }
 const m=target.locator('[data-exercise-motion]');await m.scrollIntoViewIfNeeded();return {m,canvas:m.locator('canvas'),image:m.locator('picture img').first()};
}
async function live(b,engine,origin,width,locale,surface){
 const {p,c,errors}=await setup(b,origin,width,locale,'normal');try{
  const {m,canvas}=await mount(p,origin,surface,locale);
  await p.waitForFunction(()=>window.__doorwayFrames.length>=12,{},{timeout:15000});
  if(dir&&(width===320||width===390)&&locale==='zh-TW')await m.screenshot({path:path.join(dir,engine+'-'+surface+'-'+width+'-mid.png')});
  await p.waitForFunction(()=>document.querySelector(location.pathname.startsWith('/exercise/')?'#overview [data-exercise-motion]':'article:has(a[href^="/exercise/pec-doorway-stretch"]) [data-exercise-motion]')?.getAttribute('data-motion-state')==='held',{},{timeout:15000});
  const frames=await p.evaluate(()=>window.__doorwayFrames);assert.equal(frames.length,28);const expected=rows.find(r=>r.engine===engine&&r.case==='source geometry');assert.deepEqual(frames.map(f=>f[3]),expected.frames.map(f=>f.imageHash),'entry frames differ from direct renderer order');assert.equal(frames[27][3],expected.frames[27].imageHash,'held terminal differs from exact direct renderer');
  const support=new Set(frames.map(f=>f[1])),shoes=new Set(frames.map(f=>f[2]));assert.equal(support.size,1);assert.equal(shoes.size,1);
  assert(new Set(frames.map(f=>f[0])).size>=24);
  await p.waitForTimeout(500);assert.equal(await p.evaluate(()=>window.__doorwayFrames.length),28,'held phase continued animating');
  // A silent clear or fallback can leave the draw count unchanged.
  assert.equal(await m.getAttribute('data-motion-state'),'held');
  assert(await canvas.isVisible());
  assert.equal(await canvas.evaluate(c=>window.__doorwayPixels(c)),expected.frames[27].imageHash,'held pixels changed after entry');
  const box=await canvas.boundingBox();assert(box.width<=width+1&&box.height>0);assert(!(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth)));assert.deepEqual(errors,[]);
  assert(!await m.getByRole('button',{name:/Play animation|播放動畫/}).count());
  if(dir&&(width===320||width===390)&&locale==='zh-TW')await m.screenshot({path:path.join(dir,engine+'-'+surface+'-'+width+'-held.png')});
  rows.push({engine,width,locale,surface,case:'finite exact hold',draws:frames.length,unique:new Set(frames.map(f=>f[0])).size,support:support.size,shoes:shoes.size,view:[Math.round(box.width),Math.round(box.height)]});console.log(JSON.stringify(rows.at(-1)));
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
   await p.waitForFunction(()=>window.__doorwayFrames.length>=5);await toggleMotion(p);
   await p.waitForFunction(()=>document.querySelector('#overview [data-exercise-motion]')?.getAttribute('data-motion-state')==='paused');
   assert(!(await canvas.isVisible()));assert(await image.isVisible());const n=await p.evaluate(()=>window.__doorwayFrames.length);await p.waitForTimeout(350);assert.equal(await p.evaluate(()=>window.__doorwayFrames.length),n);
   await toggleMotion(p);await m.scrollIntoViewIfNeeded();await p.waitForFunction(n=>window.__doorwayFrames.length>n,n);
  }else{
   await p.waitForFunction(mode=>{const w=document.querySelector('#overview [data-exercise-motion]');return mode==='reduced'?w?.getAttribute('data-motion-state')==='reduced':['failed','fallback'].includes(w?.getAttribute('data-motion-state'));},mode,{timeout:12000});
   assert(!(await canvas.isVisible()));assert(await image.isVisible());const expected=mode==='source404'?png:asset;
   await p.waitForFunction(expected=>{const i=document.querySelector('#overview [data-exercise-motion] picture img');return i?.complete&&i.naturalWidth>0&&i.currentSrc&&new URL(i.currentSrc).pathname===expected;},expected,{timeout:12000});
   assert.equal(await image.evaluate(i=>new URL(i.currentSrc).pathname),expected);assert.equal(await p.evaluate(()=>window.__doorwayFrames.length),0);
  }
  assert.deepEqual(errors,[]);rows.push({engine,width:375,locale,surface:'detail',case:mode});console.log(JSON.stringify(rows.at(-1)));
 }finally{await c.close();}
}
async function offscreen(b,engine,origin,locale){
 const {p,c,errors}=await setup(b,origin,390,locale,'normal');try{
  const {m,canvas,image}=await mount(p,origin,'catalog',locale);await p.waitForFunction(()=>window.__doorwayFrames.length>=5);
  await p.evaluate(()=>window.scrollTo(0,0));
  await p.waitForFunction(id=>{const target=[...document.querySelectorAll('article')].find(a=>a.querySelector('a[href^="/exercise/'+id+'"]'));const w=target?.querySelector('[data-exercise-motion]'),cv=w?.querySelector('canvas');const r=w?.getBoundingClientRect();return r&&(r.bottom<=0||r.top>=innerHeight)&&cv?.width===1&&!['playing','held'].includes(w.getAttribute('data-motion-state'));},id,{timeout:12000});
  assert(!(await canvas.isVisible()));assert(await image.isVisible());const n=await p.evaluate(()=>window.__doorwayFrames.length);await p.waitForTimeout(400);assert.equal(await p.evaluate(()=>window.__doorwayFrames.length),n);
  // Existing finite-motion lifecycle deliberately does not loop or
  // auto-reenter after interruption; it shows the approved original.
  await m.scrollIntoViewIfNeeded();await p.waitForTimeout(600);assert.equal(await p.evaluate(()=>window.__doorwayFrames.length),n);assert(await image.isVisible());assert(!(await canvas.isVisible()));
  // A fresh view starts the finite entry again. Completed/held catalogue
  // cards also release their canvas when they leave the viewport.
  const fresh=await mount(p,origin,'catalog',locale);
  await p.waitForFunction(()=>document.querySelector('article:has(a[href^="/exercise/pec-doorway-stretch"]) [data-exercise-motion]')?.getAttribute('data-motion-state')==='held',{},{timeout:12000});
  assert.equal(await p.evaluate(()=>window.__doorwayFrames.length),28);
  await p.evaluate(()=>window.scrollTo(0,0));
  await p.waitForFunction(()=>{const w=document.querySelector('article:has(a[href^="/exercise/pec-doorway-stretch"]) [data-exercise-motion]');return w?.getAttribute('data-motion-state')==='fallback'&&w.querySelector('canvas')?.width===1;},{},{timeout:12000});
  await fresh.m.scrollIntoViewIfNeeded();await p.waitForTimeout(600);assert.equal(await p.evaluate(()=>window.__doorwayFrames.length),28);assert(await fresh.image.isVisible());
  await mount(p,origin,'detail',locale);await p.waitForFunction(()=>window.__doorwayFrames.length>=5,{},{timeout:12000});
  assert.deepEqual(errors,[]);rows.push({engine,width:390,locale,surface:'catalog',case:'finite interrupted/held offscreen release, original on re-entry, fresh view restarts'});console.log(JSON.stringify(rows.at(-1)));
 }finally{await c.close();}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{await Promise.all([['chromium',chromium],['webkit',webkit]].map(async([name,e])=>{const b=await e.launch();try{await geometry(b,name,origin);if(!process.env.QA_GEOMETRY_ONLY){for(const w of [320,375,390])for(const locale of ['zh-TW','en'])for(const surface of ['catalog','search','detail'])await live(b,name,origin,w,locale,surface);for(const locale of ['zh-TW','en']){for(const mode of ['normal','reduced','source404','renderer404'])await fallback(b,name,origin,mode,locale);await offscreen(b,name,origin,locale);}}}finally{await b.close();}}));assert.equal(rows.length,process.env.QA_GEOMETRY_ONLY?2:58);}finally{server.close();}if(process.env.QA_RESULT)fs.writeFileSync(process.env.QA_RESULT,JSON.stringify(rows,null,2));console.log('PASS',rows.length);
})().catch(e=>{console.error(e);if(process.env.QA_RESULT)fs.writeFileSync(process.env.QA_RESULT,JSON.stringify(rows,null,2));process.exitCode=1;});
