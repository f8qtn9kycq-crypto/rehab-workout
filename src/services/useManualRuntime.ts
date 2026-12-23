import { useSyncExternalStore } from 'react';
import { getManualRuntimeSnapshot, subscribeManualRuntime } from './manualWorkoutRuntime';
export function useManualRuntime() {
  return useSyncExternalStore(subscribeManualRuntime, getManualRuntimeSnapshot, () => undefined);
}
