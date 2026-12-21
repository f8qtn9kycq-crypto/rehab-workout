import assert from 'node:assert/strict';
import { build } from 'vite';

const result = await build({ configFile: false, logLevel: 'silent', build: { write: false, lib: {
  entry: { quick: 'src/utils/exerciseQuickRecording.ts', persistence: 'src/services/manualWorkoutDraftStorage.ts' }, formats: ['es'],
} } });
const chunks = (Array.isArray(result) ? result[0] : result).output;
const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
const { join } = await import('node:path');
const { pathToFileURL } = await import('node:url');
const temp = mkdtempSync(join(process.cwd(), '.quick-contract-'));
try {
  chunks.forEach(c => { if (c.type === 'chunk') writeFileSync(join(temp, c.fileName), c.code); });
  const read = name => import(pathToFileURL(join(temp, chunks.find(c => c.type === 'chunk' && c.name === name).fileName)));
  const { buildExerciseQuickDraft } = await read('quick');
  const api = await read('persistence');
  const key = 'rehab.manualWorkouts.v1';
  const store = new Map(), calls = [];
  let pending = Promise.resolve(), fail;
  Object.defineProperty(globalThis, 'navigator', { configurable: true,
    value: { locks: { request(name, task) { calls.push(name); const next = pending.then(task); pending = next.catch(() => {}); return next; } } } });
  globalThis.window = { localStorage: { getItem: k => store.get(k) ?? null, setItem(k, value) {
    if (fail === k) throw new Error('synthetic quota');
    store.set(k, value);
  } } };
  const now = new Date(), date = now.toLocaleDateString('en-CA'), createdAt = now.toISOString();
  const old = { id: 'synthetic-legacy', date, createdAt, exercises: [{ name: '舊側蹲', exerciseId: 'catalog-side-squat', equipment: '', sets: [{ reps: 15 }] }] };
  store.set(key, JSON.stringify([old]));
  const identity = { id: 'synthetic-quick', date, createdAt };
  const buildDraft = rows => buildExerciseQuickDraft(identity, 'catalog-side-squat', '側蹲', rows);
  for (const bad of [[], [{ reps: 0 }], [{ reps: 1.2 }], [{ reps: 1001 }], [{ reps: 5, equipmentId: 'unknown-equipment' }], [{ reps: 5, weightKg: -1 }]]) {
    assert.equal(buildDraft(bad), null);
  }
  const draft = buildDraft([{ reps: 5, equipmentId: 'bodyweight' }, { reps: 7, equipmentId: 'chair', grip: 'demo', weightKg: 0 }]);
  assert(draft);
  assert.equal(store.has(api.MANUAL_DRAFT_KEY), false, 'previewing the draft does not write');
  fail = key;
  assert.equal(await api.persistManualDraft(draft), 'write-failed');
  assert.deepEqual(JSON.parse(store.get(key)), [old]);
  fail = undefined;
  assert.equal(await api.persistManualDraft(draft), 'ok', 'retry, same stable identity');
  assert.equal(await api.persistManualDraft(draft), 'ok', 'same identity cannot create a second row');
  const [created, older] = JSON.parse(store.get(key));
  assert.deepEqual(older, old);
  assert.equal(created.exercises[0].repBasis, 'per-side');
  assert.deepEqual(created.exercises[0].sets.map(row => row.reps), [5, 7]);
  assert.deepEqual(created.exercises[0].sets.map(row => row.equipmentId), ['bodyweight', 'chair']);
  assert.equal(created.exercises[0].sets[1].grip, 'demo');
  assert.equal(JSON.parse(store.get(key)).length, 2);
  const pullUpIdentity = { id: 'synthetic-pull-up', date, createdAt };
  const pullUp = rows => buildExerciseQuickDraft(pullUpIdentity, 'catalog-pull-up', '引體向上', rows);
  const before = store.get(key);
  assert.equal(buildExerciseQuickDraft(pullUpIdentity, 'catalog-dip', '雙槓撐體', [{ reps: 8 }]), null, 'other IDs cannot opt in');
  for (const rows of [[], [{ reps: 0 }], [{ reps: 1.2 }], [{ reps: 1001 }], [{ reps: 5, weightKg: -1 }]]) assert.equal(pullUp(rows), null);
  const pullUpDraft = pullUp([{ reps: 6, equipmentId: 'bodyweight', grip: ' overhand ' }, { reps: 4, weightKg: 2.5 }]);
  assert(pullUpDraft);
  assert.equal(store.get(key), before, 'building a draft does not write history');
  assert.equal(api.readManualDrafts().drafts.some(d => d.id === pullUpIdentity.id), false);
  assert.equal(pullUpDraft.exercises[0].doseMode, 'reps');
  assert.equal(Object.hasOwn(pullUpDraft.exercises[0], 'repBasis'), false);
  fail = key;
  assert.equal(await api.persistManualDraft(pullUpDraft), 'write-failed');
  assert.equal(store.get(key), before, 'failed save leaves other and older records byte-identical');
  assert(api.readManualDrafts().drafts.find(d => d.id === pullUpIdentity.id && d.exercises[0].exerciseId === 'catalog-pull-up'), 'full form can recover the stable draft');
  fail = undefined;
  assert.deepEqual(await Promise.all([api.persistManualDraft(pullUpDraft), api.persistManualDraft(pullUpDraft)]), ['ok', 'ok']);
  const [pullUpRecord, ...unchanged] = JSON.parse(store.get(key));
  assert.deepEqual(unchanged, JSON.parse(before));
  assert.equal(pullUpRecord.id, pullUpIdentity.id);
  assert.equal(pullUpRecord.exercises[0].exerciseId, 'catalog-pull-up');
  assert.equal(Object.hasOwn(pullUpRecord.exercises[0], 'repBasis'), false);
  const savedSets = pullUpRecord.exercises[0].sets;
  assert.deepEqual(savedSets.map(set => set.reps), [6, 4]);
  assert.equal(savedSets[0].equipmentId, 'bodyweight');
  assert.equal(savedSets[0].grip, 'overhand');
  assert.equal(savedSets[1].weightKg, 2.5);
  const stableDrafts = store.get(api.MANUAL_DRAFT_KEY);
  store.set(key, '{unknown:broken');
  assert.equal(await api.persistManualDraft(pullUpDraft), 'corrupt');
  assert.equal(store.get(key), '{unknown:broken');
  assert.equal(store.get(api.MANUAL_DRAFT_KEY), stableDrafts);
  assert(calls.every(lockName => lockName === 'rehab.manualWorkout.write'));
  console.log('Quick record contract passed: pull-up reps without a per-side marker, side squat unchanged, existing lock, quota/retry/duplicate recovery and untouched legacy/corrupt data.');
} finally { rmSync(temp, { recursive: true, force: true }); }
