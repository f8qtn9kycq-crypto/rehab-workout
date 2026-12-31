/**
 * Shared manual-workout persistence boundary for the staged migration (#484).
 * This first slice supports clear/rollback preparation only; it does not
 * activate the authoritative writer or change the legacy read format.
 */
export const MANUAL_HISTORY_KEY = 'rehab.manualWorkouts.v1';
export const MANUAL_DRAFTS_KEY = 'rehab.manualWorkoutDrafts.v1';
const DATABASE = 'rehab.manualWorkouts.v2';
const STORE = 'records';
const STATE = 'state';

export interface ManualWorkoutEnvelope {
  version: 1;
  mode: 'legacy' | 'authoritative';
  epoch: string;
  history: unknown[];
  drafts: unknown[];
  rawHistory: string | null;
  rawDrafts: string | null;
  cleared: boolean;
  legacyDeletionPending?: boolean;
}

function openDatabase(): Promise<IDBDatabase | null> {
  return new Promise(resolve => {
    try {
      if (typeof indexedDB === 'undefined') { resolve(null); return; }
      const request = indexedDB.open(DATABASE, 1);
      let finished = false;
      const fail = () => { if (!finished) { finished = true; resolve(null); } };
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onerror = request.onblocked = fail;
      request.onsuccess = () => {
        if (finished) { request.result.close(); return; }
        finished = true;
        const db = request.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };
    } catch { resolve(null); }
  });
}

/** Future reader/writer share this exact transaction boundary and schema. */
export async function transactManualWorkouts<T>(operation: (raw: unknown, write: (value: ManualWorkoutEnvelope) => void) => T): Promise<T | null> {
  const db = await openDatabase();
  if (!db) return null;
  return new Promise(resolve => {
    let result: T | null = null;
    try {
      const transaction = db.transaction(STORE, 'readwrite');
      const store = transaction.objectStore(STORE);
      transaction.oncomplete = () => { db.close(); resolve(result); };
      transaction.onabort = () => { db.close(); resolve(null); };
      const read = store.get(STATE);
      read.onsuccess = () => {
        try { result = operation(read.result, value => { store.put(value, STATE); }); }
        catch { transaction.abort(); }
      };
    } catch { db.close(); resolve(null); }
  });
}

/**
 * Explicit clear: reset generation atomically before deleting either legacy
 * key. A pre-activation clear stays in legacy mode; later legitimate legacy
 * workouts must still be available to the migration. An activated store stays
 * activated so obsolete raw bytes cannot be reimported after a reset.
 */
export async function clearManualWorkoutData(): Promise<Record<'history' | 'drafts', boolean>> {
  const failure = { history: false, drafts: false };
  let epoch: string;
  try { epoch = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join(''); }
  catch { return failure; }
  const committed = await transactManualWorkouts((raw, write) => {
    let mode: ManualWorkoutEnvelope['mode'] = 'legacy';
    if (raw !== undefined) {
      const existing = raw as Partial<ManualWorkoutEnvelope> | null;
      // Unknown future formats are not silently destroyed by an older build.
      if (existing?.version !== 1 || (existing.mode !== 'legacy' && existing.mode !== 'authoritative')) return false;
      mode = existing.mode;
    }
    write({ version: 1, mode, epoch, history: [], drafts: [], rawHistory: null, rawDrafts: null, cleared: true, legacyDeletionPending: true });
    return true;
  });
  if (!committed) return failure;
  const remove = (key: string): boolean => {
    try { window.localStorage.removeItem(key); return window.localStorage.getItem(key) === null; }
    catch { return false; }
  };
  // Validate the pending reset and delete both raw keys inside the same IDB
  // transaction used by guarded legacy saves. A suspended older clear cannot
  // delete records written after another clear finalized a newer generation.
  const finalized = await transactManualWorkouts((raw, write) => {
    const current = raw as ManualWorkoutEnvelope | null;
    if (current?.version !== 1 || current.epoch !== epoch || current.legacyDeletionPending !== true) return failure;
    const removed = { history: remove(MANUAL_HISTORY_KEY), drafts: remove(MANUAL_DRAFTS_KEY) };
    if (removed.history && removed.drafts) write({ ...current, legacyDeletionPending: false });
    return removed;
  });
  return finalized ?? failure;
}
