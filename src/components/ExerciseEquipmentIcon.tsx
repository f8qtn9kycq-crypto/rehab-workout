import StraightChairIcon from './StraightChairIcon';
import { BrickWall, Cylinder, Dumbbell, PersonStanding, RectangleHorizontal, StretchHorizontal, Weight, type LucideIcon } from 'lucide-react';
import { EQUIPMENT_IDS, type Equipment } from '../types/rehab';

const icons = {
  [EQUIPMENT_IDS.BODYWEIGHT]: PersonStanding,
  [EQUIPMENT_IDS.DUMBBELL]: Dumbbell,
  [EQUIPMENT_IDS.BARBELL]: Dumbbell,
  [EQUIPMENT_IDS.MACHINE]: RectangleHorizontal,
  [EQUIPMENT_IDS.KETTLEBELL]: Weight,
  [EQUIPMENT_IDS.CHAIR]: StraightChairIcon,
  [EQUIPMENT_IDS.WALL]: BrickWall,
  [EQUIPMENT_IDS.RESISTANCE_BAND]: StretchHorizontal,
  [EQUIPMENT_IDS.FOAM_ROLLER]: Cylinder,
} satisfies Record<Equipment, LucideIcon>;

export default function ExerciseEquipmentIcon({ equipment, size }: { equipment: Equipment; size: number }) {
  const Icon = icons[equipment];
  return <Icon size={size} aria-hidden="true" className="shrink-0" />;
}
