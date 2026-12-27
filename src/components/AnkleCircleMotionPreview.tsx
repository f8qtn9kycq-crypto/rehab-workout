import { useId, useMemo, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { useI18n } from '../services/i18n';
import { circleDirections, getAnkleCircleMotion } from '../data/ankleProjectedPathMotion';
import ExerciseMotionPreview from './ExerciseMotionPreview';

export default function AnkleCircleMotionPreview({ exerciseTitle, children }: { exerciseTitle: string; children: ReactNode }) {
  const { t } = useI18n();
  const fieldId = useId();
  const [direction, setDirection] = useState('1');
  const [directionAvailable, setDirectionAvailable] = useState(true);
  const motion = useMemo(() => getAnkleCircleMotion(direction), [direction]);
  // Selecting a direction replaces the illustration, not the workout state.
  // The common visibility-gated controller automatically shows the newly
  // selected direction continuously, with the page-level stop control.
  return <div data-ankle-projected-path className="space-y-2">
    <div className="flex flex-wrap items-center justify-center gap-2">
      <label htmlFor={fieldId} className="text-sm font-semibold text-slate-700">{t('movementArt.motion.circleDirection')}</label>
      <span className="relative inline-flex">
        <select id={fieldId} value={direction} disabled={!directionAvailable} onChange={event => { if (directionAvailable) setDirection(event.target.value); }} className="focus-ring h-12 min-w-20 appearance-none rounded-md border border-calm-700 bg-white pl-3 pr-8 text-sm text-ink disabled:cursor-not-allowed disabled:opacity-60">
          {circleDirections.map((d, i) => <option key={d} value={d}>{t(i === 0 ? 'movementArt.motion.circleDirectionOne' : 'movementArt.motion.circleDirectionTwo')}</option>)}
        </select>
        <ChevronDown aria-hidden="true" size={16} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-calm-800" />
      </span>
    </div>
    <ExerciseMotionPreview key={direction} motion={motion} exerciseTitle={exerciseTitle} onDirectionAvailableChange={setDirectionAvailable}>{children}</ExerciseMotionPreview>
  </div>;
}
