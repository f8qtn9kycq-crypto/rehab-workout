import { useId, useState } from 'react';
import { useI18n } from '../services/i18n';
import WorkoutMovementArt from './WorkoutMovementArt';
import ExerciseMotionPreview from './ExerciseMotionPreview';
import type { ExerciseMotion } from '../data/exerciseMotion';

export const BENCH_PRESS_DETAIL_ART_ID = 'catalog-bench-press';
const alternateImage = `/exercise-visuals/detail/${BENCH_PRESS_DETAIL_ART_ID}/alternate-angle.webp`;

type Angle = 'default' | 'loading' | 'alternate' | 'unavailable';

export default function BenchPressDetailArt({ defaultWebp, motion, exerciseTitle }: { defaultWebp: string; motion?: ExerciseMotion; exerciseTitle: string }) {
  const { t } = useI18n();
  const viewportId = useId();
  const [angle, setAngle] = useState<Angle>('default');
  const showingAlternate = angle === 'alternate';
  const requestAlternate = showingAlternate || angle === 'loading';

  const status = angle === 'unavailable'
    ? t('movementArt.benchAngle.unavailable')
    : angle === 'loading'
      ? t('movementArt.benchAngle.loading')
      : showingAlternate ? t('movementArt.benchAngle.showingOblique') : '';

  const originalArt = <WorkoutMovementArt id={BENCH_PRESS_DETAIL_ART_ID} loading="eager" frozenWebp={{ src: defaultWebp, surface: 'detail' }} />;
  return (
    <figure className="space-y-1" data-bench-angle={angle === 'unavailable' ? 'default' : angle}>
      <div id={viewportId} className="relative">
        {/* The alternate remains the original static artwork and layout; unmount
            the main motion while it is showing, rather than animate invisibly. */}
        <div className={showingAlternate ? 'invisible' : undefined} aria-hidden={showingAlternate || undefined}>
          {motion && !showingAlternate && motion.source === defaultWebp
            ? <ExerciseMotionPreview motion={motion} exerciseTitle={exerciseTitle}>{originalArt}</ExerciseMotionPreview>
            : originalArt}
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
        {t(requestAlternate ? 'movementArt.benchAngle.side' : 'movementArt.benchAngle.oblique')}
      </button>
      <p role="status" className={angle === 'unavailable' ? 'text-sm text-slate-600' : 'sr-only'}>{status}</p>
    </figure>
  );
}
