// #525: exact-worker error focus and offscreen pause/resume, synthetic loopback only.
// npm run build; PW_PACKAGE=/absolute/path/to/playwright node scripts/calf-motion-focus-offscreen-browser-qa.cjs
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.DIST||path.join(__dirname,'../dist'),negative=process.env.NEGATIVE==='1',out=process.env.OUT||path.join(require('node:os').tmpdir(),'calf-focus-offscreen-results.json');
const mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((q,r)=>{let p=new URL(q.url,'http://localhost').pathname;try{r.setHeader('Content-Type',mime[path.extname(p)]||'text/html');r.end(fs.readFileSync(path.join(root,path.extname(p)?p:'index.html')))}catch{r.writeHead(404);r.end()}});
const ids=['ankle-seated-soleus-raise','ankle-calf-raise','knee-calf-raise'];
function fixture({origin,locale}){if(location.origin!==origin)return;localStorage.setItem('rehab.language.v1',locale);localStorage.setItem('rehab.onboardingSeen.v1','true');
const s=window.__qa={posts:0,draws:0,held:[],hold:true,holdInit:false,initHeld:[]};const Native=Worker;class W extends Native{postMessage(data,transfer){if(data.type==='init'&&s.holdInit){s.initHeld.push(()=>super.postMessage(data,transfer??[]));return;}if(data.type==='frame'){s.posts++;if(s.hold){s.held.push({release:()=>super.postMessage(data,transfer??[]),error:()=>this.dispatchEvent(new MessageEvent('message',{data:{phase:data.phase,patch:{left:-1,top:-1,w:1,h:1,buffer:new ArrayBuffer(4)}}}))});return;}}return super.postMessage(data,transfer??[]);}}window.Worker=W;
const old=CanvasRenderingContext2D.prototype.drawImage;CanvasRenderingContext2D.prototype.drawImage=function(...args){if(this.canvas.closest('[data-exercise-motion]'))s.draws++;return old.apply(this,args);};}
const state=p=>p.evaluate(()=>({posts:window.__qa.posts,draws:window.__qa.draws,held:window.__qa.held.length}));
async function tabTo(p,loc,key){for(let i=0;i<75;i++){if(await loc.evaluate(e=>e===document.activeElement))return;await p.keyboard.press(key);}throw Error('not reachable');}
const labels={en:['Play animation','Pause animation','Resume animation','Show original illustration','Animation unavailable. Refer to the original illustration or written steps.'],'zh-TW':['播放動畫','暫停動畫','繼續動畫','查看原圖','動畫無法載入，請參考原圖或文字步驟。']};
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,rows=[];try{await Promise.all([chromium,webkit].map(async eng=>{const b=await eng.launch();try{for(const id of ids)for(const width of negative?[390]:[320,375,390])for(const locale of negative?['en']:['zh-TW','en']){
const c=await b.newContext({viewport:{width,height:844},locale,serviceWorkers:'block'});try{await c.addInitScript(fixture,{origin,locale});await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());const p=await c.newPage();await p.goto(origin+'/exercise/'+id);const wrap=p.locator('[data-exercise-motion]'),canvas=wrap.locator('canvas'),[pl,pa,re,rs,un]=labels[locale],btn=n=>wrap.getByRole('button',{name:n,exact:true}),key=eng.name()==='webkit'&&process.platform==='darwin'?'Alt+Tab':'Tab';await wrap.locator('picture img').evaluate(i=>i.decode());await tabTo(p,btn(pl),key);await p.keyboard.press('Enter');await btn(pa).waitFor();await canvas.scrollIntoViewIfNeeded();await p.waitForFunction(()=>window.__qa.held.length===1);await tabTo(p,btn(rs),key);assert(await btn(rs).evaluate(e=>e===document.activeElement));await p.evaluate(()=>window.__qa.held.shift().error());await wrap.getByText(un,{exact:true}).waitFor();const focused=await btn(pl).evaluate(e=>e===document.activeElement);const tag=await p.evaluate(()=>document.activeElement.tagName);assert.equal(focused,!negative);if(negative)assert.equal(tag,'BODY');else{await p.keyboard.press('Enter');await btn(pa).waitFor();await canvas.scrollIntoViewIfNeeded();await p.waitForFunction(()=>window.__qa.held.length===1);const start=await state(p);await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));await p.waitForFunction(()=>document.querySelector('[data-exercise-motion] canvas').getBoundingClientRect().bottom<=0);await p.waitForTimeout(250);await p.evaluate(()=>{let s=window.__qa;s.hold=false;s.held.splice(0).forEach(x=>x.release())});await p.waitForTimeout(650);const hidden=await state(p);assert.equal(hidden.posts,start.posts);assert.equal(hidden.draws,start.draws);await canvas.scrollIntoViewIfNeeded();await p.waitForFunction(n=>window.__qa.draws>n,hidden.draws);await btn(pa).click();const paused=await state(p);await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));await p.waitForTimeout(250);await canvas.scrollIntoViewIfNeeded();await p.waitForTimeout(250);assert.equal((await state(p)).draws,paused.draws);assert(await btn(re).isVisible());await btn(re).click();await p.waitForFunction(n=>window.__qa.draws>n,paused.draws);await p.emulateMedia({reducedMotion:'reduce'});await btn(re).waitFor();const reduced=await state(p);await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));await p.emulateMedia({reducedMotion:'no-preference'});await canvas.scrollIntoViewIfNeeded();await p.waitForTimeout(250);assert.equal((await state(p)).draws,reduced.draws);await btn(rs).click();await canvas.waitFor({state:'detached'});assert(await wrap.locator('picture img').isVisible());
if(width===390&&locale==='en'){
  // Fail while unrelated, persistent page control has focus. No focus theft.
  await p.evaluate(()=>window.__qa.hold=true);
  await btn(pl).click();await btn(pa).waitFor();await canvas.scrollIntoViewIfNeeded();
  await p.waitForFunction(()=>window.__qa.held.length===1);
  const back=p.locator('a[href="/exercises"]:visible').first();
  await back.evaluate(e=>e.focus({preventScroll:true}));
  assert(await back.evaluate(e=>e===document.activeElement));
  await p.evaluate(()=>window.__qa.held.shift().error());
  await wrap.getByText(un,{exact:true}).waitFor();
  assert(await back.evaluate(e=>e===document.activeElement));
  // Initial visibility is unknown until observation. Finish initialization
  // after leaving the viewport; no frame request until actual intersection.
  await p.evaluate(()=>{window.__qa.holdInit=true;window.__qa.hold=false;});
  await btn(pl).click();await p.waitForFunction(()=>window.__qa.initHeld.length===1);
  const oldPosts=(await state(p)).posts;
  await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
  await p.evaluate(()=>{const s=window.__qa;s.holdInit=false;s.initHeld.splice(0).forEach(f=>f());});
  await btn(pa).waitFor();
  await p.waitForFunction(()=>document.querySelector('[data-exercise-motion] canvas').getBoundingClientRect().bottom<=0);
  const initialized=await state(p);await p.waitForTimeout(350);
  assert.equal((await state(p)).posts,oldPosts);assert.equal((await state(p)).draws,initialized.draws);
  await canvas.scrollIntoViewIfNeeded();await p.waitForFunction(n=>window.__qa.posts>n,oldPosts);
  await btn(rs).click();await canvas.waitFor({state:'detached'});
}
}rows.push({engine:eng.name(),id,width,locale,focus:tag,negative});console.log('PASS',rows.at(-1));fs.writeFileSync(out,JSON.stringify(rows,null,2));
}finally{await c.close()}}}finally{await b.close()}}));}finally{server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
