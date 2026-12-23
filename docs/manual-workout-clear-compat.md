# #484 manual workout clear-compatibility precursor

This is a prerequisite, not the cross-tab save fix. Before activation, existing manual-workout history and drafts continue to use their existing two LocalStorage keys, schema and behavior. No migration, new reader or writer is activated. This build must not be called a safe rollback release after authoritative writes: it does not display an authoritative history, and its legacy writer is still active.

The explicit global Clear operation additionally commits a generation tombstone to the dedicated `rehab.manualWorkouts.v2` IndexedDB, version 1, store `records`, key `state`, before removing the two legacy keys. An authoritative envelope stays authoritative after clear; a pre-activation empty tombstone stays legacy so legitimate later legacy saves remain available to a future migration. Unknown DB/schema versions fail closed. If IDB commit or either key deletion fails the UI reports partial, and retry is possible; it never removes legacy raw bytes when the IDB transaction failed. Shared Records UI blocks interactions during pending clear and rereads actual stored data afterward.

Future stages: release verified authoritative reader and block obsolete writer when activated; then migrate validated legacy records once, commit draft+history atomically, protect the generation/revision, preserve recovery cases, and align all consumers. Rollback to pre-reader releases is unsafe after first authoritative write. Already-loaded obsolete Javascript cannot be patched retroactively; old-tab handling/reconciliation remains a writer activation gate. No changes to soreness, safety, ankle, or backup contracts are intended.

QA:
```sh
npm run build && npm test
OLD_DIST=/absolute/path/to/exact/pre-floor/build PW_PACKAGE=/absolute/path/to/playwright node scripts/manual-rollback-clear-browser-qa.cjs
```
The old-build mode verifies false-clear of a seeded hypothetical future state (not existing user records). The candidate mode verifies native actual clear/unavailable/aborted/retry, old-key refusal, legacy normal write continuation, pending interaction guard, and future authoritative tombstone. This is not evidence of the future writer or read-only rollback behavior.

## Reader compatibility stage
A subsequent build enables the conditional reader without enabling the authoritative writer. No-authority/legacy mode retains the current read/write behavior, with a DB-state+generation guard inside each legacy save. Activated authoritative envelopes are validated with the existing validators and displayed consistently from an async snapshot. Both quick and full-form saves are refused in reader-only mode; other app functions remain available. The already-loaded reader-compatible legacy form cannot write after authoritative activation or reset because the same transaction checks current mode/epoch. It remains read-only until the writer build is restored. On unavailable store, manual saves fail closed; loading is scoped to manual UI rather than blocking app startup.

## Writer stage
The writer build uses the same native transaction for first valid legacy import and all draft/history updates. Two legacy keys are retained byte-for-byte; malformed or divergent sources are preserved and writes refuse rather than silently overwrite. Completed but missing/different historical projections remain visible as related drafts for deliberate recovery, not automatic reconstruction. The transaction checks reset epoch, revision and unchanged legacy pair; only a committed transaction advances the caller revision and reports success. A same-ID identical retry is idempotent; quick retries preserve nested IDs.

The reader-compatible release must precede writer activation. Already-running pre-reader releases are outside the enforceable generation/transaction boundary: close/reload them, treat raw changes after activation as conflict, and never restore pre-reader builds. No promise of old-version write interoperability. Existing soreness-only transfer is not a manual record backup; no export scope change. Unavailable/corrupt storage retains bytes; no automatic reset.

Writer UI/browser tests:
```sh
npm run build && npm test
PW_PACKAGE=/absolute/path/to/playwright node scripts/manual-atomic-browser-qa.cjs
READER_DIST=/absolute/path/to/compatible/reader/dist PW_PACKAGE=/absolute/path/to/playwright node scripts/manual-writer-rollback-browser-qa.cjs
```
The second command exercises actual writer save, compatible reader-only rollback, forward restore, reader explicit clear and restored writer re-save on one disposable browser origin. The reader-only QA above belongs to the staged reader build; do not expect the active writer to stay in legacy mode.
A reset generation is pending until both raw keys are deleted and an exact-generation finalization commits. While pending, a legacy reader/old-compatible writer refuses changes and the future writer must refuse activation; otherwise a partial pre-activation legacy clear could be mistaken for valid migration input. Authoritative clear remains authoritative even while pending.

Optional native obsolete-tab check: set `PRE_FLOOR_DIST` to a verified pre-reader static build when running the writer rollback script. It opens that build before activation, then performs an actual old quick save after activation. The old page can acknowledge its legacy-only save because its already-loaded code has no transaction guard. The current writer detects the changed raw pair, refuses new edits, and retains both authoritative state and the updated legacy bytes. Reconciliation is a deliberate recovery task; closing/reloading old tabs prevents further obsolete writes but cannot silently merge divergent records. No automatic deletion or migration is attempted on divergence.
