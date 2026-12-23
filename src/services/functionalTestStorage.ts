import { canRecordAnkleMobility, getSafetyStatus } from '../utils/safety';
import { FUNCTIONAL_TEST_KEY, notifyFunctionalTestsChanged, transactFunctionalTests } from './functionalTestPersistence';
export { FUNCTIONAL_TEST_KEY, createFunctionalTestId, subscribeFunctionalTestsChanged } from './functionalTestPersistence';
export const ANKLE_MOBILITY_METHOD = 'half-kneeling';
// Input sanity cap only; existing stored measurements remain readable, including older values.
export const MAX_ANKLE_INPUT_CM = 50;
export const ANKLE_SIDES = ['left', 'right'] as const;

type Side = typeof ANKLE_SIDES[number];
export type AnkleSymptom = 'none' | 'present';
type SideResult = { cm: number | null; symptom: AnkleSymptom | null };
export type AnkleMobilityResult = Record<Side, SideResult>;
export type AnkleMobilityEntry = AnkleMobilityResult & { measuredAt: string; method?: typeof ANKLE_MOBILITY_METHOD };

export function parseAnkleDistance(raw: string): number | null {
  const token = raw.trim().replace(',', '.');
  if (!/^(?:\d+(?:\.\d)?|\.\d)$/.test(token)) return null;
  const cm = Number(token);
  return isDistance(cm) && cm <= MAX_ANKLE_INPUT_CM ? cm : null;
}

function isDistance(cm: unknown): cm is number {
  return typeof cm === 'number' && cm >= 0 && Number.isSafeInteger(cm * 10);
}

function isSide(value: unknown): value is SideResult {
  if (!value || typeof value !== 'object' || !('cm' in value) || !('symptom' in value)) return false;
  return (value.cm === null || isDistance(value.cm))
    && (value.symptom === null || value.symptom === 'none' || value.symptom === 'present');
}

function hasResult(result: AnkleMobilityResult): boolean {
  return ANKLE_SIDES.some((side) => result[side].cm !== null || result[side].symptom !== null);
}

function isEntry(value: unknown): value is AnkleMobilityEntry {
  return !!value && typeof value === 'object' && 'measuredAt' in value
    && typeof value.measuredAt === 'string' && Number.isFinite(Date.parse(value.measuredAt))
    && (!('method' in value) || value.method === ANKLE_MOBILITY_METHOD)
    && 'left' in value && isSide(value.left) && 'right' in value && isSide(value.right)
    && hasResult({ left: value.left, right: value.right });
}

type StoredRecord = { id: string; entry: AnkleMobilityEntry };
type StoredState = { version: 1; epoch: string; clearedAt: number | null; records: StoredRecord[] };
export type AnkleMobilitySnapshot = { epoch: string; entries: AnkleMobilityEntry[]; legacyStatus: 'unchanged' | 'changed' | 'afterClear' | 'unknown' };
export type AnkleMobilityReadResult = { status: 'ready'; snapshot: AnkleMobilitySnapshot } | { status: 'failed' };
export type AnkleMobilitySaveResult =
  | { status: 'saved'; snapshot: AnkleMobilitySnapshot }
  | { status: 'failed' | 'screeningRequired' | 'stale' };

function isStoredState(raw: unknown): raw is StoredState {
  if (!raw || typeof raw !== 'object' || !('version' in raw) || raw.version !== 1
    || !('epoch' in raw) || typeof raw.epoch !== 'string' || !raw.epoch
    || !('clearedAt' in raw) || !(raw.clearedAt === null || (typeof raw.clearedAt === 'number' && Number.isFinite(raw.clearedAt)))
    || !('records' in raw) || !Array.isArray(raw.records)) return false;
  const ids = new Set<string>();
  return raw.records.every((row: unknown) => {
    if (!row || typeof row !== 'object' || !('id' in row) || typeof row.id !== 'string' || !row.id || ids.has(row.id)
      || !('entry' in row) || !isEntry(row.entry)) return false;
    ids.add(row.id);
    return true;
  });
}

function initialize(raw: unknown, write: (state: StoredState) => void): StoredState | null {
  if (raw !== undefined) return isStoredState(raw) ? raw : null;
  try {
    const legacy = window.localStorage.getItem(FUNCTIONAL_TEST_KEY);
    const value: unknown = legacy === null ? [] : JSON.parse(legacy);
    if (!Array.isArray(value) || !value.every(isEntry)) return null;
    // Old entries retain their exact values/order and separate standing protocol. IDs are metadata.
    const state: StoredState = {
      version: 1, epoch: 'initial', clearedAt: null,
      records: value.map((entry, index) => ({ id: `legacy:${index}`, entry })),
    };
    write(state);
    return state;
  } catch { return null; }
}

