import { notifyManualRuntimeChanged, refreshManualRuntime } from './manualWorkoutRuntime';
import { clearManualWorkoutData, MANUAL_HISTORY_KEY, MANUAL_DRAFTS_KEY } from './manualWorkoutPersistence';
import { clearFunctionalTestData, FUNCTIONAL_TEST_KEY } from './functionalTestPersistence';

const APP_STORAGE_KEYS = [
  'rehab.sorenessEntries.v1',
  'rehab.sorenessEntries.v2',
  'rehab.savedRoutines.v1',
  'rehab.favoriteExercises.v1',
  'rehab.trainingGoals.v1',
  'rehab.customExercises.v1',
  MANUAL_HISTORY_KEY,
  MANUAL_DRAFTS_KEY,
  'rehab.activities.v1',
  'rehab.weeklyActivityPlan.v1',
  'rehab.trainingLogs.v1',
  'rehab.trainingLogs.v2',
  'rehab.functionalOutcomes.v1',
  'rehab.functionalOutcomes.v2',
  FUNCTIONAL_TEST_KEY,
  'rehab.safetyGate.v1',
  'rehab.onboardingSeen.v1',
  'rehab.assessment.v1',
  'rehab.language.v1',
  'cyfit-daily:v1:logs',
  'cyfit-daily:v1:draft',
] as const;

export type AppStorageKey = (typeof APP_STORAGE_KEYS)[number];

export interface ClearLocalDataResult {
  clearedKeys: AppStorageKey[];
  failedKeys: AppStorageKey[];
}

export function getAppStorageKeys(): AppStorageKey[] {
  return [...APP_STORAGE_KEYS];
}

export function safeGetItem(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function safeSetItem(key: string, value: string): boolean {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function safeRemoveItem(key: string): boolean {
  try {
    window.localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function safeReadJson<T>(key: string, fallback: T): T {
  const raw = safeGetItem(key);
  if (!raw) return fallback;

  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function clearRehabLocalData(): Promise<ClearLocalDataResult> {
  const result = getAppStorageKeys().filter(key => key !== FUNCTIONAL_TEST_KEY && key !== MANUAL_HISTORY_KEY && key !== MANUAL_DRAFTS_KEY).reduce<ClearLocalDataResult>(
    (result, key) => {
      if (safeRemoveItem(key)) {
        result.clearedKeys.push(key);
      } else {
        result.failedKeys.push(key);
      }

      return result;
    },
    { clearedKeys: [], failedKeys: [] },
  );
  const [ankle, manual] = await Promise.all([
    clearFunctionalTestData().catch(() => false),
    clearManualWorkoutData().catch(() => ({ history: false, drafts: false })),
  ]);
  (ankle ? result.clearedKeys : result.failedKeys).push(FUNCTIONAL_TEST_KEY);
  (manual.history ? result.clearedKeys : result.failedKeys).push(MANUAL_HISTORY_KEY);
  (manual.drafts ? result.clearedKeys : result.failedKeys).push(MANUAL_DRAFTS_KEY);
  await refreshManualRuntime();
  notifyManualRuntimeChanged();
  return result;
}
