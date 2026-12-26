import ExerciseMotionPreview from './ExerciseMotionPreview';
import { ankleAssessmentMotion, standaloneAnkleStanceWebp } from '../data/ankleAssessmentMotion';
import { useState } from 'react';
import { useI18n } from '../services/i18n';

export const standaloneAnkleStanceImage = '/assessment-visuals/ankle-mobility-standalone-stance.png';


export default function AnkleMobilityIllustration({
  landing = false,
  standalone = false,
  motionPreview = false,
}: { landing?: boolean; standalone?: boolean; motionPreview?: boolean }) {
  const { t } = useI18n();
  const directLabels = landing || standalone;
  const [usePngFallback, setUsePngFallback] = useState(false);
  const image = (
    <img src={standalone ? (usePngFallback ? standaloneAnkleStanceImage : standaloneAnkleStanceWebp) : "/assessment-visuals/ankle-mobility-half-kneeling.webp"} alt={t('ankleMobility.illustrationAlt')}
      width={1774} height={887} loading={landing ? 'eager' : 'lazy'} decoding="async" className="h-auto w-full rounded-md"
      onError={standalone && !usePngFallback ? () => setUsePngFallback(true) : undefined} />
  );
  const figure = (
    <figure className="space-y-1">
      <div className={directLabels ? 'relative' : 'relative mb-3'}>
        {image}
        {/* Start just beneath the two floor contacts on the right-hand panel. */}
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full text-calm-700"
          viewBox="0 0 1774 887" fill="none">
          <path d={directLabels ? 'M1162 887 1300 816 M1602 887 1382 816' : 'M1200 880 1300 816 M1535 880 1433 816'}
            stroke="currentColor" strokeWidth={directLabels ? 2 : 1.4}
            strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {!directLabels && (
          <>
            <span aria-hidden="true" className="ankle-art-marker pointer-events-none absolute left-[67.64%] top-full mt-0.5 flex h-4 w-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-calm-700 text-[10px] font-bold leading-none text-white">1</span>
            <span aria-hidden="true" className="ankle-art-marker pointer-events-none absolute left-[86.53%] top-full mt-0.5 flex h-4 w-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-calm-700 text-[10px] font-bold leading-none text-white">2</span>
          </>
        )}
      </div>
      {/* The image alt already names both contacts, so these visual labels are not repeated aloud. */}
      {directLabels ? (
        <div aria-hidden="true" className="grid grid-cols-[minmax(0,51fr)_minmax(0,29fr)_minmax(0,20fr)] items-start gap-x-1 text-[13px] font-bold leading-tight text-calm-700">
          <span className="col-start-2 min-w-0 text-center">{t('ankleMobility.backKneeLabel')}</span>
          <span className="min-w-0 text-center">{t('ankleMobility.frontHeelLabel')}</span>
        </div>
      ) : (
        <div aria-hidden="true" className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold text-calm-700">
          <span>① {t('ankleMobility.backKneeLabel')}</span>
          <span>② {t('ankleMobility.frontHeelLabel')}</span>
        </div>
      )}
      <figcaption className="text-sm leading-5 text-slate-700">{t('ankleMobility.illustrationCaption')}</figcaption>
    </figure>
  );
  return landing && standalone
    ? <ExerciseMotionPreview motion={ankleAssessmentMotion} enabled={motionPreview} exerciseTitle={t('ankleMobility.standaloneTitle')} visualLabel={t('movementArt.motion.assessmentLabel')} description={t('movementArt.motion.assessmentNote')} idleDescription={t('movementArt.motion.assessmentIdleNote')}>{figure}</ExerciseMotionPreview>
    : figure;
}
