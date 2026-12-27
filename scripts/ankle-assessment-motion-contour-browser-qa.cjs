// Actual built worker + canvas, independent source-region landmarks; both engines.
// QA_DIST supports a negative control on the previous exact built version.
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const {launchBrowser,enginesFor}=require('./motion-qa-autoplay-fixture.cjs');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(process.env.QA_DIST||'dist'),out=process.env.QA_RESULT;
const mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.html':'text/html'};
const server=http.createServer((q,r)=>{const p=new URL(q.url,'http://localhost').pathname,ext=path.extname(p);try{r.setHeader('Content-Type',mime[ext]||'text/html');r.end(fs.readFileSync(path.join(root,ext?p:'index.html')));}catch{r.writeHead(404);r.end();}});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,rows=[];
 try{for(const engine of enginesFor(chromium,webkit)){const b=await launchBrowser(engine);try{
  const p=await b.newPage({viewport:{width:650,height:700},reducedMotion:'reduce'});await p.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await p.goto(origin+'/ankle-mobility');
  const module='/assets/'+fs.readdirSync(path.join(root,'assets')).find(n=>n.startsWith('ankleAssessmentMotionRenderer-'));
  const evidence=await p.evaluate(async module=>{
   const {createAnkleAssessmentMotionRenderer}=await import(module),im=new Image();im.src='/assessment-visuals/ankle-mobility-standalone-stance.webp';await im.decode();
   const c=document.createElement('canvas');c.width=510;c.height=610;const ref=document.createElement('canvas');ref.width=510;ref.height=610;
   const g=ref.getContext('2d');g.setTransform(.72,0,0,.72,0,0);g.drawImage(im,0,0);
   const baseline=g.getImageData(0,0,510,610).data,controller=new AbortController(),renderer=await createAnkleAssessmentMotionRenderer(c,im,controller.signal),ctx=c.getContext('2d');
   const idx=(x,y)=>(y*510+x)*4;
   const different=(a,b,i,j=i)=>[0,1,2,3].some(k=>a[i+k]!==b[j+k]);
   // Hair brown interior and outline; no skin/clothing/background in this ROI.
   const hair=(a)=>{let n=0;for(let y=55;y<140;y++)for(let x=175;x<355;x++){const i=idx(x,y),r=a[i],g=a[i+1],b=a[i+2];if(r>95&&r<216&&g>70&&g<183&&b>60&&b<165&&r-g>5&&r-g<45&&g-b>0&&g-b<40)n++;}return n;};
   const edge=(a,y)=>{for(let x=465;x>=290;x--){const i=idx(x,y);if(Math.max(a[i],a[i+1],a[i+2])<100)return x;}return -1;};
   const baseHair=hair(baseline),baseKnee=edge(baseline,397),rows=[],captures={};
   try{for(let f=0;f<=32;f++){
    await renderer.prepare(f);renderer.draw(f);const a=ctx.getImageData(0,0,510,610).data;
    const shift=f===0?0:Math.max(1,Math.round(34*(1-Math.cos(Math.PI*f/32))/2));
    let rigidDiff=0,supportDiff=0,wallDiff=0;
    // Head, neck, torso, arms and front thigh in undistorted translation region.
    for(let y=50;y<=426;y++)for(let x=178;x<=405;x++)if(different(a,baseline,idx(x+shift,y),idx(x,y)))rigidDiff++;
    // Both original feet, rear knee and resting rear-shin zone; whole floor
    // remains unchanged, not merely a narrow strip below the old fade.
    for(let y=533;y<610;y++)for(let x=0;x<510;x++)if(different(a,baseline,idx(x,y)))supportDiff++;
    for(let y=0;y<533;y++)for(let x=474;x<510;x++)if(different(a,baseline,idx(x,y)))wallDiff++;
    rows.push({frame:f,shift,rigidDiff,supportDiff,wallDiff,hair:hair(a),kneeX:edge(a,397)});
    if([0,8,16,24,32].includes(f)){
     const crop=(x,y,w,h)=>{const temp=document.createElement('canvas');temp.width=w;temp.height=h;temp.getContext('2d').drawImage(c,x,y,w,h,0,0,w,h);return temp.toDataURL();};
     captures[f]={full:c.toDataURL(),upper:crop(145,45,230,285),lower:crop(0,480,465,105)};
    }
   }}finally{controller.abort();}
   return {baseHair,baseKnee,rows,captures};
  },module);
  const {captures,...stats}=evidence;rows.push({engine:engine.name(),...stats});
  if(process.env.QA_IMAGES){fs.mkdirSync(process.env.QA_IMAGES,{recursive:true});for(const [f,crops] of Object.entries(captures))for(const [name,data] of Object.entries(crops))fs.writeFileSync(path.join(process.env.QA_IMAGES,engine.name()+'-'+f+'-'+name+'.png'),Buffer.from(data.split(',')[1],'base64'));}
  await p.close();
 }finally{await b.close();}}
 if(out)fs.writeFileSync(out,JSON.stringify(rows,null,2));
 for(const r of rows){
  assert(r.baseHair>2000&&r.baseKnee>350);
  for(const m of r.rows){
   assert.equal(m.rigidDiff,0,JSON.stringify({engine:r.engine,...m}));
   assert.equal(m.supportDiff,0,JSON.stringify({engine:r.engine,...m}));
   assert.equal(m.wallDiff,0,JSON.stringify({engine:r.engine,...m}));
   assert.equal(m.hair,r.baseHair,JSON.stringify({engine:r.engine,...m}));
   assert(m.kneeX<465,'moving knee cannot approach/cross wall');
  }
  assert(r.rows[32].kneeX-r.baseKnee>=30,'useful partial forward knee movement');
  assert(r.rows[32].kneeX-r.baseKnee<=42,'conservative forward movement without wall contact');
  assert(r.rows.every((m,i)=>!i||m.kneeX>=r.rows[i-1].kneeX),'forward path must not overshoot/reverse');
 }
 console.log('PASS 66 actual rendered phases: rigid original shape, fixed foot/floor/wall, bounded forward knee path');
 }finally{server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
