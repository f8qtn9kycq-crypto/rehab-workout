import { safetyStorageKey } from '../data/safety';
import { safeGetItem, safeReadJson, safeRemoveItem, safeSetItem } from '../services/localStorageService';
import { shouldStopForPain, shouldUseRecoveryMode } from './painRules';

export interface SafetyStatus {
  completed: boolean;
  blocked: boolean;
  redFlags: string[];
  safetyDate?: string;
  completedAt?: string;
}

export interface CompleteSafetyGateInput {
  redFlags: string[];
}

type StoredSafetyStatus = Partial<SafetyStatus> & { pendingRecheck?: boolean };

let pendingRecheckInMemory = false;
const pendingSessionKey = 'rehab.safetyRecheckPending.session';

function readSessionPending(): boolean {
  try { return window.sessionStorage.getItem(pendingSessionKey) === '1'; }
  catch { return false; }
}

function setSessionPending(value: boolean): void {
  try {
    if (value) window.sessionStorage.setItem(pendingSessionKey, '1');
    else window.sessionStorage.removeItem(pendingSessionKey);
  } catch {
    // Guarded routes still verify the restored affirmative result is writable.
  }
}
const pendingSafetyStatus: SafetyStatus = { completed: false, blocked: true, redFlags: [] };
const defaultSafetyStatus: SafetyStatus = {
  completed: false,
  blocked: false,
  redFlags: [],
};

export function getTodaySafetyDate(date = new Date()): string {
  return date.toLocaleDateString('en-CA');
}

function getSafetyDateFromCompletedAt(completedAt?: string): string | undefined {
  if (!completedAt) return undefined;
  const parsed = new Date(completedAt);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return getTodaySafetyDate(parsed);
}

function normalizeSafetyStatus(rawStatus: Partial<SafetyStatus>): SafetyStatus {
  const redFlags = Array.isArray(rawStatus.redFlags) ? rawStatus.redFlags.map(String) : [];
  const completedAt = rawStatus.completedAt ? String(rawStatus.completedAt) : undefined;
  const safetyDate = rawStatus.safetyDate ? String(rawStatus.safetyDate) : getSafetyDateFromCompletedAt(completedAt);

  return {
    completed: Boolean(rawStatus.completed),
    blocked: Boolean(rawStatus.blocked),
    redFlags,
    safetyDate,
    completedAt,
  };
}

export function markSafetyRecheckPending(): void {
  const previous = safeReadJson<StoredSafetyStatus | null>(safetyStorageKey, null);
  pendingRecheckInMemory = true;
  if (previous?.pendingRecheck === true) return;
  // Preserve saved answers; never persist the user's draft warning selections.
  if (!safeSetItem(safetyStorageKey, JSON.stringify({ ...previous, pendingRecheck: true }))) {
    // Do not leave the affirmative result usable if replacement fails.
    if (!safeRemoveItem(safetyStorageKey)) setSessionPending(true);
  }
}

export function getSafetyStatus(): SafetyStatus {
  const parsed = safeReadJson<StoredSafetyStatus | null>(safetyStorageKey, null);
  if (pendingRecheckInMemory || readSessionPending() || parsed?.pendingRecheck === true) return pendingSafetyStatus;
  return parsed && typeof parsed === 'object' ? normalizeSafetyStatus(parsed) : defaultSafetyStatus;
}

// A restored affirmative result is not safe to use if this browser cannot
// invalidate it on a new warning. Call only from the guarded-route effect.
export function canUpdateSavedSafety(): boolean {
  const raw = safeGetItem(safetyStorageKey);
  if (!raw || !safeSetItem(safetyStorageKey, raw)) return false;
  const probeKey = `${safetyStorageKey}.writeProbe`;
  const probe = 'p'.repeat(128);
  if (!safeSetItem(probeKey, probe)) return false;
  const wrote = safeGetItem(probeKey) === probe;
  const removed = safeRemoveItem(probeKey);
  return wrote && removed;
}

export function saveSafetyStatus(input: CompleteSafetyGateInput): SafetyStatus {
  const completedAt = new Date().toISOString();
  const status: SafetyStatus = {
    completed: true,
    blocked: input.redFlags.length > 0,
    redFlags: input.redFlags,
    safetyDate: getTodaySafetyDate(),
    completedAt,
  };

  if (!safeSetItem(safetyStorageKey, JSON.stringify(status))) {
    pendingRecheckInMemory = true;
    if (!safeRemoveItem(safetyStorageKey)) setSessionPending(true);
    return pendingSafetyStatus;
  }
  pendingRecheckInMemory = false;
  setSessionPending(false);
  return readSessionPending() ? pendingSafetyStatus : status;
}

export function isSafetyGateCurrentForToday(status: SafetyStatus): boolean {
  return Boolean(status.completed && status.safetyDate === getTodaySafetyDate());
}

export function canEnterSession(status: SafetyStatus): boolean {
  return isSafetyGateCurrentForToday(status) && !status.blocked;
}

export { shouldStopForPain, shouldUseRecoveryMode };
