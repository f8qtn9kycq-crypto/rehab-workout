import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const priorityRank = new Map([['P0', 0], ['P1', 1], ['P2', 2]]);
const sha = value => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
const identifier = value => typeof value === 'string' && /^[a-zA-Z0-9._:-]{1,128}$/.test(value);
const issueKey = value => typeof value === 'string' && /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+#[1-9]\d*$/.test(value);
const unknown = reason => ({ state: 'unknown', activeCount: null, productionCount: null, candidate: null, reason, tickets: [] });
const status = (key, state) => ({ key, state });

// Pure projection from trusted, normalized observations. Never a dispatcher or a merge gate.
export function inspectRoadmap(snapshot) {
  if (snapshot?.complete !== true || snapshot.workerCoverage !== 'verified' ||
      !Array.isArray(snapshot.tickets) || !Array.isArray(snapshot.workers)) {
    return unknown('incomplete-snapshot');
  }
  const keys = new Set();
  for (const row of snapshot.tickets) {
    if (!issueKey(row?.key) || row.key !== row.key.toLowerCase() || keys.has(row.key)) return unknown('invalid-or-duplicate-ticket');
    keys.add(row.key);
  }
  const active = new Set();
  const runs = new Set();
  for (const worker of snapshot.workers) {
    if (!keys.has(worker?.key) || !identifier(worker.runId) ||
        !['running', 'queued', 'finished'].includes(worker.state) || runs.has(worker.runId)) {
      return unknown('invalid-worker-evidence');
    }
    runs.add(worker.runId);
    if (worker.state === 'running' || worker.state === 'queued') {
      if (active.has(worker.key)) return unknown('duplicate-active-claim');
      active.add(worker.key);
    }
  }
  const running = new Set(snapshot.workers.filter(worker => worker.state === 'running').map(worker => worker.key));
  const ready = [];
  const tickets = snapshot.tickets.map(row => {
    const { key } = row;
    if (running.has(key)) return status(key, 'running');
    if (active.has(key)) return status(key, 'queued');
    if (row.blocked === true) return status(key, 'blocked');
    if (row.closed === true || row.mergedRevision !== undefined) {
      if (row.mergedRevision === undefined) return status(key, 'closed');
      if (!sha(row.mergedRevision)) return status(key, 'unknown');
      const p = row.production;
      return status(key, p?.revision === row.mergedRevision && p.ready === true && p.canonicalSmoke === 'pass'
        ? 'production-verified' : 'merged-unverified');
    }
    if (row.openPr === true) return status(key, 'review');
    if (row.openPr !== false || row.closed !== false || row.blocked !== false ||
        typeof row.eligible !== 'boolean' || typeof row.authorized !== 'boolean' || !priorityRank.has(row.priority)) {
      return status(key, 'unknown');
    }
    if (!row.authorized || !row.eligible) return status(key, 'ineligible');
    ready.push(row);
    return status(key, 'ready');
  });
  ready.sort((a, b) => priorityRank.get(a.priority) - priorityRank.get(b.priority) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  const hasUnknown = tickets.some(ticket => ticket.state === 'unknown');
  const distinctProduction = new Set();
  tickets.forEach((ticket, i) => {
    if (ticket.state === 'production-verified') {
      distinctProduction.add(ticket.key.split('#')[0] + ':' + snapshot.tickets[i].mergedRevision);
    }
  });
  return {
    state: active.size ? 'occupied' : hasUnknown ? 'unknown' : ready.length ? 'ready-idle' : 'no-known-candidate',
    activeCount: running.size,
    productionCount: snapshot.productionCoverage === 'verified' && !hasUnknown ? distinctProduction.size : null,
    candidate: active.size || hasUnknown ? null : ready[0]?.key ?? null,
    tickets,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(JSON.stringify(inspectRoadmap(JSON.parse(readFileSync(0, 'utf8'))), null, 2));
  } catch {
    console.log(JSON.stringify(unknown('invalid-input')));
    process.exitCode = 1;
  }
}
