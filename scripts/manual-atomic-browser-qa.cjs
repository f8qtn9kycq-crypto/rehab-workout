// No real records: same-origin synthetic future-store fixture and actual old/floor UI.
const { chromium, webkit } = require(process.env.PW_PACKAGE || 'playwright');
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),http=require('http');
const floor=path.resolve(__dirname,'../dist');
let root=floor;
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');if(u.pathname==='/fixture.html'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<html>isolated fixture</html>');return}let f=path.join(root,u.pathname);if(!f.startsWith(root+'/')||!fs.existsSync(f)||fs.statSync(f).isDirectory())f=path.join(root,'index.html');res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res)});
const db='rehab.manualWorkouts.v2', hk='rehab.manualWorkouts.v1',dk='rehab.manualWorkoutDrafts.v1',outcome='rehab.functionalOutcomes.v2';
const h=[{id:'synthetic-history',date:'2026-06-23',createdAt:'2026-06-23T12:00:00Z',exercises:[{name:'Synthetic',exerciseId:'catalog-pull-up',equipment:'',sets:[{reps:7}]}]}], d=[{id:'synthetic-draft',date:'2026-06-23',createdAt:'2026-06-23T12:00:00Z',revision:2,cyclingConfirmed:false,exercises:[{id:'synthetic-instance',name:'Synthetic',exerciseId:'catalog-pull-up',equipment:'',doseMode:'reps',legacy:false,sets:[{id:'synthetic-set',reps:3,completed:false}]}]}];
const rh=JSON.stringify(h,null,2),rd=JSON.stringify(d,null,2),auth={version:1,mode:'authoritative',epoch:'old-epoch',history:h,drafts:d,rawHistory:rh,rawDrafts:rd,cleared:false};
const seed=p=>p.evaluate(({hk,dk,rh,rd,outcome})=>{localStorage.setItem('rehab.language.v1','en');localStorage.setItem('rehab.onboardingSeen.v1','true');localStorage.setItem(hk,rh);localStorage.setItem(dk,rd);localStorage.setItem('fixture.other','preserve');localStorage.setItem(outcome,JSON.stringify([{id:'old',date:'2026-06-23T12:00:00Z',bodyArea:'shoulder',questionId:'function-shoulder',score:4,note:'fixture'}]));},{hk,dk,rh,rd,outcome});
const legacy=p=>p.evaluate(({hk,dk,outcome})=>[localStorage.getItem(hk),localStorage.getItem(dk),localStorage.getItem(outcome),localStorage.getItem('fixture.other')],{hk,dk,outcome});
const state=(p,value,version=1)=>p.evaluate(({db,value,version})=>new Promise((res,rej)=>{const q=indexedDB.open(db,version);q.onupgradeneeded=()=>q.result.createObjectStore('records');q.onerror=()=>rej(q.error);q.onsuccess=()=>{const c=q.result,t=c.transaction('records','readwrite'),s=t.objectStore('records');let r;if(value!==undefined)s.put(value,'state');r=s.get('state');t.oncomplete=()=>{c.close();res(r.result)};t.onabort=()=>{c.close();rej(t.error)}}}),{db,value,version});
const section=p=>p.locator('[aria-labelledby="records-local-data-title"]'),button=p=>section(p).locator('button'),status=p=>section(p).locator('[role=status]');
const clear=async p=>{p.once('dialog',d=>d.accept());await button(p).click()};
const waitStatus=(p,message)=>status(p).filter({hasText:message}).waitFor();
const hold=p=>p.evaluate(db=>new Promise((resolve,reject)=>{const q=indexedDB.open(db,1);q.onerror=()=>reject(q.error);q.onupgradeneeded=()=>q.result.createObjectStore('records');q.onsuccess=()=>{const c=q.result,t=c.transaction('records','readwrite'),s=t.objectStore('records');window.releaseFixture=false;let first=true;const pulse=()=>{const r=s.get('state');r.onsuccess=()=>{if(first){first=false;resolve()}if(!window.releaseFixture)pulse()}};pulse();t.oncomplete=t.onabort=()=>c.close()}}),db);

