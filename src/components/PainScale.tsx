import { useId } from 'react';
import { sorenessTone } from '../utils/sorenessPresentation';

export default function PainScale({
  label,
  value,
  onChange,
  zeroLabel,
  levelDescriptions,
  emptyLabel,
  usePainBands = false,
}: {
  label: string;
  value: number | null;
  onChange: (value: number) => void;
  zeroLabel?: string;
  levelDescriptions?: Record<number, string>;
  emptyLabel?: string;
  usePainBands?: boolean;
}) {
  const id = useId();
  const valueTone = usePainBands ? `border ${sorenessTone(value ?? undefined).classes}` : 'bg-slate-100 text-calm-700';
  const displayValue = value === null ? '--' : value;
  const zeroSelected = value === 0;
  const valueText = value === null ? `${label}: ${emptyLabel ?? displayValue}` : `${label}: ${value} / 10`;

  return (
    <div role="group" aria-labelledby={`${id}-label`} aria-describedby={`${id}-value`}>
      <label htmlFor={`${id}-range`} className="block">
        <span id={`${id}-label`} className="mb-2 flex flex-wrap items-center justify-between gap-2 text-base font-semibold text-slate-800">
          {label}
          <span id={`${id}-value`} className={`rounded-md px-3 py-1 ${valueTone}`} aria-live="polite">
            {value === null && emptyLabel ? emptyLabel : `${displayValue} / 10`}
          </span>
        </span>
        <input
          id={`${id}-range`}
          type="range"
          min="0"
          max="10"
          step="1"
          value={value ?? 0}
          onChange={(event) => onChange(Number(event.target.value))}
          aria-valuetext={valueText}
          className="focus-ring h-11 w-full accent-calm-500"
        />
      </label>
      <div aria-hidden="true" className="flex justify-between text-xs text-slate-600"><span>0</span><span>10</span></div>
      {levelDescriptions?.[value ?? 0] ? <p className="mt-1 text-sm text-slate-600" aria-live="polite">{displayValue} / 10 · {levelDescriptions[value ?? 0]}</p> : null}
      {zeroLabel ? (
        <button
          type="button"
          aria-pressed={zeroSelected}
          aria-label={zeroLabel}
          onClick={() => onChange(0)}
          className={`focus-ring mt-2 min-h-11 rounded-md border px-3 text-sm font-semibold ${
            zeroSelected
              ? 'border-calm-300 bg-calm-50 text-calm-800'
              : 'border-slate-200 bg-white text-slate-700'
          }`}
        >
          {zeroLabel}
        </button>
      ) : null}
    </div>
  );
}
