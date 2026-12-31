// Build first: npm run build. Native browser evidence uses synthetic storage only.
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.QA_DIST||path.join(__dirname,'../dist'),id='catalog-seated-row';
const asset='/exercise-visuals/detail/'+id+'/breathing-style-v2.webp',png='/exercise-visuals/movements/seatedRow.png';
const mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname;try{res.setHeader('Content-Type',mime[path.extname(p)]||'text/html');res.setHeader('Cache-Control','no-store');res.end(fs.readFileSync(path.join(root,path.extname(p)?p:'index.html')))}catch{res.writeHead(404);res.end()}});
const rows=[];
const ROIS={head:[80,90,70,70],waist:[78,266,62,11],seat:[52,312,143,88],feet:[230,319,100,77],leftFrame:[340,65,6,320],rightFrame:[386,65,10,320],lowerStack:[348,252,36,44],topGuide:[348,80,33,76],bottomGuide:[348,299,33,80],pulley:[325,239,14,18],floor:[20,400,390,30]};
function fixture({origin,locale,id,rois}){
 if(location.origin!==origin)return;
 localStorage.setItem('rehab.language.v1',locale);localStorage.setItem('rehab.onboardingSeen.v1','true');
 window.__rowFrames=[];
 const reset=CanvasRenderingContext2D.prototype.resetTransform;
 const hash=(g,x,y,w,h)=>{const d=g.getImageData(x,y,w,h).data;let v=2166136261;for(let i=0;i<d.length;i++)v=Math.imul(v^d[i],16777619);return v>>>0};
 CanvasRenderingContext2D.prototype.resetTransform=function(){
  const r=reset.call(this),m=this.canvas.closest('[data-exercise-motion]'),article=m?.closest('article');
  const selected=location.pathname==='/exercise/'+id&&m?.closest('#overview')||article?.querySelector('a[href^="/exercise/'+id+'"]');
  if(selected&&this.canvas.width===444&&this.canvas.height===443){
   const frames=window.__rowFrames;if(frames.length<240)frames.push([hash(this,50,171,278,96),...Object.values(rois).map(roi=>hash(this,...roi))]);
  }return r;
 };
}
async function setup(b,origin,width,locale,mode){
 const c=await b.newContext({viewport:{width,height:844},locale,reducedMotion:mode==='reduced'?'reduce':'no-preference',serviceWorkers:'block'});
 const errors=[];await c.addInitScript(fixture,{origin,locale,id,rois:ROIS});
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();if(mode==='source404'&&u.pathname===asset)return r.fulfill({status:404,body:'missing'});if(mode==='renderer404'&&u.pathname.includes('seatedRowMotionRenderer')&&u.pathname.endsWith('.js'))return r.fulfill({status:404,body:'missing'});return r.continue()});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));return {p,c,errors};
}
async function mount(p,origin,surface,locale){
 const query=locale==='en'?'Machine seated row':'機械坐姿划船';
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
  await p.waitForFunction(()=>window.__rowFrames.length>=121,{},{timeout:30000});
  const frames=await p.evaluate(()=>window.__rowFrames.slice(0,121));
  assert.equal(frames.length,121);
  for(let i=1;i<frames[0].length;i++)assert.equal(new Set(frames.map(f=>f[i])).size,1,'contact region changed');
  assert(new Set(frames.slice(0,40).map(f=>f[0])).size>=20);
  for(let i=0;i<121;i++)assert.deepEqual(frames[i],frames[i%40],'exact deterministic 3-cycle pixel sequence');
  assert.equal(await m.getAttribute('data-motion-state'),'playing');
  const box=await canvas.boundingBox();assert(box.width<=width+1&&box.height>0);
  const contentWidth=Math.min(box.width,box.height*444/443);
  assert(contentWidth*80/444>=15,'pull visually legible on narrow card');
  assert(!(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth)));assert.deepEqual(errors,[]);
  const logs=await p.evaluate(()=>[localStorage.getItem('rehab.trainingLogs.v2'),localStorage.getItem('rehab.manualWorkouts.v1')]);assert(logs.every(x=>x===null||x==='[]'));
  rows.push({engine,width,locale,surface,case:'3 exact cycles',draws:frames.length,unique:new Set(frames.slice(0,40).map(f=>f[0])).size,contacts:Object.keys(ROIS).length,view:[Math.round(box.width),Math.round(box.height)],contentWidth:Math.round(contentWidth),minimumPullChangeCssPx:Number((contentWidth*80/444).toFixed(2))});console.log(JSON.stringify(rows.at(-1)));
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
   await p.waitForFunction(()=>window.__rowFrames.length>=5);
   await toggleMotion(p);
   await p.waitForFunction(()=>document.querySelector('#overview [data-exercise-motion]')?.getAttribute('data-motion-state')==='paused');
   assert(!(await canvas.isVisible()));assert(await image.isVisible());
   const n=await p.evaluate(()=>window.__rowFrames.length);
   await p.waitForTimeout(350);assert.equal(await p.evaluate(()=>window.__rowFrames.length),n);
   await toggleMotion(p);await m.scrollIntoViewIfNeeded();
   await p.waitForFunction(n=>window.__rowFrames.length>n,n,{timeout:16000});
   assert.equal(await m.getAttribute('data-motion-state'),'playing');
  }else if(mode==='offscreen'){
   await p.waitForFunction(()=>window.__rowFrames.length>=5);
   await p.evaluate(()=>window.scrollTo(0,0));
   await p.waitForFunction(({id,mode})=>{const m=[...document.querySelectorAll('article')].find(a=>a.querySelector('a[href^="/exercise/'+id+'"]'))?.querySelector('[data-exercise-motion]');return m?.getAttribute('data-motion-state')==='fallback'},{id,mode});
   assert(!(await canvas.isVisible()));assert(await image.isVisible());const n=await p.evaluate(()=>window.__rowFrames.length);await p.waitForTimeout(350);assert.equal(await p.evaluate(()=>window.__rowFrames.length),n);
   await m.scrollIntoViewIfNeeded();await p.waitForFunction(n=>window.__rowFrames.length>n,n,{timeout:16000});
  }else{
   await p.waitForFunction(mode=>{const w=document.querySelector('#overview [data-exercise-motion]');return mode==='reduced'?w?.getAttribute('data-motion-state')==='reduced':['failed','fallback'].includes(w?.getAttribute('data-motion-state'))},mode,{timeout:12000});
   assert(!(await canvas.isVisible()));assert(await image.isVisible());const expected=mode==='source404'?png:asset;await p.waitForFunction(expected=>{const i=document.querySelector('#overview [data-exercise-motion] picture img');return i?.complete&&i.naturalWidth>0&&i.currentSrc&&new URL(i.currentSrc).pathname===expected},expected,{timeout:12000});const actual=await image.evaluate(i=>new URL(i.currentSrc).pathname);assert.equal(actual,expected);assert.equal(await p.evaluate(()=>window.__rowFrames.length),0);
  }
  assert.deepEqual(errors,[]);rows.push({engine,width:375,locale,surface:mode==='offscreen'?'catalog':'detail',case:mode});console.log(JSON.stringify(rows.at(-1)));
 }finally{await c.close()}
}
async function geometry(b,engine,origin){
 const c=await b.newContext({viewport:{width:375,height:844},serviceWorkers:'block'});try{
  await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const p=await c.newPage();await p.goto(origin,{waitUntil:'domcontentloaded'});
  const module='/assets/'+fs.readdirSync(path.join(root,'assets')).find(n=>n.startsWith('seatedRowMotionRenderer-')&&n.endsWith('.js'));
  const evidence=await p.evaluate(async({module,asset,rois})=>{
   const {createSeatedRowMotionRenderer}=await import(module);const img=new Image();img.src=asset;await img.decode();
   const w=444,h=443,canvas=document.createElement('canvas'),source=document.createElement('canvas');canvas.width=source.width=w;canvas.height=source.height=h;
   const g=canvas.getContext('2d',{willReadFrequently:true}),sg=source.getContext('2d',{willReadFrequently:true});
   sg.drawImage(img,0,0,887,887,0,0,w,h);const neutral=sg.getImageData(0,0,w,h).data;
   sg.clearRect(0,0,w,h);sg.drawImage(img,887,0,887,887,0,0,w,h);const authored=sg.getImageData(0,0,w,h).data;
   const hash=(d,x,y,width,height)=>{let v=2166136261;for(let a=y;a<y+height;a++)for(let b=x;b<x+width;b++)for(let k=0;k<4;k++)v=Math.imul(v^d[(a*w+b)*4+k],16777619);return v>>>0};
   const metrics=(d,f)=>{const p=(1-Math.cos(2*Math.PI*f/40))/2,start=519+(351-519)*p,x0=Math.round(start*444/887),x1=Math.round(650*444/887);let cableGaps=0,longestGap=0,run=0,gripSkin=0,gripMetal=0;
    const dark=(x,y)=>{const i=(y*w+x)*4;return Math.min(d[i],d[i+1],d[i+2])<142};
    for(let x=x0+1;x<x1;x++){let connected=false;for(let y=242;y<=249;y++)if(dark(x,y))connected=true;if(!connected){cableGaps++;run++;longestGap=Math.max(longestGap,run)}else run=0;}
    for(let y=226;y<=263;y++)for(let x=x0-39;x<x0-9;x++){const i=(y*w+x)*4;if(d[i]>d[i+1]+15&&d[i+1]>d[i+2]+12&&d[i]>150)gripSkin++;if(d[i+2]>d[i]+5&&d[i+1]>d[i]+5&&d[i]<175)gripMetal++;}
    let top=Infinity,gap=0;for(let y=171;y<200;y++)if(dark(375,y)){top=y;break}for(let y=239;y<251;y++){const i=(y*w+366)*4;if(d[i]>205&&d[i+1]>195&&d[i+2]>183)gap++;}return {cableGaps,longestGap,gripSkin,gripMetal,top,gap,startX:x0};};
   // Inspect connected external silhouette of the full upper body, excluding
   // far wall lines and floor; dark interior creases are not exterior defects.
   const detached=(d,threshold=215)=>{
    const cw=290,ch=105,ox=50,oy=165,mask=new Uint8Array(cw*ch),out=new Uint8Array(cw*ch),edge=[];
    for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){const i=((oy+y)*w+ox+x)*4;mask[y*cw+x]=Number(Math.min(d[i],d[i+1],d[i+2])<threshold)}
    for(let i=0;i<mask.length;i++)if((i<cw||i>=cw*(ch-1)||i%cw===0||i%cw===cw-1)&&!mask[i]){out[i]=1;edge.push(i)}
    for(let n=0;n<edge.length;n++){const a=edge[n],x=a%cw,y=Math.floor(a/cw);for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){const u=x+dx,v=y+dy,j=u+v*cw;if(u>=0&&u<cw&&v>=0&&v<ch&&!mask[j]&&!out[j]){out[j]=1;edge.push(j)}}}
    const parts=[];for(let i=0;i<mask.length;i++){if(!mask[i])continue;const q=[i];mask[i]=0;for(let n=0;n<q.length;n++){const a=q[n],x=a%cw,y=Math.floor(a/cw);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const u=x+dx,v=y+dy,j=u+v*cw;if(u>=0&&u<cw&&v>=0&&v<ch&&mask[j]){mask[j]=0;q.push(j)}}}if(q.some(a=>{const x=a%cw,y=Math.floor(a/cw);return [[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>x+dx>=0&&x+dx<cw&&y+dy>=0&&y+dy<ch&&out[x+dx+(y+dy)*cw])}))parts.push(q.length)}
    return parts.sort((a,b)=>b-a);
   };
   // The exterior mask includes actual light foreground, but excludes this
   // original image's blank background. Corrected index uses local x/y once.
   const backgroundThreshold=215,sourceBackground=[[10, 10], [430, 10]].map(([x,y])=>Math.min(neutral[(y*w+x)*4],neutral[(y*w+x)*4+1],neutral[(y*w+x)*4+2]));
   // Negative control: a light 20×20 hollow ring encloses one spot. The
   // exterior flood must ignore that interior spot and detect two independent
   // light foreground pixels outside the ring (not a dark-only test).
   const probe=new Uint8ClampedArray(w*h*4).fill(255),paint=(x,y)=>{const i=(y*w+x)*4;probe[i]=235;probe[i+1]=210;probe[i+2]=backgroundThreshold-10;probe[i+3]=255;};
   for(let y=185;y<205;y++)for(let x=70;x<90;x++)if(x<72||x>=88||y<187||y>=203)paint(x,y);
   paint(79,194);const enclosedControl=detached(probe);paint(100,215);paint(101,215);const detachedControl=detached(probe);
   // Attached light ghost outside the dark elbow stroke can pass component
   // connectivity. Near the pulled pose, bound the fringe against the core
   // contour on each row of the registered elbow band.
   const firstInk=(d,y,threshold)=>{for(let x=50;x<=115;x++){const i=(y*w+x)*4;if(Math.min(d[i],d[i+1],d[i+2])<threshold)return x}return 116};
   const elbowSpread=d=>Math.max(...Array.from({length:31},(_,i)=>firstInk(d,220+i,120)-firstInk(d,220+i,215)));
   const elbowProbe=authored.slice(),probeY=232,edge=firstInk(authored,probeY,215);
   for(let x=edge-5;x<edge;x++){const i=(probeY*w+x)*4;elbowProbe[i]=elbowProbe[i+1]=elbowProbe[i+2]=190;}
   const attachedGhostControl=elbowSpread(elbowProbe);
   // Source-calibrated semantic colours: ink, shirt, skin, blank background.
   // At the revealed front torso, the same row must retain its dark outer
   // stroke; a connected white notch is not an exterior detached component.
   const classify=(d,x,y)=>{const i=(y*w+x)*4,R=d[i],G=d[i+1],B=d[i+2],m=Math.min(R,G,B);return m<110?'I':G>R+5&&G>B+3&&R<198?'S':R>G+12&&G>B+10?'K':m>215?'W':'?'};
   const torsoIntegrity=d=>{let missing=0,visible=0,coreWhite=0;
    for(let y=222;y<239;y++){for(let x=134;x<140;x++)if(classify(d,x,y)==='W')coreWhite++;
     if(classify(d,130,y)!=='S')continue;
     for(let x=131;x<149;x++){const v=classify(d,x,y);if(v==='K')break;if(v==='W'){visible++;if(![1,2,3,4].some(dx=>classify(d,x-dx,y)==='I'))missing++;break;}}
    }return {missing,visible,coreWhite};};
   // Count distinct sleeve-hem ink runs before the first stable skin triplet.
   // Two runs are authored (hem top + sleeve edge); four means a duplicated
   // cuff. The probe is centered on the near sleeve, away from elbow crease.
   const cuffIntegrity=d=>{let columns=0,maxRuns=0;
    for(let x=88;x<98;x++){let s='';for(let y=195;y<236;y++)s+=classify(d,x,y);const end=s.indexOf('KKK');if(end<0||s[0]!=='S')continue;columns++;maxRuns=Math.max(maxRuns,(s.slice(0,end).match(/I+/g)||[]).length);}
    return {columns,maxRuns};};
   const createStart=performance.now(),renderer=await createSeatedRowMotionRenderer(canvas,img),createMs=performance.now()-createStart;
   const sourceContacts=Object.fromEntries(Object.entries(rois).map(([k,v])=>[k,hash(neutral,...v)]));
   const sourceMetrics=metrics(neutral,0),authoredMetrics=metrics(authored,20),frames=[];let torsoNegative,cuffNegative;
   for(let frame=0;frame<40;frame++){
    const ts=performance.now();await renderer.prepare(frame);renderer.draw(frame);const renderMs=performance.now()-ts;
    const d=g.getImageData(0,0,w,h).data;let changed=0,outsideDiff=0,nonOpaque=0;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;const different=d[i]!==neutral[i]||d[i+1]!==neutral[i+1]||d[i+2]!==neutral[i+2]||d[i+3]!==neutral[i+3];if(d[i+3]!==255)nonOpaque++;if(different){changed++;if(!(x>=50&&x<328&&y>=171&&y<267)&&!(x>=346&&x<384&&y>=157&&y<251))outsideDiff++}}
    const contours=detached(d),darkContours=detached(d,170);
    if(frame===14){const notch=d.slice(),cuff=d.slice();for(let y=223;y<230;y++)for(let x=135;x<146;x++){const i=(y*w+x)*4;notch[i]=notch[i+1]=notch[i+2]=245;}for(let x=88;x<98;x++){const i=(208*w+x)*4;cuff[i]=cuff[i+1]=cuff[i+2]=50;}
     torsoNegative=torsoIntegrity(notch);cuffNegative=cuffIntegrity(cuff);}

    frames.push({frame,renderMs,contacts:Object.fromEntries(Object.entries(rois).map(([k,v])=>[k,hash(d,...v)])),metrics:metrics(d,frame),elbowSpread:elbowSpread(d),torsoIntegrity:torsoIntegrity(d),cuffIntegrity:cuffIntegrity(d),changed,outsideDiff,nonOpaque,full:hash(d,0,0,w,h),largest:contours[0],detached:contours.slice(1),darkDetached:darkContours.slice(1)});
   }
   return {createMs,sourceContacts,sourceMetrics,authoredMetrics,sourceBackground,backgroundThreshold,enclosedControl,detachedControl,attachedGhostControl,torsoNegative,cuffNegative,frames};
  },{module,asset,rois:ROIS});
  assert(evidence.sourceBackground.every(v=>v>evidence.backgroundThreshold+5),'foreground threshold must exclude the exact source background');
  assert.deepEqual(evidence.enclosedControl,[144]);assert.deepEqual(evidence.detachedControl,[144,2]);assert.notDeepEqual(evidence.enclosedControl,evidence.detachedControl);
  const frames=evidence.frames;assert.equal(frames.length,40);assert.equal(frames[0].changed,0,'neutral must be exact decoded source');
  for(const f of frames){assert.equal(f.outsideDiff,0);assert.equal(f.nonOpaque,0);assert.deepEqual(f.contacts,evidence.sourceContacts);assert(f.largest>3000);assert.deepEqual(f.detached,frames[0].detached,'no detached body/arm/handle/cable contour at frame '+f.frame);assert(f.metrics.longestGap===0,JSON.stringify({frame:f.frame,cable:f.metrics}));assert(f.metrics.gripSkin>300&&f.metrics.gripMetal>150,JSON.stringify({frame:f.frame,grip:f.metrics}));if(f.frame>20)assert.equal(f.full,frames[40-f.frame].full)}
  assert.equal(new Set(frames.map(f=>f.full)).size,21);
  const maxTorsoMissing=Math.max(...frames.map(f=>f.torsoIntegrity.missing)),maxCoreWhite=Math.max(...frames.map(f=>f.torsoIntegrity.coreWhite)),maxCuffRuns=Math.max(...frames.map(f=>f.cuffIntegrity.maxRuns));
  const phase14=frames[14];console.log(engine,'torso and cuff',JSON.stringify({maxTorsoMissing,maxCoreWhite,maxCuffRuns,phase14:{torso:phase14.torsoIntegrity,cuff:phase14.cuffIntegrity},torsoNegative:evidence.torsoNegative,cuffNegative:evidence.cuffNegative}));
  assert(evidence.torsoNegative.missing>=5&&evidence.torsoNegative.coreWhite>=20,'white connected torso-notch negative control not detected');
  assert(evidence.cuffNegative.maxRuns>=3,'duplicate cuff negative control not detected');
  assert(maxTorsoMissing===0&&maxCoreWhite===0,'visible torso stroke or connected torso core lost');
  assert(maxCuffRuns<=2,'duplicated sleeve hem');for(const f of frames.filter(f=>Math.min(f.frame,40-f.frame)>=13&&Math.min(f.frame,40-f.frame)<=18))assert(f.cuffIntegrity.columns>=8,'cuff sample coverage lost');
  const maxLateElbowSpread=Math.max(...frames.filter(f=>f.frame>=14&&f.frame<=26).map(f=>f.elbowSpread));
  console.log(engine,'attached elbow contour',JSON.stringify({maxLateElbowSpread,frame17:frames[17].elbowSpread,attachedGhostControl:evidence.attachedGhostControl}));
  assert(evidence.attachedGhostControl>=5,'attached pale outline negative control not detected');
  assert(maxLateElbowSpread<=2,'attached late-phase elbow ghost: '+maxLateElbowSpread+'px');
  const pull=frames[0].metrics.startX-frames[20].metrics.startX,lift=frames[0].metrics.top-frames[20].metrics.top,gap=frames[20].metrics.gap;
  assert(pull>=80&&pull<=87);assert(lift>=6&&lift<=8);assert(gap>=4&&gap<=8);for(let f=1;f<=20;f++){assert(frames[f].metrics.startX<=frames[f-1].metrics.startX);assert(frames[f].metrics.top<=frames[f-1].metrics.top);assert(frames[f].metrics.gap>=frames[f-1].metrics.gap);}
  rows.push({engine,case:'40-frame source contacts and cable/stack mechanics',pull,lift,gap,source:evidence.sourceMetrics,authored:evidence.authoredMetrics,createMs:evidence.createMs,foregroundThreshold:evidence.backgroundThreshold,sourceBackground:evidence.sourceBackground,negativeControl:{enclosed:evidence.enclosedControl,detach:evidence.detachedControl,attachedGhost:evidence.attachedGhostControl,torso:evidence.torsoNegative,cuff:evidence.cuffNegative},maxTorsoMissing,maxCoreWhite,maxCuffRuns,maxLateElbowSpread,frames});
  console.log(engine,'40-frame mechanical/contact PASS',JSON.stringify({pull,lift,gap,createMs:evidence.createMs,maxRenderMs:Math.max(...frames.map(f=>f.renderMs)),maxCableGap:Math.max(...frames.map(f=>f.metrics.longestGap)),detached:frames.map(f=>f.detached)}));
 }finally{await c.close()}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{await Promise.all([['chromium',chromium],['webkit',webkit]].map(async([name,engine])=>{const b=await engine.launch();try{await geometry(b,name,origin);if(process.env.QA_GEOMETRY_ONLY!=='1'){for(const width of [320,375,390])for(const locale of ['zh-TW','en'])for(const surface of ['catalog','search','detail'])await live(b,name,origin,width,locale,surface);for(const locale of ['zh-TW','en'])for(const mode of ['controls','reduced','source404','renderer404','offscreen'])await fallback(b,name,origin,mode,locale)}}finally{await b.close()}}));assert.equal(rows.length,process.env.QA_GEOMETRY_ONLY==='1'?2:58);if(process.env.QA_RESULT)fs.writeFileSync(process.env.QA_RESULT,JSON.stringify(rows,null,2));console.log('PASS',rows.length)}finally{server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
