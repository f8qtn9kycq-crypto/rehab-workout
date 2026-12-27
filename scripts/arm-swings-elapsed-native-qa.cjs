'use strict';
// Synthetic localhost only: native exercise UI under the production atomic writer, no real records.
// PW_PACKAGE=/absolute/path/to/playwright node scripts/arm-swings-elapsed-native-qa.cjs
const {chromium,webkit}=require(process.env.PW_PACKAGE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=process.env.QA_DIST ? path.resolve(process.env.QA_DIST) : path.resolve(__dirname,'../dist');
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
const record=p=>p.locator('#record'), basic=p=>record(p).locator('form > fieldset > div input');
const submit=p=>record(p).locator('button[type=submit]');
const id='shoulder-standing-arm-swings';
const waitState=async(o,fn)=>{for(let i=0;i<100;i++){const v=await state(o);if(v&&fn(v))return v;await new Promise(r=>setTimeout(r,50));}throw Error('authoritative state timeout');};
const ready=async(p,url)=>{await p.goto(url);await basic(p).nth(1).waitFor();await submit(p).waitFor();};
const durationText=(lang,v)=>lang==='en'?'Duration: '+v+' seconds':'持續 '+v+' 秒';
const assertElapsed=(v,seconds,n)=>{const h=v.history[0],e=h.exercises[0],d=v.drafts.find(x=>x.id===h.id),de=d.exercises[0];assert.equal(e.exerciseId,id);assert.equal(e.repBasis,undefined);assert.equal(de.doseMode,'durationSeconds');assert.deepEqual(e.sets.map(s=>s.durationSeconds),Array(n).fill(seconds));assert.deepEqual(de.sets.map(s=>s.durationSeconds),Array(n).fill(seconds));for(const s of [...e.sets,...de.sets]){assert.equal(s.reps,undefined);assert.equal(s.holdSeconds,undefined);assert.equal(s.equipmentId,undefined);assert.equal(s.weightKg,undefined);assert.equal(s.grip,undefined);}return d;};
const seedLanguage=async(o,base,lang)=>{await o.goto(base+'/fixture.html');await o.evaluate(l=>{localStorage.setItem('rehab.language.v1',l);localStorage.setItem('rehab.onboardingSeen.v1','true')},lang);};
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 let profiles=0;
 try{for(const [engine,driver] of Object.entries({chromium,webkit})){const browser=await driver.launch();try{for(const width of [320,375,390])for(const lang of ['en','zh-TW']){
  const c=await browser.newContext({viewport:{width,height:844},locale:lang});
  try {
   await c.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
   const [o,p]=await Promise.all([c.newPage(),c.newPage()]);await seedLanguage(o,base,lang);
   const url=base+'/exercise/'+id+'#record';
   await p.goto(base+'/session/'+id);await p.waitForURL('**/safety');
   await o.evaluate(()=>localStorage.setItem('rehab.safetyGate.v1',JSON.stringify({completed:true,blocked:true,redFlags:['synthetic-red-flag'],safetyDate:new Date().toLocaleDateString('en-CA')})));
   await p.goto(base+'/session/'+id);await p.waitForURL('**/safety');
   await o.evaluate(()=>localStorage.setItem('rehab.safetyGate.v1',JSON.stringify({completed:true,blocked:false,redFlags:[],safetyDate:new Date().toLocaleDateString('en-CA')})));
   await p.goto(base+'/session/'+id);await p.waitForURL('**/session/'+id);
   const range=p.locator('input[type=range]').first();await range.waitFor();const start=p.getByRole('button',{name:lang==='en'?'Start training':'開始訓練',exact:true});assert(await start.isDisabled());await range.fill('6');assert(await start.isDisabled());await range.fill('3');assert(await start.isEnabled());
   await ready(p,url);assert.equal(await p.locator('a[href="/session/'+id+'"]').count(),1);
   assert.equal(await basic(p).nth(1).evaluate(x=>x.labels[0].textContent),lang==='en'?'Duration per set (seconds)':'每組持續時間（秒）');
   assert.equal(await basic(p).nth(1).inputValue(),'');assert.equal(await record(p).locator('details').count(),0);
   assert.equal(await record(p).locator('a').getAttribute('href'),'/logs/new?exercise='+id+'&equipment=bodyweight');
   const empty=await waitState(o,v=>v.mode==='authoritative'&&v.history.length===0);assert.equal(empty.drafts.length,0);
   await record(p).locator('a').click();await p.waitForURL('**/logs/new?*');
   const mode=p.locator('select').filter({has:p.locator('option[value="durationSeconds"]')}).first();await mode.waitFor();await mode.selectOption('durationSeconds');
   assert.equal(await p.locator('input[max="86400"]').first().inputValue(),'');
   assert.deepEqual(await state(o),empty,'opening and selecting full form does not write');
   await ready(p,url);
   for(const value of ['','0','1.5','86401']){await basic(p).nth(1).fill(value);assert.equal(await record(p).locator('form').evaluate(f=>f.checkValidity()),false);await submit(p).click();assert.deepEqual(await state(o),empty);}
   await basic(p).nth(1).fill('');await basic(p).nth(0).fill('2');await basic(p).nth(0).focus();await p.keyboard.press('Tab');assert(await basic(p).nth(1).evaluate(x=>document.activeElement===x));await p.keyboard.type('47');
   await p.keyboard.press('Tab');if(engine==='webkit'&&!await submit(p).evaluate(x=>document.activeElement===x)){await basic(p).nth(1).focus();await p.keyboard.press('Alt+Tab');}assert(await submit(p).evaluate(x=>document.activeElement===x));
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert((await submit(p).boundingBox()).height>=44);
   await p.keyboard.press('Enter');await record(p).locator('button[type=reset]').waitFor();
   const first=await waitState(o,v=>v.history.length===1);const firstDraft=assertElapsed(first,47,2);
   await record(p).locator('a[href*="/logs/new?draft="]').click();await p.waitForURL('**/logs/new?draft=*');
   assert.equal(new URL(p.url()).searchParams.get('draft'),firstDraft.id);
   const resumeMode=p.locator('select').filter({has:p.locator('option[value="durationSeconds"]')}).first();await resumeMode.waitFor();assert.equal(await resumeMode.inputValue(),'durationSeconds');
   assert.deepEqual(await p.locator('input[max="86400"]').evaluateAll(xs=>xs.map(x=>x.value)),['47','47']);
   await p.goto(base+'/logs');await p.getByText(durationText(lang,47),{exact:false}).first().waitFor();
   await ready(p,url);await basic(p).nth(1).fill('19');
   await p.evaluate(()=>{const native=IDBObjectStore.prototype.put;window.failElapsed=true;IDBObjectStore.prototype.put=function(...a){const r=native.apply(this,a);if(window.failElapsed&&this.name==='records'){const d=a[0].drafts[0];window.elapsedIds=[d.id,d.exercises[0].id,d.exercises[0].sets[0].id];const tx=this.transaction;r.addEventListener('success',()=>tx.abort(),{once:true});}return r;};});
   await submit(p).click();await record(p).locator('[role=alert]').waitFor();assert.deepEqual(await state(o),first);assert.equal(await basic(p).nth(1).inputValue(),'19');
   const ids=await p.evaluate(()=>window.elapsedIds);assert(ids.every(Boolean));
   await p.evaluate(()=>{window.failElapsed=false;const f=document.querySelector('#record form');f.requestSubmit();f.requestSubmit();});await record(p).locator('button[type=reset]').waitFor();
   const after=await waitState(o,v=>v.history.length===2);const d=assertElapsed(after,19,1);assert.deepEqual([d.id,d.exercises[0].id,d.exercises[0].sets[0].id],ids);assert.equal(after.history.filter(h=>h.id===ids[0]).length,1);assert.deepEqual(after.history.slice(1),first.history);
   for(const [control,label,basis,field,dose] of [['catalog-side-squat',lang==='en'?'Reps per side':'每側次數','per-side','reps',5],['neck-wall-posture',lang==='en'?'Hold time (seconds)':'停留時間（秒）',undefined,'holdSeconds',13],['hip-sit-to-stand',lang==='en'?'Reps':'次數',undefined,'reps',7]]){
    const n=(await state(o)).history.length;await ready(p,base+'/exercise/'+control+'#record');assert.equal(await basic(p).nth(1).evaluate(x=>x.labels[0].textContent),label);assert.equal(await basic(p).nth(1).inputValue(),'');await basic(p).nth(1).fill(String(dose));await submit(p).click();await record(p).locator('button[type=reset]').waitFor();
    const e=(await waitState(o,v=>v.history.length===n+1)).history[0].exercises[0];assert.equal(e.exerciseId,control);assert.equal(e.repBasis,basis);for(const f of ['reps','holdSeconds','durationSeconds']) assert.equal(e.sets[0][f],f===field?dose:undefined);
   }
   assert.deepEqual(await o.evaluate(()=>[localStorage.getItem('rehab.manualWorkouts.v1'),localStorage.getItem('rehab.manualWorkoutDrafts.v1')]),[null,null]);
  }finally{await c.close();}
  // Recovery comparison from a genuine supported legacy draft/history mismatch on a fresh origin.
  const rec=await browser.newContext({viewport:{width,height:844},locale:lang});
  try {
   await rec.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
   const [o,p]=await Promise.all([rec.newPage(),rec.newPage()]);await seedLanguage(o,base,lang);
   const synthetic={id:'elapsed-recovery',date:'2026-06-23',createdAt:'2026-06-23T12:00:00Z',revision:7,cyclingConfirmed:false,exercises:[{id:'elapsed-instance',name:'Standing arm swings',exerciseId:id,equipment:'',doseMode:'durationSeconds',legacy:false,sets:[{id:'elapsed-set',equipment:'',durationSeconds:47,completed:true}]}]};
   const history={id:synthetic.id,date:synthetic.date,createdAt:synthetic.createdAt,exercises:[{instanceId:'elapsed-instance',name:'Standing arm swings',exerciseId:id,equipment:'',sets:[{equipment:'',durationSeconds:51}]}]};
   await o.evaluate(({synthetic,history})=>{localStorage.setItem('rehab.manualWorkouts.v1',JSON.stringify([history]));localStorage.setItem('rehab.manualWorkoutDrafts.v1',JSON.stringify([synthetic]));},{synthetic,history});
   await p.goto(base+'/logs/new?draft='+synthetic.id);const form=p.locator('form.space-y-5');await form.locator('input[type=date]').waitFor();
   const before=await waitState(o,v=>v.mode==='authoritative');assert.equal(await form.locator('input[max="86400"]').inputValue(),'47');
   await form.locator('button[type=submit]').click();const modal=p.getByRole('dialog');await modal.waitFor();
   const a=await modal.locator('section').nth(0).innerText(),b=await modal.locator('section').nth(1).innerText();
   assert(a.includes(durationText(lang,51)));assert(b.includes(durationText(lang,47)));
   assert(!a.includes(lang==='en'?'Hold:':'停留'));assert(!b.includes(lang==='en'?'Hold:':'停留'));assert.deepEqual(await state(o),before);
   await modal.getByRole('button',{name:lang==='en'?'Cancel':'取消',exact:true}).click();await modal.waitFor({state:'hidden'});assert.deepEqual(await state(o),before);
   await form.locator('button[type=submit]').click();await modal.waitFor();await modal.getByRole('button',{name:lang==='en'?'Replace saved record':'取代已儲存紀錄',exact:true}).click();await modal.waitFor({state:'hidden'});
   const recovered=await waitState(o,v=>v.history[0]?.exercises[0]?.sets[0]?.durationSeconds===47);assert.equal(recovered.drafts[0].revision,8);assert.equal(recovered.history[0].exercises[0].sets[0].holdSeconds,undefined);assert.equal(recovered.history[0].exercises[0].sets[0].reps,undefined);
  }finally{await rec.close();}
  profiles++;console.log(engine,width,lang,'PASS elapsed blank/validation/keyboard, guided gates, fallback, history/draft, atomic abort/retry/dedup, recovery preview/cancel/confirm, adjacent modes');
 }}finally{await browser.close();}}assert.equal(profiles,12);console.log('ALL PASS',profiles);}finally{server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
