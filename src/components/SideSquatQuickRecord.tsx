import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { equipmentChoiceIds } from '../data/manualWorkoutOptions';
import { useI18n } from '../services/i18n';
import { localDate } from '../services/activityStorage';
import { persistManualDraft, type ManualWorkoutDraft } from '../services/manualWorkoutDraftStorage';
import { manualWorkoutId } from '../services/manualWorkoutStorage';
import { buildSideSquatQuickDraft } from '../utils/sideSquatQuickRecording';

const zh = {
  title: '紀錄', hint: '填寫這次實際完成的側蹲。',
  sets: '組數', reps: '每側次數', advanced: '進階選填', weight: '重量（公斤）',
  equipment: '器材', grip: '握把／握法', save: '儲存紀錄', reset: '再記一筆', full: '完整紀錄表單',
  unspecified: '未選',
  eachSet: '第 {n} 組', saved: '已記錄', working: '儲存中', error: '這筆尚未寫入歷史。請保留這頁並重試。', invalid: '請確認組數、每側次數與其他輸入。', conflict: '這筆紀錄已在其他分頁修改，請從完整紀錄查閱。',
};
const en: typeof zh = {
  title: 'Record', hint: 'Enter what you actually completed.',
  sets: 'Sets', reps: 'Reps per side', advanced: 'Optional set details', weight: 'Weight (kg)',
  equipment: 'Equipment', grip: 'Grip', save: 'Save record', reset: 'Record another', full: 'Full recording form',
  unspecified: 'Not selected',
  eachSet: 'Set {n}', saved: 'Saved', working: 'Saving', error: 'This record is not in your history yet. Keep this page open and retry.', invalid: 'Check the number of sets, reps per side, and the other entries.', conflict: 'This record changed in another tab. Open the full recording form to review it.',
};

type Details = { reps?: string; weight?: string; equipment?: string; grip?: string };

