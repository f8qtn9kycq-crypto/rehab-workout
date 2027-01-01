import { useRef, useState } from 'react';
import { useI18n } from '../services/i18n';
import ExerciseDetailArtFallback from './ExerciseDetailArtFallback';
import ExerciseMotionPreview from './ExerciseMotionPreview';
import type { ExerciseMotion } from '../data/exerciseMotion';

export const CHIN_TUCK_DETAIL_ART_ID = 'shoulder-neck-chin-tuck';
const phaseImages = {
  start: '/exercise-visuals/detail/shoulder-neck-chin-tuck/chin-start.webp',
  finish: '/exercise-visuals/detail/shoulder-neck-chin-tuck/chin-retract.webp',
} as const;
type Phase = keyof typeof phaseImages;

export default function ChinTuckDetailArt() {
  const { t } = useI18n();
  const [phase, setPhase] = useState<Phase>('start');
  const [loadedFinish, setLoadedFinish] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const figureRef = useRef<HTMLElement>(null);
  const restoreFocusOnFallback = useRef(false);

  if (unavailable) {
    return (
      <div tabIndex={-1} ref={(node) => { if (node && restoreFocusOnFallback.current) node.focus(); }}>
        <ExerciseDetailArtFallback id={CHIN_TUCK_DETAIL_ART_ID} />
      </div>
    );
  }

  return (
    <figure data-chin-hero ref={figureRef} className="space-y-2">
      <div className="relative mx-auto aspect-square w-full max-w-[320px] overflow-hidden rounded-lg bg-slate-50">
        <img
          key={phase}
          src={phaseImages[phase]}
          alt={t(`movementArt.chin.description.${phase}`)}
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
        {phase === 'finish' && loadedFinish && <ChinTuckDirectionCue />}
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

// The established phase selector is retained intact as the motion fallback.
// Only a playing canvas replaces it; reduced motion or source failure
// restores both native step buttons and their original direction cue.
export function ChinTuckAnimatedDetailArt({ motion, exerciseTitle }: { motion: ExerciseMotion; exerciseTitle: string }) {
  const { t } = useI18n();
  return <ExerciseMotionPreview motion={motion} exerciseTitle={exerciseTitle}
    visualLabel={t('movementArt.chin.description.finish')}
    description={t('movementArt.motion.note')}
    composeFigure={(canvas) => <div className="relative mx-auto aspect-square w-full max-w-[320px] overflow-hidden rounded-lg bg-slate-50">
      {canvas}<ChinTuckDirectionCue />
    </div>}>
    <ChinTuckDetailArt />
  </ExerciseMotionPreview>;
}

export function ChinTuckDirectionCue() {
  return (
  <svg
    viewBox="0 0 100 100"
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 h-full w-full"
  >
    <path
      data-chin-direction="backward"
      d="M 61 22 H 56 M 59 19.5 L 56 22 L 59 24.5"
      fill="none"
      stroke="#214d45"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      vectorEffect="non-scaling-stroke"
    />
    {/* A lighter guide for the existing crown-lengthening cue, not a second movement arrow. */}
    <g data-chin-direction="crown" stroke="#587165" fill="none" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M 39.5 6.5 V 2.1" strokeDasharray="0.5 3" vectorEffect="non-scaling-stroke" />
      <path d="M 38.3 3.35 L 39.5 2.1 L 40.7 3.35" vectorEffect="non-scaling-stroke" />
    </g>
  </svg>
  );
}
