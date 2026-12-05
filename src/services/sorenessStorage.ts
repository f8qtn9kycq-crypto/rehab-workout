import { anatomicalRegions, type AnatomicalRegionId } from '../data/anatomicalRegions';
import { sorenessRegions } from '../data/sorenessRegions';

export const SORENESS_KEY = 'rehab.sorenessEntries.v1';
export const SORENESS_V2_KEY = 'rehab.sorenessEntries.v2';
export const MAX_ENTRIES = 200;
export const MAX_TRACKED_IDENTITIES = 2000;
export const MAX_NOTE = 500;
export const symptoms = ['sore', 'pain', 'tight', 'sharp', 'numb'] as const;
export type SorenessSymptom = typeof symptoms[number];
interface SorenessRegionFields {
  regionId: AnatomicalRegionId;
  tissue: 'muscle' | 'joint';
  severity: number;
  symptoms: SorenessSymptom[];
  note?: string;
}
/** 舊紀錄未記錄前後側；讀取時不推測或補上 view。 */
export interface LegacySorenessRegion extends SorenessRegionFields {
  view?: undefined;
  side: 'left' | 'right';
}
export interface NewSorenessRegion extends SorenessRegionFields {
  view: 'F' | 'B';
  side: 'left' | 'right' | 'center';
}
export type SorenessRegion = LegacySorenessRegion | NewSorenessRegion;
export const bodyResponseSources = ['daily', 'guided-training', 'manual-workout', 'breathing', 'calf-guide'] as const;
export type BodyResponseSource = typeof bodyResponseSources[number];
export interface BodyResponseContext { source: BodyResponseSource; linkedRecordId?: string; manualExerciseLink?: string; label?: string }
export function validBodyResponseContext(value: unknown): value is BodyResponseContext {
  if (!value || typeof value !== 'object') return false;
  const context = value as BodyResponseContext;
  if (!bodyResponseSources.includes(context.source)) return false;
  if (context.linkedRecordId !== undefined && (typeof context.linkedRecordId !== 'string' || !/^(training:[^\s]{1,160}|manual:[^\s]{1,160}:\d+|breathing:[^\s]{1,160}|calf-guide:[^\s]{1,160})$/.test(context.linkedRecordId))) return false;
  // Additive metadata: older readers can still read the observation and show both rows.
  if (context.manualExerciseLink !== undefined && (context.source !== 'manual-workout' || context.linkedRecordId !== undefined
    || typeof context.manualExerciseLink !== 'string' || !/^manual-instance:[a-zA-Z0-9_-]{1,64}:[a-zA-Z0-9_-]{1,64}$/.test(context.manualExerciseLink))) return false;
  return context.label === undefined || (typeof context.label === 'string' && context.label.length <= 160);
}
export interface SorenessEntry { id: string; date: string; createdAt: string; regions: SorenessRegion[]; context?: BodyResponseContext }
export interface NewSorenessEntry extends SorenessEntry { regions: NewSorenessRegion[] }
interface LegacySorenessEntry extends SorenessEntry { regions: LegacySorenessRegion[] }
interface SorenessV2Envelope { schemaVersion: 2 | 3; entries: NewSorenessEntry[]; deletedLegacyIds: string[]; importedLegacyEntries?: LegacySorenessEntry[] }
export type StorageError = 'invalid' | 'corrupt' | 'capacity' | 'read-failed' | 'write-failed';
export type WriteResult = { ok: true } | { ok: false; error: StorageError };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function localSorenessDate(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
export function initialObservationDate(value: string | null, today = localSorenessDate()): string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value > today) return today;
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isFinite(parsed.getTime()) && localSorenessDate(parsed) === value ? value : today;
}
export function sorenessId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
function validEntry(value: unknown, version: 1 | 2): value is SorenessEntry {
  if (!value || typeof value !== 'object') return false;
  const e = value as SorenessEntry;
  if (typeof e.id !== 'string' || !uuid.test(e.id) || typeof e.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(e.date)) return false;
  const date = new Date(`${e.date}T12:00:00`);
  if (!Number.isFinite(date.getTime()) || localSorenessDate(date) !== e.date) return false;
  if (typeof e.createdAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(e.createdAt) || !Number.isFinite(Date.parse(e.createdAt)) || new Date(e.createdAt).toISOString() !== e.createdAt) return false;
  if (e.context !== undefined) {
    if (version === 1 || !validBodyResponseContext(e.context)) return false;
  }
  if (!Array.isArray(e.regions) || !e.regions.length || e.regions.length > (version === 1 ? 74 : 95)) return false;
  const keys = new Set<string>();
  for (const r of e.regions) {
    if (!r || typeof r !== 'object') return false;
    if (version === 1) {
      if (r.view !== undefined || !['left', 'right'].includes(r.side) || !anatomicalRegions.some(a => a.id === r.regionId && a.tissue === r.tissue)) return false;
    } else {
      if (r.view !== 'F' && r.view !== 'B') return false;
      if (!['left', 'right', 'center'].includes(r.side)) return false;
      if (r.side === 'center' && (r.view !== 'B' || !['jNeck', 'jThoracic', 'jLumbar'].includes(r.regionId))) return false;
      const region = sorenessRegions.find(a => a.id === r.regionId && a.tissue === r.tissue);
      const paths: Partial<Record<'F' | 'B', Partial<Record<NewSorenessRegion['side'], string>>>> | undefined = region?.paths;
      if (!paths?.[r.view]?.[r.side]) return false;
    }
    const key = `${r.view ?? 'legacy'}.${r.regionId}.${r.side}`;
    if (keys.has(key)) return false;
    keys.add(key);
    if (!Number.isInteger(r.severity) || r.severity < 0 || r.severity > 10 || !Array.isArray(r.symptoms) || r.symptoms.some(s => !symptoms.includes(s)) || new Set(r.symptoms).size !== r.symptoms.length || (r.note !== undefined && (typeof r.note !== 'string' || r.note.length > MAX_NOTE))) return false;
  }
  return true;
}
function validLegacySorenessEntry(value: unknown): value is LegacySorenessEntry { return validEntry(value, 1); }
export function validNewSorenessEntry(value: unknown): value is NewSorenessEntry { return validEntry(value, 2); }
export function validSorenessEntry(value: unknown): value is SorenessEntry {
  return validLegacySorenessEntry(value) || validNewSorenessEntry(value);
}
interface StorageState { legacy: LegacySorenessEntry[]; v2: SorenessV2Envelope; entries: SorenessEntry[] }
type ReadState = { ok: true; state: StorageState } | { ok: false; error: StorageError };
function readState(): ReadState {
  let legacyRaw: string | null, v2Raw: string | null;
  try {
    legacyRaw = window.localStorage.getItem(SORENESS_KEY);
    v2Raw = window.localStorage.getItem(SORENESS_V2_KEY);
  } catch { return { ok: false, error: 'read-failed' }; }
  try {
    const legacy: unknown = legacyRaw === null ? [] : JSON.parse(legacyRaw);
    const value: unknown = v2Raw === null ? { schemaVersion: 2, entries: [], deletedLegacyIds: [] } : JSON.parse(v2Raw);
    if (!Array.isArray(legacy) || legacy.length > MAX_ENTRIES || !legacy.every(validLegacySorenessEntry) || new Set(legacy.map(e => e.id)).size !== legacy.length) return { ok: false, error: 'corrupt' };
    if (!value || typeof value !== 'object') return { ok: false, error: 'corrupt' };
    const v2 = value as SorenessV2Envelope;
    if ((v2.schemaVersion !== 2 && v2.schemaVersion !== 3) || !Array.isArray(v2.entries) || v2.entries.length > MAX_ENTRIES || !v2.entries.every(validNewSorenessEntry) || new Set(v2.entries.map(e => e.id)).size !== v2.entries.length || !Array.isArray(v2.deletedLegacyIds) || v2.deletedLegacyIds.length > MAX_TRACKED_IDENTITIES || v2.deletedLegacyIds.some(id => typeof id !== 'string' || !uuid.test(id)) || new Set(v2.deletedLegacyIds).size !== v2.deletedLegacyIds.length) return { ok: false, error: 'corrupt' };
    const imported = v2.importedLegacyEntries === undefined ? [] : v2.importedLegacyEntries;
    if (!Array.isArray(imported) || imported.length > MAX_ENTRIES || !imported.every(validLegacySorenessEntry) || new Set(imported.map(e => e.id)).size !== imported.length) return { ok: false, error: 'corrupt' };
    const legacyIds = new Set(legacy.map(e => e.id));
    if (imported.some(e => legacyIds.has(e.id))) return { ok: false, error: 'corrupt' };
    for (const entry of imported) legacyIds.add(entry.id);
    // 跨鍵重複也可能代表資料衝突；不可用覆蓋或 tombstone 掩蓋。
    if (v2.entries.some(e => legacyIds.has(e.id))) return { ok: false, error: 'corrupt' };
    const deleted = new Set(v2.deletedLegacyIds);
    if (new Set([...legacy, ...imported, ...v2.entries].map(entry => entry.id).concat(v2.deletedLegacyIds)).size > MAX_TRACKED_IDENTITIES) return { ok: false, error: 'corrupt' };
    const entries = [...v2.entries, ...[...legacy, ...imported].filter(e => !deleted.has(e.id))];
    if (entries.length > MAX_ENTRIES) return { ok: false, error: 'corrupt' };
    return { ok: true, state: { legacy, v2, entries } };
  } catch { return { ok: false, error: 'corrupt' }; }
}
export function readSorenessEntries(): { entries: SorenessEntry[]; error?: StorageError } {
  const result = readState();
  return result.ok ? { entries: result.state.entries } : { entries: [], error: result.error };
}
function extendedSchemaRequired(state: StorageState, imported = state.v2.importedLegacyEntries, deleted = state.v2.deletedLegacyIds): boolean {
  return state.v2.schemaVersion === 3 || Boolean(imported?.length) || deleted.some(id => !state.legacy.some(entry => entry.id === id));
}
function write(state: StorageState, entries: NewSorenessEntry[], deletedLegacyIds = state.v2.deletedLegacyIds, importedLegacyEntries = state.v2.importedLegacyEntries): WriteResult {
  // Restore honors every validated local tombstone, even without its payload.
  // All subsequent writes must preserve the same authoritative deletion set.
  const retained = deletedLegacyIds;
  // Imported legacy payloads stay in their own collection, including deleted IDs.
  // Never drop a real tombstone to make room: reject before the single atomic write.
  if ((importedLegacyEntries?.length ?? 0) > MAX_ENTRIES) return { ok: false, error: 'capacity' };
  const trackedIds = new Set([...state.legacy, ...entries, ...(importedLegacyEntries ?? [])].map(entry => entry.id));
  for (const id of retained) trackedIds.add(id);
  if (trackedIds.size > MAX_TRACKED_IDENTITIES) return { ok: false, error: 'capacity' };
  // Old v2 bundles reject schema 3 before writing, instead of dropping fields or tombstones.
  const schemaVersion = extendedSchemaRequired(state, importedLegacyEntries, retained) ? 3 : 2;
  const envelope: SorenessV2Envelope = { schemaVersion, entries, deletedLegacyIds: retained, ...(importedLegacyEntries ? { importedLegacyEntries } : {}) };
  // 只以一次寫入更新 v2；v1 原始 bytes 永不改寫。
  try { window.localStorage.setItem(SORENESS_V2_KEY, JSON.stringify(envelope)); return { ok: true }; }
  catch { return { ok: false, error: 'write-failed' }; }
}
export function saveSorenessEntry(entry: SorenessEntry): WriteResult {
  const result = readState();
  if (!result.ok) return { ok: false, error: result.error };
  const state = result.state;
  // 只有新增紀錄受到今天日期限制；既存紀錄可在時鐘倒退後讀取及刪除。
  if (!validNewSorenessEntry(entry) || entry.date > localSorenessDate() || [...state.legacy, ...(state.v2.importedLegacyEntries ?? []), ...state.v2.entries].some(e => e.id === entry.id) || state.v2.deletedLegacyIds.includes(entry.id)) return { ok: false, error: 'invalid' };
  if (state.entries.length >= MAX_ENTRIES) return { ok: false, error: 'capacity' };
  return write(state, [entry, ...state.v2.entries]);
}
export function deleteSorenessEntry(id: string): WriteResult {
  const result = readState();
  if (!result.ok) return { ok: false, error: result.error };
  const state = result.state;
  if (!state.entries.some(e => e.id === id)) return { ok: false, error: 'invalid' };
  return write(state, state.v2.entries.filter(e => e.id !== id), [...state.v2.deletedLegacyIds, id]);
}

