import { AlertTriangle, ArrowLeft, CheckCircle2, ClipboardCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { safetyStorageKey } from '../data/safety';
import { useI18n } from '../services/i18n';
import { createTrainingLog, saveLog } from '../services/logService';
import { getOutcomeEntries } from '../services/outcomeStorage';
import { BODY_AREAS, type Exercise, type TrainingLogEntry, type TrainingSet } from '../types/rehab';
import { hasRecentOutcome } from '../utils/homeNextAction';
import { hasPainValue, shouldStopForPain, shouldUseRecoveryMode, shouldWarnForPainIncrease } from '../utils/painRules';
import { normalizeStopReasonForSave, USER_EXIT_REASON_CODE } from '../utils/trainingLogStopReasons';
import { persistSessionLogOnce } from '../utils/sessionSave';
import { canEnterSession, getSafetyStatus, type SafetyStatus } from '../utils/safety';
import PainScale from './PainScale';
import ActiveSessionPanel from './ActiveSessionPanel';
import TrainingSetEditor from './TrainingSetEditor';
import ExerciseIdentityVisual from './ExerciseIdentityVisual';
import SavedRoutineReturnLink from './SavedRoutineReturnLink';
import TrainingSetSummary from './TrainingSetSummary';

interface SessionTrackerProps {
  exercise: Exercise;
  onNavigateBack: () => void;
}

type SessionPhase = 'before' | 'active' | 'finish' | 'saved';

const DIFFICULTY_LEVELS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

// Read-only preflight floor: the existing v1 confirmation must still be the
// one this screen observed. This deliberately does not write or repair safety
// storage; pending-warning persistence needs a separate compatibility contract.
function isSameCurrentSafety(initial: SafetyStatus, current: SafetyStatus): boolean {
  return canEnterSession(initial) && canEnterSession(current)
    && initial.redFlags.length === 0 && current.redFlags.length === 0
    && initial.safetyDate === current.safetyDate
    && initial.completedAt === current.completedAt;
}

export default function SessionTracker({ exercise, onNavigateBack }: SessionTrackerProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { language, t } = useI18n();
  const [phase, setPhase] = useState<SessionPhase>('before');
  const [initialSafety] = useState(getSafetyStatus);
  const [safetyInvalidated, setSafetyInvalidated] = useState(() => !isSameCurrentSafety(initialSafety, getSafetyStatus()));
  const safetyInvalidatedRef = useRef(safetyInvalidated);
  const [painBefore, setPainBefore] = useState<number | null>(null);
  const [painAfter, setPainAfter] = useState<number | null>(null);
  const [useRecoveryMode, setUseRecoveryMode] = useState(false);
  const [currentSet, setCurrentSet] = useState(1);
  const [completedSets, setCompletedSets] = useState(0);
  const [resting, setResting] = useState(false);
  const [restTimerKey, setRestTimerKey] = useState(0);
  const [difficultyRating, setDifficultyRating] = useState(5);
  const [notes, setNotes] = useState('');
  const [stoppedEarly, setStoppedEarly] = useState(false);
  const [stopReason, setStopReason] = useState('');
  const [savedLog, setSavedLog] = useState<TrainingLogEntry | null>(null);
  const [needsOutcomeCheckIn, setNeedsOutcomeCheckIn] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [trainingSets, setTrainingSets] = useState<TrainingSet[]>([]);
  const [exitDialogOpen, setExitDialogOpen] = useState(false);
  const backButtonRef = useRef<HTMLButtonElement>(null);
  const exitButtonRef = useRef<HTMLButtonElement>(null);
  const continueSessionButtonRef = useRef<HTMLButtonElement>(null);
  const exitDialogRef = useRef<HTMLDialogElement>(null);
  const savedTitleRef = useRef<HTMLHeadingElement>(null);
  const lastExitTriggerRef = useRef<HTMLButtonElement | null>(null);
  const saveInProgressRef = useRef(false);

  const painBlocksStart = shouldStopForPain(painBefore);
  const recoveryModeSuggested = shouldUseRecoveryMode(painBefore);
  const painAfterWarning = shouldWarnForPainIncrease(painBefore, painAfter);
  const canStart = !safetyInvalidated && hasPainValue(painBefore) && !painBlocksStart;
  const canSaveLog = hasPainValue(painBefore) && hasPainValue(painAfter);
  const hasStartedExercise = phase === 'active' || phase === 'finish';
  const canSaveExitLog = hasStartedExercise && hasPainValue(painBefore) && hasPainValue(painAfter);
  const isStaticHeat = exercise.id === 'neck-heat-relax';
  const recoverySuggestion = isStaticHeat && language === 'en' ? undefined : exercise.regressions?.[0];
  const supportsSetDetails = exercise.type === 'strength' && exercise.equipment.some(item => item === 'dumbbell' || item === 'kettlebell');

  useEffect(() => {
    if (phase !== 'before') return;
    const invalidate = () => {
      safetyInvalidatedRef.current = true;
      setSafetyInvalidated(true);
    };
    const recheck = () => {
      if (!isSameCurrentSafety(initialSafety, getSafetyStatus())) invalidate();
    };
    const onStorage = (event: StorageEvent) => {
      // A later affirmative cannot silently clear a warning already observed
      // in this mounted preflight. Require an explicit new safety check.
      if (event.key === safetyStorageKey || event.key === null) invalidate();
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', recheck);
    window.addEventListener('pageshow', recheck);
    document.addEventListener('visibilitychange', recheck);
    recheck();
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', recheck);
      window.removeEventListener('pageshow', recheck);
      document.removeEventListener('visibilitychange', recheck);
    };
  }, [phase, initialSafety]);

  function startSession(): void {
    // Check again at the click boundary, even if a storage event is queued.
    if (safetyInvalidatedRef.current || !isSameCurrentSafety(initialSafety, getSafetyStatus())) {
      safetyInvalidatedRef.current = true;
      setSafetyInvalidated(true);
      return;
    }
    if (canStart) setPhase('active');
  }

  useEffect(() => {
    const dialog = exitDialogRef.current;
    if (!exitDialogOpen || !dialog) return;

    dialog.showModal();
    continueSessionButtonRef.current?.focus();

    return () => {
      dialog.close();
      const trigger = lastExitTriggerRef.current;
      if (trigger?.isConnected) trigger.focus();
    };
  }, [exitDialogOpen]);

  useEffect(() => {
    if (phase !== 'saved') return;

    const focusFrame = window.requestAnimationFrame(() => savedTitleRef.current?.focus());
    return () => window.cancelAnimationFrame(focusFrame);
  }, [phase]);

  function completedRepCount(): number {
    return completedSets > 0 ? exercise.reps : 0;
  }

  function completeSet(): void {
    const nextCompletedSets = currentSet;
    setCompletedSets(nextCompletedSets);

    if (currentSet >= exercise.sets) {
      if (supportsSetDetails) setTrainingSets(Array.from({ length: nextCompletedSets }, () => ({ reps: exercise.reps, completed: true })));
      setResting(false);
      setPhase('finish');
      return;
    }

    setResting(true);
    setRestTimerKey((value) => value + 1);
  }

  function startNextSet(): void {
    setCurrentSet((value) => Math.min(value + 1, exercise.sets));
    setResting(false);
  }

  function stopEarly(): void {
    if (supportsSetDetails) setTrainingSets(Array.from({ length: completedSets }, () => ({ reps: exercise.reps, completed: true })));
    setStoppedEarly(true);
    setStopReason('');
    setPhase('finish');
  }

  function completeLog(): void {
    if (!hasPainValue(painBefore) || !hasPainValue(painAfter)) return;

    const log = createTrainingLog({
      exercise,
      setsCompleted: stoppedEarly ? completedSets : exercise.sets,
      repsCompleted: stoppedEarly ? completedRepCount() : exercise.reps,
      painBefore,
      painAfter,
      difficultyRating,
      stoppedEarly,
      recoveryMode: useRecoveryMode,
      notes,
      stopReason: normalizeStopReasonForSave(stopReason, stoppedEarly, notes),
      sets: trainingSets.length > 0 ? trainingSets : undefined,
    });

    persistAndConfirm(log);
  }

  function saveAndExit(): void {
    if (!canSaveExitLog || !hasPainValue(painBefore) || !hasPainValue(painAfter)) return;

    const log = createTrainingLog({
      exercise,
      setsCompleted: completedSets,
      repsCompleted: completedRepCount(),
      painBefore,
      painAfter,
      difficultyRating,
      stoppedEarly: true,
      recoveryMode: useRecoveryMode,
      notes,
      stopReason: USER_EXIT_REASON_CODE,
      sets: trainingSets.length > 0 ? trainingSets : undefined,
    });

    persistAndConfirm(log);
  }

  function persistAndConfirm(log: TrainingLogEntry): void {
    setSaveError(false);

    const saveResult = persistSessionLogOnce(saveInProgressRef, log, saveLog);
    if (saveResult === 'duplicate') return;
    if (saveResult === 'failed') {
      setSaveError(true);
      return;
    }

    setExitDialogOpen(false);
    setSavedLog(log);
    setNeedsOutcomeCheckIn(!hasRecentOutcome(getOutcomeEntries(), log.bodyArea));
    setPhase('saved');
  }

  function exitWithoutSaving(): void {
    setExitDialogOpen(false);
    onNavigateBack();
  }

  function addOutcomeNow(): void {
    const search = savedLog && BODY_AREAS.includes(savedLog.bodyArea) ? `?outcomeArea=${savedLog.bodyArea}` : '';
    navigate(`/logs${search}#function-check-in`);
  }

  function returnHome(): void {
    navigate('/');
  }

  function viewSavedLog(): void {
    navigate('/logs');
  }

  function addBodyResponse(): void {
    if (!savedLog) return;
    const search = new URLSearchParams({ source: 'guided-training', linkedRecordId: `training:${savedLog.id}`, label: exercise.title });
    navigate(`/logs/body-response?${search.toString()}`);
  }

  function openExitDialog(trigger: HTMLButtonElement | null): void {
    lastExitTriggerRef.current = trigger;
    setExitDialogOpen(true);
  }

  function handleBack(): void {
    if (hasStartedExercise) {
      openExitDialog(backButtonRef.current);
      return;
    }

    onNavigateBack();
  }

  const sessionHeader = (
    <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <button
        ref={backButtonRef}
        type="button"
        onClick={handleBack}
        className="focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-4 font-bold text-slate-700"
      >
        <ArrowLeft size={18} />
        {t('session.back')}
      </button>
      {hasStartedExercise ? (
        <button
          ref={exitButtonRef}
          type="button"
          onClick={() => openExitDialog(exitButtonRef.current)}
          className="focus-ring inline-flex min-h-11 items-center justify-center rounded-md border border-red-200 bg-red-50 px-4 font-bold text-red-700"
        >
          {t('session.exitSession')}
        </button>
      ) : null}
    </div>
  );

  const exitDialog = exitDialogOpen ? (
    <dialog
      ref={exitDialogRef}
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none items-end border-0 bg-transparent px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-5 backdrop:bg-slate-950/45 open:flex sm:items-center sm:justify-center sm:py-5"
      aria-labelledby="session-exit-title"
      aria-describedby="session-exit-description"
      onCancel={(event) => { event.preventDefault(); setExitDialogOpen(false); }}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return;
        const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)'));
        const current = controls.findIndex(control => control === document.activeElement);
        if (current < 0 || controls.length === 0) return;
        event.preventDefault();
        controls[(current + (event.shiftKey ? -1 : 1) + controls.length) % controls.length].focus();
      }}
    >
      <div className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-lg bg-white p-4 shadow-xl">
        <div className="flex items-center gap-2 text-red-800">
          <AlertTriangle size={22} />
          <h2 id="session-exit-title" className="text-xl font-bold">{t('session.exitTitle')}</h2>
        </div>
        <p id="session-exit-description" className="mt-3 text-slate-700">{t('session.exitConfirmCopy')}</p>
        {hasStartedExercise ? (
          <div className="mt-4 space-y-3">
            <PainScale usePainBands label={t('session.painAfter')} value={painAfter} onChange={setPainAfter} zeroLabel={t('session.confirmNoPain')} />
            {!hasPainValue(painAfter) ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
                {t('session.exitPainAfterRequired')}
              </div>
            ) : null}
            {painAfterWarning ? (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                {t('session.painAfterWarning')}
              </div>
            ) : null}
            {saveError ? (
              <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                {t('session.saveError')}
              </div>
            ) : null}
          </div>
        ) : null}
        {!hasPainValue(painBefore) ? (
          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
            {t('session.painRequiredBefore')}
          </div>
        ) : null}
        <div className="mt-5 grid gap-2">
          <button
            ref={continueSessionButtonRef}
            type="button"
            onClick={() => setExitDialogOpen(false)}
            className="focus-ring min-h-11 rounded-md bg-calm-700 px-4 font-bold text-white"
          >
            {t('session.continueSession')}
          </button>
          <button
            type="button"
            disabled={!canSaveExitLog}
            onClick={saveAndExit}
            className="focus-ring min-h-11 rounded-md border border-calm-200 bg-calm-50 px-4 font-bold text-calm-800 disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
          >
            {t('session.saveAndExit')}
          </button>
          <button
            type="button"
            onClick={exitWithoutSaving}
            className="focus-ring min-h-11 rounded-md border border-red-300 bg-white px-4 font-bold text-red-700"
          >
            {t('session.exitWithoutSaving')}
          </button>
        </div>
      </div>
    </dialog>
  ) : null;

  if (phase === 'before') {
    return (
      <>
        {sessionHeader}
        {exitDialog}
        <section className="card space-y-5 p-4">
          <h1 className="text-2xl font-bold text-ink">{exercise.title}</h1>
          <PainScale usePainBands label={t('session.painBefore')} value={painBefore} onChange={setPainBefore} zeroLabel={t('session.confirmNoPain')} />
          {!hasPainValue(painBefore) ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-slate-700">
              {t('session.painRequiredBefore')}
            </div>
          ) : null}
          {recoveryModeSuggested ? (
            <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-900">
              <p>{t(isStaticHeat ? 'session.staticHeatRecoveryCopy' : 'session.recoveryCopy')}</p>
              {recoverySuggestion ? <p className="font-semibold">{t('session.recoverySuggestion', { value: recoverySuggestion })}</p> : null}
              <label className="flex min-h-11 items-center gap-3 rounded-md bg-white/70 px-3 font-bold">
                <input type="checkbox" checked={useRecoveryMode} onChange={(event) => setUseRecoveryMode(event.target.checked)} className="h-5 w-5 accent-calm-600" />
                {t('session.useRecoveryMode')}
              </label>
            </div>
          ) : null}
          {painBlocksStart ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
              {t('session.painBlockCopy')}
            </div>
          ) : null}
          {safetyInvalidated ? (
            <div className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
              <p id="preflight-safety-required" role="alert">{t('session.safetyRequiredBody')}</p>
              <Link to="/safety" state={{ from: `${location.pathname}${location.search}` }} className="focus-ring inline-flex min-h-11 items-center font-bold underline">
                {t('session.redoSafety')}
              </Link>
            </div>
          ) : null}
          <button
            disabled={!canStart}
            type="button"
            aria-describedby={safetyInvalidated ? 'preflight-safety-required' : undefined}
            onClick={startSession}
            className="focus-ring min-h-11 w-full rounded-md bg-calm-700 px-4 py-3 font-bold text-white disabled:bg-slate-300"
          >
            {t('session.start')}
          </button>
        </section>
      </>
    );
  }

  if (phase === 'saved' && savedLog) {
    return (
      <>
        {sessionHeader}
        <section className="card space-y-5 p-4" aria-labelledby="session-saved-title">
          <div className="flex items-center gap-2 text-calm-700">
            <ClipboardCheck size={24} />
            <h1 ref={savedTitleRef} id="session-saved-title" tabIndex={-1} className="focus-ring text-2xl font-bold text-ink">{t('session.savedTitle')}</h1>
          </div>
          <p role="status" aria-live="polite" className="leading-7 text-slate-700">{t('session.savedLocally')}</p>
          <ExerciseIdentityVisual exercise={exercise} />
          <div className="rounded-lg border border-calm-100 bg-calm-50 p-4">
            <p className="text-lg font-black text-ink">
              {t('session.savedPain', { before: savedLog.painBefore, after: savedLog.painAfter })}
            </p>
            <p className="mt-2 text-sm leading-6 text-calm-800">
              {t(savedLog.stoppedEarly ? 'session.savedStoppedEarly' : 'session.savedCompleted', {
                completed: savedLog.setsCompleted,
                planned: savedLog.plannedSets,
              })}
            </p>
          </div>
          <TrainingSetSummary sets={savedLog.sets} />
          {painAfterWarning ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
              {t('session.painAfterWarning')}
            </div>
          ) : null}
          <SavedRoutineReturnLink exerciseId={exercise.id} />
          <div>
            <button type="button" onClick={addBodyResponse} className="focus-ring mb-2 min-h-12 w-full rounded-md border border-calm-600 px-4 py-3 font-bold text-calm-800">
              {t('session.savedAddBodyResponse')}
            </button>
            <button
              type="button"
              onClick={needsOutcomeCheckIn ? addOutcomeNow : returnHome}
              className="focus-ring min-h-14 w-full rounded-md bg-calm-700 px-4 py-3 text-lg font-bold text-white"
            >
              {t(needsOutcomeCheckIn ? 'session.savedAddOutcome' : 'session.savedReturnHome')}
            </button>
            <button type="button" onClick={viewSavedLog} className="focus-ring mt-2 min-h-11 w-full rounded-md px-4 py-2 font-bold text-slate-600 underline underline-offset-4">
              {t('session.savedViewRecords')}
            </button>
          </div>
        </section>
      </>
    );
  }

  if (phase === 'finish') {
    return (
      <>
        {sessionHeader}
        {exitDialog}
        <section className="card space-y-5 p-4">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="text-calm-700" />
            <h1 className="text-2xl font-bold text-ink">{t('session.finishTitle')}</h1>
          </div>
          <ExerciseIdentityVisual exercise={exercise} />
          <PainScale usePainBands label={t('session.painAfter')} value={painAfter} onChange={setPainAfter} zeroLabel={t('session.confirmNoPain')} />
          {!hasPainValue(painAfter) ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-slate-700">
              {t('session.painRequiredAfter')}
            </div>
          ) : null}
          {painAfterWarning ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
              {t('session.painAfterWarning')}
            </div>
          ) : null}
          <PainScale
            label={t('session.difficulty')}
            value={difficultyRating}
            onChange={setDifficultyRating}
            levelDescriptions={Object.fromEntries(
              DIFFICULTY_LEVELS.map((value) => [value, t(`session.difficultyLabels.${value}`)]),
            )}
          />
          {supportsSetDetails ? <TrainingSetEditor sets={trainingSets} plannedReps={exercise.reps} onChange={setTrainingSets} /> : null}
          <label className="block">
            <span className="mb-2 block font-semibold text-slate-800">{t('session.notes')}</span>
            <textarea value={notes} onChange={(event) => setNotes(event.target.value)} className="focus-ring min-h-24 w-full rounded-md border border-slate-200 p-3" placeholder={t('session.notesPlaceholder')} />
          </label>
          {stoppedEarly ? (
            <label className="block">
              <span className="mb-2 block font-semibold text-slate-800">{t('session.stopReason')}</span>
              <input value={stopReason} onChange={(event) => setStopReason(event.target.value)} placeholder={t('session.earlyStopDefault')} className="focus-ring min-h-11 w-full rounded-md border border-slate-200 px-3" />
            </label>
          ) : null}
          {saveError ? (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
              {t('session.saveError')}
            </div>
          ) : null}
          <button type="button" disabled={!canSaveLog} onClick={completeLog} className="focus-ring min-h-11 w-full rounded-md bg-calm-700 px-4 py-3 font-bold text-white disabled:bg-slate-300">
            {t('session.saveLog')}
          </button>
        </section>
      </>
    );
  }

  return (
    <>
      {sessionHeader}
      {exitDialog}
      <ActiveSessionPanel
        exercise={exercise}
        currentSet={currentSet}
        resting={resting}
        restTimerKey={restTimerKey}
        useRecoveryMode={useRecoveryMode}
        onCompleteSet={completeSet}
        onNextSet={startNextSet}
        onStop={stopEarly}
      />
    </>
  );
}
