// Optional real-engine QA: npm run build; PW_PACKAGE=/absolute/path/to/playwright node scripts/ankle-idb-browser-qa.cjs
// All browser contexts are new, disposable, synthetic-only localhost profiles.
const { chromium, webkit } = require(process.env.PW_PACKAGE || 'playwright');
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const compatible=process.env.COMPAT !== '0';
const newDist=process.env.NEW_DIST, oldDist=process.env.OLD_DIST, compatDist=process.env.COMPAT_DIST||path.resolve(__dirname,'../dist');
if (!newDist || (!compatible && !oldDist)) throw new Error('Provide NEW_DIST (exact ankle writer build) and OLD_DIST for COMPAT=0 reproduction.');
let root=newDist;
const mime = { '.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.png':'image/png', '.webp':'image/webp', '.svg':'image/svg+xml' };
const app = http.createServer((req,res) => {
  const requested = new URL(req.url, 'http://localhost').pathname;
  if (requested === '/fixture.html') { res.writeHead(200, {'Content-Type':'text/html'}); res.end('<html><body>isolated synthetic test data</body></html>'); return; }
  let file = path.join(root, requested);
  if (!file.startsWith(root + '/') || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(root,'index.html');
  res.writeHead(200, {'Content-Type':mime[path.extname(file)] || 'application/octet-stream'});
  fs.createReadStream(file).pipe(res);
});
const KEY = 'rehab.functionalTests.v1', SAFETY = 'rehab.safetyGate.v1';
const DB = 'rehab.functionalTests.v2';
const measurement = (cm, method) => ({ measuredAt: '2026-06-23T00:00:00.000Z', ...(method ? {method} : {}), left:{cm,symptom:null}, right:{cm:null,symptom:null} });
const legacy = [measurement(7,'half-kneeling'), measurement(99)];
const rawLegacy = JSON.stringify(legacy,null,2);
const field = p => p.locator('#ankle-cm-left');
const form = p => p.locator('#ankle-mobility form');
const submit = p => form(p).locator('button[type=submit]');
const ready = p => p.waitForFunction(()=>!document.querySelector('#ankle-cm-left')?.matches(':disabled') && !!document.querySelector('#ankle-cm-left'));
const waitSaved = p => p.waitForFunction(()=>document.querySelector('#ankle-cm-left')?.value === '' && document.querySelector('#ankle-mobility form')?.getAttribute('aria-busy') === 'false' && document.querySelector('#ankle-mobility form [role=status]'));
const readState = p => p.evaluate(DB => new Promise((resolve,reject) => {
  const req = indexedDB.open(DB,1);
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{const db=req.result;const tx=db.transaction('records','readonly');const read=tx.objectStore('records').get('state');tx.oncomplete=()=>{db.close();resolve(read.result)};tx.onabort=()=>{db.close();reject(tx.error)};};
}), DB);
const seed = (p, language, raw) => p.evaluate(({language,raw,KEY,SAFETY})=>{
  localStorage.setItem('rehab.language.v1',language);
  localStorage.setItem('rehab.onboardingSeen.v1','true');
  localStorage.setItem(SAFETY,JSON.stringify({completed:true,blocked:false,redFlags:[],safetyDate:new Date().toLocaleDateString('en-CA'),completedAt:new Date().toISOString()}));
  if (raw !== null) localStorage.setItem(KEY,raw);
}, {language,raw,KEY,SAFETY});
const readLegacy = p => p.evaluate(KEY => localStorage.getItem(KEY),KEY);
const setSafety = (p, patch) => p.evaluate(({SAFETY,patch})=>{
  const value={completed:true,blocked:false,redFlags:[],safetyDate:new Date().toLocaleDateString('en-CA'),completedAt:new Date().toISOString(),...patch};
  localStorage.setItem(SAFETY,JSON.stringify(value));return value;
},{SAFETY,patch});
const waitDraft = async (p, value) => { await form(p).locator('[role=alert]').waitFor(); assert.equal(await field(p).inputValue(),value); assert.equal(await form(p).getAttribute('aria-busy'),'false'); };
const submitAt = (p, when) => p.evaluate(when=>new Promise(resolve=>setTimeout(()=>{document.querySelector('#ankle-mobility form').requestSubmit();resolve();},Math.max(0,when-Date.now()))),when);
const goClear = async p => { p.once('dialog', d => d.accept()); await p.locator('section[aria-labelledby="records-local-data-title"] button').click(); };
const waitClear = async (p, en, success) => {
  const message = en ? (success?'Local app data was cleared':'Some local data was cleared') : (success?'本機資料已清除':'已清除部分本機資料');
  await p.locator('section[aria-labelledby="records-local-data-title"] [role=status]').filter({hasText:message}).waitFor();
};
const abortWrites = async p => p.evaluate(()=>{
  const orig=IDBObjectStore.prototype.put;
  window.abortFixtureWrites=false;
  IDBObjectStore.prototype.put=function(...args) {
    const request=orig.apply(this,args);
    if (this.name==='records' && window.abortFixtureWrites) { const tx=this.transaction; request.addEventListener('success',()=>tx.abort(),{once:true}); }
    return request;
  };
});
const enableAbort = (p, enabled) => p.evaluate(v=>{window.abortFixtureWrites=v},enabled);
const holdTransaction = p => p.evaluate(DB=>new Promise((resolve,reject)=>{
  const req=indexedDB.open(DB,1);req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{const db=req.result,tx=db.transaction('records','readwrite'),store=tx.objectStore('records');window.releaseFixtureTx=false;let first=true;
    const pulse=()=>{const r=store.get('state');r.onsuccess=()=>{if(first){first=false;resolve();}if(!window.releaseFixtureTx)pulse();};};pulse();tx.oncomplete=()=>db.close();tx.onabort=()=>db.close();};
}),DB);


(async()=> {
 await new Promise(r=>app.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+app.address().port, target=base+'/assessment?bodyArea=ankle&tool=ankle-mobility#ankle-mobility';
 try {
 for(const [name,engine] of Object.entries({chromium,webkit})) {
 const browser=await engine.launch();
 try {
 const c=await browser.newContext({viewport:{width:375,height:780}});await c.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
 const p=await c.newPage(), o=await c.newPage();await o.goto(base+'/fixture.html');await seed(o,'en',rawLegacy);
 root=newDist;await p.goto(target);await ready(p);await field(p).fill('3.1');await submit(p).click();await waitSaved(p);
 const before=await readState(o); assert.equal(before.records.length,3);
 const ids=before.records.map(r=>r.id);
 root=compatible?compatDist:oldDist;
 await p.goto(base+'/logs');
 if(compatible){
 await abortWrites(p);await enableAbort(p,true);
 await goClear(p);await waitClear(p,true,false);
 assert.deepEqual((await readState(o)).records.map(r=>r.id),ids);
 assert.equal(await readLegacy(o),rawLegacy);
 await enableAbort(p,false);
 console.log(name,'actual clear abort refused: records and legacy raw retained, partial status');
 }
 await goClear(p);await waitClear(p,true,true);
 const after=await readState(o);
 assert.equal(after.records.length,compatible?0:3);
 assert.equal(await readLegacy(o),compatible?null:rawLegacy);
 root=newDist;
 if(compatible)await o.evaluate(({KEY,rawLegacy})=>localStorage.setItem(KEY,rawLegacy),{KEY,rawLegacy});
 await seed(o,'en',null); await p.goto(target);await ready(p);
 const restored=await readState(o);
 assert.deepEqual(restored.records.map(r=>r.id),compatible?[]:ids);
 if(compatible) { await p.getByText(/Older preview data appeared after clear/).waitFor(); }
 console.log(JSON.stringify({engine:name,clearReported:'success',before:ids,afterClear:after.records.map(r=>r.id),afterCandidate:restored.records.map(r=>r.id),legacyReplayRawStillPresent:(await readLegacy(o))!==null,compatible}));
 await c.close();
 }finally{await browser.close()}
 }
 }finally{app.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
