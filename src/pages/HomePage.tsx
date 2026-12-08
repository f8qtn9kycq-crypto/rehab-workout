import { SorenessMapShortcut } from '../components/PracticeCategoryLinks';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { CalendarDays, ChevronRight, ClipboardList, Dumbbell, HeartPulse, Wind, type LucideIcon } from 'lucide-react';
import ActivityTracking from '../components/ActivityTracking';
import HomeSavedPlans from '../components/HomeSavedPlans';
import TodayGoalPlan from '../components/TodayGoalPlan';
import { onboardingStorageKey } from '../data/safety';
import { getLatestAssessment } from '../services/assessmentStorage';
import { readSavedActivityPlan } from '../services/activityStorage';
import { useI18n } from '../services/i18n';
import { safeGetItem } from '../services/localStorageService';
import { canEnterSession, getSafetyStatus, isSafetyGateCurrentForToday } from '../utils/safety';
import { plannedActivitiesToday } from '../utils/todayPlan';

const primaryClass = 'focus-ring inline-flex min-h-12 w-full items-center justify-center rounded-md bg-calm-700 px-4 py-3 text-center font-bold text-white';
const practiceClass = 'focus-ring flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-lg border border-calm-100 bg-white px-1 py-2 text-center text-sm font-bold text-calm-800';

function HomeDetailsSummary({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <summary className="focus-ring flex min-h-11 list-none cursor-pointer items-center gap-2 rounded-md px-3 py-2.5 font-bold text-calm-800 hover:bg-calm-50 [&::-webkit-details-marker]:hidden">
      <Icon size={18} className="shrink-0 text-calm-700" aria-hidden="true" />
      <span className="min-w-0 flex-1">{label}</span>
      <ChevronRight size={16} className="shrink-0 text-calm-700 group-open:rotate-90" aria-hidden="true" />
    </summary>
  );
}

