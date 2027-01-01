import { ChinTuckDirectionCue } from './ChinTuckDetailArt';
import { PRONE_YTW_DETAIL_ART_ID, proneYtwArtwork } from './ProneYtwDetailArt';
import ExerciseEquipmentIcon from './ExerciseEquipmentIcon';
import ExercisePurposeBadges, { ExerciseLevelBadge, ExerciseTypeBadge } from './ExercisePurposeBadges';
import FavoriteButton from './FavoriteButton';
import { getCaptionedExerciseWebp, getExerciseLosslessWebp } from '../data/exerciseLosslessWebp';
import { getFrozenExerciseWebp } from '../data/frozenExerciseWebp';
import { useState } from 'react';
import { Clock, ImageOff, Info, MapPin } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useI18n } from '../services/i18n';
import type { Exercise } from '../types/rehab';
import { getExerciseEquipment } from '../utils/exerciseModel';
import { getLocalizedExercise } from '../utils/localizedExercise';
import ExerciseMotionPreview from './ExerciseMotionPreview';
import { getExerciseMotion } from '../data/exerciseMotion';
import WorkoutMovementArt, { hasWorkoutMovementArt } from './WorkoutMovementArt';

// Use the same approved frames as the corresponding detail page.
const catalogFramePairs = {
  'hip-sit-to-stand': {
    names: ['sit.webp', 'stand.webp'],
    altKeys: ['movementArt.sitToStand.seatedAlt', 'movementArt.sitToStand.standingAlt'],
  },
  'shoulder-neck-chin-tuck': {
    names: ['chin-start.webp', 'chin-retract.webp'],
    altKeys: ['movementArt.chin.description.start', 'movementArt.chin.description.finish'],
  },
} as const;

const getCatalogFramePair = (id: string) =>
  Object.hasOwn(catalogFramePairs, id) ? catalogFramePairs[id as keyof typeof catalogFramePairs] : undefined;

function CatalogFramePair({ id, pair, motionSlot = false }: { id: string; pair: NonNullable<ReturnType<typeof getCatalogFramePair>>; motionSlot?: boolean }) {
  const { t } = useI18n();
  const [unavailable, setUnavailable] = useState(false);
  const folder = '/exercise-visuals/detail/' + id + '/';
  const [finishLoaded, setFinishLoaded] = useState(false);
  if (unavailable) return <CatalogArtwork src={folder + 'fallback.webp'} retainLegacyFrame />;

  return (
    <div data-catalog-webp data-catalog-frame-pair className={`${motionSlot ? '' : 'mt-3 '}grid aspect-[40/23] w-full grid-cols-2 items-center divide-x divide-slate-200 overflow-hidden rounded-md bg-slate-50`}>
      {pair.names.map((name, index) => {
        const withCue = id === 'shoulder-neck-chin-tuck' && index === 1;
        return (
          <div key={name} className="relative aspect-square w-full min-w-0">
            <img src={folder + name} alt={t(pair.altKeys[index])} width={384} height={384}
              loading="lazy" decoding="async" className="block h-full w-full object-contain"
              onLoad={withCue ? () => setFinishLoaded(true) : undefined}
              onError={() => setUnavailable(true)} />
            {withCue && finishLoaded && <ChinTuckDirectionCue />}
          </div>
        );
      })}
    </div>
  );
}

function CatalogArtwork({ src, retainLegacyFrame = false, wideAlt }: { src: string; retainLegacyFrame?: boolean; wideAlt?: string }) {
  const [unavailable, setUnavailable] = useState(false);
  const { t } = useI18n();

  return <div data-catalog-webp className={`mt-3 flex ${wideAlt ? 'aspect-[2/1]' : 'aspect-[40/23]'} w-full items-center justify-center overflow-hidden ${retainLegacyFrame ? 'bg-white' : 'rounded-md bg-slate-50'}`}>
    {unavailable ? (
      <span data-catalog-webp-fallback className="flex items-center gap-2 px-2 text-sm text-slate-600">
        <ImageOff size={18} aria-hidden="true" />
        {t('movementArt.catalogImageUnavailable')}
      </span>
    ) : (
      <img src={src} alt={wideAlt ?? ""} width={wideAlt ? 1774 : retainLegacyFrame ? 320 : 384} height={wideAlt ? 887 : retainLegacyFrame ? 184 : 384} loading="lazy" decoding="async"
        className="h-full w-full object-contain" onError={() => setUnavailable(true)} />
    )}
  </div>;
}

