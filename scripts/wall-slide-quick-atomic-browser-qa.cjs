'use strict';
// Synthetic localhost only: native exercise UI under the production atomic writer, no real records.
// PW_PACKAGE=/absolute/path/to/playwright node scripts/wall-slide-quick-atomic-browser-qa.cjs
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(process.env.APP_DIST||path.join(__dirname,'../dist'));
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');
 if(u.pathname==='/fixture.html'){res.writeHead(200,{'Content-Type':'text/html'});return res.end('<html>isolated fixture</html>');}
 let f=path.join(root,u.pathname);
 if(!f.startsWith(root+'/')||!fs.existsSync(f)||fs.statSync(f).isDirectory())f=path.join(root,'index.html');
 res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);
});
const state=p=>p.evaluate(()=>new Promise((resolve,reject)=>{
 const q=indexedDB.open('rehab.manualWorkouts.v2',1);q.onerror=()=>reject(q.error);
 q.onupgradeneeded=()=>q.result.createObjectStore('records');
 q.onsuccess=()=>{const c=q.result,t=c.transaction('records','readonly'),r=t.objectStore('records').get('state');
 t.oncomplete=()=>{c.close();resolve(r.result)};t.onabort=()=>{c.close();reject(t.error)}};
}));
const record=p=>p.locator('#record'), basic=p=>record(p).locator('form > fieldset > div input'), rows=p=>record(p).locator('details fieldset'), details=p=>record(p).locator('details');
const submit=p=>record(p).locator('button[type=submit]');
const ready=async(p,url)=>{if(p.url()===url)await p.reload();else await p.goto(url);await basic(p).nth(1).waitFor();await submit(p).waitFor();};
const setBase=async(p,n,reps)=>{await basic(p).nth(0).fill(String(n));await basic(p).nth(1).fill(String(reps))};
const expand=async p=>{if(!await details(p).evaluate(e=>e.open))await details(p).locator('summary').click();await rows(p).first().locator('input[type=number]').first().waitFor({state:'visible'})};
const collapse=async p=>{if(await details(p).evaluate(e=>e.open))await details(p).locator('summary').click();assert.equal(await rows(p).first().locator('input[type=number]').first().isVisible(),false)};
const setRow=async(row,{reps,equipment,grip,weight})=>{await row.locator('input[type=number]').nth(0).fill(String(reps));await row.locator('select').selectOption(equipment);await row.locator('input[maxlength="40"]').fill(grip);await row.locator('input[type=number]').nth(1).fill(String(weight))};
const values=e=>e.sets.map(s=>[s.reps,s.equipmentId??null,s.grip??null,s.weightKg??null]);
async function waitCount(o,n){
 for(let i=0;i<100;i++){const x=await state(o);if(x?.history?.length===n)return x;await new Promise(r=>setTimeout(r,50))}
 throw Error('history count expected '+n);
}
const save=async(p,o,n)=>{await submit(p).click();await record(p).locator('button[type=reset]').waitFor();return waitCount(o,n)};
const latest=(v)=>v.history[0].exercises[0];
const assertWallSlide=(v,want)=>{const e=latest(v);assert.equal(e.exerciseId,'shoulder-wall-slide');assert.equal(e.repBasis,undefined);assert(e.sets.every(s=>!Object.hasOwn(s,'holdSeconds')&&!Object.hasOwn(s,'durationSeconds')));assert.deepEqual(values(e),want);assert.deepEqual(values(v.drafts.find(d=>d.id===v.history[0].id).exercises[0]),want)};
async function guidedSafety(p,o,base,wallSlide,lang){
 const session=base+'/session/shoulder-wall-slide';
 const setSafety=patch=>o.evaluate(patch=>{const value={completed:true,blocked:false,redFlags:[],safetyDate:new Date().toLocaleDateString('en-CA'),completedAt:new Date().toISOString(),...patch};localStorage.setItem('rehab.safetyGate.v1',JSON.stringify(value))},patch);
 const clearSafety=()=>o.evaluate(()=>localStorage.removeItem('rehab.safetyGate.v1'));
 const start=p.getByRole('button',{name:lang==='en'?'Start training':'開始訓練',exact:true});
 const detailStart=p.locator('#start a[href="/session/shoulder-wall-slide"]');
 await clearSafety();await p.goto(wallSlide);await detailStart.waitFor();const originalDetail=await detailStart.getAttribute('href');
 assert.equal(originalDetail,'/session/shoulder-wall-slide');
 await detailStart.click();await p.waitForURL('**/safety');assert.equal(await start.count(),0);
 await setSafety({safetyDate:'1900-01-01'});await p.goto(session);await p.waitForURL('**/safety');assert.equal(await start.count(),0);
 await setSafety({blocked:true,redFlags:['acute-severe-pain']});await p.goto(session);await p.waitForURL('**/safety');assert.equal(await start.count(),0);
 await setSafety({});await p.goto(session);await start.waitFor();assert.equal(await start.isEnabled(),false);
 const pain=p.locator('input[type=range]').first();await pain.press('End');for(let i=0;i<4;i++)await pain.press('ArrowLeft');
 assert.equal(await pain.inputValue(),'6');assert.equal(await start.isEnabled(),false);
 await p.locator('[role=group]').filter({has:pain}).locator('button[aria-pressed]').click();assert.equal(await pain.inputValue(),'0');assert.equal(await start.isEnabled(),true);
 await start.click();await p.getByRole('button',{name:lang==='en'?'Exit session':'離開訓練',exact:true}).waitFor();
 await p.getByRole('button',{name:lang==='en'?'Exit session':'離開訓練',exact:true}).click();
 await p.getByRole('button',{name:lang==='en'?'Exit without saving':'不儲存離開',exact:true}).click();await p.waitForURL('**/exercises');
 assert.deepEqual(await o.evaluate(()=>JSON.parse(localStorage.getItem('rehab.trainingLogs.v2')||'[]')),[]);
 await clearSafety();
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port, wallSlide=base+'/exercise/shoulder-wall-slide#record';
 let profiles=0;
 try{for(const [engine,driver]of Object.entries({chromium,webkit})){const browser=await driver.launch();try{for(const width of [320,375,390])for(const lang of ['en','zh-TW']){
  const c=await browser.newContext({viewport:{width,height:844},locale:lang});
  try{
   await c.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
   const [o,p]=await Promise.all([c.newPage(),c.newPage()]);await o.goto(base+'/fixture.html');await o.evaluate(l=>{localStorage.setItem('rehab.language.v1',l);localStorage.setItem('rehab.onboardingSeen.v1','true')},lang);
   if(process.env.BASELINE){
    await p.goto(wallSlide);await record(p).locator('select').waitFor();assert.equal(await record(p).locator('form').count(),0);
    assert.equal(await record(p).locator('select').first().inputValue(),'wall');assert.equal(await record(p).locator('a').getAttribute('href'),'/logs/new?exercise=shoulder-wall-slide&equipment=wall');
    await record(p).locator('a').click();await p.waitForURL('**/logs/new?*');
    const equip=p.locator('select').filter({has:p.locator('option[value="wall"]')}).first();await equip.waitFor();assert.equal(await equip.inputValue(),'wall');
    assert.equal(await p.locator('form.space-y-5 input[inputmode=numeric]').first().inputValue(),'');const empty=await waitCount(o,0);assert.equal(empty.drafts.length,0);
    await guidedSafety(p,o,base,wallSlide,lang);assert.deepEqual(await state(o),empty);console.log(engine,width,lang,'BASELINE full-form wall metadata and guarded Start PASS');profiles++;continue;
   }
   await guidedSafety(p,o,base,wallSlide,lang);
   await ready(p,wallSlide);assert.equal(await basic(p).nth(1).inputValue(),'');assert.equal(await basic(p).nth(1).evaluate(i=>i.labels[0].textContent),lang==='en'?'Reps':'次數');
   assert.equal(await p.locator('#start a[href="/session/shoulder-wall-slide"]').count(),1);assert.equal(await record(p).locator('a').getAttribute('href'),'/logs/new?exercise=shoulder-wall-slide&equipment=wall');
   const empty=await waitCount(o,0);assert.equal(empty.drafts.length,0);
   await record(p).locator('a').click();await p.waitForURL('**/logs/new?*');assert.equal(new URL(p.url()).searchParams.get('exercise'),'shoulder-wall-slide');
   const equip=p.locator('select').filter({has:p.locator('option[value="wall"]')}).first();await equip.waitFor();assert.equal(await equip.inputValue(),'wall');
   assert.deepEqual(await state(o),empty,'opening full form does not fabricate a record');
   await ready(p,wallSlide);assert.equal(await basic(p).nth(1).inputValue(),'');
   for(const [setCount,dose] of [['1',''],['0','5'],['1','1.5']]){
    await basic(p).nth(0).fill(setCount);await basic(p).nth(1).fill(dose);
    assert.equal(await record(p).locator('form').evaluate(f=>f.checkValidity()),false);
    await submit(p).click();assert.deepEqual(await state(o),empty);
   }
   await ready(p,wallSlide);await setBase(p,1,5);let n=1;assertWallSlide(await save(p,o,n),[[5,null,null,null]]);
   await ready(p,wallSlide);await setBase(p,3,7);await expand(p);
   assert.equal(await rows(p).first().locator('input[inputmode="decimal"]').inputValue(),'');
   assert.equal(await rows(p).first().locator('select').inputValue(),'');
   assert.equal(await rows(p).first().locator('input[maxlength="40"]').inputValue(),'');
   await setRow(rows(p).nth(0),{reps:6,equipment:'wall',grip:'fixture grip',weight:0});
   await setRow(rows(p).nth(1),{reps:8,equipment:'wall',grip:'clear',weight:12.5});
   await rows(p).nth(1).locator('select').selectOption('');await rows(p).nth(1).locator('input[maxlength="40"]').fill('');
   await collapse(p);assertWallSlide(await save(p,o,++n),[[6,'wall','fixture grip',0],[8,null,null,12.5],[7,null,null,null]]);
   // The exact new ID must not silently save a hidden fractional reps override.
   await ready(p,wallSlide);await setBase(p,1,5);await expand(p);const fraction=rows(p).first().locator('input[type=number]').first();await fraction.fill('1.5');await collapse(p);
   let prior=await state(o);await submit(p).click();await record(p).locator('[role=alert]').waitFor();assert.deepEqual(await state(o),prior);assert.equal(await fraction.isVisible(),true);
   await fraction.fill('');await collapse(p);assertWallSlide(await save(p,o,++n),[[5,null,null,null]]);
   // Real native malformed numeric text may survive collapse in WebKit; never treat it as blank.
   let badRejected=0,sanitizedEmpty=0;
   for(const pos of [0,1])for(const token of ['-','1e']){
    await ready(p,wallSlide);await setBase(p,1,5);await expand(p);const input=rows(p).first().locator('input[type=number]').nth(pos);
    await input.pressSequentially(token);const before=await input.evaluate(e=>({value:e.value,bad:e.validity.badInput}));await collapse(p);
    const after=await input.evaluate(e=>({value:e.value,bad:e.validity.badInput}));assert.equal(after.value,'');
    if(engine==='webkit')assert.equal(after.bad,true);
    if(after.bad){prior=await state(o);await submit(p).click();await record(p).locator('[role=alert]').waitFor();assert.deepEqual(await state(o),prior);assert.equal(await input.isVisible(),true);await input.fill('');await collapse(p);badRejected++}
    else{assert.equal(before.bad,false);sanitizedEmpty++}
    assertWallSlide(await save(p,o,++n),[[5,null,null,null]]);
   }
   // A failed IDB atomic commit creates neither record nor draft. Retry keeps all synthetic IDs.
   await ready(p,wallSlide);await setBase(p,1,5);await expand(p);await setRow(rows(p).first(),{reps:9,equipment:'wall',grip:'atomic retry',weight:0});await collapse(p);
   prior=await state(o);await p.evaluate(()=>{const native=IDBObjectStore.prototype.put;window.failWallSlide=true;IDBObjectStore.prototype.put=function(...args){const r=native.apply(this,args);if(window.failWallSlide&&this.name==='records'){
      window.failedWallSlideIdentity=args[0].drafts[0].id;window.failedWallSlideExercise=args[0].drafts[0].exercises[0].id;window.failedWallSlideSet=args[0].drafts[0].exercises[0].sets[0].id;
      const tx=this.transaction;r.addEventListener('success',()=>tx.abort(),{once:true});
   }return r}});
   await submit(p).click();await record(p).locator('[role=alert]').waitFor();assert.deepEqual(await state(o),prior);
   assert.equal(await basic(p).nth(1).inputValue(),'5');const ids=await p.evaluate(()=>[window.failedWallSlideIdentity,window.failedWallSlideExercise,window.failedWallSlideSet]);assert(ids.every(Boolean));
   await p.evaluate(()=>{window.failWallSlide=false;const f=document.querySelector('#record form');f.requestSubmit();f.requestSubmit()});await record(p).locator('button[type=reset]').waitFor();
   const after=await waitCount(o,++n);assertWallSlide(after,[[9,'wall','atomic retry',0]]);const d=after.drafts.find(d=>d.id===ids[0]);assert(d);
   assert.deepEqual([d.id,d.exercises[0].id,d.exercises[0].sets[0].id],ids);assert.equal(after.history.filter(h=>h.id===ids[0]).length,1);
   await record(p).locator('a[href*="/logs/new?draft="]').click();await p.waitForURL('**/logs/new?draft=*');assert.equal(new URL(p.url()).searchParams.get('draft'),ids[0]);
   // All six prior recorders retain their scope, labels and current detail behavior.
   for(const [id,label]of [['catalog-pull-up',lang==='en'?'Reps':'次數'],['catalog-shoulder-press',lang==='en'?'Reps':'次數'],['catalog-dip',lang==='en'?'Reps':'次數'],['catalog-seated-row',lang==='en'?'Reps':'次數'],['catalog-side-squat',lang==='en'?'Reps per side':'每側次數'],['neck-wall-posture',lang==='en'?'Hold time (seconds)':'停留時間（秒）']]){
    await ready(p,base+'/exercise/'+id+'#record');assert.equal(await basic(p).nth(1).evaluate(i=>i.labels[0].textContent),label);
   }
   for(const [id,equipment] of [['catalog-pull-up','bodyweight'],['catalog-shoulder-press','barbell']]){
    await ready(p,base+'/exercise/'+id+'#record');await setBase(p,3,5);await expand(p);
    assert.equal(await rows(p).first().locator('select').inputValue(),'');
    await setRow(rows(p).nth(0),{reps:7,equipment,grip:'retained adjacent',weight:0});
    await setRow(rows(p).nth(1),{reps:8,equipment,grip:'clear',weight:2.5});
    await rows(p).nth(1).locator('select').selectOption('');await rows(p).nth(1).locator('input[maxlength="40"]').fill('');
    await collapse(p);
    const adjacent=latest(await save(p,o,++n));assert.equal(adjacent.exerciseId,id);assert.deepEqual(values(adjacent),[[7,equipment,'retained adjacent',0],[8,null,null,2.5],[5,null,null,null]]);
   }
   await ready(p,base+'/exercise/catalog-dip#record');await setBase(p,1,5);await expand(p);await setRow(rows(p).first(),{reps:7,equipment:'bodyweight',grip:'dip retained',weight:0});await collapse(p);
   let adjacent=latest(await save(p,o,++n));assert.equal(adjacent.exerciseId,'catalog-dip');assert.deepEqual(values(adjacent),[[7,'bodyweight','dip retained',0]]);
   await ready(p,base+'/exercise/catalog-seated-row#record');await setBase(p,1,5);await expand(p);await setRow(rows(p).first(),{reps:7,equipment:'machine',grip:'row retained',weight:12.5});await collapse(p);
   adjacent=latest(await save(p,o,++n));assert.equal(adjacent.exerciseId,'catalog-seated-row');assert.deepEqual(values(adjacent),[[7,'machine','row retained',12.5]]);
   await ready(p,base+'/exercise/catalog-side-squat#record');await setBase(p,1,5);await record(p).locator('#side-squat-primary-equipment').selectOption('chair');await expand(p);
   await rows(p).first().locator('input[type=number]').first().fill('7');await collapse(p);
   adjacent=latest(await save(p,o,++n));assert.equal(adjacent.exerciseId,'catalog-side-squat');assert.equal(adjacent.repBasis,'per-side');assert.deepEqual(values(adjacent),[[7,'chair',null,null]]);
   await ready(p,base+'/exercise/neck-wall-posture#record');await setBase(p,1,13);adjacent=latest(await save(p,o,++n));assert.equal(adjacent.exerciseId,'neck-wall-posture');assert.equal(adjacent.sets[0].holdSeconds,13);assert.equal(adjacent.sets[0].reps,undefined);
   await ready(p,wallSlide);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));const button=await submit(p).boundingBox();assert(button&&button.height>=44);
   assert.deepEqual(await o.evaluate(()=>[localStorage.getItem('rehab.manualWorkouts.v1'),localStorage.getItem('rehab.manualWorkoutDrafts.v1')]),[null,null]);
   console.log(engine,width,lang,'PASS total reps, wall fallback, guarded Start/pain, collapse, hidden invalid, atomic failure/retry IDs, adjacent controls; native badInput',badRejected,'sanitized',sanitizedEmpty);profiles++;
  }finally{await c.close()}
 }}finally{await browser.close()}}assert.equal(profiles,12);console.log('ALL PASS',profiles)}finally{server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
