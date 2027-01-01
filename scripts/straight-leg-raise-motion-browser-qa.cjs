// Build first: npm run build. Native browser evidence uses synthetic storage only.
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.QA_DIST||path.join(__dirname,'../dist'),id='knee-straight-leg-raise';
const asset='/exercise-visuals/detail/'+id+'/breathing-style-v2.webp',png='/exercise-visuals/movements/knee-straight-leg-raise.png';
const mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname;try{res.setHeader('Content-Type',mime[path.extname(p)]||'text/html');res.setHeader('Cache-Control','no-store');res.end(fs.readFileSync(path.join(root,path.extname(p)?p:'index.html')))}catch{res.writeHead(404);res.end()}});
const rows=[];
const ROIS={leftBody:[0,180,190,155],hand:[205,305,20,5],bentThigh:[211,247,22,26],bentKnee:[245,195,20,26],bentShin:[272,252,7,17],supportShoe:[278,305,47,5],supportSole:[274,309,53,3],floorRight:[434,299,10,20]};
function fixture({origin,locale,id,rois}){
 if(location.origin!==origin)return;
 localStorage.setItem('rehab.language.v1',locale);localStorage.setItem('rehab.onboardingSeen.v1','true');
 window.__raiseFrames=[];
 const reset=CanvasRenderingContext2D.prototype.resetTransform;
 const hash=(g,x,y,w,h)=>{const d=g.getImageData(x,y,w,h).data;let v=2166136261;for(let i=0;i<d.length;i++)v=Math.imul(v^d[i],16777619);return v>>>0};
 CanvasRenderingContext2D.prototype.resetTransform=function(){
  const r=reset.call(this),m=this.canvas.closest('[data-exercise-motion]'),article=m?.closest('article');
  const selected=location.pathname==='/exercise/'+id&&m?.closest('#overview')||article?.querySelector('a[href^="/exercise/'+id+'"]');
  if(selected&&this.canvas.width===444&&this.canvas.height===444){
   const frames=window.__raiseFrames;if(frames.length<240)frames.push([hash(this,190,185,243,138),...Object.values(rois).map(roi=>hash(this,...roi))]);
  }return r;
 };
}
async function setup(b,origin,width,locale,mode){
 const c=await b.newContext({viewport:{width,height:844},locale,reducedMotion:mode==='reduced'?'reduce':'no-preference',serviceWorkers:'block'});
 const errors=[];await c.addInitScript(fixture,{origin,locale,id,rois:ROIS});
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();if(mode==='source404'&&u.pathname===asset)return r.fulfill({status:404,body:'missing'});if(mode==='renderer404'&&u.pathname.includes('straightLegRaiseMotionRenderer')&&u.pathname.endsWith('.js'))return r.fulfill({status:404,body:'missing'});return r.continue()});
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
  await p.waitForFunction(()=>window.__raiseFrames.length>=121,{},{timeout:30000});
  const frames=await p.evaluate(()=>window.__raiseFrames.slice(0,121));
  assert.equal(frames.length,121);
  for(let i=1;i<frames[0].length;i++)assert.equal(new Set(frames.map(f=>f[i])).size,1,'contact region changed');
  assert(new Set(frames.slice(0,40).map(f=>f[0])).size>=20);
  for(let i=0;i<121;i++)assert.deepEqual(frames[i],frames[i%40],'exact deterministic 3-cycle pixel sequence');
  assert.equal(await m.getAttribute('data-motion-state'),'playing');
  const box=await canvas.boundingBox();assert(box.width<=width+1&&box.height>0);
  const contentWidth=Math.min(box.width,box.height);
  assert(contentWidth*48/444>=9,'raise visually legible on narrow card');
  assert(!(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth)));assert.deepEqual(errors,[]);
  const logs=await p.evaluate(()=>[localStorage.getItem('rehab.trainingLogs.v2'),localStorage.getItem('rehab.manualWorkouts.v1')]);assert(logs.every(x=>x===null||x==='[]'));
  rows.push({engine,width,locale,surface,case:'3 exact cycles',draws:frames.length,unique:new Set(frames.slice(0,40).map(f=>f[0])).size,contacts:Object.keys(ROIS).length,view:[Math.round(box.width),Math.round(box.height)],contentWidth:Math.round(contentWidth),minimumRaiseChangeCssPx:Number((contentWidth*48/444).toFixed(2))});console.log(JSON.stringify(rows.at(-1)));
 }finally{await c.close()}
}
async function fallback(b,engine,origin,mode){
 const {p,c,errors}=await setup(b,origin,375,'zh-TW',mode);try{
  const {m,canvas,image}=await mount(p,origin,mode==='offscreen'?'catalog':'detail');
  if(mode==='offscreen'){
   await p.waitForFunction(()=>window.__raiseFrames.length>=5);
   await p.evaluate(()=>window.scrollTo(0,0));
   await p.waitForFunction(({id,mode})=>{const m=[...document.querySelectorAll('article')].find(a=>a.querySelector('a[href^="/exercise/'+id+'"]'))?.querySelector('[data-exercise-motion]');return m?.getAttribute('data-motion-state')==='fallback'},{id,mode});
   assert(!(await canvas.isVisible()));assert(await image.isVisible());const n=await p.evaluate(()=>window.__raiseFrames.length);await p.waitForTimeout(350);assert.equal(await p.evaluate(()=>window.__raiseFrames.length),n);
   await m.scrollIntoViewIfNeeded();await p.waitForFunction(n=>window.__raiseFrames.length>n,n,{timeout:16000});
  }else{
   await p.waitForFunction(mode=>{const w=document.querySelector('#overview [data-exercise-motion]');return mode==='reduced'?w?.getAttribute('data-motion-state')==='reduced':['failed','fallback'].includes(w?.getAttribute('data-motion-state'))},mode,{timeout:12000});
   assert(!(await canvas.isVisible()));assert(await image.isVisible());const expected=mode==='source404'?png:asset;await p.waitForFunction(expected=>{const i=document.querySelector('#overview [data-exercise-motion] picture img');return i?.complete&&i.naturalWidth>0&&i.currentSrc&&new URL(i.currentSrc).pathname===expected},expected,{timeout:12000});const actual=await image.evaluate(i=>new URL(i.currentSrc).pathname);assert.equal(actual,expected);assert.equal(await p.evaluate(()=>window.__raiseFrames.length),0);
  }
  assert.deepEqual(errors,[]);rows.push({engine,width:375,locale:'zh-TW',surface:mode==='offscreen'?'catalog':'detail',case:mode});console.log(JSON.stringify(rows.at(-1)));
 }finally{await c.close()}
}
async function lifecycle(b,engine,origin,mode){
 const {p,c,errors}=await setup(b,origin,375,'zh-TW','normal');try{
  const {m,canvas,image}=await mount(p,origin,'detail');
  await p.waitForFunction(()=>window.__raiseFrames.length>=5,{},{timeout:18000});
  const state=states=>p.waitForFunction(states=>states.includes(document.querySelector('#overview [data-exercise-motion]')?.dataset.motionState),states,{timeout:18000});
  if(mode==='global-control'){
   const trigger=p.locator('button[data-motion-more-trigger]'),control=p.locator('#mobile-more-nav button[data-motion-page-control]');
   assert(!await control.isVisible());await trigger.click();await control.click();if(await control.isVisible())await trigger.click();await state(['paused']);
   assert(!(await canvas.isVisible()));assert(await image.isVisible());let n=await p.evaluate(()=>window.__raiseFrames.length);await p.waitForTimeout(350);assert.equal(await p.evaluate(()=>window.__raiseFrames.length),n);
   await trigger.click();await control.click();if(await control.isVisible())await trigger.click();await m.scrollIntoViewIfNeeded();await state(['playing']);await p.waitForFunction(n=>window.__raiseFrames.length>n,n,{timeout:18000});
  }else if(mode==='synthetic-pagehide'){
   await p.evaluate(()=>{dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));});await state(['fallback']);
   assert(!(await canvas.isVisible()));assert(await image.isVisible());const n=await p.evaluate(()=>window.__raiseFrames.length);await p.waitForTimeout(350);assert.equal(await p.evaluate(()=>window.__raiseFrames.length),n,'untrusted pageshow cannot restart');
  }else{
   await p.locator('[data-exercise-detail-back]').click();await p.waitForURL('**/exercises**');await p.locator('#overview [data-exercise-motion]').waitFor({state:'detached',timeout:10000});assert.equal(await p.locator('#overview [data-exercise-motion]').count(),0);
   await p.goBack();await p.waitForURL('**/exercise/'+id);await m.scrollIntoViewIfNeeded();await state(['playing']);
  }
  assert.deepEqual(errors,[]);rows.push({engine,width:375,locale:'zh-TW',surface:'detail',case:mode});console.log(JSON.stringify(rows.at(-1)));
 }finally{await c.close()}
}
async function geometry(b,engine,origin){
 const c=await b.newContext({viewport:{width:375,height:844},serviceWorkers:'block'});try{
  await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const p=await c.newPage();await p.goto(origin,{waitUntil:'domcontentloaded'});
  const module='/assets/'+fs.readdirSync(path.join(root,'assets')).find(n=>n.startsWith('straightLegRaiseMotionRenderer-')&&n.endsWith('.js'));
  const evidence=await p.evaluate(async({module,asset,rois})=>{
   const {createStraightLegRaiseMotionRenderer}=await import(module),img=new Image();img.src=asset;await img.decode();
   const w=444,h=444,canvas=document.createElement('canvas'),source=document.createElement('canvas');canvas.width=source.width=w;canvas.height=source.height=h;
   const g=canvas.getContext('2d',{willReadFrequently:true}),sg=source.getContext('2d',{willReadFrequently:true});
   sg.drawImage(img,0,0,887,887,0,0,w,h);const neutral=sg.getImageData(0,0,w,h).data;
   sg.clearRect(0,0,w,h);sg.drawImage(img,887,0,887,887,0,0,w,h);const authored=sg.getImageData(0,0,w,h).data;
   const hash=(d,x,y,width,height)=>{let v=2166136261;for(let a=y;a<y+height;a++)for(let b=x;b<x+width;b++)for(let k=0;k<4;k++)v=Math.imul(v^d[(a*w+b)*4+k],16777619);return v>>>0};
   const min=(d,x,y)=>{const i=(y*w+x)*4;return Math.min(d[i],d[i+1],d[i+2]);};
   const bgMin=Math.min(...Array.from({length:60},(_,y)=>Math.min(...Array.from({length:60},(_,x)=>min(neutral,x,y)))));
   const threshold=205;
   // Full above-floor body/limb silhouette. The floor stroke itself is
   // at y301; excluding rows from y300 downward does not remove a possible
   // detached moving thigh/shin/toe above the floor. Fixed soles are verified
   // separately byte-for-byte by the support ROIs.
   function detached(d,tiny=[]){
    const cw=435,ch=115,ox=4,oy=185,mask=new Uint8Array(cw*ch),out=new Uint8Array(cw*ch),edge=[];
    for(let y=0;y<ch;y++)for(let x=0;x<cw;x++)mask[y*cw+x]=Number(min(d,ox+x,oy+y)<threshold);
    for(let i=0;i<mask.length;i++)if((i<cw||i>=cw*(ch-1)||i%cw===0||i%cw===cw-1)&&!mask[i]){out[i]=1;edge.push(i)}
    for(let n=0;n<edge.length;n++){const a=edge[n],x=a%cw,y=Math.floor(a/cw);for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){const u=x+dx,v=y+dy,j=u+v*cw;if(u>=0&&u<cw&&v>=0&&v<ch&&!mask[j]&&!out[j]){out[j]=1;edge.push(j)}}}
    const parts=[];for(let i=0;i<mask.length;i++){if(!mask[i])continue;const q=[i];mask[i]=0;for(let n=0;n<q.length;n++){const a=q[n],x=a%cw,y=Math.floor(a/cw);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const u=x+dx,v=y+dy,j=u+v*cw;if(u>=0&&u<cw&&v>=0&&v<ch&&mask[j]){mask[j]=0;q.push(j)}}}if(q.some(a=>{const x=a%cw,y=Math.floor(a/cw);return [[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>x+dx>=0&&x+dx<cw&&y+dy>=0&&y+dy<ch&&out[x+dx+(y+dy)*cw])})){parts.push(q.length);if(q.length<=5)tiny.push(q.map(a=>{const x=ox+a%cw,y=oy+Math.floor(a/cw),i=(y*w+x)*4;return {x,y,rgb:[d[i],d[i+1],d[i+2]],base:[neutral[i],neutral[i+1],neutral[i+2]],authored:[authored[i],authored[i+1],authored[i+2]]}}));}}
    return parts.sort((a,b)=>b-a);
   }
   const probe=new Uint8ClampedArray(w*h*4).fill(255),paint=(x,y)=>{const i=(y*w+x)*4;probe[i]=160;probe[i+1]=180;probe[i+2]=190;probe[i+3]=255;};
   for(let y=205;y<225;y++)for(let x=55;x<75;x++)if(x<57||x>=73||y<207||y>=223)paint(x,y);
   paint(64,214);const enclosedControl=detached(probe);paint(95,241);paint(96,241);const detachedControl=detached(probe);
   function toe(d){let minY=Infinity,maxY=-Infinity,minX=Infinity,maxX=-Infinity,dark=0;for(let y=185;y<320;y++)for(let x=390;x<439;x++)if(min(d,x,y)<110){minY=Math.min(minY,y);maxY=Math.max(maxY,y);minX=Math.min(minX,x);maxX=Math.max(maxX,x);dark++;}return {minY,maxY,minX,maxX,dark};}
   // Independently traced approved near shoe at the 550px source scale.
   // Includes tongue, toe, entire white surface and continuous black outline;
   // exterior antialias blends against different background when leg lifts.
   const shoeTrace=[[332,381],[334,374],[335,365],[337,360],[339,358],[345,364],[350,365],[357,363],[362,359],[364,352],[366,350],[370,352],[375,357],[381,361],[389,366],[396,369],[405,372],[410,375],[412,380],[412,384],[409,388],[402,390],[390,392],[375,392],[350,391],[339,391],[333,388],[331,385]];
   const inPoly=(p,x,y)=>{let hit=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;};
   const wholeShoe=[];for(let y=270;y<319;y++)for(let x=260;x<338;x++)if(inPoly(shoeTrace,(x+.5)*550/444-.5,(y+.5)*550/444-.5))wholeShoe.push((y*w+x)*4);
   const shoeChanges=(d)=>wholeShoe.filter(i=>[0,1,2,3].some(k=>d[i+k]!==neutral[i+k])).length;
   const shoeNegative=new Uint8ClampedArray(neutral);shoeNegative[wholeShoe[Math.floor(wholeShoe.length/2)]]^=1;
   // Far trousers' interior band, independently sampled from the two
   // approved source columns. Excludes 5px from the garment edge and 2px
   // from the planted shoe. Detects transported shoe/floor ink and paper
   // holes rather than merely checking external connected components.
   const interp=(x,xs,ys)=>{for(let i=0;i<xs.length-1;i++)if(x<=xs[i+1])return ys[i]+(ys[i+1]-ys[i])*(x-xs[i])/(xs[i+1]-xs[i]);return ys.at(-1);};
   function interior(d,f){const t=(1-Math.cos(2*Math.PI*f/40))/2;let dark=0,paper=0,count=0,first=null;
     for(let x=298;x<367;x++){
       const a=interp(x,[298,320,345,366],[276,279,281,283]),ab=interp(x,[298,320,345,366],[305,305,305,304]);
       const b=interp(x,[298,320,345,366],[245,242,236,233]),bb=interp(x,[298,320,345,366],[271,266,258,252]);
       const lo=Math.ceil((1-t)*a+t*b+5);let hi=Math.floor((1-t)*ab+t*bb-5);
       if(x<=334)hi=Math.min(hi,Math.floor(interp(x,[298,310,320,330,334],[280,286,291,295,299])-2));
       for(let y=lo;y<=hi;y++){const i=(y*w+x)*4,v=min(d,x,y);count++;first??=i;if(v<70)dark++;if(v>180)paper++;}
     }return{dark,paper,count,first};
   }
   // Independently calibrated lower edge band; detect a paper gap between
   // foreground pixels (a dangling/discontinuous outline) after excluding
   // occluded shoe columns. Earlier exact head has 2–5 split columns at f20.
   function fringe(d,f){
     const phase=Math.min(f,40-f);if(phase<10)return{splits:0,count:0,probe:null};
     const t=(1-Math.cos(2*Math.PI*f/40))/2;let splits=0,count=0,probe=null;
     for(let x=303;x<370;x++){
       const a=interp(x,[303,320,345,370],[305,305,305,304]),b=interp(x,[303,320,345,370],[270,266,258,251]),edge=(1-t)*a+t*b;
       const lo=Math.max(220,Math.floor(edge)-5),hi=Math.min(308,Math.floor(edge)+5);
       if(x<=335&&hi>=interp(x,[303,310,320,330,335],[282,286,291,295,299])-1)continue;
       const fg=[];for(let y=lo;y<=hi;y++){const i=(y*w+x)*4;if(min(d,x,y)<180&&d[i]<d[i+2]+8)fg.push(y);}
       if(!fg.length)continue;count++;
       if(fg.length!==fg.at(-1)-fg[0]+1)splits++;
       else if(probe===null&&fg.length>=5)probe=((fg.at(-1)-2)*w+x)*4;
     }return{splits,count,probe};
   }
   const interiorProbe=interior(neutral,0),inkNegative=new Uint8ClampedArray(neutral);inkNegative[interiorProbe.first]=0;inkNegative[interiorProbe.first+1]=0;inkNegative[interiorProbe.first+2]=0;
   const paperNegative=new Uint8ClampedArray(neutral);paperNegative[interiorProbe.first]=255;paperNegative[interiorProbe.first+1]=255;paperNegative[interiorProbe.first+2]=255;
   const start=performance.now(),r=await createStraightLegRaiseMotionRenderer(canvas,img),createMs=performance.now()-start;
   const sourceContacts=Object.fromEntries(Object.entries(rois).map(([k,v])=>[k,hash(neutral,...v)]));const frames=[];let fringeNegative=0;
   for(let f=0;f<40;f++){const ts=performance.now();await r.prepare(f);r.draw(f);const renderMs=performance.now()-ts,d=g.getImageData(0,0,w,h).data;let changed=0,outsideDiff=0,nonOpaque=0;
     for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;if(d[i+3]!==255)nonOpaque++;if(d[i]!==neutral[i]||d[i+1]!==neutral[i+1]||d[i+2]!==neutral[i+2]||d[i+3]!==neutral[i+3]){changed++;if(x<190||x>=433||y<185||y>=323)outsideDiff++;}}
     const tiny=[];const components=detached(d,tiny);const edge=fringe(d,f);if(f===20&&edge.probe!==null){const injected=new Uint8ClampedArray(d);injected.set([255,255,255,255],edge.probe);fringeNegative=fringe(injected,f).splits-edge.splits;}
     frames.push({f,renderMs,contacts:Object.fromEntries(Object.entries(rois).map(([k,v])=>[k,hash(d,...v)])),toe:toe(d),changed,outsideDiff,nonOpaque,full:hash(d,0,0,w,h),components,tiny,wholeShoeChanges:shoeChanges(d),interior:interior(d,f),fringe:edge});
   }
   return{threshold,bgMin,enclosedControl,detachedControl,wholeShoePixels:wholeShoe.length,shoeNegative:shoeChanges(shoeNegative),inkNegative:interior(inkNegative,0).dark-interiorProbe.dark,paperNegative:interior(paperNegative,0).paper-interiorProbe.paper,fringeNegative,sourceContacts,sourceToe:toe(neutral),authoredToe:toe(authored),sourceComponents:detached(neutral),authoredComponents:detached(authored),createMs,frames};
  },{module,asset,rois:ROIS});
  fs.writeFileSync(path.join(process.env.QA_EVIDENCE||'qa-artifacts',engine+'-geometry.json'),JSON.stringify(evidence,null,2));
  assert.deepEqual(evidence.enclosedControl,[144]);assert.deepEqual(evidence.detachedControl,[144,2]);assert(evidence.bgMin>evidence.threshold);assert(evidence.wholeShoePixels>=1400);assert.equal(evidence.shoeNegative,1);assert.equal(evidence.inkNegative,1);assert.equal(evidence.paperNegative,1);assert.equal(evidence.fringeNegative,1);
  const frames=evidence.frames;assert.equal(frames.length,40);assert.equal(frames[0].changed,0);
  for(const f of frames){assert.equal(f.outsideDiff,0);assert.equal(f.nonOpaque,0);assert.equal(f.wholeShoeChanges,0,"full fixed shoe changed "+f.f);assert.equal(f.interior.dark,0,"transported outline inside moving cloth "+f.f);assert.equal(f.interior.paper,0,"paper hole inside moving cloth "+f.f);assert.equal(f.fringe.splits,0,"split lower contour "+f.f);assert.deepEqual(f.contacts,evidence.sourceContacts,'fixed supports changed '+f.f);assert.deepEqual(f.components.slice(1),evidence.sourceComponents.slice(1),'new disconnected exterior '+f.f);if(f.f>20)assert.equal(f.full,frames[40-f.f].full)}
  assert.equal(new Set(frames.map(f=>f.full)).size,21);
  const lift=frames[0].toe.minY-frames[20].toe.minY,authored=evidence.sourceToe.minY-evidence.authoredToe.minY;assert(lift>=45&&lift<=57&&Math.abs(lift-authored)<=5);
  rows.push({engine,case:'40-frame actual leg and fixed support geometry',lift,authored,createMs:evidence.createMs,frames});console.log(engine,'40-frame geometry PASS',{lift,authored,sourceComponents:evidence.sourceComponents,maxRenderMs:Math.max(...frames.map(f=>f.renderMs))});
 }finally{await c.close()}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{await Promise.all([['chromium',chromium],['webkit',webkit]].map(async([name,engine])=>{const b=await engine.launch();try{if(process.env.LIFECYCLE_ONLY){for(const mode of ['global-control','synthetic-pagehide','route-unmount'])await lifecycle(b,name,origin,mode);return;}await geometry(b,name,origin);if(!process.env.GEOMETRY_ONLY){for(const width of [320,375,390])for(const locale of ['zh-TW','en'])for(const surface of ['catalog','detail'])await live(b,name,origin,width,locale,surface);for(const mode of ['reduced','source404','renderer404','offscreen'])await fallback(b,name,origin,mode)}}finally{await b.close()}}));assert.equal(rows.length,process.env.LIFECYCLE_ONLY?6:process.env.GEOMETRY_ONLY?2:34);if(process.env.QA_RESULT)fs.writeFileSync(process.env.QA_RESULT,JSON.stringify(rows,null,2));console.log('PASS',rows.length)}finally{server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
