// Optional real-engine QA: npm run build; PW_PACKAGE=/absolute/path/to/playwright node scripts/ankle-clear-pending-browser-qa.cjs
// Every run uses a new, disposable, synthetic-only localhost browser context.
const { chromium, webkit } = require(process.env.PW_PACKAGE || 'playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const root = path.resolve(process.env.FLOOR_DIST || path.join(__dirname, '../dist'));
const mime = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.webp':'image/webp', '.png':'image/png', '.svg':'image/svg+xml' };
const server = http.createServer((request, response) => {
  const name = new URL(request.url, 'http://localhost').pathname;
  if (name === '/fixture.html') { response.writeHead(200, {'Content-Type':'text/html'}); response.end('<html><body>synthetic fixture only</body></html>'); return; }
  let file = path.join(root, name);
  if (!file.startsWith(root + '/') || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(root,'index.html');
  response.writeHead(200, {'Content-Type':mime[path.extname(file)]||'application/octet-stream'}); fs.createReadStream(file).pipe(response);
});
const DB='rehab.functionalTests.v2', LEGACY='rehab.functionalTests.v1', OUTCOME='rehab.functionalOutcomes.v2', ACTIVITY='rehab.activities.v1', PLAN='rehab.weeklyActivityPlan.v1', LOG='rehab.trainingLogs.v2', OTHER='unrelated-fixture';
const rawLegacy='[ { "synthetic": "legacy fixture" } ]';
const oldOutcome={id:'old-fixture-outcome',date:'2026-06-01T00:00:00Z',bodyArea:'shoulder',questionId:'function-shoulder',score:4,note:'old synthetic fixture'};
const oldActivity={id:'old-fixture-cycle',date:'2026-06-01',kind:'cycling',actualMinutes:15,completed:true,symptomResponse:'same'};
const oldLog={id:'old-fixture-log',date:'2026-06-01T12:00:00Z',exerciseId:'shoulder-flexion',exerciseTitle:'synthetic guided record',bodyArea:'shoulder',type:'mobility',level:'beginner',setsCompleted:1,repsCompleted:5,plannedSets:1,plannedReps:5,painBefore:0,painAfter:0,difficultyRating:5,sets:[{reps:5,completed:true}]};
const section=p=>p.locator('section[aria-labelledby="records-local-data-title"]');
const message=p=>section(p).locator('[role=status]');
const clear=async p=>{p.once('dialog',dialog=>dialog.accept()); await section(p).locator('button').click();};
const read=p=>p.evaluate(keys=>Object.fromEntries(keys.map(key=>[key,localStorage.getItem(key)])),[LEGACY,OUTCOME,ACTIVITY,PLAN,LOG,OTHER]);
const seed=(p,l)=>p.evaluate(({l,LEGACY,OUTCOME,ACTIVITY,PLAN,LOG,OTHER,rawLegacy,oldOutcome,oldActivity,oldLog})=>{
  localStorage.setItem('rehab.language.v1',l); localStorage.setItem('rehab.onboardingSeen.v1','true');
  localStorage.setItem(LEGACY,rawLegacy); localStorage.setItem(OUTCOME,JSON.stringify([oldOutcome])); localStorage.setItem(ACTIVITY,JSON.stringify([oldActivity])); localStorage.setItem(LOG,JSON.stringify([oldLog])); localStorage.setItem(PLAN,'[0,2,5,0,1,3,4]'); localStorage.setItem(OTHER,'leave-me');
}, {l,LEGACY,OUTCOME,ACTIVITY,PLAN,LOG,OTHER,rawLegacy,oldOutcome,oldActivity,oldLog});
const hold=p=>p.evaluate(DB=>new Promise((resolve,reject)=>{
  const request=indexedDB.open(DB,1); request.onupgradeneeded=()=>request.result.createObjectStore('records'); request.onerror=()=>reject(request.error);
  request.onsuccess=()=>{const db=request.result, tx=db.transaction('records','readwrite'), store=tx.objectStore('records'); window.releaseFixture=false; let first=true;
    const pulse=()=>{const r=store.get('state');r.onsuccess=()=>{if(first){first=false;resolve();}if(!window.releaseFixture)pulse();};};pulse(); tx.oncomplete=tx.onabort=()=>db.close();};
}),DB);
const release=p=>p.evaluate(()=>{window.releaseFixture=true;});
const assertPartial=async(p,sentinel,l)=>{
  await message(p).filter({hasText:l==='en'?'Some local data was cleared':'已清除部分本機資料'}).waitFor();
  const data=await read(sentinel); assert.equal(data[LEGACY],rawLegacy); assert.equal(data[OUTCOME],null); assert.equal(data[OTHER],'leave-me');
  assert.equal(await section(p).locator('button').isEnabled(),true); assert.equal(await p.locator('#function-check-in button[type=submit]').isEnabled(),true);
};
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r)); const base='http://127.0.0.1:'+server.address().port; try{
  for(const [name,engine] of Object.entries({chromium,webkit})) {const browser=await engine.launch(); try{
    for(const l of ['zh-TW','en']) for(const mode of ['contention','missing','restricted','newer']) {
      const c=await browser.newContext({viewport:{width:320,height:780}}); await c.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort()); try{
        const fixture=await c.newPage(); await fixture.goto(base+'/fixture.html'); await seed(fixture,l);
        const p=await c.newPage(), errors=[]; p.on('pageerror',e=>errors.push(e.message));
        if(mode==='missing') await p.addInitScript(()=>Object.defineProperty(window,'indexedDB',{value:undefined,configurable:true}));
        if(mode==='restricted') await p.addInitScript(()=>Object.defineProperty(window,'indexedDB',{get(){throw new DOMException('synthetic restricted IDB capability','SecurityError')},configurable:true}));
        if(mode==='newer') await fixture.evaluate(DB=>new Promise((resolve,reject)=>{
          const req=indexedDB.open(DB,2);req.onupgradeneeded=()=>req.result.createObjectStore('records');req.onerror=()=>reject(req.error);req.onsuccess=()=>{const db=req.result,tx=db.transaction('records','readwrite');tx.objectStore('records').put({synthetic:'future-version fixture'},'state');tx.oncomplete=()=>{db.close();resolve();};};
        }),DB);
        if(mode==='contention') await hold(fixture);
        await p.goto(base+'/logs');
        assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no horizontal overflow at 320');
        const outcome=p.locator('#function-check-in form'), cycle=p.locator('#records-cycling form');
        if(mode==='contention') {
          // Prepare otherwise writable controls before clear; do not seed any new record.
          await outcome.locator('textarea').fill('new synthetic check-in'); await cycle.locator('input[type=number]').fill('12');await cycle.locator('select').selectOption('same');
          await p.evaluate(()=>document.querySelectorAll('section[aria-labelledby="records-history-title"] details').forEach(el=>el.open=true));
          const history=p.locator('section[aria-labelledby="records-history-title"]');
          const plan=history.locator('#weekly-schedule select').first();
          const next=history.locator('[data-record-id="activity:old-fixture-cycle"] select').first();
          const setSave=history.getByText(l==='en'?'Save set details':'儲存每組細節',{exact:true}).first();
          assert.equal(await plan.isEnabled(),true); assert.equal(await next.isEnabled(),true); assert.equal(await setSave.isEnabled(),true);
          await clear(p); await message(p).filter({hasText:l==='en'?'Clearing local data':'正在清除本機資料'}).waitFor();
          const pending=await read(fixture); assert.equal(pending[OUTCOME],null); assert.equal(pending[ACTIVITY],null); assert.equal(pending[PLAN],null); assert.equal(pending[OTHER],'leave-me');
          assert.equal(await section(p).locator('button').isEnabled(),false);
          const guarded=p.locator('.page > fieldset'); assert.equal(await guarded.getAttribute('inert'),'');
          for(const control of [outcome.locator('button[type=submit]'), cycle.locator('button[type=submit]'),plan,next,setSave])assert.equal(await control.isEnabled(),false);
          // Dispatch real forms' submit, select changes, click and link events in addition to disabled/inert UI.
          for(const form of [outcome,cycle])assert.equal(await form.evaluate(el=>el.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))),false);
          for(const select of [plan,next])assert.equal(await select.evaluate(el=>el.dispatchEvent(new Event('change',{bubbles:true,cancelable:true}))),false);
          assert.equal(await setSave.evaluate(el=>el.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}))),false);
          assert.equal(await guarded.locator('a[href="/logs/new"]').evaluate(el=>el.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}))),false);
          assert.deepEqual(await read(fixture),pending,'no additional mutation from any in-page action');
          assert.match(await message(p).innerText(),l==='en'?/Clearing local data/:/正在清除本機資料/); assert.equal(await section(p).locator('button').isEnabled(),false);
          await release(fixture); await message(p).filter({hasText:l==='en'?'Local app data was cleared':'本機資料已清除'}).waitFor();
          assert.equal(await guarded.getAttribute('inert'),null);assert.equal(await outcome.locator('button[type=submit]').isEnabled(),true);assert.equal(await cycle.locator('button[type=submit]').isEnabled(),true);
          const after=await read(fixture); assert.equal(after[LEGACY],null);assert.equal(after[OUTCOME],null);assert.equal(after[ACTIVITY],null);assert.equal(after[PLAN],null);assert.equal(after[OTHER],'leave-me');
          await outcome.locator('textarea').fill('new synthetic check-in after clear');await outcome.locator('button[type=submit]').click();
          const created=JSON.parse((await read(fixture))[OUTCOME]);assert.equal(created.length,1);assert.equal(created[0].note,'new synthetic check-in after clear');assert.equal(await message(p).count(),0);
        } else {
          await clear(p); await assertPartial(p,fixture,l);
          if(mode==='newer'){
            const retained=await fixture.evaluate(DB=>new Promise((resolve,reject)=>{const req=indexedDB.open(DB,2);req.onerror=()=>reject(req.error);req.onsuccess=()=>{const db=req.result,tx=db.transaction('records','readonly'),read=tx.objectStore('records').get('state');tx.oncomplete=()=>{db.close();resolve(read.result);};};}),DB);
            assert.equal(retained.synthetic,'future-version fixture');
          }
          // Retry remains operational even if the capability is still unavailable.
          await clear(p); await assertPartial(p,fixture,l);
        }
        assert.deepEqual(errors,[]);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no horizontal overflow after completion');
        console.log(name,l,mode,'PASS');
      } finally { await c.close(); }
    }
  } finally { await browser.close(); }}
}finally{await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1});
