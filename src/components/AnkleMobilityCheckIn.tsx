import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { AnkleMobilityMethod, AnkleMobilityReferences } from './AnkleMobilityEducation';
import AnkleMobilityIllustration from './AnkleMobilityIllustration';
import { canRecordAnkleMobility } from '../utils/safety';
import { useLocation } from 'react-router-dom';
import { ANKLE_MOBILITY_PATH } from '../utils/ankleMobilityRoutes';
import { useI18n } from '../services/i18n';
import {
  ANKLE_SIDES, createFunctionalTestId, getAnkleDistanceTrend, getAnkleMobilityEntries, getAnkleSideDifference, getHalfKneelingEntries, getPreviousStandingEntries,
  parseAnkleDistance, saveAnkleMobilityEntry, subscribeFunctionalTestsChanged, type AnkleMobilitySnapshot, type AnkleSymptom,
} from '../services/functionalTestStorage';

export const ANKLE_TEST_ANCHOR = 'ankle-mobility';
// The existing safety route retains the query, but not the hash, when returning from screening.
export const ANKLE_TEST_PATH = `/assessment?bodyArea=ankle&tool=${ANKLE_TEST_ANCHOR}#${ANKLE_TEST_ANCHOR}`;

const emptyDistances = { left: '', right: '' };
const emptySymptoms = { left: '', right: '' } as Record<typeof ANKLE_SIDES[number], '' | AnkleSymptom>;