export default function HomePage({ demo = false }: { demo?: boolean }) {
  const { t, language } = useI18n();
  const [search] = useSearchParams();
  const [, setSummaryVersion] = useState(0);
  const previewHeading = useRef<HTMLHeadingElement>(null);
  const onboarded = Boolean(safeGetItem(onboardingStorageKey)) || demo;

  const plan = readSavedActivityPlan();
  const scheduled = plan.status === 'saved' ? plannedActivitiesToday(plan.days) : [];
  const activities = scheduled.map(key => ({ key, name: t(`activities.planNames.${key}`) }));
  const safety = getSafetyStatus();
  const current = isSafetyGateCurrentForToday(safety);
  const safetyReady = current && canEnterSession(safety);
  const assessmentReady = Boolean(getLatestAssessment());
  const state = plan.status === 'saved' ? (activities.length ? 'scheduled' : 'rest') : plan.status;
  const hasWorkout = state === 'scheduled';

  const view = search.get('today');
  const showPlan = onboarded && hasWorkout && view === 'plan';
  const showPreview = onboarded && hasWorkout && safetyReady && assessmentReady && view === 'preview';
  const showToday = showPlan || showPreview;
  const todayHeadingId = showPlan ? 'today-plan-title' : 'today-preview-title';
  useEffect(() => { if (showToday) previewHeading.current?.focus(); }, [view, showToday]);

  if (!onboarded) return <Navigate to="/onboarding" replace />;
  if (showToday) {
    return <div className="page">
      <section className="card mx-auto max-w-xl space-y-3 p-4" aria-labelledby={todayHeadingId}>
        <h1 id={todayHeadingId} tabIndex={-1} ref={previewHeading} className="text-2xl font-bold text-ink">{t(showPlan ? 'todayEntry.planTitle' : 'todayEntry.previewTitle')}</h1>
        <p>{t(showPlan ? 'todayEntry.readOnlyNote' : 'todayEntry.previewNote')}</p>
        {showPlan && current && safety.blocked && <p className="rounded-md border border-amber-200 bg-amber-50 p-2 text-sm text-amber-900">{t('todayEntry.blockedNote')}</p>}
        <ul className="space-y-2">
          {activities.map(({ key, name }, index) => (
            <li key={index} className="rounded-lg border border-calm-100 bg-calm-50 p-3">
              <h2 className="font-bold">{name}</h2>
              <p className="text-sm">{t(key === 'cycling' ? 'todayEntry.cyclingNote' : 'todayEntry.strengthNote')}</p>
              <Link
                className="focus-ring inline-flex min-h-11 items-center font-bold text-calm-800 underline"
                to={key === 'cycling' ? '/logs#records-cycling' : `/exercises?mode=all&bodyArea=all&purpose=strength&group=${key === 'lower' ? 'legs' : key}`}
              >{t(key === 'cycling' ? 'todayEntry.cyclingRecord' : 'todayEntry.movePicker', { activity: name })}</Link>
            </li>
          ))}
        </ul>
        {showPlan && !assessmentReady && <div><Link to="/assessment" className="focus-ring inline-flex min-h-11 items-center font-bold underline">{t('home.nextAction.assessment.cta')}</Link></div>}
        <Link to="/" className="focus-ring inline-flex min-h-11 items-center font-bold underline">{t('todayEntry.back')}</Link>
      </section>
    </div>;
  }

  let next = { to: '/routine#weekly-schedule', label: 'todayEntry.schedule', note: `todayEntry.${state}Note` };
  if (hasWorkout) {
    if (view === null) next = { to: '/?today=plan', label: 'todayEntry.planTitle', note: 'todayEntry.readOnlyNote' };
    else if (!safetyReady) next = { to: '/safety', label: current && safety.blocked ? 'todayEntry.recheck' : 'todayEntry.check', note: current && safety.blocked ? 'todayEntry.blockedNote' : 'todayEntry.safetyNote' };
    else if (!assessmentReady) next = { to: '/assessment', label: 'home.nextAction.assessment.cta', note: 'home.nextAction.assessment.body' };
    else next = { to: '/?today=preview', label: 'todayEntry.preview', note: 'todayEntry.readyNote' };
  }

  return (
    <div className="page mx-auto max-w-xl space-y-4">
      <section className="card space-y-2 border-calm-100 bg-calm-50 p-4" aria-labelledby="home-next-action-title">
        <div className="font-bold text-calm-700">{t('todayEntry.label')}</div>
        <h1 id="home-next-action-title" className="text-2xl font-bold text-ink">
          {t(`todayEntry.${state}`, { activities: activities.map(({ name }) => name).join(language === 'zh-TW' ? '、' : ', ') })}
        </h1>
        <p className="text-slate-700">{t(next.note)}</p>
        <Link to={next.to} state={next.to === '/safety' && assessmentReady ? { from: '/' } : undefined} className={primaryClass}>{t(next.label)}</Link>
      </section>
      <section className="space-y-2" aria-labelledby="today-practices-title">
        <h2 id="today-practices-title" className="font-bold text-ink">{t('todayEntry.practices')}</h2>
        <div className="grid grid-cols-3 gap-2">
          <Link to="/exercises?mode=all&bodyArea=all&purpose=rehab" className={practiceClass}><HeartPulse size={18} aria-hidden="true" />{t('todayEntry.rehab')}</Link>
          <Link to="/exercises?mode=all&bodyArea=all&purpose=strength" className={practiceClass}><Dumbbell size={18} aria-hidden="true" />{t('todayEntry.strength')}</Link>
          <a href="/breathing/index.html" className={practiceClass}><Wind size={18} aria-hidden="true" />{t('todayEntry.breathe')}</a>
        </div>
        <SorenessMapShortcut />
      </section>
      {!demo && <details className="group space-y-4">
        <HomeDetailsSummary icon={ClipboardList} label={t('todayEntry.more')} />
        <HomeSavedPlans />
        <TodayGoalPlan />
      </details>}
      {!demo && <details className="group">
        <HomeDetailsSummary icon={CalendarDays} label={t('home.activityDetails')} />
        <div className="mt-3"><ActivityTracking onActivitiesChange={() => setSummaryVersion(value => value + 1)} /></div>
      </details>}
    </div>
  );
}
