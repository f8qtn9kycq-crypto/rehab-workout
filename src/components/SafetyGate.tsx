import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSafetyGate } from '../hooks/useSafetyGate';
import { useI18n } from '../services/i18n';
import { canEnterSession, markSafetyRecheckPending } from '../utils/safety';
import RedFlagChecklist from './RedFlagChecklist';

export default function SafetyGate() {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useI18n();
  const verificationBlocked = location.state?.verificationBlocked === true;
  const { completeSafetyGate, isCurrentForToday, status } = useSafetyGate();
  const [selected, setSelected] = useState<string[]>(() => status.redFlags);
  const [noneSelected, setNoneSelected] = useState(() => isCurrentForToday && !status.blocked && status.redFlags.length === 0);
  const [submissionFailed, setSubmissionFailed] = useState(verificationBlocked);
  const blocked = selected.length > 0;
  const hasSafetyChoice = noneSelected || blocked;

  function submit(): void {
    if (!hasSafetyChoice) return;

    const nextStatus = completeSafetyGate(selected);
    setSubmissionFailed(!nextStatus.completed);
    const from = location.state && typeof location.state === 'object' && 'from' in location.state
      ? String(location.state.from)
      : '/assessment';
    if (canEnterSession(nextStatus)) navigate(from);
  }

  return (
    <section className="card mx-auto max-w-2xl space-y-0.5 p-2 min-[360px]:space-y-1 min-[360px]:p-2.5 sm:p-4">
      <h1 className="pr-[5.75rem] text-xl font-bold leading-tight text-ink sm:pr-0">{t('safety.compactTitle')}</h1>
      {submissionFailed && <p id="safety-storage-error" role="alert" className="rounded-md border border-red-200 bg-red-50 p-2 text-sm text-red-900">{t('safety.storageUnavailable')}</p>}
      <RedFlagChecklist
        selected={selected}
        noneSelected={noneSelected}
        onChange={(next) => {
          if (next.length && !selected.length) markSafetyRecheckPending();
          setSelected(next);
        }}
        onNoneChange={setNoneSelected}
      />
      <div className={hasSafetyChoice ? `grid grid-cols-[minmax(0,1fr)_minmax(6rem,29%)] items-center gap-2 rounded-md border px-1.5 py-0.5 min-[360px]:py-1 ${blocked ? 'border-red-200 bg-red-50 text-red-800' : 'border-calm-100 bg-calm-50 text-calm-800'}` : undefined}>
        {blocked && (
          <div id="safety-blocked-message" role="status" className="flex items-start gap-1.5 text-sm leading-tight">
            <TriangleAlert aria-hidden="true" size={16} className="mt-0.5 shrink-0" />
            <span>{t('safety.blockedCompact')}</span>
          </div>
        )}
        {!blocked && noneSelected && !submissionFailed && (
          <p id="safety-ready-message" role="status" className="min-w-0 text-sm leading-tight">
            {t('safety.readyCompact')}
          </p>
        )}
        <button
          type="button"
          onClick={submit}
          disabled={!hasSafetyChoice}
          aria-describedby={submissionFailed ? 'safety-storage-error' : blocked ? 'safety-blocked-message' : noneSelected ? 'safety-ready-message' : undefined}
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
