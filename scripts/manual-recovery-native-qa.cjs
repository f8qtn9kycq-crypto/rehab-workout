// Synthetic disposable origins only. No real user data or remote requests.
const { chromium, webkit } = require(process.env.PW_PACKAGE || 'playwright');
const assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), http = require('http');
const root = process.env.QA_DIST ? path.resolve(process.env.QA_DIST) : path.resolve(__dirname, '../dist');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = http.createServer((req,res) => {
  const u = new URL(req.url, 'http://localhost');
  if (u.pathname === '/fixture.html') { res.writeHead(200, {'Content-Type':'text/html'}); return res.end('<html>isolated fixture</html>'); }
  let f = path.join(root,u.pathname);
  if (!f.startsWith(root+'/') || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root,'index.html');
  res.writeHead(200, {'Content-Type':mime[path.extname(f)] || 'application/octet-stream'}); fs.createReadStream(f).pipe(res);
});
if((process.env.QA_EXPECT_OLD || process.env.QA_P2_OLD) && (!process.env.QA_DIST || !process.env.QA_CASE)) throw Error('Old negative proof requires a separate baseline dist and targeted case');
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
async function seed(c,base,history,draftValue=draft,lang='en') {
  const [o,p]=await Promise.all([c.newPage(),c.newPage()]);
  await o.goto(base+'/fixture.html');
  const raws=[JSON.stringify([history]),JSON.stringify([draftValue])];
  await o.evaluate(({hk,dk,raws,lang})=>{localStorage.setItem('rehab.language.v1',lang);localStorage.setItem('rehab.onboardingSeen.v1','true');localStorage.setItem(hk,raws[0]);localStorage.setItem(dk,raws[1])},{hk,dk,raws,lang});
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
    if (process.env.QA_ENGINE && process.env.QA_ENGINE !== engine) continue;
    let browser=await driver.launch(), profiles=0;
    const test=async(name,fn,width=375)=>{if(process.env.QA_CASE && !name.includes(process.env.QA_CASE)) return;
      // The larger suite exercises independent origins; recycle native browser
      // processes between profile groups to bound fixture/resource buildup.
      if(profiles===18) { await browser.close(); browser=await driver.launch(); profiles=0; }
      profiles++;const c=await browser.newContext({viewport:{width,height:780}});try {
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
      const names = lang => lang==='en'
        ? {cancel:'Cancel',replace:'Replace saved record',remove:'Remove saved record',saved:'Currently saved',after:'After saving this draft',late:/permanently deletes data, not repairs it/}
        : {cancel:'取消',replace:'取代已儲存紀錄',remove:'移除已儲存紀錄',saved:'目前已儲存',after:'儲存此草稿後',late:/永久刪除資料，並非修復/};
      const openEditor=async(p)=>{
        await p.goto(base+'/logs/new?draft='+encodeURIComponent(draft.id));
        const form=p.locator('form.space-y-5');await form.locator('input[type=date]').waitFor();
        return {form,dose:form.locator('input[inputmode=numeric]').first(),save:form.locator('button[type=submit]')};
      };
      for(const width of [320,375,390]) for(const lang of ['en','zh-TW']) {
        const action=width===320?'edit':width===375?'explicit':'enter';
        await test(`recovery ${action} cancel/confirm ${width} ${lang}`,async c=>{
          const n=names(lang),h=historicProject(draft);h.exercises[0].sets[0].reps=12;
          const {o,p,raws,before}=await seed(c,base,h,draft,lang);
          const {form,dose,save}=await openEditor(p);
          const date=form.locator('input[type=date]');await date.focus();await date.blur();await p.waitForTimeout(700);
          assert.deepEqual(await read(o),before,'unchanged blur must not write');assert.deepEqual(await raw(o),raws);
          const next=action==='edit'?8:5;
          if(action==='edit') await dose.fill('8');
          else if(action==='enter') {await dose.focus();await dose.press('Enter');}
          else await save.click();
          const modal=p.getByRole('dialog');
          if(process.env.QA_EXPECT_OLD) {
            const old=await until(o,v=>v.history[0]?.exercises[0]?.sets[0]?.reps===next);
            assert(old.drafts[0].revision>before.drafts[0].revision);
            assert.equal(await modal.count(),0);assert.deepEqual(await raw(o),raws);
            console.log('OLD NEGATIVE PROOF: recovery history changed without a confirmation');
            return;
          }
          await modal.waitFor();
          const cancel=modal.getByRole('button',{name:n.cancel,exact:true});
          const confirm=modal.getByRole('button',{name:n.replace,exact:true});
          assert.equal(await modal.getByText(n.saved,{exact:true}).count(),1);
          assert.equal(await modal.getByText(n.after,{exact:true}).count(),1);
          assert.match(await modal.innerText(),/12/);assert.match(await modal.innerText(),new RegExp(String(next)));
          assert.equal(await cancel.evaluate(el=>el===document.activeElement),true);
          await cancel.press('Tab');assert.equal(await confirm.evaluate(el=>el===document.activeElement),true);
          await confirm.press('Tab');assert.equal(await cancel.evaluate(el=>el===document.activeElement),true);
          await cancel.press('Shift+Tab');assert.equal(await confirm.evaluate(el=>el===document.activeElement),true);
          const boxes=await Promise.all([cancel.boundingBox(),confirm.boundingBox()]);
          assert(boxes.every(box=>box&&box.height>=44&&box.y>=0&&box.y+box.height<=780));
          assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
          assert.deepEqual(await read(o),before);assert.deepEqual(await raw(o),raws);
          if(action==='enter') await p.keyboard.press('Escape');else await cancel.click();
          await modal.waitFor({state:'hidden'});await p.waitForTimeout(700);
          assert.deepEqual(await read(o),before,'cancel must preserve both sources and revision');assert.deepEqual(await raw(o),raws);
          assert.equal(await dose.inputValue(),String(next),'unsaved edit must remain');
          assert.equal(await (action==='explicit'?save:dose).evaluate(el=>el===document.activeElement),true,'return focus');
          await save.click();await modal.waitFor();await confirm.click();await modal.waitFor({state:'hidden'});
          const after=await until(o,v=>v?.history[0]?.exercises[0]?.sets[0]?.reps===next);
          await p.waitForTimeout(700);
          assert.equal(after.drafts[0].revision,before.drafts[0].revision+1);assert.deepEqual(await read(o),after,'one confirmed save only');assert.deepEqual(await raw(o),raws);
        },width);
        await test(`interrupted-last-set removal ${width} ${lang}`,async c=>{
          const n=names(lang),incomplete=structuredClone(draft);incomplete.exercises[0].sets[0].completed=false;
          const {o,p,raws,before}=await seed(c,base,historicProject(draft),incomplete,lang);
          const {save}=await openEditor(p);await save.click();
          const modal=p.getByRole('dialog');await modal.waitFor();assert.equal(await modal.getByRole('button',{name:n.remove,exact:true}).count(),1);
          await modal.getByRole('button',{name:n.cancel,exact:true}).click();await modal.waitFor({state:'hidden'});await p.waitForTimeout(500);
          assert.deepEqual(await read(o),before);assert.deepEqual(await raw(o),raws);
          await save.click();await modal.waitFor();await modal.getByRole('button',{name:n.remove,exact:true}).click();await modal.waitFor({state:'hidden'});
          const after=await until(o,v=>v.history.length===0);assert.equal(after.drafts[0].revision,before.drafts[0].revision+1);assert.deepEqual(await raw(o),raws);
        },width);
      }
      for(const width of [320,375,390]) for(const lang of ['en','zh-TW']) {
        await test(`P2 deferred editing ${width} ${lang}`,async c=>{
          const n=names(lang),h=historicProject(draft);h.exercises[0].sets[0].reps=12;
          const {o,p,raws,before}=await seed(c,base,h,draft,lang);
          const {dose,save}=await openEditor(p),modal=p.getByRole('dialog');
          await save.click();await modal.waitFor();
          await modal.getByRole('button',{name:n.cancel,exact:true}).click();
          await modal.waitFor({state:'hidden'});
          for(const value of ['7','8','9']) {
            await dose.fill(value);await p.waitForTimeout(500);
            if(process.env.QA_P2_OLD) {
              await modal.waitFor();
              assert.deepEqual(await read(o),before);
              await modal.getByRole('button',{name:n.cancel,exact:true}).click();
              await modal.waitFor({state:'hidden'});
            } else {
              assert.equal(await modal.count(),0,'editing after Cancel must not repeatedly open modal');
              assert.equal(await dose.inputValue(),value);
              assert.deepEqual(await read(o),before);assert.deepEqual(await raw(o),raws);
              assert.equal(await p.getByText(lang==='en'?'Edits are not saved. Continue editing, then select Save when ready.':'編輯尚未儲存。請繼續編輯，完成後再選擇儲存。',{exact:true}).count(),1);
            }
          }
          if(process.env.QA_P2_OLD) return;
          await dose.focus();await dose.press('Enter');await modal.waitFor();
          assert.match(await modal.locator('section').nth(1).innerText(),/9/);
          await modal.getByRole('button',{name:n.replace,exact:true}).click();await modal.waitFor({state:'hidden'});
          const after=await until(o,v=>v.history[0]?.exercises[0]?.sets[0]?.reps===9);
          assert.equal(after.drafts[0].revision,before.drafts[0].revision+1);
          // A successful explicit save releases defer mode; ordinary matched saves can autosave again.
          await dose.fill('10');const matched=await until(o,v=>v.history[0]?.exercises[0]?.sets[0]?.reps===10);
          assert.equal(await modal.count(),0);assert(matched.drafts[0].revision>after.drafts[0].revision);
          assert.deepEqual(await raw(o),raws);
        },width);
        await test(`P2 warm-up distinction ${width} ${lang}`,async c=>{
          const n=names(lang),h=historicProject(draft);h.exercises[0].sets[0].warmup=false;
          const {o,p,raws,before}=await seed(c,base,h,draft,lang);
          const {save}=await openEditor(p),modal=p.getByRole('dialog');await save.click();await modal.waitFor();
          const saved=(await modal.locator('section li').nth(0).innerText()).trim(),
            proposed=(await modal.locator('section li').nth(1).innerText()).trim();
          if(process.env.QA_P2_OLD) assert.equal(saved,proposed,'old preview must reproduce identical rows');
          else {
            assert(saved.includes(lang==='en'?'Not a warm-up set':'非暖身組'));
            assert(proposed.includes(lang==='en'?'Warm-up not specified':'未標記暖身'));
            assert.notEqual(saved,proposed);
          }
          await modal.getByRole('button',{name:n.cancel,exact:true}).click();await modal.waitFor({state:'hidden'});
          assert.deepEqual(await read(o),before);assert.deepEqual(await raw(o),raws);
        },width);
        await test(`P2 metadata distinction ${width} ${lang}`,async c=>{
          const n=names(lang),h=historicProject(draft);h.exercises[0].instanceId='other-historic-instance';
          const {o,p,raws,before}=await seed(c,base,h,draft,lang);
          const {save}=await openEditor(p),modal=p.getByRole('dialog');await save.click();await modal.waitFor();
          const warning=modal.getByText(lang==='en'?'The saved creation time or exercise identity also differs; saving replaces the record, even if these values are not displayed.':'建立時間或動作識別資訊也有差異；即使畫面未列出這些資訊，儲存仍會取代整筆紀錄。',{exact:true});
          assert.equal(await warning.count(),process.env.QA_P2_OLD?0:1);
          assert(!((await modal.innerText()).includes('other-historic-instance')),'no opaque ID');
          await modal.getByRole('button',{name:n.cancel,exact:true}).click();await modal.waitFor({state:'hidden'});
          assert.deepEqual(await read(o),before);assert.deepEqual(await raw(o),raws);
        },width);
        for(const abort of [false,true]) await test(`P2 in-flight Escape ${abort?'abort':'commit'} ${width} ${lang}`,async c=>{
          const n=names(lang),h=historicProject(draft);h.exercises[0].sets[0].reps=12;
          const {o,p,raws,before}=await seed(c,base,h,draft,lang);
          const {dose,save}=await openEditor(p),modal=p.getByRole('dialog');await save.click();await modal.waitFor();
          // Hold only the next real IndexedDB transaction on this synthetic page using
          // a temporary open-request event gate. No product source or storage mutation.
          await p.evaluate(({db,abort})=>{
            const orig=IDBFactory.prototype.open;
            window.__qaGate={waiting:false,release:undefined};
            IDBFactory.prototype.open=function(name,...args){
              const r=orig.call(this,name,...args);
              if(name!==db || window.__qaGate.waiting) return r;
              // prevent on success handler until explicit release; preserve real DB request.
              IDBFactory.prototype.open=orig;
              const gate=window.__qaGate;gate.waiting=true;
              let held;
              // Wire the app's handler via read/write own property, and let native request complete.
              Object.defineProperty(r,'onsuccess',{configurable:true,get(){return held},set(fn){held=fn}});
              r.addEventListener('success',event=>{gate.release=()=>{
                if(abort) {
                  const conn=r.result,originalTransaction=conn.transaction.bind(conn);
                  conn.transaction=function(...args){const tx=originalTransaction(...args);conn.transaction=originalTransaction;tx.abort();return tx};
                }
                held.call(r,event);
              }},{once:true});return r;
            };
          },{db,abort});
          await modal.getByRole('button',{name:n.replace,exact:true}).click();
          await p.waitForFunction(()=>typeof window.__qaGate?.release==='function');
          await p.keyboard.press('Escape');await p.keyboard.press('Escape');await p.waitForTimeout(100);
          if(process.env.QA_P2_OLD) {
            const visible=await modal.isVisible();
            if(engine==='chromium') assert.equal(visible,false,'old Chromium Escape defect');
            console.log('OLD Escape modal visibility',visible);
          }
          else {
            assert.equal(await modal.isVisible(),true,'Escape must not close during commit');
            assert.equal(await modal.locator('button:disabled').count(),2);
            assert.equal(await modal.evaluate(el=>el.contains(document.activeElement)),true,'focus remains inside pending modal');
            assert.equal(await modal.getAttribute('aria-busy'),'true');
          }
          await p.evaluate(()=>window.__qaGate.release());
          await modal.waitFor({state:'hidden'});
          if(abort) {
            await p.waitForTimeout(500);assert.deepEqual(await read(o),before);assert.deepEqual(await raw(o),raws);
            if(!process.env.QA_P2_OLD) {
              await dose.fill('11');await p.waitForTimeout(500);assert.equal(await modal.count(),0);assert.deepEqual(await read(o),before);
              await save.click();await modal.waitFor();await modal.getByRole('button',{name:n.replace,exact:true}).click();await modal.waitFor({state:'hidden'});
              const retry=await until(o,v=>v.history[0]?.exercises[0]?.sets[0]?.reps===11);assert.equal(retry.drafts[0].revision,before.drafts[0].revision+1);
            }
          } else {
            const after=await until(o,v=>v.history[0]?.exercises[0]?.sets[0]?.reps===5);
            assert.equal(after.drafts[0].revision,before.drafts[0].revision+1);assert.deepEqual(await raw(o),raws);
          }
        },width);
      }
      for(const lang of ['en','zh-TW']) await test('localized metadata preview '+lang,async c=>{
        const h=historicProject(draft), stored=h.exercises[0];
        Object.assign(stored,{equipmentId:'barbell',equipment:'Recorded bar',notes:'Original notes',painBefore:0,painAfter:3,effort:7,repBasis:'per-side',kind:'strength',bodyArea:'shoulder'});
        Object.assign(stored.sets[0],{equipmentId:'machine',equipment:'Recorded machine',durationSeconds:11,holdSeconds:4,weightKg:0,warmup:true,grip:'Original grip'});
        h.cyclingMinutes=13;
        const proposed=structuredClone(draft), next=proposed.exercises[0];
        Object.assign(next,{equipmentId:'bodyweight',equipment:'',notes:'Draft notes',painBefore:2,painAfter:0,effort:5,repBasis:'per-side'});
        Object.assign(next.sets[0],{equipmentId:'cable',equipment:'',weightKg:8,grip:'Draft grip'});
        proposed.cyclingConfirmed=true;proposed.cyclingMinutes=17;
        const {o,p,raws,before}=await seed(c,base,h,proposed,lang);
        const {save}=await openEditor(p);await save.click();
        const modal=p.getByRole('dialog');await modal.waitFor();
        const n=names(lang), saved=await modal.locator('section').nth(0).innerText(), after=await modal.locator('section').nth(1).innerText();
        const expectedSaved=lang==='en'?['Pull-up','Barbell','Machine','5 reps per side','Duration: 11 seconds','Hold: 4 seconds','0 kg','Warm-up set','Pain 0 → 3','Effort 7/10','Cycling 13 minutes']:['引體向上','槓鈴','訓練機','每側 5 次','持續 11 秒','停留 4 秒','0 kg','暖身組','疼痛 0 → 3','費力程度 7/10','騎車 13 分鐘'];
        const expectedAfter=lang==='en'?['Pull-up','Bodyweight','Cable machine','8 kg','Pain 2 → 0','Effort 5/10','Cycling 17 minutes']:['引體向上','徒手','滑輪機','8 kg','疼痛 2 → 0','費力程度 5/10','騎車 17 分鐘'];
        for(const label of [...expectedSaved,'Recorded bar','Recorded machine','Original grip','Original notes']) assert(saved.includes(label),'missing saved '+label);
        for(const label of [...expectedAfter,'Draft notes','Draft grip']) assert(after.includes(label),'missing proposed '+label);
        assert(!after.includes('Original notes'));assert(!after.includes('Original grip'));
        await p.waitForTimeout(700);assert.deepEqual(await read(o),before);assert.deepEqual(await raw(o),raws);
        await modal.getByRole('button',{name:n.cancel,exact:true}).click();await modal.waitFor({state:'hidden'});
        assert.deepEqual(await read(o),before);assert.deepEqual(await raw(o),raws);
      });
      await test('stale second-tab confirmation refuses',async c=>{
        const h=historicProject(draft);h.exercises[0].sets[0].reps=12;
        const {o,p,raws,before}=await seed(c,base,h);const q=await c.newPage();
        const first=await openEditor(p),second=await openEditor(q);
        await first.save.click();await p.getByRole('dialog').waitFor();
        await second.dose.fill('9');const qmodal=q.getByRole('dialog');await qmodal.waitFor();await qmodal.getByRole('button',{name:'Replace saved record'}).click();await qmodal.waitFor({state:'hidden'});
        const saved=await until(o,v=>v.history[0]?.exercises[0]?.sets[0]?.reps===9);
        await p.getByRole('dialog').getByRole('button',{name:'Replace saved record'}).click();
        await p.getByRole('dialog').waitFor({state:'hidden'});await p.waitForTimeout(700);
        assert.deepEqual(await read(o),saved);assert.equal(saved.drafts[0].revision,before.drafts[0].revision+1);
        assert.deepEqual(await raw(o),raws);assert.equal(await first.dose.inputValue(),'5');
        assert.match(await first.form.locator('[role=alert]').innerText(),/draft|changed|conflict/i);
      });
      for(const lang of ['en','zh-TW']) await test('late legacy refusal '+lang,async c=>{
        const h=historicProject(draft);h.exercises[0].sets[0].reps=12;
        const {o,p,raws,before}=await seed(c,base,h,draft,lang);
        const editor=await openEditor(p);await editor.save.click();await p.getByRole('dialog').waitFor();
        const late=JSON.stringify([{...h, id:'legacy-new'}]);
        await o.evaluate(({hk,late})=>localStorage.setItem(hk,late),{hk,late});
        await p.getByText(names(lang).late).waitFor();
        assert.deepEqual(await read(o),before);assert.deepEqual(await raw(o),[late,raws[1]]);
        await p.getByRole('dialog').getByRole('button',{name:names(lang).cancel,exact:true}).click();
        await p.getByRole('dialog').waitFor({state:'hidden'});
        assert.equal(await editor.form.getAttribute('inert'),'');
        assert.deepEqual(await read(o),before);assert.deepEqual(await raw(o),[late,raws[1]]);
      });
      await test('matching ordinary save does not open confirmation',async c=>{
        const {o,p,raws,before}=await seed(c,base,historicProject(draft));
        const {save}=await openEditor(p);await save.click();
        const after=await until(o,v=>v.drafts[0].revision>before.drafts[0].revision);
        assert.equal(await p.getByRole('dialog').count(),0);assert.deepEqual(await raw(o),raws);
        assert.equal(after.history[0].exercises[0].sets[0].reps,5);
      });
    }finally{await browser.close()}
  }}finally{server.close()}
  assert.equal(failures.length,0,failures.join('; '));
})().catch(e=>{console.error(e);process.exitCode=1});