/** Visible-entry snapshots only. Source tombstones never delete destination data. */
export function validSorenessBackup(value: unknown): value is { format: 'rehab.sorenessEntries'; schemaVersion: 1 | 2; entries: SorenessEntry[] } {
  if (!value || typeof value !== 'object') return false;
  const backup = value as { format?: unknown; schemaVersion?: unknown; entries?: unknown };
  if (backup.format !== 'rehab.sorenessEntries' || (backup.schemaVersion !== 1 && backup.schemaVersion !== 2) || !Array.isArray(backup.entries) || backup.entries.length > MAX_ENTRIES) return false;
  // Accept the original v1 backup without assigning a view to its entries.
  const valid = backup.schemaVersion === 1 ? validLegacySorenessEntry : validSorenessEntry;
  return backup.entries.every(valid) && new Set(backup.entries.map(e => e.id)).size === backup.entries.length;
}
export type RestoreResult = { ok: true; added: number; skipped: number } | { ok: false; error: StorageError };
/** Re-read both keys and validate every candidate before one additive v2 write. */
export function restoreSorenessBackup(value: unknown): RestoreResult {
  const result = readState();
  if (!result.ok) return { ok: false, error: result.error };
  if (!validSorenessBackup(value)) return { ok: false, error: 'invalid' };
  const state = result.state;
  const existing = new Set([...state.legacy, ...(state.v2.importedLegacyEntries ?? []), ...state.v2.entries].map(e => e.id));
  for (const id of state.v2.deletedLegacyIds) existing.add(id);
  const additions = value.entries.filter(e => !existing.has(e.id));
  if (state.entries.length + additions.length > MAX_ENTRIES) return { ok: false, error: 'capacity' };
  const addedLegacy = additions.filter(validLegacySorenessEntry);
  const imported = [...(state.v2.importedLegacyEntries ?? []), ...addedLegacy];
  if (imported.length > MAX_ENTRIES) return { ok: false, error: 'capacity' };
  const needsVersionProtection = state.v2.schemaVersion === 2 && extendedSchemaRequired(state, imported);
  if (additions.length || needsVersionProtection) {
    const written = write(state, [...state.v2.entries, ...additions.filter(validNewSorenessEntry)], state.v2.deletedLegacyIds, imported.length ? imported : state.v2.importedLegacyEntries);
    if (!written.ok) return written;
  }
  return { ok: true, added: additions.length, skipped: value.entries.length - additions.length };
}
