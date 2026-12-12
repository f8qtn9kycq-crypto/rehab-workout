import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reviewHandoff } from './review-handoff-state.mjs';

const head = 'a3b2fca7e12bf086bde04f60938ad89f6d152417';
const oldHead = '74c063bffe7ebbfd952f4a6c7c4063a38e42d1d5';
const required = ['codex', 'claude'];
const coordinator = { head, reviewer: 'claude', conclusion: 'startup_failure', jobCount: 0,
  receipt: 'https://github.com/f8qtn9kycq-crypto/rehab-workout/actions/runs/48842564869' };
const evidence = (reviewer, kind, extra = {}) => ({ head, reviewer, kind, receipt:'receipt', attributed:true, ...extra });

test('RV-01 startup failure is not a start; Codex has its own status', () => {
  const [codex, claude] = reviewHandoff({ head, required, coordinator, reviews:[evidence('codex','requested')] });
  assert.equal(codex.state,'requested');
  assert.equal(claude.state,'blocked-not-started');
  assert.equal(claude.action,'advance-independent-work');
});
test('RV-02 stale, generic and unattributed signals never clear a gate', () => {
  const result = reviewHandoff({head,required:['claude'],reviews:[
    evidence('claude','coordination'),evidence('claude','started',{attributed:false}),
    evidence('claude','verdict',{verdict:'pass',head:oldHead}),
  ]})[0];
  assert.equal(result.state,'not-started');
});
test('RV-03 manual dispatch avoids duplicates but does not prove started', () => {
  const ownerRequested=[{head,reviewer:'claude',receipt:'owner-message'}];
  for(let event=0;event<2;event++) {
    const [x]=reviewHandoff({head,required:['claude'],ownerRequested,routeVerified:{claude:true},coordinator});
    assert.equal(x.state,'requested');assert.equal(x.action,'verify-start');
  }
});
test('RV-03 retry limited to a verified route and one claim', () => {
  const plan={head,required:['claude'],coordinator,routeVerified:{claude:true}};
  assert.equal(reviewHandoff(plan)[0].action,'dispatch-once');
  assert.equal(reviewHandoff({...plan,attempted:[{head,reviewer:'claude'}]})[0].action,'advance-independent-work');
});
test('RV-04 provider start and exact verdict are distinct', () => {
  const common={head,required:['claude'],coordinator};
  assert.equal(reviewHandoff({...common,reviews:[evidence('claude','started')]})[0].state,'running');
  const [x]=reviewHandoff({...common,reviews:[evidence('claude','verdict',{verdict:'pass'})]});
  assert.equal(x.state,'completed');assert.equal(x.verdict,'pass');
});
test('reject short SHAs and unknown providers', () => {
  assert.throws(()=>reviewHandoff({head:head.slice(0,7),required}));
  assert.throws(()=>reviewHandoff({head,required:['unknown']}));
});

test('RV-01 failed coordinator outranks a request without a provider start', () => {
  const [x] = reviewHandoff({head,required:['claude'],coordinator,
    reviews:[evidence('claude','requested')],routeVerified:{claude:true}});
  assert.equal(x.state,'blocked-not-started');
  assert.equal(x.action,'dispatch-once');
  assert.equal(x.receipt,coordinator.receipt);
});

test('RV-01 either terminal no-job or startup failure identifies non-start', () => {
  for (const c of [{...coordinator,conclusion:'failure'},
    {...coordinator,jobCount:null}]) {
    assert.equal(reviewHandoff({head,required:['claude'],coordinator:c})[0].state,'blocked-not-started');
  }
  const pending={...coordinator,conclusion:null};
  assert.equal(reviewHandoff({head,required:['claude'],coordinator:pending})[0].state,'not-started');
});

test('RV-04 coordination after a provider start never requests duplicate dispatch', () => {
  const [x] = reviewHandoff({head,required:['claude'],routeVerified:{claude:true},
    reviews:[evidence('claude','started',{receipt:'provider-start'}),evidence('claude','coordination')]});
  assert.deepEqual(x,{reviewer:'claude',state:'running',receipt:'provider-start',action:'none'});
});

test('RV-04 coordination after a verdict preserves the exact completed result', () => {
  const [x] = reviewHandoff({head,required:['claude'],routeVerified:{claude:true},
    reviews:[evidence('claude','verdict',{verdict:'pass',receipt:'provider-verdict'}),evidence('claude','coordination')]});
  assert.deepEqual(x,{reviewer:'claude',state:'completed',receipt:'provider-verdict',verdict:'pass',action:'none'});
});
