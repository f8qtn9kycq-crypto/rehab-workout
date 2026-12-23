import { localDate } from './activityStorage';
import { MANUAL_HISTORY_KEY, MANUAL_DRAFTS_KEY, transactManualWorkouts, type ManualWorkoutEnvelope } from './manualWorkoutPersistence';
import { validManualWorkout, type ManualWorkout } from './manualWorkoutStorage';
import { validDraft, projectManualDraft, type ManualWorkoutDraft } from './manualWorkoutDraftStorage';
import { notifyManualRuntimeChanged, refreshManualRuntime, validManualEnvelopeShape, type ManualRuntimeSnapshot } from './manualWorkoutRuntime';

const newEpoch = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
function rawPair() { return { rawHistory: localStorage.getItem(MANUAL_HISTORY_KEY), rawDrafts: localStorage.getItem(MANUAL_DRAFTS_KEY) }; }
function decode<T extends { id: string }>(raw: string | null, validator: (value: unknown) => value is T): T[] {
  const parsed: unknown = raw === null ? [] : JSON.parse(raw);
  if (!Array.isArray(parsed) || !parsed.every(validator) || new Set(parsed.map(item => item.id)).size !== parsed.length) throw new Error('Invalid legacy manual data');
  return parsed;
}
type AuthoritativeEnvelope = Omit<ManualWorkoutEnvelope, 'history' | 'drafts'> & { history: ManualWorkout[]; drafts: ManualWorkoutDraft[] };
export function validateAuthoritative(raw: unknown): raw is AuthoritativeEnvelope {
  return validManualEnvelopeShape(raw) && raw.mode === 'authoritative' &&
    raw.history.every(validManualWorkout) && raw.drafts.every(validDraft) &&
    new Set(raw.history.map(h => h.id)).size === raw.history.length &&
    new Set(raw.drafts.map(d => d.id)).size === raw.drafts.length;
}
function legacyChanged(s: ManualWorkoutEnvelope): boolean {
  try { const raw = rawPair(); return s.legacyDeletionPending === true || raw.rawHistory !== s.rawHistory || raw.rawDrafts !== s.rawDrafts; }
  catch { return true; }
}
const canonical = (value: unknown): unknown => Array.isArray(value) ? value.map(canonical) : value && typeof value === 'object'
  ? Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, canonical(v)])) : value;
