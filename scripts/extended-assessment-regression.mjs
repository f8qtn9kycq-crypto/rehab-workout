import assert from 'node:assert/strict';
import { build } from 'vite';

async function load(entry) {
  const bundle = await build({ configFile: false, logLevel: 'silent', build: {
    lib: { entry, formats: ['es'] }, minify: false, write: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  } });
  const output = Array.isArray(bundle) ? bundle[0].output : bundle.output;
  return import(`data:text/javascript;base64,${Buffer.from(output.find(a => a.type === 'chunk').code).toString('base64')}`);
}

const [area, old, storage] = await Promise.all([
  load('src/services/extendedAssessmentStorage.ts'), load('src/services/assessmentStorage.ts'),
  load('src/services/localStorageService.ts'),
]);
const legacyKey = 'rehab.assessment.v1';
const coreKey = 'rehab.assessment.core.v1';
const calfKey = 'rehab.assessment.calf.v1';
const legacyBytes = '{"bodyArea":"shoulder_neck","equipment":["chair"],"pain":2,"mode":"standard"}';
const entries = new Map([[legacyKey, legacyBytes], ['outside-app', 'keep']]);
let blocked = false;
globalThis.window = { localStorage: {
  getItem: key => entries.get(key) ?? null,
  setItem: (key, val) => { if (blocked) throw Error('quota'); entries.set(key, val); },
  removeItem: key => entries.delete(key),
} };
const common = { pain: 0, confidence: 3, functionalBaseline: 5, equipment: ['chair'], sessionLength: 5, completedAt: '2026-12-08T02:30:00.000Z' };
const core = { ...common, bodyArea: 'core' };
const calf = { ...common, bodyArea: 'calf', pain: 6, sessionLength: 15 };
assert.equal(area.getExtendedAssessment('core'), null);
assert(area.saveExtendedAssessment(core));
assert(area.saveExtendedAssessment(calf));
assert.deepEqual(area.getExtendedAssessment('core'), core);
assert.deepEqual(area.getExtendedAssessment('calf'), calf);
assert.equal(entries.get(legacyKey), legacyBytes);
assert.equal(old.getSavedAssessment().bodyArea, 'shoulder_neck');
for (const invalid of [
  { bodyArea: 'hip' }, { bodyArea: 'ankle' }, { pain: null }, { pain: '0' },
  { pain: 11 }, { confidence: 0.5 }, { sessionLength: 60 }, { equipment: ['machine'] },
  { completedAt: 'bad' },
]) assert.equal(area.saveExtendedAssessment({ ...core, ...invalid }), false);
// Latest completion is separate from recommending an exercise. Retain all
// records, including legacy records from installs without a timestamp.
assert.equal(old.getLatestAssessment().kind, 'extended');
assert.equal(old.getLatestAssessment().assessment.bodyArea, 'calf'); // tie: higher pain
entries.delete(calfKey);
assert.equal(old.getLatestAssessment().assessment.bodyArea, 'core');
entries.delete(legacyKey);
assert.equal(old.getLatestAssessment().kind, 'extended');
entries.set(legacyKey, JSON.stringify({ ...JSON.parse(legacyBytes), completedAt: '2026-12-08T02:25:00.000Z' }));
assert.equal(old.getLatestAssessment().kind, 'extended');
const newerLegacy = JSON.stringify({ ...JSON.parse(legacyBytes), completedAt: '2026-12-08T02:31:00.000Z' });
entries.set(legacyKey, newerLegacy);
assert.equal(old.getLatestAssessment().kind, 'legacy');
assert(area.saveExtendedAssessment(calf));
assert.equal(entries.get(legacyKey), newerLegacy);
blocked = true;
assert.equal(area.saveExtendedAssessment({ ...calf, pain: 1 }), false);
assert.deepEqual(area.getExtendedAssessment('calf'), calf);
assert.equal(old.getLatestAssessment().kind, 'legacy');
entries.set(coreKey, JSON.stringify(calf));
assert.equal(area.getExtendedAssessment('core'), null);
entries.set(coreKey, '{');
assert.equal(area.getExtendedAssessment('core'), null);
const cleared = storage.clearRehabLocalData();
assert(cleared.clearedKeys.includes(coreKey) && cleared.clearedKeys.includes(calfKey));
assert.equal(entries.get('outside-app'), 'keep');
assert.equal(entries.has(coreKey) || entries.has(calfKey), false);
console.log('Extended assessment regression passed: independent IDs, legacy compatibility, invalid data, failed write, clear-data contract.');
