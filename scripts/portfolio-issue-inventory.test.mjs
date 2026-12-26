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


test('a close between pages can omit a row with no duplicates; suppress the report', async () => {
  const before = [1, 2, 3, 4].map(number => issue(number));
  const after = before.slice(1);
  let reads = 0;
  await assert.rejects(collectPortfolio((repo, page, size) => {
    if (repo !== 'rehab-workout') return [];
    return (reads++ === 0 ? before : after).slice((page - 1) * size, page * size);
  }, 2), /changed across verification reads for rehab-workout/);
  assert.equal(reads, 4);
});

test('single-page inventories are verified in a separate second scan', async () => {
  const calls = [];
  const rows = await collectPortfolio((repo, page, size) => {
    calls.push([repo, page]);
    return read(repo, page, size);
  });
  assert.equal(rows.length, 7);
  assert.equal(calls.length, 8);
  assert.ok(calls.every(([, page]) => page === 1));
});

test('failure on the verification scan rejects instead of returning the first pass', async () => {
  let reads = 0;
  await assert.rejects(collectPortfolio((repo, page, size) => {
    if (repo === 'rehab-workout' && ++reads === 3) throw Error('second scan failed');
    return read(repo, page, size);
  }, 2), /second scan failed/);
});

test('new single-page ticket accepted by baseline is caught across portfolio scans', async () => {
  let signalFirstFire;
  const firstFireRead = new Promise(resolve => { signalFirstFire = resolve; });
  const fire = [issue(1)];
  let alreadyOpened = false;
  await assert.rejects(collectPortfolio(async (repo, page, size) => {
    if (repo === 'FIRE') {
      const snapshot = fire.slice();
      signalFirstFire();
      return snapshot;
    }
    if (repo === 'rehab-workout' && !alreadyOpened) {
      await firstFireRead;
      fire.push(issue(2));
      alreadyOpened = true;
    }
    return read(repo, page, size);
  }), /changed across verification reads for FIRE/);
});

test('same total with a closed ticket and new PR is not accepted', async () => {
  let fireScans = 0;
  await assert.rejects(collectPortfolio((repo, page, size) => {
    if (repo !== 'FIRE') return read(repo, page, size);
    return ++fireScans === 1 ? [issue(1)] : [{ ...issue(3), pull_request: {} }];
  }), /changed across verification reads for FIRE/);
});
