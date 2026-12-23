import RecoveryDraftConfirmation from '../components/RecoveryDraftConfirmation';
import type { RecoveryConfirmation } from '../services/manualWorkoutAtomic';
import { useManualRuntime } from '../services/useManualRuntime';
import { getManualRuntimeEpoch } from '../services/manualWorkoutRuntime';
import StraightChairIcon from '../components/StraightChairIcon';
import ExerciseTaxonomySelector from '../components/ExerciseTaxonomySelector';
import { EMPTY_TAXONOMY, matchesExerciseTaxonomy, type ExerciseTaxonomyFilters } from '../utils/exerciseTaxonomy';
import RecordingEquipmentFields from '../components/RecordingEquipmentFields';
import { readLibraryRecordingSelection } from '../utils/libraryRecording';
import { matchesManualExercise } from '../utils/manualWorkoutSearch';
import { getExercisePurposeInfo, matchesExerciseDiscovery } from '../utils/exerciseDiscovery';
import { REHAB_DISCOVERY_GROUPS, type ExercisePurposeFilter } from '../data/exercisePurposes';
import ExercisePurposeSelector from '../components/ExercisePurposeSelector';
import ExercisePurposeBadges from '../components/ExercisePurposeBadges';
import { draftExercise, readManualDrafts, persistManualDraft, type DraftExercise, type ManualWorkoutDraft } from '../services/manualWorkoutDraftStorage';
import { isLegacyRevisedCatalogRecord } from '../components/ManualWorkoutCard';
import FavoriteButton from '../components/FavoriteButton';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Cable, Dumbbell, GripHorizontal, Hand, PersonStanding, StretchHorizontal, Waves, Weight } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import RecordOnlyExercisePicker from '../components/RecordOnlyExercisePicker';
import { readCustomExercises, type CustomExercise } from '../services/customExerciseStorage';
import LibraryMovementArt from '../components/LibraryMovementArt';
import WorkoutMovementArt, { hasWorkoutMovementArt } from '../components/WorkoutMovementArt';
import { exercises as catalog } from '../data/exercises';
import { quickExerciseCatalogIds, quickExerciseGroups } from '../data/manualWorkoutOptions';
import { localDate } from '../services/activityStorage';
import { useI18n } from '../services/i18n';
import { copyManualExercises, readManualWorkouts, manualWorkoutId, snapshotSetEquipment } from '../services/manualWorkoutStorage';
import { getLocalizedExercise } from '../utils/localizedExercise';
import { manualWorkoutPainNotice } from '../utils/manualWorkoutPain';
import { BODY_AREAS, type BodyArea } from '../types/rehab';

const emptyExercise = (): DraftExercise => draftExercise();
const moreExerciseCatalog = catalog.filter(exercise => !quickExerciseCatalogIds.has(exercise.id));
const equipmentChoices = [
  { id: 'bodyweight', Icon: PersonStanding }, { id: 'dumbbell', Icon: Dumbbell },
  { id: 'barbell', Icon: GripHorizontal }, { id: 'machine', Icon: Cable },
  { id: 'cable', Icon: Cable }, { id: 'smith_machine', Icon: GripHorizontal },
  { id: 'resistance_band', Icon: StretchHorizontal }, { id: 'chair', Icon: StraightChairIcon },
  { id: 'wall', Icon: Hand }, { id: 'kettlebell', Icon: Weight },
  { id: 'foam_roller', Icon: Waves },
];

export default function ManualWorkoutPage() {
  const runtime = useManualRuntime();
  const { t } = useI18n();
  if (runtime?.mode === 'loading') return <p role="status">{t('manualPersistence.loading')}</p>;
  return <ReadyManualWorkoutPage />;
}
type PendingRecovery = { draft: ManualWorkoutDraft; signature: string; confirmation: RecoveryConfirmation; trigger: HTMLElement | null };

