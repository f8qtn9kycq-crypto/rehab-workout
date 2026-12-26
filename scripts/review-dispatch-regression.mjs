import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const workflow = readFileSync(new URL('../.github/workflows/chatgpt-pm-synthesis.yml', import.meta.url), 'utf8');
const sections = workflow.split(/^  (?:request|publish):\n/m);
assert.equal(sections.length, 3);
assert.doesNotMatch(workflow, /pull_request_target|actions\/checkout|@claude\b/);
assert.match(sections[0], /default: publish/);
assert.match(sections[0], /pull-requests: write/);
for (const [index, operation] of [[1, 'request-tier3'], [2, 'publish']]) {
  assert.ok(sections[index].includes("inputs.operation == '" + operation + "'"));
  assert.ok(sections[index].includes("github.ref == format('refs/heads/{0}', github.event.repository.default_branch)"));
}
assert.ok(sections[1].includes("github.event_name == 'issue_comment'"));
assert.ok(sections[1].includes('github.event.issue.number || inputs.pull_request_number'));
const scripts = sections.slice(1).map(section => section.split('        run: |\n')[1]
  .split('\n').filter(line => line.trim()).map(line => {
    assert.ok(line.startsWith('          '), 'unexpected workflow structure');
    return line.slice(10);
  }).join('\n'));

const directory = mkdtempSync(join(tmpdir(), 'review-dispatch-'));
const posted = join(directory, 'posted.json');
const calls = join(directory, 'calls');
const sha = 'a'.repeat(40);
const next = 'b'.repeat(40);
const meta = { state: 'open', draft: false, labels: [{ name: 'risk:tier-3' }], head: { sha } };
const marker = '<!-- tier3-ai-review-request: head_sha=' + sha + ' -->';
const mock = [
  '#!/usr/bin/env node',
  "const fs = require('node:fs');",
  "const [cmd, path, ...options] = process.argv.slice(2);",
  "const config = JSON.parse(process.env.MOCK_CONFIG);",
  "const repo = 'repos/f8qtn9kycq-crypto/rehab-workout';",
  "if (cmd !== 'api') process.exit(8);",
  "if (path === repo + '/pulls/268' && options.length === 0) {",
  "  const call = fs.existsSync(process.env.MOCK_CALLS) ? 2 : 1;",
  "  fs.writeFileSync(process.env.MOCK_CALLS, String(call));",
  "  process.stdout.write(JSON.stringify(call === 1 ? config.metadata : config.latest));",
  "} else if (path === repo + '/issues/268/comments' && options.join(' ') === '--paginate') {",
  "  process.stdout.write(config.comments.map(page => JSON.stringify(page)).join('\\n'));",
  "} else if (path === repo + '/issues/268/comments' && options.join(' ') === '--input -') {",
  "  fs.writeFileSync(process.env.MOCK_POSTED, fs.readFileSync(0), { flag: 'wx' });",
  "} else { process.stderr.write('Unexpected mock call: ' + path + ' ' + options); process.exit(9); }",
].join('\n');

let count = 0;
function run(name, { job = 0, env = {}, metadata = meta, latest = metadata, comments = [[]], code = 0, shouldPost = false, reads } = {}) {
  for (const file of [posted, calls]) rmSync(file, { force: true });
  const run = spawnSync('bash', ['-c', scripts[job]], { encoding: 'utf8', env: {
    ...process.env, PATH: directory + ':' + process.env.PATH, MOCK_CONFIG: JSON.stringify({ metadata, latest, comments }),
    MOCK_POSTED: posted, MOCK_CALLS: calls, GITHUB_REPOSITORY: 'f8qtn9kycq-crypto/rehab-workout',
    GITHUB_EVENT_NAME: 'workflow_dispatch', PR_NUMBER: '268', EXPECTED_HEAD_SHA: sha,
    SYNTHESIS_RESULT: '', TRIGGER_REASON: 'test reason', ...env,
  } });
  assert.equal(run.status, code, name + '\n' + run.stdout + run.stderr);
  assert.equal(existsSync(posted), shouldPost, name + ' post behavior');
  if (reads !== undefined) assert.equal(existsSync(calls) ? Number(readFileSync(calls, 'utf8')) : 0, reads, name + ' GET count');
  count++;
  return shouldPost ? JSON.parse(readFileSync(posted, 'utf8')).body : run.stdout;
}

