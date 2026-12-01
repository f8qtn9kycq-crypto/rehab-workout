import { Link } from 'react-router-dom';
import { PRACTICE_TOPICS } from '../data/practiceTopics';
import { useI18n } from '../services/i18n';

export default function PracticeTopics() {
  const { t } = useI18n();
  return <section className="card space-y-3 p-4" aria-labelledby="practice-topics-title">
    <h2 id="practice-topics-title" className="text-xl font-bold text-ink">{t('practiceTopics.title')}</h2>
    <p className="text-sm leading-6 text-slate-600">{t('practiceTopics.hint')}</p>
    <nav aria-label={t('practiceTopics.title')} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {PRACTICE_TOPICS.map(topic => {
        const className = 'focus-ring flex min-h-20 min-w-0 items-center justify-center rounded-lg border border-calm-200 bg-calm-50 px-3 py-3 text-center font-bold leading-6 text-calm-800 hover:bg-calm-100';
        const label = t(`practiceTopics.labels.${topic.id}`);
        return topic.id === 'breathing'
          ? <a key={topic.id} href={topic.href} className={className}>{label}</a>
          : <Link key={topic.id} to={topic.href} className={className}>{label}</Link>;
      })}
    </nav>
  </section>;
}
