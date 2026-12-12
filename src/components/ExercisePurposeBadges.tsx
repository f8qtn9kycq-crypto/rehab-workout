import type { ReactNode } from 'react';
import { Expand, HeartPulse, Layers3, MoveDiagonal, ShieldCheck, SignalLow, SlidersHorizontal } from 'lucide-react';
import type { ExercisePurposeInfo } from '../data/exercisePurposes';
import type { Exercise } from '../types/rehab';
import { useI18n } from '../services/i18n';
import { getExercisePurposeInfo } from '../utils/exerciseDiscovery';

// The four short badges unpack existing display wording only. They are not
// independent assessments or new filter memberships.
const shortBadges = {
  stability: ShieldCheck,
  control: SlidersHorizontal,
  stretch: MoveDiagonal,
  mobility: Expand,
} as const;
type ShortBadge = keyof typeof shortBadges;

function isShortBadge(key: string): key is ShortBadge {
  return Object.prototype.hasOwnProperty.call(shortBadges, key);
}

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
    ...Object.keys(shortBadges).filter(isShortBadge).filter(badge => visible[badge]),
    ...other.map(goal => `taxonomy.functions.${goal}`),
  ];
}

export default function ExercisePurposeBadges({ exerciseId, trailingBadge }: { exerciseId: string; trailingBadge?: ReactNode }) {
  const { t } = useI18n();
  const info = getExercisePurposeInfo(exerciseId);
  if (!info) return null;
  return <div role="group" className="flex flex-wrap items-center gap-2 text-sm font-semibold" aria-label={t('discovery.labels')}>
    <span className="text-slate-600">{t('discovery.purposeLabel')}</span>
    {[info.primaryPurpose, ...(info.secondaryPurposes ?? [])].map(purpose => <span key={purpose} className="inline-flex items-center gap-1 rounded-md bg-calm-100 px-2 py-1 text-calm-800">{purpose === 'rehab' && <HeartPulse size={14} aria-hidden="true" className="shrink-0" />}{t(`discovery.purposes.${purpose}`)}</span>)}
    {info.strengthGroups?.length ? <span className="rounded-md bg-slate-100 px-2 py-1 text-slate-700">{t('taxonomy.strengthType')}: {info.strengthGroups.map(group => t(`taxonomy.groups.${group}`)).join(t('progress.areaSeparator'))}</span> : null}
    {trailingBadge}
    {rehabBadgeKeys(info).map(key => {
      if (!isShortBadge(key)) return <span key={key} className="rounded-md bg-slate-100 px-2 py-1 text-slate-700">{t(key)}</span>;
      const Icon = shortBadges[key];
      return <span key={key} className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-slate-700">
        <Icon size={14} aria-hidden="true" className="shrink-0" />{t(`taxonomy.badges.${key}`)}
      </span>;
    })}
  </div>;
}

export function ExerciseTypeBadge({ exercise }: { exercise: Pick<Exercise, 'id' | 'type'> }) {
  const { t } = useI18n();
  const info = getExercisePurposeInfo(exercise.id);
  // When this surface already shows that exact short sticker, do not show a
  // second visually identical label. The exercise's type stays unchanged.
  if (info && (exercise.type === 'mobility' || exercise.type === 'stretch') && rehabBadgeKeys(info).includes(exercise.type)) return null;

  return <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-slate-700">
    <Layers3 size={14} aria-hidden="true" />{t(`typeLabels.${exercise.type}`)}
  </span>;
}

export function ExerciseLevelBadge({ level }: { level: Exercise['level'] }) {
  const { t } = useI18n();
  return <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-slate-700">
    {level === 'beginner' && <SignalLow size={14} aria-hidden="true" className="shrink-0" />}{t(`levelLabels.${level}`)}
  </span>;
}
