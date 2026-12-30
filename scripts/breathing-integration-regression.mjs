import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import { build } from 'vite';

async function load(entry) {
  const result = await build({ configFile: false, logLevel: 'silent', build: { lib: { entry, formats: ['es'] }, minify: false, rollupOptions: { output: { inlineDynamicImports: true } }, write: false } });
  const output = Array.isArray(result) ? result[0].output : result.output;
  return import(`data:text/javascript;base64,${Buffer.from(output.find(item => item.type === 'chunk').code).toString('base64')}`);
}

const app = fs.readFileSync('public/breathing/app.js', 'utf8');
const html = fs.readFileSync('public/breathing/index.html', 'utf8');
// #329 keeps the warning non-modal and uses confirmation only for explicit exit.
const navSource = app.slice(app.indexOf('const rehabHome='), app.indexOf('function updateNav()'));
assert.match(html, /id="blocked-nav-message" role="status" tabindex="-1"/);
assert.match(html, /<dialog id="rehab-exit-dialog"/);
assert.equal((html.match(/class="rehab-home"/g) ?? []).length, 1);
const css = fs.readFileSync('public/breathing/style.css', 'utf8');
assert.match(css, /35%\); pointer-events: none/);
assert.match(css, /width: min\(90vw, 420px\); min-height: 112px/);
assert.match(css, /text-align: center/);
for (const [view, active, after] of [['preflight', false, null],['session', true, null],['finish', true, 0],['finish', true, 5],['history', false, 0]]) {
  const focus = [], routes = [];
  const session = active ? Object.freeze({ id: 'synthetic' }) : null;
  const element = () => ({ hidden: true, textContent: '', isConnected: true, events: {},
    classList: { add() {}, remove() {} }, focus: () => focus.push('control'), getBoundingClientRect: () => ({top: 0, bottom: 40}),
    addEventListener(type, fn) { this.events[type] = fn; }, contains: () => false });
  const selectors = Object.fromEntries(['a.rehab-home','#blocked-nav-notice','#blocked-nav-message','#rehab-exit-dialog','#rehab-exit-stay','#rehab-exit-message','#rehab-exit-confirm','#blocked-nav-close'].map(selector => [selector,element()]));
  const home = selectors['a.rehab-home'], notice = selectors['#blocked-nav-notice'], dialog = selectors['#rehab-exit-dialog'];
  home.href = 'https://example.test/';
  dialog.open = false; dialog.showModal = () => { dialog.open = true; }; dialog.close = () => { dialog.open = false; };
  const document = element(); document.querySelector = () => dialog.open ? dialog : null;
  const context = vm.createContext({ view, session, after, $: key => selectors[key], document, trigger: element(),
    render: () => focus.push('render'), main: element(),
    window: {innerHeight: 664, addEventListener() {},scrollTo() {},location:{assign: value => routes.push(value)}} });
  vm.runInContext(navSource+"\nnav('guide',trigger,true);", context);
  assert.equal(context.view, active ? view : 'guide');
  assert.equal(notice.hidden, !active);
  if (active) {
    assert.match(selectors['#blocked-nav-message'].textContent, view==='session' ? /先結束/ : /先儲存/);
    document.events.keydown({key:'Escape',preventDefault() {}});
    assert.equal(notice.hidden,true);
    vm.runInContext("nav('guide',trigger);",context);
    document.events.click({target:{}});
    assert.equal(notice.hidden,true);
    let prevented=false;
    home.events.click({preventDefault() { prevented=true; }});
    assert.equal(prevented,true); assert.equal(dialog.open,true); assert.deepEqual(routes,[]);
    selectors['#rehab-exit-stay'].events.click();
    assert.equal(dialog.open,false);
    home.events.click({preventDefault() {}});
    selectors['#rehab-exit-confirm'].events.click();
    assert.deepEqual(routes,[home.href]);
  } else {
    home.events.click({preventDefault() { assert.fail('ordinary link was blocked'); }});
    assert.equal(dialog.open,false);
  }
  assert.equal(context.session,session); assert.equal(context.after,after);
}

