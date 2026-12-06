import { useRef, useState } from 'react';
import { useI18n } from '../services/i18n';
import WorkoutMovementArt from './WorkoutMovementArt';

export const CHIN_TUCK_DETAIL_ART_ID = 'shoulder-neck-chin-tuck';
const phaseImages = {
  start: '/exercise-visuals/detail/shoulder-neck-chin-tuck/chin-start.webp',
  finish: '/exercise-visuals/detail/shoulder-neck-chin-tuck/chin-retract.webp',
} as const;
type Phase = keyof typeof phaseImages;

export default function ChinTuckDetailArt() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  return (
    <details className="mt-3 rounded-lg border border-slate-200 bg-white p-2" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="focus-ring min-h-11 cursor-pointer rounded-md p-2 font-bold text-ink">
        {t('movementArt.chin.detailSteps')}
      </summary>
      {open && <ChinTuckPoseFrames />}
    </details>
  );
}

function ChinTuckPoseFrames() {
  const { t } = useI18n();
  const [phase, setPhase] = useState<Phase>('start');
  const [loadedFinish, setLoadedFinish] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const figureRef = useRef<HTMLElement>(null);
  const restoreFocusOnFallback = useRef(false);

  if (unavailable) {
    return (
      <div tabIndex={-1} ref={(node) => { if (node && restoreFocusOnFallback.current) node.focus(); }}>
        <WorkoutMovementArt id={CHIN_TUCK_DETAIL_ART_ID} loading="eager" />
      </div>
    );
  }

  return (
    <figure ref={figureRef} className="space-y-2">
      <div className="relative mx-auto aspect-square w-full max-w-[320px] overflow-hidden rounded-lg bg-slate-50">
        <img
          key={phase}
          src={phaseImages[phase]}
          alt=""
          width={384}
          height={384}
          decoding="async"
          onLoad={() => { if (phase === 'finish') setLoadedFinish(true); }}
          onError={() => {
            restoreFocusOnFallback.current = figureRef.current?.contains(document.activeElement) ?? false;
            setUnavailable(true);
          }}
          className="block h-full w-full object-contain"
        />
        {phase === 'finish' && loadedFinish && (
          <svg
            viewBox="0 0 100 100"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <path
              d="M 62 22 H 53 M 56 19 L 53 22 L 56 25"
              fill="none"
              stroke="#214d45"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        )}
      </div>
      <figcaption className="grid grid-cols-2 gap-2">
        {(['start', 'finish'] as const).map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={phase === item}
            onClick={() => { if (phase !== item) { setLoadedFinish(false); setPhase(item); } }}
            className={`focus-ring min-h-11 rounded-md border px-2 py-2 text-center text-sm font-bold ${phase === item
              ? 'border-calm-700 bg-calm-700 text-white'
              : 'border-slate-200 bg-white text-slate-800'}`}
          >
            {t(`movementArt.chin.${item}`)}
          </button>
        ))}
      </figcaption>
    </figure>
  );
}
