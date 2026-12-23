// No real records: same-origin synthetic future-store fixture and actual old/floor UI.
const { chromium, webkit } = require(process.env.PW_PACKAGE || 'playwright');
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),http=require('http');
const floor=path.resolve(__dirname,'../dist'), reader=process.env.READER_DIST, preFloor=process.env.PRE_FLOOR_DIST; if(!reader)throw Error('Set READER_DIST to exact compatible build');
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

(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;try{for(const [name,driver]of Object.entries({chromium,webkit})){const browser=await driver.launch();try{const c=await browser.newContext({viewport:{width:375,height:780}});await c.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());const [p,o]=await Promise.all([c.newPage(),c.newPage()]);await o.goto(base+'/fixture.html');await seed(o);root=floor;const target=base+'/exercise/catalog-pull-up#record';await p.goto(target);await quickReady(p);await fill(p,6);await submit(p).click();await saved(p);const before=await waitCount(o,2);assert.equal(before.drafts.length,2);assert.deepEqual((await legacy(o)).slice(0,2),[rh,rd]);root=reader;await p.goto(base+'/logs');await p.getByText('This version can read your workout records',{exact:false}).waitFor();assert.equal(await p.locator('[data-record-id]').evaluateAll(nodes=>new Set(nodes.map(n=>n.getAttribute('data-record-id'))).size),2);await p.goto(target);await p.getByText('This version can read your workout records',{exact:false}).waitFor();assert.equal(await submit(p).isEnabled(),false);assert.deepEqual(await state(o),before);root=floor;await p.reload();await quickReady(p);await fill(p,7);await submit(p).click();await saved(p);let after=await waitCount(o,3);assert(after.history.some(x=>x.id===before.history[0].id));root=reader;await p.goto(base+'/logs');await clear(p);await waitStatus(p,'Local app data was cleared');after=await waitCount(o,0);assert.equal(after.mode,'authoritative');assert.equal(after.legacyDeletionPending,false);assert.deepEqual((await legacy(o)).slice(0,2),[null,null]);root=floor;await o.evaluate(()=>localStorage.setItem('rehab.language.v1','en'));await p.goto(target);await quickReady(p);assert.equal(await submit(p).isEnabled(),true);assert.equal((await state(o)).history.length,0);await fill(p,8);await submit(p).click();await saved(p);await waitCount(o,1);console.log(name,'actual writer->reader read-only->writer records retained->reader clear->writer empty and new save succeeds');await c.close();
if(preFloor){
  const x=await browser.newContext({viewport:{width:375,height:780}});
  try {
    await x.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
    const [oldPage,newPage,observer]=await Promise.all([x.newPage(),x.newPage(),x.newPage()]);
    await observer.goto(base+'/fixture.html');await seed(observer);
    root=preFloor;await oldPage.goto(target);await quickReady(oldPage);await fill(oldPage,17);
    root=floor;await newPage.goto(target);await quickReady(newPage);await fill(newPage,8);await submit(newPage).click();await saved(newPage);
    const authoritative=await waitCount(observer,2);assert.equal(authoritative.mode,'authoritative');
    // An already-loaded old build cannot be retroactively fenced: it may acknowledge a raw write.
    await submit(oldPage).click();await saved(oldPage);
    const obsoleteRaw=(await legacy(observer)).slice(0,2);
    assert.notEqual(obsoleteRaw[0],rh);
    assert(JSON.parse(obsoleteRaw[0]).some(row=>row.exercises[0].sets[0].reps===17));
    assert.deepEqual(await state(observer),authoritative);
    // Latest writer detects divergence, refuses further writes, and preserves both sources.
    await newPage.reload();await newPage.getByText('Workout data changed outside this version',{exact:false}).waitFor();
    assert.equal(await submit(newPage).isEnabled(),false);
    assert.deepEqual((await legacy(observer)).slice(0,2),obsoleteRaw);assert.deepEqual(await state(observer),authoritative);
    console.log(name,'actual stale pre-floor tab acknowledges only legacy raw; latest writer refuses on divergence and preserves both sources');
  } finally { await x.close();root=floor; }
}
}finally{await browser.close()}}}finally{server.close()}})().catch(e=>{console.error(e);process.exitCode=1})