// #306: skip is a checkout-only explicit discard; storage access is draft-only.
const discardSource = app.slice(app.indexOf('function discardRecord()'), app.indexOf('function showVideo('));
assert.match(app.slice(app.indexOf('function finishPage()'), app.indexOf('function afterWarning()')), /id="skip-record"[\s\S]*id="cancel-discard-record" autofocus[\s\S]*id="confirm-discard-record"/);
assert.doesNotMatch(app.slice(app.indexOf('function sessionPage()'), app.indexOf('function finishPage()')), /id="skip-record"/);
const aDraft = {id: 'current', kind: 'practice', paused: true};
const aRaw = JSON.stringify(aDraft);
for (const fixture of [
  {view:'finish', open:true, locked:true, stored:aRaw, success:true, removed:true},
  {view:'finish', open:true, locked:true, stored:null, success:true, removed:false},
  {view:'finish', open:true, locked:true, stored:JSON.stringify({...aDraft,kind:'rest'}), draft:{...aDraft,kind:'rest'}, success:true, removed:true},
  {view:'session', open:true, locked:true, stored:aRaw, success:false},
  {view:'finish', open:false, locked:true, stored:aRaw, success:false},
  {view:'finish', open:true, locked:false, stored:aRaw, success:false, message:/無法確認/},
  {view:'finish', open:true, locked:true, stored:JSON.stringify({...aDraft,id:'newer'}), success:false, message:/暫存已變更/},
  {view:'finish', open:true, locked:true, stored:JSON.stringify({...aDraft,counts:[99]}), success:false, message:/暫存已變更/},
  {view:'finish', open:true, locked:true, stored:'not JSON', success:false, message:/暫存已變更/},
  {view:'finish', open:true, locked:true, stored:aRaw, failure:true, success:false, message:/無法清除/},
]) {
  const log = [];
  const storedHistory = '[{"id":"earlier"}]';
  const records = new Map([['history',storedHistory],['draft',fixture.stored]]);
  const dialog = {open:fixture.open,close:()=>{dialog.open=false;log.push('close');}};
  const error = {textContent:''};
  const original = fixture.draft ?? aDraft;
  const context = vm.createContext({
    view:fixture.view, session:original, draft:original, after:0, plannedMove:4, preflightDraftIntent:'same',
    releaseSessionLock:fixture.locked ? ()=>log.push('unlock') : null, DRAFT:'draft',
    $: id => ({'#discard-record-dialog':dialog,'#discard-record-error':error})[id],
    localStorage:{
      getItem(key){assert.equal(key,'draft');return records.get(key);},
      removeItem(key){assert.equal(key,'draft');if(fixture.failure)throw Error('storage blocked');log.push('remove');records.delete(key);},
    },
    nav: view=>log.push(view), notify: ()=>log.push('notify'),
  });
  vm.runInContext(discardSource + "\n discardRecord(); discardRecord();",context);
  assert.equal(records.get('history'),storedHistory);
  assert.equal(context.session,fixture.success?null:original);
  assert.equal(records.has('draft'),!fixture.removed);
  assert.equal(log.filter(x=>x==='today').length,fixture.success?1:0);
  assert.equal(log.filter(x=>x==='unlock').length,fixture.success?1:0);
  assert.equal(log.includes('remove'),Boolean(fixture.removed));
  if(fixture.message)assert.match(error.textContent,fixture.message);
  if(!fixture.removed)assert.equal(records.get('draft'),fixture.stored);
}

