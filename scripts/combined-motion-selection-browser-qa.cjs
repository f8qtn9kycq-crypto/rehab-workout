// Combined motion catalogue navigation: browser-native, isolated synthetic origin.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const {launchBrowser,enginesFor}=require('./motion-qa-autoplay-fixture.cjs');
const root=process.env.QA_DIST||path.join(__dirname,'../dist'),out=process.env.QA_RESULT;
const mime={'.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=http.createServer((q,r)=>{const p=new URL(q.url,'http://localhost').pathname;try{r.setHeader('Content-Type',mime[path.extname(p)]||'text/html');r.end(fs.readFileSync(path.join(root,path.extname(p)?p:'index.html')))}catch{r.writeHead(404);r.end()}});
const ids=['ankle-alphabet','catalog-leg-extension'];
const terms={en:['Seated ankle alphabet','Machine leg extension'],'zh-TW':['坐姿腳踝字母','機械膝伸']};
const rows=[];
function fixture({origin,locale}){if(location.origin!==origin)return;
 localStorage.setItem('rehab.language.v1',locale);localStorage.setItem('rehab.onboardingSeen.v1','true');localStorage.setItem('rehab.trainingLogs.v2','[]');
 const q=window.__combined={started:0,stopped:0,active:0,peak:0,modePeak:0,errors:[]};const Native=Worker;
 window.Worker=class extends Native{constructor(...args){super(...args);this._closed=false;q.started++;q.active++;q.peak=Math.max(q.peak,q.active)}terminate(){if(!this._closed){this._closed=true;q.stopped++;q.active--}super.terminate()}};
 window.addEventListener('unhandledrejection',e=>q.errors.push(String(e.reason)));
 addEventListener('DOMContentLoaded',()=>new MutationObserver(()=>{q.modePeak=Math.max(q.modePeak,document.querySelectorAll('[data-motion-state=loading],[data-motion-state=playing]').length)}).observe(document.body,{attributes:true,subtree:true,childList:true,attributeFilter:['data-motion-state']}));
}
const snap=p=>p.evaluate(()=>({...window.__combined}));
const wrap=(p,id)=>p.locator('article').filter({has:p.locator('a[href^="/exercise/'+id+'"]')}).locator('[data-motion-surface=catalog]');
async function state(w,state){await w.waitFor({state:'attached'});await w.page().waitForFunction(({state})=>document.querySelector('[data-motion-surface=catalog]')?.dataset.motionState===state,{state},{timeout:14000});}
async function imageHash(w){return w.locator('canvas').evaluate(e=>{const a=e.getContext('2d').getImageData(0,0,e.width,e.height).data;let h=2166136261;for(const v of a)h=Math.imul(h^v,16777619)>>>0;return h})}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;try{for(const engine of enginesFor(chromium,webkit)){const b=await launchBrowser(engine);try{for(const [width,locale] of [[320,'zh-TW'],[390,'en']]){for(const order of [[0,1],[1,0]]){const c=await b.newContext({viewport:{width,height:844},locale,serviceWorkers:'block'});try{
 await c.addInitScript(fixture,{origin,locale});await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(origin+'/exercises?mode=all&bodyArea=all&view=search&q='+encodeURIComponent(terms[locale][order[0]]),{waitUntil:'domcontentloaded'});
 const first=wrap(p,ids[order[0]]);await first.waitFor({state:'attached'});await first.locator('[data-motion-figure]').scrollIntoViewIfNeeded();await state(first,'playing');await first.locator('canvas').waitFor({state:'visible'});
 const before=await snap(p);assert.equal(before.started,1);await p.locator('input[type=search]').first().fill(terms[locale][order[1]]);
 const second=wrap(p,ids[order[1]]);await second.waitFor({state:'attached'});assert.equal(await first.count(),0);await second.locator('[data-motion-figure]').scrollIntoViewIfNeeded();await state(second,'held');await second.locator('canvas').waitFor({state:'visible'});const held=await imageHash(second);const stats=await snap(p);assert.equal(stats.started,2);assert.equal(stats.stopped,2);assert.equal(stats.peak,1);assert.equal(stats.modePeak,1);assert.equal(stats.active,0);assert.deepEqual(stats.errors,[]);assert.deepEqual(errors,[]);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.equal(await p.locator('[data-motion-surface=catalog]').count(),1);assert.equal(await second.getByRole('button',{name:/Play animation|播放動畫|Replay animation|重播動畫/}).count(),0);
 if(order[1]===0)assert(await second.getByText(locale==='en'?'Sample letter L (illustration only)':'示範字母 L（僅動作示意）',{exact:true}).isVisible());
 await p.waitForTimeout(350);assert.equal(await imageHash(second),held);await p.emulateMedia({reducedMotion:'reduce'});await state(second,'reduced');await second.locator('picture img').waitFor({state:'visible'});assert.equal(await second.locator('picture img').evaluate(i=>new URL(i.currentSrc).pathname),'/exercise-visuals/detail/'+ids[order[1]]+'/breathing-style-v2.webp');
 await p.emulateMedia({reducedMotion:'no-preference'});await p.waitForTimeout(300);assert.equal((await snap(p)).started,2);assert.equal(await second.getAttribute('data-motion-state'),'reduced');
 const storage=await p.evaluate(()=>localStorage.getItem('rehab.trainingLogs.v2'));assert.equal(storage,'[]');
 rows.push({engine:engine.name(),width,locale,order:order.map(i=>ids[i]),held,workers:stats.peak,modePeak:stats.modePeak,noReplay:true});console.log('PASS',JSON.stringify(rows.at(-1)));
 }finally{await c.close()}}}}finally{await b.close()}}}finally{server.close()}if(out)fs.writeFileSync(out,JSON.stringify(rows,null,2));console.log('END',rows.length);})().catch(e=>{console.error(e);process.exitCode=1});
