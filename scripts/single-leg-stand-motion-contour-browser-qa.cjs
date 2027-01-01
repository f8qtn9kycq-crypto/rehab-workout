// Native readback of the built stand renderer. Run after npm run build.
// QA_DIST can point at an earlier built head for a negative control.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const {enginesFor,launchBrowser}=require('./motion-qa-autoplay-fixture.cjs');
const root=path.resolve(process.env.QA_DIST||'dist'),out=process.env.QA_RESULT;
const source='/exercise-visuals/detail/ankle-single-leg-stand/breathing-style-v2.webp';
const mime={'.js':'text/javascript','.webp':'image/webp','.html':'text/html'};
const server=http.createServer((q,r)=>{const p=new URL(q.url,'http://localhost').pathname;try{if(p==='/'){r.setHeader('Content-Type','text/html');return r.end('<!doctype html><title>Stand contour QA</title>')}r.setHeader('Content-Type',mime[path.extname(p)]||'application/octet-stream');r.end(fs.readFileSync(path.join(root,p)))}catch{r.writeHead(404);r.end()}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,records=[];
 try{for(const engine of enginesFor(chromium,webkit)){const b=await launchBrowser(engine);try{const p=await b.newPage();await p.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(origin);
 const built=fs.readdirSync(path.join(root,'assets')).find(n=>n.startsWith('singleLegStandMotionRenderer-'));assert(built,'built stand renderer missing');
 const evidence=await p.evaluate(async({source,module})=>{const {createSingleLegStandMotionRenderer}=await import(module),img=new Image();img.src=source;await img.decode();const make=(w,h)=>{let c=document.createElement('canvas');c.width=w;c.height=h;return c};
 const target=make(530,610),pair=make(1654,951),right=make(827,951),reference=make(530,610),ctx=target.getContext('2d');const pg=pair.getContext('2d',{willReadFrequently:true});pg.drawImage(img,0,0);right.getContext('2d').putImageData(pg.getImageData(827,0,827,951),0,0);const rg=reference.getContext('2d');rg.drawImage(right,0,0,827,951,0,0,530,610);const pinned=rg.getImageData(0,0,530,610).data;
 const controller=new AbortController(),renderer=await createSingleLegStandMotionRenderer(target,img,controller.signal),frames=[];let previous=null;
 try{for(let f=0;f<29;f++){await renderer.prepare(f);renderer.draw(f);const a=ctx.getImageData(0,0,530,610).data;let changed=0,sole=0,planted=0,chair=0,outside=0,prev2=0,prev20=0;
 for(let y=0;y<610;y++)for(let x=0;x<530;x++){const i=(y*530+x)*4;let delta=0,transition=0;for(let k=0;k<4;k++){delta=Math.max(delta,Math.abs(a[i+k]-pinned[i+k]));if(previous)transition=Math.max(transition,Math.abs(a[i+k]-previous[i+k]));}
 if(transition>2)prev2++;if(transition>20)prev20++;if(!delta)continue;changed++;
 if(y>=559&&y<=563&&x>=232&&x<=258)sole++;
 if(y>=514&&x<207)planted++;
 if(x>=280)chair++;
 if(x<190||x>=280||y<285||y>=565)outside++;
 }frames.push({phase:f,changed,sole,planted,chair,outside,prev2,prev20});previous=a;
 }}finally{controller.abort()}
 return {natural:[img.naturalWidth,img.naturalHeight],frames};}, {source,module:'/assets/'+built});
 assert.deepEqual(errors,[]);records.push({engine:engine.name(),...evidence});console.log(JSON.stringify({engine:engine.name(),sole:evidence.frames.slice(0,5).map(x=>x.sole),terminal:evidence.frames.at(-1)}));
 }finally{await b.close();}}
 if(out)fs.writeFileSync(out,JSON.stringify(records,null,2));
 for(const result of records){assert.deepEqual(result.natural,[1654,951]);assert.equal(result.frames.length,29);for(const frame of result.frames){assert.equal(frame.planted,0,'planted shoe drift');assert.equal(frame.chair,0,'chair drift');assert.equal(frame.outside,0,'movement outside calibrated region');}
 // Browser AA may change the smallest edge counts, but every initial lifted
 // sole must retain visible pixels beneath the old horizontal cutoff.
 for(const frame of result.frames.slice(0,4))assert(frame.sole>=5,`${result.engine} phase ${frame.phase}: lower shoe clipped`);
 assert.equal(result.frames.at(-1).changed,0,'exact approved final crop lost');}
 console.log('PASS actual shoe boundary, fixed supports and exact 29-phase endpoint on '+records.map(r=>r.engine).join('/'));
 }finally{server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
