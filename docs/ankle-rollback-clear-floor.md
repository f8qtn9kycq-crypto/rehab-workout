# Ankle records rollback floor

Before activating the ankle assessment writer, publish and verify a compatible rollback floor that clears its local IndexedDB state and older preview key. This compatibility build has no ankle assessment UI and does not introduce a writer or import legacy records on normal page access. Clear-all deliberately writes an empty generation tombstone to the writer's same database/version/store/key, waits for transaction commit, then removes the legacy key; failure reports partial, not success. Other app keys follow the existing clear behavior.

After the first ankle record may exist, never restore a build older than this compatible clear floor to the same origin. Such builds neither display nor clear the ankle store, and may incorrectly claim that all data was cleared. The floor itself intentionally does not display ankle records; forward restore/release is needed to view any retained history. Close stale pre-floor tabs before relying on clear-all; already loaded old JavaScript cannot be retroactively upgraded. No changes to browser storage are made by deploying or reverting application files alone.

Synthetic same-origin verification (no production rollback): build the exact writer and floor in separate checkouts; use Playwright with Chromium and WebKit.

```sh
NEW_DIST=/absolute/path/to/writer/dist PW_PACKAGE=/absolute/path/to/playwright node scripts/ankle-rollback-clear-browser-qa.cjs
COMPAT=0 NEW_DIST=/absolute/path/to/writer/dist OLD_DIST=/absolute/path/to/pre-floor/dist PW_PACKAGE=/absolute/path/to/playwright node scripts/ankle-rollback-clear-browser-qa.cjs
```

The first mode verifies an actual failed transaction reports partial and preserves records, then successful compatible clear removes all records on writer restore. Late obsolete preview legacy replay is retained as raw data but is not reimported after the tombstone; the writer warns. The second mode is a negative control expected to reproduce the old false-success issue. Neither mode is a production deployment or physical phone test.
