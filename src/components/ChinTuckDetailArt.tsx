import { useState } from 'react';
import { useI18n } from '../services/i18n';
import WorkoutMovementArt from './WorkoutMovementArt';

export const CHIN_TUCK_DETAIL_ART_ID = 'shoulder-neck-chin-tuck';
const directory = '/exercise-visuals/detail/shoulder-neck-chin-tuck';

export default function ChinTuckDetailArt() {
  const { t } = useI18n();
  const [unavailable, setUnavailable] = useState(false);
  const [finishReady, setFinishReady] = useState(false);

  if (unavailable) {
    return <WorkoutMovementArt id={CHIN_TUCK_DETAIL_ART_ID} loading="eager" />;
  }

  return (
    <figure data-chin-hero className="grid grid-cols-2 gap-px overflow-hidden rounded-lg bg-slate-200">
      <img
        src={`${directory}/chin-start.webp`}
        alt={t('movementArt.chin.start')}
        width={384}
        height={384}
        onError={() => setUnavailable(true)}
        className="block h-auto w-full"
      />
      <div className="relative">
        <img
          src={`${directory}/chin-retract.webp`}
          alt={t('movementArt.chin.finish')}
          width={384}
          height={384}
          onLoad={() => setFinishReady(true)}
          onError={() => setUnavailable(true)}
          className="block h-auto w-full"
        />
        {finishReady && (
          <svg viewBox="0 0 100 100" aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full">
            <path d="M 62 22 H 53 M 56 19 L 53 22 L 56 25" fill="none" stroke="#214d45"
              strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
        )}
      </div>
    </figure>
  );
}
