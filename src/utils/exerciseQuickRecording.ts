import { equipmentChoiceIds } from '../data/manualWorkoutOptions';
import { draftExercise, type ManualWorkoutDraft } from '../services/manualWorkoutDraftStorage';
import { validManualWorkout, type ManualSet } from '../services/manualWorkoutStorage';

export type ExerciseQuickRecordId = 'catalog-side-squat' | 'catalog-pull-up' | 'catalog-shoulder-press' | 'neck-wall-posture' | 'catalog-dip' | 'catalog-seated-row' | 'shoulder-wall-slide' | 'catalog-lat-pulldown' | 'catalog-leg-extension' | 'catalog-bench-press' | 'catalog-squat' | 'shoulder-neck-band-row-low' | 'shoulder-neck-serratus-wall-push' | 'hip-sit-to-stand' | 'ankle-calf-raise' | 'shoulder-standing-arm-swings' | 'knee-calf-raise' | 'ankle-seated-soleus-raise';
export function isExerciseQuickRecordId(id: string): id is ExerciseQuickRecordId {
  return id === 'catalog-side-squat' || id === 'catalog-pull-up' || id === 'catalog-shoulder-press' || id === 'neck-wall-posture' || id === 'catalog-dip' || id === 'catalog-seated-row' || id === 'shoulder-wall-slide' || id === 'catalog-lat-pulldown' || id === 'catalog-leg-extension' || id === 'catalog-bench-press' || id === 'catalog-squat' || id === 'shoulder-neck-band-row-low' || id === 'shoulder-neck-serratus-wall-push' || id === 'hip-sit-to-stand' || id === 'ankle-calf-raise' || id === 'shoulder-standing-arm-swings' || id === 'knee-calf-raise' || id === 'ankle-seated-soleus-raise';
}

interface ExerciseQuickSet {
  reps?: number;
  holdSeconds?: number;
  durationSeconds?: number;
  equipmentId?: string;
  equipment?: string;
  grip?: string;
  weightKg?: number;
}

/** Prepare one explicitly completed record; no storage access or implied dose. */
export function buildExerciseQuickDraft(
  identity: Pick<ManualWorkoutDraft, 'id' | 'date' | 'createdAt'>,
  exerciseId: ExerciseQuickRecordId,
  title: string,
  rows: readonly ExerciseQuickSet[],
): ManualWorkoutDraft | null {
  if (!isExerciseQuickRecordId(exerciseId)) return null;
  const sets: ManualSet[] = [];
  for (const { reps, holdSeconds, durationSeconds, equipmentId, equipment, grip, weightKg } of rows) {
    if (exerciseId === 'shoulder-standing-arm-swings') {
      if (durationSeconds === undefined || reps !== undefined || holdSeconds !== undefined ||
        equipmentId !== undefined || equipment !== undefined || grip !== undefined || weightKg !== undefined) return null;
      sets.push({ durationSeconds });
      continue;
    }
    if (durationSeconds !== undefined) return null;
    if (exerciseId === 'neck-wall-posture') {
      if (holdSeconds === undefined || reps !== undefined || equipmentId !== undefined ||
        equipment !== undefined || grip !== undefined || weightKg !== undefined) return null;
      sets.push({ holdSeconds });
      continue;
    }
    if (holdSeconds !== undefined || reps === undefined || !Number.isInteger(reps) || reps < 1 || reps > 1000) return null;
    if (equipmentId !== undefined && !equipmentChoiceIds.some(id => id === equipmentId)) return null;
    sets.push({ reps, equipmentId, equipment: equipment?.trim(), grip: grip?.trim(), weightKg });
  }
  const exercise = { exerciseId, name: title.trim(), equipment: '', sets,
    ...(exerciseId === 'catalog-side-squat' ? { repBasis: 'per-side' as const } : {}) };
  if (!validManualWorkout({ ...identity, exercises: [exercise] })) return null;
  const draft = draftExercise(exercise);
  return { ...identity, revision: 0, cyclingConfirmed: false, exercises: [{ ...draft, sets: draft.sets.map(set => ({ ...set, completed: true })) }] };
}
