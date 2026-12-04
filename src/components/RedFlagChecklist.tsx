import { redFlags } from '../data/safety';
import { useI18n } from '../services/i18n';

export default function RedFlagChecklist({
  selected,
  noneSelected,
  onChange,
  onNoneChange,
}: {
  selected: string[];
  noneSelected: boolean;
  onChange: (selected: string[]) => void;
  onNoneChange: (selected: boolean) => void;
}) {
  const { t } = useI18n();

  function toggle(id: string): void {
    onNoneChange(false);
    onChange(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]);
  }

  function toggleNone(): void {
    const nextSelected = !noneSelected;
    onNoneChange(nextSelected);
    if (nextSelected) onChange([]);
  }

  return (
    <fieldset className="min-w-0 space-y-1" aria-describedby="red-flag-instruction">
      <legend className="sr-only">{t('safety.redFlagGroup')}</legend>
      <p id="red-flag-instruction" className="text-sm leading-tight text-slate-700">{t('safety.compactInstruction')}</p>
      <div className="grid gap-0.5 sm:grid-cols-2 sm:gap-1.5">
        {redFlags.map((flag) => (
          <label key={flag.id} className="flex min-h-11 min-w-0 items-center gap-2 rounded-md border border-slate-200 bg-white px-2 py-0.5 focus-within:ring focus-within:ring-calm-200">
            <input
              type="checkbox"
              checked={selected.includes(flag.id)}
              onChange={() => toggle(flag.id)}
              aria-labelledby={`${flag.id}-label`}
              aria-describedby={`${flag.id}-description`}
              className="h-4 w-4 shrink-0 accent-calm-600"
            />
            <span className="min-w-0 break-words text-sm leading-[1.125rem]">
              <span id={`${flag.id}-label`} className="text-sm font-semibold leading-tight text-slate-900">{t(`safety.redFlags.${flag.id}.label`)}</span>
              <span aria-hidden="true" className="text-xs leading-tight text-slate-700"> · {t(`safety.redFlagShort.${flag.id}`)}</span>
            </span>
            <span id={`${flag.id}-description`} className="sr-only">{t(`safety.redFlags.${flag.id}.description`)}</span>
          </label>
        ))}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-1.5 has-[details[open]]:grid-cols-1">
      <label className="flex min-h-11 items-center gap-2 rounded-md border-2 border-calm-200 bg-calm-50 px-2 py-1 focus-within:ring focus-within:ring-calm-200">
        <input
          type="checkbox"
          checked={noneSelected}
          onChange={toggleNone}
          aria-labelledby="none-of-above-label"
          aria-describedby="none-of-above-description"
          className="h-4 w-4 shrink-0 accent-calm-600"
        />
        <span id="none-of-above-label" className="text-sm font-semibold leading-tight text-slate-900">{t('safety.noneOfAbove')}</span>
        <span id="none-of-above-description" className="sr-only">{t('safety.noneOfAboveDescription')}</span>
      </label>
      <details>
        <summary className="focus-ring flex min-h-11 cursor-pointer list-none items-center gap-1 text-sm font-semibold text-calm-800 underline">
          <span aria-hidden="true">ⓘ</span> {t('safety.fullDetails')}
        </summary>
        <div className="space-y-2 rounded-md border border-slate-200 p-2 text-sm leading-relaxed">
          <dl className="space-y-2">
            {redFlags.map((flag) => (
              <div key={flag.id}>
                <dt className="font-semibold">{t(`safety.redFlags.${flag.id}.label`)}</dt>
                <dd>{t(`safety.redFlags.${flag.id}.description`)}</dd>
              </div>
            ))}
          </dl>
          <p className="font-semibold">{t('safety.whyTitle')}</p>
          <p>{t('safety.whyBody')}</p>
          <p>{t('safety.subtitle')}</p>
          <p>{t('safety.redFlagInstruction')}</p>
        </div>
      </details>
      </div>
    </fieldset>
  );
}