try {
  writeFileSync(join(directory, 'gh'), mock, { mode: 0o700 });
  for (const script of scripts) assert.equal(spawnSync('bash', ['-n', '-c', script]).status, 0);
  run('missing PR number', { env: { PR_NUMBER: '' }, code: 1, reads: 0 });
  run('malformed PR number', { env: { PR_NUMBER: '268/other' }, code: 1, reads: 0 });
  run('leading zeros rejected before GitHub call', { env: { PR_NUMBER: '0268' }, code: 1, reads: 0 });
  run('missing SHA', { env: { EXPECTED_HEAD_SHA: '' }, code: 1, reads: 0 });
  run('short SHA', { env: { EXPECTED_HEAD_SHA: 'a' }, code: 1, reads: 0 });
  run('stale SHA', { env: { EXPECTED_HEAD_SHA: next }, code: 1, reads: 1 });
  run('closed PR', { metadata: { ...meta, state: 'closed' }, code: 1, reads: 1 });
  run('draft PR', { metadata: { ...meta, draft: true }, code: 1, reads: 1 });
  run('unknown draft status', { metadata: { ...meta, draft: null }, code: 1, reads: 1 });
  run('non-Tier-3', { metadata: { ...meta, labels: [], body: '- [x] Tier 2: workflow' }, code: 1, reads: 1 });
  run('head changes before request write', { latest: { ...meta, head: { sha: next } }, code: 1, reads: 2 });
  run('draft changes before request write', { latest: { ...meta, draft: true }, code: 1, reads: 2 });
  run('tier changes before request write', { latest: { ...meta, labels: [] }, code: 1, reads: 2 });
  const body = run('one canonical post; public impersonation does not suppress', {
    shouldPost: true, reads: 2, comments: [[{ id: 1, user: { login: 'unrelated' }, body: marker }]],
  });
  assert.equal(body.split('\n')[0], marker);
  assert.match(body, /does not launch Claude/);
  assert.doesNotMatch(body, /@claude/);
  run('repeat dedupes authentic marker on later page', { comments: [[], [{ id: 2, user: { login: 'github-actions[bot]' }, body }]], reads: 1 });
  run('tier in checked body marker', { metadata: { ...meta, labels: [], body: '- [x] Tier 3: workflow' }, shouldPost: true, reads: 2 });
  assert.match(run('legacy issue_comment PM route', { env: { GITHUB_EVENT_NAME: 'issue_comment', EXPECTED_HEAD_SHA: '' },
    metadata: { ...meta, draft: true, labels: [] }, shouldPost: true, reads: 2 }), /^<!-- chatgpt-pm-synthesis-request:/);
  run('legacy closed issue_comment ignored', { env: { GITHUB_EVENT_NAME: 'issue_comment' }, metadata: { ...meta, state: 'closed' }, reads: 1 });
  run('publish requires result', { job: 1, code: 1, reads: 0 });
  run('publish rejects whitespace-only result', { job: 1, env: { SYNTHESIS_RESULT: ' \t\n' }, code: 1, reads: 0 });
  run('publish requires trigger reason', { job: 1, env: { SYNTHESIS_RESULT: 'result', TRIGGER_REASON: '' }, code: 1, reads: 0 });
  run('publish rejects whitespace-only trigger reason', { job: 1, env: { SYNTHESIS_RESULT: 'result', TRIGGER_REASON: ' \t\n' }, code: 1, reads: 0 });
  run('publish refuses stale SHA', { job: 1, env: { SYNTHESIS_RESULT: 'result', EXPECTED_HEAD_SHA: next }, code: 1, reads: 1 });
  run('publish rechecks exact head', { job: 1, env: { SYNTHESIS_RESULT: 'result' }, latest: { ...meta, head: { sha: next } }, code: 1, reads: 2 });
  const result = 'literal result\nwith shell-like text $() and backticks';
  const published = run('legacy publish payload and marker', { job: 1, env: { SYNTHESIS_RESULT: result }, shouldPost: true, reads: 2 });
  assert.ok(published.startsWith('<!-- chatgpt-pm-synthesis-result: head_sha=' + sha + ' -->'));
  assert.ok(published.endsWith(result));
  console.log('Review dispatch regression passed: ' + count + ' deterministic mocked-GitHub cases.');
} finally {
  rmSync(directory, { force: true, recursive: true });
}
