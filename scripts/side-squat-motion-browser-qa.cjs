// Exact native Chromium/WebKit source-art animation, catalogue/search/detail and lifecycle QA.
// npm run build; node scripts/side-squat-motion-browser-qa.cjs
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.QA_DIST||path.join(__dirname,'../dist'),dir=process.env.QA_ARTIFACT_DIR;
const id='catalog-side-squat',asset='/exercise-visuals/detail/'+id+'/breathing-style-v2.webp',png='/exercise-visuals/movements/'+id+'.png';
const mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname;try{res.setHeader('Content-Type',mime[path.extname(p)]||'text/html');res.setHeader('Cache-Control','no-store');res.end(fs.readFileSync(path.join(root,path.extname(p)?p:'index.html')))}catch{res.writeHead(404);res.end()}});
const rows=[];
async function geometry(b,engine,origin){
 const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});try{
  await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const p=await c.newPage();await p.goto(origin,{waitUntil:'domcontentloaded'});
  const module='/assets/'+fs.readdirSync(path.join(root,'assets')).find(n=>n.startsWith('sideSquatMotionRenderer-')&&n.endsWith('.js'));
  const result=await p.evaluate(async({module,asset})=>{
   const {createSideSquatMotionRenderer}=await import(module),img=new Image();img.src=asset;await img.decode();
   const make=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a;};
   const canvas=make(414,475),g=canvas.getContext('2d',{willReadFrequently:true});
   const source=make(414,475),sg=source.getContext('2d',{willReadFrequently:true});sg.drawImage(img,0,0,827.5,950,0,0,414,475);
   const right=make(414,475),rg=right.getContext('2d',{willReadFrequently:true});rg.drawImage(img,827.5,0,827.5,950,0,0,414,475);
   const W=414,H=475,ref=rg.getImageData(0,0,W,H).data,upright=sg.getImageData(0,0,W,H).data;
   const started=performance.now(),r=await createSideSquatMotionRenderer(canvas,img),created=performance.now()-started;
   const hash=(d,x,y,w,h)=>{let n=2166136261;for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)for(let k=0;k<4;k++)n=Math.imul(n^d[(yy*W+xx)*4+k],16777619);return n>>>0;};
   const bbox=(d,x0,y0,x1,y1)=>{let minX=x1,minY=y1,maxX=-1,maxY=-1;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const k=(y*W+x)*4;if(Math.min(d[k],d[k+1],d[k+2])<185){minX=Math.min(x,minX);minY=Math.min(y,minY);maxX=Math.max(x,maxX);maxY=Math.max(y,maxY);}}return [minX,minY,maxX,maxY];};
   // Connected contours can still be badly warped. Measure outer bent-leg
   // curvature at native resolution (four-row chord second differences).
   function curvature(d){
    const edge=[];for(let y=276;y<=366;y++){let x=30;while(x<200&&Math.min(d[(y*W+x)*4],d[(y*W+x)*4+1],d[(y*W+x)*4+2])>=185)x++;edge.push(x);}
    let sum=0,max=0;for(let i=2;i<edge.length-2;i++){const v=Math.abs(edge[i-2]-2*edge[i]+edge[i+2]);sum+=v;max=Math.max(max,v);}return {sum,max};
   }
   function rightShin(d){
    const centers=[];for(let y=325;y<=373;y++){let l=180,r=390;const at=x=>Math.min(d[(y*W+x)*4],d[(y*W+x)*4+1],d[(y*W+x)*4+2]);while(l<r&&at(l)>=185)l++;while(r>l&&at(r)>=185)r--;centers.push((l+r)/2);}
    const chord=centers.map((v,i)=>Math.abs(v-(centers[0]+(centers.at(-1)-centers[0])*i/(centers.length-1))));return {max:Math.max(...chord),centers};
   }
   // Dark hem stroke must cross the entire calibrated ankle band, not
   // simply preserve the upright geometry. The old F10 loses 7 columns.
   function hemStrokeMissing(d){let missing=0;for(let x=282;x<=306;x++){let darkest=255;for(let y=366;y<387;y++){const i=(y*W+x)*4;darkest=Math.min(darkest,d[i],d[i+1],d[i+2]);}if(darkest>=100)missing++;}return missing;}
   function components(d){
    const bits=new Uint8Array(W*H),outside=new Uint8Array(W*H),queue=[];for(let i=0;i<bits.length;i++)bits[i]=Number(Math.min(d[i*4],d[i*4+1],d[i*4+2])<187);
    const neighbor=(i,dx,dy)=>{const x=i%W+dx,y=Math.floor(i/W)+dy;return x>=0&&x<W&&y>=0&&y<H?y*W+x:-1;};
    for(let i=0;i<bits.length;i++)if((i<W||i>=(H-1)*W||i%W===0||i%W===W-1)&&!bits[i]){outside[i]=1;queue.push(i);}
    for(let i=0;i<queue.length;i++)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const j=neighbor(queue[i],dx,dy);if(j>=0&&!bits[j]&&!outside[j]){outside[j]=1;queue.push(j);}}
    const parts=[];for(let i=0;i<bits.length;i++)if(bits[i]){const q=[i];bits[i]=0;let exterior=false;for(let k=0;k<q.length;k++)for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const j=neighbor(q[k],dx,dy);if(j<0)continue;if(Math.abs(dx)+Math.abs(dy)===1&&outside[j])exterior=true;if(bits[j]){bits[j]=0;q.push(j);}}if(exterior)parts.push(q.length);}return parts.sort((a,b)=>b-a).slice(0,8);
   }
   // Track each edge of the two actual separated leg silhouettes.
   // Split at the largest background opening; a missing leg is invalid.
   function legs(d){
    const leftOuter=[],leftInner=[],rightInner=[],rightOuter=[],widths=[],strokeWidths=[[],[],[],[]];
    for(let y=276;y<=373;y++){
      const at=x=>Math.min(d[(y*W+x)*4],d[(y*W+x)*4+1],d[(y*W+x)*4+2]);
      let l=20,r=W-20;while(l<r&&at(l)>=185)l++;while(r>l&&at(r)>=185)r--;
      let gapL=-1,gapR=-1,maxGap=0;
      for(let x=l+1;x<r;){if(at(x)<185){x++;continue;}const a=x;while(x<r&&at(x)>=185)x++;if(x-a>maxGap){maxGap=x-a;gapL=a;gapR=x;}}
      if(maxGap<5||gapL-l<12||r-gapR<11)return {valid:false,row:y};
      leftOuter.push(l);leftInner.push(gapL-1);rightInner.push(gapR);rightOuter.push(r);widths.push([gapL-l,r-gapR+1]);
      [l,gapL-1,gapR,r].forEach((edge,i)=>{let width=0;for(let x=edge-5;x<=edge+5;x++)if(at(x)<90)width++;strokeWidths[i].push(width);});
    }
    const metric=(a,i)=>{const w=strokeWidths[i].slice(5,-7),variation=w.slice(1).map((v,i)=>Math.abs(v-w[i]));const d1=a.slice(1).map((v,i)=>v-a[i]);const d2=d1.slice(1).map((v,i)=>Math.abs(v-d1[i]));const chord=a.slice(2,-2).map((v,i)=>Math.abs(a[i]-2*v+a[i+4]));return {max:Math.max(...chord),sum:chord.reduce((s,v)=>s+v,0),jag:Math.max(...d2),jagSum:d2.reduce((s,v)=>s+v,0),strokeMin:Math.min(...w),strokeMax:Math.max(...w),strokeVariation:variation.reduce((s,v)=>s+v,0),strokeJump:Math.max(...variation)};};
    return {valid:true,leftOuter:metric(leftOuter,0),leftInner:metric(leftInner,1),rightInner:metric(rightInner,2),rightOuter:metric(rightOuter,3),widths};
   }
   const sheet=make(W*8,H*2),sh=sheet.getContext('2d'),small=make(254*8,292*2),sm=small.getContext('2d'),frames=[];let first,oppositeEndpoint;
   for(let frame=0;frame<80;frame++){
    await r.prepare(frame);const t=performance.now();r.draw(frame);const draw=performance.now()-t;
    const d=g.getImageData(0,0,W,H).data;if(!first)first=d.slice();if(frame===60)oppositeEndpoint=d.slice();
    let supportDiff=0,endpointUpperDiff=0;for(let i=387*W*4;i<d.length;i++)if(d[i]!==upright[i])supportDiff++;if(frame===20)for(let i=0;i<306*W*4;i++)if(d[i]!==ref[i])endpointUpperDiff++;
    const crown=bbox(d,50,0,360,65)[1];const bounds={head:bbox(d,50,crown,360,crown+45),hip:bbox(d,50,220,330,262),bentKnee:bbox(d,35,300,190,326),extendedKnee:bbox(d,160,300,350,326)};
    const opposite=frame>=40;
    const at=(x,y)=>Math.min(d[(y*W+x)*4],d[(y*W+x)*4+1],d[(y*W+x)*4+2]);
    const outer=[],extended=[];
    for(let y=276;y<=373;y++){
      let r=W-20;while(r>200&&at(r,y)>=185)r--;outer.push(r);
      let l=20,h=210;while(l<h&&at(l,y)>=185)l++;while(h>l&&at(h,y)>=185)h--;extended.push((l+h)/2);
    }
    const oppositeKink=Math.max(...outer.slice(2,89).map((v,i)=>Math.abs(outer[i]-2*v+outer[i+4])));
    const leftShin=extended.slice(49),oppositeShin=Math.max(...leftShin.map((v,i)=>Math.abs(v-(leftShin[0]+(leftShin.at(-1)-leftShin[0])*i/(leftShin.length-1)))));
    let oppositeHemMissing=0;for(let x=90;x<=111;x++){let darkest=255;for(let y=366;y<387;y++)darkest=Math.min(darkest,at(x,y));if(darkest>=100)oppositeHemMissing++;}
    frames.push({frame,draw,legEdges:legs(d),oppositeKink,oppositeShin,oppositeHemMissing,support:hash(d,0,387,W,H-387),supportDiff,hemStrokeMissing:hemStrokeMissing(d),endpointUpperDiff,rightShin:rightShin(d),curvature:curvature(d),...bounds,parts:components(d),imageHash:hash(d,0,0,W,H)});
    const i=frame%5===0?frame/5:-1;if(i>=0){sh.drawImage(canvas,i%8*W,Math.floor(i/8)*H);sh.fillStyle='#333';sh.font='18px sans-serif';sh.fillText('Frame '+frame,i%8*W+8,Math.floor(i/8)*H+24);sm.drawImage(canvas,i%8*254,Math.floor(i/8)*292,254,292);sm.fillStyle='#333';sm.font='11px sans-serif';sm.fillText('Frame '+frame,i%8*254+5,Math.floor(i/8)*292+15);}
   }
   // Test-only negative control: a connected artificial knee-edge kink.
   const kink=upright.slice(),ky=325;let kx=30;while(kx<200&&Math.min(kink[(ky*W+kx)*4],kink[(ky*W+kx)*4+1],kink[(ky*W+kx)*4+2])>=185)kx++;
   for(let x=kx-6;x<kx;x++){const i=(ky*W+x)*4;kink[i]=30;kink[i+1]=40;kink[i+2]=40;}
   // Inject an attached inner-edge kink and a missing bent leg; both must
   // fail the same two-edge predicate applied to runtime frames.
   const innerKink=oppositeEndpoint.slice(),missingLeg=oppositeEndpoint.slice(),iy=330;
   let ix=W-20;while(ix>200&&Math.min(innerKink[(iy*W+ix)*4],innerKink[(iy*W+ix)*4+1],innerKink[(iy*W+ix)*4+2])>=185)ix--;
   while(ix>200&&Math.min(innerKink[(iy*W+ix)*4],innerKink[(iy*W+ix)*4+1],innerKink[(iy*W+ix)*4+2])<185)ix--;
   for(let x=ix-7;x<=ix+1;x++){const i=(iy*W+x)*4;innerKink[i]=30;innerKink[i+1]=40;innerKink[i+2]=40;}
   for(let y=276;y<=373;y++)for(let x=200;x<W;x++){const i=(y*W+x)*4;missingLeg.set(oppositeEndpoint.subarray((y*W+W-1)*4,(y*W+W-1)*4+4),i);}
   return {negativeInner:legs(innerKink),negativeMissing:legs(missingLeg),negativeCurvature:curvature(kink),created,supportPixels:W*(H-387),reference:{head:bbox(ref,85,46,240,91),hip:bbox(ref,50,220,330,262),bentKnee:bbox(ref,35,300,190,326),extendedKnee:bbox(ref,160,300,350,326),components:components(ref),curvature:curvature(ref),rightShin:rightShin(ref)},frames,sheet:sheet.toDataURL('image/png'),small:small.toDataURL('image/png')};
  },{module,asset});
  if(dir){fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,engine+'-contact.png'),Buffer.from(result.sheet.split(',')[1],'base64'));fs.writeFileSync(path.join(dir,engine+'-small.png'),Buffer.from(result.small.split(',')[1],'base64'));}
  delete result.sheet;delete result.small;
  console.log(JSON.stringify({engine,case:'source geometry',created:result.created,supportPixels:result.supportPixels,reference:result.reference,frame0:result.frames[0],frame10:result.frames[10],frame20:result.frames[20],maxSupportDiff:Math.max(...result.frames.map(f=>f.supportDiff)),maxDetached:Math.max(...result.frames.map(f=>f.parts[1]||0)),maxDraw:Math.max(...result.frames.map(f=>f.draw))}));
  rows.push({engine,case:'source geometry',...result});
  assert.equal(new Set(result.frames.map(f=>f.support)).size,1,'stationary support drift');
  assert(result.frames.every(f=>f.supportDiff===0),'fixed shoes differ from exact upright source');
  assert(result.frames.slice(0,40).every(f=>f.hemStrokeMissing===0),'right ankle hem stroke has missing columns');
  assert(result.frames.slice(0,40).every(f=>f.rightShin.max<=3),'extended right shin bends away from the approved straight contour');
  assert.equal(result.frames[20].endpointUpperDiff,0,'approved endpoint turn, shoulder and knee art must be exact above ankle registration');
  assert(result.frames.slice(0,40).every(f=>f.curvature.max<=2),'connected bent-leg outline has a sharp kink');
  assert(result.negativeCurvature.max>2,'contour negative control failed');
  const a=result.frames[0],z=result.frames[20],ref=result.reference;
  assert(a.head[0]-z.head[0]>=45&&z.head[1]-a.head[1]>=25,'head does not shift and lower visibly');
  assert(Math.abs(z.head[0]-ref.head[0])<=4&&Math.abs(z.head[1]-ref.head[1])<=4,'terminal head source mismatch');
  assert(Math.abs(z.bentKnee[0]-ref.bentKnee[0])<=4&&Math.abs(z.extendedKnee[2]-ref.extendedKnee[2])<=4,'terminal knee source mismatch');
  assert(result.frames.every(f=>(f.parts[1]||0)<=Math.max(5,ref.components[1]||0)),'detached exterior contour');
  assert(result.frames.slice(40).every(f=>f.oppositeKink<=2&&f.oppositeShin<=3),'opposite-side bent knee or extended shin contour exceeds original gate');
  // Preserve the approved right-side maximum four-row curvature bounds:
  // outer <=2, inner <=4; retain an unbroken 2+ px source-dark stroke.
  // The missing-leg, inner-edge and original outer-kink controls are
  // separate from the signed direction assertion.
  const edgeOK=e=>e.valid&&e.rightOuter.max<=2&&e.rightInner.max<=4&&[e.rightOuter,e.rightInner].every(v=>v.strokeMin>=2&&v.strokeMax<=6&&v.strokeJump<=3);
  assert(result.frames.slice(40).every(f=>edgeOK(f.legEdges)),'opposite inner/outer leg contour or source-dark stroke missing/ragged');
  assert(!edgeOK(result.negativeInner),'injected inner-edge kink negative control escaped');
  assert(!edgeOK(result.negativeMissing),'missing opposite bent leg negative control escaped');
  assert(result.frames.slice(40).every(f=>f.oppositeHemMissing===0),'opposite extended ankle hem stroke missing');
  const headX=f=>(f.head[0]+f.head[2])/2;
  const bilateral=f=>f.length===80&&f[0].imageHash===f[40].imageHash&&headX(f[20])<headX(f[0])-45&&headX(f[60])>headX(f[0])+45&&f[60].head[1]>f[0].head[1]+25;
  assert(bilateral(result.frames),'signed opposite transfer or exact neutral return missing');
  assert(!bilateral([...result.frames.slice(0,40),...result.frames.slice(0,40)]),'right-only repetition negative control failed');
  assert(new Set(result.frames.map(f=>f.imageHash)).size>=40,'insufficient actual bilateral motion');
  for(let i=1;i<20;i++){assert.equal(result.frames[i].imageHash,result.frames[40-i].imageHash,'right return differs');assert.equal(result.frames[40+i].imageHash,result.frames[80-i].imageHash,'opposite return differs');}
 }finally{await c.close();}
}
function fixture({origin,locale,id}){
 if(location.origin!==origin)return;
 localStorage.setItem('rehab.language.v1',locale);localStorage.setItem('rehab.onboardingSeen.v1','true');
 window.__sideSquatFrames=[];
 const reset=CanvasRenderingContext2D.prototype.resetTransform;
 const fingerprint=(g,x,y,w,h)=>{const d=g.getImageData(x,y,w,h).data;let v=2166136261;for(let i=0;i<d.length;i++)v=Math.imul(v^d[i],16777619);return v>>>0;};
 CanvasRenderingContext2D.prototype.resetTransform=function(){const result=reset.call(this),t=this.canvas;
  if(t.width===414&&t.height===475&&t.closest('[data-exercise-motion]')&&(location.pathname==='/exercise/'+id||t.closest('article')?.querySelector('a[href^="/exercise/'+id+'"]'))){
   const a=window.__sideSquatFrames;if(a.length<400){
    const d=this.getImageData(50,0,310,100).data;let crown=100,l=310,r=-1;
    for(let y=0;y<100;y++)for(let x=0;x<310;x++){const k=(y*310+x)*4;if(Math.min(d[k],d[k+1],d[k+2])<185){crown=Math.min(y,crown);if(y<crown+32){l=Math.min(l,x);r=Math.max(r,x);}}}
    a.push([fingerprint(this,45,5,320,380),fingerprint(this,0,387,414,88),fingerprint(this,45,390,310,43),(l+r)/2+50,crown]);
   }
  }return result;
 };
}
async function setup(b,origin,width,locale,mode){
 const c=await b.newContext({viewport:{width,height:844},locale,reducedMotion:mode==='reduced'?'reduce':'no-preference',serviceWorkers:'block'}),errors=[];
 await c.addInitScript(fixture,{origin,locale,id});
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();if(mode==='source404'&&u.pathname===asset)return r.fulfill({status:404,body:'missing'});if(mode==='renderer404'&&u.pathname.includes('sideSquatMotionRenderer')&&u.pathname.endsWith('.js'))return r.fulfill({status:404,body:'missing'});return r.continue();});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));return {p,c,errors};
}
async function mount(p,origin,surface,locale){
 const query=locale==='en'?'Side Squat':'側蹲';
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
  await p.waitForFunction(()=>window.__sideSquatFrames.length>=241,{},{timeout:45000});
  const frames=await p.evaluate(()=>window.__sideSquatFrames);assert(frames.length>=241);
  const support=new Set(frames.map(f=>f[1])),shoes=new Set(frames.map(f=>f[2]));assert.equal(support.size,1);assert.equal(shoes.size,1);
  assert(new Set(frames.slice(0,80).map(f=>f[0])).size>=40);
  for(let i=0;i<241;i++)assert.deepEqual(frames[i],frames[i%80],'exact deterministic 3-cycle pixel sequence');
  assert(frames[20][3]<frames[0][3]-45&&frames[60][3]>frames[0][3]+45&&frames[40][0]===frames[0][0],'visible bilateral signed cycle missing');
  assert.equal(await m.getAttribute('data-motion-state'),'playing');
  const box=await canvas.boundingBox();assert(box.width<=width+1&&box.height>0);
  assert(!(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth)));assert.deepEqual(errors,[]);
  assert(!await m.getByRole('button',{name:/Play animation|播放動畫/}).count());assert(!await p.locator('a[href^="/session/'+id+'"]').count(),'catalog-only exercise unexpectedly has guided start');
  const logs=await p.evaluate(()=>[localStorage.getItem('rehab.trainingLogs.v2'),localStorage.getItem('rehab.manualWorkouts.v1')]);assert(logs.every(x=>x===null||x==='[]'));
  if(dir&&width===390&&locale==='zh-TW'){await p.waitForFunction(()=>window.__sideSquatFrames.length%80>=59&&window.__sideSquatFrames.length%80<=63);await m.screenshot({path:path.join(dir,engine+'-'+surface+'-390.png')});}
  rows.push({engine,width,locale,surface,case:'3 exact cycles',draws:frames.length,unique:new Set(frames.slice(0,80).map(f=>f[0])).size,support:support.size,shoes:shoes.size,view:[Math.round(box.width),Math.round(box.height)]});console.log(JSON.stringify(rows.at(-1)));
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
   await p.waitForFunction(()=>window.__sideSquatFrames.length>=5);await toggleMotion(p);
   await p.waitForFunction(()=>document.querySelector('#overview [data-exercise-motion]')?.getAttribute('data-motion-state')==='paused');
   assert(!(await canvas.isVisible()));assert(await image.isVisible());const n=await p.evaluate(()=>window.__sideSquatFrames.length);await p.waitForTimeout(350);assert.equal(await p.evaluate(()=>window.__sideSquatFrames.length),n);
   await toggleMotion(p);await m.scrollIntoViewIfNeeded();await p.waitForFunction(n=>window.__sideSquatFrames.length>n,n);
  }else{
   await p.waitForFunction(mode=>{const w=document.querySelector('#overview [data-exercise-motion]');return mode==='reduced'?w?.getAttribute('data-motion-state')==='reduced':['failed','fallback'].includes(w?.getAttribute('data-motion-state'));},mode,{timeout:12000});
   assert(!(await canvas.isVisible()));assert(await image.isVisible());const expected=mode==='source404'?png:asset;
   await p.waitForFunction(expected=>{const i=document.querySelector('#overview [data-exercise-motion] picture img');return i?.complete&&i.naturalWidth>0&&i.currentSrc&&new URL(i.currentSrc).pathname===expected;},expected,{timeout:12000});
   assert.equal(await image.evaluate(i=>new URL(i.currentSrc).pathname),expected);assert.equal(await p.evaluate(()=>window.__sideSquatFrames.length),0);
  }
  assert.deepEqual(errors,[]);rows.push({engine,width:375,locale,surface:'detail',case:mode});console.log(JSON.stringify(rows.at(-1)));
 }finally{await c.close();}
}
async function offscreen(b,engine,origin,locale){
 const {p,c,errors}=await setup(b,origin,390,locale,'normal');try{
  const {m,canvas,image}=await mount(p,origin,'catalog',locale);await p.waitForFunction(()=>window.__sideSquatFrames.length>=5);
  await p.evaluate(()=>window.scrollTo(0,0));
  await p.waitForFunction(id=>{const target=[...document.querySelectorAll('article')].find(a=>a.querySelector('a[href^="/exercise/'+id+'"]'));const w=target?.querySelector('[data-exercise-motion]'),cv=w?.querySelector('canvas');const r=w?.getBoundingClientRect();return r&&(r.bottom<=0||r.top>=innerHeight)&&cv?.width===1&&!['playing','held'].includes(w.getAttribute('data-motion-state'));},id,{timeout:12000});
  assert(!(await canvas.isVisible()));assert(await image.isVisible());const n=await p.evaluate(()=>window.__sideSquatFrames.length);await p.waitForTimeout(400);assert.equal(await p.evaluate(()=>window.__sideSquatFrames.length),n);
  await m.scrollIntoViewIfNeeded();await p.waitForFunction(n=>window.__sideSquatFrames.length>n,n,{timeout:12000});
  assert.deepEqual(errors,[]);rows.push({engine,width:390,locale,surface:'catalog',case:'offscreen releases canvas/no draws/resume'});console.log(JSON.stringify(rows.at(-1)));
 }finally{await c.close();}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{await Promise.all([['chromium',chromium],['webkit',webkit]].map(async([name,e])=>{const b=await e.launch();try{await geometry(b,name,origin);if(!process.env.QA_GEOMETRY_ONLY){for(const w of [320,375,390])for(const locale of ['zh-TW','en'])for(const surface of ['catalog','search','detail'])await live(b,name,origin,w,locale,surface);for(const locale of ['zh-TW','en']){for(const mode of ['normal','reduced','source404','renderer404'])await fallback(b,name,origin,mode,locale);await offscreen(b,name,origin,locale);}}}finally{await b.close();}}));assert.equal(rows.length,process.env.QA_GEOMETRY_ONLY?2:58);}finally{server.close();}if(process.env.QA_RESULT)fs.writeFileSync(process.env.QA_RESULT,JSON.stringify(rows,null,2));console.log('PASS',rows.length);
})().catch(e=>{console.error(e);if(process.env.QA_RESULT)fs.writeFileSync(process.env.QA_RESULT,JSON.stringify(rows,null,2));process.exitCode=1;});
