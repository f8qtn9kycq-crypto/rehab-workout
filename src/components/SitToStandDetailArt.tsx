import { useEffect, useRef, useState } from 'react';
import WorkoutMovementArt from './WorkoutMovementArt';
import { useI18n } from '../services/i18n';

const folder = '/exercise-visuals/detail/hip-sit-to-stand';
const frames = ['sit.webp', 'stand.webp'] as const;
const words = {
  'zh-TW': { group: '坐到站分步圖', steps: ['坐姿', '站姿'], alt: ['坐在椅子前緣，一手可見放在大腿上', '站在同一張椅子前'] },
  en: { group: 'Sit-to-stand illustrations', steps: ['Seated', 'Standing'], alt: ['Seated near the front of the chair with one hand visible on the thigh', 'Standing in front of the same chair'] },
};

export default function SitToStandDetailArt() {
  const { language } = useI18n();
  const copy = words[language];
  const [step, setStep] = useState(0);
  const [failed, setFailed] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const restore = useRef(false);

  useEffect(() => {
    if (failed && restore.current) host.current?.focus({ preventScroll: true });
  }, [failed]);

  return (
    <div ref={host} tabIndex={-1} role="group" aria-label={copy.group} className="space-y-2">
      {failed ? <WorkoutMovementArt id="hip-sit-to-stand" loading="eager" /> : <>
        <img
          key={frames[step]}
          src={folder + '/' + frames[step]}
          width={384}
          height={384}
          alt={copy.alt[step]}
          decoding="async"
          className="block aspect-square w-full rounded-md object-contain"
          onError={() => {
            restore.current = !!host.current?.contains(document.activeElement);
            setFailed(true);
          }}
        />
        <div className="grid grid-cols-2 gap-2">
          {copy.steps.map((label, index) => (
            <button
              type="button"
              key={index}
              aria-pressed={step === index}
              onClick={() => setStep(index)}
              className={'focus-ring min-h-11 rounded-md border px-2 text-sm font-bold ' + (step === index ? 'border-calm-700 bg-calm-700 text-white' : 'border-slate-200 bg-white text-slate-700')}
            >{label}</button>
          ))}
        </div>
      </>}
    </div>
  );
}
