import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { build } from 'vite';

async function load(entry) {
  const result = await build({
    configFile: false, logLevel: 'silent',
    build: { lib: { entry, formats: ['es'] }, write: false, minify: false },
  });
  const code = result[0].output.find((item) => item.type === 'chunk').code;
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}

const storage = new Map([['rehab.functionalOutcomes.v2', 'unchanged']]);
globalThis.window = {
  localStorage: {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => { storage.set(key, value) },
    removeItem: (key) => { storage.delete(key) },
  },
};
const { ANKLE_MOBILITY_METHOD, FUNCTIONAL_TEST_KEY, getPreviousStandingEntries, parseAnkleDistance, getAnkleMobilityEntries, getAnkleDistanceTrend, getAnkleSideDifference, saveAnkleMobilityEntry } =
  await load('src/services/functionalTestStorage.ts');
const { clearRehabLocalData, getAppStorageKeys } = await load('src/services/localStorageService.ts');

const { canRecordAnkleMobility, getTodaySafetyDate } = await load('src/utils/safety.ts');
const { safetyStorageKey } = await load('src/data/safety.ts');
assert.equal(canRecordAnkleMobility(), false);
const safeToday = { completed: true, blocked: false, redFlags: [], safetyDate: getTodaySafetyDate() };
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
assert.match(readFileSync('src/components/AnkleMobilityCheckIn.tsx', 'utf8'), /function save\([^]*if \(!canRecordAnkleMobility\(\)\) \{[^]*return;[^]*saveAnkleMobilityEntry\(/);

assert.equal(parseAnkleDistance('0'), 0);
assert.equal(parseAnkleDistance('6,5'), 6.5);
assert.equal(parseAnkleDistance(' .5 '), 0.5);
for (const input of ['', ' ', '-1', '1e2', '1.23', 'Infinity', '3 cm', '5..']) {
  assert.equal(parseAnkleDistance(input), null, input);
}

const blank = { cm: null, symptom: null };
const measured = (cm) => ({ cm, symptom: null });
assert.deepEqual(getAnkleSideDifference({ left: measured(7), right: measured(8.5) }), { side: 'right', amount: 1.5 });
assert.deepEqual(getAnkleSideDifference({ left: measured(8.5), right: measured(7) }), { side: 'left', amount: 1.5 });
assert.deepEqual(getAnkleSideDifference({ left: measured(0), right: measured(0) }), { side: 'equal', amount: 0 });
assert.equal(getAnkleSideDifference({ left: blank, right: measured(0) }), null);
assert.equal(getAnkleSideDifference({ left: measured(7), right: blank }), null);
assert.deepEqual(getAnkleMobilityEntries(), []);
assert.equal(saveAnkleMobilityEntry({ left: blank, right: blank }), null);
assert.ok(saveAnkleMobilityEntry({ left: { cm: 4.2, symptom: 'none' }, right: blank }));
assert.ok(saveAnkleMobilityEntry({ left: blank, right: { cm: 0, symptom: 'none' } }));
assert.ok(saveAnkleMobilityEntry({ left: { cm: 4.6, symptom: 'present' }, right: blank }));
assert.ok(saveAnkleMobilityEntry({ left: { cm: null, symptom: 'present' }, right: blank }));
const saved = getAnkleMobilityEntries();
assert.equal(saved.length, 4);
assert.equal(saved[0].left.cm, null);
assert.equal(saved[0].left.symptom, 'present');
assert.equal(getAnkleDistanceTrend(saved, 'right'), null);
assert.deepEqual(getAnkleDistanceTrend(saved, 'left'), { previous: 4.2, latest: 4.6, change: 0.4 });
assert.equal(storage.get('rehab.functionalOutcomes.v2'), 'unchanged');
assert.ok(saved.every((entry) => entry.method === ANKLE_MOBILITY_METHOD), 'all new rows identify their protocol');
const oldStanding = { measuredAt: '2026-09-22T00:00:00.000Z', left: measured(99), right: measured(99) };
storage.set(FUNCTIONAL_TEST_KEY, JSON.stringify([oldStanding]));
const resultMixed = saveAnkleMobilityEntry({ left: measured(7), right: measured(8) });
assert.equal(resultMixed.length, 2);
assert.deepEqual(getPreviousStandingEntries(getAnkleMobilityEntries()), [oldStanding]);
assert.equal(getAnkleDistanceTrend(getAnkleMobilityEntries(), 'left'), null, 'standing and half-kneeling are not mixed');
assert.ok(saveAnkleMobilityEntry({ left: measured(7.5), right: blank }));
assert.deepEqual(getAnkleDistanceTrend(getAnkleMobilityEntries(), 'left'), { previous: 7, latest: 7.5, change: 0.5 });
storage.set(FUNCTIONAL_TEST_KEY, JSON.stringify(saved));

const write = window.localStorage.setItem;
window.localStorage.setItem = () => { throw Error('quota'); };
assert.equal(saveAnkleMobilityEntry({ left: { cm: 5, symptom: null }, right: blank }), null);
assert.deepEqual(getAnkleMobilityEntries(), saved);
window.localStorage.setItem = write;
storage.set(FUNCTIONAL_TEST_KEY, 'broken');
assert.deepEqual(getAnkleMobilityEntries(), []);
assert.equal(saveAnkleMobilityEntry({ left: { cm: 5, symptom: null }, right: blank }), null);
assert.equal(storage.get(FUNCTIONAL_TEST_KEY), 'broken');
assert.ok(getAppStorageKeys().includes(FUNCTIONAL_TEST_KEY));
assert.ok(clearRehabLocalData().clearedKeys.includes(FUNCTIONAL_TEST_KEY));
assert.equal(storage.has(FUNCTIONAL_TEST_KEY), false);
console.log('Ankle mobility regression passed (partial input, per-side trends, disabled storage, reset, and subjective preservation).');
