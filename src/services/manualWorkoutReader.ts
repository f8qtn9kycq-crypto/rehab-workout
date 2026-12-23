import { readOrActivateManualRuntime } from './manualWorkoutAtomic';
import { MANUAL_HISTORY_KEY, MANUAL_DRAFTS_KEY, transactManualWorkouts } from './manualWorkoutPersistence';
import { validManualWorkout } from './manualWorkoutStorage';
import { validDraft } from './manualWorkoutDraftStorage';
import { installManualRuntimeNotifications, publishManualRuntime, setManualRuntimeRefresh, validManualEnvelopeShape, type ManualRuntimeSnapshot } from './manualWorkoutRuntime';

export async function readManualRuntime(): Promise<ManualRuntimeSnapshot> {
  const result = await transactManualWorkouts<ManualRuntimeSnapshot>(raw => {
    if (raw === undefined) return { mode: 'legacy', epoch: 'legacy-initial' };
    if (!validManualEnvelopeShape(raw)) return { mode: 'unavailable', epoch: '' };
    if (raw.mode === 'legacy') return raw.legacyDeletionPending ? { mode: 'unavailable', epoch: '' } : { mode: 'legacy', epoch: raw.epoch };
    if (!raw.history.every(validManualWorkout) || !raw.drafts.every(validDraft) ||
        new Set(raw.history.map(h => h.id)).size !== raw.history.length ||
        new Set(raw.drafts.map(d => d.id)).size !== raw.drafts.length) return { mode: 'unavailable', epoch: '' };
    let lateLegacy = true;
    try { lateLegacy = raw.legacyDeletionPending === true || localStorage.getItem(MANUAL_HISTORY_KEY) !== raw.rawHistory || localStorage.getItem(MANUAL_DRAFTS_KEY) !== raw.rawDrafts; }
    catch { /* Don't claim legacy storage is unchanged. */ }
    return { mode: 'authoritative', epoch: raw.epoch, history: raw.history, drafts: raw.drafts, lateLegacy };
  });
  return result ?? { mode: 'unavailable', epoch: '' };
}
let refreshQueue = Promise.resolve();
function refresh(): Promise<void> {
  refreshQueue = refreshQueue.then(async () => { publishManualRuntime(await readOrActivateManualRuntime()); });
  return refreshQueue;
}
export async function initializeManualReader(): Promise<void> {
  publishManualRuntime({ mode: 'loading', epoch: '' });
  setManualRuntimeRefresh(refresh);
  installManualRuntimeNotifications();
  await refresh();
}
