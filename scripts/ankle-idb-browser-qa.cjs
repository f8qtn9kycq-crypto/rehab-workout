// Optional real-engine QA: npm run build; PW_PACKAGE=/absolute/path/to/playwright node scripts/ankle-idb-browser-qa.cjs
// All browser contexts are new, disposable, synthetic-only localhost profiles.
const { chromium, webkit } = require(process.env.PW_PACKAGE || 'playwright');
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '../dist');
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
const releaseTransaction = p => p.evaluate(()=>{window.releaseFixtureTx=true});
const receipts=[];
(async()=>{
 await new Promise(r=>app.listen(0,'127.0.0.1',r));
 const base=`http://127.0.0.1:${app.address().port}`, target=base+'/assessment?bodyArea=ankle&tool=ankle-mobility#ankle-mobility';
 for(const [name,engine] of Object.entries({chromium,webkit})) {
  const browser=await engine.launch();
  const context=async width=>{const c=await browser.newContext({viewport:{width,height:780}});await c.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());return c;};
  try {
    // Repeat the original 40 parallel-save attempts, now through authoritative IndexedDB.
    const c=await context(375), a=await c.newPage(), b=await c.newPage(), obs=await c.newPage();
    await obs.goto(base+'/fixture.html'); await seed(obs,'en',rawLegacy);
    await Promise.all([a.goto(target),b.goto(target)]); await Promise.all([ready(a),ready(b)]);
    let state=await readState(obs);assert.deepEqual(state.records.map(row=>row.entry),legacy);assert.equal(await readLegacy(obs),rawLegacy);
    for(let i=0;i<40;i++) {
      await Promise.all([field(a).fill('3.1'),field(b).fill('8.2')]);
      if(i<8)await Promise.all([submit(a).click(),submit(b).click()]);
      else {const at=Date.now()+100;await Promise.all([submitAt(a,at),submitAt(b,at)]);}
      await Promise.all([waitSaved(a),waitSaved(b)]);
      state=await readState(obs);assert.equal(state.records.length,2+2*(i+1));
      assert.deepEqual(state.records.slice(0,2).map(row=>row.entry.left.cm).sort((l,r)=>l-r),[3.1,8.2]);
      assert.equal(new Set(state.records.map(row=>row.id)).size,state.records.length);
      assert.deepEqual(state.records.slice(-2).map(row=>row.entry),legacy);
    }
    assert.equal(await readLegacy(obs),rawLegacy);
    const lateLegacy=JSON.stringify([measurement(12.3,'half-kneeling'),...legacy]);
    await obs.evaluate(({KEY,lateLegacy})=>localStorage.setItem(KEY,lateLegacy),{KEY,lateLegacy});
    await Promise.all([a,b].map(p=>p.getByText('Older preview storage has changed.',{exact:false}).waitFor()));
    assert.equal((await readState(obs)).records.length,82);assert.equal(await readLegacy(obs),lateLegacy);
    console.log('CONCURRENT',name,'40/40 pairs plus one-time legacy migration, 82 durable rows, 82 unique IDs');
    receipts.push({engine:name,case:'concurrent',pairs:40,records:82});
    await c.close();
    for(const lang of ['en','zh-TW']) {
      const en=lang==='en';const c=await context(320),p=await c.newPage(),q=await c.newPage(),o=await c.newPage(),logs=await c.newPage();
      await o.goto(base+'/fixture.html');await seed(o,lang,rawLegacy);await p.goto(target);await ready(p);
      const original=(await readState(o)).records;assert.equal(original.length,2);
      // Input sanity rejects missed decimals/large values without mutating stored history.
      await field(p).fill('115'); await submit(p).click(); await waitDraft(p,'115'); assert.equal((await readState(o)).records.length,2);
      await field(p).fill('999999999999'); await submit(p).click(); await waitDraft(p,'999999999999'); assert.equal((await readState(o)).records.length,2);
      // Stale, blocked and contradictory flags refuse with draft retained, before any new record.
      await field(p).fill('6.5');
      await p.getByRole('button',{name:en?'Continue to training settings':'繼續設定今天訓練'}).click();assert.equal(await field(p).isVisible(),false);
      await p.getByRole('button',{name:en?'Back to today’s condition':'返回今天狀況'}).click();assert.equal(await field(p).inputValue(),'6.5');assert.equal(await field(p).isVisible(),true);
      for (const flags of [{safetyDate:'1900-01-01'},{blocked:true,redFlags:['acute-severe-pain']},{blocked:false,redFlags:['acute-severe-pain']}]) {
        await setSafety(p,flags);await p.evaluate(()=>document.querySelector('#ankle-mobility form').requestSubmit());await waitDraft(p,'6.5');assert.equal((await readState(o)).records.length,2);const recheck=form(p).locator('a[href="/safety"]');assert.equal(await recheck.getAttribute('target'),'_blank');assert.equal(await recheck.isVisible(),true);
      }
      await setSafety(p,{});
      // Force transaction abort after put request success: UI must await actual commit, preserve draft on abort.
      await abortWrites(p);await enableAbort(p,true);await submit(p).click();await waitDraft(p,'6.5');assert.equal((await readState(o)).records.length,2);
      await enableAbort(p,false);await submit(p).click();await waitSaved(p);state=await readState(o);assert.equal(state.records.length,3);
      // Queued transaction + same-tab double submit: only one record even before React disables form.
      await field(p).fill('4.4');await holdTransaction(o);
      await p.evaluate(()=>{const f=document.querySelector('#ankle-mobility form');f.requestSubmit();f.requestSubmit();});
      assert.equal(await form(p).getAttribute('aria-busy'),'true');await releaseTransaction(o);await waitSaved(p);assert.equal((await readState(o)).records.length,4);
      // Re-read safety inside transaction, not only at click time.
      await field(p).fill('8.8');await holdTransaction(o);await submit(p).click();
      await form(p).waitFor();assert.equal(await form(p).getAttribute('aria-busy'),'true');await setSafety(p,{blocked:true,redFlags:['acute-severe-pain']});await releaseTransaction(o);await waitDraft(p,'8.8');assert.equal((await readState(o)).records.length,4);
      await setSafety(p,{});await submit(p).click();await waitSaved(p);assert.equal((await readState(o)).records.length,5);
      // Clear failure after put success but before commit: authoritative rows and legacy stay readable.
      await field(p).fill('9.9');await logs.goto(base+'/logs');await abortWrites(logs);await enableAbort(logs,true);await goClear(logs);await waitClear(logs,en,false);assert.equal((await readState(o)).records.length,5);assert.equal(await readLegacy(o),rawLegacy);
      await enableAbort(logs,false);await setSafety(p,{});
      await q.goto(target);await ready(q);await field(q).fill('7.7');await q.locator('#ankle-cm-right').fill('11');await q.locator('#ankle-symptom-right').selectOption('present');
      // Clear queued before old form save, retaining old form epoch and stale safety fixture.
      await holdTransaction(o);await goClear(logs);await logs.locator('section[aria-labelledby="records-local-data-title"] [role=status]').filter({hasText:en?'Clearing local data':'正在清除本機資料'}).waitFor();
      const oldSafety=await setSafety(p,{completedAt:'2020-01-01T00:00:00.000Z'});
      await p.evaluate(()=>document.querySelector('#ankle-mobility form').requestSubmit());
      await releaseTransaction(o);await waitClear(logs,en,true);await p.waitForFunction(()=>document.querySelector('#ankle-mobility form')?.getAttribute('aria-busy')==='false');state=await readState(o);assert.deepEqual(state.records,[]);assert.equal(await readLegacy(o),null);
      // If the append was first, the explicitly requested reset erased it; if the clear won, the old draft was refused.
      assert.ok(['','9.9'].includes(await field(p).inputValue()));
      // Obsolete preview may still write legacy storage. It is never imported again, even after reload/new tab.
      await o.evaluate(({KEY,rawLegacy})=>localStorage.setItem(KEY,rawLegacy),{KEY,rawLegacy});
      const oldPreviewNotice=q.getByText(/Older preview data appeared after clear|清除後出現舊版預覽資料/);
      await oldPreviewNotice.waitFor();
      const currentLang=await q.evaluate(()=>document.documentElement.lang);
      assert.match(await oldPreviewNotice.innerText(),currentLang==='en'?/Older preview data appeared after clear/:/清除後出現舊版預覽資料/);
      console.log('POST-CLEAR PREVIEW NOTICE',name,lang,currentLang);
      const fresh=await c.newPage();await fresh.goto(target); // May route through screening because clear removed safety.
      assert.deepEqual((await readState(o)).records,[]);
      // Old in-app draft cannot reappear after rescreen without fresh edit. A real post-clear confirmation is required.
      await setSafety(q,oldSafety);await q.evaluate(()=>document.querySelector('#ankle-mobility form').requestSubmit());await waitDraft(q,'7.7');assert.deepEqual((await readState(o)).records,[]);
      await setSafety(q,{});await q.evaluate(()=>document.querySelector('#ankle-mobility form').requestSubmit());await waitDraft(q,'7.7');assert.deepEqual((await readState(o)).records,[]);
      // Wait for cross-tab clear notification to remove prior history before explicitly entering a new value.
      await q.waitForFunction(()=>!document.querySelector('#ankle-side-comparison'));
      await field(q).fill('2.2');assert.equal(await q.locator('#ankle-cm-right').inputValue(),'');assert.equal(await q.locator('#ankle-symptom-right').inputValue(),'');await submit(q).click();await waitSaved(q);state=await readState(o);assert.equal(state.records.length,1);assert.equal(state.records[0].entry.left.cm,2.2);assert.equal(state.records[0].entry.right.cm,null);assert.equal(state.records[0].entry.right.symptom,null);
      assert.equal(await readLegacy(o),rawLegacy,'obsolete preview bytes not overwritten by new save');
      // Another global clear whose legacy deletion is explicitly blocked: partial, but authoritative tombstone remains.
      await logs.evaluate(KEY=>{const remove=Storage.prototype.removeItem;Storage.prototype.removeItem=function(key){if(key===KEY)throw Error('synthetic removal refusal');return remove.call(this,key)};},KEY);
      await goClear(logs);await waitClear(logs,en,false);assert.deepEqual((await readState(o)).records,[]);assert.equal(await readLegacy(o),rawLegacy);
      receipts.push({engine:name,case:'safety/retry/clear',language:lang,pass:true});console.log('SAFETY/RETRY/CLEAR',name,lang,'PASS');await c.close();
    }
    // First-install, unavailable IDB, corrupt raw legacy, and corrupt authoritative data.
    for(const variant of ['first','unavailable','corruptLegacy','corruptIdb']){
      const c=await context(390),o=await c.newPage();await o.goto(base+'/fixture.html');await seed(o,'en',variant==='first'?null:variant==='corruptLegacy'?'corrupt':rawLegacy);
      if(variant==='corruptIdb')await o.evaluate(DB=>new Promise(resolve=>{const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>req.result.createObjectStore('records');req.onsuccess=()=>{const db=req.result,tx=db.transaction('records','readwrite');tx.objectStore('records').put({version:1,records:'corrupt'},'state');tx.oncomplete=()=>{db.close();resolve()};};}),DB);
      const p=await c.newPage();if(variant==='unavailable')await p.addInitScript(()=>Object.defineProperty(window,'indexedDB',{value:undefined,configurable:true}));
      await p.goto(target);if(variant==='first'){await ready(p);await field(p).fill('6.5');await submit(p).click();await waitSaved(p);assert.equal((await readState(o)).records.length,1);assert.equal(await readLegacy(o),null);}
      else {await p.getByRole('button',{name:'Retry reading records'}).waitFor();assert.equal(await submit(p).isDisabled(),true);assert.equal(await readLegacy(o),variant==='corruptLegacy'?'corrupt':rawLegacy);if(variant==='corruptIdb')assert.equal((await readState(o)).records,'corrupt');}
      receipts.push({engine:name,case:variant,pass:true});console.log('STORAGE',name,variant,'PASS');await c.close();
    }
  }finally{await browser.close();}
 }
 console.log('ALL PASS',JSON.stringify(receipts));
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>app.close());
