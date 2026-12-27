'use strict';
// Synthetic localhost only: native exercise UI under the production atomic writer, no real records.
// PW_PACKAGE=/absolute/path/to/playwright node scripts/dip-quick-atomic-browser-qa.cjs
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'../dist');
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
const assertDip=(v,want)=>{const e=latest(v);assert.equal(e.exerciseId,'catalog-dip');assert.equal(e.repBasis,undefined);assert.deepEqual(values(e),want);assert.deepEqual(values(v.drafts.find(d=>d.id===v.history[0].id).exercises[0]),want)};
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port, dip=base+'/exercise/catalog-dip#record';
 let profiles=0;
 try{for(const [engine,driver]of Object.entries({chromium,webkit})){const browser=await driver.launch();try{for(const width of [320,375,390])for(const lang of ['en','zh-TW']){
  const c=await browser.newContext({viewport:{width,height:844},locale:lang});
  try{
   await c.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
   const [o,p]=await Promise.all([c.newPage(),c.newPage()]);await o.goto(base+'/fixture.html');await o.evaluate(l=>{localStorage.setItem('rehab.language.v1',l);localStorage.setItem('rehab.onboardingSeen.v1','true')},lang);
   await ready(p,dip);assert.equal(await basic(p).nth(1).inputValue(),'');assert.equal(await basic(p).nth(1).evaluate(i=>i.labels[0].textContent),lang==='en'?'Reps':'次數');
   assert.equal(await p.locator('a[href="/session/catalog-dip"]').count(),0);assert.equal(await record(p).locator('a').getAttribute('href'),'/logs/new?exercise=catalog-dip&equipment=bodyweight');
   const empty=await waitCount(o,0);assert.equal(empty.drafts.length,0);
   await record(p).locator('a').click();await p.waitForURL('**/logs/new?*');assert.equal(new URL(p.url()).searchParams.get('exercise'),'catalog-dip');
   const equip=p.locator('select').filter({has:p.locator('option[value="bodyweight"]')}).first();await equip.waitFor();assert.equal(await equip.inputValue(),'bodyweight');
   assert.deepEqual(await state(o),empty,'opening full form does not fabricate a record');
   await ready(p,dip);await setBase(p,1,5);let n=1;assertDip(await save(p,o,n),[[5,null,null,null]]);
   await ready(p,dip);await setBase(p,2,7);await expand(p);
   await setRow(rows(p).nth(0),{reps:6,equipment:'bodyweight',grip:'fixture grip',weight:0});
   await setRow(rows(p).nth(1),{reps:8,equipment:'bodyweight',grip:'clear',weight:3.5});
   await rows(p).nth(1).locator('select').selectOption('');await rows(p).nth(1).locator('input[maxlength="40"]').fill('');
   await collapse(p);assertDip(await save(p,o,++n),[[6,'bodyweight','fixture grip',0],[8,null,null,3.5]]);
   // The exact new ID must not silently save a hidden fractional reps override.
   await ready(p,dip);await setBase(p,1,5);await expand(p);const fraction=rows(p).first().locator('input[type=number]').first();await fraction.fill('1.5');await collapse(p);
   let prior=await state(o);await submit(p).click();await record(p).locator('[role=alert]').waitFor();assert.deepEqual(await state(o),prior);assert.equal(await fraction.isVisible(),true);
   await fraction.fill('');await collapse(p);assertDip(await save(p,o,++n),[[5,null,null,null]]);
   // Real native malformed numeric text may survive collapse in WebKit; never treat it as blank.
   let badRejected=0,sanitizedEmpty=0;
   for(const pos of [0,1])for(const token of ['-','1e']){
    await ready(p,dip);await setBase(p,1,5);await expand(p);const input=rows(p).first().locator('input[type=number]').nth(pos);
    await input.pressSequentially(token);const before=await input.evaluate(e=>({value:e.value,bad:e.validity.badInput}));await collapse(p);
    const after=await input.evaluate(e=>({value:e.value,bad:e.validity.badInput}));assert.equal(after.value,'');
    if(engine==='webkit')assert.equal(after.bad,true);
    if(after.bad){prior=await state(o);await submit(p).click();await record(p).locator('[role=alert]').waitFor();assert.deepEqual(await state(o),prior);assert.equal(await input.isVisible(),true);await input.fill('');await collapse(p);badRejected++}
    else{assert.equal(before.bad,false);sanitizedEmpty++}
    assertDip(await save(p,o,++n),[[5,null,null,null]]);
   }
   // A failed IDB atomic commit creates neither record nor draft. Retry keeps all synthetic IDs.
   await ready(p,dip);await setBase(p,1,5);await expand(p);await setRow(rows(p).first(),{reps:9,equipment:'bodyweight',grip:'atomic retry',weight:0});await collapse(p);
   prior=await state(o);await p.evaluate(()=>{const native=IDBObjectStore.prototype.put;window.failDip=true;IDBObjectStore.prototype.put=function(...args){const r=native.apply(this,args);if(window.failDip&&this.name==='records'){
      window.failedDipIdentity=args[0].drafts[0].id;window.failedDipExercise=args[0].drafts[0].exercises[0].id;window.failedDipSet=args[0].drafts[0].exercises[0].sets[0].id;
      const tx=this.transaction;r.addEventListener('success',()=>tx.abort(),{once:true});
   }return r}});
   await submit(p).click();await record(p).locator('[role=alert]').waitFor();assert.deepEqual(await state(o),prior);
   assert.equal(await basic(p).nth(1).inputValue(),'5');const ids=await p.evaluate(()=>[window.failedDipIdentity,window.failedDipExercise,window.failedDipSet]);assert(ids.every(Boolean));
   await p.evaluate(()=>{window.failDip=false;const f=document.querySelector('#record form');f.requestSubmit();f.requestSubmit()});await record(p).locator('button[type=reset]').waitFor();
   const after=await waitCount(o,++n);assertDip(after,[[9,'bodyweight','atomic retry',0]]);const d=after.drafts.find(d=>d.id===ids[0]);assert(d);
   assert.deepEqual([d.id,d.exercises[0].id,d.exercises[0].sets[0].id],ids);assert.equal(after.history.filter(h=>h.id===ids[0]).length,1);
   await record(p).locator('a[href*="/logs/new?draft="]').click();await p.waitForURL('**/logs/new?draft=*');assert.equal(new URL(p.url()).searchParams.get('draft'),ids[0]);
   // Other supported exercises retain scope, labels, and entered details.
   for(const [id,label]of [['catalog-pull-up',lang==='en'?'Reps':'次數'],['catalog-shoulder-press',lang==='en'?'Reps':'次數'],['catalog-side-squat',lang==='en'?'Reps per side':'每側次數'],['neck-wall-posture',lang==='en'?'Hold time (seconds)':'停留時間（秒）']]){
    await ready(p,base+'/exercise/'+id+'#record');assert.equal(await basic(p).nth(1).evaluate(i=>i.labels[0].textContent),label);
   }
   await ready(p,base+'/exercise/catalog-pull-up#record');await setBase(p,1,5);await expand(p);await setRow(rows(p).first(),{reps:7,equipment:'bodyweight',grip:'retained adjacent',weight:2});await collapse(p);
   const adjacent=latest(await save(p,o,++n));assert.equal(adjacent.exerciseId,'catalog-pull-up');assert.deepEqual(values(adjacent),[[7,'bodyweight','retained adjacent',2]]);
   await ready(p,dip);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));const button=await submit(p).boundingBox();assert(button&&button.height>=44);
   assert.deepEqual(await o.evaluate(()=>[localStorage.getItem('rehab.manualWorkouts.v1'),localStorage.getItem('rehab.manualWorkoutDrafts.v1')]),[null,null]);
   console.log(engine,width,lang,'PASS total reps, fallback, collapse, hidden invalid, atomic failure/retry IDs, adjacent controls; native badInput',badRejected,'sanitized',sanitizedEmpty);profiles++;
  }finally{await c.close()}
 }}finally{await browser.close()}}assert.equal(profiles,12);console.log('ALL PASS',profiles)}finally{server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
