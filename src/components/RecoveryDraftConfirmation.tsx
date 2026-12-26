import { useEffect, useRef } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useI18n } from '../services/i18n';
import type { RecoveryConfirmation } from '../services/manualWorkoutAtomic';
import type { ManualWorkout } from '../services/manualWorkoutStorage';
import { exercises as catalog } from '../data/exercises';
import { equipmentChoiceIds } from '../data/manualWorkoutOptions';
import { getLocalizedExercise } from '../utils/localizedExercise';
import { isLegacyRevisedCatalogRecord } from '../utils/recordsDiscovery';

function HistoryPreview({ workout, other }: { workout: ManualWorkout | null; other: ManualWorkout | null }) {
  const { t, language } = useI18n();
  // Keep the recorded wording as well as the localized catalog/choice label.
  // A recovery preview must not silently hide a differing saved text snapshot.
  const labelWithSnapshot = (label: string, recorded: string | undefined) =>
    recorded && recorded !== label ? `${label} (${recorded})` : label;
  const equipmentLabel = (id: string | undefined, recorded: string | undefined) => {
    const known = equipmentChoiceIds.find(choice => choice === id);
    return known ? labelWithSnapshot(t(`manualWorkout.equipmentChoices.${known}`), recorded) : recorded || id || '';
  };
  if (!workout) return <p>{t('manualPersistence.confirmNoHistory')}</p>;
  return <div className="space-y-2 text-sm break-words">
    <p>{workout.date}</p>
    {workout.exercises.map((exercise, index) => {
      const selected = catalog.find(item => item.id === exercise.exerciseId);
      const name = selected && !isLegacyRevisedCatalogRecord(exercise)
        ? labelWithSnapshot(getLocalizedExercise(selected, language).title, exercise.name) : exercise.name;
      const equipment = equipmentLabel(exercise.equipmentId, exercise.equipment);
      return <div key={index}>
        <p className="font-bold">{name}{equipment ? ` · ${equipment}` : ''}</p>
        <ul className="space-y-1">
          {exercise.sets.map((set, setIndex) => <li key={setIndex}>
            {[t('manualWorkout.setNumber', { number: setIndex + 1 }),
              set.reps === undefined ? null : t(exercise.repBasis === 'per-side' ? 'manualWorkout.repsPerSideValue' : 'manualWorkout.repsValue', { value: set.reps }),
              set.durationSeconds === undefined ? null : t('manualWorkout.durationValue', { value: set.durationSeconds }),
              set.holdSeconds === undefined ? null : t('manualWorkout.holdValue', { value: set.holdSeconds }),
              set.weightKg === undefined ? null : t('manualWorkout.weightValue', { value: set.weightKg }),
              set.warmup === true ? t('manualWorkout.warmup') : set.warmup === false ? t('manualPersistence.confirmNonWarmup')
                : other?.exercises[index]?.sets[setIndex]?.warmup !== undefined ? t('manualPersistence.confirmWarmupUnspecified') : null,
              set.equipmentId === undefined && set.equipment === undefined ? equipment : equipmentLabel(set.equipmentId, set.equipment), set.grip].filter(Boolean).join(' · ')}
          </li>)}
        </ul>
        {(exercise.kind || exercise.bodyArea || exercise.recordOnly) && <p>{[
          exercise.kind ? t(`manualWorkout.${exercise.kind}`) : null,
          exercise.bodyArea ? t(`bodyAreas.${exercise.bodyArea}.label`) : null,
          exercise.recordOnly ? t('manualWorkout.recordOnly') : null,
        ].filter(Boolean).join(' · ')}</p>}
        {exercise.painBefore !== undefined && exercise.painAfter !== undefined && <p>{t('manualWorkout.painSummary', { before: exercise.painBefore, after: exercise.painAfter })}</p>}
        {exercise.effort !== undefined && <p>{t('manualWorkout.effortSummary', { effort: exercise.effort })}</p>}
        {exercise.notes && <p className="whitespace-pre-wrap">{t('manualWorkout.notes')}: {exercise.notes}</p>}
      </div>;
    })}
    {workout.cyclingMinutes !== undefined && <p>{t('manualWorkout.cyclingSummary', { minutes: workout.cyclingMinutes })}</p>}
  </div>;
}

