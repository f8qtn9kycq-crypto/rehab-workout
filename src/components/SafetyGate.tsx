import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSafetyGate } from '../hooks/useSafetyGate';
import { useI18n } from '../services/i18n';
import RedFlagChecklist from './RedFlagChecklist';

export default function SafetyGate() {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useI18n();
  const { completeSafetyGate, isCurrentForToday, status } = useSafetyGate();
  const [selected, setSelected] = useState<string[]>(() => status.redFlags);
  const [noneSelected, setNoneSelected] = useState(() => isCurrentForToday && status.redFlags.length === 0);
  const blocked = selected.length > 0;
  const hasSafetyChoice = noneSelected || blocked;

  function submit(): void {
    if (!hasSafetyChoice) return;

    const nextStatus = completeSafetyGate(selected);
    const from = location.state && typeof location.state === 'object' && 'from' in location.state
      ? String(location.state.from)
      : '/assessment';
    if (!nextStatus.blocked) navigate(from);
  }

  return (
    <section className="card mx-auto max-w-2xl space-y-1 p-2.5 sm:p-4">
      <h1 className="pr-[5.75rem] text-xl font-bold leading-tight text-ink sm:pr-0">{t('safety.compactTitle')}</h1>
      <RedFlagChecklist
        selected={selected}
        noneSelected={noneSelected}
        onChange={setSelected}
        onNoneChange={setNoneSelected}
      />
      <div className={blocked ? 'grid grid-cols-[minmax(0,1fr)_minmax(6rem,29%)] items-start gap-1.5' : undefined}>
        {blocked && (
          <div id="safety-blocked-message" role="status" className="flex items-start gap-1.5 rounded-md border border-red-200 bg-red-50 px-1.5 py-1 text-sm leading-tight text-red-800">
            <TriangleAlert aria-hidden="true" size={16} className="mt-0.5 shrink-0" />
            <span>{t('safety.blockedCompact')}</span>
          </div>
        )}
        <button
          type="button"
          onClick={submit}
          disabled={!hasSafetyChoice}
          aria-describedby={blocked ? 'safety-blocked-message' : undefined}
          className={`focus-ring min-h-11 w-full rounded-md bg-calm-700 font-bold text-white disabled:bg-slate-300 ${blocked ? 'px-1.5 py-1 text-sm leading-tight' : 'px-3 py-2'}`}
        >
          {blocked ? t('safety.blockedAction') : t('safety.readyAction')}
        </button>
      </div>
      {blocked ? null : !noneSelected ? (
        <div role="status" className="sr-only">
          {t('safety.selectRequired')}
        </div>
      ) : (
        <div role="status" className="rounded-md border border-calm-100 bg-calm-50 px-2 py-1 text-sm leading-tight text-calm-800">
          {t('safety.ready')}
        </div>
      )}
    </section>
  );
}
