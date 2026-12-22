/** Ankle-only store. The legacy preview key is read once, never used for new writes. */
export const FUNCTIONAL_TEST_KEY = 'rehab.functionalTests.v1';
const DATABASE = 'rehab.functionalTests.v2';
const STORE = 'records';
const STATE = 'state';
const CHANGE = 'rehab.functionalTests.changed';

export function createFunctionalTestId(): string | null {
  try {
    // Secure random IDs also work on browsers with getRandomValues but without randomUUID.
    return Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
  } catch { return null; }
}

function openDatabase(): Promise<IDBDatabase | null> {
  return new Promise(resolve => {
    try {
      if (typeof indexedDB === 'undefined') { resolve(null); return; }
      const request = indexedDB.open(DATABASE, 1);
      let finished = false;
      const fail = () => { if (!finished) { finished = true; resolve(null); } };
      request.onupgradeneeded = () => { request.result.createObjectStore(STORE); };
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

/** Single native transaction for initialization, append, read and reset. Only commit signals success. */
export async function transactFunctionalTests<T>(operation: (raw: unknown, write: (state: unknown) => void) => T): Promise<T | null> {
  const db = await openDatabase();
  if (!db) return null;
  return new Promise(resolve => {
    let result: T | null = null;
    try {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      tx.oncomplete = () => { db.close(); resolve(result); };
      tx.onabort = () => { db.close(); resolve(null); };
      const read = store.get(STATE);
      read.onsuccess = () => {
        try {
          // No asynchronous gap inside the transaction's active event callback.
          result = operation(read.result, state => { store.put(state, STATE); });
        } catch { tx.abort(); }
      };
      // A request failure aborts the containing transaction by default.
    } catch { db.close(); resolve(null); }
  });
}

export function notifyFunctionalTestsChanged(): void {
  try { window.dispatchEvent(new Event(CHANGE)); } catch { /* Focus/reload will refresh. */ }
  try {
    const channel = new BroadcastChannel(CHANGE);
    channel.postMessage('changed');
    channel.close();
  } catch { /* Focus/reload will refresh. */ }
}

export function subscribeFunctionalTestsChanged(refresh: () => void): () => void {
  const legacyChange = (event: StorageEvent) => { if (event.key === FUNCTIONAL_TEST_KEY || event.key === null) refresh(); };
  window.addEventListener(CHANGE, refresh);
  window.addEventListener('storage', legacyChange);
  window.addEventListener('focus', refresh);
  document.addEventListener('visibilitychange', refresh);
  let channel: BroadcastChannel | undefined;
  try {
    channel = new BroadcastChannel(CHANGE);
    channel.onmessage = refresh;
  } catch { /* Focus/reload will refresh. */ }
  return () => {
    window.removeEventListener(CHANGE, refresh);
    window.removeEventListener('storage', legacyChange);
    window.removeEventListener('focus', refresh);
    document.removeEventListener('visibilitychange', refresh);
    channel?.close();
  };
}

/** Keep the initialized empty tombstone so obsolete preview writers cannot reimport after a reset. */
export async function clearFunctionalTestData(): Promise<boolean> {
  const epoch = createFunctionalTestId();
  if (epoch === null) return false;
  const cleared = await transactFunctionalTests((_raw, write) => {
    write({ version: 1, epoch, clearedAt: Date.now(), records: [] });
    return true;
  });
  if (!cleared) return false; // Do not discard legacy bytes until the tombstone committed.
  try {
    window.localStorage.removeItem(FUNCTIONAL_TEST_KEY);
    return window.localStorage.getItem(FUNCTIONAL_TEST_KEY) === null;
  } catch { return false; }
  finally { notifyFunctionalTestsChanged(); }
}
