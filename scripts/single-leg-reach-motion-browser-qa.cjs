// Build first: npm run build. Native browser evidence uses synthetic storage only.
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.QA_DIST||path.join(__dirname,'../dist'),id='ankle-single-leg-reach';
const asset='/exercise-visuals/detail/'+id+'/breathing-style-v2.webp',png='/exercise-visuals/movements/'+id+'.png';
const mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname;try{res.setHeader('Content-Type',mime[path.extname(p)]||'text/html');res.setHeader('Cache-Control','no-store');res.end(fs.readFileSync(path.join(root,path.extname(p)?p:'index.html')))}catch{res.writeHead(404);res.end()}});
const rows=[];
const ROIS={head:[187,42,68,78],torso:[162,119,95,103],chair:[43,230,110,205],fixedHand:[122,211,34,43],stance:[176,280,43,109],plantedSole:[179,390,65,56],freeHand:[288,239,18,25],floor:[20,441,390,33]};
function fixture({origin,locale,id,rois}){
 if(location.origin!==origin)return;
 localStorage.setItem('rehab.language.v1',locale);localStorage.setItem('rehab.onboardingSeen.v1','true');
 window.__reachFrames=[];
 const reset=CanvasRenderingContext2D.prototype.resetTransform;
 const hash=(g,x,y,w,h)=>{const d=g.getImageData(x,y,w,h).data;let v=2166136261;for(let i=0;i<d.length;i++)v=Math.imul(v^d[i],16777619);return v>>>0};
 CanvasRenderingContext2D.prototype.resetTransform=function(){
  const r=reset.call(this),m=this.canvas.closest('[data-exercise-motion]'),article=m?.closest('article');
  const selected=location.pathname==='/exercise/'+id&&m?.closest('#overview')||article?.querySelector('a[href^="/exercise/'+id+'"]');
  if(selected&&this.canvas.width===414&&this.canvas.height===475){
   const frames=window.__reachFrames;if(frames.length<240)frames.push([hash(this,215,225,145,163),...Object.values(rois).map(roi=>hash(this,...roi))]);
  }return r;
 };
}
async function setup(b,origin,width,locale,mode){
 const c=await b.newContext({viewport:{width,height:844},locale,reducedMotion:mode==='reduced'?'reduce':'no-preference',serviceWorkers:'block'});
 const errors=[];await c.addInitScript(fixture,{origin,locale,id,rois:ROIS});
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();if(mode==='source404'&&u.pathname===asset)return r.fulfill({status:404,body:'missing'});if(mode==='renderer404'&&u.pathname.includes('singleLegReachMotionRenderer')&&u.pathname.endsWith('.js'))return r.fulfill({status:404,body:'missing'});return r.continue()});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));return {p,c,errors};
}
async function mount(p,origin,surface,locale){
 await p.goto(origin+(surface==='catalog'?'/exercises?mode=all&bodyArea=all':'/exercise/'+id),{waitUntil:'domcontentloaded'});
 const active=await p.locator('.app-language-switch [role="group"] button[aria-pressed="true"]').innerText();
 assert.equal(active.trim(),locale==='en'?'EN':'TW','unexpected active UI language');
 const target=surface==='catalog'?p.locator('article').filter({has:p.locator('a[href^="/exercise/'+id+'"]')}).first():p.locator('#overview');
 const m=target.locator('[data-exercise-motion]');await m.scrollIntoViewIfNeeded();return {m,canvas:m.locator('canvas'),image:m.locator('picture img').first()};
}
async function live(b,engine,origin,width,locale,surface){
 const {p,c,errors}=await setup(b,origin,width,locale,'normal');try{
  const {m,canvas}=await mount(p,origin,surface,locale);
  await p.waitForFunction(()=>window.__reachFrames.length>=121,{},{timeout:30000});
  const frames=await p.evaluate(()=>window.__reachFrames.slice(0,121));
  assert.equal(frames.length,121);
  for(let i=1;i<frames[0].length;i++)assert.equal(new Set(frames.map(f=>f[i])).size,1,'contact region changed');
  assert(new Set(frames.slice(0,40).map(f=>f[0])).size>=20);
  for(let i=0;i<121;i++)assert.deepEqual(frames[i],frames[i%40],'exact deterministic 3-cycle pixel sequence');
  assert.equal(await m.getAttribute('data-motion-state'),'playing');
  const box=await canvas.boundingBox();assert(box.width<=width+1&&box.height>0);
  const contentWidth=Math.min(box.width,box.height*414/475);
  assert(contentWidth*55/414>=15,'forward reach visually legible on narrow card');
  assert(!(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth)));assert.deepEqual(errors,[]);
  const logs=await p.evaluate(()=>[localStorage.getItem('rehab.trainingLogs.v2'),localStorage.getItem('rehab.manualWorkouts.v1')]);assert(logs.every(x=>x===null||x==='[]'));
  rows.push({engine,width,locale,surface,case:'3 exact cycles',draws:frames.length,unique:new Set(frames.slice(0,40).map(f=>f[0])).size,contacts:Object.keys(ROIS).length,view:[Math.round(box.width),Math.round(box.height)],contentWidth:Math.round(contentWidth),physicalReachChangeCssPx:Number((contentWidth*55/414).toFixed(2))});console.log(JSON.stringify(rows.at(-1)));
 }finally{await c.close()}
}
async function toggleMotion(p){
 const trigger=p.locator('button[data-motion-more-trigger]');
 const control=p.locator('#mobile-more-nav button[data-motion-page-control]');
 if(!(await control.isVisible()))await trigger.click();
 await control.click();
 if(await control.isVisible())await trigger.click();
}
async function fallback(b,engine,origin,mode,locale){
 const {p,c,errors}=await setup(b,origin,375,locale,mode);try{
  const {m,canvas,image}=await mount(p,origin,mode==='offscreen'?'catalog':'detail',locale);
  if(mode==='controls'){
   await p.waitForFunction(()=>window.__reachFrames.length>=5);
   await toggleMotion(p);
   await p.waitForFunction(()=>document.querySelector('#overview [data-exercise-motion]')?.getAttribute('data-motion-state')==='paused');
   assert(!(await canvas.isVisible()));assert(await image.isVisible());
   const n=await p.evaluate(()=>window.__reachFrames.length);
   await p.waitForTimeout(350);assert.equal(await p.evaluate(()=>window.__reachFrames.length),n);
   await toggleMotion(p);await m.scrollIntoViewIfNeeded();
   await p.waitForFunction(n=>window.__reachFrames.length>n,n,{timeout:16000});
   assert.equal(await m.getAttribute('data-motion-state'),'playing');
  }else if(mode==='offscreen'){
   await p.waitForFunction(()=>window.__reachFrames.length>=5);
   await p.evaluate(()=>window.scrollTo(0,0));
   await p.waitForFunction(({id,mode})=>{const m=[...document.querySelectorAll('article')].find(a=>a.querySelector('a[href^="/exercise/'+id+'"]'))?.querySelector('[data-exercise-motion]');return m?.getAttribute('data-motion-state')==='fallback'},{id,mode});
   assert(!(await canvas.isVisible()));assert(await image.isVisible());const n=await p.evaluate(()=>window.__reachFrames.length);await p.waitForTimeout(350);assert.equal(await p.evaluate(()=>window.__reachFrames.length),n);
   await m.scrollIntoViewIfNeeded();await p.waitForFunction(n=>window.__reachFrames.length>n,n,{timeout:16000});
  }else{
   await p.waitForFunction(mode=>{const w=document.querySelector('#overview [data-exercise-motion]');return mode==='reduced'?w?.getAttribute('data-motion-state')==='reduced':['failed','fallback'].includes(w?.getAttribute('data-motion-state'))},mode,{timeout:12000});
   assert(!(await canvas.isVisible()));assert(await image.isVisible());const expected=mode==='source404'?png:asset;await p.waitForFunction(expected=>{const i=document.querySelector('#overview [data-exercise-motion] picture img');return i?.complete&&i.naturalWidth>0&&i.currentSrc&&new URL(i.currentSrc).pathname===expected},expected,{timeout:12000});const actual=await image.evaluate(i=>new URL(i.currentSrc).pathname);assert.equal(actual,expected);assert.equal(await p.evaluate(()=>window.__reachFrames.length),0);
  }
  assert.deepEqual(errors,[]);rows.push({engine,width:375,locale,surface:mode==='offscreen'?'catalog':'detail',case:mode});console.log(JSON.stringify(rows.at(-1)));
 }finally{await c.close()}
}
async function geometry(b,engine,origin){
 const c=await b.newContext({viewport:{width:375,height:844},serviceWorkers:'block'});try{
  await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const p=await c.newPage();await p.goto(origin,{waitUntil:'domcontentloaded'});
  const module='/assets/'+fs.readdirSync(path.join(root,'assets')).find(n=>n.startsWith('singleLegReachMotionRenderer-')&&n.endsWith('.js'));
  const evidence=await p.evaluate(async({module,asset,rois})=>{
   const {createSingleLegReachMotionRenderer}=await import(module);const img=new Image();img.src=asset;await img.decode();
   const w=414,h=475,canvas=document.createElement('canvas'),source=document.createElement('canvas');canvas.width=source.width=w;canvas.height=source.height=h;
   const g=canvas.getContext('2d',{willReadFrequently:true}),sg=source.getContext('2d',{willReadFrequently:true});
   sg.drawImage(img,0,0,827,951,0,0,w,h);const neutral=sg.getImageData(0,0,w,h).data;
   sg.clearRect(0,0,w,h);sg.drawImage(img,827,0,827,951,0,0,w,h);const authored=sg.getImageData(0,0,w,h).data;
   const hash=(d,x,y,width,height)=>{let v=2166136261;for(let a=y;a<y+height;a++)for(let b=x;b<x+width;b++)for(let k=0;k<4;k++)v=Math.imul(v^d[(a*w+b)*4+k],16777619);return v>>>0};
   const edges=d=>{let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;for(let y=345;y<389;y++)for(let x=244;x<362;x++){const i=(y*w+x)*4;if(Math.min(d[i],d[i+1],d[i+2])<145){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)}}return [minX,maxX,minY,maxY]};
   // Inspect connected external silhouette of the full upper body, excluding
   // far wall lines and floor; dark interior creases are not exterior defects.
   const detached=(d,threshold=215)=>{
    const cw=200,ch=200,ox=162,oy=217,mask=new Uint8Array(cw*ch),out=new Uint8Array(cw*ch),edge=[];
    for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){const i=((oy+y)*w+ox+x)*4;mask[y*cw+x]=Number(Math.min(d[i],d[i+1],d[i+2])<threshold)}
    for(let i=0;i<mask.length;i++)if((i<cw||i>=cw*(ch-1)||i%cw===0||i%cw===cw-1)&&!mask[i]){out[i]=1;edge.push(i)}
    for(let n=0;n<edge.length;n++){const a=edge[n],x=a%cw,y=Math.floor(a/cw);for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){const u=x+dx,v=y+dy,j=u+v*cw;if(u>=0&&u<cw&&v>=0&&v<ch&&!mask[j]&&!out[j]){out[j]=1;edge.push(j)}}}
    const parts=[];for(let i=0;i<mask.length;i++){if(!mask[i])continue;const q=[i];mask[i]=0;for(let n=0;n<q.length;n++){const a=q[n],x=a%cw,y=Math.floor(a/cw);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const u=x+dx,v=y+dy,j=u+v*cw;if(u>=0&&u<cw&&v>=0&&v<ch&&mask[j]){mask[j]=0;q.push(j)}}}if(q.some(a=>{const x=a%cw,y=Math.floor(a/cw);return [[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>x+dx>=0&&x+dx<cw&&y+dy>=0&&y+dy<ch&&out[x+dx+(y+dy)*cw])}))parts.push(q.length)}
    return parts.sort((a,b)=>b-a);
   };
   // The exterior mask includes actual light foreground, but excludes this
   // original image's blank background. Corrected index uses local x/y once.
   const backgroundThreshold=215,sourceBackground=[[10, 20], [400, 20]].map(([x,y])=>Math.min(neutral[(y*w+x)*4],neutral[(y*w+x)*4+1],neutral[(y*w+x)*4+2]));
   // Negative control: a light 20×20 hollow ring encloses one spot. The
   // exterior flood must ignore that interior spot and detect two independent
   // light foreground pixels outside the ring (not a dark-only test).
   const probe=new Uint8ClampedArray(w*h*4).fill(255),paint=(x,y)=>{const i=(y*w+x)*4;probe[i]=235;probe[i+1]=210;probe[i+2]=backgroundThreshold-10;probe[i+3]=255;};
   for(let y=237;y<257;y++)for(let x=182;x<202;x++)if(x<184||x>=200||y<239||y>=255)paint(x,y);
   paint(191,246);const enclosedControl=detached(probe);paint(212,267);paint(213,267);const detachedControl=detached(probe);
   // Attached silhouette faults are invisible to a detached-component test.
   // Hip: last consecutive foreground pixel before the background/free arm.
   // Knee: first moving-leg foreground after the independent stance edge.
   const isInk=(d,x,y)=>{const i=(y*w+x)*4;return Math.min(d[i],d[i+1],d[i+2])<200};
   const hipEdge=d=>Array.from({length:15},(_,i)=>{const y=229+i;let x=215;while(x<270&&isInk(d,x,y))x++;return x-1});
   const hipDrop=e=>Math.max(0,...e.slice(1).map((x,i)=>e[i]-x));
   const innerKnee=d=>Array.from({length:42},(_,i)=>{const y=291+i;let x=228;while(x<310&&!isInk(d,x,y))x++;return x});
   const sourceKnee=innerKnee(authored);
   const authoredHip=hipEdge(authored),neutralHip=hipEdge(neutral);
   const hipProbe=authored.slice();for(let x=authoredHip[1]+1;x<=authoredHip[1]+5;x++){const i=(230*w+x)*4;hipProbe[i]=hipProbe[i+1]=hipProbe[i+2]=40;}
   const kneeProbe=authored.slice();for(let x=sourceKnee[27];x<sourceKnee[27]+4;x++){const i=(318*w+x)*4;kneeProbe[i]=kneeProbe[i+1]=kneeProbe[i+2]=250;}
   const kneeError=d=>Math.max(...innerKnee(d).map((x,i)=>Math.abs(x-sourceKnee[i])));
   const attachedControls={hip:hipDrop(hipEdge(hipProbe)),knee:kneeError(kneeProbe)};
   const joinGap=d=>{let n=0;for(let y=265;y<=281;y++)for(let x=222;x<=229;x++)if(!isInk(d,x,y)&&isInk(neutral,x,y)&&isInk(authored,x,y)&&[1,2].some(k=>isInk(d,x-k,y))&&[1,2].some(k=>isInk(d,x+k,y)))n++;return n};
   const createStart=performance.now(),renderer=await createSingleLegReachMotionRenderer(canvas,img),createMs=performance.now()-createStart;
   const sourceContacts=Object.fromEntries(Object.entries(rois).map(([k,v])=>[k,hash(neutral,...v)]));
   const sourceEdges=edges(neutral),authoredEdges=edges(authored),frames=[];
   for(let frame=0;frame<40;frame++){
    const ts=performance.now();await renderer.prepare(frame);renderer.draw(frame);const renderMs=performance.now()-ts;
    const d=g.getImageData(0,0,w,h).data;let changed=0,outsideDiff=0,nonOpaque=0;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;const different=d[i]!==neutral[i]||d[i+1]!==neutral[i+1]||d[i+2]!==neutral[i+2]||d[i+3]!==neutral[i+3];if(d[i+3]!==255)nonOpaque++;if(different){changed++;if(x<215||x>=360||y<225||y>=388)outsideDiff++}}
    const contours=detached(d),darkContours=detached(d,170);
    frames.push({frame,renderMs,contacts:Object.fromEntries(Object.entries(rois).map(([k,v])=>[k,hash(d,...v)])),edges:edges(d),hipDrop:hipDrop(hipEdge(d)),hipEdge:hipEdge(d),innerKnee:innerKnee(d),kneeError:kneeError(d),joinGap:joinGap(d),changed,outsideDiff,nonOpaque,full:hash(d,0,0,w,h),largest:contours[0],detached:contours.slice(1),darkDetached:darkContours.slice(1)});
   }
   return {createMs,sourceContacts,sourceEdges,authoredEdges,sourceBackground,backgroundThreshold,enclosedControl,detachedControl,attachedControls,neutralHip,authoredHip,sourceKnee,frames};
  },{module,asset,rois:ROIS});
  assert(evidence.sourceBackground.every(v=>v>evidence.backgroundThreshold+5),'foreground threshold must exclude the exact source background');
  assert.deepEqual(evidence.enclosedControl,[144]);assert.deepEqual(evidence.detachedControl,[144,2]);assert.notDeepEqual(evidence.enclosedControl,evidence.detachedControl);
  const frames=evidence.frames;assert.equal(frames.length,40);assert.equal(frames[0].changed,0,'neutral must be exact decoded source');
  for(const f of frames){assert.equal(f.outsideDiff,0);assert.equal(f.nonOpaque,0);assert.deepEqual(f.contacts,evidence.sourceContacts);assert(f.largest>5000);assert.deepEqual(f.detached,frames[0].detached,'no new detached contour at frame '+f.frame);assert.deepEqual(f.darkDetached,frames[0].darkDetached,'dark-only contour diagnostic changed');if(f.frame>20)assert.equal(f.full,frames[40-f.frame].full)}
  assert.equal(new Set(frames.map(f=>f.full)).size,21);
  assert(evidence.attachedControls.hip>=4&&evidence.attachedControls.knee>=4,'attached spur/notch negative controls must be detected');
  const maxHipDrop=Math.max(...frames.map(f=>f.hipDrop)),terminalKneeError=frames[20].kneeError,maxJoinGap=Math.max(...frames.map(f=>f.joinGap));
  console.log(engine,'attached contour evidence',JSON.stringify({maxHipDrop,terminalKneeError,maxJoinGap,controls:evidence.attachedControls}));
  assert(maxHipDrop<=1,'hip attached spur: downward edge reversal '+maxHipDrop);
  assert(terminalKneeError<=1,'end-pose inner knee contour clipped by '+terminalKneeError+'px');
  assert(maxJoinGap===0,'new aperture in registered garment join: '+maxJoinGap);
  const endpointError=Math.max(...frames[20].edges.map((v,i)=>Math.abs(v-evidence.authoredEdges[i])));
  const reachChange=frames[20].edges[1]-evidence.sourceEdges[1],sourceReachChange=evidence.authoredEdges[1]-evidence.sourceEdges[1];
  for(let f=1;f<=20;f++){const advance=frames[f].edges[1]-frames[f-1].edges[1];assert(advance>=0&&advance<=5,'forward shoe trajectory must not jump or reverse before terminal pose');assert(frames[f].edges[3]<390,'moving shoe must remain above planted sole and floor as authored');}
  assert(endpointError<=3);assert(reachChange>=50&&Math.abs(reachChange-sourceReachChange)<=2,'forward shoe extension must match authored source');
  rows.push({engine,case:'40-frame source contact and reach contour',endpointError,reachChange,sourceReachChange,createMs:evidence.createMs,foregroundThreshold:evidence.backgroundThreshold,sourceBackground:evidence.sourceBackground,negativeControl:{enclosed:evidence.enclosedControl,detach:evidence.detachedControl,attached:evidence.attachedControls},maxHipDrop,terminalKneeError,maxJoinGap,frames});
  console.log(engine,'40-frame exact contact + exterior contour PASS',JSON.stringify({endpointError,reachChange,sourceReachChange,createMs:evidence.createMs,maxRenderMs:Math.max(...frames.map(f=>f.renderMs)),maxDetached:Math.max(...frames.map(f=>f.detached[0]||0))}));
 }finally{await c.close()}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{await Promise.all([['chromium',chromium],['webkit',webkit]].map(async([name,engine])=>{const b=await engine.launch();try{await geometry(b,name,origin);if(process.env.QA_GEOMETRY_ONLY!=='1'){for(const width of [320,375,390])for(const locale of ['zh-TW','en'])for(const surface of ['catalog','detail'])await live(b,name,origin,width,locale,surface);for(const locale of ['zh-TW','en'])for(const mode of ['controls','reduced','source404','renderer404','offscreen'])await fallback(b,name,origin,mode,locale)}}finally{await b.close()}}));assert.equal(rows.length,process.env.QA_GEOMETRY_ONLY==='1'?2:46);if(process.env.QA_RESULT)fs.writeFileSync(process.env.QA_RESULT,JSON.stringify(rows,null,2));console.log('PASS',rows.length)}finally{server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
