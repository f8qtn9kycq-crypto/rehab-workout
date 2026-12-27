// Native, opt-in animation quality evidence. npm run build first.
// PW_PACKAGE=... QA_OUTPUT=/tmp/... node scripts/seated-soleus-art-browser-qa.cjs
// QA_DIST may point at another exact local build for baseline comparisons.
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=process.env.QA_DIST||path.join(__dirname,'..','dist');
const output=process.env.QA_OUTPUT;if(!output)throw Error('QA_OUTPUT required');
fs.mkdirSync(output,{recursive:true});
const mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((q,r)=>{let p=new URL(q.url,'http://localhost').pathname;try{let f=fs.readFileSync(path.join(root,path.extname(p)?p:'index.html'));r.setHeader('Content-Type',mime[path.extname(p)]||'text/html');r.end(f)}catch{r.writeHead(404);r.end()}});
const id='ankle-seated-soleus-raise',results=[];
const geometryPath=process.env.QA_GEOMETRY||path.join(__dirname,'../src/data/seatedSoleusMotion.ts');
function minJacobian(warp, bounds, mask) {
  let min=Infinity, nonpositive=0, points=0;
  for(let phase=1;phase<=17;phase++){
    const p=(1-Math.cos(phase/17*Math.PI))/2;
    for(let y=bounds[1];y<=bounds[3];y++)for(let x=bounds[0];x<=bounds[2];x++){
      if(mask&&!mask(x,y))continue;
      const a=warp(x-.5,y,p),b=warp(x+.5,y,p),d=warp(x,y-.5,p),e=warp(x,y+.5,p);
      const det=(b[0]-a[0])*(e[1]-d[1])-(b[1]-a[1])*(e[0]-d[0]);
      min=Math.min(min,det);if(det<=0)nonpositive++;points++;
    }
  }
  return {min,nonpositive,points};
}
const source=path.join(root,'exercise-visuals/detail',id,'breathing-style-v2.webp');
assert.equal(crypto.createHash('sha256').update(fs.readFileSync(source)).digest('hex'),'9b3d7811c6002157ebd0cdcc7c460c6c0baacd1643bed5d3c2196483835da7f2');
(async()=>{
 const {pathToFileURL}=require('node:url');
 const {seatedSoleus:geometry}=await import(pathToFileURL(geometryPath));
 const shoeJacobian=minJacobian(geometry.warp,[142,785,340,880]);
 const hemJacobian=minJacobian(geometry.warp,[285,580,380,620]);
 if(!process.env.QA_BASELINE){assert.equal(shoeJacobian.nonpositive,0,'shoe forward warp foldover');
 assert.equal(hemJacobian.nonpositive,0,'thigh hem forward warp foldover');}
 console.log('SHAPE',JSON.stringify({shoeJacobian,hemJacobian}));
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;try{
await Promise.all([chromium,webkit].map(async eng=>{const b=await eng.launch();try{for(const width of [320,375,390]){
 const c=await b.newContext({viewport:{width,height:844},locale:'zh-TW',reducedMotion:'reduce',serviceWorkers:'block'});
 try{
 await c.addInitScript(({origin})=>{if(location.origin!==origin)return;
 localStorage.setItem('rehab.language.v1','zh-TW');localStorage.setItem('rehab.onboardingSeen.v1','true');
 const si=window.setInterval.bind(window),ci=window.clearInterval.bind(window);
 window.__tick=null;window.__draws=0;
 window.setInterval=(cb,ms,...args)=>{if(ms===100){window.__tick=()=>cb(...args);return 900001}return si(cb,ms,...args)};
 window.clearInterval=i=>{if(i===900001){window.__tick=null;return}return ci(i)};
 const draw=CanvasRenderingContext2D.prototype.drawImage;
 CanvasRenderingContext2D.prototype.drawImage=function(...args){if(this.canvas.matches('[data-exercise-motion] canvas'))window.__draws++;return draw.apply(this,args)};
 },{origin});
 await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 const p=await c.newPage();await p.goto(origin+'/exercise/'+id);
 const wrap=p.locator('#overview [data-exercise-motion]'),picture=wrap.locator('picture img'),canvas=wrap.locator('canvas'),button=n=>wrap.getByRole('button',{name:n,exact:true});
 await picture.evaluate(i=>i.decode());assert.equal(await canvas.count(),0);
 await button('播放動畫').click();await button('繼續動畫').waitFor();await canvas.scrollIntoViewIfNeeded();const rect=await canvas.boundingBox();
 const stem=eng.name()+'-'+width, frames=[];
 const snap=async (phase)=>{
   const raw=await canvas.evaluate(c=>{const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
   const at=(x,y)=>{const i=(y*c.width+x)*4;return [a[i],a[i+1],a[i+2]]};
   const floor=(lo,hi)=>{let max=-1,xs=[];for(let x=lo;x<=hi;x++)for(let y=540;y<610;y++){const [r,g,b]=at(x,y);if(r<90&&g<90&&b<90){if(y>max){max=y;xs=[x]}else if(y===max)xs.push(x)}}return {y:max,xs}};
   const hem=[];for(let x=205;x<=232;x++){let bottom=-1;for(let y=365;y<413;y++){const [r,g,b]=at(x,y);if(r<90&&g<90&&b<90)bottom=y}hem.push(bottom)}
   // Fingerprint two unchanged support/torso rectangles from actual displayed
   // canvas pixels. Same-phase baseline comparison avoids drawing-engine
   // resampling differences between frame zero and interpolated patches.
   const stable=[];
   for(const [x1,y1,x2,y2] of [[258,28,374,287],[240,412,407,582]]){
     let a1=2166136261,a2=0;for(let y=y1;y<=y2;y++)for(let x=x1;x<=x2;x++)for(const v of at(x,y)){a1=Math.imul(a1^v,16777619)>>>0;a2=(a2+v)>>>0}
     stable.push([a1,a2]);
   }
   return {png:c.toDataURL(),near:floor(98,130),far:floor(72,91),hem,stable};
   });
   const rawBytes=Buffer.from(raw.png.split(',')[1],'base64');const hash=crypto.createHash('sha256').update(rawBytes).digest('hex');
   if([0,1,4,8,12,17,34].includes(phase)){
     fs.writeFileSync(path.join(output,stem+'-'+phase+'-raw.png'),rawBytes);
     await canvas.screenshot({path:path.join(output,stem+'-'+phase+'-css.png')});
   }
   frames.push({phase,hash,near:raw.near,far:raw.far,hem:raw.hem,stable:raw.stable});
 };
 await snap(0);await button('繼續動畫').click();await button('暫停動畫').waitFor();
 await p.waitForFunction(()=>typeof window.__tick==='function');
 for(let i=1;i<=34;i++){
   const prev=await p.evaluate(()=>window.__draws);
   for(let k=0;k<100;k++){
     await p.evaluate(()=>window.__tick());if(await p.evaluate(()=>window.__draws)>prev)break;
     await p.waitForTimeout(25);
   }
   assert.equal(await p.evaluate(()=>window.__draws),prev+1,'actual drawn phase did not advance');
   await snap(i);
 }
 assert.equal(frames[0].hash,frames[34].hash,'loop rest identity');
 await button('查看原圖').click();await canvas.waitFor({state:'detached'});
 const nearDrift=Math.max(...frames.map(f=>Math.abs(f.near.y-frames[0].near.y))),farDrift=Math.max(...frames.map(f=>Math.abs(f.far.y-frames[0].far.y)));
 const hemLift=Math.max(...frames.flatMap(f=>f.hem.map((y,i)=>frames[0].hem[i]-y)));
 const hemSlope=Math.max(...frames.flatMap(f=>f.hem.slice(1).map((y,i)=>Math.abs(y-f.hem[i]))));
 if(!process.env.QA_BASELINE){assert(hemLift<=14,'under-seat notch depth '+hemLift);assert(hemSlope<=2,'under-seat abrupt step '+hemSlope);assert(nearDrift<=1,'near contact drift '+nearDrift);assert(farDrift<=1,'far contact drift '+farDrift)}
 if(process.env.QA_COMPARE){
 const baseline=JSON.parse(fs.readFileSync(process.env.QA_COMPARE)).find(a=>a.engine===eng.name()&&a.width===width);
 assert(baseline,'missing matching baseline profile');
 assert.deepEqual(frames.map(f=>f.stable),baseline.frames.map(f=>f.stable),'fixed torso/chair pixels changed');
 assert.equal(frames[0].hash,baseline.frames[0].hash,'source rest image changed');
 }
 results.push({engine:eng.name(),width,canvas:[rect.width,rect.height],nearDrift,farDrift,hemLift,hemSlope,shoeJacobian,hemJacobian,frames});console.log(eng.name(),width,{nearDrift,farDrift,rest:[frames[0].near.y,frames[0].far.y],peak:[frames[17].near.y,frames[17].far.y]});
 fs.writeFileSync(path.join(output,'results.json'),JSON.stringify(results,null,2));
 }finally{await c.close()}
 }}finally{await b.close()}}));
 }finally{server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