export default function AnkleMobilityCheckIn({ standalone = false, stage = 'measure', measurementActive = true, onSaved, onScreeningRequired }: { standalone?: boolean; stage?: 'measure' | 'results'; measurementActive?: boolean; onSaved?: () => void; onScreeningRequired?: () => void }) {
  const { language, t } = useI18n();
  const { hash, key, search } = useLocation();
  const isDeepLink = !standalone && (hash === `#${ANKLE_TEST_ANCHOR}` || new URLSearchParams(search).get('tool') === ANKLE_TEST_ANCHOR);
  const heading = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(isDeepLink);
  const [distances, setDistances] = useState(emptyDistances);
  const [symptoms, setSymptoms] = useState(emptySymptoms);
  const [snapshot, setSnapshot] = useState<AnkleMobilitySnapshot | null>(null);
  const snapshotRef = useRef<AnkleMobilitySnapshot | null>(null);
  const draftEpoch = useRef<string | null>(null);
  const attemptId = useRef<string | null>(null);
  const savedEpoch = useRef<string | null>(null);
  const refreshSerial = useRef(0);
  const [historyError, setHistoryError] = useState(false);
  const [feedback, setFeedback] = useState<'saved' | 'empty' | 'invalid' | 'failed' | 'screeningRequired' | 'stale' | null>(null);
  const [newDraftStarted, setNewDraftStarted] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [share, setShare] = useState<'copied' | 'manual' | null>(null);
  const manualLink = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isDeepLink) return;
    setOpen(true);
    const frame = requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: 'start' });
    });
    return () => cancelAnimationFrame(frame);
  }, [isDeepLink, key]);

  const refreshEntries = useCallback(async () => {
    const serial = ++refreshSerial.current;
    const result = await getAnkleMobilityEntries();
    if (serial !== refreshSerial.current) return;
    if (result.status === 'failed') {
      snapshotRef.current = null;
      setSnapshot(null);
      setHistoryError(true);
      return;
    }
    if (savedEpoch.current && savedEpoch.current !== result.snapshot.epoch) {
      savedEpoch.current = null;
      setFeedback(current => current === 'saved' ? null : current);
    }
    snapshotRef.current = result.snapshot;
    setSnapshot(result.snapshot);
    setHistoryError(false);
  }, []);

  useEffect(() => {
    void refreshEntries();
    const unsubscribe = subscribeFunctionalTestsChanged(() => { void refreshEntries(); });
    return () => { unsubscribe(); ++refreshSerial.current; };
  }, [refreshEntries]);

  function markEdit() {
    // A new edit after reset starts a new draft; never carry untouched pre-clear fields forward.
    const epoch = snapshotRef.current?.epoch ?? draftEpoch.current;
    const resetDraft = draftEpoch.current !== null && draftEpoch.current !== epoch;
    draftEpoch.current = epoch;
    attemptId.current = null;
    savedEpoch.current = null;
    setFeedback(null);
    if (resetDraft) {
      setDistances(emptyDistances);
      setSymptoms(emptySymptoms);
      setNewDraftStarted(true);
    }
    return resetDraft;
  }

  function getShareUrl() {
    return new URL(standalone ? ANKLE_MOBILITY_PATH : ANKLE_TEST_PATH, window.location.origin).href;
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(getShareUrl());
      setShare('copied');
    } catch {
      setShare('manual');
    }
  }

  useEffect(() => {
    if (share === 'manual') manualLink.current?.focus();
  }, [share]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current || !measurementActive || (standalone && stage !== 'measure')) return;
    if (!canRecordAnkleMobility()) {
      setFeedback('screeningRequired');
      if (standalone) onScreeningRequired?.();
      return;
    }
    const left = parseAnkleDistance(distances.left);
    const right = parseAnkleDistance(distances.right);
    if ((distances.left.trim() && left === null) || (distances.right.trim() && right === null)) {
      setFeedback('invalid');
      return;
    }
    if (left === null && right === null && !symptoms.left && !symptoms.right) {
      setFeedback('empty');
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setFeedback(null);
    try {
      if (draftEpoch.current === null) { setFeedback('failed'); return; }
      attemptId.current ??= createFunctionalTestId();
      if (attemptId.current === null) { setFeedback('failed'); return; }
      const result = await saveAnkleMobilityEntry({
        left: { cm: left, symptom: symptoms.left || null },
        right: { cm: right, symptom: symptoms.right || null },
      }, draftEpoch.current, attemptId.current);
      if (result.status !== 'saved') {
        setFeedback(result.status);
        if (standalone && result.status === 'screeningRequired') onScreeningRequired?.();
        void refreshEntries();
        return;
      }
      // A reset may have committed immediately after this append. Keep the same attempt on
      // an uncertain read; retry is idempotent, and an erased-generation record cannot reappear.
      const latest = await getAnkleMobilityEntries();
      if (latest.status !== 'ready' || latest.snapshot.epoch !== result.snapshot.epoch) {
        setFeedback(latest.status === 'ready' ? 'stale' : 'failed');
        void refreshEntries();
        return;
      }
      setDistances(emptyDistances);
      setSymptoms(emptySymptoms);
      draftEpoch.current = null;
      attemptId.current = null;
      savedEpoch.current = result.snapshot.epoch;
      setNewDraftStarted(false);
      setFeedback('saved');
      if (standalone) {
        // The just-committed, freshly verified snapshot is available before showing Step 03.
        snapshotRef.current = latest.snapshot;
        setSnapshot(latest.snapshot);
        setHistoryError(false);
        onSaved?.();
      }
      void refreshEntries();
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  const format = new Intl.NumberFormat(language, { maximumFractionDigits: 1 });
  const signedFormat = new Intl.NumberFormat(language, { maximumFractionDigits: 1, signDisplay: 'exceptZero' });
  const canEdit = snapshot !== null || draftEpoch.current !== null;
  const entries = snapshot?.entries ?? [];
  const currentEntries = getHalfKneelingEntries(entries);
  const priorStanding = getPreviousStandingEntries(entries);
  const dateFormat = new Intl.DateTimeFormat(language, { dateStyle: 'short', timeStyle: 'short' });

  function comparisonLabel(entry: (typeof entries)[number]) {
    const result = getAnkleSideDifference(entry);
    if (!result) return t('ankleMobility.singleSide');
    if (result.side === 'equal') return t('ankleMobility.equalSides');
    return t(`ankleMobility.more.${result.side}`, { amount: format.format(result.amount) });
  }

  const legacyNotice = snapshot?.legacyStatus === 'changed' || snapshot?.legacyStatus === 'afterClear' ? (
    <p role="status" className="rounded-md border border-amber-200 bg-amber-50 p-2 text-sm text-amber-900">{t(snapshot.legacyStatus === 'changed' ? 'ankleMobility.legacyChanged' : 'ankleMobility.legacyAfterClear')}</p>
  ) : null;

  const content = (
    <div className="space-y-4">
      {!standalone ? <section aria-labelledby="ankle-how" className="space-y-2">
        <h3 id="ankle-how" className="font-bold text-slate-800">{t('ankleMobility.howHeading')}</h3>
        <p className="text-sm leading-6 text-slate-700">{t('ankleMobility.why')}</p>
        <AnkleMobilityIllustration />
        <AnkleMobilityMethod />
      </section> : null}
      <section hidden={standalone && stage === 'results'} aria-labelledby="ankle-record" className="space-y-2">
        <h3 id="ankle-record" tabIndex={standalone ? -1 : undefined} className="focus-ring font-bold text-slate-800">
          {t(standalone ? 'ankleMobility.inlineRecordHeading' : 'ankleMobility.recordHeading')}
        </h3>
        <p className="text-sm leading-6 text-slate-700">{t('ankleMobility.skipHelp')}</p>
        {legacyNotice}
        {standalone && <div aria-live="polite" className="flex flex-wrap gap-2 text-sm font-semibold text-calm-700">
          {ANKLE_SIDES.map(side => <span key={side} className="rounded-full bg-calm-100 px-3 py-1">{t(`ankleMobility.${side}`)}：{parseAnkleDistance(distances[side]) !== null ? t('ankleMobility.distanceEntered') : symptoms[side] ? t('ankleMobility.symptomEntered') : t('ankleMobility.notRecorded')}</span>)}
        </div>}
        {!canEdit ? <p role="status" className="text-sm text-slate-700">{t(historyError ? 'ankleMobility.historyUnavailable' : 'ankleMobility.loading')}</p> : null}
        {historyError && !canEdit ? <button type="button" onClick={() => { void refreshEntries(); }} className="focus-ring min-h-11 rounded-md border border-calm-700 bg-white px-3 font-semibold text-calm-800">{t('ankleMobility.retryHistory')}</button> : null}
        <form onSubmit={save} aria-busy={saving} className="space-y-3">
          <div className={standalone ? "grid gap-3 sm:grid-cols-2" : "grid grid-cols-2 gap-2"}>
            {ANKLE_SIDES.map((side) => (
              <fieldset key={side} disabled={saving || !canEdit} className="min-w-0 space-y-1 rounded-md border border-calm-200 bg-white p-2">
                <legend className="px-1 text-sm font-bold text-slate-800">{t(`ankleMobility.${side}`)}</legend>
                <label className="block text-sm font-semibold text-slate-700" htmlFor={`ankle-cm-${side}`}>{t('ankleMobility.distance')}</label>
                <input inputMode="decimal" id={`ankle-cm-${side}`} value={distances[side]}
                  onChange={(event) => { const reset = markEdit(); setDistances({ ...(reset ? emptyDistances : distances), [side]: event.target.value }); }}
                  className="focus-ring min-h-11 w-full min-w-0 rounded-md border border-slate-300 px-2 text-base text-slate-900" />
                <label className="block text-sm font-semibold text-slate-700" htmlFor={`ankle-symptom-${side}`}>{t('ankleMobility.symptom')}</label>
                <select id={`ankle-symptom-${side}`} value={symptoms[side]}
                  onChange={(event) => { const reset = markEdit(); setSymptoms({ ...(reset ? emptySymptoms : symptoms), [side]: event.target.value as '' | AnkleSymptom }); }}
                  className="focus-ring min-h-11 w-full min-w-0 rounded-md border border-slate-300 bg-white px-1 text-base text-slate-900">
                  <option value="">{t('ankleMobility.notRecorded')}</option>
                  <option value="none">{t('ankleMobility.none')}</option>
                  <option value="present">{t('ankleMobility.present')}</option>
                </select>
              </fieldset>
            ))}
          </div>
          {ANKLE_SIDES.some((side) => symptoms[side] === 'present') ? (
            <p role="status" className="rounded-md border border-amber-200 bg-amber-50 p-2 text-sm font-semibold text-amber-900">
              {t('ankleMobility.symptomHelp')}
            </p>
          ) : null}
          <button type="submit" disabled={saving || !canEdit} className="focus-ring min-h-11 w-full rounded-md border border-calm-700 bg-white px-3 font-bold text-calm-800 disabled:opacity-60">{t(saving ? 'ankleMobility.saving' : 'ankleMobility.save')}</button>
          <p role="status" aria-live="polite" className={newDraftStarted && feedback !== 'stale' ? 'text-sm font-semibold text-calm-700' : 'sr-only'}>{newDraftStarted && feedback !== 'stale' ? t('ankleMobility.newDraftStarted') : ''}</p>
          {feedback ? <p role={feedback === 'saved' ? 'status' : 'alert'} className="text-sm font-semibold text-slate-800">{t(`ankleMobility.${feedback}`)}</p> : null}
          {!standalone && feedback === 'screeningRequired' ? <a href="/safety" target="_blank" rel="noopener noreferrer" className="focus-ring inline-flex min-h-11 items-center text-sm font-semibold text-calm-800 underline underline-offset-4">{t('ankleMobility.recheckSafetyLink')}</a> : null}
        </form>
        {!standalone && currentEntries[0] ? <p id="ankle-side-comparison" className="text-sm text-slate-800">
          <strong>{t('ankleMobility.sideHeading')} </strong>{comparisonLabel(currentEntries[0])}
        </p> : null}
      </section>
      {standalone && stage === 'results' && <section aria-label={t('ankleMobility.inlineTrendHeading')} className="space-y-3">
        {feedback === 'saved' && <p role="status" className="font-semibold text-calm-700">{t('ankleMobility.saved')}</p>}
        {legacyNotice}
        {historyError ? <div className="space-y-2">
          <p role="alert" className="text-sm font-semibold text-slate-800">{t('ankleMobility.historyUnavailable')}</p>
          <button type="button" onClick={() => { void refreshEntries(); }} className="focus-ring min-h-11 rounded-md border border-calm-700 bg-white px-3 font-semibold text-calm-800">{t('ankleMobility.retryHistory')}</button>
        </div> : snapshot === null ? <p role="status" className="text-sm text-slate-700">{t('ankleMobility.loading')}</p> : currentEntries[0] ? <>
          <div className="grid grid-cols-2 gap-2">
            {ANKLE_SIDES.map(side => <div key={side} className="rounded-lg bg-calm-100 p-3 text-calm-700">
              <p className="text-sm font-semibold">{t(`ankleMobility.${side}`)}</p>
              <p className="text-xl font-bold">{currentEntries[0][side].cm === null ? t('ankleMobility.notRecorded') : format.format(currentEntries[0][side].cm) + ' cm'}</p>
            </div>)}
          </div>
          <p id="ankle-side-comparison" className="font-semibold text-slate-800">{comparisonLabel(currentEntries[0])}</p>
        </> : <p className="text-sm text-slate-700">{t('ankleMobility.noResults')}</p>}
      </section>}
      {!standalone || currentEntries.length > 0 ? <section hidden={standalone && stage !== 'results'} aria-labelledby="ankle-trends" className="space-y-2">
        <h3 id="ankle-trends" className="font-bold text-slate-800">{t(standalone ? 'ankleMobility.inlineTrendHeading' : 'ankleMobility.trendHeading')}</h3>
        {!standalone ? <>
          <p className="text-sm leading-6 text-slate-700">{t('ankleMobility.trendHelp')}</p>
          {historyError && canEdit ? <p role="alert" className="text-sm font-semibold text-slate-800">{t('ankleMobility.historyUnavailable')}</p> : null}
          <p className="text-sm leading-6 text-slate-700">{t('ankleMobility.next')}</p>
        </> : null}
        {currentEntries.length > 0 ? (
          <div className="space-y-2 text-sm text-slate-800">
            <h4 className="font-bold">{t('ankleMobility.trends')}</h4>
            {ANKLE_SIDES.map((side) => {
              const trend = getAnkleDistanceTrend(entries, side);
              return <p key={side}>{t(`ankleMobility.${side}`)}：{trend ? t('ankleMobility.change', {
                previous: format.format(trend.previous), latest: format.format(trend.latest), change: signedFormat.format(trend.change),
              }) : t('ankleMobility.needTwo')}</p>;
            })}
            <details className="ankle-history">
              <summary className="focus-ring min-h-11 cursor-pointer rounded-md py-3 font-semibold">{t('ankleMobility.history')}</summary>
              <ol className="space-y-2">
                {currentEntries.slice(0, 5).map((entry, index) => (
                  <li className="rounded-md bg-white p-2" key={`${entry.measuredAt}-${index}`}>
                    <time dateTime={entry.measuredAt} className="font-semibold">{dateFormat.format(new Date(entry.measuredAt))}</time>
                    {ANKLE_SIDES.map((side) => <p key={side}>
                      {t(`ankleMobility.${side}`)}：{entry[side].cm === null ? t('ankleMobility.notRecorded') : `${format.format(entry[side].cm)} cm`}
                      {entry[side].symptom ? ` · ${t('ankleMobility.symptom')}：${t(`ankleMobility.${entry[side].symptom}`)}` : ''}
                    </p>)}
                    <p>{comparisonLabel(entry)}</p>
                  </li>
                ))}
              </ol>
            </details>
          </div>
        ) : null}
      </section> : null}
      {priorStanding.length > 0 ? (
        <details hidden={standalone && stage !== 'results'} className="border-t border-calm-200">
          <summary className="focus-ring min-h-11 cursor-pointer rounded-md py-3 text-sm font-semibold text-calm-800">{t('ankleMobility.legacyHeading')}</summary>
          <p className="text-sm leading-6 text-slate-700">{t('ankleMobility.legacyNote')}</p>
          <ol className="space-y-2">
            {priorStanding.map((entry, index) => (
              <li className="rounded-md bg-white p-2 text-sm text-slate-800" key={`${entry.measuredAt}-standing-${index}`}>
                <time dateTime={entry.measuredAt} className="font-semibold">{dateFormat.format(new Date(entry.measuredAt))}</time>
                {ANKLE_SIDES.map((side) => <p key={side}>
                  {t(`ankleMobility.${side}`)}：{entry[side].cm === null ? t('ankleMobility.notRecorded') : `${format.format(entry[side].cm)} cm`}
                  {entry[side].symptom ? ` · ${t('ankleMobility.symptom')}：${t(`ankleMobility.${entry[side].symptom}`)}` : ''}
                </p>)}
              </li>
            ))}
          </ol>
        </details>
      ) : null}
      {!standalone ? <AnkleMobilityReferences /> : null}
      <p className="text-sm leading-6 text-slate-700">{t('ankleMobility.localOnly')}</p>
      <button type="button" onClick={() => void copyLink()} className="focus-ring min-h-11 rounded-md px-2 font-semibold text-calm-800 underline underline-offset-4">
        {t('ankleMobility.share')}
      </button>
      {share === 'copied' ? <p role="status" className="text-sm text-slate-700">{t('ankleMobility.copied')}</p> : null}
      {share === 'manual' ? <label className="block text-sm text-slate-700">
        {t('ankleMobility.copyManually')}
        <input ref={manualLink} readOnly onFocus={(event) => event.currentTarget.select()}
          value={getShareUrl()} className="focus-ring min-h-11 w-full rounded-md border border-slate-300 bg-white px-2 text-base text-slate-900" />
      </label> : null}
    </div>
  );

  if (standalone) {
    return (
      <section id={ANKLE_TEST_ANCHOR} aria-labelledby="ankle-measurement-title" className="card space-y-4 p-4">
        <h2 id="ankle-measurement-title" className="sr-only">{t('ankleMobility.title')}</h2>
        {content}
      </section>
    );
  }

  return (
    <details id={ANKLE_TEST_ANCHOR} open={open} onToggle={(event) => setOpen(event.currentTarget.open)} className="scroll-mt-20 rounded-lg border border-calm-200 bg-calm-50 p-3">
      <summary ref={heading} className="focus-ring min-h-11 cursor-pointer rounded-md py-3 font-bold text-calm-800">
        {t('ankleMobility.title')}
      </summary>
      {content}
    </details>
  );
}
