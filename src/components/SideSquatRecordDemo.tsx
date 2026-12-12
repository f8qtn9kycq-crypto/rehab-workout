import { useState } from 'react';

const zh = {
  title: '紀錄', demo: '預覽：請用示範數字，不會寫入訓練紀錄。',
  sets: '組數', reps: '每側次數', advanced: '進階選填', weight: '重量（公斤）',
  equipment: '器材', grip: '握把／握法', save: '儲存示範', reset: '重設',
  bodyweight: '徒手', chair: '椅子', dumbbell: '啞鈴', unspecified: '未選',
  eachSet: '第 {n} 組', saved: '示範已完成，未寫入訓練紀錄。',
};
const en: typeof zh = {
  title: 'Record', demo: 'Preview: use sample numbers. Nothing is written to your workout log.',
  sets: 'Sets', reps: 'Reps per side', advanced: 'Optional set details', weight: 'Weight (kg)',
  equipment: 'Equipment', grip: 'Grip', save: 'Save demo', reset: 'Reset',
  bodyweight: 'Bodyweight', chair: 'Chair', dumbbell: 'Dumbbell', unspecified: 'Not selected',
  eachSet: 'Set {n}', saved: 'Demo complete. No workout record was written.',
};

type Details = { reps?: string; weight?: string; equipment?: string; grip?: string };

export default function SideSquatRecordDemo({ english }: { english: boolean }) {
  const s = english ? en : zh;
  const [sets, setSets] = useState('1');
  const [reps, setReps] = useState('5');
  const [details, setDetails] = useState<Record<number, Details>>({});
  const [saved, setSaved] = useState('');
  const [advanced, setAdvanced] = useState(false);
  const count = Math.min(12, Math.max(0, Math.trunc(Number(sets)) || 0));
  const control = 'focus-ring w-full rounded-lg border border-slate-300 bg-white px-3 py-2 min-h-11';
  const update = (i: number, key: keyof Details, value: string) => {
    setSaved('');
    setDetails(old => ({ ...old, [i]: { ...old[i], [key]: value } }));
  };
  return (
    <section id="record" aria-labelledby="side-squat-demo-heading" className="card scroll-mt-60 space-y-3 p-4">
      <h2 id="side-squat-demo-heading" className="text-xl font-bold text-ink">{s.title}</h2>
      <p className="text-sm text-slate-600">{s.demo}</p>
      <form className="space-y-3" onSubmit={e => {
        e.preventDefault();
        const summary = Array.from({ length: count }, (_, i) => (details[i]?.reps || reps)).join(' / ');
        setSaved(english ? `${count} sets · reps per side: ${summary}` : `${count} 組・每側次數：${summary}`);
      }} onReset={() => { setSets('1'); setReps('5'); setDetails({}); setSaved(''); setAdvanced(false); }}>
        <div className="grid grid-cols-2 gap-3">
          <label className="min-w-0 space-y-1 text-sm font-semibold">{s.sets}
            <input className={control} required type="number" inputMode="numeric" min="1" max="12" value={sets} onChange={e => { setSets(e.target.value); setSaved(''); }} />
          </label>
          <label className="min-w-0 space-y-1 text-sm font-semibold">{s.reps}
            <input className={control} required type="number" inputMode="numeric" min="1" max="200" value={reps} onChange={e => { setReps(e.target.value); setSaved(''); }} />
          </label>
        </div>
        <details open={advanced} onToggle={e => setAdvanced(e.currentTarget.open)}>
          <summary className="focus-ring flex min-h-11 cursor-pointer items-center gap-2 rounded px-1 text-sm font-semibold text-calm-800"><span aria-hidden="true">{advanced ? '−' : '+'}</span>{s.advanced}</summary>
          {advanced && Array.from({ length: count }, (_, i) => (
            <fieldset key={i} className="my-3 grid min-w-0 grid-cols-2 gap-3 rounded-lg border border-slate-200 p-3">
              <legend className="px-1 text-sm font-semibold">{s.eachSet.replace('{n}', String(i + 1))}</legend>
              <label className="min-w-0 space-y-1 text-sm">{s.reps}<input className={control} type="number" inputMode="numeric" min="1" max="200" value={details[i]?.reps ?? ''} placeholder={reps} onChange={e => update(i, 'reps', e.target.value)} /></label>
              <label className="min-w-0 space-y-1 text-sm">{s.weight}<input className={control} type="number" inputMode="decimal" min="0" max="999" step="any" value={details[i]?.weight ?? ''} onChange={e => update(i, 'weight', e.target.value)} /></label>
              <label className="min-w-0 space-y-1 text-sm">{s.equipment}<select className={control} value={details[i]?.equipment ?? ''} onChange={e => update(i, 'equipment', e.target.value)}>
                <option value="">{s.unspecified}</option><option value="bodyweight">{s.bodyweight}</option><option value="chair">{s.chair}</option><option value="dumbbell">{s.dumbbell}</option>
              </select></label>
              <label className="min-w-0 space-y-1 text-sm">{s.grip}<input className={control} maxLength={40} value={details[i]?.grip ?? ''} onChange={e => update(i, 'grip', e.target.value)} /></label>
            </fieldset>
          ))}
        </details>
        <button type="submit" className="focus-ring flex min-h-12 w-full items-center justify-center rounded-lg bg-calm-700 px-4 font-bold text-white">{s.save}</button>
        <div role="status" className="text-sm font-semibold text-calm-800">{saved && <>{s.saved} {saved}</>}</div>
        {saved && <button type="reset" className="focus-ring min-h-11 rounded px-2 text-sm font-semibold text-calm-800">{s.reset}</button>}
      </form>
    </section>
  );
}
