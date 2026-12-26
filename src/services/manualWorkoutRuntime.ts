import { transactManualWorkouts, type ManualWorkoutEnvelope } from './manualWorkoutPersistence';
import type { ManualWorkout } from './manualWorkoutStorage';
import type { ManualWorkoutDraft } from './manualWorkoutDraftStorage';

export type ManualRuntimeSnapshot =
  | { mode: 'legacy'; epoch: string }
  | { mode: 'authoritative'; epoch: string; history: ManualWorkout[]; drafts: ManualWorkoutDraft[]; lateLegacy: boolean; recoveryDraftIds?: string[] }
  | { mode: 'unavailable' | 'loading'; epoch: '' };
let snapshot: ManualRuntimeSnapshot | undefined;
const listeners = new Set<() => void>();
let refresh: (() => Promise<void>) | undefined;
export function getManualRuntimeSnapshot() { return snapshot; }
export function getManualRuntimeEpoch() { return snapshot?.epoch; }
export function subscribeManualRuntime(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
export function publishManualRuntime(next: ManualRuntimeSnapshot) { snapshot = next; listeners.forEach(listener => listener()); }
export function setManualRuntimeRefresh(fn: () => Promise<void>) { refresh = fn; }
export function refreshManualRuntime() { return refresh?.() ?? Promise.resolve(); }
const CHANGE = 'rehab.manualWorkouts.changed';
export function notifyManualRuntimeChanged() {
  void refreshManualRuntime();
  try { const channel = new BroadcastChannel(CHANGE); channel.postMessage('changed'); channel.close(); } catch { /* focus/reload is a fallback */ }
}
export function installManualRuntimeNotifications() {
  window.addEventListener('focus', () => { void refreshManualRuntime(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void refreshManualRuntime(); });
  window.addEventListener('storage', event => { if (event.key === 'rehab.manualWorkouts.v1' || event.key === 'rehab.manualWorkoutDrafts.v1' || event.key === null) void refreshManualRuntime(); });
  try { const channel = new BroadcastChannel(CHANGE); channel.onmessage = () => { void refreshManualRuntime(); }; } catch { /* focus/reload is a fallback */ }
}
export function validManualEnvelopeShape(raw: unknown): raw is ManualWorkoutEnvelope {
  const s = raw as Partial<ManualWorkoutEnvelope> | null;
  return s?.version === 1 && (s.mode === 'legacy' || s.mode === 'authoritative') &&
    typeof s.epoch === 'string' && s.epoch.length > 0 && Array.isArray(s.history) && Array.isArray(s.drafts) &&
    (s.rawHistory === null || typeof s.rawHistory === 'string') && (s.rawDrafts === null || typeof s.rawDrafts === 'string') &&
    typeof s.cleared === 'boolean' && (s.legacyDeletionPending === undefined || typeof s.legacyDeletionPending === 'boolean');
}
export async function guardLegacyManualWrite<T>(epoch: string | undefined, write: () => T): Promise<T | 'conflict' | 'write-failed'> {
  const result = await transactManualWorkouts((raw) => {
    if (raw === undefined) return epoch === 'legacy-initial' ? write() : 'conflict';
    if (!validManualEnvelopeShape(raw) || raw.mode !== 'legacy' || raw.legacyDeletionPending === true || raw.epoch !== epoch) return 'conflict';
    return write();
  });
  return result ?? 'write-failed';
}
