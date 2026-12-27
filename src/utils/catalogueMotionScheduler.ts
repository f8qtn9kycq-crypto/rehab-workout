// One preparation slot, bounded simultaneous visible caches, FIFO waits.
// Caller releases a looping slot at a completed cycle if another card waits.
export type CatalogueSlot = { release: () => void; prepared: () => void; waiting: () => boolean };
type Request = { start: () => void };
export const MAX_CATALOGUE_ACTIVE = 3;
export function createCatalogueMotionScheduler(maxActive = MAX_CATALOGUE_ACTIVE) {
  if (!Number.isInteger(maxActive) || maxActive < 1 || maxActive > MAX_CATALOGUE_ACTIVE) throw Error('Invalid motion cache capacity');
  const queue = new Set<Request>(), active = new Set<Request>();
  let preparing: Request | undefined;
  function grant() {
    if (preparing || active.size >= maxActive) return;
    const next = queue.values().next().value as Request | undefined;
    if (!next) return;
    queue.delete(next);active.add(next);preparing=next;next.start();
  }
  return (start: () => void): CatalogueSlot => {
    const request = { start };
    queue.add(request);queueMicrotask(grant);
    return {
      release() {
        queue.delete(request);active.delete(request);
        if (preparing === request) preparing=undefined;
        queueMicrotask(grant);
      },
      prepared() {
        if (preparing === request) { preparing=undefined;queueMicrotask(grant); }
      },
      waiting() { return active.size >= maxActive && queue.size > 0; },
    };
  };
}
