// #526 exact authored finite posture frames, guide-only auto visibility and lifecycle.
// npm run build; node scripts/build-breathing-standalone.mjs /absolute/new/site; QA_STANDALONE=/absolute/new/site node scripts/wall-breath-autoplay-browser-qa.cjs
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=process.env.QA_DIST||path.resolve(__dirname,'../dist'),standalone=process.env.QA_STANDALONE,dir=process.env.QA_ARTIFACT_DIR;
const source='wall-kneel-hinge.webp',selector='[data-guide-motion="'+source+'"]',sha='e9772a2c7731869a0a08c2f7e52bc5123e12998352c0d25d25f6403a50eaff44';
const mime={'.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname,stand=p.startsWith('/standalone/'),file=path.join(stand?standalone||root:root,stand?p.slice(12):p);try{res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');res.end(fs.readFileSync(file));}catch{res.writeHead(404);res.end();}});
const rows=[];const report=row=>{rows.push(row);console.log(JSON.stringify(row));};
function fixture(){
 const q=window.__wallQA={workers:0,live:0,frames:[],visibleAt:null,maxActive:0,errors:[],requests:[]},Native=Worker,IO=IntersectionObserver;
 const hex=bytes=>Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
 window.Worker=class extends Native{
  constructor(url,options){super(url,options);this.wall=String(url).includes('wall-breath-motion.worker');if(this.wall){q.workers++;q.live++;this.on=false;}}
  postMessage(data,transfer){if(this.wall)q.requests.push(data.kind==='frame'?data.frame:'init');return super.postMessage(data,transfer??[]);}
  terminate(){if(this.wall&&!this.on){this.on=true;q.live--;}return super.terminate();}
 };
 window.IntersectionObserver=class extends IO{constructor(callback,options){super((entries,observer)=>{for(const e of entries)if(e.target.dataset.guideMotion==='wall-kneel-hinge.webp'&&e.intersectionRatio>=.25&&q.visibleAt===null)q.visibleAt=performance.now();callback(entries,observer)},options);}};
 new MutationObserver(entries=>{
  q.maxActive=Math.max(q.maxActive,document.querySelectorAll('[data-guide-motion-state="loading"],[data-guide-motion-state="playing"]').length);
  for(const e of entries)if(e.attributeName==='data-guide-motion-phase'&&e.target.dataset.guideMotion==='wall-kneel-hinge.webp'&&e.target.hasAttribute('data-guide-motion-phase')){
   const c=e.target.querySelector('canvas'),n=Number(e.target.dataset.guideMotionPhase);if(c.width!==510||c.height!==320)continue;
   const raw=c.getContext('2d').getImageData(0,0,510,320).data.slice(),entry={n,time:performance.now(),digest:null};q.frames.push(entry);
   crypto.subtle.digest('SHA-256',raw).then(d=>entry.digest=hex(d),e=>q.errors.push(String(e)));
  }
 }).observe(document,{subtree:true,attributes:true,attributeFilter:['data-guide-motion-phase','data-guide-motion-state']});
 window.addEventListener('unhandledrejection',e=>q.errors.push(String(e.reason)));
}
async function setup(browser,origin,width,locale,mode='normal',prefix='breathing'){
 const c=await browser.newContext({viewport:{width,height:844},locale,reducedMotion:mode==='reduced'?'reduce':'no-preference',serviceWorkers:'block'}),errors=[];
 await c.addInitScript(fixture);
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();
  if(['webp404','dual404'].includes(mode)&&u.pathname.endsWith('/'+source)||mode==='dual404'&&u.pathname.endsWith('/'+source.replace('.webp','.png'))||mode==='worker404'&&u.pathname.endsWith('/wall-breath-motion.worker.js')||mode==='module404'&&u.pathname.endsWith('/wall-breath-preview.js'))return r.fulfill({status:404,body:'missing'});
  return r.continue();
 });
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/'+prefix+'/index.html',{waitUntil:'domcontentloaded'});
 // Browser locale coverage only. The breathing guide itself is Traditional Chinese.
 const actualLocale=await p.evaluate(()=>navigator.language);
 // WebKit may normalize a language-only locale to the platform region.
 assert.equal(actualLocale.toLowerCase().split('-')[0],locale.toLowerCase().split('-')[0]);
 if(locale==='zh-TW')assert.equal(actualLocale.toLowerCase(),'zh-tw');
 assert.equal(await p.locator('html').getAttribute('lang'),'zh-Hant');
 assert.match(await p.locator('button[data-tab="guide"]:visible').first().innerText(),/圖解/);
 return {p,c,errors};
}
async function guide(p){
 await p.locator('button[data-tab="guide"]:visible').click();
 const stage=p.locator(selector),diagram=stage.locator('xpath=ancestor::section[contains(@class,"diagram")]');
 assert.equal(await stage.count(),1);assert.equal(await stage.isVisible(),false,'Step 2 must not be displayed before selection');
 assert.equal(await p.evaluate(()=>window.__wallQA.workers),0);
 await diagram.locator('[data-figure-delta="1"]').click();await stage.evaluate(el=>el.scrollIntoView({block:'center'}));
 assert(await stage.isVisible());return {stage,diagram};
}
async function geometry(browser,engine,origin){
 const {p,c}=await setup(browser,origin,390,'zh-TW');try{
  const result=await p.evaluate(async({origin,source})=>{
   const {createWallBreathPixels}=await import(origin+'/breathing/wall-breath-motion-pixels.js'),{createWallBreathRenderer}=await import(origin+'/breathing/wall-breath-preview.js');
   const im=new Image();im.src=origin+'/breathing/assets/exercises/'+source;await im.decode();
   const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
   const s=canvas(1000,627),sg=s.getContext('2d',{willReadFrequently:true}),b=canvas(510,320),bg=b.getContext('2d',{willReadFrequently:true}),a=canvas(510,320),ag=a.getContext('2d',{willReadFrequently:true});
   sg.drawImage(im,0,0,1000,627);bg.setTransform(.51,0,0,.51,0,0);bg.drawImage(s,0,0);
   const raw=sg.getImageData(0,0,1000,627).data,base=bg.getImageData(0,0,510,320).data,compute=createWallBreathPixels(raw,base);
   const r=await createWallBreathRenderer(a,im),hex=v=>Array.from(new Uint8Array(v),x=>x.toString(16).padStart(2,'0')).join(''),frames=[];
   function locateHip(base,actual){
    // Match the authored hip/waist patch in the rendered canvas, independent of the mesh.
    let best=Infinity,match=null;
    for(let dy=-9;dy<=9;dy++)for(let dx=-11;dx<=11;dx++){
     let cost=0;
     for(let y=166;y<226;y+=2)for(let x=283;x<347;x+=2){
      const i=4*(510*y+x),j=i+4*(510*dy+dx);
      for(let k=0;k<4;k++)cost+=Math.abs(base[i+k]-actual[j+k]);
     }
     if(cost<best){best=cost;match=[dx,dy];}
     else if(cost===best)match=null;
    }
    if(!match)throw new Error('Ambiguous hip landmark');
    return match;
   }
   let supportPixels=0;for(let y=0;y<320;y++)for(let x=0;x<510;x++)if(x+.5<=185*.51||y+.5>=595*.51||x+.5>=550*.51&&y+.5>=550*.51)supportPixels++;
   for(let f=0;f<49;f++){
    const prepared=f===48?base:compute(f);const e=canvas(510,320),eg=e.getContext('2d',{willReadFrequently:true});eg.putImageData(new ImageData(prepared,510,320),0,0);const expected=f===48?base:eg.getImageData(0,0,510,320).data;await r.prepare(f);r.draw(f);const actual=ag.getImageData(0,0,510,320).data;
    let diff=0,changed=0,supportDiff=0;for(let i=0;i<actual.length;i++){if(actual[i]!==expected[i])diff++;if(actual[i]!==base[i]){changed++;const x=Math.floor(i/4)%510,y=Math.floor(i/(510*4));if(x+.5<=185*.51||y+.5>=595*.51||x+.5>=550*.51&&y+.5>=550*.51)supportDiff++;}}
    frames.push({f,diff,changed,supportDiff,hip:f%12===0?locateHip(base,actual):null,sha:hex(await crypto.subtle.digest('SHA-256',actual))});
   }
   r.dispose();return {frames,supportPixels};
  },{origin,source});
  console.log('GEOMETRY',engine,JSON.stringify({first:result.frames[0],last:result.frames[48],maxDiff:Math.max(...result.frames.map(f=>f.diff)),maxSupport:Math.max(...result.frames.map(f=>f.supportDiff))}));
  assert(result.frames.every(f=>f.diff===0&&f.supportDiff===0));assert(result.frames[0].changed>400&&result.frames[48].changed===0);
  function entersHinge(points){
   // Facing left, the hip travels back (right) and down into the original pose.
   // The midpoint is halfway home within a pixel of integer matching error.
   return points.length===5&&points[0][0]<=-4&&points[0][1]<=-2&&
    points[4][0]===0&&points[4][1]===0&&
    points[2].every((v,k)=>Math.abs(v-points[0][k]/2)<=1)&&
    points.every(([x,y],i)=>!i||(x>=points[i-1][0]&&y>=points[i-1][1]&&
     (x>points[i-1][0]||y>points[i-1][1])));
  }
  assert(entersHinge(result.frames.filter(frame=>frame.hip).map(frame=>frame.hip)),'hip must travel back and down to the authored endpoint');
  assert(new Set(result.frames.map(f=>f.sha)).size>=45);
  report({engine,case:'49 native phases exact prior mesh source parity',...result});return result.frames.map(f=>f.sha);
 }finally{await c.close();}
}
async function normal(browser,engine,origin,width,locale,expected,prefix){
 const {p,c,errors}=await setup(browser,origin,width,locale,'normal',prefix);try{
  const {stage,diagram}=await guide(p),beforeFocus=await p.evaluate(()=>{window.__wallFocus=document.activeElement;return document.activeElement.tagName;});
  await p.waitForFunction(sel=>document.querySelector(sel)?.dataset.guideMotionState==='playing',selector,{timeout:8000});
  assert(await stage.locator('canvas').isVisible());assert.equal(await stage.locator('.motion-overlay').first().evaluate(e=>getComputedStyle(e).visibility),'hidden');
  if(dir&&width===320&&locale==='zh-TW'){
    await p.waitForFunction(sel=>Number(document.querySelector(sel)?.dataset.guideMotionPhase)>=20,selector);await stage.screenshot({path:path.join(dir,engine+'-'+prefix+'-320-mid.png')});
  }
  await p.waitForFunction(sel=>document.querySelector(sel)?.dataset.guideMotionState==='held'&&window.__wallQA.frames.length===49&&window.__wallQA.frames.every(f=>f.digest),selector,{timeout:14000});
  const q=await p.evaluate(()=>window.__wallQA);assert.deepEqual(q.frames.map(f=>f.n),Array.from({length:49},(_,i)=>i));assert.deepEqual(q.frames.map(f=>f.digest),expected);assert.equal(q.live,0);assert.equal(q.workers,1);assert.equal(q.maxActive,1);
  assert(await p.evaluate(()=>document.activeElement===window.__wallFocus),'unsolicited focus: '+beforeFocus);
  await p.waitForTimeout(350);assert.equal(await p.evaluate(()=>window.__wallQA.frames.length),49,'held pose must not rock/restart');
  // Frame events alone cannot detect a silent canvas clear or fallback during the hold.
  assert.equal(await stage.getAttribute('data-guide-motion-state'),'held');
  assert(await stage.locator('canvas').isVisible());
  const heldDigest=await stage.locator('canvas').evaluate(async c=>{
   const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
   const hash=await crypto.subtle.digest('SHA-256',pixels);
   return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
  });
  assert.equal(heldDigest,expected[48],'held canvas must retain the final authored pose');
  assert(!await stage.getByRole('button').count());assert(!await p.locator('[data-wall-breath-toggle],[data-wall-breath-restore]').count());assert(await stage.locator('img').getAttribute('src')==='assets/exercises/'+source.replace('.webp','.png'));
  const box=await stage.boundingBox();assert(box.width<=width&&box.height>0);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.equal(await p.evaluate(()=>localStorage.length),0);assert.deepEqual(errors,[]);assert.deepEqual(q.errors,[]);
  if(dir&&width===320&&locale==='zh-TW')await stage.screenshot({path:path.join(dir,engine+'-'+prefix+'-320-held.png')});
  // A completed entry releases its canvas offscreen, then enters once per fresh exposure.
  if(width===375){
   await p.evaluate(()=>window.scrollTo(0,0));
   await p.waitForFunction(sel=>{
    const el=document.querySelector(sel),rect=el.getBoundingClientRect();
    return rect.top>=innerHeight&&el.dataset.guideMotionState==='fallback'&&el.querySelector('canvas').width===1;
   },selector,{timeout:5000});
   assert(await stage.locator('canvas').isHidden());
   assert(await stage.locator('img').evaluate(img=>img.complete&&img.naturalWidth>0&&getComputedStyle(img).visibility==='visible'));
   await p.waitForTimeout(350);
   assert.deepEqual(await p.evaluate(()=>[window.__wallQA.frames.length,window.__wallQA.workers,window.__wallQA.live]),[49,1,0]);
   await stage.scrollIntoViewIfNeeded();
   await p.waitForFunction(sel=>document.querySelector(sel)?.dataset.guideMotionState==='held'&&window.__wallQA.frames.length>=98&&window.__wallQA.frames.every(f=>f.digest),selector,{timeout:14000});
   await p.waitForTimeout(500);
   const again=await p.evaluate(()=>window.__wallQA);
   assert.equal(again.workers,2);assert.equal(again.live,0);assert.equal(again.maxActive,1);
   assert.deepEqual(again.frames.slice(49).map(f=>f.n),Array.from({length:49},(_,i)=>i));
   assert.deepEqual(again.frames.slice(49).map(f=>f.digest),expected);
   assert.equal(await stage.getAttribute('data-guide-motion-state'),'held');
   assert(await stage.locator('canvas').isVisible());assert.deepEqual(again.errors,[]);assert.deepEqual(errors,[]);
  }
  await diagram.locator('[data-figure-delta="1"]').click();await p.waitForFunction(sel=>document.querySelector(sel)?.querySelector('canvas').width===1,selector);assert.equal(await diagram.locator('figure.is-selected canvas').count(),0);assert(await diagram.locator('figure.is-selected .motion-overlay').first().isVisible());assert.equal(await p.evaluate(()=>window.__wallQA.live),0);
  report({engine,prefix,width,locale,uiLanguage:'zh-Hant',heldReentryChecked:width===375,case:'49 exact finite guide frames + held/no worker + Step3 static',firstVisibleMs:q.frames[0].time-q.visibleAt,actualFirstMoveMs:q.frames[0].time-q.visibleAt,durationMs:q.frames[48].time-q.frames[0].time,frames:49,maxActive:q.maxActive,view:[Math.round(box.width),Math.round(box.height)]});
 }finally{await c.close();}
}
async function lifecycle(browser,engine,origin,mode,locale){
 const {p,c,errors}=await setup(browser,origin,375,locale,mode);try{
  if(mode==='picker'){
   await p.locator('[data-picker-move="2"]').click();const picker=p.locator('#practice-picker');assert(await picker.isVisible());assert.equal(await picker.locator('canvas,[data-guide-motion]').count(),0);assert.match(await picker.locator('img').first().getAttribute('src'),/wall-kneel-setup.png$/);assert.equal(await p.evaluate(()=>window.__wallQA.workers),0);await picker.locator('[data-detail="2"]').click();assert.equal(await picker.isVisible(),false);assert.equal(await p.locator(selector).isVisible(),false);assert.equal(await p.evaluate(()=>window.__wallQA.workers),0);
  }else{
   const {stage,diagram}=await guide(p);
   if(['reduced','webp404','dual404','worker404','module404'].includes(mode)){
    const state=mode==='reduced'?'reduced':mode==='webp404'||mode==='dual404'?'fallback':'failed';
    await p.waitForFunction(([s,state])=>document.querySelector(s)?.dataset.guideMotionState===state,[selector,state],{timeout:9000});
    assert(await stage.locator('canvas').isHidden());assert.equal(await p.evaluate(()=>window.__wallQA.live),0);assert.equal(await p.evaluate(()=>window.__wallQA.frames.length),0);
    if(mode==='dual404')await stage.locator('.guide-motion-error').waitFor({state:'visible'});
    else{await p.waitForFunction(([s,mode])=>{const i=document.querySelector(s+' img');return i.complete&&i.naturalWidth===1584&&i.currentSrc.endsWith(mode==='webp404'?'wall-kneel-hinge.png':'wall-kneel-hinge.webp')},[selector,mode]);assert(await stage.locator('.motion-overlay').first().isVisible());}
   }else{
    await p.waitForFunction(()=>window.__wallQA.frames.length>=5);
    if(mode==='offscreen')await p.evaluate(()=>window.scrollTo(0,0));
    if(mode==='step-change')await diagram.locator('[data-figure-delta="1"]').click();
    if(mode==='reduce-live')await p.emulateMedia({reducedMotion:'reduce'});
    if(mode==='nav')await p.locator('button[data-tab="today"]:visible').click();
    if(mode==='enlarge')await diagram.locator('figure.is-selected [data-enlarge]').click();
    if(mode==='global-pause'){await p.locator('main [data-guide-motion-options] summary').click();await p.locator('main [data-guide-motion-control]').click();}
    await p.waitForFunction(()=>window.__wallQA.live===0,{},{timeout:9000});
    const count=await p.evaluate(()=>window.__wallQA.frames.length);await p.waitForTimeout(350);assert.equal(await p.evaluate(()=>window.__wallQA.frames.length),count);
    if(mode==='enlarge'){assert(await p.locator('#figure-dialog').isVisible());assert.equal(await p.locator('#figure-dialog canvas').count(),0);assert(await p.locator('#figure-image').isVisible());await p.locator('#close-figure').click();}
    if(mode==='offscreen'){assert(await stage.locator('canvas').isHidden());assert.equal(await stage.locator('canvas').evaluate(e=>e.width),1);await stage.scrollIntoViewIfNeeded();await p.waitForFunction(()=>window.__wallQA.workers===2);}
    if(mode==='step-change'){assert.equal(await diagram.locator('figure.is-selected canvas').count(),0);assert(await diagram.locator('figure.is-selected .motion-overlay').first().isVisible());}
    if(mode==='reduce-live'||mode==='global-pause'){assert(await stage.locator('canvas').isHidden());assert(await stage.locator('.motion-overlay').first().isVisible());}
   }
  }
  assert.deepEqual(errors,[]);assert.deepEqual(await p.evaluate(()=>window.__wallQA.errors),[]);assert.equal(await p.evaluate(()=>localStorage.length),0);report({engine,prefix:'breathing',width:375,locale,uiLanguage:'zh-Hant',case:mode});
 }finally{await c.close();}
}
(async()=>{if(dir)fs.mkdirSync(dir,{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
try{await Promise.all([['chromium',chromium],['webkit',webkit]].map(async([name,e])=>{const b=await e.launch();try{const expected=await geometry(b,name,origin);
 if(process.env.QA_SPOT){await normal(b,name,origin,320,'zh-TW',expected,'breathing');}
 else{for(const prefix of standalone?['breathing','standalone']:['breathing'])for(const width of [320,375,390])for(const locale of ['zh-TW','en'])await normal(b,name,origin,width,locale,expected,prefix);
 for(const locale of ['zh-TW','en'])for(const mode of ['picker','reduced','webp404','dual404','worker404','module404','offscreen','step-change','reduce-live','nav','enlarge','global-pause'])await lifecycle(b,name,origin,mode,locale);}
 }finally{await b.close();}}));assert.equal(rows.length,process.env.QA_SPOT?4:standalone?74:62);console.log('PASS',rows.length);
}finally{server.close();if(process.env.QA_RESULT)fs.writeFileSync(process.env.QA_RESULT,JSON.stringify(rows,null,2));}
})().catch(e=>{console.error(e);process.exitCode=1;});
