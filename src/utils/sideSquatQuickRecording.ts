import { equipmentChoiceIds } from '../data/manualWorkoutOptions';
import { draftExercise, type ManualWorkoutDraft } from '../services/manualWorkoutDraftStorage';
import { validManualWorkout, type ManualSet } from '../services/manualWorkoutStorage';

export interface SideSquatQuickSet {
  repsPerSide: number;
  equipmentId?: string;
  equipment?: string;
  grip?: string;
  weightKg?: number;
}

/** Prepare one explicitly completed side-squat record; no storage access or implied dose. */
export function buildSideSquatQuickDraft(
  identity: Pick<ManualWorkoutDraft, 'id' | 'date' | 'createdAt'>,
  title: string,
  rows: readonly SideSquatQuickSet[],
): ManualWorkoutDraft | null {
  const sets: ManualSet[] = [];
  for (const { repsPerSide, equipmentId, equipment, grip, weightKg } of rows) {
    if (!Number.isInteger(repsPerSide) || repsPerSide < 1 || repsPerSide > 1000) return null;
    if (equipmentId !== undefined && !equipmentChoiceIds.some(id => id === equipmentId)) return null;
    sets.push({ reps: repsPerSide, equipmentId, equipment: equipment?.trim(), grip: grip?.trim(), weightKg });
  }
  const exercise = { exerciseId: 'catalog-side-squat', name: title.trim(), equipment: '', repBasis: 'per-side' as const, sets };
  if (!validManualWorkout({ ...identity, exercises: [exercise] })) return null;
  const draft = draftExercise(exercise);
  return { ...identity, revision: 0, cyclingConfirmed: false, exercises: [{ ...draft, sets: draft.sets.map(set => ({ ...set, completed: true })) }] };
}
