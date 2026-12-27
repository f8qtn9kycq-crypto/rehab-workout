// Minimal unit-test double for the single-row transaction. Real browser concurrency is tested separately.
export function installManualWorkoutIdb() {
  let state;
  let queue = Promise.resolve();
  let pause = null;
  let completion = null;
  const controls = { failOpen: false, failCommit: false, getState: () => structuredClone(state), reset: () => { state = undefined; }, corrupt: value => { state = value; }, pauseNext: () => {
    let release;
    pause = new Promise(resolve => { release = resolve; });
    return release;
  }, holdNextCompletion: () => {
    let release, committed;
    const gate = new Promise(resolve => { release = resolve; });
    const done = new Promise(resolve => { committed = resolve; });
    completion = { gate, committed };
    return { release, committed: done };
  } };
  const db = {
    close() {}, createObjectStore() {},
    transaction() {
      const previous = queue;
      const completionGate = completion; completion = null;
      let release;
      queue = new Promise(resolve => { release = resolve; });
      let staged;
      let aborted = false;
      const tx = {
        abort() { if (!aborted) { aborted = true; tx.onabort?.(); release(); } },
        objectStore() { return {
          get() {
            const req = {};
            const gate = pause; pause = null;
            void previous.then(async () => {
              if (gate) await gate;
              req.result = structuredClone(state);
              req.onsuccess?.();
              if (aborted) return;
              if (controls.failCommit) { tx.abort(); return; }
              if (staged !== undefined) state = structuredClone(staged);
              if (completionGate) {
                completionGate.committed(); release();
                await completionGate.gate; tx.oncomplete?.();
              } else { tx.oncomplete?.(); release(); }
            });
            return req;
          },
          put(value) { staged = structuredClone(value); return {}; },
        }; },
      };
      return tx;
    },
  };
  const impl = { open(name) {
    const req = {};
    queueMicrotask(() => {
      if (controls.failOpen || name !== 'rehab.manualWorkouts.v2') { req.onerror?.(); return; }
      req.result = db; req.onsuccess?.();
    });
    return req;
  } };
  Object.defineProperty(globalThis, 'indexedDB', { value: impl, configurable: true });
  controls.restore = () => { Object.defineProperty(globalThis, 'indexedDB', { value: impl, configurable: true }); };
  return controls;
}
