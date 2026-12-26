// Built standalone assessment only: actual controls, offscreen worker and held-state labels.
// npm run build; PW_PACKAGE=/path/to/playwright QA_RESULT=/tmp/result.json node scripts/ankle-assessment-motion-state-browser-qa.cjs
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve('dist'),mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((q,r)=>{const p=new URL(q.url,'http://localhost').pathname,ext=path.extname(p);try{r.setHeader('Content-Type',mime[ext]||'text/html');r.end(fs.readFileSync(path.join(root,ext?p:'index.html')));}catch{r.writeHead(404);r.end();}});
const labels={
 en:['Play animation','Pause animation','Resume animation','Replay animation','Show original illustration','Animation unavailable. Refer to the original illustration or written steps.','Ankle mobility check: animation playing','Ankle mobility check: animation paused','Ankle mobility check: final illustrated posture held','Partial illustrative motion based on the left preparation image, before wall contact. Rear knee on the floor, front heel flat.'],
 'zh-TW':['播放動畫','暫停動畫','繼續動畫','重播動畫','查看原圖','動畫無法載入，請參考原圖或文字步驟。','踝關節活動度測量動作示範（播放中）','踝關節活動度測量動作示範（已暫停）','踝關節活動度測量動作示範（停留於示意姿勢）','依左側預備圖製作、尚未碰牆的局部姿勢示意。後膝跪地、前腳跟貼地。'],
};
const guidance={
 en:{cue:'Rear knee on the floor, front heel flat',wall:'the front knee has not touched the wall',limit:'does not establish wall contact or measurement values',staticRear:'Back knee down',staticHeel:'Front heel flat',idle:'Optional animation illustrates the approach from the left preparation image. Follow the written measurement steps.'},
 'zh-TW':{cue:'後膝跪地、前腳跟貼地',wall:'前膝尚未碰牆',limit:'不表示碰牆、測量數值',staticRear:'後膝跪地',staticHeel:'前腳跟貼地',idle:'選看源自左側預備圖的接近牆面姿勢動畫，實際測量請依文字步驟。'},
};
function fixture({origin,locale}){
 if(location.origin!==origin)return;
 localStorage.setItem('rehab.language.v1',locale);localStorage.setItem('rehab.onboardingSeen.v1','true');
 const s=window.__assessmentQA={posts:0,draws:0,hold:true,held:[]};const Native=Worker;
 class W extends Native{postMessage(data,transfer){if(data.type==='frame'){s.posts++;if(s.hold){s.held.push({release:()=>super.postMessage(data,transfer??[]),error:()=>this.dispatchEvent(new MessageEvent('message',{data:{phase:data.phase,patch:{left:-1,top:-1,w:1,h:1,buffer:new ArrayBuffer(4)}}}))});return;}}return super.postMessage(data,transfer??[]);}}
 window.Worker=W;
 const old=CanvasRenderingContext2D.prototype.drawImage;CanvasRenderingContext2D.prototype.drawImage=function(...args){if(this.canvas.closest('[data-exercise-motion]'))s.draws++;return old.apply(this,args);};
}
const state=p=>p.evaluate(()=>({posts:window.__assessmentQA.posts,draws:window.__assessmentQA.draws}));
const rows=[];
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{for(const engine of [chromium,webkit]){const b=await engine.launch();try{for(const width of [320,375,390])for(const locale of ['zh-TW','en']){
 const c=await b.newContext({viewport:{width,height:844},locale,serviceWorkers:'block',reducedMotion:'no-preference'});
 try{
 await c.addInitScript(fixture,{origin,locale});await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 const p=await c.newPage();await p.goto(origin+'/ankle-mobility');
 const wrap=p.locator('#ankle-diagram [data-exercise-motion]'),canvas=wrap.locator('canvas'),figure=wrap.locator('figure'),[pl,pa,re,rp,rs,un,playing,paused,held,extra]=labels[locale],btn=n=>wrap.getByRole('button',{name:n,exact:true});
 await figure.locator('img').evaluate(i=>i.decode());const html=await figure.evaluate(e=>e.outerHTML);assert.equal(await canvas.count(),0);
 const {cue,wall,limit,staticRear,staticHeel,idle}=guidance[locale];
 const expectGuidance=async()=>{
  const note=wrap.locator('p').filter({hasText:cue});await note.waitFor({state:'visible'});
  assert.equal(await note.count(),1);const noteText=await note.textContent();assert(noteText.includes(wall)&&noteText.includes(limit));
  const id=await note.getAttribute('id');assert(id);assert.equal(await wrap.locator('button').first().getAttribute('aria-describedby'),id);
 };
 const expectName=async name=>{await wrap.getByRole('img',{name:name+' '+extra,exact:true}).waitFor();assert.equal(await canvas.getAttribute('aria-live'),null);assert.equal(await figure.isVisible(),false);await expectGuidance();};
 const expectStatic=async()=>{assert(await figure.isVisible());assert.equal(await figure.evaluate(e=>e.outerHTML),html);assert(await figure.getByText(staticRear,{exact:true}).isVisible());assert(await figure.getByText(staticHeel,{exact:true}).isVisible());const note=wrap.getByText(idle,{exact:true});assert(await note.isVisible());assert.equal(await wrap.locator('p').filter({hasText:cue}).count(),0);assert.equal(await wrap.locator('button').first().getAttribute('aria-describedby'),await note.getAttribute('id'));};
 await expectStatic();
 await btn(pl).focus();await p.keyboard.press('Enter');await btn(pa).waitFor();await canvas.scrollIntoViewIfNeeded();await expectName(playing);
 await p.waitForFunction(()=>window.__assessmentQA.held.length===1);await btn(rs).focus();await p.evaluate(()=>window.__assessmentQA.held.shift().error());await wrap.getByText(un,{exact:true}).waitFor();assert(await btn(pl).evaluate(e=>e===document.activeElement));await expectStatic();
 await p.keyboard.press('Enter');await btn(pa).waitFor();await canvas.scrollIntoViewIfNeeded();await p.waitForFunction(()=>window.__assessmentQA.held.length===1);
 const start=await state(p);await p.evaluate(()=>{const spacer=document.createElement('div');spacer.style.height='100vh';spacer.setAttribute('aria-hidden','true');document.body.append(spacer);window.scrollTo(0,document.documentElement.scrollHeight);});await p.waitForFunction(()=>document.querySelector('#ankle-diagram canvas').getBoundingClientRect().bottom<=0);
 await p.evaluate(()=>{const q=window.__assessmentQA;q.hold=false;q.held.splice(0).forEach(x=>x.release())});await p.waitForTimeout(450);assert.deepEqual(await state(p),start,'offscreen must not draw or queue');
 await canvas.scrollIntoViewIfNeeded();await p.waitForFunction(n=>window.__assessmentQA.draws>n,start.draws);
 await btn(pa).click();await expectName(paused);const still=await state(p);await p.waitForTimeout(300);assert.deepEqual(await state(p),still,'paused must not draw or queue');
 await btn(re).click();await canvas.scrollIntoViewIfNeeded();await expectName(playing);await btn(rp).waitFor({timeout:12000});await expectName(held);const end=await state(p);await p.waitForTimeout(450);assert.deepEqual(await state(p),end,'held must stay still');
 assert.equal(end.draws-start.draws,32);const frame=await canvas.evaluate(e=>e.toDataURL());
 await btn(rp).click();await expectName(playing);assert.notEqual(await canvas.evaluate(e=>e.toDataURL()),frame);
 await btn(rs).focus();await p.keyboard.press('Enter');assert.equal(await canvas.count(),0);assert(await btn(pl).evaluate(e=>e===document.activeElement));await expectStatic();
 // A live reduced-motion preference must keep the support note and canvas name while paused; restoring preserves original cues.
 await btn(pl).click();await btn(pa).waitFor();await p.emulateMedia({reducedMotion:'reduce'});await btn(re).waitFor();await expectName(paused);
 await btn(rs).click();await expectStatic();
 // Initial reduced-motion preference also holds first frame, retaining identical guidance.
 await btn(pl).click();await btn(re).waitFor();await expectName(paused);await btn(rs).click();await expectStatic();
 await p.emulateMedia({reducedMotion:'no-preference'});
 await btn(pl).click();await btn(pa).waitFor();await p.locator('nav[aria-label] a').nth(1).click();await canvas.waitFor({state:'detached'});await p.goBack();await btn(pl).waitFor();assert.equal(await canvas.count(),0);await expectStatic();
 rows.push({engine:engine.name(),width,locale,workerFailureFocus:true,offscreen:true,paused:true,heldDraws:32,labels:[playing,paused,held],restoredOriginal:true,supportCuesPlayingPausedHeldReducedRestore:true});console.log('PASS',engine.name(),width,locale);
 }finally{await c.close();}
 }}finally{await b.close();}}
 assert.equal(rows.length,12);if(process.env.QA_RESULT)fs.writeFileSync(process.env.QA_RESULT,JSON.stringify(rows,null,2));console.log('ALL PASS',rows.length);
 }finally{server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
