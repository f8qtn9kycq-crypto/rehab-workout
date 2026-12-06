import type { ExercisePurposeInfo } from '../data/exercisePurposes';
import { useI18n } from '../services/i18n';
import { getExercisePurposeInfo } from '../utils/exerciseDiscovery';

// The four short badges unpack existing display wording only. They are not
// independent assessments or new filter memberships.
const shortBadges = ['stability', 'control', 'stretch', 'mobility'] as const;

function rehabBadgeKeys(info: ExercisePurposeInfo) {
  const functions = info.rehabFunctions ?? [];
  const fromControl = functions.includes('control');
  const fromMobilityGroup = info.rehabGroup === 'mobility';
  const visible = {
    stability: fromControl,
    control: fromControl,
    stretch: fromMobilityGroup || functions.includes('stretch'),
    mobility: fromMobilityGroup || functions.includes('mobility'),
  };
  const other = functions.filter(goal => goal !== 'control' && goal !== 'stretch' && goal !== 'mobility');
  if (info.rehabGroup === 'care' && !other.includes('care')) other.push('care');

  return [
    ...shortBadges.filter(badge => visible[badge]).map(badge => `taxonomy.badges.${badge}`),
    ...other.map(goal => `taxonomy.functions.${goal}`),
  ];
}

export default function ExercisePurposeBadges({ exerciseId }: { exerciseId: string }) {
  const { t } = useI18n();
  const info = getExercisePurposeInfo(exerciseId);
  if (!info) return null;
  return <div role="group" className="flex flex-wrap items-center gap-2 text-sm font-semibold" aria-label={t('discovery.labels')}>
    <span className="text-slate-600">{t('discovery.purposeLabel')}</span>
    {[info.primaryPurpose, ...(info.secondaryPurposes ?? [])].map(purpose => <span key={purpose} className="rounded-md bg-calm-100 px-2 py-1 text-calm-800">{t(`discovery.purposes.${purpose}`)}</span>)}
    {info.strengthGroups?.length ? <span className="rounded-md bg-slate-100 px-2 py-1 text-slate-700">{t('taxonomy.strengthType')}: {info.strengthGroups.map(group => t(`taxonomy.groups.${group}`)).join(t('progress.areaSeparator'))}</span> : null}
    {rehabBadgeKeys(info).map(key => <span key={key} className="rounded-md bg-slate-100 px-2 py-1 text-slate-700">{t(key)}</span>)}
  </div>;
}
