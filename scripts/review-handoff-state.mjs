// RV-01..04: consume normalized GitHub/provider evidence; do not dispatch or approve.
const shaPattern = /^[0-9a-f]{40}$/;
const providers = ['codex', 'claude'];

export function reviewHandoff({ head, required, reviews = [], ownerRequested = [], coordinator = null, routeVerified = {}, attempted = [] }) {
  if (!shaPattern.test(head ?? '') || !Array.isArray(required) || !required.every(p => providers.includes(p))) {
    throw new TypeError('Expected full PR head and known required reviewers');
  }
  return [...new Set(required)].map(reviewer => {
    const own = e => e.head === head && e.reviewer === reviewer;
    const events = reviews.filter(e => own(e) && e.attributed === true && e.receipt);
    const latest = events.at(-1);
    if (latest?.kind === 'verdict' && ['pass', 'fail', 'partial'].includes(latest.verdict)) {
      return { reviewer, state: 'completed', receipt: latest.receipt, verdict: latest.verdict, action: 'none' };
    }
    if (latest?.kind === 'started') {
      return { reviewer, state: 'running', receipt: latest.receipt, action: 'none' };
    }
    const noRun = coordinator?.head === head && coordinator?.reviewer === reviewer
      && (coordinator.conclusion === 'startup_failure'
        || (Boolean(coordinator.conclusion) && coordinator.jobCount === 0));
    const manual = ownerRequested.find(e => own(e) && e.receipt);
    if (manual || (latest?.kind === 'requested' && !noRun)) {
      return { reviewer, state: 'requested', receipt: manual?.receipt ?? latest.receipt, action: 'verify-start' };
    }
    const blocked = latest?.kind === 'blocked' || noRun;
    const eligible = routeVerified[reviewer] === true && !attempted.some(own);
    return {
      reviewer,
      state: blocked ? 'blocked-not-started' : 'not-started',
      receipt: latest?.kind === 'blocked' ? latest.receipt : noRun ? coordinator.receipt : null,
      action: eligible ? 'dispatch-once' : 'advance-independent-work',
    };
  });
}
