import { useId, useState } from 'react';
import { useI18n } from '../services/i18n';
import WorkoutMovementArt from './WorkoutMovementArt';

export const BENCH_PRESS_DETAIL_ART_ID = 'catalog-bench-press';
const alternateImage = `/exercise-visuals/detail/${BENCH_PRESS_DETAIL_ART_ID}/alternate-angle.webp`;

type Angle = 'default' | 'loading' | 'alternate' | 'unavailable';

export default function BenchPressDetailArt({ defaultWebp }: { defaultWebp: string }) {
  const { t } = useI18n();
  const viewportId = useId();
  const [angle, setAngle] = useState<Angle>('default');
  const showingAlternate = angle === 'alternate';
  const requestAlternate = showingAlternate || angle === 'loading';

  const status = angle === 'unavailable'
    ? t('movementArt.benchAngle.unavailable')
    : angle === 'loading'
      ? t('movementArt.benchAngle.loading')
      : showingAlternate ? t('movementArt.benchAngle.showingAlternate') : '';

  return (
    <figure className="space-y-1" data-bench-angle={angle === 'unavailable' ? 'default' : angle}>
      <div id={viewportId} className="relative">
        {/* Keep the original renderer mounted; it supplies layout and keeps the fallback state. */}
        <div className={showingAlternate ? 'invisible' : undefined} aria-hidden={showingAlternate || undefined}>
          <WorkoutMovementArt
            id={BENCH_PRESS_DETAIL_ART_ID}
            loading="eager"
            frozenWebp={{ src: defaultWebp, surface: 'detail' }}
          />
        </div>
        {requestAlternate && (
          <img
            data-bench-alt-image
            src={alternateImage}
            alt={t('movementArt.benchAngle.alt')}
            aria-hidden={!showingAlternate || undefined}
            width={1654}
            height={951}
            decoding="async"
            className={`absolute inset-0 h-full w-full bg-white object-contain${showingAlternate ? '' : ' invisible'}`}
            onLoad={() => setAngle(current => current === 'loading' ? 'alternate' : current)}
            onError={() => setAngle(current => current === 'loading' ? 'unavailable' : current)}
          />
        )}
      </div>
      <button
        type="button"
        aria-controls={viewportId}
        onClick={() => setAngle(requestAlternate ? 'default' : 'loading')}
        className="focus-ring inline-flex min-h-11 min-w-11 items-center rounded-md px-2 text-sm font-semibold text-calm-800 underline underline-offset-4"
      >
        {t(requestAlternate ? 'movementArt.benchAngle.original' : 'movementArt.benchAngle.alternate')}
      </button>
      <p role="status" className={angle === 'unavailable' ? 'text-sm text-slate-600' : 'sr-only'}>{status}</p>
    </figure>
  );
}
