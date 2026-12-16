import SorenessTransferTools from '../components/SorenessTransferTools';
import SorenessTrends from '../components/SorenessTrends';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import AnatomicalBodyMap, { regionKey, type RegionSelection } from '../components/AnatomicalBodyMap';
import SorenessRegionEditor, { type DraftRegion } from '../components/SorenessRegionEditor';
import { useI18n } from '../services/i18n';
import { BREATHING_LOGS_KEY, breathingLogTitle, readBreathingLogs, type BreathingLogEntry } from '../services/breathingLogStorage';
import { SORENESS_KEY, SORENESS_V2_KEY, deleteSorenessEntry, initialObservationDate, localSorenessDate, readSorenessEntries, saveSorenessEntry, sorenessId, validBodyResponseContext, type SorenessEntry, type StorageError } from '../services/sorenessStorage';
import { sorenessPositionLabel } from '../utils/sorenessSelection';
import { sorenessTone } from '../utils/sorenessPresentation';
import { sorenessGuidance } from '../utils/sorenessGuidance';
import { recentSorenessEntries } from '../utils/sorenessHistory';
import { linkedBreathingId } from '../utils/bodyResponseRecords';
export function BreathingSorenessPanel() {
  const { hash } = useLocation();
  const { t } = useI18n();
  const id = new URLSearchParams(hash.slice(1)).get('record');
  const [, setRecordRevision] = useState(0);
  let embedded = false;
  try {
    const parent = window.parent.location;
    embedded = window.parent !== window && window.parent === window.top && parent.origin === window.location.origin
      && /^\/breathing\/(?:index\.html)?$/.test(parent.pathname);
  } catch { /* A different origin cannot use this panel. */ }
  useEffect(() => {
    document.body.classList.add('inline-breathing-response');
    function refresh() { setRecordRevision(revision => revision + 1); }
    function refreshFromStorage(event: StorageEvent) {
      if (event.key === null || event.key === BREATHING_LOGS_KEY) refresh();
    }
    window.addEventListener('storage', refreshFromStorage);
    window.addEventListener('pageshow', refresh);
    return () => {
      document.body.classList.remove('inline-breathing-response');
      window.removeEventListener('storage', refreshFromStorage);
      window.removeEventListener('pageshow', refresh);
    };
  }, []);
  const record = embedded && id && /^[A-Za-z0-9._-]{1,160}$/.test(id) ? readBreathingLogs().logs.find(log => log.id === id) : undefined;
  if (!record) return <div data-inline-breathing-panel className="flow-root p-2" role="alert">{t('bodyResponses.breathingRecordUnavailable')}</div>;
  return <SorenessMapPage key={record.id} breathingRecord={record} onBreathingRecordUnavailable={() => setRecordRevision(revision => revision + 1)} />;
}

