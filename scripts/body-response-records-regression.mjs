import assert from 'node:assert/strict';
import { build } from 'vite';

const result = await build({
  configFile: false, logLevel: 'silent',
  build: { lib: { entry: 'src/utils/bodyResponseRecords.ts', formats: ['es'] }, minify: false, write: false },
});
const output = Array.isArray(result) ? result[0].output : result.output;
const code = output.find(item => item.type === 'chunk').code;
// 即使呼叫端沒有瀏覽器環境，adapter 也能直接執行。
const { buildBodyResponseRecords } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
const soreness = { id: 's1', date: '2026-11-29', createdAt: '2026-11-30T01:00:00Z', regions: [{ regionId: 'jLumbar', tissue: 'joint', severity: 2, symptoms: ['sore'], view: 'B', side: 'center' }] };
const log = { id: 't1', date: '2026-11-29T12:00:00', completedAt: '2026-11-29T04:00:00Z', painAfter: 0, bodyArea: 'hip', exerciseTitle: 'Sit to stand' };
const exercise = { name: 'Squat', equipment: '', sets: [{ reps: 8 }], painAfter: 3, bodyArea: 'knee' };
const workout = { id: 'm1', date: '2026-11-29', createdAt: '2026-11-29T05:00:00Z', exercises: [exercise, { ...exercise }, { name: '未填', equipment: '', sets: [{ reps: 8 }] }] };
const breathing = { id: 'b1', kind: 'practice', mode: 'single', date: '2026-11-29', endedAt: '2026-11-29T06:00:00Z', painAfter: 1, queue: [{ move: 4, side: '自己配速', target: null }] };

function freeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}
const inputs = freeze([[soreness], [log], [workout], [breathing]]);
const snapshot = JSON.stringify(inputs);
const records = buildBodyResponseRecords(...inputs);
assert.deepEqual(records.map(record => record.id), ['soreness:s1', 'breathing:b1', 'manual:m1:0', 'manual:m1:1', 'training:t1']);
assert.equal(records.find(record => record.source === 'soreness').entry, soreness, '詳細來源完整保留');
assert.equal(records.find(record => record.source === 'training').log, log, '引導訓練來源完整保留');
assert.equal(records.find(record => record.source === 'training').painAfter, 0, '明確零分不能遺漏');
assert.equal(records.find(record => record.source === 'manual').exercise, exercise, '手動來源與 exercise 快照保留');
assert.equal(records.filter(record => record.source === 'manual').length, 2, '只映射有 painAfter 的 exercise，相同內容的不同位置保留');
assert.equal(records.find(record => record.source === 'breathing').log, breathing, '呼吸來源完整保留');
assert.equal(JSON.stringify(inputs), snapshot, '輸入包含巢狀資料不變');
assert.deepEqual(buildBodyResponseRecords([], [], [], []), []);

for (const linkedRecordId of ['training:t1', 'manual:m1:0']) {
  const linked = buildBodyResponseRecords([{ ...soreness, context: { source: 'guided-training', linkedRecordId } }], [log], [workout]);
  assert.equal(linked.some(record => record.id === linkedRecordId), false, '詳細已連結紀錄取代對應粗略紀錄');
  assert.equal(linked.filter(record => record.source === 'soreness').length, 1);
  assert.equal(linked.length, 3);
}
assert.equal(buildBodyResponseRecords([{ ...soreness, linkedRecordId: 'breathing:b1' }], [log], [workout], [breathing]).some(record => record.id === 'breathing:b1'), false, '呼吸詳細位置取代粗略疼痛列');
assert.equal(buildBodyResponseRecords([{ ...soreness, linkedRecordId: 'training:t1' }], [log], [workout], [breathing]).length, 4, '直接連結欄位也相容');
assert.equal(buildBodyResponseRecords([{ ...soreness, linkedRecordId: 't1' }], [log], [workout], [breathing]).length, 5, '未使用完整來源 ID 不可猜測連結');
assert.equal(buildBodyResponseRecords([{ ...soreness, linkedRecordId: 'manual:missing:0' }], [log], [workout], [breathing]).length, 5, '不存在的連結不影響其他紀錄');
assert.equal(buildBodyResponseRecords([soreness, { ...soreness, id: 's2' }], [log, { ...log, id: 't2' }], [workout, { ...workout, id: 'm2' }]).length, 8, '相同內容但不同 ID 不按日期或分數合併');
const ordered = buildBodyResponseRecords([
  { ...soreness, id: 'old-observation', date: '2026-11-28', createdAt: '2026-12-01T00:00:00Z' },
  { ...soreness, id: 'new-observation', date: '2026-11-30', createdAt: '2026-11-30T00:00:00Z' },
  { ...soreness, id: 'later-created', date: '2026-11-30', createdAt: '2026-11-30T01:00:00+00:00' },
], [], []);
assert.deepEqual(ordered.map(record => record.id), ['soreness:later-created', 'soreness:new-observation', 'soreness:old-observation'], '觀察日期優先，再比較建立時間而非時區字串');
assert.equal(buildBodyResponseRecords([], [{ ...log, painAfter: undefined }, { ...log, painAfter: NaN }], []).length, 0, '不製造缺少分數的粗略紀錄');
console.log('身體反應呈現模型回歸通過：四來源、精準連結去重、獨立 ID、日期排序、零分與輸入不變。');
