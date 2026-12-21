import { useEffect, type ReactNode } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import AnkleMobilityCheckIn from '../components/AnkleMobilityCheckIn';
import AnkleMobilityIllustration from '../components/AnkleMobilityIllustration';
import { AnkleMobilityMethod, AnkleMobilityReferences } from '../components/AnkleMobilityEducation';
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

function LandingSection({ id, number, title, children }: { id: string; number: string; title: string; children: ReactNode }) {
  return (
    <section id={id} tabIndex={-1} aria-labelledby={`${id}-title`} className="card focus-ring scroll-mt-4 space-y-3 p-4">
      <h2 id={`${id}-title`} className="flex items-baseline gap-2 text-lg font-bold text-ink">
        <span className="rounded-md bg-calm-100 px-1.5 py-0.5 text-sm font-bold text-calm-800">{number}</span>{title}
      </h2>
      {children}
    </section>
  );
}

const landingAnchors = new Set(['#ankle-method', '#ankle-why', '#ankle-next', '#ankle-references']);

export function AnkleMobilityLanding() {
  const { t } = useI18n();
  const { hash } = useLocation();
  useEffect(() => {
    if (!landingAnchors.has(hash)) return;
    const section = document.getElementById(hash.slice(1));
    section?.focus({ preventScroll: true });
    section?.scrollIntoView({ block: 'start' });
  }, [hash]);

  return (
    <>
      <section className="card space-y-4 p-4" aria-labelledby="ankle-title">
        <div className="space-y-2">
          <p className="text-sm font-bold text-calm-800">{t('ankleMobility.landingKicker')}</p>
          <h1 id="ankle-title" className="text-3xl font-bold leading-tight text-ink">{t('ankleMobility.standaloneTitle')}</h1>
          <p className="text-sm leading-6 text-slate-700">{t('ankleMobility.standaloneIntro')}</p>
        </div>
        <AnkleMobilityIllustration landing />
        <div className="grid gap-2 min-[340px]:grid-cols-2">
          <Link to={ANKLE_MOBILITY_MEASURE_PATH}
            className="focus-ring flex min-h-12 items-center justify-center rounded-md bg-calm-700 px-3 text-center font-bold text-white">
            {t('ankleMobility.startMeasuring')}
          </Link>
          <Link to="#ankle-why" className="focus-ring flex min-h-12 items-center justify-center rounded-md border border-calm-300 bg-white px-3 text-center font-semibold text-calm-800">
            {t('ankleMobility.whyMeasuring')}
          </Link>
        </div>
      </section>
      <LandingSection id="ankle-method" number="01" title={t('ankleMobility.landingMethod')}>
        <AnkleMobilityMethod />
        <dl className="grid gap-2 min-[480px]:grid-cols-2">
          <div className="rounded-md border border-calm-200 bg-calm-50 p-3 text-sm leading-6 text-slate-800">
            <dt className="font-bold text-calm-800">{t('ankleMobility.validTitle')}</dt>
            <dd>{t('ankleMobility.validity')}</dd>
          </div>
          <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-slate-800">
            <dt className="font-bold text-amber-900">{t('ankleMobility.adjustTitle')}</dt>
            <dd>{t('ankleMobility.adjustOutcome')}</dd>
          </div>
        </dl>
      </LandingSection>
      <LandingSection id="ankle-why" number="02" title={t('ankleMobility.landingWhy')}>
        <p className="text-sm leading-6 text-slate-700">{t('ankleMobility.squatMechanism')}</p>
        <Link to="#ankle-method" className="focus-ring inline-flex min-h-11 items-center rounded-md font-semibold text-calm-800 underline underline-offset-4">
          {t('ankleMobility.landingMethod')}
        </Link>
      </LandingSection>
      <LandingSection id="ankle-next" number="03" title={t('ankleMobility.landingNext')}>
        <p className="text-sm leading-6 text-slate-700">{t('ankleMobility.trendHelp')}</p>
        <p className="text-sm leading-6 text-slate-700">{t('ankleMobility.next')}</p>
      </LandingSection>
      <LandingSection id="ankle-references" number="04" title={t('ankleMobility.landingReferences')}>
        <AnkleMobilityReferences />
      </LandingSection>
    </>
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
