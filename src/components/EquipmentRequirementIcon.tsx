import { Dumbbell, PersonStanding, StretchHorizontal, Weight, type LucideProps } from 'lucide-react';
import StraightChairIcon from './StraightChairIcon';
import type { Equipment } from '../types/rehab';

function WallIcon({ size = 24, ...props }: LucideProps) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M3 5h18v14H3zM3 12h18M9 5v7m6 0v7" />
  </svg>;
}

function FoamRollerIcon({ size = 24, ...props }: LucideProps) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <ellipse cx="17" cy="12" rx="4" ry="6" />
    <path d="M17 6H7c-2.2 0-4 2.7-4 6s1.8 6 4 6h10M8 10v4" />
  </svg>;
}

const icons = { bodyweight: PersonStanding, chair: StraightChairIcon, wall: WallIcon,
  resistance_band: StretchHorizontal, foam_roller: FoamRollerIcon, dumbbell: Dumbbell, kettlebell: Weight } satisfies Partial<Record<Equipment, React.ComponentType<LucideProps>>>;

export default function EquipmentRequirementIcon({ equipment, ...props }: LucideProps & { equipment: Equipment }) {
  const Icon = icons[equipment as keyof typeof icons];
  return Icon ? <Icon data-equipment-icon={equipment} {...props} aria-hidden="true" focusable="false" /> : null;
}
