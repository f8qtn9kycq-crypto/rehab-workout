// Synthetic disposable origins only. No real user data or remote requests.
const { chromium, webkit } = require(process.env.PW_PACKAGE || 'playwright');
const assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), http = require('http');
const root = path.resolve(__dirname, '../dist');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = http.createServer((req,res) => {
  const u = new URL(req.url, 'http://localhost');
  if (u.pathname === '/fixture.html') { res.writeHead(200, {'Content-Type':'text/html'}); return res.end('<html>isolated fixture</html>'); }
  let f = path.join(root,u.pathname);
  if (!f.startsWith(root+'/') || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root,'index.html');
  res.writeHead(200, {'Content-Type':mime[path.extname(f)] || 'application/octet-stream'}); fs.createReadStream(f).pipe(res);
});
const db = 'rehab.manualWorkouts.v2', hk = 'rehab.manualWorkouts.v1', dk = 'rehab.manualWorkoutDrafts.v1';
const draft = {id:'historic-draft',date:'2026-06-23',createdAt:'2026-06-23T12:00:00Z',revision:7,cyclingConfirmed:false,
  exercises:[{id:'historic-instance',name:'Pull-up',exerciseId:'catalog-pull-up',equipment:'',doseMode:'reps',legacy:false,
    sets:[{id:'historic-set',equipment:'',reps:5,completed:true}]}]};
// Exact pre-eed70ab200c8c60fb33b2b1c991b42373d199db8 projection contract:
// GitHub diff of that commit's manualWorkoutDraftStorage.ts added instanceId from draft exercise id.
// Preserve old output shape rather than deleting fields from an arbitrary modern fixture.
function historicProject(d) {
  const exercises = d.exercises.flatMap(({ id, legacy, previousNotes, doseMode, sets, painBefore, painAfter, ...exercise }) => {
    const completed = sets.filter(set => set.completed).map(({ id, completed, ...set }) => set);
    return completed.length ? [{ ...exercise, sets: completed, ...(painBefore !== undefined && painAfter !== undefined ? { painBefore, painAfter } : {}) }] : [];
  });
  if (!exercises.length) return null;
  return { id: d.id, date: d.date, createdAt: d.createdAt, exercises,
    ...(d.cyclingConfirmed && d.cyclingMinutes !== undefined ? { cyclingMinutes: d.cyclingMinutes } : {}) };
}
const read = p => p.evaluate(db => new Promise((resolve,reject)=>{
  const q=indexedDB.open(db,1);q.onupgradeneeded=()=>q.result.createObjectStore('records');q.onerror=()=>reject(q.error);
  q.onsuccess=()=>{const c=q.result,t=c.transaction('records','readonly'),r=t.objectStore('records').get('state');t.oncomplete=()=>{c.close();resolve(r.result)};t.onabort=()=>{c.close();reject(t.error)}};
}), db);
const raw = p => p.evaluate(({hk,dk})=>[localStorage.getItem(hk),localStorage.getItem(dk)],{hk,dk});
async function until(p,predicate) {
  for(let i=0;i<100;i++){const value=await read(p);if(predicate(value))return value;await new Promise(r=>setTimeout(r,50))}
  throw Error('authoritative state did not reach expected value');
}
const recovery = p => p.getByRole('alert').filter({hasText:'Some legacy workout drafts differ from saved history'});
async function seed(c,base,history,draftValue=draft) {
  const [o,p]=await Promise.all([c.newPage(),c.newPage()]);
  await o.goto(base+'/fixture.html');
  const raws=[JSON.stringify([history]),JSON.stringify([draftValue])];
  await o.evaluate(({hk,dk,raws})=>{localStorage.setItem('rehab.language.v1','en');localStorage.setItem('rehab.onboardingSeen.v1','true');localStorage.setItem(hk,raws[0]);localStorage.setItem(dk,raws[1])},{hk,dk,raws});
  await p.goto(base+'/logs');
  const before=await until(o,v=>v?.mode==='authoritative');
  // Wait for activated snapshot to render before asserting absence of the alert.
  await p.locator('[data-record-id]').first().waitFor();
  return {o,p,raws,before};
}
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
  const failures=[];
  try { for(const [engine,driver] of Object.entries({chromium,webkit})) {
    const browser=await driver.launch();
    const test=async(name,fn)=>{const c=await browser.newContext({viewport:{width:375,height:780}});try {
      await c.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());await fn(c);console.log(engine,name,'PASS');
    }catch(e){console.error(engine,name,'FAIL',e.message);failures.push(engine+' '+name);}finally{await c.close()}};
    try {
      for(const [name,change,expected] of [
        ['pre-instance matching content',()=>{},false],
        ['explicit matching id',h=>{h.exercises[0].instanceId='historic-instance'},false],
        ['explicit different id',h=>{h.exercises[0].instanceId='other-instance'},true],
        ['genuine dose mismatch',h=>{h.exercises[0].sets[0].reps=12},true],
        ['genuine field mismatch',h=>{h.exercises[0].notes='prior note'},true],
      ]) await test(name,async c=>{
        const h=historicProject(draft);change(h);const {o,p,raws,before}=await seed(c,base,h);
        assert.deepEqual(before.history,[h]);assert.deepEqual(before.drafts,[draft]);assert.deepEqual(await raw(o),raws);
        assert.equal(await recovery(p).count(),Number(expected));
        await p.reload();await p.locator('[data-record-id]').first().waitFor();assert.equal(await recovery(p).count(),Number(expected));
        assert.deepEqual(await read(o),before);assert.deepEqual(await raw(o),raws);
      });
      await test('interrupted uncheck remains a true mismatch',async c=>{
        const incomplete=structuredClone(draft);incomplete.exercises[0].sets[0].completed=false;
        const h=historicProject(draft);
        const {o,p,raws,before}=await seed(c,base,h,incomplete);await recovery(p).waitFor();
        await p.goto(base+'/logs/new?draft='+encodeURIComponent(draft.id));
        const date=p.locator('form.space-y-5 input[type=date]');await date.waitFor();await date.focus();await date.blur();await p.waitForTimeout(700);
        assert.deepEqual(await read(o),before);assert.deepEqual(await raw(o),raws);
      });
      for(const action of ['edit','explicit']) await test('recovery unchanged blur then '+action,async c=>{
        const h=historicProject(draft);h.exercises[0].sets[0].reps=12;
        const {o,p,raws,before}=await seed(c,base,h);await recovery(p).waitFor();
        await p.goto(base+'/logs/new?draft='+encodeURIComponent(draft.id));const form=p.locator('form.space-y-5');
        const date=form.locator('input[type=date]');await date.waitFor();
        await date.focus();await date.blur();await p.waitForTimeout(700);
        assert.deepEqual(await read(o),before,'unchanged recovery focus/blur mutated stored draft or history');
        assert.deepEqual(await raw(o),raws);
        if(action==='edit') await form.locator('input[inputmode=numeric]').first().fill('8');
        else await form.locator('button[type=submit]').click();
        const after=await until(o,v=>v?.history[0]?.exercises[0]?.sets[0]?.reps===(action==='edit'?8:5));
        assert(after.drafts[0].revision>before.drafts[0].revision);assert.deepEqual(await raw(o),raws);
        await p.goto(base+'/logs');await p.locator('[data-record-id]').first().waitFor();assert.equal(await recovery(p).count(),0);
      });
    }finally{await browser.close()}
  }}finally{server.close()}
  assert.equal(failures.length,0,failures.join('; '));
})().catch(e=>{console.error(e);process.exitCode=1});
