import test from 'node:test';
import assert from 'node:assert/strict';
import { collectPortfolio, renderPortfolio } from './portfolio-issue-inventory.mjs';

const issue = (number, labels = []) => ({ number, labels, state: 'open', title: '<untrusted>', body: 'never reproduce me' });
const fixture = {
  'rehab-workout': [issue(1, [{name:'P1'}]), issue(2, [{name:'blocked'}]), { ...issue(3), pull_request: {} }],
  'Taigi-starter': [issue(1, [{name:'p0'}])],
  FIRE: [issue(1), issue(2, [{name:'p0'},{name:'p2'}])],
  'soreness-map': [issue(1)],
};
const read = (repo, page, pageSize) => (fixture[repo] ?? []).slice((page - 1) * pageSize, page * pageSize);
test('all four sources, multiple pages, cross-repo same IDs, and no untrusted text', async () => {
  const rows = await collectPortfolio(read, 2);
  assert.equal(rows.length, 7);
  assert.equal(rows.filter(row => row.number === 1).length, 4);
  assert.equal(rows.filter(row => row.kind === 'pr').length, 1);
  const rendered = renderPortfolio(rows);
  assert.match(rendered, /FIRE\/issues\/1/);
  assert.match(rendered, /有優先級：P0 .*Taigi-starter.*P1 .*rehab-workout/);
  assert.match(rendered, /待分流：.*FIRE.*FIRE/);
  assert.match(rendered, /明確受阻.*rehab-workout\/issues\/2/);
  assert.doesNotMatch(rendered, /<untrusted>|never reproduce me/);
  assert.equal(rendered, renderPortfolio(await collectPortfolio(read, 3)));
});
test('no partial result on API failure, duplicate pages or invalid rows', async () => {
  await assert.rejects(collectPortfolio((repo, page, size) => {
    if (repo === 'FIRE' && page === 2) throw new Error('synthetic rate limit');
    return read(repo, page, size);
  }, 2), /rate limit/);
  await assert.rejects(collectPortfolio((repo, page) => page <= 2 ? [issue(8)] : [], 1), /pagination/);
  await assert.rejects(collectPortfolio(() => [{...issue(1), state:'closed'}]), /Invalid open row/);
});
test('issue-only opening or closing changes the next generated snapshot', async () => {
  const before = renderPortfolio(await collectPortfolio(read));
  const openNext = (repo, page) => page === 1 && repo === 'FIRE' ? [...fixture.FIRE, issue(4)] : read(repo, page, 100);
  const after = renderPortfolio(await collectPortfolio(openNext));
  assert.doesNotMatch(before, /FIRE\/issues\/4/);
  assert.match(after, /待分流：.*FIRE\/issues\/4/);
  assert.equal(after, renderPortfolio(await collectPortfolio(openNext)));
});
