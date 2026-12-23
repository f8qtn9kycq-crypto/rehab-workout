'use strict';
// Optional native-browser regression against a local main-based build only.
// PW_PACKAGE=/absolute/path/to/playwright node scripts/side-squat-collapse-browser-qa.cjs
// Disposable synthetic localhost contexts; never point this at production or user data.
// Legacy localStorage failure injection is intentionally bound to the current writer;
// when #484 changes the writer, adapt the equivalent fault/retry check to its transaction.
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'../dist');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};
const app=http.createServer((req,res)=>{
 let f=path.join(root,new URL(req.url,'http://localhost').pathname);
 if(!f.startsWith(root+'/')||!fs.existsSync(f)||fs.statSync(f).isDirectory())f=path.join(root,'index.html');
 res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);
});
const DRAFT='rehab.manualWorkoutDrafts.v1', HISTORY='rehab.manualWorkouts.v1';
const state=p=>p.evaluate(([draft,history])=>({draft:JSON.parse(localStorage.getItem(draft)||'[]'),history:JSON.parse(localStorage.getItem(history)||'[]')}),[DRAFT,HISTORY]);
const record=p=>p.locator('#record'), disclosure=p=>record(p).locator('details summary'), basic=p=>record(p).locator('form > fieldset > div input'), rows=p=>record(p).locator('details fieldset');
const setup=async(p,sets,reps)=>{await basic(p).nth(0).fill(String(sets));await basic(p).nth(1).fill(String(reps));};
const primary=p=>record(p).locator('#side-squat-primary-equipment');
const rowEquipment=async row=>await row.locator('select').count()?row.locator('select'):primary(row.page());
const expand=async p=>{await disclosure(p).click();await rows(p).first().locator('input[type=number]').first().waitFor({state:'visible'});};
const collapse=async p=>{await disclosure(p).click();assert.equal(await rows(p).first().locator('input[type=number]').first().isVisible(),false);};
const setRow=async(row,equipment,grip,reps,weight)=>{await (await rowEquipment(row)).selectOption(equipment);await row.locator('input[maxlength="40"]').fill(grip);await row.locator('input[type=number]').nth(0).fill(String(reps));if(weight!==undefined)await row.locator('input[type=number]').nth(1).fill(String(weight));};
const setValues=row=>[row.reps,row.equipmentId??null,row.grip??null,row.weightKg??null];
const saved=async(p,n)=>{await p.waitForFunction(({key,n})=>JSON.parse(localStorage.getItem(key)||'[]').length===n,{key:HISTORY,n});await record(p).locator('[role=status]').filter({hasText:/已記錄|Saved/}).waitFor();};
const submit=async(p,n)=>{await record(p).locator('button[type=submit]').click();await saved(p,n);};
const result=async p=>(await state(p)).history[0].exercises[0];
const refresh=async(p,url)=>{await p.goto(url);await p.reload();await record(p).locator('h2').waitFor();};
(async()=>{await new Promise(r=>app.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+app.address().port,side=base+'/exercise/catalog-side-squat#record',pull=base+'/exercise/catalog-pull-up#record';
 let profiles=0;try{for(const engine of [chromium,webkit]){const browser=await engine.launch();try{for(const width of [320,375,390])for(const lang of ['zh-TW','en']){
 const c=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true});try{
 await c.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
 const p=await c.newPage();await p.addInitScript(lang=>{localStorage.setItem('rehab.language.v1',lang);localStorage.setItem('rehab.onboardingSeen.v1','true')},lang);
 await p.goto(side);assert.equal(await rows(p).first().locator('input[type=number]').first().isVisible(),false);
 assert.equal(await primary(p).isVisible(),true);assert.equal(await primary(p).inputValue(),'');
 const primaryBox=await primary(p).boundingBox();assert(primaryBox&&primaryBox.height>=44&&primaryBox.width>=44,'primary equipment is a 44px native touch target');
 assert.deepEqual(await primary(p).locator('option').evaluateAll(es=>es.slice(0,3).map(e=>e.value)),['','bodyweight','chair']);
 assert.equal(await rows(p).first().locator('input[maxlength="40"]').isVisible(),false);
 await setup(p,1,4);await submit(p,1);assert.equal((await result(p)).repBasis,'per-side');
 assert.deepEqual((await result(p)).sets.map(setValues),[[4,null,null,null]]);
 // Previously entered actual per-set choices survive collapse; unvisited or explicitly cleared fields stay absent.
 await refresh(p,side);await setup(p,2,5);await expand(p);
 await setRow(rows(p).nth(0),'chair','fixture-grip',6,0);
 await setRow(rows(p).nth(1),'bodyweight','to-clear',7,3.5);
 await rows(p).nth(1).locator('select').selectOption('');await rows(p).nth(1).locator('input[maxlength="40"]').fill('');
 await collapse(p);await expand(p);assert.equal(await primary(p).inputValue(),'chair');
 assert.equal(await rows(p).nth(1).locator('input[maxlength="40"]').inputValue(),'');await collapse(p);
 await submit(p,2);let s=await state(p);const wanted=[[6,'chair','fixture-grip',0],[7,null,null,3.5]];
 assert.deepEqual(s.history[0].exercises[0].sets.map(setValues),wanted);
 assert.deepEqual(s.draft[0].exercises[0].sets.map(setValues),wanted);
 assert.equal(s.history[0].id,s.draft[0].id);
 await record(p).locator('a[href*="/logs/new?draft="]').click();await p.waitForURL('**/logs/new?draft=*');
 assert.equal(new URL(p.url()).searchParams.get('draft'),s.history[0].id);
 assert.equal(await p.locator('input[maxlength="100"]').first().inputValue(),'fixture-grip');
 // Hidden invalid number must not quietly fall back to the basic dose; correcting/clearing it is explicit.
 await refresh(p,side);await setup(p,1,5);await expand(p);await setRow(rows(p).first(),'chair','to-clear',1001,-1);await collapse(p);
 await record(p).locator('button[type=submit]').click();await record(p).locator('[role=alert]').waitFor();
 assert.equal((await state(p)).history.length,2);assert.equal(await rows(p).first().locator('input[type=number]').first().isVisible(),true);
 const row=rows(p).first();await row.locator('input[type=number]').nth(0).fill('');await row.locator('input[type=number]').nth(1).fill('');await (await rowEquipment(row)).selectOption('');await row.locator('input[maxlength="40"]').fill('');
 await collapse(p);await submit(p,3);assert.deepEqual((await result(p)).sets.map(setValues),[[5,null,null,null]]);
 // Simulate quota failure at the native history write. Retry uses the same workout identity and preserves values.
 await refresh(p,side);await setup(p,1,5);await expand(p);await setRow(rows(p).first(),'chair','retry-fixture',8,2.5);await collapse(p);
 const prior=await p.evaluate(k=>localStorage.getItem(k),HISTORY);
 await p.evaluate(k=>{const native=Storage.prototype.setItem;window.failHistoryFixture=true;Storage.prototype.setItem=function(key,value){if(window.failHistoryFixture&&key===k)throw new DOMException('Synthetic quota','QuotaExceededError');return native.call(this,key,value);};},HISTORY);
 await record(p).locator('button[type=submit]').click();await record(p).locator('[role=alert]').waitFor();
 assert.equal(await p.evaluate(k=>localStorage.getItem(k),HISTORY),prior);
 s=await state(p);const draftId=s.draft[0].id;const retryValues=[[8,'chair','retry-fixture',2.5]];
 assert.deepEqual(s.draft[0].exercises[0].sets.map(setValues),retryValues);
 await p.evaluate(()=>{window.failHistoryFixture=false;const f=document.querySelector('#record form');f.requestSubmit();f.requestSubmit();});await saved(p,4);
 s=await state(p);assert.equal(s.history[0].id,draftId);assert.equal(s.history.filter(w=>w.id===draftId).length,1);assert.deepEqual(s.history[0].exercises[0].sets.map(setValues),retryValues);
 // Scope boundary: adjacent pull-up retains its preexisting collapse behavior.
 await refresh(p,pull);await setup(p,1,5);await expand(p);await setRow(rows(p).first(),'bodyweight','adjacent-fixture',7,2);await collapse(p);await submit(p,5);
 const adjacent=await result(p);assert.equal(adjacent.exerciseId,'catalog-pull-up');assert.equal(adjacent.repBasis,undefined);assert.deepEqual(adjacent.sets.map(setValues),[[5,null,null,null]]);
 // Native keyboard malformed numerics are not the same as an intentionally empty override.
 // WebKit retains badInput even when the details fieldset is disabled. Chromium may
 // sanitize an incomplete token entirely; don't claim it delivered an invalid state then.
 let n=5,badInputRejected=0,sanitizedEmpty=0;
 for(const position of [0,1])for(const token of ['-','1e']){
  await refresh(p,side);await setup(p,1,5);await expand(p);
  const field=rows(p).first().locator('input[type=number]').nth(position);
  await field.pressSequentially(token);
  const before=await field.evaluate(e=>({value:e.value,bad:e.validity.badInput}));
  await collapse(p);
  const after=await field.evaluate(e=>({value:e.value,bad:e.validity.badInput}));
  assert.equal(after.value,'');
  if(engine.name()==='webkit')assert.equal(after.bad,true,'native WebKit malformed state reached submit');
  if(after.bad){
   const unchanged=await state(p);await record(p).locator('button[type=submit]').click();
   await record(p).locator('[role=alert]').waitFor();
   assert.deepEqual(await state(p),unchanged,'no draft or history created for malformed hidden input');
   assert.equal(await field.isVisible(),true,'advanced details reopened to repair numeric text');
   await field.fill('');assert.deepEqual(await field.evaluate(e=>({value:e.value,bad:e.validity.badInput})),{value:'',bad:false});
   await collapse(p);badInputRejected++;
  }else{
   assert.equal(before.bad,false,'sanitized empty was not an observed native invalid state');
   sanitizedEmpty++;
  }
  await submit(p,++n);assert.deepEqual((await result(p)).sets.map(setValues),[[5,null,null,null]]);
 }
 // A fractional reps override remains invalid when hidden; a removed row cannot block submit.
 await refresh(p,side);await setup(p,1,5);await expand(p);
 const fraction=rows(p).first().locator('input[type=number]').first();await fraction.fill('1.5');await collapse(p);
 const priorFraction=await state(p);await record(p).locator('button[type=submit]').click();await record(p).locator('[role=alert]').waitFor();
 assert.deepEqual(await state(p),priorFraction);await fraction.fill('');await collapse(p);await submit(p,++n);
 await refresh(p,side);await setup(p,2,5);await expand(p);
 await rows(p).nth(1).locator('input[type=number]').first().pressSequentially('-');await basic(p).nth(0).fill('1');
 assert.equal(await rows(p).count(),1);await collapse(p);await submit(p,++n);
 assert.deepEqual((await result(p)).sets.map(setValues),[[5,null,null,null]]);
 for(const equipment of ['chair','bodyweight']){
  await refresh(p,side);await setup(p,1,5);await primary(p).selectOption(equipment);
  assert.equal(await disclosure(p).evaluate(e=>e.parentElement.open),false);
  await submit(p,++n);assert.deepEqual((await result(p)).sets.map(setValues),[[5,equipment,null,null]]);
 }
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));console.log('PASS',engine.name(),width,lang,'basic, collapsed, explicit clear, invalid, full form, retry/dedup, adjacent, native badInput rejected',badInputRejected,'sanitized empty',sanitizedEmpty);profiles++;
 }finally{await c.close();}}}finally{await browser.close();}}assert.equal(profiles,12);console.log('PASS',profiles,'profiles, synthetic only');}finally{app.close();}})().catch(e=>{console.error(e);process.exitCode=1});
