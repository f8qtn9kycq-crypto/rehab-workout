import {
  ArrowDownToLine, ArrowUpFromLine, CircleHelp, Dumbbell, Expand, Footprints, HandHeart,
  HeartPulse, Layers3, MoveDiagonal, PersonStanding, Scale, ShieldCheck, SignalHigh,
  SignalLow, SignalMedium, SlidersHorizontal, type LucideIcon,
} from 'lucide-react';
import type { ExercisePurpose, ExercisePurposeInfo, RehabFunction, StrengthGroup } from '../data/exercisePurposes';
import type { Exercise } from '../types/rehab';
import { useI18n } from '../services/i18n';
import { getExercisePurposeInfo } from '../utils/exerciseDiscovery';

const purposeIcons = { rehab: HeartPulse, strength: Dumbbell } satisfies Record<ExercisePurpose, LucideIcon>;
const strengthGroupIcons = {
  push: ArrowUpFromLine, pull: ArrowDownToLine, legs: Footprints, core: PersonStanding, other: Layers3,
} satisfies Record<StrengthGroup, LucideIcon>;
const functionIcons = {
  control: SlidersHorizontal, mobility: Expand, stretch: MoveDiagonal,
  strength: Dumbbell, balance: Scale, care: HandHeart, other: CircleHelp,
} satisfies Record<RehabFunction, LucideIcon>;
const levelIcons = {
  beginner: SignalLow, intermediate: SignalMedium, advanced: SignalHigh,
} satisfies Record<Exercise['level'], LucideIcon>;
const iconProps = { size: 14, 'aria-hidden': true, className: 'shrink-0' } as const;

// The four short badges unpack existing display wording only. They are not
// independent assessments or new filter memberships.
const shortBadges = {
  stability: ShieldCheck,
  control: SlidersHorizontal,
  stretch: MoveDiagonal,
  mobility: Expand,
} as const;
type ShortBadge = keyof typeof shortBadges;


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
    ...(Object.keys(shortBadges) as ShortBadge[]).filter(badge => visible[badge]),
    ...other.map(goal => ({ goal })),
  ];
}

export default function ExercisePurposeBadges({ exerciseId }: { exerciseId: string }) {
  const { t } = useI18n();
  const info = getExercisePurposeInfo(exerciseId);
  if (!info) return null;
  const groups = info.strengthGroups ?? [];
  return <div role="group" className="flex flex-wrap items-center gap-2 text-sm font-semibold" aria-label={t('discovery.labels')}>
    <span className="text-slate-600">{t('discovery.purposeLabel')}</span>
    {[info.primaryPurpose, ...(info.secondaryPurposes ?? [])].map(purpose => {
      const Icon = purposeIcons[purpose];
      return <span key={purpose} className="inline-flex items-center gap-1 rounded-md bg-calm-100 px-2 py-1 text-calm-800"><Icon {...iconProps} />{t(`discovery.purposes.${purpose}`)}</span>;
    })}
    {groups.length ? <span className="inline-flex max-w-full flex-wrap items-center gap-x-1 rounded-md bg-slate-100 px-2 py-1 text-slate-700">
      {t('taxonomy.strengthType')}:
      {groups.map((group, index) => {
        const Icon = strengthGroupIcons[group];
        return <span key={group} className="inline-flex items-center gap-1"><Icon {...iconProps} />{t(`taxonomy.groups.${group}`)}{index + 1 < groups.length ? t('progress.areaSeparator') : ''}</span>;
      })}
    </span> : null}
    {rehabBadgeKeys(info).map(badge => {
      const key = typeof badge === 'string' ? badge : `taxonomy.functions.${badge.goal}`;
      const Icon = typeof badge === 'string' ? shortBadges[badge] : functionIcons[badge.goal];
      return <span key={key} className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-slate-700">
        <Icon {...iconProps} />{t(typeof badge === 'string' ? `taxonomy.badges.${badge}` : key)}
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
  const Icon = levelIcons[level];
  return <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-slate-700">
    <Icon {...iconProps} />{t(`levelLabels.${level}`)}
  </span>;
}
