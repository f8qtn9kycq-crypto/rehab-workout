import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import ActivityPlan, { revealWeeklyScheduleEditor } from '../components/ActivityPlan';
import SavedRoutinePicker from '../components/SavedRoutinePicker';
import WeeklyRoutineBuilder from '../components/WeeklyRoutineBuilder';
import { readSavedActivityPlan } from '../services/activityStorage';
import { plannedActivitiesToday } from '../utils/todayPlan';
import { useI18n } from '../services/i18n';

export default function RoutinePage() {
  const { t, language } = useI18n();
  const { search } = useLocation();
  const [plan, setPlan] = useState(readSavedActivityPlan);
  const today = new Date();
  const todayIndex = (today.getDay() + 6) % 7;
  const nextDay = plan.status === 'saved'
    ? plan.days.filter(day => day >= todayIndex).sort((a, b) => a - b)[0]
    : undefined;
  const date = new Date(today);
  if (nextDay !== undefined) date.setDate(today.getDate() + nextDay - todayIndex);
  const nextActivities = nextDay !== undefined && plan.status === 'saved'
    ? [...new Set(plannedActivitiesToday(plan.days, date))].map(key => t(`activities.planNames.${key}`))
    : [];
  const summary = plan.status === 'missing' ? t('todayEntry.missingNote')
    : plan.status === 'unavailable' ? t('todayEntry.unavailableNote')
      : nextDay === undefined ? t('weeklySchedule.nextEmpty')
        : `${t(`activities.days.${nextDay}`)} · ${nextActivities.join(language === 'zh-TW' ? '、' : ', ')}`;
  return (
    <div className="page space-y-5">
      <section className="card space-y-3 p-4">
        <h1 className="text-2xl font-bold">{t('nav.routine')}</h1>
        <div className="space-y-1 rounded-md bg-calm-50 p-3">
          <h2 className="font-bold text-ink">{t('weeklySchedule.nextTitle')}</h2>
          <p aria-live="polite">{summary}</p>
        </div>
        <Link to={{ search, hash: '#weekly-schedule' }} onClick={revealWeeklyScheduleEditor} className="focus-ring inline-flex min-h-11 items-center font-bold text-calm-800 underline">{t('weeklySchedule.edit')}</Link>
        <p className="text-sm text-slate-600">{t('weeklySchedule.explanation')}</p>
        <ActivityPlan onChange={() => setPlan(readSavedActivityPlan())} />
      </section>
      <SavedRoutinePicker />
      <details id="routine-examples" className="card p-4">
        <summary className="focus-ring min-h-11 cursor-pointer rounded-md py-3 font-bold text-calm-800">{t('weeklyRoutine.examplesDisclosure')}</summary>
        <div className="mt-2">
          <WeeklyRoutineBuilder />
        </div>
      </details>
    </div>
  );
}
