// Verify/reproduce the exact lossless first-phase patch from the approved source.
// No new source image, no motion geometry or cadence changes. Default read-only.
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const {createHash}=require('node:crypto'),{gzipSync,gunzipSync}=require('node:zlib');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const repo=path.join(__dirname,'..');
const source=path.join(repo,'public/exercise-visuals/detail/ankle-seated-soleus-raise/breathing-style-v2.webp');
const artifact=path.join(repo,'public/exercise-visuals/motion-cache/seated-soleus-9b3d7811-phase1.rgba.bin');
const sha=x=>createHash('sha256').update(x).digest('hex');
const sourceSha='9b3d7811c6002157ebd0cdcc7c460c6c0baacd1643bed5d3c2196483835da7f2';
const phaseSha='79be5023647f121a083d414d89b181b14f8d2850a20d33f9e11677212e10812d';
(async()=>{
 assert.equal(sha(fs.readFileSync(source)),sourceSha,'source pin changed');
 const {build}=await import('vite');
 const built=await build({configFile:false,root:repo,publicDir:false,logLevel:'silent',build:{write:false,minify:false,lib:{entry:path.join(repo,'src/utils/seatedSoleusPixels.ts'),formats:['es'],fileName:'source-computer'}}});
 const bundle=(Array.isArray(built)?built[0]:built).output.find(x=>x.type==='chunk').code;
 const server=http.createServer((q,r)=>{const p=q.url;if(p==='/computer.js'){r.setHeader('Content-Type','text/javascript');r.end(bundle)}else if(p==='/source.webp'){r.setHeader('Content-Type','image/webp');r.end(fs.readFileSync(source))}else{r.setHeader('Content-Type','text/html');r.end('<!doctype html><html><body></body></html>')}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let raw;
 try{for(const engine of [chromium,webkit]){const browser=await engine.launch();try{const p=await browser.newPage();await p.goto(origin);
 const result=await p.evaluate(async()=>{const {createSeatedSoleusPatchComputer}=await import('/computer.js');const img=new Image();img.src='/source.webp';await img.decode();const c=document.createElement('canvas');c.width=1654;c.height=951;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);const source=ctx.getImageData(0,0,c.width,c.height).data;const patch=createSeatedSoleusPatchComputer(source,536,650)(1);const bytes=new Uint8Array(patch.buffer);let text='';for(let n=0;n<bytes.length;n+=16384)text+=String.fromCharCode(...bytes.subarray(n,n+16384));return{left:patch.left,top:patch.top,w:patch.w,h:patch.h,bytes:btoa(text)}});
 const bytes=Buffer.from(result.bytes,'base64');assert.deepEqual([result.left,result.top,result.w,result.h],[35,270,304,367]);assert.equal(sha(bytes),phaseSha);
 if(raw)assert.deepEqual(raw,bytes);raw=bytes;console.log(engine.name(),'exact phase1',bytes.length,sha(bytes));
 }finally{await browser.close()}}
 if(process.argv.includes('--write'))fs.writeFileSync(artifact,gzipSync(raw,{level:9}));
 const stored=fs.readFileSync(artifact);assert.deepEqual(gunzipSync(stored),raw);console.log('PASS exact cached phase1',stored.length,sha(stored));
 }finally{server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
