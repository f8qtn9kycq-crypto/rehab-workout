import ExerciseEquipmentIcon from './ExerciseEquipmentIcon';
import ExercisePurposeBadges, { ExerciseLevelBadge, ExerciseTypeBadge } from './ExercisePurposeBadges';
import FavoriteButton from './FavoriteButton';
import { Clock, Info, MapPin } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useI18n } from '../services/i18n';
import type { Exercise } from '../types/rehab';
import { getExerciseEquipment } from '../utils/exerciseModel';
import { getLocalizedExercise } from '../utils/localizedExercise';
import WorkoutMovementArt, { hasWorkoutMovementArt } from './WorkoutMovementArt';

export default function ExerciseCard({ exercise, prioritizeSelection = false }: { exercise: Exercise; prioritizeSelection?: boolean }) {
  const location = useLocation();
  const { language, t } = useI18n();
  const displayExercise = getLocalizedExercise(exercise, language);
  const detailSearch = location.pathname === '/shoulder-neck' ? '?from=shoulder-neck' : location.pathname === '/breathing-related' ? '?from=breathing-related' : location.pathname === '/exercises' ? location.search : '';
  const equipmentBadges = getExerciseEquipment(exercise);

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
      <div className="mb-3 space-y-2">
        <ExercisePurposeBadges exerciseId={exercise.id} />
        {!prioritizeSelection && exercise.catalogOnly && <p className="flex items-center gap-1 text-sm font-semibold text-slate-600"><Info size={14} aria-hidden="true" className="shrink-0" />{t('discovery.catalogOnly')}</p>}
      </div>
      <div className="flex flex-wrap gap-2 text-sm font-semibold">
        <span className="inline-flex items-center gap-1 rounded-md bg-calm-100 px-2 py-1 text-calm-700"><MapPin size={14} aria-hidden="true" />{t(`discovery.bodyAreas.${exercise.bodyArea}`)}</span>
        <ExerciseTypeBadge exercise={exercise} />
        <ExerciseLevelBadge level={exercise.level} />
        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-slate-700"><Clock size={14} aria-hidden="true" />{displayExercise.durationText}</span>
      </div>
      {hasWorkoutMovementArt(exercise.id) && <div className="mt-3"><WorkoutMovementArt id={exercise.id} /></div>}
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
      {!(exercise.catalogOnly && exercise.dosageStatus === 'unspecified') && <div className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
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