export default function ExerciseCard({ exercise, prioritizeSelection = false }: { exercise: Exercise; prioritizeSelection?: boolean }) {
  const location = useLocation();
  const { language, t } = useI18n();
  const displayExercise = getLocalizedExercise(exercise, language);
  const detailSearch = location.pathname === '/shoulder-neck' ? '?from=shoulder-neck' : location.pathname === '/breathing-related' ? '?from=breathing-related' : location.pathname === '/exercises' ? location.search : '';
  const equipmentBadges = getExerciseEquipment(exercise);
  const losslessBridge = location.pathname === '/exercises' ? getExerciseLosslessWebp(exercise.id) : undefined;
  const captionedWebp = location.pathname === '/exercises' ? getCaptionedExerciseWebp(exercise.id) : undefined;
  const frozenWebp = location.pathname === '/exercises' ? getFrozenExerciseWebp(exercise.id) : undefined;
  const motion = location.pathname === '/exercises' ? getExerciseMotion(exercise.id) : undefined;
  const isYtwCatalog = location.pathname === '/exercises' && exercise.id === PRONE_YTW_DETAIL_ART_ID;
  const framePair = location.pathname === '/exercises' ? getCatalogFramePair(exercise.id) : undefined;

  const detailLink = (
    <Link
        to={`/exercise/${exercise.id}${detailSearch}`}
        className="focus-ring mt-4 inline-flex min-h-11 items-center justify-center rounded-md bg-calm-700 px-4 font-semibold text-white"
      >
        {t('exercises.viewDetail')}
      </Link>
  );
  return (
    <article className="card flex h-full flex-col p-4">
      {prioritizeSelection && (
        <div className="mb-3 flex flex-col">
          <h3 className="text-xl font-bold text-ink">{displayExercise.title}</h3>
          {exercise.catalogOnly && <p className="flex items-center gap-1 text-sm font-semibold text-slate-600"><Info size={14} aria-hidden="true" className="shrink-0" />{t('discovery.catalogOnly')}</p>}
          {detailLink}
        </div>
      )}
      {!prioritizeSelection && exercise.catalogOnly && <p className="mb-2 flex items-center gap-1 text-sm font-semibold text-slate-600"><Info size={14} aria-hidden="true" className="shrink-0" />{t('discovery.catalogOnly')}</p>}
      <ExercisePurposeBadges exerciseId={exercise.id}>
        <span className="inline-flex items-center gap-1 rounded-md bg-calm-100 px-2 py-1 text-calm-700"><MapPin size={14} aria-hidden="true" />{t(`discovery.bodyAreas.${exercise.bodyArea}`)}</span>
        <ExerciseTypeBadge exercise={exercise} />
        <ExerciseLevelBadge level={exercise.level} />
      </ExercisePurposeBadges>
      <div className="mt-2 flex flex-wrap gap-2 text-sm font-semibold">
        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-slate-700"><Clock size={14} aria-hidden="true" />{displayExercise.durationText}</span>
      </div>
      {isYtwCatalog ? <CatalogArtwork key={exercise.id} src={proneYtwArtwork('y')} wideAlt={t('movementArt.ytw.y')} /> : framePair ? exercise.id === 'shoulder-neck-chin-tuck' && motion
        ? <div className="chin-catalog-motion relative mt-3">
            <ExerciseMotionPreview key={exercise.id} surface="catalog" motion={motion} exerciseTitle={displayExercise.title}>
              <CatalogFramePair id={exercise.id} pair={framePair} motionSlot />
            </ExerciseMotionPreview>
            <div aria-hidden="true" className="chin-catalog-motion-cue pointer-events-none absolute inset-x-0 top-0 hidden aspect-[40/23]">
              <div className="relative mx-auto h-full aspect-square"><ChinTuckDirectionCue /></div>
            </div>
          </div>
        : <CatalogFramePair key={exercise.id} id={exercise.id} pair={framePair} /> : losslessBridge ? <CatalogArtwork key={losslessBridge} src={losslessBridge} retainLegacyFrame /> : hasWorkoutMovementArt(exercise.id) && <div className="mt-3">{motion && frozenWebp === motion.source
        ? <ExerciseMotionPreview key={exercise.id} surface="catalog" motion={motion} exerciseTitle={displayExercise.title}><WorkoutMovementArt id={exercise.id} webp={captionedWebp ? { src: captionedWebp, surface: 'catalog' } : undefined} frozenWebp={{ src: frozenWebp, surface: 'catalog' }} /></ExerciseMotionPreview>
        : <WorkoutMovementArt id={exercise.id} webp={captionedWebp ? { src: captionedWebp, surface: 'catalog' } : undefined} frozenWebp={frozenWebp ? { src: frozenWebp, surface: 'catalog' } : undefined} />}</div>}
      <FavoriteButton id={exercise.id} title={displayExercise.title} />
      {!prioritizeSelection && <h3 className="mt-3 text-xl font-bold text-ink">{displayExercise.title}</h3>}
      <p className="mt-2 flex-1 text-base text-slate-600">{displayExercise.description}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {equipmentBadges.map((equipment) => (
          <span key={equipment} className="rounded-md bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-700">
            <span className="inline-flex items-center gap-1"><ExerciseEquipmentIcon equipment={equipment} size={12} />{t(equipment === 'bodyweight' ? 'equipmentLabels.bodyweightBadge' : `equipmentLabels.${equipment}`)}</span>
          </span>
        ))}
      </div>
      {exercise.id !== 'neck-heat-relax' && !(exercise.catalogOnly && exercise.dosageStatus === 'unspecified') && <div className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
        <div className="rounded-md bg-slate-50 p-2">
          <strong className="block text-slate-900">{exercise.sets}</strong>{t('exercises.setsUnit')}
        </div>
        <div className="rounded-md bg-slate-50 p-2">
          <strong className="block text-slate-900">{exercise.reps}</strong>{t('exercises.repsUnit')}
        </div>
        <div className="rounded-md bg-slate-50 p-2">
          <strong className="block text-slate-900">{exercise.restSeconds}</strong>{t('exercises.restUnit')}
        </div>
      </div>}
      {!prioritizeSelection && detailLink}
      <Link to={`/exercise/${exercise.id}${detailSearch}#record`} className="focus-ring mt-2 inline-flex min-h-11 items-center justify-center rounded-md border border-calm-600 px-4 text-center font-semibold text-calm-800">{t('detail.recordWithSettings')}</Link>
    </article>
  );
}