const same = (a: unknown, b: unknown) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
function sameRecoveryProjection(projected: ManualWorkout, saved: ManualWorkout): boolean {
  // Before instanceId was introduced, the projection stored exactly the same exercise
  // values without that field. Ignore only a newly derived ID at the corresponding
  // position where the saved exercise genuinely has no instanceId field.
  const exercises = projected.exercises.map((exercise, index) => {
    const historical = saved.exercises[index];
    if (!historical || Object.prototype.hasOwnProperty.call(historical, 'instanceId')) return exercise;
    const { instanceId, ...legacyExercise } = exercise;
    return legacyExercise;
  });
  return same({ ...projected, exercises }, saved);
}
export function recoveryDraftIds(state: { history: ManualWorkout[]; drafts: ManualWorkoutDraft[] }): string[] {
  return state.drafts.filter(d => {
    const projected = projectManualDraft(d);
    const saved = state.history.find(h => h.id === d.id);
    // An interrupted legacy uncheck of the last completed set can leave history
    // behind even though the current draft projects to null. That is a real mismatch.
    if (!projected || !saved) return Boolean(projected || saved);
    return !sameRecoveryProjection(projected, saved);
  }).map(d => d.id);
}
function snapshot(state: AuthoritativeEnvelope): ManualRuntimeSnapshot {
  return { mode: 'authoritative', epoch: state.epoch, history: state.history, drafts: state.drafts, lateLegacy: legacyChanged(state), recoveryDraftIds: recoveryDraftIds(state) };
}
/** Activation happens only in a writer build, once, atomically, preserving both raw legacy sources. */
export async function readOrActivateManualRuntime(): Promise<ManualRuntimeSnapshot> {
  const result = await transactManualWorkouts<ManualRuntimeSnapshot>((raw, write) => {
    if (validateAuthoritative(raw)) return snapshot(raw);
    if (raw !== undefined && (!validManualEnvelopeShape(raw) || raw.mode !== 'legacy' || raw.legacyDeletionPending === true)) return { mode: 'unavailable', epoch: '' };
    const pair = rawPair();
    const state = { version: 1 as const, mode: 'authoritative' as const, epoch: newEpoch(), history: decode(pair.rawHistory, validManualWorkout), drafts: decode(pair.rawDrafts, validDraft), ...pair, cleared: false };
    write(state);
    return snapshot(state);
  });
  return result ?? { mode: 'unavailable', epoch: '' };
}
export type RecoveryConfirmation = {
  status: 'confirmation-required'; epoch: string; draftId: string; revision: number;
  saved: ManualWorkout; projected: ManualWorkout | null;
};
export function recoveryConfirmationFor(previous: ManualWorkoutDraft | undefined, saved: ManualWorkout | undefined,
  draft: ManualWorkoutDraft, epoch: string): RecoveryConfirmation | null {
  if (!saved || !previous) return null;
  const previousProjection = projectManualDraft(previous);
  const projected = projectManualDraft(draft);
  if (previousProjection && sameRecoveryProjection(previousProjection, saved)) return null;
  if (projected && sameRecoveryProjection(projected, saved)) return null;
  return { status: 'confirmation-required', epoch, draftId: draft.id, revision: draft.revision, saved, projected };
}
type AtomicFailure = 'conflict' | 'invalid' | 'corrupt' | 'write-failed';
type AtomicResult = { status: 'ok'; revision: number } | { status: AtomicFailure } | RecoveryConfirmation;
export async function persistManualAtomic(draft: ManualWorkoutDraft, epoch: string | undefined, confirmation?: RecoveryConfirmation): Promise<'ok' | AtomicFailure | RecoveryConfirmation> {
  const result = await transactManualWorkouts<AtomicResult>((raw, write) => {
    if (!validateAuthoritative(raw)) return { status: 'corrupt' };
    if (raw.epoch !== epoch || legacyChanged(raw)) return { status: 'conflict' };
    if (!validDraft(draft) || draft.date > localDate()) return { status: 'invalid' };
    const previous = raw.drafts.find(d => d.id === draft.id);
    const saved = raw.history.find(h => h.id === draft.id);
    const next = { ...draft, revision: draft.revision + 1 };
    if (previous && previous.revision !== draft.revision) {
      if (!confirmation && previous.revision === next.revision && same(previous, next)) return { status: 'ok', revision: next.revision };
      return { status: 'conflict' };
    }
    if (!previous && (saved || draft.revision !== 0)) return { status: 'conflict' };
    const projected = projectManualDraft(next);
    if (projected && !validManualWorkout(projected)) return { status: 'invalid' };
    // Only a genuinely divergent existing draft that would affect saved history
    // needs a confirmation. Matching/new drafts retain the existing writer path.
    const request = recoveryConfirmationFor(previous, saved, draft, raw.epoch);
    if (request) {
      if (!confirmation) return request;
      // The preview is bound to this exact history, proposed projection, revision
      // and epoch inside the same transaction. Stale or unrelated consent is refused.
      if (!same(confirmation, request)) return { status: 'conflict' };
    } else if (confirmation) return { status: 'conflict' };
    const others = raw.history.filter(h => h.id !== draft.id);
    write({ ...raw, drafts: [next, ...raw.drafts.filter(d => d.id !== draft.id)], history: projected ? [projected, ...others] : others });
    return { status: 'ok', revision: next.revision };
  });
  if (!result) return 'write-failed';
  if (result.status === 'ok') draft.revision = result.revision;
  await refreshManualRuntime();
  notifyManualRuntimeChanged();
  return result.status === 'confirmation-required' ? result : result.status;
}
