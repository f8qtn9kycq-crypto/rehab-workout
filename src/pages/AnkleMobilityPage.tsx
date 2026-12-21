import { Link, Outlet } from 'react-router-dom';
import AnkleMobilityCheckIn from '../components/AnkleMobilityCheckIn';
import AnkleMobilityIllustration from '../components/AnkleMobilityIllustration';
import SafetyGate from '../components/SafetyGate';
import { useI18n } from '../services/i18n';
import { ANKLE_MOBILITY_MEASURE_PATH, ANKLE_MOBILITY_PATH } from '../utils/ankleMobilityRoutes';

export function AnkleMobilityShell() {
  const { language, setLanguage, t } = useI18n();
  return (
    <div className="safe-top min-h-screen bg-calm-50">
      <header className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <Link to="/" className="focus-ring inline-flex min-h-11 items-center rounded-md px-2 text-sm font-bold text-calm-800 underline underline-offset-4">
          {t('ankleMobility.backToRehab')}
        </Link>
        <div role="group" aria-label={t('app.languageGroup')} className="inline-flex gap-1 rounded-full border border-calm-200 bg-white p-0.5">
          {(['zh-TW', 'en'] as const).map((option) => (
            <button key={option} type="button" onClick={() => setLanguage(option)} aria-pressed={language === option}
              aria-label={t(option === 'en' ? 'app.switchToEnglish' : 'app.switchToChinese')}
              className={`focus-ring min-h-11 min-w-11 rounded-full text-xs font-bold ${language === option ? 'bg-calm-700 text-white' : 'text-slate-700'}`}>
              {option === 'en' ? 'EN' : 'TW'}
            </button>
          ))}
        </div>
      </header>
      <main id="main-content" className="mx-auto w-full max-w-2xl space-y-4 px-4 pb-10">
        <Outlet />
      </main>
    </div>
  );
}

export function AnkleMobilityLanding() {
  const { t } = useI18n();
  return (
    <section className="card space-y-4 p-4" aria-labelledby="ankle-title">
      <h1 id="ankle-title" className="text-2xl font-bold text-ink">{t('ankleMobility.standaloneTitle')}</h1>
      <p className="text-sm leading-6 text-slate-700">{t('ankleMobility.standaloneIntro')}</p>
      <AnkleMobilityIllustration landing />
      <Link to={ANKLE_MOBILITY_MEASURE_PATH}
        className="focus-ring flex min-h-12 w-full items-center justify-center rounded-md bg-calm-700 px-4 font-bold text-white">
        {t('ankleMobility.startMeasuring')}
      </Link>
    </section>
  );
}

export function AnkleMobilityMeasure() {
  const { t } = useI18n();
  return (
    <>
      <h1 className="text-2xl font-bold text-ink">{t('ankleMobility.standaloneTitle')}</h1>
      <AnkleMobilityCheckIn standalone />
    </>
  );
}

export function AnkleMobilitySafety() {
  const { t } = useI18n();
  return (
    <>
      <Link to={ANKLE_MOBILITY_PATH}
        className="focus-ring inline-flex min-h-11 items-center rounded-md px-2 text-sm font-semibold text-calm-800 underline underline-offset-4">
        {t('ankleMobility.backToStart')}
      </Link>
      <SafetyGate returnTo={ANKLE_MOBILITY_MEASURE_PATH} />
    </>
  );
}
