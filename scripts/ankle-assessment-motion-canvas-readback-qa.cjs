// Diagnostic only: separate browser raster/readback effects from anatomical geometry.
// No changed source or renderer. This is NOT a relaxed contour acceptance test.
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const {launchBrowser,enginesFor}=require('./motion-qa-autoplay-fixture.cjs');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.QA_DIST||path.resolve('dist'),mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.html':'text/html'};
const server=http.createServer((q,r)=>{const p=new URL(q.url,'http://localhost').pathname,ext=path.extname(p);try{r.setHeader('Content-Type',mime[ext]||'text/html');r.end(fs.readFileSync(path.join(root,ext?p:'index.html')));}catch{r.writeHead(404);r.end();}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,rows=[];
try{for(const engine of enginesFor(chromium,webkit)){const b=await launchBrowser(engine);try{const p=await b.newPage({reducedMotion:'reduce'});await p.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());await p.goto(origin+'/ankle-mobility#ankle-why');
const data=await p.evaluate(async()=>{
 const im=new Image();im.src='/assessment-visuals/ankle-mobility-standalone-stance.webp';await im.decode();
 const c=document.createElement('canvas');c.width=510;c.height=610;const ctx=c.getContext('2d');
 const drawBase=()=>{ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,c.width,c.height);ctx.setTransform(.72,0,0,.72,0,0);ctx.drawImage(im,0,0);};
 drawBase();const base=ctx.getImageData(0,0,510,610).data;
 const patch=new Uint8ClampedArray(474*558*4);for(let y=0;y<558;y++)patch.set(base.subarray(y*510*4,y*510*4+474*4),y*474*4);
 const identity=new ImageData(patch,474,558);
 const compare=(a,b,box)=>{let n=0,max=0;for(let y=box[1];y<box[3];y++)for(let x=box[0];x<box[2];x++){let d=0,i=(y*510+x)*4;for(let k=0;k<4;k++)d=Math.max(d,Math.abs(a[i+k]-b[i+k]));if(d)n++;max=Math.max(max,d);}return{n,max};};
 const snapshot=(name,arr)=>({name,support:compare(base,arr,[0,533,510,610]),wall:compare(base,arr,[474,0,510,533])});
 const rows=[];
 drawBase();rows.push(snapshot('drawBase repeat without worker/put',ctx.getImageData(0,0,510,610).data));
 for(let j=1;j<=4;j++){drawBase();ctx.putImageData(identity,0,0);rows.push(snapshot('identity patch no motion '+j,ctx.getImageData(0,0,510,610).data));}
 return rows;
});
rows.push({engine:engine.name(),data});console.log(JSON.stringify(rows.at(-1)));await p.close();
}finally{await b.close();}}
if(process.env.QA_RESULT)fs.writeFileSync(process.env.QA_RESULT,JSON.stringify(rows,null,2));
}finally{server.close();}})().catch(e=>{console.error(e);process.exitCode=1});
