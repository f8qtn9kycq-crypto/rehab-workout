import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { inspectRoadmap } from './roadmap-watchdog.mjs';

const snapshot = (tickets, workers = []) => ({ complete: true, workerCoverage: 'verified', productionCoverage: 'verified', tickets, workers });
const ticket = (n, overrides = {}) => ({
  key: 'owner/repo#' + n, closed: false, openPr: false, blocked: false, eligible: true, authorized: true, priority: 'P1', ...overrides,
});
const rev = 'a'.repeat(40);
assert.equal(inspectRoadmap(snapshot([ticket(1), ticket(2, { priority: 'P0' })])).candidate, ticket(2).key);
assert.equal(inspectRoadmap(snapshot([ticket(1, { priority: 'P0', blocked: true }), ticket(2)])).candidate, ticket(2).key);
assert.equal(inspectRoadmap(snapshot([ticket(1), ticket(2, { openPr: true, priority: 'P0' })])).candidate, ticket(1).key);
assert.equal(inspectRoadmap(snapshot([ticket(1, { authorized: false })])).candidate, null);
assert.equal(inspectRoadmap(snapshot([ticket(1, { openPr: undefined })])).candidate, null);
assert.equal(inspectRoadmap({ ...snapshot([]), workerCoverage: 'unknown' }).activeCount, null);
assert.equal(inspectRoadmap({ ...snapshot([ticket(1)]), complete: false }).candidate, null);
assert.equal(inspectRoadmap(snapshot([ticket(1), ticket(1)])).state, 'unknown');
assert.equal(inspectRoadmap(snapshot([ticket(1, { openPr: undefined }), ticket(2)])).candidate, null);
assert.equal(inspectRoadmap(snapshot([ticket(1, { key: 'Owner/repo#1' })])).state, 'unknown');
const worker = { key: ticket(1).key, runId: 'github:123', state: 'running' };
assert.equal(inspectRoadmap(snapshot([ticket(1), ticket(2)], [worker])).activeCount, 1);
assert.equal(inspectRoadmap(snapshot([ticket(1), ticket(2)], [worker])).candidate, null);
const queued = inspectRoadmap(snapshot([ticket(1), ticket(2)], [{ ...worker, state: 'queued' }]));
assert.equal(queued.activeCount, 0);
assert.equal(queued.candidate, null);
assert.equal(queued.tickets[0].state, 'queued');
for (const workers of [[{ ...worker, runId: undefined }], [worker, worker], [worker, { ...worker, runId: 'github:124' }]]) {
  assert.equal(inspectRoadmap(snapshot([ticket(1)], workers)).state, 'unknown');
}
const production = { revision: rev, ready: true, canonicalSmoke: 'pass' };
const merged = p => ticket(1, { closed: true, mergedRevision: rev, production: p });
assert.equal(inspectRoadmap(snapshot([merged(production)])).productionCount, 1);
assert.equal(inspectRoadmap(snapshot([merged(production), { ...merged(production), key: ticket(2).key }])).productionCount, 1);
for (const p of [undefined, { ...production, revision: 'b'.repeat(40) }, { ...production, ready: false }, { ...production, canonicalSmoke: 'fail' }]) {
  assert.equal(inspectRoadmap(snapshot([merged(p)])).tickets[0].state, 'merged-unverified');
  assert.equal(inspectRoadmap(snapshot([merged(p)])).productionCount, 0);
}
assert.equal(inspectRoadmap({ ...snapshot([merged(production)]), productionCoverage: 'unknown' }).productionCount, null);
for (const [rows, workers, expectedState] of [
  [[{ ...merged(production), blocked: true }], [], 'blocked'],
  [[merged(production)], [worker], 'running'],
  [[merged(production)], [{ ...worker, state: 'queued' }], 'queued'],
]) {
  const observed = inspectRoadmap(snapshot(rows, workers));
  assert.equal(observed.tickets[0].state, expectedState);
  assert.equal(observed.productionCount, 1, 'scheduling state cannot erase independent production evidence');
}
const bad = spawnSync(process.execPath, ['scripts/roadmap-watchdog.mjs'], { input: 'bad input', encoding: 'utf8' });
assert.equal(bad.status, 1);
assert.equal(JSON.parse(bad.stdout).candidate, null);
console.log('Read-only roadmap watchdog: priority, authorization, no duplicates, fail-closed input, and deployment evidence fixtures pass.');