export default function RecoveryDraftConfirmation({ confirmation, trigger, saving, onCancel, onConfirm }: {
  confirmation: RecoveryConfirmation; trigger: HTMLElement | null; saving: boolean;
  onCancel: () => void; onConfirm: () => void;
}) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const confirmMetadata = confirmation.projected !== null && (confirmation.saved.createdAt !== confirmation.projected.createdAt
    || confirmation.saved.exercises.some((exercise, index) => {
      const proposed = confirmation.projected!.exercises[index];
      return proposed && (exercise.exerciseId !== proposed.exerciseId
        || (exercise.instanceId !== undefined && exercise.instanceId !== proposed.instanceId));
    }));
  const cancelRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const cancelAction = useRef(onCancel);
  cancelAction.current = onCancel;
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    // Native cancellation and keyboard Escape must be intercepted even when
    // disabling the focused button moves focus outside the dialog in Chromium.
    // Parent cancellation also checks the synchronous pending-write ref.
    const nativeCancel = (event: Event) => { event.preventDefault(); cancelAction.current(); };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !dialog.open) return;
      event.preventDefault();
      event.stopPropagation();
      cancelAction.current();
    };
    dialog.addEventListener('cancel', nativeCancel);
    document.addEventListener('keydown', escape, true);
    dialog.showModal();
    cancelRef.current?.focus();
    return () => {
      dialog.removeEventListener('cancel', nativeCancel);
      document.removeEventListener('keydown', escape, true);
      dialog.close();
      if (trigger?.isConnected) trigger.focus();
    };
  }, [trigger]);
  useEffect(() => { if (saving) panelRef.current?.focus(); }, [saving]);
  return <dialog ref={dialogRef} aria-busy={saving} aria-labelledby="recovery-confirm-title" aria-describedby="recovery-confirm-description"
    className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none items-center justify-center border-0 bg-transparent p-4 backdrop:bg-slate-950/45 backdrop:backdrop-grayscale open:flex"
    onKeyDown={event => {
      if (event.key !== 'Tab') return;
      const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
      const current = buttons.findIndex(button => button === document.activeElement);
      if (!buttons.length) { event.preventDefault(); return; }
      event.preventDefault();
      buttons[(current < 0 ? 0 : (current + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length)].focus();
    }}>
    <div ref={panelRef} tabIndex={-1} className="flex max-h-[85dvh] w-full max-w-md flex-col overflow-hidden rounded-lg bg-white p-4 shadow-xl">
      <div className="flex items-center gap-2 text-red-800"><AlertTriangle size={22} aria-hidden="true" />
        <h2 id="recovery-confirm-title" className="text-lg font-bold">{t(confirmation.projected ? 'manualPersistence.confirmReplaceTitle' : 'manualPersistence.confirmRemoveTitle')}</h2></div>
      <p id="recovery-confirm-description" className="mt-2 text-sm text-slate-700">{t('manualPersistence.confirmDescription')}</p>
      <div className="mt-3 min-h-0 space-y-3 overflow-y-auto">
        {confirmMetadata && <p className="text-sm text-slate-700">{t('manualPersistence.confirmMetadataDifference')}</p>}
        <section className="rounded-md border border-slate-200 p-2"><h3 className="mb-1 font-bold">{t('manualPersistence.confirmSaved')}</h3><HistoryPreview workout={confirmation.saved} other={confirmation.projected} /></section>
        <section className="rounded-md border border-slate-200 p-2"><h3 className="mb-1 font-bold">{t('manualPersistence.confirmProposed')}</h3><HistoryPreview workout={confirmation.projected} other={confirmation.saved} /></section>
      </div>
      <div className="mt-4 grid gap-2">
        <button ref={cancelRef} type="button" disabled={saving} className="focus-ring min-h-11 rounded-md bg-calm-700 px-4 font-bold text-white disabled:opacity-50" onClick={onCancel}>{t('manualPersistence.confirmCancel')}</button>
        <button type="button" disabled={saving} className="focus-ring min-h-11 rounded-md border border-red-300 bg-white px-4 font-bold text-red-700 disabled:opacity-50" onClick={onConfirm}>{saving ? t('manualPersistence.confirmSaving') : t(confirmation.projected ? 'manualPersistence.confirmReplace' : 'manualPersistence.confirmRemove')}</button>
      </div>
    </div>
  </dialog>;
}