const quick=p=>p.locator('#record form');
const quickReady=p=>quick(p).locator(':scope > fieldset > div input').nth(1).waitFor();
const fill=(p,n)=>quick(p).locator(':scope > fieldset > div input').nth(1).fill(String(n));
const submit=p=>quick(p).locator('button[type=submit]');
const saved=p=>quick(p).locator('button[type=reset]').waitFor();
const reset=p=>quick(p).locator('button[type=reset]').click();
const full=p=>p.locator('form.space-y-5');
const fullDose=p=>full(p).locator('input[inputmode=numeric]').first();
const fullComplete=p=>full(p).locator('button[aria-pressed="false"]').filter({hasText:/Complete and save set/i}).first();
async function waitCount(o,n) {
 for(let i=0;i<130;i++){const value=await state(o);if(value?.history?.length===n)return value;await new Promise(r=>setTimeout(r,50))}
 throw Error('history count expected '+n+', got '+(await state(o))?.history?.length);
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;try{for(const [name,driver]of Object.entries({chromium,webkit})){const browser=await driver.launch();try{
 const c=await browser.newContext({viewport:{width:375,height:780}});await c.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
 const [o,p,q]=await Promise.all(Array.from({length:3},()=>c.newPage()));await o.goto(base+'/fixture.html');await seed(o);const target=base+'/exercise/catalog-pull-up#record';await Promise.all([p.goto(target),q.goto(target)]);await Promise.all([quickReady(p),quickReady(q)]);let initial=await state(o);assert.equal(initial.mode,'authoritative');assert.deepEqual(initial.history,h);assert.deepEqual(initial.drafts,d);
 for(let i=0;i<40;i++){await Promise.all([fill(p,3),fill(q,8)]);await Promise.all([submit(p).click(),submit(q).click()]);await Promise.all([saved(p),saved(q)]);const row=await waitCount(o,3+2*i);assert.equal(row.drafts.length,3+2*i);assert.equal(new Set(row.history.map(x=>x.id)).size,row.history.length);assert.equal(new Set(row.drafts.map(x=>x.id)).size,row.drafts.length);assert.deepEqual(row.history.slice(0,2).map(x=>x.exercises[0].sets[0].reps).sort(),[3,8]);await Promise.all([reset(p),reset(q)])}
 console.log(name,'40/40 native quick pairs, 81 history and drafts');
 let stable=await state(o);assert.deepEqual((await legacy(o)).slice(0,2),[rh,rd]);
 // Failed real native IDB transaction leaves both stores and draft input unchanged, retry once.
 await p.evaluate(()=>{const orig=IDBObjectStore.prototype.put;window.failFixture=true;IDBObjectStore.prototype.put=function(...args){const r=orig.apply(this,args);if(window.failFixture&&this.name==='records'){const t=this.transaction;r.addEventListener('success',()=>t.abort(),{once:true})}return r}});
 await fill(p,9);await submit(p).click();await quick(p).getByRole('alert').waitFor();assert.deepEqual(await state(o),stable);assert.equal(await quick(p).locator(':scope > fieldset > div input').nth(1).inputValue(),'9');await p.evaluate(()=>{window.failFixture=false});await submit(p).evaluate(b=>{b.click();b.click()});await saved(p);let after=await waitCount(o,82);assert.equal(after.drafts.length,82);assert.equal(after.history[0].exercises[0].sets[0].reps,9);
 // Mixed quick + full forms, native controls. Full autosave and completion use the same transaction.
 await reset(p);await q.goto(base+'/logs/new?exercise=catalog-pull-up&equipment=bodyweight');await fullDose(q).fill('5');await fill(p,4);await Promise.all([submit(p).click(),fullComplete(q).click()]);await saved(p);after=await waitCount(o,84);assert.equal(after.drafts.length,84);const fullId=after.history.find(x=>x.exercises[0].sets[0].reps===5)?.id;assert(fullId);console.log(name,'actual mixed full/quick both acknowledged with distinct committed IDs',fullId);
 // Verify stored rows are visible after independent navigation, and full resume can uncheck.
 await q.goto(base+'/logs/new?draft='+encodeURIComponent(fullId));await fullDose(q).waitFor();assert.equal(await fullDose(q).inputValue(),'5');await full(q).locator('button[aria-pressed="true"]').filter({hasText:/Set done|Completed/i}).first().click();after=await waitCount(o,83);assert(!after.history.some(x=>x.id===fullId));assert(after.drafts.some(x=>x.id===fullId));console.log(name,'full resume/uncheck pass');
 // Independent real full-form pairs; each form creates a new identity and autosaves.
 for(let i=0;i<8;i++){
  const countBefore=(await state(o)).history.length;
  await Promise.all([p,q].map(x=>x.goto(base+'/logs/new?exercise=catalog-pull-up&equipment=bodyweight')));
  await Promise.all([fullDose(p).fill('11'),fullDose(q).fill('12')]);
  await Promise.all([fullComplete(p).click(),fullComplete(q).click()]);
  let row=await waitCount(o,countBefore+2);assert.equal(new Set(row.history.map(x=>x.id)).size,row.history.length);
  assert.deepEqual(row.history.filter(x=>x.exercises[0].sets[0].reps===11||x.exercises[0].sets[0].reps===12).length,2*(i+1));
 }
 console.log(name,'8/8 native full/full pairs');
 await p.goto(base+'/logs');await p.locator('[data-record-id]').first().waitFor();assert.equal(await p.getByText('Workout data changed outside this version',{exact:false}).count(),0);console.log(name,'Records read pass');
 // Clear while an old quick form is retained: after clear old epoch must not resurrect.
 await q.goto(target);await quickReady(q);await fill(q,7);await clear(p);await waitStatus(p,'Local app data was cleared');await waitCount(o,0);console.log(name,'clear committed');await submit(q).click();await quick(q).getByRole('alert').waitFor();assert.equal((await state(o)).history.length,0);assert.deepEqual((await legacy(o)).slice(0,2),[null,null]);console.log(name,'stale save refused');
 await o.evaluate(({hk,dk,rh,rd})=>{localStorage.setItem(hk,rh);localStorage.setItem(dk,rd);localStorage.setItem('rehab.language.v1','en')},{hk,dk,rh,rd});await q.reload();await q.getByText('Workout data changed outside this version',{exact:false}).waitFor();assert.equal(await submit(q).isEnabled(),false);assert.equal((await state(o)).history.length,0);
 console.log(name,'IDB abort, rapid duplicate retry, full resume/uncheck, Records read, global clear stale epoch + obsolete raw replay all pass');await c.close();
 const c2=await browser.newContext({viewport:{width:375,height:780}});await c2.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());const o2=await c2.newPage(),p2=await c2.newPage();await o2.goto(base+'/fixture.html');await seed(o2);const pending={...auth,mode:'legacy',history:[],drafts:[],cleared:true,legacyDeletionPending:true};await state(o2,pending);await p2.goto(target);await p2.locator('#record form button[type=submit]').waitFor();assert.equal(await submit(p2).isEnabled(),false);assert.deepEqual(await state(o2),pending);assert.deepEqual((await legacy(o2)).slice(0,2),[rh,rd]);console.log(name,'partial legacy-clear marker blocks activation/import and preserves raw');await c2.close();

 }finally{await browser.close()}}}finally{server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
