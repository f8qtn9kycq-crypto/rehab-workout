import { ClipboardCheck, BookOpen, ArrowRightCircle } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import AnkleMobilityCheckIn from '../components/AnkleMobilityCheckIn';
import AnkleMobilityIllustration from '../components/AnkleMobilityIllustration';
import { AnkleMobilityMethod, AnkleMobilityReferences } from '../components/AnkleMobilityEducation';
import SafetyGate from '../components/SafetyGate';
import MotionPlaybackControl from '../components/MotionPlaybackControl';
import { useI18n } from '../services/i18n';
import { ANKLE_MOBILITY_CHECK_HASH, ANKLE_MOBILITY_PATH } from '../utils/ankleMobilityRoutes';
import { safetyStorageKey } from '../data/safety';
import { canEnterSession, getSafetyStatus, type SafetyStatus } from '../utils/safety';

export function AnkleMobilityShell() {
  const { language, setLanguage, t } = useI18n();
  const { pathname, hash } = useLocation();
  const showMotionControl = pathname === ANKLE_MOBILITY_PATH && !isCheckHash(hash)
    && !['#ankle-method', '#ankle-why', '#ankle-references', '#ankle-next'].includes(hash);
  const motionHeaderRef = useRef<HTMLElement>(null);
  const [compactHeader, setCompactHeader] = useState(false);
  useLayoutEffect(() => {
    if (!showMotionControl || !motionHeaderRef.current) return;
    const header = motionHeaderRef.current;
    const rootStyle = document.documentElement.style;
    const property = 'scroll-padding-top';
    const previous = rootStyle.getPropertyValue(property);
    const previousPriority = rootStyle.getPropertyPriority(property);
    let applied = '';
    let frame = 0;
    const stopRow = header.querySelector<HTMLElement>('[data-ankle-motion-stop-row]');
    // Native focus scrolling and deep links must clear the entire sticky
    // header, including wrapped locale controls and the device safe area.
    const update = () => {
      // With a short viewport in text-relative units, pin only the stop row.
      // The other controls remain in normal document flow above it.
      const textSize = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
      const compact = stopRow && window.innerHeight / textSize <= 24;
      header.toggleAttribute('data-ankle-compact', Boolean(compact));
      setCompactHeader(Boolean(compact));
      const height = header.getBoundingClientRect().height;
      const pinned = compact && stopRow
        ? Math.min(height, stopRow.getBoundingClientRect().height + Number.parseFloat(getComputedStyle(header).paddingBottom))
        : height;
      header.style.setProperty('--ankle-sticky-offset', `${pinned - height}px`);
      applied = `${Math.ceil(pinned) + 4}px`;
      rootStyle.setProperty(property, applied);
    };
    update();
    // Defer any layout-affecting writes out of ResizeObserver delivery.
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(() => { frame = 0; update(); });
    };
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(schedule);
    observer?.observe(header);
    window.addEventListener('resize', schedule);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', schedule);
      if (frame) window.cancelAnimationFrame(frame);
      header.removeAttribute('data-ankle-compact');
      header.style.removeProperty('--ankle-sticky-offset');
      if (rootStyle.getPropertyValue(property) !== applied) return;
      if (previous) rootStyle.setProperty(property, previous, previousPriority);
      else rootStyle.removeProperty(property);
    };
  }, [showMotionControl]);
  const motionControl = showMotionControl ? <div key="motion" data-ankle-motion-stop-row><MotionPlaybackControl /></div> : null;
  const languageControl = (
    <div key="language" role="group" aria-label={t('app.languageGroup')} className="inline-flex gap-1 rounded-full border border-calm-200 bg-white p-0.5">
          {(['zh-TW', 'en'] as const).map((option) => (
            <button key={option} type="button" onClick={() => setLanguage(option)} aria-pressed={language === option}
              aria-label={t(option === 'en' ? 'app.switchToEnglish' : 'app.switchToChinese')}
              className={`focus-ring min-h-11 min-w-11 rounded-full text-xs font-bold ${language === option ? 'bg-calm-700 text-white' : 'text-slate-700'}`}>
              {option === 'en' ? 'EN' : 'TW'}
            </button>
          ))}
        </div>
  );
  return (
    <div className={`min-h-screen bg-calm-50${showMotionControl ? '' : ' safe-top'}`}>
      {/* A single reachable stop; the opaque header includes the safe area. */}
      <header ref={motionHeaderRef} onFocusCapture={(event) => {
        const target = event.target;
        if (event.currentTarget.hasAttribute('data-ankle-compact') && !target.closest('[data-ankle-motion-stop-row]')
          && target.getBoundingClientRect().top < 0) window.scrollTo({ top: 0, behavior: 'instant' });
      }} className={`ankle-motion-header mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4${showMotionControl ? ' sticky top-0 z-30 bg-calm-50 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top,0px))]' : ' py-3'}`}>
        <Link to="/" className="focus-ring inline-flex min-h-11 items-center rounded-md px-2 text-sm font-bold text-calm-800 underline underline-offset-4">
          {t('ankleMobility.backToRehab')}
        </Link>
        {compactHeader
          ? [languageControl, motionControl]
          : [motionControl, languageControl]}
      </header>
      <main id="main-content" className="ankle-guide-main w-full">
        <Outlet />
      </main>
    </div>
  );
}

