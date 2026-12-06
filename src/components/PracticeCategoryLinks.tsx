import { Dumbbell, HeartPulse, Wind } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useI18n } from '../services/i18n';

export function SorenessMapShortcut() {
  const { t } = useI18n();
  return (
    <Link to="/logs/body-response" className="focus-ring inline-flex min-h-11 items-center rounded-md px-1 text-sm font-semibold text-calm-800 underline underline-offset-2">
      {t('todayEntry.sorenessShortcut')}
    </Link>
  );
}

export default function PracticeCategoryLinks({ headingId, showSorenessShortcut = false, breathingFirst = false }: { headingId: string; showSorenessShortcut?: boolean; breathingFirst?: boolean }) {
  const { t } = useI18n();
  const item = 'focus-ring flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-lg border border-calm-100 bg-white px-1 py-2 text-center text-sm font-bold text-calm-800';
  const breathingLink = <a className={item} href="/breathing/index.html"><Wind size={18} aria-hidden="true" />{t('todayEntry.breathe')}</a>;
  return (
    <section className="space-y-2" aria-labelledby={headingId}>
      <h2 id={headingId} className="font-bold text-slate-800">{t('practiceEntry.choose')}</h2>
      <div className="grid grid-cols-3 gap-2">
        {breathingFirst && breathingLink}
        <Link className={item} to="/exercises?mode=all&bodyArea=all&purpose=rehab"><HeartPulse size={18} aria-hidden="true" />{t('todayEntry.rehab')}</Link>
        <Link className={item} to="/exercises?mode=all&bodyArea=all&purpose=strength"><Dumbbell size={18} aria-hidden="true" />{t('todayEntry.strength')}</Link>
        {!breathingFirst && breathingLink}
      </div>
      {showSorenessShortcut && <SorenessMapShortcut />}
    </section>
  );
}
