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
  assert.equal(buildExerciseQuickDraft(pullUpIdentity, 'catalog-rear-foot-elevated-split-squat', '後腳抬高蹲', [{ reps: 8 }]), null, 'other IDs cannot opt in');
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
  const shoulderPressIdentity = { id: 'synthetic-shoulder-press', date, createdAt };
  const shoulderPress = rows => buildExerciseQuickDraft(shoulderPressIdentity, 'catalog-shoulder-press', '槓鈴肩推', rows);
  for (const weightKg of [-1, 1000.1, NaN]) assert.equal(shoulderPress([{ reps: 6, weightKg }]), null);
  const prior = store.get(key);
  const weightedDraft = shoulderPress([{ reps: 6 }, { reps: 5, weightKg: 0 },
    { reps: 4, weightKg: 12.5, equipmentId: 'barbell', grip: ' overhand ' }]);
  assert(weightedDraft);
  assert.equal(store.get(key), prior, 'unfinished weighted form does not write');
  assert.equal(weightedDraft.exercises[0].doseMode, 'reps');
  assert.equal(Object.hasOwn(weightedDraft.exercises[0], 'repBasis'), false);
  fail = key;
  assert.equal(await api.persistManualDraft(weightedDraft), 'write-failed');
  assert.equal(store.get(key), prior);
  const savedWeightedDraft = api.readManualDrafts().drafts.find(d => d.id === shoulderPressIdentity.id);
  assert.equal(savedWeightedDraft.exercises[0].exerciseId, 'catalog-shoulder-press', 'failed save is recoverable in full form');
  fail = undefined;
  assert.deepEqual(await Promise.all([api.persistManualDraft(weightedDraft), api.persistManualDraft(weightedDraft)]), ['ok', 'ok']);
  const [weightedRecord, ...unchangedOnWeightedSave] = JSON.parse(store.get(key));
  assert.deepEqual(unchangedOnWeightedSave, JSON.parse(prior));
  const weightedExercise = weightedRecord.exercises[0];
  assert.equal(weightedExercise.exerciseId, 'catalog-shoulder-press');
  assert.equal(Object.hasOwn(weightedExercise, 'repBasis'), false);
  assert.deepEqual(weightedExercise.sets.map(set => set.reps), [6, 5, 4]);
  assert.equal(Object.hasOwn(weightedExercise.sets[0], 'weightKg'), false, 'blank is not zero');
  assert.equal(Object.hasOwn(weightedExercise.sets[0], 'equipmentId'), false, 'default full form equipment is not inferred as recorded');
  assert.equal(weightedExercise.sets[1].weightKg, 0, 'explicit zero remains zero');
  assert.equal(weightedExercise.sets[2].weightKg, 12.5);
  assert.equal(weightedExercise.sets[2].equipmentId, 'barbell');
  assert.equal(weightedExercise.sets[2].grip, 'overhand');
  const holdIdentity = { id: 'synthetic-static-hold', date, createdAt };
  const hold = rows => buildExerciseQuickDraft(holdIdentity, 'neck-wall-posture', '貼牆站立姿勢矯正', rows);
  for (const rows of [[], [{}], [{ reps: 4 }], [{ durationSeconds: 4 }], [{ holdSeconds: 4, reps: 1 }],
    [{ holdSeconds: 4, weightKg: 2.5 }, { holdSeconds: 4, durationSeconds: 4 }], ...[0, -1, 1.5, 86401, NaN, Infinity].map(holdSeconds => [{ holdSeconds }])]) {
    assert.equal(hold(rows), null, 'missing, out-of-range, fractional and alternate dose modes are rejected');
  }
  assert.equal(pullUp([{ holdSeconds: 4 }]), null);
  assert(hold([{ holdSeconds: 1 }, { holdSeconds: 86400 }]), 'existing inclusive integer limits');
  const beforeHold = store.get(key);
  const heldDraft = hold([{ holdSeconds: 13 }, { holdSeconds: 13 }]);
  assert(heldDraft);
  assert.equal(store.get(key), beforeHold);
  assert.equal(heldDraft.exercises[0].doseMode, 'holdSeconds');
  fail = key;
  assert.equal(await api.persistManualDraft(heldDraft), 'write-failed');
  assert.equal(store.get(key), beforeHold, 'quota failure never changes existing record bytes');
  const recoveredHold = api.readManualDrafts().drafts.find(d => d.id === holdIdentity.id);
  assert.equal(recoveredHold.exercises[0].doseMode, 'holdSeconds');
  assert.deepEqual(recoveredHold.exercises[0].sets.map(set => set.holdSeconds), [13, 13]);
  fail = undefined;
  assert.deepEqual(await Promise.all([api.persistManualDraft(heldDraft), api.persistManualDraft(heldDraft)]), ['ok', 'ok']);
  const [holdRecord, ...unchangedOnHoldSave] = JSON.parse(store.get(key));
  assert.equal(holdRecord.id, holdIdentity.id);
  assert.deepEqual(unchangedOnHoldSave, JSON.parse(beforeHold));
  const heldExercise = holdRecord.exercises[0];
  assert.equal(heldExercise.exerciseId, 'neck-wall-posture');
  assert.equal(Object.hasOwn(heldExercise, 'repBasis'), false);
  assert.deepEqual(heldExercise.sets, [{ holdSeconds: 13, equipment: '' }, { holdSeconds: 13, equipment: '' }]);
  const dipIdentity = { id: 'synthetic-dip', date, createdAt };
  const dip = rows => buildExerciseQuickDraft(dipIdentity, 'catalog-dip', '雙槓撐體', rows);
  for (const rows of [[], [{}], [{ reps: 0 }], [{ reps: 1.5 }], [{ reps: 1001 }], [{ holdSeconds: 4 }], [{ durationSeconds: 4 }]]) {
    assert.equal(dip(rows), null);
  }
  const dipDraft = dip([{ reps: 7 }, { reps: 5, equipmentId: 'bodyweight', grip: ' demo ', weightKg: 0 }]);
  assert(dipDraft);
  const beforeDip = store.get(key);
  assert.equal(dipDraft.exercises[0].doseMode, 'reps');
  fail = key;
  assert.equal(await api.persistManualDraft(dipDraft), 'write-failed');
  assert.equal(store.get(key), beforeDip);
  assert.equal(api.readManualDrafts().drafts.find(d => d.id === dipIdentity.id).exercises[0].exerciseId, 'catalog-dip');
  fail = undefined;
  assert.deepEqual(await Promise.all([api.persistManualDraft(dipDraft), api.persistManualDraft(dipDraft)]), ['ok', 'ok']);
  const [dipRecord, ...unchangedOnDipSave] = JSON.parse(store.get(key));
  assert.deepEqual(unchangedOnDipSave, JSON.parse(beforeDip));
  assert.equal(dipRecord.id, dipIdentity.id);
  const dipExercise = dipRecord.exercises[0];
  assert.equal(dipExercise.exerciseId, 'catalog-dip');
  assert.equal(Object.hasOwn(dipExercise, 'repBasis'), false);
  assert.deepEqual(dipExercise.sets, [{ reps: 7, equipment: '' }, { reps: 5, equipmentId: 'bodyweight', grip: 'demo', weightKg: 0 }]);
  const rowIdentity = { id: 'synthetic-seated-row', date, createdAt };
  const seatedRow = rows => buildExerciseQuickDraft(rowIdentity, 'catalog-seated-row', '機械坐姿划船', rows);
  const beforeRow = store.get(key);
  for (const rows of [[], [{}], [{ reps: 0 }], [{ reps: 1.2 }], [{ reps: 1001 }], [{ reps: 6, holdSeconds: 10 }],
    [{ durationSeconds: 10 }], [{ reps: 6, durationSeconds: 10 }], [{ reps: 6, equipmentId: 'unknown' }],
    ...[-1, 1000.1, NaN, Infinity].map(weightKg => [{ reps: 6, weightKg }])]) {
    assert.equal(seatedRow(rows), null, 'reject invalid or alternative dose modes for bilateral machine row');
  }
  const machineDraft = seatedRow([{ reps: 6 }, { reps: 5, weightKg: 0 },
    { reps: 4, weightKg: 12.5, equipmentId: 'machine', grip: ' neutral handle ' }]);
  assert(machineDraft);
  assert.equal(store.get(key), beforeRow);
  assert.equal(machineDraft.exercises[0].doseMode, 'reps');
  assert.equal(Object.hasOwn(machineDraft.exercises[0], 'repBasis'), false);
  fail = key;
  assert.equal(await api.persistManualDraft(machineDraft), 'write-failed');
  assert.equal(store.get(key), beforeRow);
  const recoveredRow = api.readManualDrafts().drafts.find(d => d.id === rowIdentity.id);
  assert.equal(recoveredRow.exercises[0].exerciseId, 'catalog-seated-row');
  assert.equal(recoveredRow.exercises[0].doseMode, 'reps');
  fail = undefined;
  assert.deepEqual(await Promise.all([api.persistManualDraft(machineDraft), api.persistManualDraft(machineDraft)]), ['ok', 'ok']);
  const [rowRecord, ...unchangedOnRowSave] = JSON.parse(store.get(key));
  assert.equal(rowRecord.id, rowIdentity.id);
  assert.deepEqual(unchangedOnRowSave, JSON.parse(beforeRow), 'older rows, including previous quick modes, stay unchanged');
  const rowExercise = rowRecord.exercises[0];
  assert.equal(rowExercise.exerciseId, 'catalog-seated-row');
  assert.equal(Object.hasOwn(rowExercise, 'repBasis'), false);
  assert.deepEqual(rowExercise.sets.map(row => row.reps), [6, 5, 4]);
  assert.equal(Object.hasOwn(rowExercise.sets[0], 'weightKg'), false);
  assert.equal(Object.hasOwn(rowExercise.sets[0], 'equipmentId'), false, 'required machine is a fallback form default, not a recorded value');
  assert.equal(rowExercise.sets[1].weightKg, 0);
  assert.equal(rowExercise.sets[2].weightKg, 12.5);
  assert.equal(rowExercise.sets[2].equipmentId, 'machine');
  assert.equal(rowExercise.sets[2].grip, 'neutral handle');
  assert(rowExercise.sets.every(row => !Object.hasOwn(row, 'holdSeconds') && !Object.hasOwn(row, 'durationSeconds')));
  const wallSlideIdentity = { id: 'synthetic-wall-slide', date, createdAt };
  const wallSlide = rows => buildExerciseQuickDraft(wallSlideIdentity, 'shoulder-wall-slide', '牆壁滑行', rows);
  const beforeWallSlide = store.get(key);
  for (const rows of [[], [{}], [{ reps: 0 }], [{ reps: 1.2 }], [{ reps: 1001 }], [{ reps: 6, holdSeconds: 10 }],
    [{ durationSeconds: 10 }], [{ reps: 6, durationSeconds: 10 }], [{ reps: 6, equipmentId: 'unknown' }],
    ...[-1, 1000.1, NaN, Infinity].map(weightKg => [{ reps: 6, weightKg }])]) {
    assert.equal(wallSlide(rows), null, 'reject invalid or alternative dose modes for bilateral wall slide');
  }
  const wallSlideDraft = wallSlide([{ reps: 6 }, { reps: 5, weightKg: 0 },
    { reps: 4, weightKg: 12.5, equipmentId: 'wall', grip: ' fixture grip ' }]);
  assert(wallSlideDraft);
  assert.equal(store.get(key), beforeWallSlide);
  assert.equal(wallSlideDraft.exercises[0].doseMode, 'reps');
  assert.equal(Object.hasOwn(wallSlideDraft.exercises[0], 'repBasis'), false);
  fail = key;
  assert.equal(await api.persistManualDraft(wallSlideDraft), 'write-failed');
  assert.equal(store.get(key), beforeWallSlide);
  const recoveredWallSlide = api.readManualDrafts().drafts.find(d => d.id === wallSlideIdentity.id);
  assert.equal(recoveredWallSlide.exercises[0].exerciseId, 'shoulder-wall-slide');
  assert.equal(recoveredWallSlide.exercises[0].doseMode, 'reps');
  fail = undefined;
  assert.deepEqual(await Promise.all([api.persistManualDraft(wallSlideDraft), api.persistManualDraft(wallSlideDraft)]), ['ok', 'ok']);
  const [wallSlideRecord, ...unchangedOnWallSlideSave] = JSON.parse(store.get(key));
  assert.equal(wallSlideRecord.id, wallSlideIdentity.id);
  assert.deepEqual(unchangedOnWallSlideSave, JSON.parse(beforeWallSlide), 'older rows, including previous quick modes, stay unchanged');
  const wallSlideExercise = wallSlideRecord.exercises[0];
  assert.equal(wallSlideExercise.exerciseId, 'shoulder-wall-slide');
  assert.equal(Object.hasOwn(wallSlideExercise, 'repBasis'), false);
  assert.deepEqual(wallSlideExercise.sets.map(row => row.reps), [6, 5, 4]);
  assert.equal(Object.hasOwn(wallSlideExercise.sets[0], 'weightKg'), false);
  assert.equal(Object.hasOwn(wallSlideExercise.sets[0], 'equipmentId'), false, 'required wall is a fallback form default, not a recorded value');
  assert.equal(wallSlideExercise.sets[1].weightKg, 0);
  assert.equal(wallSlideExercise.sets[2].weightKg, 12.5);
  assert.equal(wallSlideExercise.sets[2].equipmentId, 'wall');
  assert.equal(wallSlideExercise.sets[2].grip, 'fixture grip');
  assert(wallSlideExercise.sets.every(row => !Object.hasOwn(row, 'holdSeconds') && !Object.hasOwn(row, 'durationSeconds')));
  for (const [id,title,equipment] of [['catalog-lat-pulldown','滑輪下拉','machine'],['catalog-leg-extension','機械膝伸','machine'],['catalog-bench-press','啞鈴胸推','dumbbell'],['catalog-squat','負重深蹲','barbell'],['shoulder-neck-band-row-low','低位彈力帶划船','resistance_band'],['shoulder-neck-serratus-wall-push','牆面前鋸肌推牆','wall'],['hip-sit-to-stand','坐到站','chair'],['ankle-calf-raise','站姿小腿提踵','chair'],['knee-calf-raise','膝痛友善小腿提踵','chair'],['ankle-seated-soleus-raise','坐姿屈膝提踵','chair']]) {
    const identity = { id: `synthetic-${id}`, date, createdAt };
    const prepare = rows => buildExerciseQuickDraft(identity,id,title,rows);
    const before = store.get(key);
    for (const rows of [[],[{}],[{reps:0}],[{reps:1.2}],[{reps:1001}],[{reps:5,holdSeconds:1}],[{durationSeconds:10}],[{reps:5,durationSeconds:10}],[{reps:5,equipmentId:'unknown'}],...[-1,1000.1,NaN,Infinity].map(weightKg=>[{reps:5,weightKg}])]) assert.equal(prepare(rows),null);
    const draft = prepare([{reps:6},{reps:5,weightKg:0},{reps:4,equipmentId:equipment,grip:' actual setup ',weightKg:12.5}]);
    assert(draft);assert.equal(store.get(key),before);assert.equal(draft.exercises[0].doseMode,'reps');
    fail = key;assert.equal(await api.persistManualDraft(draft),'write-failed');assert.equal(store.get(key),before);
    assert(api.readManualDrafts().drafts.some(d=>d.id===identity.id));
    fail = undefined;assert.deepEqual(await Promise.all([api.persistManualDraft(draft),api.persistManualDraft(draft)]),['ok','ok']);
    const [saved,...older] = JSON.parse(store.get(key)), e = saved.exercises[0];
    assert.equal(saved.id,identity.id);assert.equal(e.exerciseId,id);assert.deepEqual(older,JSON.parse(before));
    assert.equal(Object.hasOwn(e,'repBasis'),false);assert.deepEqual(e.sets.map(set=>set.reps),[6,5,4]);
    assert.equal(Object.hasOwn(e.sets[0],'weightKg'),false);assert.equal(Object.hasOwn(e.sets[0],'equipmentId'),false);assert.equal(Object.hasOwn(e.sets[0],'grip'),false);
    assert.equal(e.sets[1].weightKg,0);assert.equal(e.sets[2].weightKg,12.5);assert.equal(e.sets[2].equipmentId,equipment);assert.equal(e.sets[2].grip,'actual setup');
    assert(e.sets.every(set=>!Object.hasOwn(set,'holdSeconds')&&!Object.hasOwn(set,'durationSeconds')));
  }
  for (const id of ['shoulder-flexion','shoulder-scapular-squeeze','glute-bridge','shoulder-neck-chin-tuck','shoulder-neck-thoracic-extension-chair','knee-wall-squat','hip-clamshell','ankle-soleus-stretch','neck-heat-relax','catalog-prone-ytw']) {
    assert.equal(buildExerciseQuickDraft({id:'out-of-scope',date,createdAt},id,'Not scoped',[{reps:5}]), null, 'longer/side/hold/care/no-dose remains full form');
  }
  const elapsedIdentity = { id: 'synthetic-elapsed', date, createdAt };
  const elapsed = rows => buildExerciseQuickDraft(elapsedIdentity, 'shoulder-standing-arm-swings', '站姿擺臂', rows);
  const beforeElapsed = store.get(key);
  for (const rows of [[], [{}], [{ reps: 10 }], [{ holdSeconds: 30 }], [{ durationSeconds: 30, reps: 10 }],
    [{ durationSeconds: 30, holdSeconds: 30 }], ...[-1,0,1.5,86401,NaN,Infinity].map(durationSeconds=>[{durationSeconds}]),
    [{ durationSeconds: 30, equipmentId: 'bodyweight' }], [{ durationSeconds: 30, equipment: '' }],
    [{ durationSeconds: 30, weightKg: 0 }], [{ durationSeconds: 30, grip: 'x' }]]) assert.equal(elapsed(rows),null);
  const elapsedDraft = elapsed([{durationSeconds:1},{durationSeconds:47},{durationSeconds:86400}]);
  assert(elapsedDraft);
  assert.equal(store.get(key),beforeElapsed);
  assert.equal(elapsedDraft.exercises[0].doseMode,'durationSeconds');
  fail=key; assert.equal(await api.persistManualDraft(elapsedDraft),'write-failed'); assert.equal(store.get(key),beforeElapsed);
  const elapsedRecovery=api.readManualDrafts().drafts.find(d=>d.id===elapsedIdentity.id);
  assert.equal(elapsedRecovery.exercises[0].doseMode,'durationSeconds');
  assert(elapsedRecovery.exercises[0].sets.every(s=>!Object.hasOwn(s,'reps')&&!Object.hasOwn(s,'holdSeconds')));
  fail=undefined; assert.deepEqual(await Promise.all([api.persistManualDraft(elapsedDraft),api.persistManualDraft(elapsedDraft)]),['ok','ok']);
  const [elapsedSaved,...olderElapsed]=JSON.parse(store.get(key));
  assert.equal(elapsedSaved.id,elapsedIdentity.id); assert.deepEqual(olderElapsed,JSON.parse(beforeElapsed));
  assert.deepEqual(elapsedSaved.exercises[0].sets.map(s=>s.durationSeconds),[1,47,86400]);
  assert.equal(elapsedSaved.exercises[0].repBasis,undefined);
  assert(elapsedSaved.exercises[0].sets.every(s=>!Object.hasOwn(s,'reps')&&!Object.hasOwn(s,'holdSeconds')&&!Object.hasOwn(s,'equipmentId')));
  const stableDrafts = store.get(api.MANUAL_DRAFT_KEY);
  store.set(key, '{unknown:broken');
  assert.equal(await api.persistManualDraft(pullUpDraft), 'corrupt');
  assert.equal(store.get(key), '{unknown:broken');
  assert.equal(store.get(api.MANUAL_DRAFT_KEY), stableDrafts);
  assert(calls.every(lockName => lockName === 'rehab.manualWorkout.write'));
  console.log('Quick record contract passed: pull-up, shoulder press, dip, seated row, wall slide, lat pulldown, leg extension, bench press, squat, low band row serratus wall push, sit to stand and three cadence calf raises total reps, weighted blank/zero/decimal, side squat per-side unchanged, static integer hold and elapsed duration isolated, shared lock, quota/retry/dedup and untouched legacy/corrupt data.');
} finally { rmSync(temp, { recursive: true, force: true }); }
