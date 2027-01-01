// Build first: npm run build. Native browser evidence uses synthetic storage only.
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.QA_DIST||path.join(__dirname,'../dist'),id='catalog-bench-press';
const asset='/exercise-visuals/detail/'+id+'/breathing-style-v2.webp',png='/exercise-visuals/movements/benchPress.png';
const mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname;try{res.setHeader('Content-Type',mime[path.extname(p)]||'text/html');res.setHeader('Cache-Control','no-store');res.end(fs.readFileSync(path.join(root,path.extname(p)?p:'index.html')))}catch{res.writeHead(404);res.end()}});
const rows=[];
const ROIS={head:[25,217,63,66],torso:[160,251,43,57],hips:[205,250,88,80],bench:[25,313,210,108],feet:[230,388,164,59],floor:[10,447,390,25]};
function fixture({origin,locale,id,rois}){
 if(location.origin!==origin)return;
 localStorage.setItem('rehab.language.v1',locale);localStorage.setItem('rehab.onboardingSeen.v1','true');
 window.__benchFrames=[];
 const reset=CanvasRenderingContext2D.prototype.resetTransform;
 const hash=(g,x,y,w,h)=>{const d=g.getImageData(x,y,w,h).data;let v=2166136261;for(let i=0;i<d.length;i++)v=Math.imul(v^d[i],16777619);return v>>>0};
 CanvasRenderingContext2D.prototype.resetTransform=function(){
  const r=reset.call(this),m=this.canvas.closest('[data-exercise-motion]'),article=m?.closest('article');
  const selected=location.pathname==='/exercise/'+id&&m?.closest('#overview')||article?.querySelector('a[href^="/exercise/'+id+'"]');
  if(selected&&this.canvas.width===414&&this.canvas.height===475){
   const frames=window.__benchFrames;if(frames.length<240)frames.push([hash(this,55,96,177,218),...Object.values(rois).map(roi=>hash(this,...roi))]);
  }return r;
 };
}
async function setup(b,origin,width,locale,mode){
 const c=await b.newContext({viewport:{width,height:844},locale,reducedMotion:mode==='reduced'?'reduce':'no-preference',serviceWorkers:'block'});
 const errors=[];await c.addInitScript(fixture,{origin,locale,id,rois:ROIS});
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();if(mode==='source404'&&u.pathname===asset)return r.fulfill({status:404,body:'missing'});if(mode==='renderer404'&&u.pathname.includes('benchPressMotionRenderer')&&u.pathname.endsWith('.js'))return r.fulfill({status:404,body:'missing'});return r.continue()});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));return {p,c,errors};
}
async function mount(p,origin,surface,locale){
 const query=locale==='en'?'Dumbbell bench press':'啞鈴胸推';
 await p.goto(origin+(surface==='search'?'/exercises?view=search&mode=all&bodyArea=all&q='+encodeURIComponent(query):surface==='catalog'?'/exercises?mode=all&bodyArea=all':'/exercise/'+id),{waitUntil:'domcontentloaded'});
 const active=await p.locator('.app-language-switch [role="group"] button[aria-pressed="true"]').innerText();
 assert.equal(active.trim(),locale==='en'?'EN':'TW','unexpected active UI language');
 if(surface==='search')assert.equal(await p.locator('input[type="search"]').inputValue(),query);
 const target=surface!=='detail'?p.locator('article').filter({has:p.locator('a[href^="/exercise/'+id+'"]')}).first():p.locator('#overview');
 const m=target.locator('[data-exercise-motion]');await m.scrollIntoViewIfNeeded();return {m,canvas:m.locator('canvas'),image:m.locator('picture img').first()};
}
async function live(b,engine,origin,width,locale,surface){
 const {p,c,errors}=await setup(b,origin,width,locale,'normal');try{
  const {m,canvas}=await mount(p,origin,surface,locale);
  await p.waitForFunction(()=>window.__benchFrames.length>=121,{},{timeout:30000});
  const frames=await p.evaluate(()=>window.__benchFrames.slice(0,121));
  assert.equal(frames.length,121);
  for(let i=1;i<frames[0].length;i++)assert.equal(new Set(frames.map(f=>f[i])).size,1,'contact region changed');
  assert(new Set(frames.slice(0,40).map(f=>f[0])).size>=20);
  for(let i=0;i<121;i++)assert.deepEqual(frames[i],frames[i%40],'exact deterministic 3-cycle pixel sequence');
  assert.equal(await m.getAttribute('data-motion-state'),'playing');
  const box=await canvas.boundingBox();assert(box.width<=width+1&&box.height>0);
  const contentWidth=Math.min(box.width,box.height*414/475);
  assert(contentWidth*75/414>=15,'press visually legible on narrow card');
  assert(!(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth)));assert.deepEqual(errors,[]);
  const logs=await p.evaluate(()=>[localStorage.getItem('rehab.trainingLogs.v2'),localStorage.getItem('rehab.manualWorkouts.v1')]);assert(logs.every(x=>x===null||x==='[]'));
  rows.push({engine,width,locale,surface,case:'3 exact cycles',draws:frames.length,unique:new Set(frames.slice(0,40).map(f=>f[0])).size,contacts:Object.keys(ROIS).length,view:[Math.round(box.width),Math.round(box.height)],contentWidth:Math.round(contentWidth),minimumPressChangeCssPx:Number((contentWidth*75/414).toFixed(2))});console.log(JSON.stringify(rows.at(-1)));
 }finally{await c.close()}
}
async function toggleMotion(p){
 const trigger=p.locator('button[data-motion-more-trigger]'),control=p.locator('#mobile-more-nav button[data-motion-page-control]');
 if(!(await control.isVisible()))await trigger.click();
 await control.click();
 if(await control.isVisible())await trigger.click();
}
async function fallback(b,engine,origin,mode,locale){
 const {p,c,errors}=await setup(b,origin,375,locale,mode);try{
  const {m,canvas,image}=await mount(p,origin,mode==='offscreen'?'catalog':'detail',locale);
  if(mode==='controls'){
   await p.waitForFunction(()=>window.__benchFrames.length>=5);
   await toggleMotion(p);
   await p.waitForFunction(()=>document.querySelector('#overview [data-exercise-motion]')?.getAttribute('data-motion-state')==='paused');
   assert(!(await canvas.isVisible()));assert(await image.isVisible());
   const n=await p.evaluate(()=>window.__benchFrames.length);
   await p.waitForTimeout(350);assert.equal(await p.evaluate(()=>window.__benchFrames.length),n);
   await toggleMotion(p);await m.scrollIntoViewIfNeeded();
   await p.waitForFunction(n=>window.__benchFrames.length>n,n,{timeout:16000});
   assert.equal(await m.getAttribute('data-motion-state'),'playing');
  }else if(mode==='offscreen'){
   await p.waitForFunction(()=>window.__benchFrames.length>=5);
   await p.evaluate(()=>window.scrollTo(0,0));
   await p.waitForFunction(({id,mode})=>{const m=[...document.querySelectorAll('article')].find(a=>a.querySelector('a[href^="/exercise/'+id+'"]'))?.querySelector('[data-exercise-motion]');return m?.getAttribute('data-motion-state')==='fallback'},{id,mode});
   assert(!(await canvas.isVisible()));assert(await image.isVisible());const n=await p.evaluate(()=>window.__benchFrames.length);await p.waitForTimeout(350);assert.equal(await p.evaluate(()=>window.__benchFrames.length),n);
   await m.scrollIntoViewIfNeeded();await p.waitForFunction(n=>window.__benchFrames.length>n,n,{timeout:16000});
  }else{
   await p.waitForFunction(mode=>{const w=document.querySelector('#overview [data-exercise-motion]');return mode==='reduced'?w?.getAttribute('data-motion-state')==='reduced':['failed','fallback'].includes(w?.getAttribute('data-motion-state'))},mode,{timeout:12000});
   assert(!(await canvas.isVisible()));assert(await image.isVisible());const expected=mode==='source404'?png:asset;await p.waitForFunction(expected=>{const i=document.querySelector('#overview [data-exercise-motion] picture img');return i?.complete&&i.naturalWidth>0&&i.currentSrc&&new URL(i.currentSrc).pathname===expected},expected,{timeout:12000});const actual=await image.evaluate(i=>new URL(i.currentSrc).pathname);assert.equal(actual,expected);assert.equal(await p.evaluate(()=>window.__benchFrames.length),0);
  }
  assert.deepEqual(errors,[]);rows.push({engine,width:375,locale,surface:mode==='offscreen'?'catalog':'detail',case:mode});console.log(JSON.stringify(rows.at(-1)));
 }finally{await c.close()}
}
async function alternate(b,engine,origin,fail,locale){
 const {p,c,errors}=await setup(b,origin,375,locale,'normal');const alternatePath='/exercise-visuals/detail/'+id+'/alternate-angle.webp';let requests=0;
 try{p.on('request',r=>{if(new URL(r.url()).pathname===alternatePath)requests++});if(fail)await c.route('**/alternate-angle.webp',r=>r.fulfill({status:404,body:'missing'}));
  await mount(p,origin,'detail',locale);await p.waitForFunction(()=>window.__benchFrames.length>=5);assert.equal(requests,0);assert.equal(await p.locator('[data-bench-alt-image]').count(),0);const figure=p.locator('[data-bench-angle]');assert.equal(await figure.getAttribute('data-bench-angle'),'default');
  await figure.locator('button').click();
  if(fail){await p.waitForFunction(()=>{const f=document.querySelector('[data-bench-angle]');return f?.getAttribute('data-bench-angle')==='default'&&f.querySelector('p[role=status]')?.className.includes('text-sm')});assert.equal(await p.locator('[data-bench-alt-image]').count(),0);assert(await figure.locator('[data-exercise-motion]').count());}
  else{await p.waitForFunction(()=>document.querySelector('[data-bench-angle]')?.getAttribute('data-bench-angle')==='alternate');const alt=figure.locator('[data-bench-alt-image]');assert(await alt.isVisible());assert(await alt.evaluate(i=>i.complete&&i.naturalWidth===1654&&new URL(i.currentSrc).pathname.endsWith('/alternate-angle.webp')));assert.equal(await figure.locator('[data-exercise-motion]').count(),0,'no hidden motion on alternate');const n=await p.evaluate(()=>window.__benchFrames.length);await p.waitForTimeout(400);assert.equal(await p.evaluate(()=>window.__benchFrames.length),n);await figure.locator('button').click();await p.waitForFunction(n=>window.__benchFrames.length>n,n,{timeout:16000});assert.equal(await figure.getAttribute('data-bench-angle'),'default');assert.equal(await figure.locator('[data-bench-alt-image]').count(),0);}
  assert.equal(requests,1);assert.deepEqual(errors,[]);rows.push({engine,width:375,locale,surface:'detail',case:fail?'alternate404':'alternate static and side resumes'});console.log(JSON.stringify(rows.at(-1)));
 }finally{await c.close()}
}
async function geometry(b,engine,origin){
 const c=await b.newContext({viewport:{width:375,height:844},serviceWorkers:'block'});try{
  await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const p=await c.newPage();await p.goto(origin,{waitUntil:'domcontentloaded'});
  const module='/assets/'+fs.readdirSync(path.join(root,'assets')).find(n=>n.startsWith('benchPressMotionRenderer-')&&n.endsWith('.js'));
  const evidence=await p.evaluate(async({module,asset,rois})=>{
   const {createBenchPressMotionRenderer}=await import(module);const img=new Image();img.src=asset;await img.decode();
   const w=414,h=475,canvas=document.createElement('canvas'),source=document.createElement('canvas');canvas.width=source.width=w;canvas.height=source.height=h;
   const g=canvas.getContext('2d',{willReadFrequently:true}),sg=source.getContext('2d',{willReadFrequently:true});
   sg.drawImage(img,0,0,827,951,0,0,w,h);const neutral=sg.getImageData(0,0,w,h).data;
   sg.clearRect(0,0,w,h);sg.drawImage(img,827,0,827,951,0,0,w,h);const authored=sg.getImageData(0,0,w,h).data;
   const hash=(d,x,y,width,height)=>{let v=2166136261;for(let a=y;a<y+height;a++)for(let b=x;b<x+width;b++)for(let k=0;k<4;k++)v=Math.imul(v^d[(a*w+b)*4+k],16777619);return v>>>0};
   const weight=(d,f,q)=>{const p=(1-Math.cos(2*Math.PI*f/40))/2,theta=q.angle*p,cs=Math.cos(theta),sn=Math.sin(theta),cx=q.pivot[0]+q.shift[0]*p,cy=q.pivot[1]+q.shift[1]*p;let metal=0,skin=0,minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity,plate1=0,plate2=0;
    for(let y=80;y<260;y++)for(let x=65;x<228;x++){const rx=(x+.5)*827/414-.5-cx,ry=(y+.5)*951/475-.5-cy,ax=q.pivot[0]+cs*rx+sn*ry,ay=q.pivot[1]-sn*rx+cs*ry;if(ax<q.bounds[0]||ax>q.bounds[2]||ay<q.bounds[1]||ay>q.bounds[3])continue;const i=(y*w+x)*4,a=d[i],b=d[i+1],c=d[i+2],lo=Math.min(a,b,c),hi=Math.max(a,b,c);if(hi-lo<22&&lo<220){metal++;minX=Math.min(x,minX);maxX=Math.max(x,maxX);minY=Math.min(y,minY);maxY=Math.max(y,maxY);if(ax<q.pivot[0]-16)plate1++;if(ax>q.pivot[0]+14)plate2++;}if(a>b+14&&b>c+10&&a>160)skin++;}
    return {metal,skin,plate1,plate2,minX,maxX,minY,maxY,pivotY:cy*475/951};};
   const near={pivot:[257,438],shift:[-23,-160],angle:-3*Math.PI/180,bounds:[183,400,309,479]},far={pivot:[379,397],shift:[-8,-151],angle:0,bounds:[307,365,431,447]};
   const metrics=(d,f)=>({near:weight(d,f,near),far:weight(d,f,far)});
   // Specific P1 regression: the fixed far shirt edge may not contain a
   // white notch; the near forearm's interior must never carry a second
   // ink contour. Source-derived rails are independent of renderer exports.
   const seam=(d,f)=>{
    const t=(1-Math.cos(2*Math.PI*f/40))/2,lerp=(a,b,p)=>a+(b-a)*p;
    const roots=[[162,235.8],[173,236.8],[181,238],[191,240],[201,242],[210,244]];
    let farHoles=0,nearInteriorInk=0,nearSamples=0,neckPatch=0;
    for(let x=162;x<=210;x++){
     const k=roots.findIndex((q,i)=>i>0&&x<=q[0]),u=roots[k-1],v=roots[k],y0=lerp(u[1],v[1],(x-u[0])/(v[0]-u[0]));
     for(let y=Math.ceil(y0+1.5);y<=246;y++){const i=(y*w+x)*4;if(Math.min(d[i],d[i+1],d[i+2])>225)farHoles++}
    }
    // Three actual forearm cross-sections, not cuff or wrist articulation.
    const A=[[[232,540],[285,570]],[[234,510],[279,515]],[[235,478],[278,478]]];
    const B=[[[211,400],[259,399]],[[217,356],[253,350]],[[218,319],[253,319]]];
    for(let row=0;row<A.length;row++)for(let j=1;j<=9;j++){
     const u=j/10,x=Math.round(lerp(lerp(A[row][0][0],A[row][1][0],u),lerp(B[row][0][0],B[row][1][0],u),t)*414/827),
      y=Math.round(lerp(lerp(A[row][0][1],A[row][1][1],u),lerp(B[row][0][1],B[row][1][1],u),t)*475/951),i=(y*w+x)*4;
     const [r,g,b]=d.subarray(i,i+3);nearSamples++;if(r<170||g<105||b<75||r-g<10)nearInteriorInk++;
    }
    for(let y=263;y<=270;y++)for(let x=90;x<=96;x++){const i=(y*w+x)*4;
     if(neutral[i]>neutral[i+1]+15&&neutral[i+1]>neutral[i+2]+10&&d[i+1]>d[i]+3)neckPatch++;
    }
    return {farHoles,nearInteriorInk,nearSamples,neckPatch};
   };

   const seamNegative=new Uint8ClampedArray(neutral);
   const paintTest=(x,y,r,g,b)=>{const i=(y*w+x)*4;seamNegative.set([r,g,b,255],i)};
   paintTest(170,240,255,255,255);paintTest(128,256,20,20,20);
   const beforeSeam=seam(neutral,0);
   let injectedNeck=false;
   for(let y=263;y<=270&&!injectedNeck;y++)for(let x=90;x<=96;x++){const i=(y*w+x)*4;if(neutral[i]>neutral[i+1]+15&&neutral[i+1]>neutral[i+2]+10){paintTest(x,y,145,165,146);injectedNeck=true;break}}
   const afterSeam=seam(seamNegative,0);
   // Inspect connected external silhouette of the full upper body, excluding
   // far wall lines and floor; dark interior creases are not exterior defects.
   const detached=d=>{
    const cw=200,ch=230,ox=45,oy=91,mask=new Uint8Array(cw*ch),out=new Uint8Array(cw*ch),edge=[];
    for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){const i=((oy+y)*w+ox+x)*4;mask[y*cw+x]=Number(Math.min(d[i],d[i+1],d[i+2])<230)}
    for(let i=0;i<mask.length;i++)if((i<cw||i>=cw*(ch-1)||i%cw===0||i%cw===cw-1)&&!mask[i]){out[i]=1;edge.push(i)}
    for(let n=0;n<edge.length;n++){const a=edge[n],x=a%cw,y=Math.floor(a/cw);for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){const u=x+dx,v=y+dy,j=u+v*cw;if(u>=0&&u<cw&&v>=0&&v<ch&&!mask[j]&&!out[j]){out[j]=1;edge.push(j)}}}
    const parts=[];for(let i=0;i<mask.length;i++){if(!mask[i])continue;const q=[i];mask[i]=0;for(let n=0;n<q.length;n++){const a=q[n],x=a%cw,y=Math.floor(a/cw);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const u=x+dx,v=y+dy,j=u+v*cw;if(u>=0&&u<cw&&v>=0&&v<ch&&mask[j]){mask[j]=0;q.push(j)}}}if(q.some(a=>{const x=a%cw,y=Math.floor(a/cw);return [[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>x+dx>=0&&x+dx<cw&&y+dy>=0&&y+dy<ch&&out[x+dx+(y+dy)*cw])}))parts.push(q.length)}
    return parts.sort((a,b)=>b-a);
   };
   // Negative control: a light foreground ring contains an isolated enclosed
   // spot (not exterior); a separate two-pixel light foreground outside it
   // must be found. This exercises the exact production foreground threshold
   // and corrected row/column adjacency, not just a dark-pixel heuristic.
   const probe=new Uint8ClampedArray(w*h*4).fill(255),paint=(x,y)=>{const i=(y*w+x)*4;probe[i]=235;probe[i+1]=210;probe[i+2]=190;probe[i+3]=255;};
   for(let y=111;y<131;y++)for(let x=65;x<85;x++)if(x<67||x>=83||y<113||y>=129)paint(x,y);
   paint(74,120);const enclosedControl=detached(probe);paint(95,141);paint(96,141);const detachedControl=detached(probe);
   const createStart=performance.now(),renderer=await createBenchPressMotionRenderer(canvas,img),createMs=performance.now()-createStart;
   const sourceContacts=Object.fromEntries(Object.entries(rois).map(([k,v])=>[k,hash(neutral,...v)]));
   const sourceMetrics=metrics(neutral,0),frames=[];
   for(let frame=0;frame<40;frame++){
    const ts=performance.now();await renderer.prepare(frame);renderer.draw(frame);const renderMs=performance.now()-ts;
    const d=g.getImageData(0,0,w,h).data;let changed=0,outsideDiff=0,nonOpaque=0;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;const different=d[i]!==neutral[i]||d[i+1]!==neutral[i+1]||d[i+2]!==neutral[i+2]||d[i+3]!==neutral[i+3];if(d[i+3]!==255)nonOpaque++;if(different){changed++;if(x<55||x>=232||y<96||y>=314)outsideDiff++}}
    const contours=detached(d),seams=seam(d,frame);
    const endpointWidths=frame===20?[199,207,215,223].map(y=>{const count=(img,x0,x1)=>{let n=0;for(let x=x0;x<=x1;x++){const i=(y*w+x)*4,[r,g,b]=img.subarray(i,i+3);if(r>175&&r-g>14&&g-b>10)n++}return n};return {y,source:count(authored,119,158),rendered:count(d,100,139)}}):null;
    frames.push({frame,renderMs,contacts:Object.fromEntries(Object.entries(rois).map(([k,v])=>[k,hash(d,...v)])),metrics:metrics(d,frame),seams,endpointWidths,changed,outsideDiff,nonOpaque,full:hash(d,0,0,w,h),largest:contours[0],detached:contours.slice(1,6)});
   }
   return {createMs,sourceContacts,sourceMetrics,enclosedControl,detachedControl,beforeSeam,afterSeam,frames};
  },{module,asset,rois:ROIS});
  assert.deepEqual(evidence.enclosedControl,[144]);assert.deepEqual(evidence.detachedControl,[144,2]);assert.notDeepEqual(evidence.enclosedControl,evidence.detachedControl);
  assert(evidence.afterSeam.farHoles>evidence.beforeSeam.farHoles);assert(evidence.afterSeam.nearInteriorInk>evidence.beforeSeam.nearInteriorInk);assert(evidence.afterSeam.neckPatch>evidence.beforeSeam.neckPatch);
  const frames=evidence.frames;assert.equal(frames.length,40);assert.equal(frames[0].changed,0,'neutral must be exact decoded source');
  for(const f of frames){assert.equal(f.outsideDiff,0);assert.equal(f.nonOpaque,0);assert.deepEqual(f.contacts,evidence.sourceContacts);assert(f.largest>20000);assert.deepEqual(f.detached,frames[0].detached,'no detached white-background silhouette at frame '+f.frame);for(const name of ['near','far']){const q=f.metrics[name],ref=evidence.sourceMetrics[name];assert(q.skin>40&&q.plate1>50&&q.plate2>50,JSON.stringify({frame:f.frame,name,q}));assert(Math.abs(q.metal-ref.metal)/ref.metal<.15,JSON.stringify({frame:f.frame,name,q,ref}));}if(f.frame>20)assert.equal(f.full,frames[40-f.frame].full)}
  assert.equal(new Set(frames.map(f=>f.full)).size,21);for(const f of frames){assert.equal(f.seams.farHoles,0,'far shirt gap at '+f.frame);assert.equal(f.seams.neckPatch,0,'neck patch at '+f.frame);assert(f.seams.nearInteriorInk<=3,'abnormal near forearm ink at '+f.frame);}
  for(const row of frames[20].endpointWidths)assert(Math.abs(row.rendered-row.source)<=2,'endpoint source width drift '+JSON.stringify(row));
  console.log(engine,'endpoint widths',JSON.stringify(frames[20].endpointWidths));
  const nearLift=frames[0].metrics.near.minY-frames[20].metrics.near.minY,farLift=frames[0].metrics.far.minY-frames[20].metrics.far.minY;assert(nearLift>=76&&nearLift<=82);assert(farLift>=73&&farLift<=78);
  rows.push({engine,case:'40-frame source contacts and rigid weights',nearLift,farLift,source:evidence.sourceMetrics,negativeControl:{enclosed:evidence.enclosedControl,detach:evidence.detachedControl,seamBefore:evidence.beforeSeam,seamAfter:evidence.afterSeam},createMs:evidence.createMs,frames});
  console.log(engine,'40-frame bench geometry PASS',JSON.stringify({nearLift,farLift,createMs:evidence.createMs,maxRenderMs:Math.max(...frames.map(f=>f.renderMs)),detached:frames.map(f=>f.detached)}));
 }finally{await c.close()}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{await Promise.all([['chromium',chromium],['webkit',webkit]].map(async([name,engine])=>{const b=await engine.launch();try{await geometry(b,name,origin);for(const width of [320,375,390])for(const locale of ['zh-TW','en'])for(const surface of ['catalog','search','detail'])await live(b,name,origin,width,locale,surface);for(const locale of ['zh-TW','en']){for(const mode of ['controls','reduced','source404','renderer404','offscreen'])await fallback(b,name,origin,mode,locale);for(const fail of [false,true])await alternate(b,name,origin,fail,locale)}}finally{await b.close()}}));assert.equal(rows.length,66);if(process.env.QA_RESULT)fs.writeFileSync(process.env.QA_RESULT,JSON.stringify(rows,null,2));console.log('PASS',rows.length)}finally{server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
