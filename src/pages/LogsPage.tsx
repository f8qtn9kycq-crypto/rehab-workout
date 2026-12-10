import { readManualDrafts } from '../services/manualWorkoutDraftStorage';
import ActivityTracking from '../components/ActivityTracking';
import { useEffect, useMemo, useRef, useState } from 'react';
import FunctionalOutcomeCheckIn from '../components/FunctionalOutcomeCheckIn';
import ProgressSummary from '../components/ProgressSummary';
import TrainingLog from '../components/TrainingLog';
import ExerciseIdentityVisual from '../components/ExerciseIdentityVisual';
import ActivityIdentityVisual from '../components/ActivityIdentityVisual';
import ManualWorkoutCard from '../components/ManualWorkoutCard';
import BodyMapSelector from '../components/BodyMapSelector';
import TrainingSetSummary from '../components/TrainingSetSummary';
import { Link, useLocation } from 'react-router-dom';
import { useI18n } from '../services/i18n';
import { getLogs } from '../services/logService';
import { readActivities } from '../services/activityStorage';
import { readManualWorkouts } from '../services/manualWorkoutStorage';
import { getSavedAssessment } from '../services/assessmentStorage';
import { readSorenessEntries, SORENESS_KEY, SORENESS_V2_KEY } from '../services/sorenessStorage';
import { clearRehabLocalData } from '../services/localStorageService';
import { createOutcomeEntry, getOutcomeEntries, saveOutcomeEntry } from '../services/outcomeStorage';
import type { BodyArea, OutcomeScore } from '../types/rehab';
import { buildWeeklyProgressSummary } from '../utils/progressSummary';
import { buildRecordsPresentation, TRAINING_CATEGORIES, type RecordsActivityItem } from '../utils/recordsPresentation';
import { buildRecordsDiscoveryHistory, filterRecordsDiscoveryDays, matchingRecordsDiscoveryEntries, recordDiscoveryEntries, type RecordsPurposeFilter, type RecordsDiscoveryEntry } from '../utils/recordsDiscovery';
import { getExerciseById } from '../utils/exerciseModel';
import { getLocalizedExercise } from '../utils/localizedExercise';
import RecordsPurposeEvidence from '../components/RecordsPurposeEvidence';
import { buildBodyResponseRecords, type BodyResponseRecord } from '../utils/bodyResponseRecords';
import { sorenessPositionLabel } from '../utils/sorenessSelection';
import { breathingLogTitle, breathingMoveTitle, BREATHING_LOGS_KEY, readBreathingLogs } from '../services/breathingLogStorage';

function SectionHeader({ id, title, subtitle, icon: Icon }: { id: string; title: string; subtitle: string; icon: typeof Activity }) {
  return (
    <div className="border-l-4 border-calm-500 pl-3">
      <h2 id={id} className="flex items-center gap-2 text-xl font-black leading-tight text-ink"><Icon size={22} className="text-calm-700" aria-hidden="true" />{title}</h2>
      <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">{subtitle}</p>
    </div>
  );
}

