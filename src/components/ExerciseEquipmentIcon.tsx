import { Armchair, Dumbbell } from 'lucide-react';
import { EQUIPMENT_IDS, type Equipment } from '../types/rehab';

export default function ExerciseEquipmentIcon({ equipment, size }: { equipment: Equipment; size: number }) {
  const Icon = equipment === EQUIPMENT_IDS.CHAIR ? Armchair : Dumbbell;
  return <Icon size={size} aria-hidden="true" className="shrink-0" />;
}
