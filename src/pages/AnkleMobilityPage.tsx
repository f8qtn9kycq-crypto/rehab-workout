import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import AnkleMobilityCheckIn from '../components/AnkleMobilityCheckIn';
import AnkleMobilityIllustration, { standaloneAnkleStanceImage } from '../components/AnkleMobilityIllustration';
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
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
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
      <main id="main-content" className="w-full pb-10">
        <Outlet />
      </main>
    </div>
  );
}

function LandingSection({ id, number, title, children }: { id: string; number: string; title: string; children: ReactNode }) {
  return (
    <section id={id} tabIndex={-1} aria-labelledby={`${id}-title`} className="focus-ring scroll-mt-4 space-y-5 border-b border-calm-200 py-7 md:py-10">
      <h2 id={`${id}-title`} tabIndex={-1} className="focus-ring scroll-mt-4 flex items-baseline gap-2 text-lg font-bold text-ink">
        <span className="rounded-md bg-calm-100 px-2 py-1 text-sm font-bold text-calm-700">{number}</span>{title}
      </h2>
      {children}
    </section>
  );
}

const recordEntryHash = '#ankle-record-entry';
const isCheckHash = (hash: string) => hash === ANKLE_MOBILITY_CHECK_HASH || hash === recordEntryHash;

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
  const [started, setStarted] = useState(isCheckHash(hash));
  const [safety, setSafety] = useState(getSafetyStatus);
  const [safetyWriteFailed, setSafetyWriteFailed] = useState(false);
  const [focusRecord, setFocusRecord] = useState(false);
  const showCheck = started || isCheckHash(hash);
  const canMeasure = canMeasureAfterSafety(safety) && canMeasureAfterSafety(getSafetyStatus());

  useEffect(() => {
    if (isCheckHash(hash)) {
      if (!started) setStarted(true);
      // Wait for the guide and route scroll restoration before positioning Step 01.
      const frame = window.requestAnimationFrame(() => focusGuideAnchor(hash === recordEntryHash ? 'ankle-check' : 'ankle-method-title'));
      return () => window.cancelAnimationFrame(frame);
    }
    if (landingAnchors.has(hash)) focusGuideAnchor(hash.slice(1));
  }, [hash, key, started]);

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
      <section className="bg-calm-700 text-white" aria-labelledby="ankle-title">
        <div className="mx-auto grid max-w-6xl items-center gap-6 px-4 py-8 md:grid-cols-[1.15fr_.85fr] md:px-6 md:py-12">
          <div className="space-y-4">
            <p className="text-sm font-bold tracking-wide text-calm-100">{t('ankleMobility.standaloneTitle')}</p>
            <h1 id="ankle-title" tabIndex={-1} className="focus-ring scroll-mt-4 text-balance text-3xl font-bold leading-tight md:text-5xl">
              {t('ankleMobility.heroTitle')}
            </h1>
            <p className="text-base leading-7 text-calm-100">{t('ankleMobility.standaloneIntro')}</p>
            <div className="flex flex-wrap gap-2">
              <Link to={ANKLE_MOBILITY_CHECK_HASH} className="focus-ring inline-flex min-h-12 items-center rounded-md bg-white px-4 font-bold text-calm-700">
                {t('ankleMobility.startMeasuring')} <span aria-hidden="true" className="ml-1">↓</span>
              </Link>
              <Link to="#ankle-why" className="focus-ring inline-flex min-h-12 items-center rounded-md border border-calm-100 px-4 font-semibold text-white">
                {t('ankleMobility.whyMeasuring')}
              </Link>
            </div>
          </div>
          <img aria-hidden="true" alt="" src={standaloneAnkleStanceImage} width={1774} height={887}
            className="h-auto w-full rounded-lg bg-white" />
        </div>
      </section>
      <div className="mx-auto max-w-6xl px-4 md:px-6">
        <LandingSection id="ankle-method" number="01" title={t('ankleMobility.landingMethod')}>
          {showCheck && <Link to={recordEntryHash} className="focus-ring inline-flex min-h-11 items-center rounded-md font-semibold text-calm-700 underline underline-offset-4">
            {t('ankleMobility.jumpToRecord')}
          </Link>}
          <div data-ankle-test-grid className="grid items-start gap-5 md:grid-cols-2 md:gap-7">
            <div className="space-y-3"><AnkleMobilityMethod standalone /></div>
            <div className="card p-3"><AnkleMobilityIllustration standalone /></div>
          </div>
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
        </LandingSection>
        <LandingSection id="ankle-why" number="02" title={t('ankleMobility.landingWhy')}>
          <ol className="grid gap-3">
            {(['movement', 'factor', 'scope'] as const).map((key, index) => (
              <li key={key} className="flex items-start gap-3">
                <span aria-hidden="true" className="relative z-10 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-calm-700 font-bold text-white">{index + 1}</span>
                <p className="card flex min-h-12 flex-1 items-center px-4 py-2 text-sm leading-6 text-slate-700">{t(`ankleMobility.mechanismSteps.${key}`)}</p>
              </li>
            ))}
          </ol>
          <Link to={showCheck ? ANKLE_MOBILITY_CHECK_HASH : "#ankle-method"} className="focus-ring inline-flex min-h-11 items-center rounded-md font-semibold text-calm-800 underline underline-offset-4">
            {t(showCheck ? 'ankleMobility.backToCheck' : 'ankleMobility.landingMethod')}
          </Link>
        </LandingSection>
        <LandingSection id="ankle-next" number="03" title={t('ankleMobility.landingNext')}>
          <div className="grid gap-3 md:grid-cols-3">
            {(['retest', 'incomplete', 'symptoms'] as const).map((key, index) => (
              <div key={key} className="card space-y-2 p-4">
                <span aria-hidden="true" className="text-sm font-bold text-calm-700">{String.fromCharCode(65 + index)}</span>
                <h3 className="font-bold text-ink">{t(`ankleMobility.nextCards.${key}.title`)}</h3>
                <p className="text-sm leading-6 text-slate-700">{t(key === 'retest' ? 'ankleMobility.trendHelp' : `ankleMobility.nextCards.${key}.body`)}</p>
              </div>
            ))}
          </div>
        </LandingSection>
        <LandingSection id="ankle-references" number="04" title={t('ankleMobility.landingReferences')}>
          <AnkleMobilityReferences standalone />
        </LandingSection>
      </div>
    </>
  );
}

export function AnkleMobilityLegacyEntry() {
  return <Navigate to={`${ANKLE_MOBILITY_PATH}${ANKLE_MOBILITY_CHECK_HASH}`} replace />;
}
