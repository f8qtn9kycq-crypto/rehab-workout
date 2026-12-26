// Built app mounted canvas: all mobile widths × both languages × both engines.
// Compare actual mounted pixel captures with independently rendered 33-phase
// contour evidence; no user storage or remote requests.
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve('dist'),out=process.env.QA_RESULT,images=process.env.QA_IMAGES;
const mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.html':'text/html'};
const server=http.createServer((q,r)=>{const p=new URL(q.url,'http://localhost').pathname,ext=path.extname(p);try{r.setHeader('Content-Type',mime[ext]||'text/html');r.end(fs.readFileSync(path.join(root,ext?p:'index.html')));}catch{r.writeHead(404);r.end();}});
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,rows=[];
 try{for(const engine of [chromium,webkit]){const b=await engine.launch();try{for(const width of [320,375,390])for(const locale of ['zh-TW','en']){
  const c=await b.newContext({viewport:{width,height:844},locale,serviceWorkers:'block',reducedMotion:'no-preference'});
  try{
   await c.addInitScript(({locale,origin})=>{
    if(location.origin!==origin)return;localStorage.setItem('rehab.language.v1',locale);localStorage.setItem('rehab.onboardingSeen.v1','true');
    const state=window.__contour={phase:0,frames:{}},proto=CanvasRenderingContext2D.prototype,isMounted=c=>c.canvas.isConnected&&c.canvas.closest('#ankle-diagram [data-exercise-motion]');
    const capture=(ctx,n)=>{const box=ctx.canvas.getBoundingClientRect();state.frames[n]={png:ctx.canvas.toDataURL(),width:box.width,height:box.height};};
    const draw=proto.drawImage;proto.drawImage=function(...args){const result=draw.apply(this,args);if(isMounted(this)&&state.phase===0)capture(this,0);return result;};
    const put=proto.putImageData;proto.putImageData=function(...args){const result=put.apply(this,args);if(isMounted(this)){state.phase++;if([8,16,24,32].includes(state.phase))capture(this,state.phase);}return result;};
   },{locale,origin});
   await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
   const p=await c.newPage();await p.goto(origin+'/ankle-mobility');const wrap=p.locator('#ankle-diagram [data-exercise-motion]'),canvas=wrap.locator('canvas');
   await wrap.locator('figure img').evaluate(i=>i.decode());assert.equal(await canvas.count(),0);
   await wrap.getByRole('button',{name:locale==='en'?'Play animation':'播放動畫',exact:true}).click();
   await canvas.waitFor({state:'visible'});await canvas.scrollIntoViewIfNeeded();
   await wrap.getByRole('button',{name:locale==='en'?'Replay animation':'重播動畫',exact:true}).waitFor({timeout:15000});
   const observed=await p.evaluate(()=>window.__contour);assert.equal(observed.phase,32);
   const frames={};for(const n of [0,8,16,24,32]){
    const item=observed.frames[n];assert(item);const data=Buffer.from(item.png.split(',')[1],'base64');frames[n]=hash(data);
    if(images){const expected=fs.readFileSync(path.join(images,engine.name()+'-'+n+'-full.png'));assert.equal(hash(expected),frames[n],JSON.stringify({engine:engine.name(),width,locale,n}));}
    if(n>0)assert(item.width>0&&item.width<=width&&item.height>0);
   }
   const shot=process.env.QA_SCREENSHOTS;if(shot){fs.mkdirSync(shot,{recursive:true});await canvas.screenshot({path:path.join(shot,engine.name()+'-'+width+'-'+locale+'-held.png')});}
   rows.push({engine:engine.name(),width,locale,frames,canvasWidth:observed.frames[32].width,canvasHeight:observed.frames[32].height});console.log('PASS',engine.name(),width,locale);
  }finally{await c.close();}
 }}finally{await b.close();}}
 assert.equal(rows.length,12);if(out)fs.writeFileSync(out,JSON.stringify(rows,null,2));
 }finally{server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