export default function SorenessMapPage({ breathingRecord, onBreathingRecordUnavailable }: { breathingRecord?: BreathingLogEntry; onBreathingRecordUnavailable?: () => void } = {}) {
  const { t, language } = useI18n();
  const [params] = useSearchParams();
  const [stored, setStored] = useState(readSorenessEntries);
  useEffect(() => {
    if (!breathingRecord) return;
    function refresh(event: StorageEvent) {
      if (event.key === null || event.key === SORENESS_KEY || event.key === SORENESS_V2_KEY) setStored(readSorenessEntries());
    }
    window.addEventListener('storage', refresh);
    return () => window.removeEventListener('storage', refresh);
  }, [breathingRecord]);
  const [regions, setRegions] = useState<DraftRegion[]>([]);
  const [active, setActive] = useState<string>();
  const observedOn = breathingRecord?.date ?? (params.has('source') ? params.get('observedOn') : null);
  const dateInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<StorageError>();
  const [saved, setSaved] = useState(false);
  const [visibleCount, setVisibleCount] = useState(10);
  const submitLock = useRef(false);
  const entryId = useRef<string | undefined>(undefined);
  const createdAt = useRef<string | undefined>(undefined);
  const mapSection = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const current = regions.find(r => regionKey(r) === active);
  function select(selection: RegionSelection) {
    const key = regionKey(selection);
    if (!regions.some(r => regionKey(r) === key)) setRegions(previous => [...previous, { ...selection, symptoms: [] }]);
    setActive(key);
  }
  function showError(value: StorageError) {
    setError(value);
    requestAnimationFrame(() => errorRef.current?.focus());
  }
  function save() {
    if (submitLock.current) return;
    if (breathingRecord && !readBreathingLogs().logs.some(log => log.id === breathingRecord.id)) {
      onBreathingRecordUnavailable?.();
      return;
    }
    const incomplete = regions.find(r => r.severity === undefined);
    if (incomplete) { setActive(regionKey(incomplete)); showError('invalid'); return; }
    const date = dateInput.current?.value;
    if (!date) { showError('invalid'); return; }
    submitLock.current = true;
    try {
      entryId.current ??= sorenessId();
      createdAt.current ??= new Date().toISOString();
      const entry = { id: entryId.current, createdAt: createdAt.current, date, regions, ...(context ? { context } : {}) } as SorenessEntry;
      const result = saveSorenessEntry(entry);
      if (!result.ok) { showError(result.error); submitLock.current = false; return; }
      setStored(readSorenessEntries()); setError(undefined); setSaved(true); setActive(undefined);
    } catch { submitLock.current = false; showError('write-failed'); }
  }
  function remove(id: string) {
    if (!window.confirm(t('soreness.deleteConfirm'))) return;
    const result = deleteSorenessEntry(id);
    if (!result.ok) { showError(result.error); return; }
    setError(undefined); setStored(readSorenessEntries());
  }
  const guidance = sorenessGuidance(regions);
  const context = (() => {
    if (breathingRecord) return { source: 'breathing' as const, linkedRecordId: 'breathing:' + breathingRecord.id, label: breathingLogTitle(breathingRecord, language) };
    const source = params.get('source');
    const linkedRecordId = params.get('linkedRecordId')?.slice(0, 180);
    const manualExerciseLink = params.get('manualExerciseLink');
    const label = params.get('label')?.slice(0, 160);
    const candidate = { source, ...(linkedRecordId ? { linkedRecordId } : {}), ...(manualExerciseLink ? { manualExerciseLink } : {}), ...(label ? { label } : {}) };
    return validBodyResponseContext(candidate) ? candidate : undefined;
  })();
  const storageError = error ?? stored.error;
  const recentEntries = recentSorenessEntries(breathingRecord ? stored.entries.filter(entry =>
    linkedBreathingId(entry) === context?.linkedRecordId
  ) : stored.entries);
  return <div data-inline-breathing-panel={breathingRecord ? '' : undefined} className={breathingRecord ? 'flow-root space-y-4 p-2' : 'page space-y-6'}>
    {!breathingRecord && <Link to="/logs" className="focus-ring inline-flex min-h-11 items-center font-bold text-calm-800 underline">{t('soreness.backToRecords')}</Link>}
    <h1 className="text-3xl font-black text-ink">{t('soreness.title')}</h1>
    <p className="leading-7">{t('soreness.intro')}</p>
    {context?.label && <p className="rounded-md bg-calm-50 p-3 font-bold text-calm-800">{t('soreness.linkedContext', { label: context.label })}</p>}
    <p className="rounded-md border border-amber-300 bg-amber-50 p-4 leading-7">{t('soreness.redFlags')}</p>
    {storageError && <p ref={errorRef} tabIndex={-1} role="alert" className="rounded-md border border-red-300 bg-red-50 p-4">{t(`soreness.errors.${storageError}`)}</p>}
    {saved ? <section className="card space-y-3 p-4"><h2 role="status" className="text-xl font-bold">{t('soreness.saved')}</h2>{breathingRecord && <p>{t('bodyResponses.breathingRecordAlsoVisible')}</p>}<button type="button" className="focus-ring rounded-md bg-calm-700 px-4 text-white" onClick={() => { setRegions([]); setActive(undefined); setSaved(false); submitLock.current = false; entryId.current = undefined; createdAt.current = undefined; }}>{t('soreness.newEntry')}</button></section> : <>
      <label className="block font-bold">{t('soreness.date')}<input ref={dateInput} type="date" defaultValue={initialObservationDate(observedOn)} max={localSorenessDate()} className="focus-ring mt-2 block min-h-11 max-w-full rounded-md border bg-white p-2" /></label>
      <div ref={mapSection} tabIndex={-1} className="card p-4"><AnatomicalBodyMap selected={regions} activeKey={active} onSelect={select} /></div>
      <div className="flex flex-wrap gap-2" aria-label={t('soreness.selected')}>{regions.map(r => <button key={regionKey(r)} type="button" aria-pressed={active === regionKey(r)} className={`focus-ring min-h-11 rounded-md border p-2 ${sorenessTone(r.severity).classes} ${active === regionKey(r) ? 'ring-2 ring-ink ring-offset-2' : ''}`} onClick={() => setActive(regionKey(r))}>{sorenessPositionLabel(r, t)} · {r.severity ?? t('soreness.unknown')}</button>)}</div>
      {current && <SorenessRegionEditor region={current} onChange={next => setRegions(previous => previous.map(r => regionKey(r) === regionKey(next) ? next : r))} onRemove={() => { setRegions(previous => previous.filter(r => regionKey(r) !== active)); setActive(undefined); mapSection.current?.focus(); }} />}
      <p role={guidance === 'stop' ? 'alert' : 'status'} className={`rounded-md border p-4 leading-7 ${guidance === 'stop' ? 'border-red-300 bg-red-50 font-bold' : 'border-amber-200 bg-amber-50'}`}>{t(`soreness.guidance.${guidance}`)}</p>
      <button type="button" disabled={!regions.length || Boolean(stored.error)} onClick={save} className="focus-ring min-h-12 w-full rounded-md bg-calm-700 px-4 font-bold text-white">{t('soreness.save')}</button>
    </>}
    <section className="space-y-3" aria-labelledby="soreness-recent"><h2 id="soreness-recent" className="text-xl font-black">{t('soreness.recent')}</h2>
      {!recentEntries.length && !stored.error && <p>{t('soreness.empty')}</p>}
      {recentEntries.slice(0, visibleCount).map(entry => <article data-entry-id={entry.id} key={entry.id} className="card space-y-3 p-4"><h3 className="font-bold">{entry.date}</h3><ul className="space-y-3">{entry.regions.map(r => <li key={regionKey(r)} className="break-words"><p>{sorenessPositionLabel(r, t)} · <span className={`inline-block rounded-md border px-2 py-1 font-bold ${sorenessTone(r.severity).classes}`}>{r.severity}/10</span></p><p>{r.symptoms.map(s => t(`soreness.symptoms.${s}`)).join(' · ')}</p>{r.note && <p className="whitespace-pre-wrap">{r.note}</p>}</li>)}</ul><p className="rounded-md bg-amber-50 p-3">{t(`soreness.guidance.${sorenessGuidance(entry.regions)}`)}</p>{!breathingRecord && <button type="button" className="focus-ring rounded-md border px-4 text-red-800" onClick={() => remove(entry.id)} aria-label={`${t('soreness.delete')} · ${entry.date}`}>{t('soreness.delete')}</button>}</article>)}
      {recentEntries.length > visibleCount && <button type="button" className="focus-ring rounded-md border px-4" onClick={() => setVisibleCount(n => n + 10)}>{t('soreness.showMore')}</button>}
    </section>
    {!breathingRecord && !stored.error && <details className="card space-y-4 p-4">
      <summary className="focus-ring flex min-h-11 cursor-pointer items-center font-bold">{t('soreness.historyTools')}</summary>
      <SorenessTrends entries={stored.entries} />
      <SorenessTransferTools entries={stored.entries} onRestored={() => setStored(readSorenessEntries())} />
    </details>}
  </div>;
}
