import assert from 'node:assert/strict';
import fs from 'node:fs';
import { build } from 'vite';

async function load(entry) {
  const result = await build({ configFile: false, logLevel: 'silent', build: { lib: { entry, formats: ['es'] }, minify: false, rollupOptions: { output: { inlineDynamicImports: true } }, write: false } });
  const output = Array.isArray(result) ? result[0].output : result.output;
  return import(`data:text/javascript;base64,${Buffer.from(output.find(item => item.type === 'chunk').code).toString('base64')}`);
}

const app = fs.readFileSync('public/breathing/app.js', 'utf8');
const html = fs.readFileSync('public/breathing/index.html', 'utf8');
const expectedIds = ['side-roll', 'diagonal-slide', 'wall-breath', 'supine-breath', 'seated-breath', 'supine-9090-supported', 'supine-9090-hip-lift'];
for (const id of expectedIds) assert.match(app, new RegExp(`id:'${id}'`), `保留 stable ID ${id}`);
assert.match(app, /before!==null&&before<=3&&flags===false&&fit/);
assert.match(app, /symptomPain>3\|\|symptomPain>session\.painBefore/);
assert.match(app, /linkedRecordId=\$\{encodeURIComponent\(`breathing:\$\{l\.id\}`\)\}/);
assert.match(app, /補記身體反應的精確位置/);
assert.match(html, /href="\/">返回復健主站<\/a>/);
assert.match(html, /七種手機友善/);
for (const file of ['side-roll-pose', 'diagonal-slide-setup', 'diagonal-slide-left', 'diagonal-slide-right', 'wall-kneel-setup', 'wall-kneel-hinge', 'supine-breath-pose', 'seated-breath-pose', 'supine-9090-supported-pose', 'supine-9090-hip-lift-pose']) {
  for (const extension of ['png', 'webp']) assert.equal(fs.existsSync(`public/breathing/assets/exercises/${file}.${extension}`), true, `${file}.${extension}`);
}

const storage = await load('src/services/breathingLogStorage.ts');
const data = new Map();
globalThis.window = { localStorage: { getItem: key => data.get(key) ?? null } };
const valid = { id: 'session-1', version: 2, kind: 'practice', mode: 'single', date: '2026-11-30', endedAt: '2026-11-30T08:00:00.000Z', painBefore: 1, painAfter: 2, queue: [{ move: 4, side: '自己配速', target: null }] };
assert.deepEqual(storage.readBreathingLogs(), { logs: [] });
data.set(storage.BREATHING_LOGS_KEY, JSON.stringify([valid]));
assert.deepEqual(storage.readBreathingLogs(), { logs: [valid] });
assert.equal(storage.breathingLogTitle(valid, 'zh-TW'), '坐姿橫膈膜呼吸');
for (const invalid of ['bad', JSON.stringify([{ ...valid, painAfter: 11 }]), JSON.stringify([valid, valid]), JSON.stringify([{ ...valid, queue: [{ move: 7, side: '', target: null }] }])]) {
  data.set(storage.BREATHING_LOGS_KEY, invalid);
  assert.deepEqual(storage.readBreathingLogs(), { logs: [], error: 'corrupt' });
}

console.log('呼吸整合回歸通過：七個 stable ID、安全門檻、20 組本機圖檔、主站返回、身體反應連結與安全讀取。');
