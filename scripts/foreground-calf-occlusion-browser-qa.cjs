// Actual built detail pages: paired outsole closure, independent pivots,
// stationary chair-grip re-composition, fixed floor and exact restored art.
// npm run build; PW_PACKAGE=/path/to/playwright QA_RESULT=/tmp/result.json node scripts/foreground-calf-occlusion-browser-qa.cjs
const { chromium, webkit }=require(process.env.PW_PACKAGE||'playwright');
const {holdMotionObservation,launchBrowser,enginesFor}=require('./motion-qa-autoplay-fixture.cjs');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url');
const root=process.env.DIST_OVERRIDE||path.join(__dirname,'..','dist'),out=process.env.QA_SCREENSHOTS;
const mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html','.json':'application/json'};
const server=http.createServer((q,r)=>{const p=new URL(q.url,'http://localhost').pathname;try{const f=fs.readFileSync(path.join(root,path.extname(p)?p:'index.html'));r.setHeader('Content-Type',mime[path.extname(p)]||'text/html');r.end(f);}catch{r.writeHead(404);r.end();}});
const digest=x=>crypto.createHash('sha256').update(x).digest('hex');
const rows=[];
async function loadGeometry(){
  const {build}=await import('vite');
  const tmp=fs.mkdtempSync(path.join(process.cwd(),'.foreground-calf-qa-'));
  try{
    const entry=path.join(tmp,'entry.ts');fs.writeFileSync(entry,"export {standingCalf,standingCalfFootWarp} from '../src/data/standingCalfMotion'; export {kneeCalfMotion,kneeCalfFootWarp,kneeCalfProgress} from '../src/utils/kneeCalfMotionGeometry';");
    const v=await build({configFile:false,logLevel:'silent',build:{ssr:entry,write:false}}),f=path.join(tmp,'entry.mjs');
    fs.writeFileSync(f,(Array.isArray(v)?v[0].output:v.output).find(o=>o.type==='chunk').code);
    return await import(pathToFileURL(f));
  }finally{fs.rmSync(tmp,{recursive:true,force:true});}
}
// Four-connected flood fill on the *actual canvas pixels*, not a Python port.
// Each cream interior must be enclosed by its own dark outline (no shared
// interior), and the two separate contours must survive every animation frame.
function pixelsInPage(canvas,{seeds,arm,floor,basePixels}){
  const w=canvas.width,h=canvas.height,d=canvas.getContext('2d').getImageData(0,0,w,h).data;
  let hashA=0,hashB=0;for(const v of d){hashA=(hashA+v)>>>0;hashB=(Math.imul(hashB,31)+v)>>>0;}
  const seen=new Uint8Array(w*h),queue=new Int32Array(w*h);const contours=[];
  for(let layer=0;layer<seeds.length;layer++){
    const [x,y]=seeds[layer],s=y*w+x;let start=0,end=0,escaped=false,merged=false;
    const open=i=>Math.max(d[4*i],d[4*i+1],d[4*i+2])>=150;
    if(!open(s))return {error:'seed lies on outline',seeds};
    if(seen[s])return {error:'two shoe interiors merge',seeds};
    queue[end++]=s;seen[s]=layer+1;
    while(start<end){
      const i=queue[start++],a=i%w,b=Math.floor(i/w);
      if(a<60||a>=w-1||b<500||b>=h-1){escaped=true;break;}
      for(const j of [i-1,i+1,i-w,i+w]){
        if(seen[j]&&seen[j]!==layer+1){merged=true;break;}
        if(!seen[j]&&open(j)){seen[j]=layer+1;queue[end++]=j;}
      }
      if(merged)break;
    }
    if(escaped||merged)return {error:escaped?'open shoe outline':'two shoe interiors merge',layer,seeds,contours};
    contours.push(end);
  }
  const sample=points=>points.flatMap(([x,y])=>Array.from(d.subarray((y*w+x)*4,(y*w+x)*4+3)));
  const armPixels=sample(arm),floorPixels=sample(floor);
  if(armPixels.length!==arm.length*3||floorPixels.length!==floor.length*3)return {error:"fixed pixel sampling failed"};
  const armMax=basePixels?Math.max(0,...armPixels.map((v,i)=>Math.abs(v-basePixels.armPixels[i]))):0;
  const floorMax=basePixels?Math.max(0,...floorPixels.map((v,i)=>Math.abs(v-basePixels.floorPixels[i]))):0;
  return {hash:[hashA,hashB],contours,armPixels,floorPixels,armMax,floorMax};
}
(async()=>{
 const g=await loadGeometry();
 const cases=[{id:'ankle-calf-raise',kind:'standing',cfg:g.standingCalf,cycle:34,peak:17,seeds:[[405,853],[510,842]],pivots:[[353,873],[407,873]],ranges:[[340,490],[390,540]],warp:(p,far)=>(x,y)=>g.standingCalfFootWarp(x,y,p,far),progress:f=>(1-Math.cos(Math.min(f,34-f)/17*Math.PI))/2},
 {id:'knee-calf-raise',kind:'knee',cfg:g.kneeCalfMotion,cycle:40,peak:16,seeds:[[222,846],[345,844]],pivots:[[281,882],[378,868]],ranges:[[170,294],[265,390]],warp:g.kneeCalfFootWarp,progress:f=>g.kneeCalfProgress((f%40)/40)}];
 const geom=[];
 for(const c of cases){
  assert.equal(digest(fs.readFileSync(path.join(root,c.cfg.source))),c.cfg.sourceSha256);
  for(let phase=0;phase<=c.peak;phase++)for(const far of [false,true]){
   const p=c.progress(phase),fn=c.warp(p,far),[px,py]=c.pivots[+far];
   assert.deepEqual(fn(px,py),[px,py],c.id+' grounded outsole moved');
   let min=Infinity,minRigid=Infinity,maxRigid=-Infinity;
   const [lo,hi]=c.ranges[+far];
   for(let y=775;y<888;y+=2)for(let x=lo;x<=hi;x+=2){
    const a=fn(x,y),b=fn(x+1,y),d=fn(x,y+1),det=(b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0]);
    min=Math.min(min,det);if(y>=825){minRigid=Math.min(minRigid,det);maxRigid=Math.max(maxRigid,det);}
   }
   assert(min>0.1,`${c.id} ${phase} ${far}: foldover or near singular mapping ${min}`);
   assert(Math.abs(minRigid-1)<1e-8&&Math.abs(maxRigid-1)<1e-8,'outsole is no longer rigid');
   geom.push({id:c.id,phase,far,min,minRigid,maxRigid});
  }
 }
 console.log('GEOMETRY PASS',geom.length,'lowest determinant',Math.min(...geom.map(x=>x.min)));
 if(out)fs.mkdirSync(out,{recursive:true});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port;
 try{
  const engineResults=await Promise.allSettled(enginesFor(chromium,webkit).map(async engine=>{const b=await launchBrowser(engine);try{
   for(const width of process.env.QA_WIDTH?[Number(process.env.QA_WIDTH)]:[320,375,390])for(const c of cases.filter(x=>!process.env.QA_ID||x.id===process.env.QA_ID)){
    const ctx=await b.newContext({viewport:{width,height:844},locale:'zh-TW',reducedMotion:'no-preference',serviceWorkers:'block'});
    const shot=async (name,locator)=>{if(out)await locator.screenshot({path:path.join(out,`${engine.name()}-${width}-${c.id}-${name}.png`)});};
    try{
     await ctx.addInitScript(({origin})=>{
      if(location.origin!==origin)return;
      localStorage.setItem('rehab.language.v1','zh-TW');localStorage.setItem('rehab.onboardingSeen.v1','true');
     },{origin});
     await ctx.addInitScript(holdMotionObservation,{origin,syntheticTicks:true});
     await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
     const page=await ctx.newPage();await page.goto(origin+'/exercise/'+c.id);
     const wrap=page.locator('#overview [data-exercise-motion]'),picture=wrap.locator('picture img'),canvas=wrap.locator('canvas'),cue=wrap.locator('[data-heel-lift-cue]');
     await picture.evaluate(i=>i.decode());await cue.waitFor();
     const decodedRaster=async()=>digest(Buffer.from((await picture.evaluate(img=>{
       const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;
       c.getContext('2d').drawImage(img,0,0);return c.toDataURL();
     })).split(',')[1],'base64'));
     const pictureElement=wrap.locator('picture[data-frozen-art-picture]');
     const before=await decodedRaster(),beforeCue=await cue.locator('path').getAttribute('d'),beforeVisual=digest(await pictureElement.screenshot());await shot('static',wrap);
     await page.evaluate(()=>window.__releaseMotionObserver());await canvas.waitFor({state:'visible'});await page.waitForFunction(()=>typeof window.__motionTick==='function');
     const rect=await canvas.boundingBox();assert(rect.width<=width&&rect.width>0,'mobile canvas clipping');
     const toCanvas=([x,y])=>[Math.round((x-c.cfg.offset[0])*c.cfg.scale),Math.round((y-c.cfg.offset[1])*c.cfg.scale)];
     // Fixed interior of the far forearm where the previous alpha fade tore
     // compositing; also sample the floor beyond the moving shoe silhouette.
     const arm=c.kind==='knee'?Array.from({length:11},(_,j)=>Array.from({length:8},(_,i)=>toCanvas([381+i,345+j]))).flat():[];
     const floor=c.kind==='standing'?Array.from({length:7},(_,i)=>toCanvas([555+i*2,873])):Array.from({length:7},(_,i)=>toCanvas([96+i*2,866]));
     const metrics=async(frame,basePixels)=>{
       const p=c.progress(frame),seeds=c.seeds.map((v,i)=>toCanvas(c.warp(p,!!i)(...v)));
       const m=await canvas.evaluate(pixelsInPage,{seeds,arm,floor,basePixels});
       if(m.error){await shot('FAIL-'+frame,canvas);assert.fail(`${engine.name()} ${width} ${c.id} frame ${frame}: ${m.error}`);}
       assert(m.contours.every(n=>n>250&&n<5000),JSON.stringify(m.contours));
       if(m.armMax!==0||m.floorMax!==0){await shot('FIXED-FAIL-'+frame,canvas);assert.fail(`${engine.name()} ${width} ${c.id} frame ${frame} fixed pixels: ${m.armMax}/${m.floorMax}`);}
       return m;
     };
     const raw=async frame=>{if(process.env.QA_RAW_SCREENSHOTS&&out){const data=await canvas.evaluate(c=>c.toDataURL());fs.writeFileSync(path.join(out,engine.name()+'-'+width+'-'+c.id+'-raw-'+frame+'.png'),Buffer.from(data.split(',')[1],'base64'))}};
     const first=await metrics(0);await raw(0);await shot('start',canvas);const basePixels={armPixels:first.armPixels,floorPixels:first.floorPixels};
     const phases=[];let lateTicks=0;const timeStart=Date.now();
     for(let frame=1;frame<=c.cycle;frame++){
      const current=await page.evaluate(()=>window.__motionDraws);const deadline=Date.now()+4000;let next=current;
      while(next===current&&Date.now()<deadline){
       next=await page.evaluate(()=>{window.__motionTick?.();return window.__motionDraws;});
       if(next===current){lateTicks++;await page.waitForTimeout(15);}
      }
      assert.equal(next,current+1,'frame not prepared or draw count jumped');
      const m=await metrics(frame,basePixels);await raw(frame);phases.push({frame,contours:m.contours,armMax:m.armMax,floorMax:m.floorMax,hash:m.hash});
      if([1,Math.floor(c.peak/2),c.peak,c.cycle].includes(frame))await shot('frame-'+frame,canvas);
     }
     assert.deepEqual(phases.at(-1).hash,first.hash,'return differs from exact approved crop');
     assert.notDeepEqual(phases[c.peak-1].hash,first.hash,'peak unchanged');
     await page.waitForFunction(()=>document.querySelector('[data-exercise-motion]').dataset.motionState==='held');await page.emulateMedia({reducedMotion:'reduce'});await cue.waitFor();assert.equal(await decodedRaster(),before,'reduced-motion restore decoded pixels differ from approved paired art');assert.equal(await cue.locator('path').getAttribute('d'),beforeCue,'restored cue geometry differs');assert.equal(digest(await pictureElement.screenshot()),beforeVisual,'restored rendered picture bytes differ');await shot('restore',wrap);
     const row={engine:engine.name(),width,id:c.id,canvas:[rect.width,rect.height],phases,lateTicks,wallMs:Date.now()-timeStart};rows.push(row);
     console.log('PASS',engine.name(),width,c.id,'frames',phases.length,'late polling',lateTicks);
     if(process.env.QA_RESULT)fs.writeFileSync(process.env.QA_RESULT,JSON.stringify({geom,rows},null,2));
    }finally{await ctx.close();}
   }
  }finally{await b.close();}}));
  const rejected=engineResults.find(result=>result.status==='rejected');if(rejected)throw rejected.reason;
  console.log('ALL PASS',rows.length,'profiles',rows.reduce((s,r)=>s+r.phases.length,0),'rendered phases');
 }finally{server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
