import { safeSetItem } from './localStorageService';

export const FUNCTIONAL_TEST_KEY = 'rehab.functionalTests.v1';
export const ANKLE_MOBILITY_METHOD = 'half-kneeling';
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
  return isDistance(cm) ? cm : null;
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

function readEntries(): AnkleMobilityEntry[] | null {
  try {
    const raw = window.localStorage.getItem(FUNCTIONAL_TEST_KEY);
    if (raw === null) return [];
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) && value.every(isEntry) ? value : null;
  } catch {
    return null;
  }
}

export function getAnkleMobilityEntries(): AnkleMobilityEntry[] {
  return readEntries() ?? [];
}

export function saveAnkleMobilityEntry(result: AnkleMobilityResult): AnkleMobilityEntry[] | null {
  if (!isSide(result.left) || !isSide(result.right) || !hasResult(result)) return null;
  const entries = readEntries();
  if (entries === null) return null;
  const next: AnkleMobilityEntry[] = [{ ...result, method: ANKLE_MOBILITY_METHOD, measuredAt: new Date().toISOString() }, ...entries];
  return safeSetItem(FUNCTIONAL_TEST_KEY, JSON.stringify(next)) ? next : null;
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
