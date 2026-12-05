import { Link } from 'react-router-dom';
import { useI18n } from '../services/i18n';

export default function PracticeCategoryLinks({ headingId }: { headingId: string }) {
  const { t } = useI18n();
  const item = 'focus-ring flex min-h-11 items-center justify-center rounded-md border border-calm-200 bg-white px-2 text-center text-sm font-bold text-calm-800';
  return (
    <section className="space-y-2" aria-labelledby={headingId}>
      <h2 id={headingId} className="font-bold text-slate-800">{t('practiceEntry.choose')}</h2>
      <div className="grid grid-cols-3 gap-2">
        <Link className={item} to="/exercises?mode=all&bodyArea=all&purpose=rehab">{t('todayEntry.rehab')}</Link>
        <Link className={item} to="/exercises?mode=all&bodyArea=all&purpose=strength">{t('todayEntry.strength')}</Link>
        <a className={item} href="/breathing/index.html">{t('todayEntry.breathe')}</a>
      </div>
    </section>
  );
}
