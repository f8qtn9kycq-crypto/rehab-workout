import ExerciseCard from '../components/ExerciseCard';
import { exercises } from '../data/exercises';
import { isBreathingGuideRelated } from '../data/exerciseBrowseMembership';
import { useI18n } from '../services/i18n';

export default function BreathingRelatedPage() {
  const { t } = useI18n();
  const related = exercises.filter(isBreathingGuideRelated);
  return (
    <div className="page space-y-5">
      <div>
        <h1 className="text-3xl font-bold text-ink">{t('exercises.breathingRelated')}</h1>
        <a href="/breathing/index.html#related-guide" className="focus-ring inline-flex min-h-11 items-center font-semibold text-calm-800 underline">
          {t('exercises.backToBreathingGuide')}
        </a>
      </div>
      {related.length > 0
        ? <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{related.map(exercise => <ExerciseCard key={exercise.id} exercise={exercise} />)}</div>
        : <p role="status">{t('exercises.breathingRelatedEmpty')}</p>}
    </div>
  );
}
