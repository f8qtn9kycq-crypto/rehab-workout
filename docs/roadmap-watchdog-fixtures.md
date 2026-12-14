# Read-only roadmap watchdog fixture (#332, initial slice)

Run `node scripts/roadmap-watchdog-regression.mjs` for the isolated offline fixtures. The CLI `node scripts/roadmap-watchdog.mjs < normalized-snapshot.json` reads stdin and emits JSON. It has no network, credential, queue, or repository write operations. It cannot turn a label, comment, test, commit, or recommendation into worker or deployment evidence.

The input is a **trusted future adapter's normalized snapshot**, not raw GitHub webhooks, issue bodies, or PR comments. The adapter must verify observation completeness, scope, worker and deployment provenance, and exact revisions before setting its flags; a fixture cannot attest those facts.

- Snapshot: `complete: true`, `workerCoverage: "verified"`, `tickets` and `workers` arrays. Otherwise active and production counts are null, and no work is suggested. `productionCoverage: "verified"` independently controls whether the production count is known.
- Ticket: unique canonical lowercase `owner/repo#number` key. An unopened implementation candidate explicitly sets `closed`, `openPr`, `blocked` to false, `eligible` and `authorized` to true, and P0/P1/P2. An open PR is in review, not a new implementation candidate. Unknown ticket conditions suppress a candidate.
- Worker: ticket key, verified run ID, and queued/running/finished state. Queued does not count as running, but prevents a duplicate suggestion. One occupied slot prevents a new candidate. No persistent leases, stale-run recovery, concurrent writer support or worker dispatch exists in this slice.
- Production: a merged 40-character revision and separate trusted production proof with the same revision, ready and canonical smoke pass. Deduplicate repo + revision. Merged, preview, mismatched revision, or failed smoke are not verified delivery.
- The candidate is at most one *recommendation* sorted by priority and then key. A future dispatcher must acquire an exclusive trusted lease, revalidate exact current state and authorization, and observe a real worker run. Never use this report as a merge or deploy gate.

Still unverified: coverage of any real worker, trigger / lease / retry, real event recovery, production adapters and latency. Future stages implement and validate those separately.
