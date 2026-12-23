import { useManualRuntime } from '../services/useManualRuntime';
import { getManualRuntimeEpoch } from '../services/manualWorkoutRuntime';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { equipmentChoiceIds } from '../data/manualWorkoutOptions';
import { useI18n } from '../services/i18n';
import { localDate } from '../services/activityStorage';
import { persistManualDraft, readManualDrafts, type ManualWorkoutDraft } from '../services/manualWorkoutDraftStorage';
import { manualWorkoutId } from '../services/manualWorkoutStorage';
import { buildExerciseQuickDraft, type ExerciseQuickRecordId } from '../utils/exerciseQuickRecording';

type Details = { reps?: string; weight?: string; equipment?: string; grip?: string };

const sideSquatEquipmentChoices = ['bodyweight', 'chair', ...equipmentChoiceIds.filter(id => id !== 'bodyweight' && id !== 'chair')];

const enteredSetCount = (value: string) => Math.min(12, Math.max(0, Math.trunc(Number(value)) || 0));

type QuickProps = { exerciseId: ExerciseQuickRecordId; title: string; fullRecordingUrl: string };
export default function ExerciseQuickRecord(props: QuickProps) {
  const runtime = useManualRuntime();
  const { t } = useI18n();
  if (runtime?.mode === 'loading') return <section id="record" role="status">{t('manualPersistence.loading')}</section>;
  return <ReadyExerciseQuickRecord {...props} />;
}
function ReadyExerciseQuickRecord({ exerciseId, title, fullRecordingUrl }: {
  exerciseId: ExerciseQuickRecordId; title: string; fullRecordingUrl: string;
}) {
  const { t } = useI18n();
  const runtime = useManualRuntime();
  const readOnly = runtime !== undefined && (runtime.mode !== 'authoritative' || runtime.lateLegacy);
  const copy = (key: string, params?: Record<string, string>) => t(`exerciseQuickRecord.${key}`, params);
  const perSide = exerciseId === 'catalog-side-squat';
  // The brief prescribed pause is cadence only; quick entry measures actual reps, never seconds.
  const cadenceRepsOnly = exerciseId === 'knee-calf-raise' || exerciseId === 'ankle-seated-soleus-raise';
  const retainEnteredDetails = perSide || exerciseId === 'catalog-dip' || exerciseId === 'catalog-seated-row'
    || exerciseId === 'catalog-pull-up' || exerciseId === 'catalog-shoulder-press' || exerciseId === 'shoulder-wall-slide'
    || exerciseId === 'catalog-lat-pulldown' || exerciseId === 'catalog-leg-extension' || exerciseId === 'catalog-bench-press' || exerciseId === 'catalog-squat'
    || exerciseId === 'shoulder-neck-band-row-low' || exerciseId === 'shoulder-neck-serratus-wall-push'
    || exerciseId === 'hip-sit-to-stand' || exerciseId === 'ankle-calf-raise' || cadenceRepsOnly;
  const showPrimaryEquipment = exerciseId === 'catalog-side-squat';
  const isHold = exerciseId === 'neck-wall-posture';
  const isElapsed = exerciseId === 'shoulder-standing-arm-swings';
  const headingId = `${exerciseId.replace(/^catalog-/, '')}-record-heading`;
  const repsLabel = copy(perSide ? 'repsPerSide' : 'reps');
  const doseLabel = isElapsed ? copy('elapsedPerSet') : isHold ? t('manualWorkout.holdSeconds') : repsLabel;
  const invalid = copy(isElapsed ? 'invalidElapsed' : isHold ? 'invalidHold' : perSide ? 'invalidPerSide' : 'invalid');
  const [sets, setSets] = useState('1');
  const [dose, setDose] = useState('');
  const [details, setDetails] = useState<Record<number, Details>>({});
  const [saved, setSaved] = useState('');
  const [recoverable, setRecoverable] = useState('');
  const [advanced, setAdvanced] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const draftRef = useRef<ManualWorkoutDraft | null>(null);
  const pending = useRef(false);
  const epoch = useRef(getManualRuntimeEpoch());
  const advancedPanel = useRef<HTMLDetailsElement>(null);
  const count = enteredSetCount(sets);
  const control = 'focus-ring w-full rounded-lg border border-slate-300 bg-white px-3 py-2 min-h-11';
  const update = (i: number, key: keyof Details, value: string) => {
    setError('');
    setDetails(old => ({ ...old, [i]: { ...old[i], [key]: value } }));
  };
  return (
    <section id="record" aria-labelledby={headingId} className="card scroll-mt-60 space-y-3 p-4">
      <h2 id={headingId} className="text-xl font-bold text-ink">{copy('title')}</h2>
      <p className="text-sm text-slate-600">{perSide ? copy('sideSquatHint') : copy('hint', { exercise: title })}</p>
      {isElapsed && <p className="text-sm text-slate-600">{copy('elapsedHint')}</p>}
      {cadenceRepsOnly && <p className="text-sm text-slate-600">{copy('cadenceRepsHint')}</p>}
      {readOnly && <p role="alert">{t(runtime?.mode === 'authoritative' && runtime.lateLegacy ? 'manualPersistence.lateLegacy' : 'manualWorkout.storageError')}</p>}
      <form className="space-y-3" onSubmit={async event => {
        event.preventDefault();
        if (pending.current || saved || readOnly) return;
        setError('');
        // A collapsed fieldset is disabled for native form validation, but WebKit can
        // retain malformed number text (badInput=true, value=''). Do not mistake it
        // for an intentionally blank override in the reviewed recorders. Only current rows exist here.
        if (retainEnteredDetails && Array.from(advancedPanel.current?.querySelectorAll<HTMLInputElement>('input[type="number"]') ?? []).some(input => input.validity.badInput)) {
          setError(invalid);
          setAdvanced(true);
          return;
        }
        const previous = draftRef.current;
        const current = new Date();
        const identity = previous ?? { id: manualWorkoutId(), date: localDate(current), createdAt: current.toISOString() };
        // For the reviewed recorders, collapsing optional details changes visibility, not the entered record.
        // Empty/unvisited rows still fall back to the explicit basic dose; other quick recorders
        // retain their existing collapsed-panel semantics pending their own review.
        const submittedDetails = (retainEnteredDetails || advancedPanel.current?.open) ? details : {};
        const draft = buildExerciseQuickDraft(identity, exerciseId, perSide ? copy('sideSquatName') : title, Array.from({ length: count }, (_, i) => {
          const row = submittedDetails[i] ?? {};
          if (isElapsed) return { durationSeconds: Number(dose) };
          if (isHold) return { holdSeconds: Number(dose) };
          return { reps: Number(row.reps || dose), equipmentId: row.equipment || undefined,
            equipment: row.equipment ? t(`manualWorkout.equipmentChoices.${row.equipment}`) : undefined,
            grip: row.grip || undefined, weightKg: row.weight ? Number(row.weight) : undefined };
        }));
        if (!draft) { setError(invalid); setAdvanced(true); return; }
        if (previous) {
          draft.revision = previous.revision;
          // A retry must preserve nested IDs as well as the workout ID.
          const priorExercise = previous.exercises[0];
          draft.exercises[0].id = priorExercise.id;
          draft.exercises[0].sets.forEach((set, i) => { if (priorExercise.sets[i]) set.id = priorExercise.sets[i].id; });
        }
        draftRef.current = draft;
        pending.current = true;
        setSaving(true);
        const refreshRecovery = () => {
          const persisted = readManualDrafts().drafts.find(existing =>
            existing.id === draft.id && existing.date === draft.date && existing.createdAt === draft.createdAt &&
            existing.exercises.some(exercise => exercise.exerciseId === exerciseId));
          setRecoverable(persisted?.id ?? '');
        };
        try {
          const result = await persistManualDraft(draft, epoch.current);
          if (result === 'ok') setSaved(draft.id);
          else {
            refreshRecovery();
            setError(result === 'conflict' ? copy('conflict') : result === 'invalid' ? invalid : copy('error'));
          }
        } catch {
          refreshRecovery();
          setError(copy('error'));
        } finally {
          pending.current = false;
          setSaving(false);
        }
      }} onReset={() => {
        draftRef.current = null; epoch.current = getManualRuntimeEpoch(); setSets('1'); setDose(''); setDetails({}); setSaved(''); setRecoverable(''); setError(''); setAdvanced(false);
      }}>
        <fieldset disabled={saving || Boolean(saved) || readOnly} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <label className="min-w-0 space-y-1 text-sm font-semibold">{copy('sets')}
            <input className={control} required type="number" inputMode="numeric" min="1" max="12" value={sets} onChange={e => {
              const value = e.target.value;
              const nextCount = enteredSetCount(value);
              setSets(value);
              if (nextCount < count) setDetails(old => Object.fromEntries(Object.entries(old).filter(([i]) => Number(i) < nextCount)));
              setError('');
            }} />
          </label>
          <label className="min-w-0 space-y-1 text-sm font-semibold">{doseLabel}
            <input className={control} required type="number" inputMode="numeric" min="1" max={isHold || isElapsed ? 86400 : 1000} step="1" value={dose} onChange={e => { setDose(e.target.value); setError(''); }} />
          </label>
        </div>
        {showPrimaryEquipment && count > 0 && <label className="block min-w-0 space-y-1 text-sm font-semibold">{copy(count === 1 ? 'optionalEquipment' : 'optionalFirstSetEquipment')}
          <span className="relative block">
            <select id="side-squat-primary-equipment" className={`${control} h-11 appearance-none pr-10`} value={details[0]?.equipment ?? ''} onChange={e => update(0, 'equipment', e.target.value)}>
              <option value="">{copy('unspecified')}</option>
              {sideSquatEquipmentChoices.map(id => <option key={id} value={id}>{t(`manualWorkout.equipmentChoices.${id}`)}</option>)}
            </select>
            <ChevronDown size={16} aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-600" />
          </span>
        </label>}
        {!isHold && !isElapsed && <details ref={advancedPanel} open={advanced} onToggle={e => setAdvanced(e.currentTarget.open)}>
          <summary className="focus-ring flex min-h-11 cursor-pointer items-center gap-2 rounded px-1 text-sm font-semibold text-calm-800"><span aria-hidden="true">{advanced ? '−' : '+'}</span>{copy(showPrimaryEquipment ? 'gripAndSetDetails' : 'advanced')}</summary>
          {Array.from({ length: count }, (_, i) => (
            <fieldset key={i} disabled={!advanced} className="my-3 grid min-w-0 grid-cols-2 gap-3 rounded-lg border border-slate-200 p-3">
              <legend className="px-1 text-sm font-semibold">{copy('eachSet', { n: String(i + 1) })}</legend>
              <label className="min-w-0 space-y-1 text-sm">{repsLabel}<input className={control} type="number" inputMode="numeric" min="1" max="1000" value={details[i]?.reps ?? ''} placeholder={dose} onChange={e => update(i, 'reps', e.target.value)} /></label>
              <label className="min-w-0 space-y-1 text-sm">{copy('weight')}<input className={control} type="number" inputMode="decimal" min="0" max="1000" step="any" value={details[i]?.weight ?? ''} onChange={e => update(i, 'weight', e.target.value)} /></label>
              {(!showPrimaryEquipment || i > 0) && <label className="min-w-0 space-y-1 text-sm">{copy('equipment')}<select className={control} value={details[i]?.equipment ?? ''} onChange={e => update(i, 'equipment', e.target.value)}>
                <option value="">{copy('unspecified')}</option>
                {equipmentChoiceIds.map(id => <option key={id} value={id}>{t(`manualWorkout.equipmentChoices.${id}`)}</option>)}
              </select></label>}
              <label className="min-w-0 space-y-1 text-sm">{copy('grip')}<input className={control} maxLength={40} value={details[i]?.grip ?? ''} onChange={e => update(i, 'grip', e.target.value)} /></label>
            </fieldset>
          ))}
        </details>}
        </fieldset>
        {!saved && <button type="submit" disabled={saving || readOnly} className="focus-ring flex min-h-12 w-full items-center justify-center rounded-lg bg-calm-700 px-4 font-bold text-white">{saving ? copy('working') : copy('save')}</button>}
        <div role="status" className="text-sm font-semibold text-calm-800">{saved && copy('saved')}</div>
        {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
        {saved && <button type="reset" className="focus-ring min-h-11 rounded px-2 text-sm font-semibold text-calm-800">{copy('reset')}</button>}
      </form>
      <Link to={saved || recoverable ? `/logs/new?draft=${encodeURIComponent(saved || recoverable)}` : fullRecordingUrl}
        className="focus-ring inline-flex min-h-11 items-center rounded px-2 text-sm font-semibold text-calm-800 underline">{copy('full')}</Link>
    </section>
  );
}
