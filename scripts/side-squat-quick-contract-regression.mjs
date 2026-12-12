import assert from 'node:assert/strict';
import { build } from 'vite';

const result = await build({ configFile: false, logLevel: 'silent', build: { write: false, lib: {
  entry: { quick: 'src/utils/sideSquatQuickRecording.ts', persistence: 'src/services/manualWorkoutDraftStorage.ts' }, formats: ['es'],
} } });
const chunks = (Array.isArray(result) ? result[0] : result).output;
const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
const { join } = await import('node:path');
const { pathToFileURL } = await import('node:url');
const temp = mkdtempSync(join(process.cwd(), '.quick-contract-'));
try {
  chunks.forEach(c => { if (c.type === 'chunk') writeFileSync(join(temp, c.fileName), c.code); });
  const read = name => import(pathToFileURL(join(temp, chunks.find(c => c.type === 'chunk' && c.name === name).fileName)));
  const { buildSideSquatQuickDraft } = await read('quick');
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
  const buildDraft = rows => buildSideSquatQuickDraft(identity, '側蹲', rows);
  for (const bad of [[], [{ repsPerSide: 0 }], [{ repsPerSide: 1.2 }], [{ repsPerSide: 1001 }], [{ repsPerSide: 5, equipmentId: 'unknown-equipment' }], [{ repsPerSide: 5, weightKg: -1 }]]) {
    assert.equal(buildDraft(bad), null);
  }
  const draft = buildDraft([{ repsPerSide: 5, equipmentId: 'bodyweight' }, { repsPerSide: 7, equipmentId: 'chair', grip: 'demo', weightKg: 0 }]);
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
  assert(calls.every(lockName => lockName === 'rehab.manualWorkout.write'));
  console.log('Side squat candidate: validated per-side dose, no pre-save writes, existing lock, idempotent quota retry and unchanged legacy record.');
} finally { rmSync(temp, { recursive: true, force: true }); }