export default function SideSquatQuickRecord({ english }: { english: boolean }) {
  const { t } = useI18n();
  const s = english ? en : zh;
  const [sets, setSets] = useState('1');
  const [reps, setReps] = useState('');
  const [details, setDetails] = useState<Record<number, Details>>({});
  const [saved, setSaved] = useState('');
  const [advanced, setAdvanced] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const draftRef = useRef<ManualWorkoutDraft | null>(null);
  const pending = useRef(false);
  const count = Math.min(12, Math.max(0, Math.trunc(Number(sets)) || 0));
  const control = 'focus-ring w-full rounded-lg border border-slate-300 bg-white px-3 py-2 min-h-11';
  const update = (i: number, key: keyof Details, value: string) => {
    setError('');
    setDetails(old => ({ ...old, [i]: { ...old[i], [key]: value } }));
  };
  return (
    <section id="record" aria-labelledby="side-squat-record-heading" className="card scroll-mt-60 space-y-3 p-4">
      <h2 id="side-squat-record-heading" className="text-xl font-bold text-ink">{s.title}</h2>
      <p className="text-sm text-slate-600">{s.hint}</p>
      <form className="space-y-3" onSubmit={async event => {
        event.preventDefault();
        if (pending.current || saved) return;
        setError('');
        const previous = draftRef.current;
        const current = new Date();
        const identity = previous ?? { id: manualWorkoutId(), date: localDate(current), createdAt: current.toISOString() };
        const draft = buildSideSquatQuickDraft(identity, english ? 'Side squat' : '側蹲', Array.from({ length: count }, (_, i) => {
          const row = details[i] ?? {};
          return { repsPerSide: Number(row.reps || reps), equipmentId: row.equipment || undefined,
            equipment: row.equipment ? t(`manualWorkout.equipmentChoices.${row.equipment}`) : undefined,
            grip: row.grip || undefined, weightKg: row.weight ? Number(row.weight) : undefined };
        }));
        if (!draft) { setError(s.invalid); setAdvanced(true); return; }
        if (previous) draft.revision = previous.revision;
        draftRef.current = draft;
        pending.current = true;
        setSaving(true);
        try {
          const result = await persistManualDraft(draft);
          if (result === 'ok') setSaved(draft.id);
          else setError(result === 'conflict' ? s.conflict : result === 'invalid' ? s.invalid : s.error);
        } catch {
          setError(s.error);
        } finally {
          pending.current = false;
          setSaving(false);
        }
      }} onReset={() => {
        draftRef.current = null; setSets('1'); setReps(''); setDetails({}); setSaved(''); setError(''); setAdvanced(false);
      }}>
        <fieldset disabled={saving || Boolean(saved)} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <label className="min-w-0 space-y-1 text-sm font-semibold">{s.sets}
            <input className={control} required type="number" inputMode="numeric" min="1" max="12" value={sets} onChange={e => { setSets(e.target.value); setError(''); }} />
          </label>
          <label className="min-w-0 space-y-1 text-sm font-semibold">{s.reps}
            <input className={control} required type="number" inputMode="numeric" min="1" max="1000" value={reps} onChange={e => { setReps(e.target.value); setError(''); }} />
          </label>
        </div>
        <details open={advanced} onToggle={e => setAdvanced(e.currentTarget.open)}>
          <summary className="focus-ring flex min-h-11 cursor-pointer items-center gap-2 rounded px-1 text-sm font-semibold text-calm-800"><span aria-hidden="true">{advanced ? '−' : '+'}</span>{s.advanced}</summary>
          {Array.from({ length: count }, (_, i) => (
            <fieldset key={i} disabled={!advanced} className="my-3 grid min-w-0 grid-cols-2 gap-3 rounded-lg border border-slate-200 p-3">
              <legend className="px-1 text-sm font-semibold">{s.eachSet.replace('{n}', String(i + 1))}</legend>
              <label className="min-w-0 space-y-1 text-sm">{s.reps}<input className={control} type="number" inputMode="numeric" min="1" max="1000" value={details[i]?.reps ?? ''} placeholder={reps} onChange={e => update(i, 'reps', e.target.value)} /></label>
              <label className="min-w-0 space-y-1 text-sm">{s.weight}<input className={control} type="number" inputMode="decimal" min="0" max="1000" step="any" value={details[i]?.weight ?? ''} onChange={e => update(i, 'weight', e.target.value)} /></label>
              <label className="min-w-0 space-y-1 text-sm">{s.equipment}<select className={control} value={details[i]?.equipment ?? ''} onChange={e => update(i, 'equipment', e.target.value)}>
                <option value="">{s.unspecified}</option>
                {equipmentChoiceIds.map(id => <option key={id} value={id}>{t(`manualWorkout.equipmentChoices.${id}`)}</option>)}
              </select></label>
              <label className="min-w-0 space-y-1 text-sm">{s.grip}<input className={control} maxLength={40} value={details[i]?.grip ?? ''} onChange={e => update(i, 'grip', e.target.value)} /></label>
            </fieldset>
          ))}
        </details>
        </fieldset>
        {!saved && <button type="submit" disabled={saving} className="focus-ring flex min-h-12 w-full items-center justify-center rounded-lg bg-calm-700 px-4 font-bold text-white">{saving ? s.working : s.save}</button>}
        <div role="status" className="text-sm font-semibold text-calm-800">{saved && s.saved}</div>
        {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
        {saved && <button type="reset" className="focus-ring min-h-11 rounded px-2 text-sm font-semibold text-calm-800">{s.reset}</button>}
      </form>
      <Link to={saved ? `/logs/new?draft=${encodeURIComponent(saved)}` : '/logs/new?exercise=catalog-side-squat'}
        className="focus-ring inline-flex min-h-11 items-center rounded px-2 text-sm font-semibold text-calm-800 underline">{s.full}</Link>
    </section>
  );
}
