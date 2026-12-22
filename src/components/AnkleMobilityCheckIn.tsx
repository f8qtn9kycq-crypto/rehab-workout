import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnkleMobilityMethod, AnkleMobilityReferences } from './AnkleMobilityEducation';
import AnkleMobilityIllustration from './AnkleMobilityIllustration';
import { canRecordAnkleMobility } from '../utils/safety';
import { useLocation } from 'react-router-dom';
import { ANKLE_MOBILITY_PATH } from '../utils/ankleMobilityRoutes';
import { useI18n } from '../services/i18n';
import {
  ANKLE_SIDES, FUNCTIONAL_TEST_KEY, getAnkleDistanceTrend, getAnkleMobilityEntries, getAnkleSideDifference, getHalfKneelingEntries, getPreviousStandingEntries,
  parseAnkleDistance, saveAnkleMobilityEntry, type AnkleSymptom,
} from '../services/functionalTestStorage';

export const ANKLE_TEST_ANCHOR = 'ankle-mobility';
// The existing safety route retains the query, but not the hash, when returning from screening.
export const ANKLE_TEST_PATH = `/assessment?bodyArea=ankle&tool=${ANKLE_TEST_ANCHOR}#${ANKLE_TEST_ANCHOR}`;

const emptyDistances = { left: '', right: '' };
const emptySymptoms = { left: '', right: '' } as Record<typeof ANKLE_SIDES[number], '' | AnkleSymptom>;

export default function AnkleMobilityCheckIn({ standalone = false, stage = 'measure', onSaved }: { standalone?: boolean; stage?: 'measure' | 'results'; onSaved?: () => void }) {
  const { language, t } = useI18n();
  const { hash, key, search } = useLocation();
  const isDeepLink = !standalone && (hash === `#${ANKLE_TEST_ANCHOR}` || new URLSearchParams(search).get('tool') === ANKLE_TEST_ANCHOR);
  const heading = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(isDeepLink);
  const [distances, setDistances] = useState(emptyDistances);
  const [symptoms, setSymptoms] = useState(emptySymptoms);
  const [entries, setEntries] = useState(getAnkleMobilityEntries);
  const [feedback, setFeedback] = useState<'saved' | 'empty' | 'invalid' | 'failed' | 'screeningRequired' | null>(null);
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

  useEffect(() => {
    function syncEntries(event: StorageEvent) {
      if (event.key === FUNCTIONAL_TEST_KEY || event.key === null) {
        setEntries(getAnkleMobilityEntries());
        setFeedback(null);
      }
    }
    window.addEventListener('storage', syncEntries);
    return () => window.removeEventListener('storage', syncEntries);
  }, []);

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

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (standalone && stage !== 'measure') return;
    if (!canRecordAnkleMobility()) {
      setFeedback('screeningRequired');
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
    const result = saveAnkleMobilityEntry({
      left: { cm: left, symptom: symptoms.left || null },
      right: { cm: right, symptom: symptoms.right || null },
    });
    if (result === null) {
      setFeedback('failed');
      return;
    }
    setEntries(result);
    setDistances(emptyDistances);
    setSymptoms(emptySymptoms);
    setFeedback('saved');
    if (standalone) onSaved?.();
  }

  const format = new Intl.NumberFormat(language, { maximumFractionDigits: 1 });
  const signedFormat = new Intl.NumberFormat(language, { maximumFractionDigits: 1, signDisplay: 'exceptZero' });
  const currentEntries = getHalfKneelingEntries(entries);
  const priorStanding = getPreviousStandingEntries(entries);
  const dateFormat = new Intl.DateTimeFormat(language, { dateStyle: 'short', timeStyle: 'short' });

  function comparisonLabel(entry: (typeof entries)[number]) {
    const result = getAnkleSideDifference(entry);
    if (!result) return t('ankleMobility.singleSide');
    if (result.side === 'equal') return t('ankleMobility.equalSides');
    return t(`ankleMobility.more.${result.side}`, { amount: format.format(result.amount) });
  }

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
        {standalone && <div aria-live="polite" className="flex flex-wrap gap-2 text-sm font-semibold text-calm-700">
          {ANKLE_SIDES.map(side => <span key={side} className="rounded-full bg-calm-100 px-3 py-1">{t(`ankleMobility.${side}`)}：{parseAnkleDistance(distances[side]) !== null ? t('ankleMobility.distanceEntered') : symptoms[side] ? t('ankleMobility.symptomEntered') : t('ankleMobility.notRecorded')}</span>)}
        </div>}
        <form onSubmit={save} className="space-y-3">
          <div className={standalone ? "grid gap-3 sm:grid-cols-2" : "grid grid-cols-2 gap-2"}>
            {ANKLE_SIDES.map((side) => (
              <fieldset key={side} className="min-w-0 space-y-1 rounded-md border border-calm-200 bg-white p-2">
                <legend className="px-1 text-sm font-bold text-slate-800">{t(`ankleMobility.${side}`)}</legend>
                <label className="block text-sm font-semibold text-slate-700" htmlFor={`ankle-cm-${side}`}>{t('ankleMobility.distance')}</label>
                <input inputMode="decimal" id={`ankle-cm-${side}`} value={distances[side]}
                  onChange={(event) => { setDistances({ ...distances, [side]: event.target.value }); setFeedback(null); }}
                  className="focus-ring min-h-11 w-full min-w-0 rounded-md border border-slate-300 px-2 text-base text-slate-900" />
                <label className="block text-sm font-semibold text-slate-700" htmlFor={`ankle-symptom-${side}`}>{t('ankleMobility.symptom')}</label>
                <select id={`ankle-symptom-${side}`} value={symptoms[side]}
                  onChange={(event) => { setSymptoms({ ...symptoms, [side]: event.target.value as '' | AnkleSymptom }); setFeedback(null); }}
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
          <button type="submit" className="focus-ring min-h-11 w-full rounded-md border border-calm-700 bg-white px-3 font-bold text-calm-800">{t('ankleMobility.save')}</button>
          {feedback ? <p role={feedback === 'saved' ? 'status' : 'alert'} className="text-sm font-semibold text-slate-800">{t(`ankleMobility.${feedback}`)}</p> : null}
        </form>
        {!standalone && currentEntries[0] ? <p id="ankle-side-comparison" className="text-sm text-slate-800">
          <strong>{t('ankleMobility.sideHeading')} </strong>{comparisonLabel(currentEntries[0])}
        </p> : null}
      </section>
      {standalone && stage === 'results' && <section aria-label={t('ankleMobility.inlineTrendHeading')} className="space-y-3">
        {feedback === 'saved' && <p role="status" className="font-semibold text-calm-700">{t('ankleMobility.saved')}</p>}
        {currentEntries[0] ? <>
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
