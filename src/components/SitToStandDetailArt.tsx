import { useEffect, useRef, useState } from 'react';
import ExerciseDetailArtFallback from './ExerciseDetailArtFallback';
import { useI18n } from '../services/i18n';

const folder = '/exercise-visuals/detail/hip-sit-to-stand';
const frames = ['sit.webp', 'stand.webp'] as const;
export default function SitToStandDetailArt() {
  const { t } = useI18n();
  const [step, setStep] = useState(0);
  const [failed, setFailed] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const restore = useRef(false);

  useEffect(() => {
    if (failed && restore.current) host.current?.focus({ preventScroll: true });
  }, [failed]);

  return (
    <div ref={host} tabIndex={-1} role="group" aria-label={t('movementArt.sitToStand.group')} className="space-y-2">
      {failed ? <ExerciseDetailArtFallback id="hip-sit-to-stand" /> : <>
        <img
          key={frames[step]}
          src={folder + '/' + frames[step]}
          width={384}
          height={384}
          alt={t(step === 0 ? 'movementArt.sitToStand.seatedAlt' : 'movementArt.sitToStand.standingAlt')}
          decoding="async"
          className="block aspect-square w-full rounded-md object-contain"
          onError={() => {
            restore.current = !!host.current?.contains(document.activeElement);
            setFailed(true);
          }}
        />
        <div className="grid grid-cols-2 gap-2">
          {(['seated', 'standing'] as const).map((label, index) => (
            <button
              type="button"
              key={index}
              aria-pressed={step === index}
              onClick={() => setStep(index)}
              className={'focus-ring min-h-11 rounded-md border px-2 text-sm font-bold ' + (step === index ? 'border-calm-700 bg-calm-700 text-white' : 'border-slate-200 bg-white text-slate-700')}
            >{t(`movementArt.sitToStand.${label}`)}</button>
          ))}
        </div>
      </>}
    </div>
  );
}