const logsPage = fs.readFileSync('src/pages/LogsPage.tsx', 'utf8');
const expectedIds = ['side-roll', 'diagonal-slide', 'wall-breath', 'supine-breath', 'seated-breath', 'supine-9090-supported', 'supine-9090-hip-lift'];
for (const id of expectedIds) assert.match(app, new RegExp(`id:'${id}'`), `保留 stable ID ${id}`);
const guidePage = app.slice(app.indexOf('function guide(){'), app.indexOf('function painPicker'));
assert.match(guidePage, /<h1>呼吸動作圖解<\/h1>/);
assert.doesNotMatch(guidePage, /MOVEMENT NOTES|先看懂，再開始/);
assert.match(guidePage, /來源與核對[\s\S]*影片若失效，圖解、文字、計數與本機紀錄仍可使用/);
assert.doesNotMatch(guidePage, /若影片無法播放，仍可查看本站圖解與文字步驟/);
const todayView = app.slice(app.indexOf('function today(){'), app.indexOf('function sourceLinks'));
assert(todayView.indexOf('practice-entry-title') < todayView.indexOf('id="single-practices"'));
assert.doesNotMatch(todayView, /最近七天|recent-rhythm/);
assert.match(app.slice(app.indexOf('function history(){'), app.indexOf('function render()')), /最近七天[\s\S]*\$\{week\(\)\}/);
assert.match(app, /label:'坐',indices:\[4\][\s\S]*label:'躺',indices:\[\.\.\.supineVariants,0\][\s\S]*label:'跪',indices:\[1,2\]/);
assert.match(app, /class="posture-glyph"[^>]+fill="currentColor" aria-hidden="true" focusable="false"/);
assert.match(app, /<h3 id="posture-\$\{group\.id\}"\$\{compactImagePicker\?/);
assert.match(app, /compactImagePicker\?\x27\x27:postureGlyph\(group\.id\)/);
assert.match(app, /器材：\$\{m\.equipment\}/);
assert.doesNotMatch(todayView, /open-practice-picker|選一項練習/);
assert.match(todayView, /: postureList\(\)/);
assert.match(app, /class="posture-left">\$\{postureBlock\(seated\)\}\$\{postureBlock\(kneeling\)\}<\/div><div class="posture-right">\$\{postureBlock\(lying\)\}/);
assert.match(todayView, /id="single-practices" tabindex="-1"/);
assert.match(html, /<dialog id="practice-picker" aria-labelledby="practice-picker-title"/);
assert.match(app, /pickerShortNames=\[[^\]]*90\/90 小腿放椅上','90\/90 腳踩牆'\]/);
assert.match(app, /const frame=illustrations\[i\]\.frames\[0\]/);
assert.match(app, /src="\$\{assetUrl\(frame\.webp\|\|frame\.file\)\}" width="40" height="26" decoding="async" alt=""/);
assert.match(app, /compactImagePicker=pickerMode==='compact-image'/);
assert.match(app, /imagePicker=pickerMode==='images'\|\|compactImagePicker/);
assert.match(app, /imagePicker\?pickerShortNames\[i\]:m\.name/);
assert.match(app, /<span class="picker-arrow" aria-hidden="true">›<\/span>/);
assert.doesNotMatch(app, /picker-simple/);
assert.match(app, /\$\{pickerDetailImage\(i\)\}/);
assert.match(app, /data-picker-move="\$\{i\}"/);
assert.match(app, /closePracticePicker\(false\)/);
assert.match(todayView, /class="hero practice-entry"[\s\S]*<h1 id="practice-entry-title">感受每一次呼吸。<\/h1>[\s\S]*class="hero-art" aria-hidden="true"><div class="orb"/);
assert.match(todayView, /DAILY PRACTICE \/ 日常練習/);
assert.doesNotMatch(todayView, /把影片變成隨手可用|跟著自己的節奏做|慢一點，/);
assert.match(todayView, /class="orb"><span>慢慢來<\/span><\/div><\/div>[\s\S]*<\/section>[\s\S]*class="practice-controls"/);
assert.doesNotMatch(todayView, /依姿勢選動作，開始前會確認身體狀況/);
assert.match(app, /const supineVariants=\[3,5,6\]/);
assert.match(app, /const queue=\[\{move:0,side:'左側躺',target:15\},\{move:0,side:'右側躺',target:15\},\{move:1,side:'左右交替',target:20\},\{move:2,side:'維持姿勢呼吸',target:15\}\]/);
assert.doesNotMatch(app, /practice-set|選這組練習|也可連做|開始這組練習/);
assert.match(app, /move===null&&!draft/);
assert.match(app, /\(plannedMove!==null\|\|!!draft\)&&before!==null/);
assert.match(app, /const selectedQueue=draft\?null:queueForMove\(plannedMove\)/);
assert.doesNotMatch(app, /mode:\s*'routine'|plannedMove===null\?queue\.map/);
assert.doesNotMatch(app, /原有一輪/);
for (const [tab, label] of [['today', '練習'], ['guide', '圖解'], ['history', '紀錄']]) assert.ok(html.includes(`data-tab="${tab}">${label}</button>`));
assert.match(todayView, /draft[\s\S]*id="begin">確認狀況，繼續上次[\s\S]*id="finish-draft"/);
assert.match(todayView, /\$\{practiceFooter\(\)\}/);
assert.match(app.slice(app.indexOf('function guide(){'),app.indexOf('function painPicker')), /\$\{guideSources\(\)\}/);
assert.match(app.slice(app.indexOf('function history(){'),app.indexOf('function render()')), /紀錄只存在此瀏覽器[\s\S]*匯出 JSON 備份/);
assert.match(app, /id="fit-check" type="checkbox" aria-describedby="fit-context"/);
assert.match(app, /我能舒服地採取這個姿勢。/);
assert.match(app, /id="fit-context">有傷病或復健需求，請先向專業人員確認。/);
assert.match(app, /selected\.id!=='supine-breath'/);
assert.match(app, /before!==null&&before<=3&&flags===false&&fit/);
assert.match(app, /symptomPain>3\|\|symptomPain>session\.painBefore/);
assert.match(app, /linkedRecordId=\$\{encodeURIComponent\(`breathing:\$\{l\.id\}`\)\}/);
assert.match(app, /補記身體反應的精確位置/);
assert.match(html, /href="\/">返回復健主站<\/a>/);
assert.match(html, /七種手機友善/);
assert.match(logsPage, /sorenessState\.error &&/);
assert.match(logsPage, /breathingState\.error &&/);
assert.doesNotMatch(logsPage, /sorenessState\.error \|\| breathingState\.error \?/,
  '單一來源損壞不得隱藏其他正常身體反應');
for (const file of ['side-roll-pose', 'diagonal-slide-setup', 'diagonal-slide-left', 'diagonal-slide-right', 'wall-kneel-setup', 'wall-kneel-hinge', 'supine-breath-pose', 'seated-breath-pose', 'supine-9090-supported-pose', 'supine-9090-hip-lift-pose']) {
  for (const extension of ['png', 'webp']) assert.equal(fs.existsSync(`public/breathing/assets/exercises/${file}.${extension}`), true, `${file}.${extension}`);
}

// #526 is a single finite, guide-only posture entry. Original source
// setup/hinge bytes, session diagram and picker setup remain unchanged.
for(const [name,sha] of [['wall-kneel-setup.webp','0de153cdb08c65fdded90e8882c3c331e8c4abc5ab19a7efef92a9fbaada7bc2'],['wall-kneel-hinge.webp','e9772a2c7731869a0a08c2f7e52bc5123e12998352c0d25d25f6403a50eaff44']]){
  assert.equal(createHash('sha256').update(fs.readFileSync('public/breathing/assets/exercises/'+name)).digest('hex'),sha);
}
assert.match(app,/frameMedia\(f,context==='guide'&&\(i===0\|\|moves\[index\]\.id==='wall-breath'&&i===1\)\)/);
assert.match(app,/function pickerDetailImage\(i\)\{\s*const f=illustrations\[i\]\.frames\[0\]/);
assert.doesNotMatch(app,/data-wall-breath-toggle|data-wall-breath-restore/);
const guideMotion=fs.readFileSync('public/breathing/figure-motion.js','utf8');
assert.match(guideMotion,/['"]wall-kneel-hinge\.webp['"]:\{finite:true\}/);
assert.match(guideMotion,/if\(frame===48\)\{[\s\S]*?c\.finished=true;c\.held=true;clear\(\);state\('held'\);release\(c\)/);
const storage = await load('src/services/breathingLogStorage.ts');
const data = new Map();
globalThis.window = { localStorage: { getItem: key => data.get(key) ?? null } };
const valid = { id: 'session-1', version: 2, kind: 'practice', mode: 'single', date: '2026-11-30', endedAt: '2026-11-30T08:00:00.000Z', painBefore: 1, painAfter: 2, queue: [{ move: 4, side: '自己配速', target: null }] };
assert.deepEqual(storage.readBreathingLogs(), { logs: [] });
data.set(storage.BREATHING_LOGS_KEY, JSON.stringify([valid]));
assert.deepEqual(storage.readBreathingLogs(), { logs: [valid] });
assert.equal(storage.breathingLogTitle(valid, 'zh-TW'), '坐姿橫膈膜呼吸');
const rest = { ...valid, id: 'rest-1', kind: 'rest', painBefore: null };
data.set(storage.BREATHING_LOGS_KEY, JSON.stringify([valid, rest]));
assert.deepEqual(storage.readBreathingLogs(), { logs: [valid, rest] }, 'writer 合法的未填開始疼痛休息紀錄必須可讀');
assert.match(app, /latest\.length>=MAX_BREATHING_LOGS/);
data.set(storage.BREATHING_LOGS_KEY, JSON.stringify(Array.from({ length: storage.MAX_BREATHING_LOGS + 1 }, (_, index) => ({ ...valid, id: `session-${index}` }))));
assert.deepEqual(storage.readBreathingLogs(), { logs: [], error: 'corrupt' }, 'reader 與 writer 共用明確容量上限');
for (const invalid of ['bad', JSON.stringify([{ ...valid, painAfter: 11 }]), JSON.stringify([valid, valid]), JSON.stringify([{ ...valid, queue: [{ move: 7, side: '', target: null }] }])]) {
  data.set(storage.BREATHING_LOGS_KEY, invalid);
  assert.deepEqual(storage.readBreathingLogs(), { logs: [], error: 'corrupt' });
}

console.log('呼吸整合回歸通過：七個 stable ID、安全門檻、20 組本機圖檔、主站返回、身體反應連結與安全讀取。');

assert.match(app, /alignedPosturePicker=!imagePicker&&pickerMode!=='original-icons'/);
assert.match(app, /alignedPosturePicker\?' aligned-postures'/);

assert.doesNotMatch(app, /觀看 CYFIT 來源影片|CYFIT 兆佑原影片/);
const guideSourceFooter = app.slice(app.indexOf('function guideSources'), app.indexOf('function week'));
assert.deepEqual([...guideSourceFooter.matchAll(/<a [^>]+>([^<]+)<\/a>/g)].map(match => match[1]), [
  '側躺前後滾動／四足跪對側滑動／跪姿推牆呼吸', '一般仰躺呼吸', '腹式呼吸（補充）',
  '90/90 支撐式呼吸', '90/90 骨盆抬升式呼吸', '坐姿橫膈膜呼吸',
]);

assert.match(app, /function guideReferences\(m,index\)/);
assert.equal((app.match(/\$\{guideReferences\(m,i\)\}/g) ?? []).length, 2);

assert.match(app, /kind:'一分鐘跟練',id:'5OUMtx7jevA',start:158/);
assert.doesNotMatch(app, /原有參考/);

assert.doesNotMatch(app, /原影片|原有參考/);
assert.match(app, /data-video="\$\{index\}">▶ \$\{m.name\}/);

assert.doesNotMatch(app, /不需播放影片/);
assert.match(app, /<div class="diagram-heading"><h3>分步圖解<\/h3><\/div>/);


const guardSource = app.slice(app.indexOf('function draftIntent('), app.indexOf('const supineVariants'));
const binding = vm.createContext({
  draft: null, plannedMove: 4, preflightDraftIntent: null, before: 0, flags: false, fit: true,
  queueForRecord: record => record.queue, withSessionLock: callback => callback(),
  nav: view => { binding.view = view; }, notify: message => { binding.notice = message; },
});
vm.runInContext(guardSource, binding);
const draftA = { id: 'a', startedAt: 'fixture', kind: 'practice', version: 2, index: 0, painBefore: 0, queue: [{ move: 4, side: '坐姿' }, { move: 2, side: '跪姿' }] };
for (const [shown, current, allow] of [
  [null, null, true], [draftA, { ...draftA, counts: [1, 0] }, true],
  [null, draftA, false], [draftA, null, false], [draftA, { ...draftA, id: 'b' }, false],
  [draftA, { ...draftA, index: 1 }, false],
  [draftA, { ...draftA, queue: [{ move: 2, side: '跪姿' }] }, false],
  [draftA, { ...draftA, painBefore: 2 }, false],
]) {
  Object.assign(binding, { draft: current, plannedMove: 4, before: 0, flags: false, fit: true, view: 'preflight', notice: '', called: 0 });
  const expected = binding.draftIntent(shown);
  binding.withUnchangedDraft(expected, () => { binding.called++; });
  assert.equal(binding.called, Number(allow), 'only the confirmed draft intent may advance');
  assert.equal(binding.draft, current, 'the guard does not mutate the refreshed draft');
  if (!allow) {
    assert.equal(binding.view, 'today');
    assert.deepEqual([binding.before, binding.flags, binding.fit], [null, null, false]);
    assert.ok(binding.notice);
  }
}
for (const action of ['start', 'rest']) assert.match(app, new RegExp("case'" + action + "':withUnchangedDraft\\(preflightDraftIntent"));

assert.match(app.slice(app.indexOf('function history(){'),app.indexOf('function render()')), /observedOn=\$\{encodeURIComponent\(l.date\?\?''\)\}/);
assert.match(logsPage, /observedOn: record.date/);

assert.match(app, /resumeIndex=plannedMove===null&&draft\?queueForRecord\(draft\)\[draft.index\]\?\.move/);

const el = Object.fromEntries(['#pain-before-value', '#gate-message', '#start', '#pain-after-value', '#after-warning', '#save'].map(id => [id, {}]));
const sliderRuntime = vm.createContext({
  $: id => el[id], draft: null, plannedMove: null, preflightDraftIntent: null,
  before: null, flags: null, fit: false, view: 'today',
  draftIntent: () => null, render: () => {}, window: { scrollTo() {} }, main: { focus() {} },
});
for (const [name, next] of [
  ['painSlider', 'redFlags'], ['afterWarning', 'history'], ['gate', 'currentQueue'], ['enterPreflight', 'beginSession'],
]) {
  vm.runInContext(app.slice(app.indexOf(`function ${name}(`), app.indexOf(`function ${next}(`)), sliderRuntime);
}
const sliderCall = source => vm.runInContext(source, sliderRuntime);
sliderCall('enterPreflight(4); gate()');
assert.equal(sliderRuntime.before, 0);
assert.match(sliderCall('preflightPainPicker(before)'), /type="range" min="0" max="10" step="1" value="0"/);
assert.equal(el['#start'].disabled, true, 'untouched 0 does not satisfy flags or posture');
sliderCall('flags=false; gate()');
assert.equal(el['#start'].disabled, true);
sliderCall('fit=true; gate()');
assert.equal(el['#start'].disabled, false);
assert.equal(sliderCall('canStart()'), true);
for (const value of [3, 4, 6, 10, 0, 5, 0]) {
  sliderCall(`updatePreflightPain({ valueAsNumber: ${value}, setAttribute() {} })`);
  assert.equal(sliderCall('canStart()'), value <= 3);
  assert.equal(el['#start'].disabled, value > 3);
  assert.match(el['#pain-before-value'].textContent, new RegExp('^' + value + ' 分'));
  if (value >= 6) assert.match(el['#gate-message'].className, /blocked/);
}
sliderCall('flags=true; gate()');
assert.equal(sliderCall('canStart()'), false);
assert.equal(el['#start'].disabled, true);
sliderCall('enterPreflight(4)');
assert.deepEqual([sliderRuntime.before, sliderRuntime.flags, sliderRuntime.fit], [0, null, false]);
sliderCall("draft={kind:'practice',painBefore:1}; enterPreflight(); flags=false; fit=true; gate()");
assert.equal(sliderRuntime.before, 0);
assert.match(sliderCall('preflightPainPicker(before)'), /value="0"/);
assert.doesNotMatch(sliderCall('preflightPainPicker(before)'), /<button/);
assert.equal(sliderCall('canStart()'), true, 'visible default zero requires no separate confirmation after flags and posture');
sliderCall('updatePreflightPain({ valueAsNumber: 2, setAttribute() {} })');
assert.equal(sliderCall('canStart()'), false, 'higher pain still blocks resume');
sliderCall('updatePreflightPain({ valueAsNumber: 0, setAttribute() {} })');
assert.equal(sliderCall('canStart()'), true);
console.log('呼吸開始前滑桿：預設 0、必要確認、疼痛界線、警訊、重新進入與續練防護通過。');

assert.match(app, /session.stopReason=reason;after=0;persistDraft\(\)/);
sliderCall("view='finish'; session={painBefore:1}; after=0; afterWarning()");
assert.match(sliderCall("painSlider('after',after)"), /0 分｜完全不痛/);
assert.equal(el['#save'].disabled,false,'visibly default zero can be saved without a second input');
for(const value of [0,4,6,10]){
  sliderCall(`updatePainSlider({valueAsNumber:${value},setAttribute(){}},'after')`);
  assert.equal(sliderRuntime.after,value);
  assert.equal(el['#save'].disabled,false);
  assert.equal(Boolean(el['#after-warning'].textContent),value>1);
}
assert.match(app,/painSlider\('after',after\)/);
assert.match(app,/painPicker\('symptom',null\)/);
console.log('呼吸結束後滑桿：可見預設 0、警示、高分與儲存動作通過。');

// CROSS-05 / CONSIST-02..04: trust only the actual destination build.
const guideSource = app.slice(app.indexOf('const relatedGuideAvailable'), app.indexOf('let navTrigger'));
const resultOf = value => ({ ok: true, text: async () => value });
const marker = value => `<meta name="rehab-breathing-related" content="${value}">`;
function exerciseGuide(replies, home = '/') {
  let heading, requests = 0;
  const context = vm.createContext({
    rehabHome: { getAttribute: () => home },
    main: { querySelector: () => heading },
    document: { createElement: () => ({}) },
    DOMParser: class {
      parseFromString(html, type) {
        assert.equal(type, 'text/html');
        return { querySelector(selector) {
          assert.equal(selector, 'meta[name="rehab-breathing-related"]');
          const matches = html.match(/<meta name="rehab-breathing-related" content="([^"]+)">/);
          return matches ? { getAttribute: () => matches[1] } : null;
        } };
      }
    },
    fetch: async (path, options) => {
      assert.equal(path, '/breathing-related');
      assert.equal(options.cache, 'no-store');
      assert(requests < replies.length, 'Unexpected duplicate request');
      return replies[requests++]();
    },
  });
  vm.runInContext(guideSource, context);
  return {
    visit() {
      if (heading) heading.isConnected = false;
      const shown = [];
      heading = { isConnected: true, append: link => shown.push(link.href) };
      return Promise.resolve(vm.runInContext('mountRelatedGuideLink()', context)).then(() => shown);
    },
    requests: () => requests,
  };
}
const tagged = () => resultOf(marker('available'));
for (const nonAvailable of [
  () => ({ ok: false, status: 503 }),
  () => { throw new Error('offline'); },
  () => ({ ok: true, text: async () => { throw new Error('interrupted body'); } }),
  () => ({ ...resultOf(marker('available')), redirected: true }),
  () => resultOf('{}'),
  () => resultOf('<html>old release has no marker</html>'),
  () => resultOf(marker('empty')),
  () => resultOf(marker('unknown')),
]) {
  const g = exerciseGuide([nonAvailable, tagged]);
  assert.deepEqual(await g.visit(), []);
  assert.equal(g.requests(), 1, 'No immediate background retry');
  assert.deepEqual(await g.visit(), ['/breathing-related']);
  assert.equal(g.requests(), 2, 'Retry or refresh only on the next visit');
}
const newerEmpty = exerciseGuide([tagged, () => resultOf(marker('empty'))]);
assert.deepEqual(await newerEmpty.visit(), ['/breathing-related']);
assert.deepEqual(await newerEmpty.visit(), [], 'An old positive result cannot persist across visits');
const detachedGuide = exerciseGuide([tagged]);
const staleVisit = detachedGuide.visit();
assert.deepEqual(await detachedGuide.visit(), ['/breathing-related']);
assert.deepEqual(await staleVisit, [], 'A detached heading does not receive an outdated result');
assert.equal(detachedGuide.requests(), 1, 'Concurrent visits share a request');
const standaloneGuide = exerciseGuide([], 'https://rehab-workout.vercel.app/');
assert.deepEqual(await standaloneGuide.visit(), []);
assert.equal(standaloneGuide.requests(), 0);
console.log('Cross-entry recovery Pass: destination marker, old/empty versions, retry and dedup, no standalone request.');
