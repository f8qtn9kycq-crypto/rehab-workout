import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSafetyGate } from '../hooks/useSafetyGate';
import { useI18n } from '../services/i18n';
import type { SafetyStatus } from '../utils/safety';
import RedFlagChecklist from './RedFlagChecklist';

export default function SafetyGate({ onInlineCheck }: { onInlineCheck?: (status: SafetyStatus) => void } = {}) {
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
    if (onInlineCheck) {
      onInlineCheck(nextStatus);
      return;
    }
    const from = location.state && typeof location.state === 'object' && 'from' in location.state
      ? String(location.state.from)
      : '/assessment';
    if (!nextStatus.blocked) navigate(from);
  }

  const Heading = onInlineCheck ? 'h3' : 'h1';

  return (
    <section className="card mx-auto max-w-2xl space-y-0.5 p-2 min-[360px]:space-y-1 min-[360px]:p-2.5 sm:p-4">
      <Heading className={onInlineCheck ? "text-lg font-bold text-ink" : "pr-[5.75rem] text-xl font-bold leading-tight text-ink sm:pr-0"}>{t('safety.compactTitle')}</Heading>
      <RedFlagChecklist
        selected={selected}
        noneSelected={noneSelected}
        onChange={setSelected}
        onNoneChange={setNoneSelected}
      />
      <div className={hasSafetyChoice ? `grid grid-cols-[minmax(0,1fr)_minmax(6rem,29%)] items-center gap-2 rounded-md border px-1.5 py-0.5 min-[360px]:py-1 ${blocked ? 'border-red-200 bg-red-50 text-red-800' : 'border-calm-100 bg-calm-50 text-calm-800'}` : undefined}>
        {blocked && (
          <div id="safety-blocked-message" role="status" className="flex items-start gap-1.5 text-sm leading-tight">
            <TriangleAlert aria-hidden="true" size={16} className="mt-0.5 shrink-0" />
            <span>{t('safety.blockedCompact')}</span>
          </div>
        )}
        {!blocked && noneSelected && (
          <p id="safety-ready-message" role="status" className="min-w-0 text-sm leading-tight">
            {t('safety.readyCompact')}
          </p>
        )}
        <button
          type="button"
          onClick={submit}
          disabled={!hasSafetyChoice}
          aria-describedby={blocked ? 'safety-blocked-message' : noneSelected ? 'safety-ready-message' : undefined}
          className={`focus-ring min-h-11 w-full rounded-md font-bold ${blocked ? 'px-1.5 text-sm leading-tight text-red-900 underline underline-offset-4' : 'bg-calm-700 px-1.5 py-1 text-sm leading-tight text-white disabled:bg-slate-300'}`}
        >
          {blocked ? t('safety.saveWarnings') : noneSelected ? t('safety.continueCompact') : t('safety.readyAction')}
        </button>
      </div>
      {!hasSafetyChoice && (
        <div role="status" className="sr-only">{t('safety.selectRequired')}</div>
      )}
    </section>
  );
}