export default function LogsPage() {
  const { language, t } = useI18n();
  const location = useLocation();
  const cyclingSection = useRef<HTMLElement>(null);
  useEffect(() => {
    if (location.hash !== '#records-cycling') return;
    const frame = requestAnimationFrame(() => {
      cyclingSection.current?.scrollIntoView({ block: 'start' });
      cyclingSection.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [location.hash]);
  const [logs, setLogs] = useState(() => getLogs());
  const [outcomes, setOutcomes] = useState(() => getOutcomeEntries());
  const [activities, setActivities] = useState(() => readActivities().activities);
  const [manualWorkouts, setManualWorkouts] = useState(() => readManualWorkouts().workouts);
  const [sorenessState, setSorenessState] = useState(readSorenessEntries);
  const [breathingState, setBreathingState] = useState(readBreathingLogs);
  const [draftState, setDraftState] = useState(readManualDrafts);
  const [bodyResponseLimit, setBodyResponseLimit] = useState(10);
  useEffect(() => {
    function refresh(event: Event) {
      const key = event.type === 'storage' ? (event as StorageEvent).key : null;
      if (key === null || key === SORENESS_KEY || key === SORENESS_V2_KEY) setSorenessState(readSorenessEntries());
      if (key === null || key === BREATHING_LOGS_KEY) setBreathingState(readBreathingLogs());
    }
    window.addEventListener('storage', refresh);
    window.addEventListener('pageshow', refresh);
    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener('pageshow', refresh);
    };
  }, []);
  const savedAssessment = useMemo(() => getSavedAssessment(), []);
  const [clearStatus, setClearStatus] = useState<'idle' | 'success' | 'partial'>('idle');
  const [purpose, setPurpose] = useState<RecordsPurposeFilter>('all');
  const [bodyArea, setBodyArea] = useState<BodyArea | 'all'>('all');
  const summary = useMemo(() => buildWeeklyProgressSummary(logs, outcomes), [logs, outcomes]);
  const presentation = useMemo(() => buildRecordsPresentation(logs, activities, outcomes, new Date(), manualWorkouts), [logs, activities, outcomes, manualWorkouts]);
  const bodyResponses = useMemo(() => buildBodyResponseRecords(sorenessState.entries, logs, manualWorkouts, breathingState.logs), [sorenessState.entries, logs, manualWorkouts, breathingState.logs]);
  const savedManualId = (location.state as { manualSavedId?: string } | null)?.manualSavedId;
  const savedManualWorkout = manualWorkouts.find(workout => workout.id === savedManualId);
  const latestOutcome = presentation.validOutcomes[0] ?? null;
  const filteredDays = useMemo(() => filterRecordsDiscoveryDays(presentation.days, bodyArea, purpose, logs), [presentation.days, bodyArea, purpose, logs]);
  const recentDays = filteredDays.slice(0, 5);
  const historyItems = useMemo(() => buildRecordsDiscoveryHistory(logs, activities, manualWorkouts).filter(item => matchingRecordsDiscoveryEntries(item, bodyArea, purpose, logs).length > 0), [logs, activities, manualWorkouts, bodyArea, purpose]);
  const filtering = bodyArea !== 'all' || purpose !== 'all';
  const historyActivities = historyItems.flatMap(item => item.source === 'activity' ? [item.activity] : []);
  const selectedAreaLabel = bodyArea === 'all' ? t('records.bodyArea.all') : t(`bodyAreas.${bodyArea}.label`);

  function resetFilters(): void { setBodyArea('all'); setPurpose('all'); }

  function discoveryName(entry: RecordsDiscoveryEntry): string {
    const exercise = entry.exerciseId && !entry.purposes.includes('unknown') ? getExerciseById(entry.exerciseId) : undefined;
    return exercise ? getLocalizedExercise(exercise, language).title : entry.name || t(entry.source === 'cycling' ? 'activities.cycling' : 'logs.savedExerciseFallback');
  }

  function evidence(item: RecordsActivityItem) {
    const entries = recordDiscoveryEntries(item, logs);
    const matches = matchingRecordsDiscoveryEntries(item, bodyArea, purpose, logs);
    return <div className="space-y-2">{entries.map((entry, index) => <div key={index} className={filtering && matches.some(match => match.manualIndex === entry.manualIndex && match.logId === entry.logId && match.source === entry.source) ? 'border-l-4 border-calm-500 pl-3' : ''}>
      {entries.length > 1 && <p className="break-words text-sm font-bold">{discoveryName(entry)}</p>}
      <RecordsPurposeEvidence entry={entry} matched={filtering && matches.some(match => match.manualIndex === entry.manualIndex && match.logId === entry.logId && match.source === entry.source)} />
    </div>)}</div>;
  }

  function manualCard(item: Extract<RecordsActivityItem, { source: 'manual' }>) {
    const matches = filtering ? matchingRecordsDiscoveryEntries(item, bodyArea, purpose, logs) : [];
    return <ManualWorkoutCard workout={item.workout} discoveryEntries={recordDiscoveryEntries(item, logs)} matchingIndices={matches.flatMap(entry => entry.manualIndex === undefined ? [] : [entry.manualIndex])} matchingCycling={matches.some(entry => entry.source === 'cycling')} />;
  }

  function formatDate(date: string): string {
    return new Date(date).toLocaleDateString(language);
  }

  function bodyResponseDetails(record: BodyResponseRecord): string {
    if (record.source === 'soreness') return record.entry.context?.label
      ?? record.entry.regions.map(region => sorenessPositionLabel(region, t)).join(t('progress.areaSeparator'));
    if (record.source === 'training') return record.log.exerciseTitle;
    if (record.source === 'manual') return record.exercise.name;
    return breathingLogTitle(record.log, language);
  }

  function bodyResponseLink(record: BodyResponseRecord): string {
    if (record.source === 'soreness') return '/logs/body-response';
    const search = new URLSearchParams({
      source: record.source === 'training' ? 'guided-training' : record.source === 'manual' ? 'manual-workout' : 'breathing',
      ...(record.source === 'manual' && record.id.startsWith('manual-instance:')
        ? { manualExerciseLink: record.id } : { linkedRecordId: record.id }),
      label: bodyResponseDetails(record),
      observedOn: record.date,
    });
    return `/logs/body-response?${search.toString()}`;
  }

  function saveOutcome(bodyArea: BodyArea, score: OutcomeScore, note: string): void {
    const entry = createOutcomeEntry({ bodyArea, score, note });
    setOutcomes(saveOutcomeEntry(entry));
    setClearStatus('idle');
  }

  function clearLocalData(): void {
    if (!window.confirm(t('logs.clearLocalDataConfirm'))) return;

    const result = clearRehabLocalData();
    setDraftState(readManualDrafts());
    setActivities([]);
    setManualWorkouts(readManualWorkouts().workouts);
    setLogs([]);
    setOutcomes([]);
    setSorenessState({ entries: [] });
    setBreathingState({ logs: [] });
    setClearStatus(result.failedKeys.length > 0 ? 'partial' : 'success');
  }

  return (
    <div className="page space-y-8">
      <div>
        <h1 className="text-3xl font-black leading-tight text-ink">{t('logs.title')}</h1>
        <p className="mt-2 max-w-2xl leading-7 text-slate-600">{t('logs.subtitle')}</p>
      </div>

      {savedManualWorkout && <div role="status" className="space-y-2 rounded-md bg-calm-50 p-4"><p className="font-bold text-calm-800">{t('manualWorkout.saved')}</p><p className="text-sm">{savedManualWorkout.date} · {savedManualWorkout.exercises.map(exercise => exercise.name).join(t('progress.areaSeparator'))}</p></div>}

      <div className="grid grid-cols-2 gap-2" role="group" aria-label={t('logs.quickActions')}>
        <Link to="/logs/new" className="focus-ring flex min-h-12 items-center justify-center rounded-md bg-calm-700 px-2 py-2 text-center font-bold leading-tight text-white">
          {t('logs.quickBackfill')}
        </Link>
        <Link to="/logs/body-response" className="focus-ring flex min-h-12 items-center justify-center rounded-md border border-calm-300 bg-white px-2 py-2 text-center font-bold leading-tight text-calm-800">
          {t('logs.quickSorenessMap')}
        </Link>
      </div>

      {draftState.error && <p role="alert">{t('manualWorkout.storageError')}</p>}
      {draftState.drafts.map(d => <Link key={d.id} to={`/logs/new?draft=${encodeURIComponent(d.id)}`} className="focus-ring block min-h-11 font-bold text-calm-800 underline">{t('manualWorkout.resume')}: {d.date} · {d.exercises.map(e => e.name).filter(Boolean).join('、')}</Link>)}
      <section className="space-y-4" aria-labelledby="records-recent-title">
        <SectionHeader id="records-recent-title" title={t('records.recent.title')} subtitle={t('records.recent.subtitle')} icon={History} />
        <section aria-labelledby="records-body-area-title">
          <details className="rounded-md border border-calm-200 bg-white">
            <summary id="records-body-area-title" className="focus-ring min-h-11 cursor-pointer rounded-md px-3 py-3 font-bold leading-5 text-calm-800">
              {t('recordsDiscovery.areaTitle')}
              {filtering && <span className="block pl-4 text-sm font-normal">{selectedAreaLabel} · {t(`recordsDiscovery.purposes.${purpose}`)}</span>}
            </summary>
            <div className="space-y-3 border-t border-calm-200 p-4">
                <fieldset className="space-y-2">
                  <legend className="font-bold text-ink">{t('recordsDiscovery.title')}</legend>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    {(['all', 'rehab', 'strength', 'cardio', 'unknown'] as const).map(value => <button key={value} type="button" aria-pressed={purpose === value} onClick={() => setPurpose(value)} className={`focus-ring min-h-11 rounded-md border px-3 py-2 font-bold ${purpose === value ? 'border-calm-900 bg-calm-700 text-white' : 'border-slate-300 bg-white text-calm-800'}`}>{t(`recordsDiscovery.purposes.${value}`)}</button>)}
                  </div>
                </fieldset>
                <p className="text-sm leading-6 text-slate-600">{t('recordsDiscovery.hint')}</p>
                <BodyMapSelector selected={bodyArea} onChange={setBodyArea} ariaLabel={t('recordsDiscovery.areaTitle')} />
                <p role="status" className="text-sm font-semibold text-calm-800">{t('recordsDiscovery.selected', { area: selectedAreaLabel, purpose: t(`recordsDiscovery.purposes.${purpose}`) })}</p>
                <button type="button" onClick={resetFilters} className="focus-ring min-h-11 rounded-md border border-calm-300 px-4 py-2 font-bold text-calm-800">{t('recordsDiscovery.clear')}</button>
            </div>
          </details>
        </section>
        {recentDays.length > 0 ? (
          <div className="space-y-3">
            {recentDays.map(day => <section key={day.date} className="space-y-2" aria-label={day.date}>
              <h3 className="text-lg font-black text-ink">{day.date}</h3>
              {day.items.map(item => <div key={item.id} data-record-id={item.id} className="space-y-2">
                <p className="flex flex-wrap gap-2 text-sm font-semibold text-calm-800">
                  <span>{t(`records.sources.${item.source}`)}</span>

                </p>
                {item.source === 'training' ? (
              <article key={item.id} className="card space-y-3 p-4">
                <ExerciseIdentityVisual log={item.log} compact />
                {evidence(item)}
                <p className="text-sm font-semibold text-calm-800">{t('records.recent.trainingMeta', { date: formatDate(item.date), painBefore: item.log.painBefore, painAfter: item.log.painAfter })}</p>
                <TrainingSetSummary sets={item.log.sets} />
              </article>
            ) : item.source === 'manual' ? (
              <div className="space-y-2">
                {manualCard(item)}
              </div>
            ) : (
              <article key={item.id} className="card p-4">
                <ActivityIdentityVisual activity={item.activity} />
                {evidence(item)}
                <p className="mt-2 text-lg font-black text-ink">{t('records.recent.activityMeta', { date: formatDate(item.date), minutes: item.activity.actualMinutes })}</p>
                {item.activity.kind === 'resistance' ? <p className="mt-1 text-sm text-slate-600">{t(`activities.focuses.${item.activity.primaryFocus}`)}</p> : null}
                {item.activity.kind === 'resistance' && item.activity.exerciseLogIds.map(id => {
                  const log = logs.find(row => row.id === id);
                  return log ? <div key={id} className="mt-3 border-t border-slate-200 pt-3"><ExerciseIdentityVisual log={log} compact /><TrainingSetSummary sets={log.sets} /></div> : null;
                })}
              </article>
              )}</div>)}
            </section>)}
          </div>
        ) : <div className="card space-y-2 p-5 text-sm leading-6 text-slate-600">
          <p>{filtering ? t('recordsDiscovery.empty') : t('records.recent.empty')}</p>
          {filtering && <button type="button" onClick={resetFilters} className="focus-ring min-h-11 rounded-md border border-calm-300 px-4 py-2 font-bold text-calm-800">{t('recordsDiscovery.clear')}</button>}
        </div>}
      </section>

      <section className="space-y-4" aria-labelledby="records-body-response-title">
        <SectionHeader id="records-body-response-title" title={t('bodyResponses.title')} subtitle={t('bodyResponses.subtitle')} icon={ClipboardCheck} />
        {sorenessState.error && <p role="alert" className="card p-4 text-red-800">{t(`soreness.errors.${sorenessState.error}`)}</p>}
        {breathingState.error && <p role="alert" className="card p-4 text-red-800">{t('bodyResponses.breathingStorageError')}</p>}
        {bodyResponses.length ? <div className="space-y-3">
          {bodyResponses.slice(0, bodyResponseLimit).map(record => <article key={record.id} data-body-response-id={record.id} className="card space-y-2 p-4">
            <p className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold text-calm-800"><span>{t(`bodyResponses.sources.${record.source}`)}</span><time dateTime={record.date}>{record.date}</time></p>
            <h3 className="text-lg font-black text-ink">{bodyResponseDetails(record)}</h3>
            {record.source === 'soreness'
              ? <ul className="space-y-1">{record.entry.regions.map(region => <li key={`${region.view ?? 'legacy'}:${region.regionId}:${region.side}`}>{sorenessPositionLabel(region, t)} · {t('bodyResponses.score', { score: region.severity })}</li>)}</ul>
              : record.source === 'breathing' ? <>
                <p>{t('session.painBefore')}：{record.log.painBefore ?? t('soreness.unknown')} → {t('session.painAfter')}：{record.painAfter}/10</p>
                {record.log.kind === 'practice' && record.log.queue?.length && Array.isArray(record.log.counts) ? <ul className="space-y-1">
                  {record.log.queue.map((item, index) => {
                    const count = (record.log.counts as unknown[])[index];
                    if (typeof count !== 'number' || !Number.isInteger(count) || count < 0 || count > 999) return null;
                    return <li key={index}>{breathingMoveTitle(item.move, language)}：{count}{item.target === null ? '' : ` / ${item.target}`}
                      {Array.isArray(record.log.skipped) && record.log.skipped[index] === true ? t('bodyResponses.breathingMoveSkipped') : ''}
                    </li>;
                  })}
                </ul> : null}
                {typeof record.log.stopReason === 'string' && record.log.stopReason && <p>{record.log.stopReason.slice(0, 500)}</p>}
                {typeof record.log.notes === 'string' && record.log.notes && <p className="whitespace-pre-wrap break-words">{record.log.notes.slice(0, 500)}</p>}
                {record.observations.map(entry => <div key={entry.id} className="space-y-1 border-t border-slate-200 pt-2">
                  <time dateTime={entry.date} className="block text-sm font-semibold text-slate-700">{entry.date}</time>
                  <ul className="space-y-1">
                    {entry.regions.map(region => <li key={`${region.view ?? 'legacy'}:${region.regionId}:${region.side}`}>
                      {sorenessPositionLabel(region, t)} · {t('bodyResponses.score', { score: region.severity })}
                      {region.symptoms.length ? ` · ${region.symptoms.map(symptom => t(`soreness.symptoms.${symptom}`)).join(' · ')}` : ''}
                      {region.note && <p className="whitespace-pre-wrap break-words">{region.note}</p>}
                    </li>)}
                  </ul>
                </div>)}
              </> : <p>{t('bodyResponses.score', { score: record.painAfter })}{'bodyArea' in record && record.bodyArea ? ` · ${t(`bodyAreas.${record.bodyArea}.label`)}` : ''}</p>}
            <Link to={bodyResponseLink(record)} className="focus-ring inline-flex min-h-11 items-center font-bold text-calm-800 underline">{t('bodyResponses.details')}</Link>
          </article>)}
          {bodyResponses.length > bodyResponseLimit && <button type="button" className="focus-ring min-h-11 rounded-md border px-4" onClick={() => setBodyResponseLimit(limit => limit + 10)}>{t('soreness.showMore')}</button>}
        </div> : <p className="card p-4 text-slate-600">{t('bodyResponses.empty')}</p>}
      </section>

      <div className="flex flex-wrap gap-x-4 gap-y-1">
        <a href="#records-cycling" className="focus-ring inline-flex min-h-11 items-center font-bold text-calm-800 underline">{t('activities.cycling')}</a>
        <a href="/breathing/index.html" className="focus-ring inline-flex min-h-11 items-center font-bold text-calm-800 underline">{t('home.breathingEntry')}</a>
        <Link to="/exercises?mode=all" className="focus-ring inline-flex min-h-11 items-center font-bold text-calm-800 underline">{t('logs.startTraining')}</Link>
      </div>

      <section className="space-y-4" aria-labelledby="records-week-title">
        <SectionHeader id="records-week-title" title={t('records.week.title')} subtitle={t('records.week.subtitle')} icon={TrendingUp} />
        <article className="card border-calm-200 bg-calm-50/80 p-5">
          <p className="text-3xl font-black text-ink">{t('records.week.count', { count: presentation.weeklyActivityCount })}</p>
          <p className="mt-2 text-sm leading-6 text-calm-800">{t('records.week.helper')}</p>
          <p className="mt-3 font-bold text-ink">{t('records.week.activeDays', { count: presentation.weeklyActiveDays })}</p>
          <dl className="mt-3 grid grid-cols-2 gap-3">
            {TRAINING_CATEGORIES.map(category => <div key={category} className="rounded-md bg-white p-3">
              <dt className="font-bold">{t(`records.categories.${category}`)}</dt>
              <dd className="mt-1 text-sm">{t('records.week.categoryDays', { count: presentation.weeklyCategoryDays[category] })}</dd>
            </div>)}
          </dl>
          <p className="mt-3 text-sm leading-6 text-slate-600">{t('records.week.countingHint')} {t('recordsDiscovery.statsHint')}</p>
        </article>
      </section>

      <section className="space-y-4" aria-labelledby="records-recovery-title">
        <SectionHeader id="records-recovery-title" title={t('records.recovery.title')} subtitle={t('records.recovery.subtitle')} icon={ClipboardCheck} />
        <ProgressSummary summary={summary} />
        <div className="grid gap-3 md:grid-cols-2">
          <article className="card p-5">
            <div className="text-xs font-black uppercase tracking-wide text-slate-500">{t('records.latest.outcomeLabel')}</div>
            <p className="mt-3 text-lg font-black text-ink">{latestOutcome ? t('records.latest.outcomeValue', { area: t(`bodyAreas.${latestOutcome.bodyArea}.label`), score: latestOutcome.score }) : t('records.latest.noOutcome')}</p>
            <p className="mt-2 text-sm text-slate-600">{latestOutcome ? t('records.latest.outcomeMeta', { date: formatDate(latestOutcome.date) }) : t('records.latest.outcomeEmpty')}</p>
          </article>
          <article className="card p-5">
            <div className="text-xs font-black uppercase tracking-wide text-slate-500">{t('records.latest.baselineLabel')}</div>
            <p className="mt-3 text-lg font-black text-ink">{savedAssessment?.functionalBaseline !== undefined ? t('records.latest.baselineValue', { score: savedAssessment.functionalBaseline }) : t('records.latest.noBaseline')}</p>
          </article>
        </div>
        <FunctionalOutcomeCheckIn outcomes={outcomes} onSave={saveOutcome} />
      </section>

      <section id="records-cycling" ref={cyclingSection} tabIndex={-1} className="scroll-mt-20 space-y-4" aria-label={t('activities.cycling')}><ActivityTracking initialKind="cycling" activities={activities} onActivitiesChange={() => setActivities(readActivities().activities)} /></section>

      <section className="space-y-4" aria-labelledby="records-history-title">
        <SectionHeader id="records-history-title" title={t('records.history.title')} subtitle={t('records.history.subtitle')} icon={History} />
        <details className="card p-3">
          <summary className="focus-ring flex min-h-11 cursor-pointer items-center rounded-md px-1 font-bold text-ink">{t('records.history.open')}</summary>
          <div className="mt-4 space-y-5">
            <ActivityTracking allowCycling={false} activities={activities} historyActivities={historyActivities} renderHistoryEvidence={activity => <>
              {evidence({ id: `activity:${activity.id}`, source: 'activity', date: activity.date, activity })}
              {activity.kind === 'resistance' && <TrainingLog logs={logs.filter(log => activity.exerciseLogIds.includes(log.id))} onLogsChange={setLogs} />}
            </>} onActivitiesChange={() => setActivities(readActivities().activities)} />
            {historyItems.length === 0 && <p role="status">{t('recordsDiscovery.empty')}</p>}
            {historyItems.map(item => item.source === 'manual' ? <div key={item.id} data-record-id={item.id}>{manualCard(item)}</div> : item.source === 'training' ? <div key={item.id} data-record-id={item.id} className="space-y-2">{evidence(item)}<TrainingLog logs={[item.log]} onLogsChange={setLogs} /></div> : null)}
          </div>
        </details>
      </section>

      <section className="card space-y-3 border-amber-100 bg-amber-50/60 p-5" aria-labelledby="records-local-data-title">
        <div>
          <h2 id="records-local-data-title" className="flex items-center gap-2 text-lg font-black text-ink"><Trash2 size={20} className="text-amber-800" aria-hidden="true" />{t('logs.clearLocalDataTitle')}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-700">{t('logs.clearLocalDataBody')}</p>
        </div>
        {clearStatus !== 'idle' ? (
          <p className="rounded-md bg-white/80 p-3 text-sm font-semibold text-amber-900" role="status">
            {clearStatus === 'success' ? t('logs.clearLocalDataSuccess') : t('logs.clearLocalDataPartial')}
          </p>
        ) : null}
        <button
          type="button"
          onClick={clearLocalData}
          className="focus-ring min-h-11 w-full rounded-md border border-amber-300 bg-white px-4 py-2 text-sm font-bold text-amber-900 sm:w-auto"
        >
          {t('logs.clearLocalDataAction')}
        </button>
      </section>
    </div>
  );
}
import { Activity, ClipboardCheck, History, Trash2, TrendingUp } from 'lucide-react';
