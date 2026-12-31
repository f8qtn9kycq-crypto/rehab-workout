import { useId, useMemo, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { useI18n } from '../services/i18n';
import { alphabetLetters, getAnkleAlphabetMotion } from '../data/ankleProjectedPathMotion';
import ExerciseMotionPreview from './ExerciseMotionPreview';

export default function AnkleAlphabetMotionPreview({ exerciseTitle, children }: { exerciseTitle: string; children: ReactNode }) {
  const { t } = useI18n();
  const fieldId = useId();
  const [letter, setLetter] = useState('A');
  const [letterAvailable, setLetterAvailable] = useState(true);
  const motion = useMemo(() => getAnkleAlphabetMotion(letter), [letter]);
  // Selecting a letter replaces the illustration, not the workout state.
  // The common visibility-gated controller automatically shows the newly
  // selected letter once, then holds the complete path, with the page-level stop control.
  return <div data-ankle-alphabet-path className="space-y-2">
    <div className="flex flex-wrap items-center justify-center gap-2">
      <label htmlFor={fieldId} className="text-sm font-semibold text-slate-700">{t('movementArt.motion.alphabetLetter')}</label>
      <span className="relative inline-flex">
        <select id={fieldId} value={letter} disabled={!letterAvailable} onChange={event => { if (letterAvailable) setLetter(event.target.value); }} className="focus-ring h-12 min-w-20 appearance-none rounded-md border border-calm-700 bg-white pl-3 pr-8 text-sm text-ink disabled:cursor-not-allowed disabled:opacity-60">
          {alphabetLetters.map(letter => <option key={letter} value={letter}>{letter}</option>)}
        </select>
        <ChevronDown aria-hidden="true" size={16} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-calm-800" />
      </span>
    </div>
    <ExerciseMotionPreview key={letter} motion={motion} exerciseTitle={exerciseTitle} onDirectionAvailableChange={setLetterAvailable} allowSelectionRetry>{children}</ExerciseMotionPreview>
  </div>;
}
