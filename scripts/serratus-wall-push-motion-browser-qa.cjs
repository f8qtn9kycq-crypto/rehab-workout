// Build first: npm run build. Native browser evidence uses synthetic storage only.
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.QA_DIST||path.join(__dirname,'../dist'),id='shoulder-neck-serratus-wall-push';
const asset='/exercise-visuals/detail/'+id+'/breathing-style-v2.webp',png='/exercise-visuals/movements/'+id+'.png';
const mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname;try{res.setHeader('Content-Type',mime[path.extname(p)]||'text/html');res.setHeader('Cache-Control','no-store');res.end(fs.readFileSync(path.join(root,path.extname(p)?p:'index.html')))}catch{res.writeHead(404);res.end()}});
const rows=[];
const ROIS={head:[132,12,63,77],farPalm:[219,84,29,37],nearPalm:[298,83,32,55],feet:[125,400,105,66],waist:[127,210,82,30],leftWall:[96,10,6,385],rightWall:[360,0,10,440],floor:[20,430,90,42]};
function fixture({origin,locale,id,rois}){
 if(location.origin!==origin)return;
 localStorage.setItem('rehab.language.v1',locale);localStorage.setItem('rehab.onboardingSeen.v1','true');
 window.__serratusFrames=[];
 const reset=CanvasRenderingContext2D.prototype.resetTransform;
 const hash=(g,x,y,w,h)=>{const d=g.getImageData(x,y,w,h).data;let v=2166136261;for(let i=0;i<d.length;i++)v=Math.imul(v^d[i],16777619);return v>>>0};
 CanvasRenderingContext2D.prototype.resetTransform=function(){
  const r=reset.call(this),m=this.canvas.closest('[data-exercise-motion]'),article=m?.closest('article');
  const selected=location.pathname==='/exercise/'+id&&m?.closest('#overview')||article?.querySelector('a[href^="/exercise/'+id+'"]');
  if(selected&&this.canvas.width===414&&this.canvas.height===475){
   const frames=window.__serratusFrames;if(frames.length<240)frames.push([hash(this,105,90,146,118),...Object.values(rois).map(roi=>hash(this,...roi))]);
  }return r;
 };
}
async function setup(b,origin,width,locale,mode){
 const c=await b.newContext({viewport:{width,height:844},locale,reducedMotion:mode==='reduced'?'reduce':'no-preference',serviceWorkers:'block'});
 const errors=[];await c.addInitScript(fixture,{origin,locale,id,rois:ROIS});
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();if(mode==='source404'&&u.pathname===asset)return r.fulfill({status:404,body:'missing'});if(mode==='renderer404'&&u.pathname.includes('serratusWallPushRenderer')&&u.pathname.endsWith('.js'))return r.fulfill({status:404,body:'missing'});return r.continue()});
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
  await p.waitForFunction(()=>window.__serratusFrames.length>=121,{},{timeout:30000});
  const frames=await p.evaluate(()=>window.__serratusFrames.slice(0,121));
  assert.equal(frames.length,121);
  for(let i=1;i<frames[0].length;i++)assert.equal(new Set(frames.map(f=>f[i])).size,1,'contact region changed');
  assert(new Set(frames.slice(0,40).map(f=>f[0])).size>=20);
  for(let i=0;i<121;i++)assert.deepEqual(frames[i],frames[i%40],'exact deterministic 3-cycle pixel sequence');
  assert.equal(await m.getAttribute('data-motion-state'),'playing');
  const box=await canvas.boundingBox();assert(box.width<=width+1&&box.height>0);
  const contentWidth=Math.min(box.width,box.height*414/475);
  assert(contentWidth>0,'visible motion surface has positive content width');
  assert(!(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth)));assert.deepEqual(errors,[]);
  const logs=await p.evaluate(()=>[localStorage.getItem('rehab.trainingLogs.v2'),localStorage.getItem('rehab.manualWorkouts.v1')]);assert(logs.every(x=>x===null||x==='[]'));
  rows.push({engine,width,locale,surface,case:'3 exact cycles',draws:frames.length,unique:new Set(frames.slice(0,40).map(f=>f[0])).size,contacts:Object.keys(ROIS).length,view:[Math.round(box.width),Math.round(box.height)],contentWidth:Math.round(contentWidth),physicalWidthChangeCssPx:Number((contentWidth*8/414).toFixed(2))});console.log(JSON.stringify(rows.at(-1)));
 }finally{await c.close()}
}
async function toggleMotion(p){
 const more=p.locator('button[data-motion-more-trigger]');
 if(await more.count()){
  const control=p.locator('#mobile-more-nav button[data-motion-page-control]');
  if(!(await control.isVisible()))await more.click();
  await control.click();if(await control.isVisible())await more.click();
 }else{
  const options=p.locator('details[data-motion-options]');
  await options.locator('summary').click();await options.locator('button[data-motion-page-control]').click();
 }
}
async function fallback(b,engine,origin,mode){
 const {p,c,errors}=await setup(b,origin,375,'zh-TW',mode);try{
  const {m,canvas,image}=await mount(p,origin,mode==='offscreen'?'catalog':'detail');
  if(mode==='normal'||mode==='offscreen'){
   await p.waitForFunction(()=>window.__serratusFrames.length>=5);
   if(mode==='normal')await toggleMotion(p);
   else await p.evaluate(()=>window.scrollTo(0,0));
   await p.waitForFunction(({id,mode})=>{const m=mode==='normal'?document.querySelector('#overview [data-exercise-motion]'):[...document.querySelectorAll('article')].find(a=>a.querySelector('a[href^="/exercise/'+id+'"]'))?.querySelector('[data-exercise-motion]');return m?.getAttribute('data-motion-state')===(mode==='normal'?'paused':'fallback')},{id,mode});
   assert(!(await canvas.isVisible()));assert(await image.isVisible());const n=await p.evaluate(()=>window.__serratusFrames.length);await p.waitForTimeout(350);assert.equal(await p.evaluate(()=>window.__serratusFrames.length),n);
   if(mode==='normal')await toggleMotion(p);
   await m.scrollIntoViewIfNeeded();await p.waitForFunction(n=>window.__serratusFrames.length>n,n,{timeout:16000});
  }else{
   await p.waitForFunction(mode=>{const w=document.querySelector('#overview [data-exercise-motion]');return mode==='reduced'?w?.getAttribute('data-motion-state')==='reduced':['failed','fallback'].includes(w?.getAttribute('data-motion-state'))},mode,{timeout:12000});
   assert(!(await canvas.isVisible()));assert(await image.isVisible());const expected=mode==='source404'?png:asset;await p.waitForFunction(expected=>{const i=document.querySelector('#overview [data-exercise-motion] picture img');return i?.complete&&i.naturalWidth>0&&i.currentSrc&&new URL(i.currentSrc).pathname===expected},expected,{timeout:12000});const actual=await image.evaluate(i=>new URL(i.currentSrc).pathname);assert.equal(actual,expected);assert.equal(await p.evaluate(()=>window.__serratusFrames.length),0);
  }
  assert.deepEqual(errors,[]);rows.push({engine,width:375,locale:'zh-TW',surface:mode==='offscreen'?'catalog':'detail',case:mode});console.log(JSON.stringify(rows.at(-1)));
 }finally{await c.close()}
}
async function geometry(b,engine,origin){
 const c=await b.newContext({viewport:{width:375,height:844},serviceWorkers:'block'});try{
  await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const p=await c.newPage();await p.goto(origin,{waitUntil:'domcontentloaded'});
  const module='/assets/'+fs.readdirSync(path.join(root,'assets')).find(n=>n.startsWith('serratusWallPushRenderer-')&&n.endsWith('.js'));
  const evidence=await p.evaluate(async({module,asset,rois})=>{
   const {createSerratusWallPushRenderer}=await import(module);const img=new Image();img.src=asset;await img.decode();
   const w=414,h=475,canvas=document.createElement('canvas'),source=document.createElement('canvas');canvas.width=source.width=w;canvas.height=source.height=h;
   const g=canvas.getContext('2d',{willReadFrequently:true}),sg=source.getContext('2d',{willReadFrequently:true});
   sg.drawImage(img,0,0,827,951,0,0,w,h);const neutral=sg.getImageData(0,0,w,h).data;
   sg.clearRect(0,0,w,h);sg.drawImage(img,827,0,827,951,0,0,w,h);const authored=sg.getImageData(0,0,w,h).data;
   const hash=(d,x,y,width,height)=>{let v=2166136261;for(let a=y;a<y+height;a++)for(let b=x;b<x+width;b++)for(let k=0;k<4;k++)v=Math.imul(v^d[(a*w+b)*4+k],16777619);return v>>>0};
   const green=(r,g,b)=>g>r+4&&r>b-6&&r>100&&r<205&&g<215;
   const edges=d=>[120,125,130,135,137,140,145,150,155,160,170,180,190].map(y=>{const xs=[];for(let x=104;x<240;x++){const i=(y*w+x)*4;if(green(d[i],d[i+1],d[i+2]))xs.push(x)}return [Math.min(...xs),Math.max(...xs)]});
   // Inspect connected external silhouette of the full upper body, excluding
   // far wall lines and floor; dark interior creases are not exterior defects.
   const detached=(d,threshold=185)=>{
    const cw=230,ch=200,ox=104,oy=15,mask=new Uint8Array(cw*ch),out=new Uint8Array(cw*ch),edge=[];
    for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){const i=((oy+y)*w+ox+x)*4;mask[y*cw+x]=Number(Math.min(d[i],d[i+1],d[i+2])<threshold)}
    for(let i=0;i<mask.length;i++)if((i<cw||i>=cw*(ch-1)||i%cw===0||i%cw===cw-1)&&!mask[i]){out[i]=1;edge.push(i)}
    for(let n=0;n<edge.length;n++){const a=edge[n],x=a%cw,y=Math.floor(a/cw);for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){const u=x+dx,v=y+dy,j=u+v*cw;if(u>=0&&u<cw&&v>=0&&v<ch&&!mask[j]&&!out[j]){out[j]=1;edge.push(j)}}}
    const parts=[];for(let i=0;i<mask.length;i++){if(!mask[i])continue;const q=[i];mask[i]=0;for(let n=0;n<q.length;n++){const a=q[n],x=a%cw,y=Math.floor(a/cw);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const u=x+dx,v=y+dy,j=u+v*cw;if(u>=0&&u<cw&&v>=0&&v<ch&&mask[j]){mask[j]=0;q.push(j)}}}if(q.some(a=>{const x=a%cw,y=Math.floor(a/cw);return [[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>x+dx>=0&&x+dx<cw&&y+dy>=0&&y+dy<ch&&out[x+dx+(y+dy)*cw])}))parts.push(q.length)}
    return parts.sort((a,b)=>b-a);
   };
   // The exterior mask includes actual light foreground, but excludes this
   // original image's blank background. Corrected index uses local x/y once.
   const backgroundThreshold=185,sourceBackground=[[105, 15], [330, 15], [330, 100], [105, 150], [320, 190]].map(([x,y])=>Math.min(neutral[(y*w+x)*4],neutral[(y*w+x)*4+1],neutral[(y*w+x)*4+2]));
   // Negative control: a light 20×20 hollow ring encloses one spot. The
   // exterior flood must ignore that interior spot and detect two independent
   // light foreground pixels outside the ring (not a dark-only test).
   const probe=new Uint8ClampedArray(w*h*4).fill(255),paint=(x,y)=>{const i=(y*w+x)*4;probe[i]=235;probe[i+1]=210;probe[i+2]=backgroundThreshold-10;probe[i+3]=255;};
   for(let y=35;y<55;y++)for(let x=124;x<144;x++)if(x<126||x>=142||y<37||y>=53)paint(x,y);
   paint(133,44);const enclosedControl=detached(probe);paint(154,65);paint(155,65);const detachedControl=detached(probe);
   const createStart=performance.now(),renderer=await createSerratusWallPushRenderer(canvas,img),createMs=performance.now()-createStart;
   const sourceContacts=Object.fromEntries(Object.entries(rois).map(([k,v])=>[k,hash(neutral,...v)]));
   const sourceEdges=edges(neutral),authoredEdges=edges(authored),frames=[];
   for(let frame=0;frame<40;frame++){
    const ts=performance.now();await renderer.prepare(frame);renderer.draw(frame);const renderMs=performance.now()-ts;
    const d=g.getImageData(0,0,w,h).data;let changed=0,outsideDiff=0,nonOpaque=0;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;const different=d[i]!==neutral[i]||d[i+1]!==neutral[i+1]||d[i+2]!==neutral[i+2]||d[i+3]!==neutral[i+3];if(d[i+3]!==255)nonOpaque++;if(different){changed++;if(x<105||x>=251||y<90||y>=208)outsideDiff++}}
    const contours=detached(d),darkContours=detached(d,170);
    frames.push({frame,renderMs,contacts:Object.fromEntries(Object.entries(rois).map(([k,v])=>[k,hash(d,...v)])),edges:edges(d),changed,outsideDiff,nonOpaque,full:hash(d,0,0,w,h),largest:contours[0],detached:contours.slice(1),darkDetached:darkContours.slice(1)});
   }
   return {createMs,sourceContacts,sourceEdges,authoredEdges,sourceBackground,backgroundThreshold,enclosedControl,detachedControl,frames};
  },{module,asset,rois:ROIS});
  assert(evidence.sourceBackground.every(v=>v>evidence.backgroundThreshold+5),'foreground threshold must exclude the exact source background');
  assert.deepEqual(evidence.enclosedControl,[144]);assert.deepEqual(evidence.detachedControl,[144,2]);assert.notDeepEqual(evidence.enclosedControl,evidence.detachedControl);
  const frames=evidence.frames;assert.equal(frames.length,40);assert.equal(frames[0].changed,0,'neutral must be exact decoded source');
  for(const f of frames){assert.equal(f.outsideDiff,0);assert.equal(f.nonOpaque,0);assert.deepEqual(f.contacts,evidence.sourceContacts);assert(f.largest>5000);assert.deepEqual(f.detached,frames[0].detached,'no new exterior foreground component at frame '+f.frame);assert.deepEqual(f.darkDetached,frames[0].darkDetached,'dark-only contour diagnostic changed');if(f.frame>20)assert.equal(f.full,frames[40-f.frame].full)}
  assert.equal(new Set(frames.map(f=>f.full)).size,21);
  const outerError=Math.max(...frames[20].edges.flatMap((e,i)=>e.map((x,j)=>Math.abs(x-evidence.authoredEdges[i][j]))));
  const widthChange=Math.max(...frames[20].edges.map((e,i)=>(e[1]-e[0])-(evidence.sourceEdges[i][1]-evidence.sourceEdges[i][0])));
  const sourceWidthChange=Math.max(...evidence.authoredEdges.map((e,i)=>(e[1]-e[0])-(evidence.sourceEdges[i][1]-evidence.sourceEdges[i][0])));
  assert(outerError<=2);assert(widthChange>=6&&widthChange<=sourceWidthChange+2,'actual shoulder motion cannot exaggerate approved source');
  rows.push({engine,case:'40-frame source contact and scapular contour',outerError,widthChange,sourceWidthChange,createMs:evidence.createMs,foregroundThreshold:evidence.backgroundThreshold,sourceBackground:evidence.sourceBackground,negativeControl:{enclosed:evidence.enclosedControl,detach:evidence.detachedControl},frames});
  console.log(engine,'40-frame exact contact + exterior contour PASS',JSON.stringify({outerError,widthChange,sourceWidthChange,createMs:evidence.createMs,maxRenderMs:Math.max(...frames.map(f=>f.renderMs)),maxDetached:Math.max(...frames.map(f=>f.detached[0]||0))}));
 }finally{await c.close()}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{await Promise.all([['chromium',chromium],['webkit',webkit]].map(async([name,engine])=>{const b=await engine.launch();try{await geometry(b,name,origin);if(process.env.QA_GEOMETRY_ONLY!=='1'){for(const width of [320,375,390])for(const locale of ['zh-TW','en'])for(const surface of ['catalog','detail'])await live(b,name,origin,width,locale,surface);for(const mode of ['normal','reduced','source404','renderer404','offscreen'])await fallback(b,name,origin,mode)}}finally{await b.close()}}));assert.equal(rows.length,process.env.QA_GEOMETRY_ONLY==='1'?2:36);if(process.env.QA_RESULT)fs.writeFileSync(process.env.QA_RESULT,JSON.stringify(rows,null,2));console.log('PASS',rows.length)}finally{server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
