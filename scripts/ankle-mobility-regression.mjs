import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { build } from 'vite';
import { installFunctionalTestIdb } from './fixtures/synthetic-functional-test-idb.mjs';

async function load(entry) {
  const result = await build({
    configFile: false, logLevel: 'silent',
    build: { lib: { entry, formats: ['es'] }, write: false, minify: false },
  });
  const code = result[0].output.find((item) => item.type === 'chunk').code;
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}

const storage = new Map([['rehab.functionalOutcomes.v2', 'unchanged']]);
globalThis.window = { localStorage: {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => { storage.set(key, value); },
  removeItem: key => { storage.delete(key); },
} };
const controls = installFunctionalTestIdb();
const { ANKLE_MOBILITY_METHOD, FUNCTIONAL_TEST_KEY, createFunctionalTestId, getPreviousStandingEntries, parseAnkleDistance, getAnkleMobilityEntries, getAnkleDistanceTrend, getAnkleSideDifference, saveAnkleMobilityEntry } = await load('src/services/functionalTestStorage.ts');
const { clearRehabLocalData, getAppStorageKeys } = await load('src/services/localStorageService.ts');
const { canRecordAnkleMobility, getTodaySafetyDate } = await load('src/utils/safety.ts');
const { safetyStorageKey } = await load('src/data/safety.ts');
const safeToday = { completed: true, blocked: false, redFlags: [], safetyDate: getTodaySafetyDate(), completedAt: new Date().toISOString() };
assert.equal(canRecordAnkleMobility(), false);
storage.set(safetyStorageKey, JSON.stringify(safeToday));
assert.equal(canRecordAnkleMobility(), true);
for (const stale of [
  { safetyDate: getTodaySafetyDate(new Date(Date.now() - 86400000)) },
  { blocked: true, redFlags: ['acute-severe-pain'] },
  { blocked: false, redFlags: ['acute-severe-pain'] },
]) {
  storage.set(safetyStorageKey, JSON.stringify({ ...safeToday, ...stale }));
  assert.equal(canRecordAnkleMobility(), false);
}
storage.set(safetyStorageKey, JSON.stringify(safeToday));
assert.match(readFileSync('src/components/AnkleMobilityCheckIn.tsx', 'utf8'), /function save\([^]*if \(!canRecordAnkleMobility\(\)\) \{[^]*return;[^]*saveAnkleMobilityEntry\(/);
assert.equal(parseAnkleDistance('0'), 0);
assert.equal(parseAnkleDistance('6,5'), 6.5);
assert.equal(parseAnkleDistance(' .5 '), 0.5);
assert.equal(parseAnkleDistance('50'), 50);
for (const value of ['50.1', '115', '999999999999']) assert.equal(parseAnkleDistance(value), null);
for (const input of ['', ' ', '-1', '1e2', '1.23', 'Infinity', '3 cm', '5..']) assert.equal(parseAnkleDistance(input), null, input);
const blank = { cm: null, symptom: null };
const measured = cm => ({ cm, symptom: null });
assert.deepEqual(getAnkleSideDifference({ left: measured(7), right: measured(8.5) }), { side: 'right', amount: 1.5 });
assert.deepEqual(getAnkleSideDifference({ left: measured(8.5), right: measured(7) }), { side: 'left', amount: 1.5 });
assert.deepEqual(getAnkleSideDifference({ left: measured(0), right: measured(0) }), { side: 'equal', amount: 0 });
assert.equal(getAnkleSideDifference({ left: blank, right: measured(0) }), null);
assert.equal(getAnkleSideDifference({ left: measured(7), right: blank }), null);
const read = async () => {
  const result = await getAnkleMobilityEntries(); assert.equal(result.status, 'ready'); return result.snapshot;
};
let initial = await read();
assert.deepEqual(initial.entries, []);
const save = (result, id = createFunctionalTestId(), epoch = initial.epoch) => saveAnkleMobilityEntry(result, epoch, id);
assert.deepEqual(await save({ left: blank, right: blank }), { status: 'failed' });
assert.deepEqual(await save({ left: measured(115), right: blank }), { status: 'failed' });
assert.deepEqual((await read()).entries, []);
for (const result of [{ left: { cm: 4.2, symptom: 'none' }, right: blank }, { left: blank, right: { cm: 0, symptom: 'none' } }, { left: { cm: 4.6, symptom: 'present' }, right: blank }, { left: { cm: null, symptom: 'present' }, right: blank }]) assert.equal((await save(result)).status, 'saved');
const saved = (await read()).entries;
assert.equal(saved.length, 4);
assert.equal(saved[0].left.cm, null);
assert.equal(saved[0].left.symptom, 'present');
assert.equal(getAnkleDistanceTrend(saved, 'right'), null);
assert.deepEqual(getAnkleDistanceTrend(saved, 'left'), { previous: 4.2, latest: 4.6, change: 0.4 });
assert.equal(storage.get('rehab.functionalOutcomes.v2'), 'unchanged');
assert.ok(saved.every(entry => entry.method === ANKLE_MOBILITY_METHOD));
assert.equal(storage.has(FUNCTIONAL_TEST_KEY), false, 'new writes never mirror to legacy');

// Valid preview rows import once with unchanged raw bytes and protocol.
controls.reset();
const oldStanding = { measuredAt: '2026-09-22T00:00:00.000Z', left: measured(99), right: measured(99) };
const oldKneeling = { measuredAt: '2026-09-23T00:00:00.000Z', method: ANKLE_MOBILITY_METHOD, left: measured(7), right: measured(8) };
const originalRaw = JSON.stringify([oldKneeling, oldStanding], null, 2);
storage.set(FUNCTIONAL_TEST_KEY, originalRaw);
initial = await read();
assert.deepEqual(initial.entries, [oldKneeling, oldStanding]);
assert.deepEqual(getPreviousStandingEntries(initial.entries), [oldStanding]);
assert.equal(getAnkleDistanceTrend(initial.entries, 'left'), null);
const entry = { left: measured(7.5), right: blank };
const attempt = createFunctionalTestId();
assert.equal((await save(entry, attempt)).status, 'saved');
assert.equal((await save(entry, attempt)).status, 'saved');
assert.equal((await save({ left: measured(6.5), right: blank }, attempt)).status, 'failed');
assert.deepEqual(getAnkleDistanceTrend((await read()).entries, 'left'), { previous: 7, latest: 7.5, change: 0.5 });
assert.equal(storage.get(FUNCTIONAL_TEST_KEY), originalRaw);
const pair = await Promise.all([6.1, 8.2].map(cm => save({ left: measured(cm), right: blank })));
assert.ok(pair.every(result => result.status === 'saved'));
const history = (await read()).entries;
assert.deepEqual(history.slice(0, 2).map(row => row.left.cm), [8.2, 6.1]);
assert.equal(controls.getState().records.length, 5, 'retry adds no duplicate');
storage.set(FUNCTIONAL_TEST_KEY, JSON.stringify([oldStanding]));
assert.deepEqual((await read()).entries, history, 'retired preview writes do not reimport');
assert.equal((await read()).legacyStatus, 'changed', 'late old-preview writes are visible as unsynced');

// Commit failure preserves history and input attempt can be retried without duplicates.
const retryId = createFunctionalTestId();
controls.failCommit = true;
assert.deepEqual(await save({ left: measured(5), right: blank }, retryId), { status: 'failed' });
controls.failCommit = false;
assert.deepEqual((await read()).entries, history);
assert.equal((await save({ left: measured(5), right: blank }, retryId)).status, 'saved');
assert.equal((await read()).entries.length, history.length + 1);
const withRetry = (await read()).entries;
for (const invalid of [ { ...safeToday, safetyDate: '1900-01-01' }, { ...safeToday, blocked: true, redFlags: ['acute-severe-pain'] }, { ...safeToday, blocked: false, redFlags: ['acute-severe-pain'] }, null ]) {
  storage.set(safetyStorageKey, JSON.stringify(invalid));
  assert.deepEqual(await save({ left: measured(5), right: blank }), { status: 'screeningRequired' });
  assert.deepEqual((await read()).entries, withRetry);
}
storage.set(safetyStorageKey, JSON.stringify(safeToday));
const release = controls.pauseNext();
const pending = save({ left: measured(5), right: blank });
await Promise.resolve();
storage.set(safetyStorageKey, JSON.stringify({ ...safeToday, blocked: true }));
release();
assert.deepEqual(await pending, { status: 'screeningRequired' });
assert.deepEqual((await read()).entries, withRetry);
storage.set(safetyStorageKey, JSON.stringify(safeToday));
controls.failOpen = true;
assert.deepEqual(await getAnkleMobilityEntries(), { status: 'failed' });
assert.deepEqual(await save({ left: measured(5), right: blank }), { status: 'failed' });
const clearFailure = await clearRehabLocalData();
assert.ok(clearFailure.failedKeys.includes(FUNCTIONAL_TEST_KEY));
assert.equal(storage.has(FUNCTIONAL_TEST_KEY), true, 'do not erase legacy without committed tombstone');
controls.failOpen = false;
assert.deepEqual((await read()).entries, withRetry);

// Global clear removes authoritative entries + legacy key, while preserving a permanent import tombstone.
assert.ok(getAppStorageKeys().includes(FUNCTIONAL_TEST_KEY));
assert.ok((await clearRehabLocalData()).clearedKeys.includes(FUNCTIONAL_TEST_KEY));
assert.equal(storage.has(FUNCTIONAL_TEST_KEY), false);
const cleared = await read();
assert.notEqual(cleared.epoch, initial.epoch);
assert.deepEqual(cleared.entries, []);
storage.set(FUNCTIONAL_TEST_KEY, originalRaw);
assert.deepEqual((await read()).entries, [], 'old preview cannot resurrect data after clear');
assert.equal((await read()).legacyStatus, 'afterClear');
storage.set(safetyStorageKey, JSON.stringify(safeToday));
assert.equal((await save({ left: measured(4), right: blank })).status, 'stale');
assert.equal((await save({ left: measured(4), right: blank }, createFunctionalTestId(), cleared.epoch)).status, 'screeningRequired');
const now = Math.max(Date.now(), controls.getState().clearedAt + 1);
storage.set(safetyStorageKey, JSON.stringify({ ...safeToday, completedAt: new Date(now).toISOString() }));
assert.equal((await save({ left: measured(4), right: blank }, createFunctionalTestId(), cleared.epoch)).status, 'saved');
assert.equal((await read()).entries.length, 1);
controls.reset();
storage.set(FUNCTIONAL_TEST_KEY, 'broken');
assert.deepEqual(await getAnkleMobilityEntries(), { status: 'failed' });
assert.deepEqual(await save({ left: measured(5), right: blank }), { status: 'failed' });
assert.equal(storage.get(FUNCTIONAL_TEST_KEY), 'broken');
assert.equal(controls.getState(), undefined, 'corrupt legacy is not marked migrated');
controls.corrupt({ version: 1, records: 'broken' });
assert.deepEqual(await getAnkleMobilityEntries(), { status: 'failed' });
assert.deepEqual(await save({ left: measured(5), right: blank }), { status: 'failed' });
assert.equal(controls.getState().records, 'broken');
assert.ok((await clearRehabLocalData()).clearedKeys.includes(FUNCTIONAL_TEST_KEY));
assert.deepEqual((await read()).entries, []);
console.log('Ankle mobility regression passed (partial measurements, trends, migration, transaction failure/retry, safety freshness, clear tombstone and corruption).');
