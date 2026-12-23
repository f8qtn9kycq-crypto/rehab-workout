'use strict';
// Synthetic localhost only: native exercise UI under the production atomic writer, no real records.
// PW_PACKAGE=/absolute/path/to/playwright node scripts/seated-row-quick-atomic-browser-qa.cjs
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=process.env.QA_DIST ? path.resolve(process.env.QA_DIST) : path.resolve(__dirname,'../dist');
const oldNegative=process.env.QA_EXPECT_OLD==='1';
const oldMachineFallback=process.env.QA_EXPECT_MACHINE_FALLBACK==='1';
const baselineOnly=oldNegative||oldMachineFallback;
if(baselineOnly&&!process.env.QA_DIST)throw Error('Separate baseline dist required');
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
const assertMachineRow=(v,want)=>{const e=latest(v);assert.equal(e.exerciseId,'catalog-seated-row');assert.equal(e.repBasis,undefined);assert(e.sets.every(s=>!Object.hasOwn(s,'holdSeconds')&&!Object.hasOwn(s,'durationSeconds')));assert.deepEqual(values(e),want);assert.deepEqual(values(v.drafts.find(d=>d.id===v.history[0].id).exercises[0]),want)};
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port, machineRow=base+'/exercise/catalog-seated-row#record';
 let profiles=0;
 try{for(const [engine,driver]of Object.entries({chromium,webkit})){if(baselineOnly&&engine!=='chromium')continue;const browser=await driver.launch();try{for(const width of (baselineOnly?[375]:[320,375,390]))for(const lang of (baselineOnly?['en']:['en','zh-TW'])){
  const c=await browser.newContext({viewport:{width,height:844},locale:lang});
  try{
   await c.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
   const [o,p]=await Promise.all([c.newPage(),c.newPage()]);await o.goto(base+'/fixture.html');await o.evaluate(l=>{localStorage.setItem('rehab.language.v1',l);localStorage.setItem('rehab.onboardingSeen.v1','true')},lang);
   if(oldMachineFallback){
    for(const id of ['catalog-lat-pulldown','catalog-leg-extension']){
     await p.goto(base+'/exercise/'+id+'#record');await record(p).locator('select').waitFor();
     assert.equal(await record(p).locator('button[type=submit]').count(),0);assert.equal(await record(p).locator('select').inputValue(),'machine');
     assert.equal(await record(p).locator('a').getAttribute('href'),'/logs/new?exercise='+id+'&equipment=machine');
     assert.equal(await p.locator('a[href="/session/'+id+'"]').count(),0);
     const before=await waitCount(o,0);await record(p).locator('a').click();await p.waitForURL('**/logs/new?*');
     const equip=p.locator('select').filter({has:p.locator('option[value="machine"]')}).first();await equip.waitFor();assert.equal(await equip.inputValue(),'machine');assert.deepEqual(await state(o),before);
     console.log('OLD FALLBACK PROOF',id,'machine setup and full form only; no quick save');
    }
    profiles++;continue;
   }
   if(oldNegative){
    let n=0;
    for(const id of ['catalog-pull-up','catalog-shoulder-press']){
     await ready(p,base+'/exercise/'+id+'#record');await setBase(p,1,5);await expand(p);await setRow(rows(p).first(),{reps:7,equipment:'bodyweight',grip:'lost prior details',weight:2});await collapse(p);
     const e=latest(await save(p,o,++n));assert.equal(e.exerciseId,id);assert.deepEqual(values(e),[[5,null,null,null]]);
     console.log('OLD NEGATIVE PROOF',id,'collapsed fields discarded');
    }
    profiles++;continue;
   }
   await ready(p,machineRow);assert.equal(await basic(p).nth(1).inputValue(),'');assert.equal(await basic(p).nth(1).evaluate(i=>i.labels[0].textContent),lang==='en'?'Reps':'次數');
   assert.equal(await p.locator('a[href="/session/catalog-seated-row"]').count(),0);assert.equal(await record(p).locator('a').getAttribute('href'),'/logs/new?exercise=catalog-seated-row&equipment=machine');
   const empty=await waitCount(o,0);assert.equal(empty.drafts.length,0);
   await record(p).locator('a').click();await p.waitForURL('**/logs/new?*');assert.equal(new URL(p.url()).searchParams.get('exercise'),'catalog-seated-row');
   const equip=p.locator('select').filter({has:p.locator('option[value="machine"]')}).first();await equip.waitFor();assert.equal(await equip.inputValue(),'machine');
   assert.deepEqual(await state(o),empty,'opening full form does not fabricate a record');
   await ready(p,machineRow);assert.equal(await basic(p).nth(1).inputValue(),'');
   for(const [setCount,dose] of [['1',''],['0','5'],['1','1.5']]){
    await basic(p).nth(0).fill(setCount);await basic(p).nth(1).fill(dose);
    assert.equal(await record(p).locator('form').evaluate(f=>f.checkValidity()),false);
    await submit(p).click();assert.deepEqual(await state(o),empty);
   }
   await ready(p,machineRow);await setBase(p,1,5);let n=1;assertMachineRow(await save(p,o,n),[[5,null,null,null]]);
   await ready(p,machineRow);await setBase(p,2,7);await expand(p);
   assert.equal(await rows(p).first().locator('input[inputmode="decimal"]').inputValue(),'');
   assert.equal(await rows(p).first().locator('select').inputValue(),'');
   assert.equal(await rows(p).first().locator('input[maxlength="40"]').inputValue(),'');
   await setRow(rows(p).nth(0),{reps:6,equipment:'machine',grip:'fixture grip',weight:0});
   await setRow(rows(p).nth(1),{reps:8,equipment:'machine',grip:'clear',weight:12.5});
   await rows(p).nth(1).locator('select').selectOption('');await rows(p).nth(1).locator('input[maxlength="40"]').fill('');
   await collapse(p);assertMachineRow(await save(p,o,++n),[[6,'machine','fixture grip',0],[8,null,null,12.5]]);
   // The exact new ID must not silently save a hidden fractional reps override.
   await ready(p,machineRow);await setBase(p,1,5);await expand(p);const fraction=rows(p).first().locator('input[type=number]').first();await fraction.fill('1.5');await collapse(p);
   let prior=await state(o);await submit(p).click();await record(p).locator('[role=alert]').waitFor();assert.deepEqual(await state(o),prior);assert.equal(await fraction.isVisible(),true);
   await fraction.fill('');await collapse(p);assertMachineRow(await save(p,o,++n),[[5,null,null,null]]);
   // Real native malformed numeric text may survive collapse in WebKit; never treat it as blank.
   let badRejected=0,sanitizedEmpty=0;
   for(const pos of [0,1])for(const token of ['-','1e']){
    await ready(p,machineRow);await setBase(p,1,5);await expand(p);const input=rows(p).first().locator('input[type=number]').nth(pos);
    await input.pressSequentially(token);const before=await input.evaluate(e=>({value:e.value,bad:e.validity.badInput}));await collapse(p);
    const after=await input.evaluate(e=>({value:e.value,bad:e.validity.badInput}));assert.equal(after.value,'');
    if(engine==='webkit')assert.equal(after.bad,true);
    if(after.bad){prior=await state(o);await submit(p).click();await record(p).locator('[role=alert]').waitFor();assert.deepEqual(await state(o),prior);assert.equal(await input.isVisible(),true);await input.fill('');await collapse(p);badRejected++}
    else{assert.equal(before.bad,false);sanitizedEmpty++}
    assertMachineRow(await save(p,o,++n),[[5,null,null,null]]);
   }
   // A failed IDB atomic commit creates neither record nor draft. Retry keeps all synthetic IDs.
   await ready(p,machineRow);await setBase(p,1,5);await expand(p);await setRow(rows(p).first(),{reps:9,equipment:'machine',grip:'atomic retry',weight:0});await collapse(p);
   prior=await state(o);await p.evaluate(()=>{const native=IDBObjectStore.prototype.put;window.failMachineRow=true;IDBObjectStore.prototype.put=function(...args){const r=native.apply(this,args);if(window.failMachineRow&&this.name==='records'){
      window.failedMachineRowIdentity=args[0].drafts[0].id;window.failedMachineRowExercise=args[0].drafts[0].exercises[0].id;window.failedMachineRowSet=args[0].drafts[0].exercises[0].sets[0].id;
      const tx=this.transaction;r.addEventListener('success',()=>tx.abort(),{once:true});
   }return r}});
   await submit(p).click();await record(p).locator('[role=alert]').waitFor();assert.deepEqual(await state(o),prior);
   assert.equal(await basic(p).nth(1).inputValue(),'5');const ids=await p.evaluate(()=>[window.failedMachineRowIdentity,window.failedMachineRowExercise,window.failedMachineRowSet]);assert(ids.every(Boolean));
   await p.evaluate(()=>{window.failMachineRow=false;const f=document.querySelector('#record form');f.requestSubmit();f.requestSubmit()});await record(p).locator('button[type=reset]').waitFor();
   const after=await waitCount(o,++n);assertMachineRow(after,[[9,'machine','atomic retry',0]]);const d=after.drafts.find(d=>d.id===ids[0]);assert(d);
   assert.deepEqual([d.id,d.exercises[0].id,d.exercises[0].sets[0].id],ids);assert.equal(after.history.filter(h=>h.id===ids[0]).length,1);
   await record(p).locator('a[href*="/logs/new?draft="]').click();await p.waitForURL('**/logs/new?draft=*');assert.equal(new URL(p.url()).searchParams.get('draft'),ids[0]);
   // Other supported exercises retain scope and labels, with parity for two existing total-rep recorders.
   for(const [id,label]of [['catalog-pull-up',lang==='en'?'Reps':'次數'],['catalog-shoulder-press',lang==='en'?'Reps':'次數'],['catalog-dip',lang==='en'?'Reps':'次數'],['catalog-side-squat',lang==='en'?'Reps per side':'每側次數'],['neck-wall-posture',lang==='en'?'Hold time (seconds)':'停留時間（秒）']]){
    await ready(p,base+'/exercise/'+id+'#record');assert.equal(await basic(p).nth(1).evaluate(i=>i.labels[0].textContent),label);
   }
   for(const [id,equipment] of [['catalog-pull-up','bodyweight'],['catalog-shoulder-press','barbell'],['catalog-lat-pulldown','machine'],['catalog-leg-extension','machine'],['catalog-bench-press','dumbbell'],['catalog-squat','barbell'],['shoulder-neck-band-row-low','resistance_band'],['shoulder-neck-serratus-wall-push','wall'],['hip-sit-to-stand','chair'],['ankle-calf-raise','chair']]){
    const url=base+'/exercise/'+id+'#record';
    const assertDetails=(v,want)=>{const e=latest(v);assert.equal(e.exerciseId,id);assert.equal(e.repBasis,undefined);assert(e.sets.every(set=>set.holdSeconds===undefined&&set.durationSeconds===undefined));assert.deepEqual(values(e),want);assert.deepEqual(values(v.drafts.find(d=>d.id===v.history[0].id).exercises[0]),want);};
    await ready(p,url);assert.equal(await record(p).locator('a').getAttribute('href'),'/logs/new?exercise='+id+'&equipment='+equipment);
    if(equipment==='machine'||id==='catalog-bench-press'||id==='catalog-squat'||id.startsWith('shoulder-neck-')||id==='hip-sit-to-stand'||id==='ankle-calf-raise'){
     assert.equal(await p.locator('a[href="/session/'+id+'"]').count(),(id.startsWith('shoulder-neck-')||id==='hip-sit-to-stand'||id==='ankle-calf-raise')?1:0);assert.equal(await basic(p).nth(1).inputValue(),'');
     assert.equal(await basic(p).nth(1).evaluate(i=>i.labels[0].textContent),lang==='en'?'Reps':'次數');
     const before=await state(o);await record(p).locator('a').click();await p.waitForURL('**/logs/new?*');
     const equip=p.locator('select').filter({has:p.locator(`option[value="${equipment}"]`)}).first();await equip.waitFor();assert.equal(await equip.inputValue(),equipment);assert.deepEqual(await state(o),before);
     await ready(p,url);assert.equal(await basic(p).nth(1).inputValue(),'');
    }

    await setBase(p,1,5);assertDetails(await save(p,o,++n),[[5,null,null,null]]);
    await ready(p,url);await setBase(p,3,5);await expand(p);
    assert.equal(await rows(p).first().locator('select').inputValue(),'');
    await setRow(rows(p).nth(0),{reps:7,equipment,grip:'retained details',weight:0});
    await setRow(rows(p).nth(1),{reps:8,equipment,grip:'clear',weight:2.5});
    await rows(p).nth(1).locator('select').selectOption('');await rows(p).nth(1).locator('input[maxlength="40"]').fill('');
    await collapse(p);assertDetails(await save(p,o,++n),[[7,equipment,'retained details',0],[8,null,null,2.5],[5,null,null,null]]);
    // A hidden invalid override must not degrade to the basic dose or write a draft.
    await ready(p,url);await setBase(p,1,5);await expand(p);
    const hidden=rows(p).first().locator('input[type=number]').first();await hidden.fill('1.5');await collapse(p);
    prior=await state(o);await submit(p).click();await record(p).locator('[role=alert]').waitFor();assert.deepEqual(await state(o),prior);assert.equal(await hidden.isVisible(),true);
    await hidden.fill('');await collapse(p);assertDetails(await save(p,o,++n),[[5,null,null,null]]);
    for(const pos of [0,1])for(const token of ['-','1e']){
     await ready(p,url);await setBase(p,1,5);await expand(p);const input=rows(p).first().locator('input[type=number]').nth(pos);
     await input.pressSequentially(token);const before=await input.evaluate(e=>({value:e.value,bad:e.validity.badInput}));await collapse(p);
     const after=await input.evaluate(e=>({value:e.value,bad:e.validity.badInput}));assert.equal(after.value,'');if(engine==='webkit')assert.equal(after.bad,true);
     if(after.bad){prior=await state(o);await submit(p).click();await record(p).locator('[role=alert]').waitFor();assert.deepEqual(await state(o),prior);assert.equal(await input.isVisible(),true);await input.fill('');await collapse(p)}else assert.equal(before.bad,false);
     assertDetails(await save(p,o,++n),[[5,null,null,null]]);
    }
    await ready(p,url);await setBase(p,1,5);await expand(p);await setRow(rows(p).first(),{reps:9,equipment,grip:'parity retry',weight:0});await collapse(p);
    prior=await state(o);await p.evaluate(()=>{const native=IDBObjectStore.prototype.put;window.failParity=true;IDBObjectStore.prototype.put=function(...args){const r=native.apply(this,args);if(window.failParity&&this.name==='records'){const d=args[0].drafts[0];window.parityIds=[d.id,d.exercises[0].id,d.exercises[0].sets[0].id];const tx=this.transaction;r.addEventListener('success',()=>tx.abort(),{once:true})}return r}});
    await submit(p).click();await record(p).locator('[role=alert]').waitFor();assert.deepEqual(await state(o),prior);
    const parityIds=await p.evaluate(()=>window.parityIds);assert(parityIds.every(Boolean));
    await p.evaluate(()=>{window.failParity=false;const f=document.querySelector('#record form');f.requestSubmit();f.requestSubmit()});await record(p).locator('button[type=reset]').waitFor();
    const savedParity=await waitCount(o,++n);assertDetails(savedParity,[[9,equipment,'parity retry',0]]);
    const persisted=savedParity.drafts.find(d=>d.id===parityIds[0]);assert.deepEqual([persisted.id,persisted.exercises[0].id,persisted.exercises[0].sets[0].id],parityIds);assert.equal(savedParity.history.filter(h=>h.id===parityIds[0]).length,1);
    await ready(p,url);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));const button=await submit(p).boundingBox();assert(button&&button.height>=44);
    console.log(engine,width,lang,id,'PASS retained details, invalid/clear, blank/zero, failure/retry IDs');
   }
   await ready(p,base+'/exercise/catalog-dip#record');await setBase(p,1,5);await expand(p);await setRow(rows(p).first(),{reps:7,equipment:'bodyweight',grip:'dip retained',weight:0});await collapse(p);
   let adjacent=latest(await save(p,o,++n));assert.equal(adjacent.exerciseId,'catalog-dip');assert.deepEqual(values(adjacent),[[7,'bodyweight','dip retained',0]]);
   await ready(p,base+'/exercise/catalog-side-squat#record');await setBase(p,1,5);await record(p).locator('#side-squat-primary-equipment').selectOption('chair');await expand(p);
   await rows(p).first().locator('input[type=number]').first().fill('7');await collapse(p);
   adjacent=latest(await save(p,o,++n));assert.equal(adjacent.exerciseId,'catalog-side-squat');assert.equal(adjacent.repBasis,'per-side');assert.deepEqual(values(adjacent),[[7,'chair',null,null]]);
   await ready(p,base+'/exercise/neck-wall-posture#record');await setBase(p,1,13);adjacent=latest(await save(p,o,++n));assert.equal(adjacent.exerciseId,'neck-wall-posture');assert.equal(adjacent.sets[0].holdSeconds,13);assert.equal(adjacent.sets[0].reps,undefined);
   await ready(p,machineRow);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));const button=await submit(p).boundingBox();assert(button&&button.height>=44);
   assert.deepEqual(await o.evaluate(()=>[localStorage.getItem('rehab.manualWorkouts.v1'),localStorage.getItem('rehab.manualWorkoutDrafts.v1')]),[null,null]);
   console.log(engine,width,lang,'PASS total reps, fallback, collapse, hidden invalid, atomic failure/retry IDs, adjacent controls; native badInput',badRejected,'sanitized',sanitizedEmpty);profiles++;
  }finally{await c.close()}
 }}finally{await browser.close()}}assert.equal(profiles,baselineOnly?1:12);console.log('ALL PASS',profiles)}finally{server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