// Legacy storage is diagnostic only after initial import. Do not silently treat later old-preview
// writes (or removal) as current authoritative data, and never reimport after explicit reset.
function legacyStatus(state: StoredState): AnkleMobilitySnapshot['legacyStatus'] {
  try {
    const raw = window.localStorage.getItem(FUNCTIONAL_TEST_KEY);
    const legacy = raw === null ? [] : JSON.parse(raw);
    const imported = state.records.filter(row => row.id.startsWith('legacy:')).map(row => row.entry);
    if (JSON.stringify(legacy) === JSON.stringify(imported)) return 'unchanged';
    return state.clearedAt === null ? 'changed' : 'afterClear';
  } catch { return 'unknown'; }
}

function snapshot(state: StoredState): AnkleMobilitySnapshot {
  return { epoch: state.epoch, entries: state.records.map(row => row.entry), legacyStatus: legacyStatus(state) };
}

export async function getAnkleMobilityEntries(): Promise<AnkleMobilityReadResult> {
  return await transactFunctionalTests((raw, write): AnkleMobilityReadResult => {
    const state = initialize(raw, write);
    return state ? { status: 'ready', snapshot: snapshot(state) } : { status: 'failed' };
  }) ?? { status: 'failed' };
}

function sameResult(a: AnkleMobilityResult, b: AnkleMobilityResult): boolean {
  return ANKLE_SIDES.every(side => a[side].cm === b[side].cm && a[side].symptom === b[side].symptom);
}

/** The form supplies an epoch and one stable attempt ID, including on retry. */
export async function saveAnkleMobilityEntry(result: AnkleMobilityResult, expectedEpoch: string, id: string): Promise<AnkleMobilitySaveResult> {
  if (!isSide(result.left) || !isSide(result.right) || !hasResult(result) || !/^[0-9a-f]{32}$/.test(id)) return { status: 'failed' };
  const outcome = await transactFunctionalTests((raw, write): AnkleMobilitySaveResult => {
    const state = initialize(raw, write);
    if (!state) return { status: 'failed' };
    if (state.epoch !== expectedEpoch) return { status: 'stale' };
    // Re-read current safety inside the transaction. After reset, do not accept a cached, old confirmation.
    const safety = getSafetyStatus();
    const confirmedAt = Date.parse(safety.completedAt ?? '');
    if (!canRecordAnkleMobility(safety) || (state.clearedAt !== null
      && (!Number.isFinite(confirmedAt) || confirmedAt <= state.clearedAt))) return { status: 'screeningRequired' };
    const existing = state.records.find(row => row.id === id);
    if (existing) return sameResult(existing.entry, result)
      ? { status: 'saved', snapshot: snapshot(state) } : { status: 'failed' };
    if (ANKLE_SIDES.some(side => result[side].cm !== null && result[side].cm! > MAX_ANKLE_INPUT_CM)) return { status: 'failed' };
    const entry: AnkleMobilityEntry = { ...result, method: ANKLE_MOBILITY_METHOD, measuredAt: new Date().toISOString() };
    const next: StoredState = { ...state, records: [{ id, entry }, ...state.records] };
    write(next);
    return { status: 'saved', snapshot: snapshot(next) };
  });
  if (outcome?.status === 'saved') notifyFunctionalTestsChanged();
  return outcome ?? { status: 'failed' };
}

export function getHalfKneelingEntries(entries: AnkleMobilityEntry[]): AnkleMobilityEntry[] {
  return entries.filter((entry) => entry.method === ANKLE_MOBILITY_METHOD);
}

export function getPreviousStandingEntries(entries: AnkleMobilityEntry[]): AnkleMobilityEntry[] {
  // The retired preview recorded standing measurements without a method field.
  return entries.filter((entry) => entry.method === undefined);
}

export function getAnkleDistanceTrend(entries: AnkleMobilityEntry[], side: Side) {
  const [latest, previous] = getHalfKneelingEntries(entries)
    .sort((a, b) => Date.parse(b.measuredAt) - Date.parse(a.measuredAt))
    .map((entry) => entry[side].cm)
    .filter((cm): cm is number => cm !== null);
  return latest === undefined || previous === undefined
    ? null
    : { previous, latest, change: Math.round((latest - previous) * 10) / 10 };
}

// Compare sides only when both distances are in the same record.
export function getAnkleSideDifference(entry: AnkleMobilityResult) {
  if (entry.left.cm === null || entry.right.cm === null) return null;
  const difference = Math.round(entry.right.cm * 10) - Math.round(entry.left.cm * 10);
  const side = difference === 0 ? 'equal' : difference < 0 ? 'left' : 'right';
  return { side, amount: Math.abs(difference) / 10 };
}
