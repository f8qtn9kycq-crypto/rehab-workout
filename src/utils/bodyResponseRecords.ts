import type { ManualExercise, ManualWorkout } from '../services/manualWorkoutStorage';
import type { SorenessEntry } from '../services/sorenessStorage';
import type { BodyArea, TrainingLogEntry } from '../types/rehab';
import type { BreathingLogEntry } from '../services/breathingLogStorage';

/** 連結使用本 adapter 的完整 ID；不按日期、分數或名稱推測關係。 */
export type LinkedSorenessEntry = SorenessEntry & { linkedRecordId?: string; context?: { linkedRecordId?: string } };

interface BodyResponseRecordFields {
  id: string;
  /** 觀察日期（使用本地日曆日），與建立時間分開排序。 */
  date: string;
  createdAt: string;
}

export type BodyResponseRecord =
  | (BodyResponseRecordFields & { source: 'soreness'; entry: LinkedSorenessEntry })
  | (BodyResponseRecordFields & { source: 'training'; log: TrainingLogEntry; painAfter: number; bodyArea: BodyArea })
  | (BodyResponseRecordFields & { source: 'manual'; workout: ManualWorkout; exercise: ManualExercise; exerciseIndex: number; painAfter: number; bodyArea?: BodyArea })
  | (BodyResponseRecordFields & { source: 'breathing'; log: BreathingLogEntry; painAfter: number });

function observationDate(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return value;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** 純呈現模型：不讀寫儲存空間，不回填來源資料或推測解剖位置。 */
export function buildBodyResponseRecords(
  sorenessEntries: readonly LinkedSorenessEntry[],
  logs: readonly TrainingLogEntry[],
  manualWorkouts: readonly ManualWorkout[],
  breathingLogs: readonly BreathingLogEntry[] = [],
): BodyResponseRecord[] {
  const linkedIds = new Set(sorenessEntries.map(entry => entry.context?.linkedRecordId ?? entry.linkedRecordId).filter((id): id is string => typeof id === 'string'));
  const records: BodyResponseRecord[] = sorenessEntries.map(entry => ({
    id: `soreness:${entry.id}`, source: 'soreness', date: entry.date, createdAt: entry.createdAt, entry,
  }));
  for (const log of logs) {
    const id = `training:${log.id}`;
    if (linkedIds.has(id) || typeof log.painAfter !== 'number' || !Number.isFinite(log.painAfter)) continue;
    records.push({ id, source: 'training', date: observationDate(log.date ?? log.completedAt), createdAt: log.completedAt, log, painAfter: log.painAfter, bodyArea: log.bodyArea });
  }
  for (const workout of manualWorkouts) {
    workout.exercises.forEach((exercise, exerciseIndex) => {
      // 手動紀錄沒有獨立 exercise record ID；使用已存快照中的位置，不能用 catalog ID 或名稱合併。
      const id = `manual:${workout.id}:${exerciseIndex}`;
      if (linkedIds.has(id) || typeof exercise.painAfter !== 'number' || !Number.isFinite(exercise.painAfter)) return;
      records.push({ id, source: 'manual', date: workout.date, createdAt: workout.createdAt, workout, exercise, exerciseIndex, painAfter: exercise.painAfter, bodyArea: exercise.bodyArea });
    });
  }
  for (const log of breathingLogs) {
    const id = `breathing:${log.id}`;
    if (linkedIds.has(id)) continue;
    records.push({ id, source: 'breathing', date: log.date, createdAt: log.endedAt, log, painAfter: log.painAfter });
  }
  return records.sort((a, b) => b.date.localeCompare(a.date)
    || (Date.parse(b.createdAt) - Date.parse(a.createdAt)));
}
