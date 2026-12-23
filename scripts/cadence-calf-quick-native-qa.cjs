'use strict';
// Synthetic localhost only; actual completed repetitions, never prescribed cadence.
// PW_PACKAGE=/absolute/path/to/playwright node scripts/cadence-calf-quick-native-qa.cjs
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=process.env.QA_DIST?path.resolve(process.env.QA_DIST):path.resolve(__dirname,'../dist');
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
 q.onsuccess=()=>{const c=q.result,t=c.transaction('records','readonly'),r=t.objectStore('records').get('state');t.oncomplete=()=>{c.close();resolve(r.result)};t.onabort=()=>{c.close();reject(t.error)}};
}));
const record=p=>p.locator('#record'), basic=p=>record(p).locator('form > fieldset > div input'), rows=p=>record(p).locator('details fieldset'), details=p=>record(p).locator('details');
const submit=p=>record(p).locator('button[type=submit]');
const waitState=async(o,fn)=>{for(let i=0;i<100;i++){const v=await state(o);if(v&&fn(v))return v;await new Promise(r=>setTimeout(r,50));}throw Error('authoritative state timeout');};
const ready=async(p,url)=>{if(p.url()===url)await p.reload();else await p.goto(url);await basic(p).nth(1).waitFor();await submit(p).waitFor();};
const setBase=async(p,n,reps)=>{await basic(p).nth(0).fill(String(n));await basic(p).nth(1).fill(String(reps));};
const expand=async p=>{if(!await details(p).evaluate(e=>e.open))await details(p).locator('summary').click();await rows(p).first().locator('input[type=number]').first().waitFor({state:'visible'});};
const collapse=async p=>{if(await details(p).evaluate(e=>e.open))await details(p).locator('summary').click();assert.equal(await rows(p).first().locator('input[type=number]').first().isVisible(),false);};
const setRow=async(row,reps,equipment,grip,weight)=>{await row.locator('input[type=number]').nth(0).fill(String(reps));await row.locator('select').selectOption(equipment);await row.locator('input[maxlength="40"]').fill(grip);await row.locator('input[type=number]').nth(1).fill(String(weight));};
const values=e=>e.sets.map(s=>[s.reps,s.equipmentId??null,s.grip??null,s.weightKg??null]);
const save=async(p,o,previous)=>{await submit(p).click();await record(p).locator('button[type=reset]').waitFor();return waitState(o,v=>v.history.length===previous.history.length+1);};
const assertRecord=(v,id,want,prior)=>{const h=v.history[0],e=h.exercises[0],d=v.drafts.find(x=>x.id===h.id),de=d.exercises[0];assert.equal(e.exerciseId,id);assert.equal(e.repBasis,undefined);assert.equal(de.doseMode,'reps');assert.deepEqual(values(e),want);assert.deepEqual(values(de),want);for(const s of [...e.sets,...de.sets]){assert.equal(s.holdSeconds,undefined);assert.equal(s.durationSeconds,undefined);}assert(de.sets.every(s=>s.completed));if(prior)assert.deepEqual(v.history.slice(1),prior.history,'unrelated historical records remain unchanged');return d;};
const ids=['knee-calf-raise','ankle-seated-soleus-raise'];
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 let cases=0,profiles=0;
 try{for(const [engine,driver] of Object.entries({chromium,webkit})){const browser=await driver.launch();try{for(const width of [320,375,390])for(const lang of ['en','zh-TW']){
 const c=await browser.newContext({viewport:{width,height:844},locale:lang});
 try{
  await c.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
  const [o,p]=await Promise.all([c.newPage(),c.newPage()]);await o.goto(base+'/fixture.html');await o.evaluate(l=>{localStorage.setItem('rehab.language.v1',l);localStorage.setItem('rehab.onboardingSeen.v1','true');},lang);
  for(const id of ids){
   const url=base+'/exercise/'+id+'#record';
   // Guidance and direct entry must remain blocked under missing / red-flag gate,
   // and require explicit pain on cleared gate. Never start a real session.
   await o.evaluate(()=>localStorage.removeItem('rehab.safetyGate.v1'));await p.goto(base+'/session/'+id);await p.waitForURL('**/safety');
   await o.evaluate(()=>localStorage.setItem('rehab.safetyGate.v1',JSON.stringify({completed:true,blocked:true,redFlags:['synthetic-red-flag'],safetyDate:new Date().toLocaleDateString('en-CA')})));
   await p.goto(base+'/session/'+id);await p.waitForURL('**/safety');
   await o.evaluate(()=>localStorage.setItem('rehab.safetyGate.v1',JSON.stringify({completed:true,blocked:false,redFlags:[],safetyDate:new Date().toLocaleDateString('en-CA')})));
   await p.goto(base+'/session/'+id);await p.waitForURL('**/session/'+id);
   const range=p.locator('input[type=range]').first();await range.waitFor();const start=p.getByRole('button',{name:lang==='en'?'Start training':'開始訓練',exact:true});
   assert(await start.isDisabled());await range.fill('6');assert(await start.isDisabled());await range.fill('3');assert(await start.isEnabled());
   await ready(p,url);assert.equal(await p.locator('a[href="/session/'+id+'"]').count(),1);
   assert.equal(await basic(p).nth(1).evaluate(x=>x.labels[0].textContent),lang==='en'?'Reps':'次數');assert.equal(await basic(p).nth(1).inputValue(),'');assert.equal(await record(p).locator('input[max="86400"]').count(),0);
   assert((await record(p).innerText()).includes(lang==='en'?'Quick record logs reps, not hold time.':'快速紀錄只記次數，不記停留時間。'));
   assert.equal(await record(p).locator('a').getAttribute('href'),'/logs/new?exercise='+id+'&equipment=chair');
   const baseline=await waitState(o,v=>v.mode==='authoritative');
   await record(p).locator('a').click();await p.waitForURL('**/logs/new?*');
   const mode=p.locator('select').filter({has:p.locator('option[value="holdSeconds"]')}).first();await mode.waitFor();assert.equal(await mode.inputValue(),'reps');
   const equip=p.locator('select').filter({has:p.locator('option[value="chair"]')}).first();assert.equal(await equip.inputValue(),'chair');
   await mode.selectOption('holdSeconds');assert.equal(await p.locator('input[max="86400"]').first().inputValue(),'');assert.equal(await p.getByLabel(lang==='en'?'Reps':'次數',{exact:true}).count(),0,'full form Hold is alternative mode, not combined');
   assert.deepEqual(await state(o),baseline,'opening and selecting separately available Hold mode is no-op');
   await ready(p,url);
   for(const value of ['','0','1.5','1001']){await basic(p).nth(1).fill(value);assert.equal(await record(p).locator('form').evaluate(f=>f.checkValidity()),false);await submit(p).click();assert.deepEqual(await state(o),baseline);}
   await basic(p).nth(1).fill('');await basic(p).nth(0).fill('1');await basic(p).nth(0).focus();await p.keyboard.press('Tab');assert(await basic(p).nth(1).evaluate(x=>document.activeElement===x));await p.keyboard.type('5');
   let cur=await save(p,o,baseline);assertRecord(cur,id,[[5,null,null,null]],baseline);
   await ready(p,url);await setBase(p,3,5);await expand(p);
   assert.equal(await rows(p).first().locator('select').inputValue(),'');assert.equal(await rows(p).first().locator('input[inputmode="decimal"]').inputValue(),'');
   await setRow(rows(p).nth(0),7,'chair','actual setup',0);await setRow(rows(p).nth(1),8,'chair','clear me',2.5);
   await rows(p).nth(1).locator('select').selectOption('');await rows(p).nth(1).locator('input[maxlength="40"]').fill('');await collapse(p);
   const withDetails=await save(p,o,cur);const detailDraft=assertRecord(withDetails,id,[[7,'chair','actual setup',0],[8,null,null,2.5],[5,null,null,null]],cur);
   await record(p).locator('a[href*="/logs/new?draft="]').click();await p.waitForURL('**/logs/new?draft=*');assert.equal(new URL(p.url()).searchParams.get('draft'),detailDraft.id);
   const resumeMode=p.locator('select').filter({has:p.locator('option[value="holdSeconds"]')}).first();await resumeMode.waitFor();assert.equal(await resumeMode.inputValue(),'reps');
   assert.deepEqual(await p.getByLabel(lang==='en'?'Reps':'次數',{exact:true}).evaluateAll(xs=>xs.map(x=>x.value)),['7','8','5']);
   assert.equal(await p.locator('input[max="86400"]').count(),0);
   const date=p.locator('input[type="date"]').first();await date.focus();await resumeMode.focus();await p.waitForTimeout(700);
   // Existing normal resume can advance draft revision; verified separately on
   // released standing calf. No new record or changed actual history/dose/IDs.
   const resumed=await state(o);assert.deepEqual(resumed.history,withDetails.history);assert.equal(resumed.drafts.length,withDetails.drafts.length);
   const resumedDraft=resumed.drafts.find(d=>d.id===detailDraft.id);assert.deepEqual(values(resumedDraft.exercises[0]),values(detailDraft.exercises[0]));
   assert.deepEqual(resumedDraft.exercises[0].sets.map(s=>s.id),detailDraft.exercises[0].sets.map(s=>s.id));assert.equal(resumedDraft.exercises[0].id,detailDraft.exercises[0].id);
   assert.deepEqual(resumed.drafts.filter(d=>d.id!==detailDraft.id),withDetails.drafts.filter(d=>d.id!==detailDraft.id));
   assert(resumedDraft.exercises[0].sets.every(s=>s.holdSeconds===undefined&&s.durationSeconds===undefined));
   await ready(p,url);await setBase(p,1,5);await expand(p);
   const fraction=rows(p).first().locator('input[type=number]').first();await fraction.fill('1.5');await collapse(p);
   await submit(p).click();await record(p).locator('[role=alert]').waitFor();assert.deepEqual(await state(o),resumed);assert(await fraction.isVisible());
   await fraction.fill('');await collapse(p);
   cur=await save(p,o,resumed);assertRecord(cur,id,[[5,null,null,null]],resumed);
   // Native badInput can survive hidden panel in WebKit. Invalid text never means blank.
   await ready(p,url);await setBase(p,1,5);await expand(p);const malformed=rows(p).first().locator('input[type=number]').first();await malformed.pressSequentially('-');await collapse(p);
   const validity=await malformed.evaluate(e=>({value:e.value,bad:e.validity.badInput}));assert.equal(validity.value,'');
   if(validity.bad){await submit(p).click();await record(p).locator('[role=alert]').waitFor();assert.deepEqual(await state(o),cur);assert(await malformed.isVisible());await malformed.fill('');await collapse(p);}
   const sanitized=await save(p,o,cur);assertRecord(sanitized,id,[[5,null,null,null]],cur);cur=sanitized;
   // Atomic writer failure leaves both draft and history untouched; retry keeps IDs and
   // duplicate RequestSubmit is guarded. No new writer/schema changes in candidate.
   await ready(p,url);await setBase(p,1,5);await expand(p);await setRow(rows(p).first(),9,'chair','atomic retry',0);await collapse(p);
   await p.evaluate(()=>{const native=IDBObjectStore.prototype.put;window.failCadence=true;IDBObjectStore.prototype.put=function(...a){const r=native.apply(this,a);if(window.failCadence&&this.name==='records'){const d=a[0].drafts[0];window.cadenceIds=[d.id,d.exercises[0].id,d.exercises[0].sets[0].id];const tx=this.transaction;r.addEventListener('success',()=>tx.abort(),{once:true});}return r;};});
   await submit(p).click();await record(p).locator('[role=alert]').waitFor();assert.deepEqual(await state(o),cur);assert.equal(await basic(p).nth(1).inputValue(),'5');
   const failedIds=await p.evaluate(()=>window.cadenceIds);assert(failedIds.every(Boolean));
   await p.evaluate(()=>{window.failCadence=false;const f=document.querySelector('#record form');f.requestSubmit();f.requestSubmit();});await record(p).locator('button[type=reset]').waitFor();
   const after=await waitState(o,v=>v.history.length===cur.history.length+1);const d=assertRecord(after,id,[[9,'chair','atomic retry',0]],cur);assert.deepEqual([d.id,d.exercises[0].id,d.exercises[0].sets[0].id],failedIds);assert.equal(after.history.filter(h=>h.id===failedIds[0]).length,1);
   await ready(p,url);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert((await submit(p).boundingBox()).height>=44);
   cases++;console.log(engine,width,lang,id,'PASS actual reps/unknown hold, blank/validation/keyboard, guidance gates, no-op/full single mode, retained details, atomic abort/retry stable IDs/dedup');
  }
  // Existing distinct recorders retain actual semantics. Unapproved longer/side hold remains full form.
  for(const [id,label,basis,field,dose] of [['ankle-calf-raise',lang==='en'?'Reps':'次數',undefined,'reps',7],['catalog-side-squat',lang==='en'?'Reps per side':'每側次數','per-side','reps',5],['neck-wall-posture',lang==='en'?'Hold time (seconds)':'停留時間（秒）',undefined,'holdSeconds',13],['shoulder-standing-arm-swings',lang==='en'?'Duration per set (seconds)':'每組持續時間（秒）',undefined,'durationSeconds',47]]){
   const before=await state(o);await ready(p,base+'/exercise/'+id+'#record');assert.equal(await basic(p).nth(1).evaluate(x=>x.labels[0].textContent),label);assert.equal(await basic(p).nth(1).inputValue(),'');await basic(p).nth(1).fill(String(dose));
   const e=(await save(p,o,before)).history[0].exercises[0];assert.equal(e.exerciseId,id);assert.equal(e.repBasis,basis);for(const f of ['reps','holdSeconds','durationSeconds'])assert.equal(e.sets[0][f],f===field?dose:undefined);
  }
  for(const id of ['glute-bridge','hip-clamshell','ankle-soleus-stretch']){await p.goto(base+'/exercise/'+id+'#record');await record(p).locator('a[href*="/logs/new?"]').waitFor();assert.equal(await submit(p).count(),0);}
  // Two independent tabs can save different exercise IDs concurrently without loss.
  const a=await state(o);const q=await c.newPage();
  try{await Promise.all([ready(p,base+'/exercise/'+ids[0]+'#record'),ready(q,base+'/exercise/'+ids[1]+'#record')]);await Promise.all([setBase(p,1,21),setBase(q,1,17)]);
    await Promise.all([submit(p).click(),submit(q).click()]);await Promise.all([record(p).locator('button[type=reset]').waitFor(),record(q).locator('button[type=reset]').waitFor()]);
    const b=await waitState(o,v=>v.history.length===a.history.length+2);assert.deepEqual(b.history.slice(2),a.history);assert.equal(new Set(b.history.map(x=>x.id)).size,b.history.length);
    for(const [id,n] of [[ids[0],21],[ids[1],17]]){const e=b.history.slice(0,2).find(h=>h.exercises[0].exerciseId===id).exercises[0];assert.deepEqual(values(e),[[n,null,null,null]]);assert.equal(e.sets[0].holdSeconds,undefined);}
  }finally{await q.close();}
  assert.deepEqual(await o.evaluate(()=>[localStorage.getItem('rehab.manualWorkouts.v1'),localStorage.getItem('rehab.manualWorkoutDrafts.v1')]),[null,null]);
  profiles++;console.log(engine,width,lang,'PASS adjacent modes, non-scoped IDs, concurrent records and legacy untouched');
 }finally{await c.close();}
 }}finally{await browser.close();}}assert.equal(cases,24);assert.equal(profiles,12);console.log('ALL PASS',cases,'ID cases,',profiles,'atomic/adjacent profiles');}finally{server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