function LandingSection({ id, number, title, children }: { id: string; number: string; title: string; children: ReactNode }) {
  return (
    <section id={id} tabIndex={-1} aria-labelledby={`${id}-title`} className="card focus-ring scroll-mt-4 space-y-4 p-4 sm:p-6">
      <h2 id={`${id}-title`} tabIndex={-1} className="focus-ring scroll-mt-4 flex items-baseline gap-2 text-lg font-bold text-ink">
        <span className="rounded-md bg-calm-100 px-2 py-1 text-sm font-bold text-calm-700">{number}</span>{title}
      </h2>
      {children}
    </section>
  );
}

const recordEntryHash = '#ankle-record-entry';
const resultHash = '#ankle-result';
const isCheckHash = (hash: string) => hash === ANKLE_MOBILITY_CHECK_HASH || hash === recordEntryHash || hash === resultHash;

function isEditingField(target: EventTarget | null) {
  return target instanceof HTMLElement && target.matches('form input:not([type=checkbox]):not([type=radio]), form textarea');
}

const landingAnchors = new Set(['#ankle-title', '#ankle-diagram', '#ankle-method', '#ankle-why', '#ankle-next', '#ankle-references', ANKLE_MOBILITY_CHECK_HASH]);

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
  const navigate = useNavigate();
  const stage = hash === resultHash ? 'results' : hash === recordEntryHash ? 'measure' : hash === ANKLE_MOBILITY_CHECK_HASH || hash === '#ankle-method' ? 'prepare' : 'home';
  const tab = hash === '#ankle-why' || hash === '#ankle-references' ? 'why' : hash === '#ankle-next' ? 'next' : 'method';
  // Only the Check navigation remembers the last visited Check step, in this
  // mounted guide. Explicit anchors and browser history still define the stage.
  const currentCheckDestination = isCheckHash(hash) || hash === '#ankle-method' || hash === '#ankle-diagram' ? hash : '#ankle-title';
  const [lastCheckDestination, setLastCheckDestination] = useState(currentCheckDestination);
  const checkTabDestination = tab === 'method' ? currentCheckDestination : lastCheckDestination;
  useEffect(() => {
    if (tab === 'method') setLastCheckDestination(currentCheckDestination);
  }, [tab, currentCheckDestination]);
  const [editing, setEditing] = useState(false);
  const [started, setStarted] = useState(isCheckHash(hash));
  const [safety, setSafety] = useState(getSafetyStatus);
  const [safetyWriteFailed, setSafetyWriteFailed] = useState(false);
  const [focusRecord, setFocusRecord] = useState(false);
  const [recordFormMounted, setRecordFormMounted] = useState(false);
  const [needsSafetyRecheck, setNeedsSafetyRecheck] = useState(false);
  const showCheck = started || isCheckHash(hash);
  const canMeasure = !needsSafetyRecheck && canMeasureAfterSafety(safety) && canMeasureAfterSafety(getSafetyStatus());

  useEffect(() => {
    // Keep an existing draft mounted but hidden while safety is rechecked. Never show a form
    // before the first valid screening, and never allow submission from a hidden panel.
    if (showCheck && canMeasure) setRecordFormMounted(true);
  }, [showCheck, canMeasure]);

  useEffect(() => {
    if (isCheckHash(hash)) {
      if (!started) setStarted(true);
      // Wait for the guide and route scroll restoration before positioning Step 01.
      const frame = window.requestAnimationFrame(() => focusGuideAnchor(hash === resultHash ? 'ankle-check' : hash === recordEntryHash ? 'ankle-check' : 'ankle-method-title'));
      return () => window.cancelAnimationFrame(frame);
    }
    if (hash === '#ankle-references') document.getElementById('ankle-source-details')?.setAttribute('open', '');
    if (landingAnchors.has(hash)) {
      const frame = window.requestAnimationFrame(() => focusGuideAnchor(hash.slice(1)));
      return () => window.cancelAnimationFrame(frame);
    }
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
    if (!focusRecord || !canMeasure || tab !== 'method') return;
    focusGuideAnchor(stage === 'results' ? 'ankle-check' : 'ankle-record');
    setFocusRecord(false);
  }, [focusRecord, canMeasure, tab, stage]);

  function finishInlineSafety(submitted: SafetyStatus) {
    const persisted = getSafetyStatus();
    setSafety(submitted.blocked ? submitted : persisted);
    const permitted = !submitted.blocked && canMeasureAfterSafety(persisted);
    setSafetyWriteFailed(!submitted.blocked && !permitted);
    if (permitted) { setNeedsSafetyRecheck(false); setFocusRecord(true); }
  }

  function requireCurrentSafety(event: FormEvent<HTMLDivElement>) {
    const persisted = getSafetyStatus();
    if (!needsSafetyRecheck && canMeasureAfterSafety(persisted)) return;
    event.preventDefault();
    event.stopPropagation();
    setSafety(persisted);
    if (window.location.hash === recordEntryHash) focusGuideAnchor('ankle-check');
  }

  function requestInlineSafety() {
    const persisted = getSafetyStatus();
    setSafety(persisted);
    // The transactional save also rejects a pre-reset confirmation even if its date is current.
    // Do not let a focus/storage refresh silently restore that old screening.
    if (canMeasureAfterSafety(persisted)) setNeedsSafetyRecheck(true);
    if (window.location.hash === recordEntryHash) focusGuideAnchor('ankle-check');
  }

  function showSavedResults() {
    // An asynchronous save must not interrupt a tab change or navigate after leaving the page.
    if (window.location.pathname === ANKLE_MOBILITY_PATH && window.location.hash === recordEntryHash
      && canMeasureAfterSafety(getSafetyStatus())) navigate(resultHash);
  }

  return (
    <>
      <div className="ankle-guide-tabs mx-auto max-w-6xl space-y-4 px-4 md:space-y-6 md:px-6"
        data-editing={editing && canMeasure && tab === "method" && stage === 'measure' ? 'true' : undefined}
        onFocusCapture={(event) => setEditing(isEditingField(event.target))}
        onBlurCapture={(event) => setEditing(isEditingField(event.relatedTarget))}>
        <nav aria-label={t('ankleMobility.sectionNavigation')} className="ankle-guide-nav grid grid-cols-3 gap-1.5 rounded-2xl border border-calm-200 bg-white p-1.5 shadow-soft">
          {([
            [checkTabDestination, 'method', 'ankle-panel-method', ClipboardCheck], ['#ankle-why', 'why', 'ankle-panel-why', BookOpen],
            ['#ankle-next', 'next', 'ankle-panel-next', ArrowRightCircle],
          ] as const).map(([destination, label, controls, Icon]) => (
            <Link key={label} to={destination} aria-controls={controls} aria-current={tab === label ? 'page' : undefined}
              className="focus-ring inline-flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-center text-xs font-semibold text-calm-700 aria-[current=page]:bg-calm-700 aria-[current=page]:text-white">
              <Icon size={19} aria-hidden="true" />{t(`ankleMobility.sections.${label}`)}
            </Link>
          ))}
        </nav>
        <div id="ankle-panel-method" hidden={tab !== 'method'} className="space-y-4 md:space-y-6">
          <section hidden={stage !== 'home'} className="overflow-hidden rounded-3xl bg-calm-700 text-white" aria-labelledby="ankle-title">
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
                <Link to={resultHash} className="focus-ring inline-flex min-h-11 items-center rounded-md text-sm font-semibold text-white underline underline-offset-4">{t('ankleMobility.viewResults')}</Link>
              </div>
              <div id="ankle-diagram" tabIndex={-1} className="focus-ring scroll-mt-4 rounded-xl bg-white p-3 text-ink">
                <AnkleMobilityIllustration landing standalone motionPreview={stage === 'home' && tab === 'method'} />
              </div>
            </div>
          </section>
          <div hidden={stage !== 'prepare'}>
          <LandingSection id="ankle-method" number="01" title={t('ankleMobility.landingMethod')}>
            <div className="flex flex-wrap gap-x-5">
              <Link to="#ankle-diagram" className="focus-ring inline-flex min-h-11 items-center rounded-md font-semibold text-calm-700 underline underline-offset-4">
                {t('ankleMobility.backToDiagram')}
              </Link>

            </div>
            <div data-ankle-test-steps className="space-y-3"><AnkleMobilityMethod standalone /></div>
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
            <Link to={recordEntryHash} className="focus-ring flex min-h-12 items-center justify-center rounded-xl bg-calm-700 font-bold text-white">
              {t('ankleMobility.goToMeasure')}
            </Link>
          </LandingSection>
          </div>
            {showCheck ? (
              <section hidden={stage !== 'measure' && stage !== 'results'} id="ankle-check" tabIndex={-1} aria-labelledby="ankle-check-title" className="card focus-ring scroll-mt-4 space-y-3 p-4 sm:p-6">
                <h2 id="ankle-check-title" className="text-lg font-bold text-ink">{stage === 'results' && canMeasure ? '03 · ' + t('ankleMobility.inlineTrendHeading') : '02 · ' + t('ankleMobility.inlineCheckHeading')}</h2>
                {(canMeasure || recordFormMounted) ? (
                  <div hidden={!canMeasure} onSubmitCapture={requireCurrentSafety}>
                    <AnkleMobilityCheckIn standalone stage={stage === 'results' ? 'results' : 'measure'}
                      measurementActive={canMeasure && tab === 'method' && stage === 'measure'}
                      onSaved={showSavedResults} onScreeningRequired={requestInlineSafety} />
                  </div>
                ) : null}
                {!canMeasure ? <SafetyGate onInlineCheck={finishInlineSafety} /> : null}
                {!canMeasure && safetyWriteFailed ? <p role="alert" className="text-sm font-bold text-red-800">{t('ankleMobility.inlineSafetyWriteFailed')}</p> : null}
                {stage === 'results' && canMeasure && <Link to={recordEntryHash} className="focus-ring flex min-h-12 items-center justify-center rounded-xl bg-calm-700 font-bold text-white">{t('ankleMobility.retestAction')}</Link>}
                <div className="flex flex-wrap gap-x-4">
                  {stage === 'measure' && canMeasure && <Link to={resultHash} className="focus-ring inline-flex min-h-11 items-center rounded-md font-semibold text-calm-700 underline underline-offset-4">{t('ankleMobility.viewResults')}</Link>}
                  <Link to={ANKLE_MOBILITY_CHECK_HASH} className="focus-ring inline-flex min-h-11 items-center rounded-md font-semibold text-calm-700 underline underline-offset-4">
                    {t('ankleMobility.backToPrepare')}
                  </Link>
                  <Link to="#ankle-why" className="focus-ring inline-flex min-h-11 items-center rounded-md font-semibold text-calm-700 underline underline-offset-4">
                    {t('ankleMobility.whyMeasuring')}
                  </Link>
                </div>
              </section>
            ) : null}
        </div>
        <div id="ankle-panel-why" hidden={tab !== 'why'} className="space-y-4 md:space-y-6">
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
          <LandingSection id="ankle-references" number="04" title={t('ankleMobility.landingReferences')}>
            <details id="ankle-source-details" className="space-y-3"><summary className="focus-ring cursor-pointer py-2 font-semibold text-calm-700">{t('ankleMobility.sources')}</summary><AnkleMobilityReferences standalone /></details>
          </LandingSection>
        </div>
        <div id="ankle-panel-next" hidden={tab !== 'next'}>
          <LandingSection id="ankle-next" number="03" title={t('ankleMobility.landingNext')}>
            <div className="grid gap-3 md:grid-cols-3">
              {(['retest', 'incomplete', 'symptoms'] as const).map((key, index) => (
                <div key={key} className="card space-y-2 p-4">
                  <span aria-hidden="true" className="text-sm font-bold text-calm-700">{String.fromCharCode(65 + index)}</span>
                  <h3 className="font-bold text-ink">{t(`ankleMobility.nextCards.${key}.title`)}</h3>
                  <p className="text-sm leading-6 text-slate-700">{t(key === 'retest' ? 'ankleMobility.trendHelp' : `ankleMobility.nextCards.${key}.body`)}</p>
                  {key === 'retest' && (
                    <>
                      <p className="text-sm leading-6 text-slate-700">{t('ankleMobility.nextCards.retest.warmupGuidance')}</p>
                      <a href="https://www.youtube.com/watch?v=IP_VZPjDUQE" target="_blank" rel="noopener noreferrer"
                        className="focus-ring inline-flex min-h-11 items-center rounded-md text-sm font-semibold text-calm-800 underline underline-offset-4">
                        {t('ankleMobility.nextCards.retest.warmupSource')}
                      </a>
                      <a href="https://www.youtube.com/watch?v=HilapPJDS2A" target="_blank" rel="noopener noreferrer"
                        className="focus-ring inline-flex min-h-11 items-center rounded-md text-sm font-semibold text-calm-800 underline underline-offset-4">
                        {t('ankleMobility.nextCards.retest.mobilitySource')}
                      </a>
                    </>
                  )}
                </div>
              ))}
            </div>
          </LandingSection>
        </div>
      </div>
    </>
  );
}

export function AnkleMobilityLegacyEntry() {
  return <Navigate to={`${ANKLE_MOBILITY_PATH}${recordEntryHash}`} replace />;
}
