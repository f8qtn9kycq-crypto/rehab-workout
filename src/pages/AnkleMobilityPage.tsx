import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import AnkleMobilityCheckIn from '../components/AnkleMobilityCheckIn';
import AnkleMobilityIllustration from '../components/AnkleMobilityIllustration';
import { AnkleMobilityMethod, AnkleMobilityReferences } from '../components/AnkleMobilityEducation';
import SafetyGate from '../components/SafetyGate';
import { useI18n } from '../services/i18n';
import { ANKLE_MOBILITY_CHECK_HASH, ANKLE_MOBILITY_PATH } from '../utils/ankleMobilityRoutes';
import { safetyStorageKey } from '../data/safety';
import { canEnterSession, getSafetyStatus, type SafetyStatus } from '../utils/safety';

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
      <h2 id={`${id}-title`} tabIndex={-1} className="focus-ring scroll-mt-4 flex items-baseline gap-2 text-lg font-bold text-ink">
        <span className="rounded-md bg-calm-100 px-1.5 py-0.5 text-sm font-bold text-calm-800">{number}</span>{title}
      </h2>
      {children}
    </section>
  );
}

const landingAnchors = new Set(['#ankle-title', '#ankle-method', '#ankle-why', '#ankle-next', '#ankle-references', ANKLE_MOBILITY_CHECK_HASH]);

function focusGuideAnchor(id: string) {
  const target = document.getElementById(id);
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: 'start' });
}

function canMeasureAfterSafety(status: SafetyStatus) {
  // canEnterSession includes the local-calendar date check and the blocked flag.
  return canEnterSession(status) && status.redFlags.length === 0;
}

export function AnkleMobilityLanding() {
  const { t } = useI18n();
  const { hash, key } = useLocation();
  const [started, setStarted] = useState(hash === ANKLE_MOBILITY_CHECK_HASH);
  const [safety, setSafety] = useState(getSafetyStatus);
  const [safetyWriteFailed, setSafetyWriteFailed] = useState(false);
  const [focusRecord, setFocusRecord] = useState(false);
  const showCheck = started || hash === ANKLE_MOBILITY_CHECK_HASH;
  const canMeasure = canMeasureAfterSafety(safety) && canMeasureAfterSafety(getSafetyStatus());

  useEffect(() => {
    if (hash === ANKLE_MOBILITY_CHECK_HASH) {
      setStarted(true);
      // Wait for the inline panel and route scroll restoration before positioning Step 01.
      const frame = window.requestAnimationFrame(() => focusGuideAnchor('ankle-method-title'));
      return () => window.cancelAnimationFrame(frame);
    }
    if (landingAnchors.has(hash)) focusGuideAnchor(hash.slice(1));
  }, [hash, key]);

  useEffect(() => {
    let midnightTimer: number;
    function refresh() {
      setSafety(getSafetyStatus());
    }
    function syncStorage(event: StorageEvent) {
      if (event.key === safetyStorageKey || event.key === null) refresh();
    }
    function refreshAtNextLocalMidnight() {
      const now = new Date();
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      midnightTimer = window.setTimeout(() => {
        refresh();
        refreshAtNextLocalMidnight();
      }, midnight.getTime() - now.getTime());
    }
    refreshAtNextLocalMidnight();
    window.addEventListener('focus', refresh);
    window.addEventListener('pageshow', refresh);
    window.addEventListener('storage', syncStorage);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearTimeout(midnightTimer);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('pageshow', refresh);
      window.removeEventListener('storage', syncStorage);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  useEffect(() => {
    if (!focusRecord || !canMeasure) return;
    focusGuideAnchor('ankle-record');
    setFocusRecord(false);
  }, [focusRecord, canMeasure]);

  function finishInlineSafety(submitted: SafetyStatus) {
    const persisted = getSafetyStatus();
    setSafety(submitted.blocked ? submitted : persisted);
    const permitted = !submitted.blocked && canMeasureAfterSafety(persisted);
    setSafetyWriteFailed(!submitted.blocked && !permitted);
    if (permitted) setFocusRecord(true);
  }

  function requireCurrentSafety(event: FormEvent<HTMLDivElement>) {
    const persisted = getSafetyStatus();
    if (canMeasureAfterSafety(persisted)) return;
    event.preventDefault();
    event.stopPropagation();
    setSafety(persisted);
    focusGuideAnchor('ankle-check');
  }

  return (
    <>
      <section className="card space-y-4 p-4" aria-labelledby="ankle-title">
        <div className="space-y-2">
          <p className="text-sm font-bold text-calm-800">{t('ankleMobility.landingKicker')}</p>
          <h1 id="ankle-title" tabIndex={-1} className="focus-ring scroll-mt-4 text-3xl font-bold leading-tight text-ink">{t('ankleMobility.standaloneTitle')}</h1>
          <p className="text-sm leading-6 text-slate-700">{t('ankleMobility.standaloneIntro')}</p>
        </div>
        <AnkleMobilityIllustration landing />
        <div className="grid gap-2 min-[340px]:grid-cols-2">
          <Link to={ANKLE_MOBILITY_CHECK_HASH}
            className="focus-ring flex min-h-12 items-center justify-center rounded-md bg-calm-700 px-3 text-center font-bold text-white">
            {t('ankleMobility.startMeasuring')}
          </Link>
          <Link to="#ankle-why" className="focus-ring flex min-h-12 items-center justify-center rounded-md border border-calm-300 bg-white px-3 text-center font-semibold text-calm-800">
            {t('ankleMobility.whyMeasuring')}
          </Link>
        </div>
      </section>
      <LandingSection id="ankle-method" number="01" title={t('ankleMobility.landingMethod')}>
        {showCheck ? (
          <section id="ankle-check" tabIndex={-1} aria-labelledby="ankle-check-title" className="focus-ring scroll-mt-4 space-y-3 border-t border-calm-200 pt-4">
            <h3 id="ankle-check-title" className="font-bold text-ink">{t('ankleMobility.inlineCheckHeading')}</h3>
            {canMeasure ? (
              <div onSubmitCapture={requireCurrentSafety}>
                <AnkleMobilityCheckIn standalone />
              </div>
            ) : <SafetyGate onInlineCheck={finishInlineSafety} />}
            {!canMeasure && safetyWriteFailed ? <p role="alert" className="text-sm font-bold text-red-800">{t('ankleMobility.inlineSafetyWriteFailed')}</p> : null}
            <div className="flex flex-wrap gap-x-4">
              <Link to="#ankle-title" className="focus-ring inline-flex min-h-11 items-center rounded-md font-semibold text-calm-700 underline underline-offset-4">
                {t('ankleMobility.backToStart')}
              </Link>
              <Link to="#ankle-why" className="focus-ring inline-flex min-h-11 items-center rounded-md font-semibold text-calm-700 underline underline-offset-4">
                {t('ankleMobility.whyMeasuring')}
              </Link>
            </div>
          </section>
        ) : null}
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
        <Link to={showCheck ? ANKLE_MOBILITY_CHECK_HASH : "#ankle-method"} className="focus-ring inline-flex min-h-11 items-center rounded-md font-semibold text-calm-800 underline underline-offset-4">
          {t(showCheck ? 'ankleMobility.backToCheck' : 'ankleMobility.landingMethod')}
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

export function AnkleMobilityLegacyEntry() {
  return <Navigate to={`${ANKLE_MOBILITY_PATH}${ANKLE_MOBILITY_CHECK_HASH}`} replace />;
}
