// Actual native raster initialization: abort before first yield completes.
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const {launchBrowser,enginesFor}=require('./motion-qa-autoplay-fixture.cjs');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.QA_DIST||path.resolve('dist'),mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.html':'text/html'};
const server=http.createServer((q,r)=>{const p=new URL(q.url,'http://localhost').pathname,ext=path.extname(p);try{r.setHeader('Content-Type',mime[ext]||'text/html');r.end(fs.readFileSync(path.join(root,ext?p:'index.html')));}catch{r.writeHead(404);r.end();}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,rows=[];
try{for(const engine of enginesFor(chromium,webkit)){const b=await launchBrowser(engine);try{const p=await b.newPage({reducedMotion:'reduce'});await p.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());await p.goto(origin+'/ankle-mobility');const module='/assets/'+fs.readdirSync(path.join(root,'assets')).find(n=>n.startsWith('ankleAssessmentMotionRenderer-'));
const result=await p.evaluate(async module=>{const {createAnkleAssessmentMotionRenderer}=await import(module),image=new Image();image.src='/assessment-visuals/ankle-mobility-standalone-stance.webp';await image.decode();
const c=document.createElement('canvas');c.width=510;c.height=610;
let worker=0,termination=0,unhandled=[];const Native=Worker;window.Worker=function(...args){worker++;const w=new Native(...args),end=w.terminate.bind(w);w.terminate=()=>{termination++;return end();};return w;};window.Worker.prototype=Native.prototype;window.addEventListener('unhandledrejection',e=>{unhandled.push(String(e.reason));e.preventDefault();});
const a=new AbortController();const pending=createAnkleAssessmentMotionRenderer(c,image,a.signal);a.abort();let rejected=false;try{await pending;}catch{rejected=true;}await new Promise(r=>setTimeout(r,100));return {worker,termination,unhandled,rejected};},module);
rows.push({engine:engine.name(),...result});console.log(rows.at(-1));await p.close();}finally{await b.close();}}
if(process.env.QA_RESULT)fs.writeFileSync(process.env.QA_RESULT,JSON.stringify(rows,null,2));for(const r of rows){assert(r.rejected);assert.equal(r.worker,0);assert.equal(r.termination,0);assert.deepEqual(r.unhandled,[]);}
}finally{server.close();}})().catch(e=>{console.error(e);process.exitCode=1});