function ReadyManualWorkoutPage() {
  const { t, language } = useI18n();
  const runtime = useManualRuntime();
  const readOnly = runtime !== undefined && (runtime.mode !== 'authoritative' || runtime.lateLegacy);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [draftState] = useState(readManualDrafts);
  const resumeId = params.get('draft');
  const [resumed] = useState(() => draftState.drafts.find(row => row.id === resumeId));
  const [missingResume] = useState(() => !!resumeId && !resumed);
  const [sourceState] = useState(() => {
    const id = params.get('from');
    const state = readManualWorkouts();
    return { requested: !!id, workout: state.error ? undefined : state.workouts.find(row => row.id === id) };
  });
  const source = sourceState.workout;
  const [librarySelection] = useState(() => params.has('from') || params.has('draft') ? null : readLibraryRecordingSelection(`?${params.toString()}`));
  const [invalidLibrarySelection] = useState(() => !params.has('from') && !params.has('draft') && params.has('exercise') && !librarySelection);
  const [libraryExercise] = useState(() => {
    if (!librarySelection) return null;
    const exercise = catalog.find(item => item.id === librarySelection.exerciseId)!;
    const equipmentId = librarySelection.equipmentId;
    const equipment = equipmentId ? t(`manualWorkout.equipmentChoices.${equipmentId}`) : '';
    return draftExercise({ name: getLocalizedExercise(exercise, language).title, exerciseId: exercise.id, equipmentId, equipment,
      sets: [{ equipmentId, equipment, grip: librarySelection.grip }] });
  });
  const [previousNotes, setPreviousNotes] = useState(() => resumed?.exercises.map(e => e.previousNotes) ?? source?.exercises.map(e => e.notes) ?? [undefined]);
  const [initialExercises] = useState(() => resumed?.exercises.map(e => ({ ...e, sets: e.sets.map(set => snapshotSetEquipment(set, e)) })) ?? (source ? copyManualExercises(source).map((e, i) => draftExercise(e, isLegacyRevisedCatalogRecord(e), source.exercises[i].notes)) : [libraryExercise ?? emptyExercise()]));
  const [legacyRecords, setLegacyRecords] = useState(() => initialExercises.map(e => e.legacy));
  const [customState, setCustomState] = useState(readCustomExercises);
  const [date, setDate] = useState(() => resumed?.date ?? localDate());
  const [exercises, setExercises] = useState<DraftExercise[]>(initialExercises);
  const [doseModes, setDoseModes] = useState<('reps' | 'durationSeconds' | 'holdSeconds')[]>(() => initialExercises.map(exercise => exercise.doseMode));
  const [selectedIds, setSelectedIds] = useState<string[]>(() => initialExercises.map(exercise => exercise.exerciseId ?? ''));
  const [equipmentIds, setEquipmentIds] = useState<string[]>(() => initialExercises.map(exercise => exercise.equipmentId ?? ''));
  const [searchQueries, setSearchQueries] = useState<Record<string, string>>({});
  const [purposeFilters, setPurposeFilters] = useState<Record<string, ExercisePurposeFilter>>({});
  const [taxonomyFilters, setTaxonomyFilters] = useState<Record<string, ExerciseTaxonomyFilters>>({});
  const [discoveryAreas, setDiscoveryAreas] = useState<Record<string, BodyArea | 'all'>>({});
  const [editingExerciseIndex, setEditingExerciseIndex] = useState<number | null>(null);
  const [error, setError] = useState<'input' | 'storage' | 'write' | 'conflict' | null>(null);
  const revision = useRef(resumed?.revision ?? 0);
  const epoch = useRef(getManualRuntimeEpoch());
  const firstRender = useRef(true);
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const saveQueue = useRef(Promise.resolve());
  const saveRequest = useRef(0);
  const recoveryGeneration = useRef(0);
  const pendingRecoveryRef = useRef<PendingRecovery | null>(null);
  const [pendingRecovery, setPendingRecovery] = useState<PendingRecovery | null>(null);
  const [recoverySaving, setRecoverySaving] = useState(false);
  const recoverySavingRef = useRef(false);
  const recoveryDeferredRef = useRef(false);
  const [recoveryDeferred, setRecoveryDeferred] = useState(false);
  const saveButtonRef = useRef<HTMLButtonElement>(null);
  const identity = useRef({ id: resumed?.id ?? manualWorkoutId(), createdAt: resumed?.createdAt ?? new Date().toISOString() });
  const [saveStatus, setSaveStatus] = useState(false);
  const [cyclingMinutes, setCyclingMinutes] = useState<number | undefined>(resumed?.cyclingMinutes ?? source?.cyclingMinutes);
  const [cyclingConfirmed, setCyclingConfirmed] = useState(resumed?.cyclingConfirmed ?? false);
  const editorSignature = (nextExercises = exercises, cycleConfirmed = cyclingConfirmed) => JSON.stringify([
    date, nextExercises, doseModes, selectedIds, equipmentIds, legacyRecords, previousNotes, cyclingMinutes, cycleConfirmed,
  ]);
  // Resuming an interrupted legacy draft is a review, not agreement to replace
  // the saved history. Compare editor values, not derived localization/metadata.
  const recoveryBaseline = useRef(runtime?.mode === 'authoritative' && resumed &&
    runtime.recoveryDraftIds?.includes(resumed.id) ? editorSignature() : null);
  const latestSignature = useRef(editorSignature());
  latestSignature.current = editorSignature();
  const control = 'focus-ring mt-1 min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 py-2';
  const painNotices = exercises.map(exercise => manualWorkoutPainNotice(exercise.painBefore, exercise.painAfter));

  function changeExercise(index: number, update: (exercise: DraftExercise) => DraftExercise) {
    setExercises(current => current.map((exercise, position) => position === index ? update(exercise) : exercise));
    setError(null);
    setSaveStatus(false);
  }

  function chooseExercise(index: number, id: string) {
    setSelectedIds(current => current.map((value, position) => position === index ? id : value));
    setEquipmentIds(current => current.map((value, position) => position === index ? '' : value));
    const selected = catalog.find(item => item.id === id);
    changeExercise(index, value => ({ ...draftExercise(), ...(selectedIds[index] === id && !legacyRecords[index] ? { id: value.id } : {}), ...(selectedIds[index] === id && value.repBasis ? { repBasis: value.repBasis } : {}), sets: value.sets.map(set => ({ ...set, equipmentId: undefined, equipment: '', grip: undefined, completed: false })), name: selected ? getLocalizedExercise(selected, language).title : '', equipment: '' }));
    setLegacyRecords(current => current.map((value, position) => position === index ? false : value));
    setPreviousNotes(current => current.map((value, position) => position === index ? undefined : value));
    setEditingExerciseIndex(null);
  }

  function chooseCustomExercise(index: number, exercise: CustomExercise): void {
    setSelectedIds(current => current.map((value, position) => position === index ? exercise.id : value));
    setEquipmentIds(current => current.map((value, position) => position === index ? exercise.equipmentId ?? '' : value));
    changeExercise(index, value => ({ ...draftExercise(), ...(selectedIds[index] === exercise.id && !legacyRecords[index] ? { id: value.id } : {}), sets: value.sets.map(set => ({ ...set, equipmentId: exercise.equipmentId, equipment: exercise.equipmentId ? t(`manualWorkout.equipmentChoices.${exercise.equipmentId}`) : '', grip: undefined, completed: false })), name: exercise.name, kind: exercise.kind, recordOnly: true,
      equipment: exercise.equipmentId ? t(`manualWorkout.equipmentChoices.${exercise.equipmentId}`) : '' }));
    setLegacyRecords(current => current.map((value, position) => position === index ? false : value));
    setPreviousNotes(current => current.map((value, position) => position === index ? undefined : value));
    setEditingExerciseIndex(null);
  }

  function chooseEquipment(index: number, id: string) {
    const nextId = equipmentIds[index] === id ? '' : id;
    setEquipmentIds(current => current.map((value, position) => position === index ? nextId : value));
    changeExercise(index, value => ({ ...value, equipment: nextId ? t(`manualWorkout.equipmentChoices.${nextId}`) : '' }));
  }

  function removeExercise(index: number) {
    setLegacyRecords(current => current.filter((_, position) => position !== index));
    setPreviousNotes(current => current.filter((_, position) => position !== index));
    setExercises(current => current.filter((_, position) => position !== index));
    setDoseModes(current => current.filter((_, position) => position !== index));
    setSelectedIds(current => current.filter((_, position) => position !== index));
    setEquipmentIds(current => current.filter((_, position) => position !== index));
    setEditingExerciseIndex(current => current === index ? null : current !== null && current > index ? current - 1 : current);
  }

  async function persist(nextExercises = exercises, cycleConfirmed = cyclingConfirmed, explicit = false): Promise<boolean> {
    if (pendingRecoveryRef.current || (!explicit && recoveryDeferredRef.current)) return false;
    setSaveStatus(false);
    if (readOnly) { setError('storage'); return false; }
    if (invalidLibrarySelection) { setError('input'); return false; }
    if (draftState.error || missingResume || (sourceState.requested && !source)) { setError('storage'); return false; }
    const draft: ManualWorkoutDraft = {
      ...identity.current, revision: revision.current, date, cyclingMinutes, cyclingConfirmed: cycleConfirmed,
      exercises: nextExercises.map((exercise, index) => {
        const { exerciseId: previousId, equipmentId: previousEquipment, ...details } = exercise;
        const id = selectedIds[index];
        const selected = catalog.find(item => item.id === id);
        return { ...details, doseMode: doseModes[index], previousNotes: previousNotes[index], legacy: legacyRecords[index],
          ...(id ? { exerciseId: id } : {}), ...(equipmentIds[index] ? { equipmentId: equipmentIds[index] } : {}),
          name: (!legacyRecords[index] && selected ? getLocalizedExercise(selected, language).title : exercise.name).trim(),
          equipment: (equipmentIds[index] ? t(`manualWorkout.equipmentChoices.${equipmentIds[index]}`) : exercise.equipment).trim(),
        };
      }),
    };
    const signature = editorSignature(nextExercises, cycleConfirmed);
    const request = ++saveRequest.current;
    const generation = recoveryGeneration.current;
    const focused = document.activeElement;
    const trigger = focused instanceof HTMLElement && focused !== document.body ? focused : saveButtonRef.current;
    let success = false;
    const task = saveQueue.current.then(async () => {
      if (generation !== recoveryGeneration.current || pendingRecoveryRef.current || (!explicit && recoveryDeferredRef.current)) return;
      if (!explicit && recoveryBaseline.current !== null && signature === recoveryBaseline.current) {
        success = true;
        return;
      }
      draft.revision = revision.current;
      const result = await persistManualDraft(draft, epoch.current);
      if (typeof result === 'object') {
        // Do not present or later confirm a superseded editor snapshot. A newer
        // edit queues its own attempt. The transaction has not written anything.
        if (!mounted.current || signature !== latestSignature.current) return;
        const pending = { draft, signature, confirmation: result, trigger };
        recoveryGeneration.current++;
        pendingRecoveryRef.current = pending;
        setPendingRecovery(pending);
        return;
      }
      revision.current = draft.revision;
      if (mounted.current && window.location.pathname === '/logs/new' && draft.revision > 0 && params.get('draft') !== draft.id) navigate(`/logs/new?draft=${encodeURIComponent(draft.id)}`, { replace: true });
      success = result === 'ok';
      if (success) {
        recoveryBaseline.current = null;
        recoveryDeferredRef.current = false;
        if (mounted.current) setRecoveryDeferred(false);
      }
      if (mounted.current && request === saveRequest.current) {
        setError(result === 'ok' ? null : result === 'conflict' ? 'conflict' : result === 'corrupt' ? 'storage' : result === 'write-failed' ? 'write' : 'input');
        setSaveStatus(success);
      }
    });
    saveQueue.current = task.catch(() => { setError('write'); });
    await saveQueue.current;
    return success;
  }
  function dismissRecovery(pending: PendingRecovery) {
    // The in-memory editor stays intact. Invalidate pending timers and focus-
    // restoration saves; explicit saves still request fresh atomic consent.
    recoveryBaseline.current = pending.signature;
    recoveryGeneration.current++;
    pendingRecoveryRef.current = null;
    setPendingRecovery(null);
  }
  function deferRecovery(pending: PendingRecovery) {
    recoveryDeferredRef.current = true;
    setRecoveryDeferred(true);
    dismissRecovery(pending);
  }
  function cancelRecovery() {
    // A native cancel event can arrive before React has painted disabled controls.
    // Read the synchronous guard rather than trusting the last rendered state.
    const pending = pendingRecoveryRef.current;
    if (!pending || recoverySavingRef.current) return;
    deferRecovery(pending);
  }
  async function confirmRecovery() {
    const pending = pendingRecoveryRef.current;
    if (!pending || recoverySavingRef.current) return;
    if (readOnly || latestSignature.current !== pending.signature) {
      setError(readOnly ? 'storage' : 'conflict');
      deferRecovery(pending);
      return;
    }
    recoverySavingRef.current = true;
    setRecoverySaving(true);
    setSaveStatus(false);
    let succeeded = false;
    const task = saveQueue.current.then(async () => {
      // Do not substitute the latest revision: approval applies to the frozen
      // draft and the exact prior history shown. The atomic writer rechecks both.
      const result = await persistManualDraft(pending.draft, epoch.current, pending.confirmation);
      if (!mounted.current) return;
      if (result === 'ok') {
        succeeded = true;
        revision.current = pending.draft.revision;
        setError(null);
        setSaveStatus(true);
      } else setError(result === 'conflict' || typeof result === 'object' ? 'conflict' : result === 'corrupt' ? 'storage' : result === 'write-failed' ? 'write' : 'input');
    });
    saveQueue.current = task.catch(() => { if (mounted.current) setError('write'); });
    await saveQueue.current;
    recoverySavingRef.current = false;
    if (mounted.current) {
      setRecoverySaving(false);
      if (succeeded) {
        recoveryDeferredRef.current = false;
        setRecoveryDeferred(false);
        dismissRecovery(pending);
      } else deferRecovery(pending);
    }
  }
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    const timer = window.setTimeout(() => persist(), 300);
    return () => window.clearTimeout(timer);
  }, [date, exercises, doseModes, selectedIds, equipmentIds, legacyRecords, previousNotes, cyclingMinutes, cyclingConfirmed]);
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    persist(exercises, cyclingConfirmed, true);
  }
  function completeSet(index: number, setIndex: number) {
    const next = exercises.map((exercise, i) => i === index ? { ...exercise, sets: exercise.sets.map((set, j) => j === setIndex ? { ...set, completed: !set.completed } : set) } : exercise);
    setExercises(next);
    persist(next);
  }

  return <div className="page mx-auto max-w-2xl space-y-5">
    <Link to="/logs" className="focus-ring inline-flex min-h-11 items-center font-bold text-calm-800 underline">{t('soreness.backToRecords')}</Link>
    <div><h1 className="text-3xl font-black text-ink">{t('manualWorkout.title')}</h1><p className="mt-2 leading-7 text-slate-600">{t('manualWorkout.hint')}</p></div>
    {source && <p role="status" className="rounded-md bg-calm-50 p-3">{t('manualWorkout.reuseSource', { date: source.date })}</p>}
    {invalidLibrarySelection && <p role="alert">{t('detail.recordingSelectionUnavailable')}</p>}
    {sourceState.requested && !source && <p role="alert">{t('manualWorkout.sourceMissing')}</p>}
    {!resumed && !source && draftState.drafts.filter(d => d.date === localDate()).map(d => <Link key={d.id} className="focus-ring block min-h-11 font-bold text-calm-800 underline" to={`/logs/new?draft=${encodeURIComponent(d.id)}`} reloadDocument>{t('manualWorkout.resume')}: {d.date} · {d.exercises.map(e => e.name).filter(Boolean).join('、')}</Link>)}
    {(draftState.error || missingResume) && <p role="alert">{t('manualWorkout.storageError')}</p>}
    <p role="status" className={saveStatus ? undefined : 'invisible'}>{t('manualWorkout.draftSaved')}</p>
    {recoveryDeferred && !readOnly && <p role="status" className="rounded-md bg-calm-50 p-3">{t('manualPersistence.confirmDeferred')}</p>}
    {readOnly && <p role="alert">{t(runtime?.mode === 'authoritative' && runtime.lateLegacy ? 'manualPersistence.lateLegacy' : 'manualWorkout.storageError')}</p>}
    <form inert={readOnly} onBlur={() => persist()} onSubmit={save} className="space-y-5">
      <label className="block font-bold">{t('manualWorkout.date')}<input className={control} type="date" required max={localDate()} value={date} onChange={event => setDate(event.target.value)} /></label>
      {exercises.map((exercise, index) => {
        const query = searchQueries[exercise.id] ?? '';
        const purpose = purposeFilters[exercise.id] ?? 'all';
        const taxonomy = taxonomyFilters[exercise.id] ?? EMPTY_TAXONOMY;
        const discoveryArea = discoveryAreas[exercise.id] ?? 'all';
        const matchesCatalog = (item: typeof catalog[number]) => matchesExerciseDiscovery(item, purpose, query)
          && matchesExerciseTaxonomy(item.id, purpose, taxonomy)
          && (purpose !== 'rehab' || discoveryArea === 'all' || item.bodyArea === discoveryArea);
        const matchingCatalog = catalog.filter(matchesCatalog);
        const matchingCustom = customState.exercises.filter(item => matchesManualExercise(query, [item.name]));
        const hasMatches = catalog.some(item => matchesExerciseDiscovery(item, 'all', query)) || matchingCustom.length > 0;
        return <fieldset key={exercise.id} className="card space-y-4 p-4">
        <legend className="px-2 text-lg font-black">{t('manualWorkout.exerciseNumber', { number: index + 1 })}</legend>
        <div>
          {(selectedIds[index] || ((source || resumed) && exercise.name)) && editingExerciseIndex !== index ? <div className="space-y-2 rounded-lg bg-calm-50 p-3">
            {!legacyRecords[index] && hasWorkoutMovementArt(selectedIds[index]) && <div className="mx-auto w-full max-w-xs"><WorkoutMovementArt id={selectedIds[index]} loading="eager" /></div>}
            {catalog.some(item => item.id === selectedIds[index]) && <FavoriteButton id={selectedIds[index]} title={exercise.name} />}
            <ExercisePurposeBadges exerciseId={selectedIds[index]} />
            <p className="text-sm text-slate-600">{t('manualWorkout.artEquipmentHint')}</p>
            <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-bold text-ink">{t('manualWorkout.selectedExercise', { name: exercise.name || t('manualWorkout.otherExercise') })}</p><button type="button" className="focus-ring min-h-11 font-bold text-calm-800 underline" onClick={() => setEditingExerciseIndex(index)}>{t('manualWorkout.changeExercise')}</button></div>
          </div> : <>
          {/* Discovery controls do not autosave on blur; choosing an exercise keeps the existing save flow. */}
          <div className="space-y-3" onBlur={event => event.stopPropagation()}>
          <p className="font-bold">{t('manualWorkout.chooseExercise')}</p>
          <label className="block font-bold">{t('manualWorkout.search')}<input className={control} type="search" value={query} onChange={event => setSearchQueries(current => ({ ...current, [exercise.id]: event.target.value }))} /></label>
          <ExercisePurposeSelector value={purpose} onChange={value => { setPurposeFilters(current => ({ ...current, [exercise.id]: value })); setTaxonomyFilters(current => ({ ...current, [exercise.id]: EMPTY_TAXONOMY })); setDiscoveryAreas(current => ({ ...current, [exercise.id]: 'all' })); }} />
          <ExerciseTaxonomySelector purpose={purpose} value={taxonomy} onChange={value => setTaxonomyFilters(current => ({ ...current, [exercise.id]: value }))} area={discoveryArea} onAreaChange={value => setDiscoveryAreas(current => ({ ...current, [exercise.id]: value }))} />
          {matchingCatalog.length === 0 && <div role="status" className="space-y-2">
            <p>{t('discovery.catalogEmpty')}</p>
            <button type="button" className="focus-ring min-h-11 font-bold text-calm-800 underline" onClick={() => { setPurposeFilters(current => ({ ...current, [exercise.id]: 'all' })); setSearchQueries(current => ({ ...current, [exercise.id]: '' })); setTaxonomyFilters(current => ({ ...current, [exercise.id]: EMPTY_TAXONOMY })); setDiscoveryAreas(current => ({ ...current, [exercise.id]: 'all' })); }}>{t('discovery.clear')}</button>
          </div>}
          {purpose === 'rehab' ? <div className="mt-3 space-y-5">
            {REHAB_DISCOVERY_GROUPS.map(group => {
              const groupExercises = matchingCatalog.filter(item => getExercisePurposeInfo(item.id)?.rehabGroup === group);
              return groupExercises.length > 0 ? <section key={group} aria-labelledby={`rehab-group-${index}-${group}`}>
                <h3 id={`rehab-group-${index}-${group}`} className="mb-2 text-base font-black text-slate-800">{t(`discovery.groups.${group}`)}</h3>
                {group === 'care' && <p className="mb-3 text-sm leading-6 text-slate-600">{t('discovery.careHint')}</p>}
                <div className="grid grid-cols-1 gap-3">{groupExercises.map(item => <div key={item.id}><button type="button" aria-pressed={selectedIds[index] === item.id} onClick={() => chooseExercise(index, item.id)} className={`focus-ring flex min-h-44 w-full flex-col items-center justify-center gap-2 rounded-lg p-2 text-center text-base font-bold ${selectedIds[index] === item.id ? 'bg-calm-100 text-calm-900 ring-2 ring-calm-700' : 'bg-white text-ink'}`}><LibraryMovementArt id={item.id} /><span>{getLocalizedExercise(item, language).title}</span></button><FavoriteButton id={item.id} title={getLocalizedExercise(item, language).title} /></div>)}</div>
              </section> : null;
            })}
          </div> : <>
          <div className="mt-3 space-y-5" aria-label={t('discovery.quickGroups')}>
            {quickExerciseGroups.some(group => group.exerciseIds.some(id => matchingCatalog.some(item => item.id === id))) && <p className="font-bold text-slate-700">{t('discovery.quickGroups')}</p>}
            {quickExerciseGroups.map(group => <section key={group.id} hidden={!group.exerciseIds.some(id => { const item = catalog.find(e => e.id === id); return item && matchesCatalog(item); })} aria-labelledby={`strength-group-${index}-${group.id}`}>
              <h3 id={`strength-group-${index}-${group.id}`} className="mb-2 text-base font-black text-slate-800">{t(`manualWorkout.strengthGroups.${group.id}`)}</h3>
              <div className="grid grid-cols-1 gap-3">
                {group.exerciseIds.map(id => {
                  const catalogExercise = catalog.find(item => item.id === id);
                  return catalogExercise && matchesCatalog(catalogExercise) ? <div key={id}><button type="button" aria-pressed={selectedIds[index] === id} onClick={() => chooseExercise(index, id)} className={`focus-ring flex min-h-44 w-full flex-col items-center justify-center gap-2 rounded-lg p-2 text-center text-base font-bold ${selectedIds[index] === id ? 'bg-calm-100 text-calm-900 ring-2 ring-calm-700' : 'bg-white text-ink'}`}>
                    <WorkoutMovementArt id={id} loading="eager" />
                    <span>{getLocalizedExercise(catalogExercise, language).title}</span>
                  </button><FavoriteButton id={id} title={getLocalizedExercise(catalogExercise, language).title} /></div> : null;
                })}
              </div>
            </section>)}
          </div>
          {moreExerciseCatalog.some(matchesCatalog) && <section className="mt-3 rounded-lg border border-slate-200 py-3" aria-labelledby={`other-exercises-${index}`}>
            <h3 id={`other-exercises-${index}`} className="mb-2 px-3 text-base font-black text-slate-800">{t('discovery.other')}</h3>
            <div className="mt-3 grid grid-cols-1 gap-3">{moreExerciseCatalog.filter(matchesCatalog).map(item => <div key={item.id}><button type="button" aria-pressed={selectedIds[index] === item.id} onClick={() => chooseExercise(index, item.id)} className={`focus-ring flex min-h-44 w-full flex-col items-center justify-center gap-2 rounded-lg p-2 text-center text-base font-bold ${selectedIds[index] === item.id ? 'bg-calm-100 text-calm-900 ring-2 ring-calm-700' : 'bg-white text-ink'}`}><LibraryMovementArt id={item.id} /><span>{getLocalizedExercise(item, language).title}</span></button><FavoriteButton id={item.id} title={getLocalizedExercise(item, language).title} /></div>)}</div>
          </section>}
          </>}
          </div>
          <p className="mt-3 text-sm leading-6 text-slate-600">{t('discovery.customHint')}</p>
          <RecordOnlyExercisePicker searchQuery={query} allowCreate={!query.trim() || !hasMatches} exercises={matchingCustom} storageError={customState.error}
            onSelect={exercise => chooseCustomExercise(index, exercise)}
            onCreated={exercise => { setCustomState(readCustomExercises()); chooseCustomExercise(index, exercise); }} />
          </>}
          {exercise.recordOnly && <p className="mt-2 text-sm leading-6 text-slate-600">{t('manualWorkout.recordOnly')}</p>}
        </div>
        <label className="block text-sm font-bold">{t('manualWorkout.doseMode')}
          <select className={control} value={doseModes[index]} onChange={event => {
            const mode = event.target.value as 'reps' | 'durationSeconds' | 'holdSeconds';
            setDoseModes(current => current.map((value, position) => position === index ? mode : value));
            changeExercise(index, value => ({ ...value, sets: value.sets.map(({ reps, durationSeconds, holdSeconds, ...row }) => ({ ...row, completed: false })) }));
          }}>
            <option value="reps">{t('manualWorkout.reps')}</option>
            <option value="durationSeconds">{t('manualWorkout.durationSeconds')}</option>
            <option value="holdSeconds">{t('manualWorkout.holdSeconds')}</option>
          </select>
        </label>
        {exercise.sets.map((set, setIndex) => <div key={set.id} className="rounded-md bg-slate-50 p-3">
          <p className="mb-2 font-bold">{t('manualWorkout.setNumber', { number: setIndex + 1 })}</p>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm font-bold">{t('manualWorkout.weight')}<input className={control} type="number" inputMode="decimal" min="0" max="1000" step="any" value={set.weightKg ?? ''} onChange={event => changeExercise(index, value => ({ ...value, sets: value.sets.map((row, position) => position === setIndex ? { ...row, weightKg: event.target.value === '' ? undefined : Number(event.target.value) } : row) }))} /></label>
            {(['reps', 'durationSeconds', 'holdSeconds'] as const).filter(field => field in set || (!('reps' in set) && !('durationSeconds' in set) && !('holdSeconds' in set) && field === doseModes[index])).map(field => <label key={field} className="text-sm font-bold">{t(field === 'reps' && exercise.repBasis === 'per-side' ? 'manualWorkout.repsPerSide' : `manualWorkout.${field}`)}<input className={control} type="number" inputMode="numeric" min="1" max={field === 'reps' ? 1000 : 86400} step="1" value={set[field] ?? ''} onChange={event => changeExercise(index, value => ({ ...value, sets: value.sets.map((row, position) => position === setIndex ? { ...row, completed: event.target.value === '' ? false : row.completed, [field]: event.target.value === '' ? undefined : Number(event.target.value) } : row) }))} /></label>)}
          </div>
          <RecordingEquipmentFields value={set} onChange={update => {
            if ('equipmentId' in update) setEquipmentIds(current => current.map((value, i) => i === index ? update.equipmentId ?? '' : value));
            changeExercise(index, value => ({ ...value, sets: value.sets.map((row, i) => i === setIndex ? { ...row, ...update } : row) }));
          }} />
          <label className="mt-2 flex min-h-11 items-center gap-3 text-sm font-bold"><input type="checkbox" checked={set.warmup ?? false} onChange={event => changeExercise(index, value => ({ ...value, sets: value.sets.map((row, position) => position === setIndex ? { ...row, warmup: event.target.checked } : row) }))} />{t('manualWorkout.warmup')}</label>
          <button type="button" aria-pressed={set.completed} className="focus-ring min-h-11 font-bold text-calm-800 underline" onClick={() => completeSet(index, setIndex)}>{t(set.completed ? 'manualWorkout.setDone' : 'manualWorkout.completeSet')}</button>
          {exercise.sets.length > 1 && <button className="focus-ring mt-2 min-h-11 text-sm font-bold text-calm-800 underline" type="button" onClick={() => changeExercise(index, value => ({ ...value, sets: value.sets.filter((_, position) => position !== setIndex) }))}>{t('manualWorkout.removeSet')}</button>}
        </div>)}
        <div className="flex flex-wrap gap-4">
          {exercise.sets.length < 20 && <button className="focus-ring min-h-11 font-bold text-calm-800 underline" type="button" onClick={() => changeExercise(index, value => ({ ...value, sets: [...value.sets, { id: manualWorkoutId(), completed: false, equipmentId: equipmentIds[index] || undefined, equipment: equipmentIds[index] ? t(`manualWorkout.equipmentChoices.${equipmentIds[index]}`) : '', grip: value.sets[value.sets.length - 1]?.grip }] }))}>{t('manualWorkout.addSet')}</button>}
          {exercises.length > 1 && <button className="focus-ring min-h-11 font-bold text-calm-800 underline" type="button" onClick={() => removeExercise(index)}>{t('manualWorkout.removeExercise')}</button>}
        </div>
        <details className="rounded-md border border-slate-200 p-3"><summary className="focus-ring min-h-11 cursor-pointer py-2 font-bold">{equipmentIds[index] ? t('manualWorkout.selectedEquipment', { name: t(`manualWorkout.equipmentChoices.${equipmentIds[index]}`) }) : t('manualWorkout.equipment')}</summary><div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5">{equipmentChoices.map(({ id, Icon }) => <button key={id} type="button" aria-pressed={equipmentIds[index] === id} onClick={() => chooseEquipment(index, id)} className={`focus-ring flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg border p-2 text-center text-xs font-bold ${equipmentIds[index] === id ? 'border-calm-700 bg-calm-100 text-calm-900' : 'border-slate-300 bg-white text-ink'}`}><Icon size={22} aria-hidden="true" /><span>{t(`manualWorkout.equipmentChoices.${id}`)}</span></button>)}</div></details>
        <p className="text-sm text-slate-600">{t('manualWorkout.newSetEquipmentHint')}</p>
        {previousNotes[index] && <p className="whitespace-pre-wrap break-words text-sm text-slate-600">{t('manualWorkout.previousNotes')}: {previousNotes[index]}</p>}
        <label className="block text-sm font-bold">{t('manualWorkout.notes')}<textarea maxLength={2000} className={control} value={exercise.notes ?? ''} onChange={event => changeExercise(index, value => ({ ...value, notes: event.target.value }))} /></label>
        <details className="rounded-md border border-slate-200 p-3"><summary className="focus-ring min-h-11 cursor-pointer py-2 font-bold">{t('manualWorkout.feedback')}</summary>
          <div className="mt-3 space-y-3">
            <label className="block text-sm font-bold">{t('manualWorkout.kind')}<select className={control} value={exercise.kind ?? ''} onChange={event => changeExercise(index, value => ({ ...value, kind: event.target.value === '' ? undefined : event.target.value as 'strength' | 'mobility' }))}><option value="">{t('manualWorkout.unknown')}</option><option value="strength">{t('manualWorkout.strength')}</option><option value="mobility">{t('manualWorkout.mobility')}</option></select></label>
            <label className="block text-sm font-bold">{t('manualWorkout.bodyArea')}<select className={control} value={exercise.bodyArea ?? ''} onChange={event => changeExercise(index, value => ({ ...value, bodyArea: event.target.value === '' ? undefined : event.target.value as BodyArea }))}><option value="">{t('manualWorkout.unknown')}</option>{BODY_AREAS.map(area => <option key={area} value={area}>{t(`bodyAreas.${area}.label`)}</option>)}</select></label>
            <div className="grid grid-cols-2 gap-3">{(['painBefore', 'painAfter'] as const).map(field => <label key={field} className="text-sm font-bold">{t(`manualWorkout.${field}`)}<select className={control} value={exercise[field] ?? ''} onChange={event => changeExercise(index, value => ({ ...value, [field]: event.target.value === '' ? undefined : Number(event.target.value) }))}><option value="">{t('manualWorkout.unknown')}</option>{Array.from({ length: 11 }, (_, score) => <option key={score} value={score}>{score}/10</option>)}</select></label>)}</div>
            <label className="block text-sm font-bold">{t('manualWorkout.effort')}<select className={control} value={exercise.effort ?? ''} onChange={event => changeExercise(index, value => ({ ...value, effort: event.target.value === '' ? undefined : Number(event.target.value) }))}><option value="">{t('manualWorkout.unknown')}</option>{Array.from({ length: 11 }, (_, score) => <option key={score} value={score}>{score}/10</option>)}</select></label>
            {(exercise.painBefore === undefined) !== (exercise.painAfter === undefined) && <p role="alert" className="text-sm text-red-800">{t('manualWorkout.painPair')}</p>}
            {painNotices[index] && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">{t(painNotices[index] === 'stop' ? 'manualWorkout.stopWarning' : 'manualWorkout.warning')}</p>}
          </div>
        </details>
      </fieldset>;})}
      {exercises.length < 12 && <button className="focus-ring min-h-11 w-full rounded-md border border-calm-600 px-4 font-bold text-calm-800" type="button" onClick={() => { setLegacyRecords(current => [...current, false]); setPreviousNotes(current => [...current, undefined]); setExercises(current => [...current, emptyExercise()]); setDoseModes(current => [...current, 'reps']); setSelectedIds(current => [...current, '']); setEquipmentIds(current => [...current, '']); }}>{t('manualWorkout.addExercise')}</button>}
      <label className="block font-bold">{t('manualWorkout.cyclingMinutes')}<input className={control} type="number" min="1" max="1440" step="1" value={cyclingMinutes ?? ''} onChange={event => { setSaveStatus(false); setCyclingConfirmed(false); setCyclingMinutes(event.target.value === '' ? undefined : Number(event.target.value)); }} /></label>
      <p className="text-sm text-slate-600">{t('manualWorkout.cyclingDraftHint')}</p>
      <button type="button" aria-pressed={cyclingConfirmed} className="focus-ring min-h-11 font-bold text-calm-800 underline" onClick={() => { const confirmed = !cyclingConfirmed; setCyclingConfirmed(confirmed); persist(exercises, confirmed); }}>{t(cyclingConfirmed ? 'manualWorkout.cyclingDone' : 'manualWorkout.confirmCycling')}</button>
      {error && <p role="alert" className="rounded-md bg-red-50 p-3 font-bold text-red-800">{t(error === 'conflict' ? 'manualWorkout.conflict' : error === 'storage' ? 'manualWorkout.storageError' : error === 'write' ? 'manualWorkout.writeError' : 'manualWorkout.saveError')}</p>}
      {error === 'conflict' && <Link reloadDocument to={`/logs/new?draft=${encodeURIComponent(identity.current.id)}`} className="focus-ring block min-h-11 underline">{t('manualWorkout.reloadDraft')}</Link>}
      <button className="focus-ring min-h-12 w-full rounded-md bg-calm-700 px-4 font-bold text-white" type="submit" ref={saveButtonRef}>{t('manualWorkout.saveDraft')}</button>
    </form>
    {pendingRecovery && <RecoveryDraftConfirmation confirmation={pendingRecovery.confirmation} trigger={pendingRecovery.trigger}
      saving={recoverySaving} onCancel={cancelRecovery} onConfirm={confirmRecovery} />}
  </div>;
}
