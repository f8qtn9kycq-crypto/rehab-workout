// Run a local build at 127.0.0.1:4293. PW_PACKAGE=/absolute/path/to/playwright node scripts/ankle-standalone-idb-browser-qa.cjs
// All contexts are disposable synthetic fixtures. Never point this at a user's browser or production.
const { chromium, webkit } = require(process.env.PW_PACKAGE || 'playwright');
const assert=require('node:assert/strict');
const base='http://127.0.0.1:4293';
const standalone=base+'/ankle-mobility#ankle-record-entry';
const appRoute=base+'/assessment?bodyArea=ankle&tool=ankle-mobility#ankle-mobility';
const KEY='rehab.functionalTests.v1', DB='rehab.functionalTests.v2';
const field=p=>p.locator('#ankle-cm-left'), form=p=>p.locator('#ankle-mobility form'), submit=p=>form(p).locator('button[type=submit]');
const hash=(p,want)=>p.waitForFunction(want=>location.hash===want,want);
// Cross-tab Playwright fill/click in parallel can lose a WebKit input when browser focus changes.
// Enter each actual field separately, assert both values, then submit concurrently via native
// requestSubmit so the application handlers, browser validation and IDB contention remain real.
const enterValue=async(p,value)=>{
  await p.bringToFront();
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await field(p).fill(value);
  assert.equal(await field(p).inputValue(),value);
};
const submitPair=async(a,aValue,b,bValue)=>{
  await enterValue(a,aValue); await enterValue(b,bValue);
  assert.equal(await field(a).inputValue(),aValue); assert.equal(await field(b).inputValue(),bValue);
  assert.equal(await submit(a).isEnabled(),true); assert.equal(await submit(b).isEnabled(),true);
  await Promise.all([a,b].map(p=>form(p).evaluate(form=>form.requestSubmit())));
};
const readState=p=>p.evaluate(DB=>new Promise((resolve,reject)=>{
  const req=indexedDB.open(DB,1);req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{const db=req.result,tx=db.transaction('records','readonly'),r=tx.objectStore('records').get('state');tx.oncomplete=()=>{db.close();resolve(r.result)};tx.onabort=()=>{db.close();reject(tx.error)};};
}),DB);
const seed=p=>p.evaluate(()=>{localStorage.setItem('rehab.language.v1','en');localStorage.setItem('rehab.onboardingSeen.v1','true');localStorage.setItem('rehab.safetyGate.v1',JSON.stringify({completed:true,blocked:false,redFlags:[],safetyDate:new Date().toLocaleDateString('en-CA'),completedAt:new Date().toISOString()}));});
const remeasure=async p=>{await p.getByRole('link',{name:'Measure again',exact:true}).click();await hash(p,'#ankle-record-entry');await field(p).waitFor();};
const waitAppSaved=p=>p.waitForFunction(()=>document.querySelector('#ankle-cm-left')?.value===''&&document.querySelector('#ankle-mobility form')?.getAttribute('aria-busy')==='false'&&!!document.querySelector('#ankle-mobility form [role=status]'));
const hold=p=>p.evaluate(DB=>new Promise((resolve,reject)=>{
 const req=indexedDB.open(DB,1);req.onerror=()=>reject(req.error);
 req.onsuccess=()=>{const db=req.result,tx=db.transaction('records','readwrite'),store=tx.objectStore('records');window.releaseFixtureTx=false;let first=true;const pulse=()=>{const r=store.get('state');r.onsuccess=()=>{if(first){first=false;resolve()}if(!window.releaseFixtureTx)pulse()}};pulse();tx.oncomplete=()=>db.close();tx.onabort=()=>db.close();};
}),DB);
const release=p=>p.evaluate(()=>{window.releaseFixtureTx=true});
const receipts=[];
(async()=>{
 for(const [engine,launcher] of Object.entries({chromium,webkit})){
  const browser=await launcher.launch();try{
    const c=await browser.newContext({viewport:{width:375,height:780}});await c.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
    const a=await c.newPage(),b=await c.newPage(),o=await c.newPage();await o.goto(base+'/ankle-mobility');await seed(o);
    await Promise.all([a.goto(appRoute),b.goto(standalone)]);await Promise.all([field(a).waitFor(),field(b).waitFor()]);
    for(let i=0;i<12;i++){
      await submitPair(a,'3.1',b,'8.2');
      await Promise.all([waitAppSaved(a),hash(b,'#ankle-result')]);
      const state=await readState(o);assert.equal(state.records.length,2*(i+1));assert.deepEqual(state.records.slice(0,2).map(x=>x.entry.left.cm).sort((l,r)=>l-r),[3.1,8.2]);assert.equal(new Set(state.records.map(x=>x.id)).size,state.records.length);
      await remeasure(b);
    }
    const d=await c.newPage();await d.goto(standalone);await field(d).waitFor();
    for(let i=0;i<8;i++){
      await submitPair(b,'4.2',d,'9.3');
      await Promise.all([hash(b,'#ankle-result'),hash(d,'#ankle-result')]);const state=await readState(o);assert.equal(state.records.length,24+2*(i+1));assert.deepEqual(state.records.slice(0,2).map(x=>x.entry.left.cm).sort((l,r)=>l-r),[4.2,9.3]);assert.equal(new Set(state.records.map(x=>x.id)).size,state.records.length);
      await Promise.all([remeasure(b),remeasure(d)]);
    }
    console.log('MIXED 12/12 + STANDALONE 8/8',engine,'40 durable unique rows');
    // Current and embedded invalid input rejects new oversized values without a write.
    await enterValue(b,'50.1');assert.equal(await b.getByText('New record started; re-enter any other values.',{exact:true}).count(),0);await submit(b).click();await form(b).getByRole('alert').waitFor();
    assert.match(await form(b).getByRole('alert').innerText(),/0–50 cm/);assert.equal((await readState(o)).records.length,40);
    await enterValue(a,'115');await submit(a).click();await form(a).getByRole('alert').waitFor();
    assert.match(await form(a).getByRole('alert').innerText(),/0–50 cm/);assert.equal((await readState(o)).records.length,40);
    // Embedded step 2 hides but preserves the draft; its submit handler refuses hidden writes.
    await a.getByRole('button',{name:'Continue to training settings'}).click();assert.equal(await field(a).isVisible(),false);
    await form(a).evaluate(f=>f.requestSubmit());assert.equal((await readState(o)).records.length,40);
    await a.getByRole('button',{name:'Back to today’s condition'}).click();assert.equal(await field(a).inputValue(),'115');
    await field(a).fill('');
    // Hidden forms remain mounted for draft retention but cannot submit from another tab/step.
    await field(b).fill('5.5');await field(b).blur();
    const why=b.locator('nav[aria-label] a').nth(1);await why.click();await hash(b,'#ankle-why');await form(b).waitFor({state:'hidden'});
    await b.evaluate(()=>document.querySelector('#ankle-mobility form').requestSubmit());await b.waitForTimeout(150);assert.equal((await readState(o)).records.length,40);assert.equal(await field(b).inputValue(),'5.5');
    // Return preserves the same draft; a pending save is single-flight and cannot navigate away from Why.
    await b.goBack();await hash(b,'#ankle-record-entry');await field(b).waitFor();assert.equal(await field(b).inputValue(),'5.5');await hold(o);
    await b.evaluate(()=>{const f=document.querySelector('#ankle-mobility form');f.requestSubmit();f.requestSubmit();});assert.equal(await form(b).getAttribute('aria-busy'),'true');assert.equal(await submit(b).isDisabled(),true);
    await why.click();await hash(b,'#ankle-why');await form(b).waitFor({state:'hidden'});await release(o);await b.waitForFunction(()=>document.querySelector('#ankle-mobility form')?.getAttribute('aria-busy')==='false');assert.equal((await readState(o)).records.length,41);assert.equal(new URL(b.url()).hash,'#ankle-why');
    await b.goBack();await hash(b,'#ankle-record-entry');await field(b).waitFor();assert.equal(await field(b).inputValue(),'');
    // Global clear in a different tab invalidates the unsent standalone epoch, but preserves draft UI.
    await field(b).fill('9.9');await b.locator('#ankle-cm-right').fill('11');await b.locator('#ankle-symptom-right').selectOption('present');await o.goto(base+'/logs');o.once('dialog',dialog=>dialog.accept());await o.locator('section[aria-labelledby=records-local-data-title] button').click();
    await o.locator('section[aria-labelledby=records-local-data-title] [role=status]').filter({hasText:'Local app data was cleared'}).waitFor();
    await b.locator('#none-of-above-label').waitFor();assert.equal(await form(b).isVisible(),false);assert.equal(await field(b).inputValue(),'9.9');assert.deepEqual((await readState(o)).records,[]);
    const oldRaw=JSON.stringify([{measuredAt:'2026-06-01T00:00:00.000Z',left:{cm:99,symptom:null},right:{cm:null,symptom:null}}]);await o.evaluate(({KEY,oldRaw})=>localStorage.setItem(KEY,oldRaw),{KEY,oldRaw});
    await b.locator('#none-of-above-label').click();await b.locator('button[aria-describedby=safety-ready-message]').click();await field(b).waitFor();assert.equal(await field(b).inputValue(),'9.9');
    await b.getByText('Older preview data appeared after clear.',{exact:false}).waitFor();
    await submit(b).click();await form(b).getByRole('alert').waitFor();assert.match(await form(b).getByRole('alert').innerText(),/Records were cleared/);assert.equal(await field(b).inputValue(),'9.9');assert.deepEqual((await readState(o)).records,[]);
    // A deliberate new edit under freshly confirmed safety can save after reset.
    await field(b).fill('6.6');assert.equal(await b.locator('#ankle-cm-right').inputValue(),'');assert.equal(await b.locator('#ankle-symptom-right').inputValue(),'');const draftNotice=form(b).getByRole('status').filter({hasText:'New record started; re-enter any other values.'});assert.equal(await draftNotice.isVisible(),true);assert.equal(await draftNotice.getAttribute('aria-live'),'polite');assert.equal(await form(b).getByRole('alert').count(),0);await b.locator('#ankle-symptom-left').selectOption('none');assert.equal(await draftNotice.isVisible(),true);await submit(b).click();await hash(b,'#ankle-result');let state=await readState(o);assert.equal(state.records.length,1);assert.equal(state.records[0].entry.left.cm,6.6);assert.equal(state.records[0].entry.right.cm,null);assert.equal(state.records[0].entry.right.symptom,null);assert.equal(state.records[0].entry.left.symptom,'none');assert.equal(await b.getByText('New record started; re-enter any other values.',{exact:true}).count(),0);assert.equal(await o.evaluate(KEY=>localStorage.getItem(KEY),KEY),oldRaw);
    console.log('HIDDEN/PENDING/CLEAR',engine,'PASS');
    receipts.push({engine,mixedPairs:12,standalonePairs:8,hiddenSubmit:'pass',singleFlight:'pass',navigation:'pass',clearStaleDraft:'pass',legacyReplay:'pass'});await c.close();
    // Direct results must distinguish an unavailable authoritative store from genuinely empty history.
    const unavailable=await browser.newContext();await unavailable.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());const p=await unavailable.newPage();await p.addInitScript(()=>{Object.defineProperty(window,'indexedDB',{value:undefined,configurable:true});localStorage.setItem('rehab.language.v1','en');localStorage.setItem('rehab.onboardingSeen.v1','true');localStorage.setItem('rehab.safetyGate.v1',JSON.stringify({completed:true,blocked:false,redFlags:[],safetyDate:new Date().toLocaleDateString('en-CA'),completedAt:new Date().toISOString()}));});await p.goto(base+'/ankle-mobility#ankle-result');await p.locator('#ankle-check [role=alert]:visible').filter({hasText:'Could not read ankle records. Existing records were not replaced.'}).waitFor();assert.ok(!(await p.getByText('No saved measurements yet',{exact:false}).isVisible()));await unavailable.close();console.log('UNAVAILABLE RESULTS',engine,'PASS');
  }finally{await browser.close()}
 }
 console.log('ALL PASS',JSON.stringify(receipts));
})().catch(e=>{console.error(e);process.exitCode=1});
