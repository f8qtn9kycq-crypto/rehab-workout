import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import ExerciseMotionPreview from './ExerciseMotionPreview';
import { ankleAssessmentMotion, standaloneAnkleStanceWebp } from '../data/ankleAssessmentMotion';
import { useI18n } from '../services/i18n';

export const standaloneAnkleStanceImage = '/assessment-visuals/ankle-mobility-standalone-stance.png';

// Display the right side using the immutable original at the same source
// scale as the 510×610 left canvas (0.72). No redraw or new asset.
const endpointSourceX = 944;
const sourceScale = .72;
const panelSourceWidth = 510 / sourceScale;

export default function AnkleMobilityIllustration({
  landing = false,
  standalone = false,
  motionPreview = false,
}: { landing?: boolean; standalone?: boolean; motionPreview?: boolean }) {
  const { t } = useI18n();
  const directLabels = landing || standalone;
  const [usePngFallback, setUsePngFallback] = useState(false);
  const [sourceUnavailable, setSourceUnavailable] = useState(false);
  const [endpointImage, setEndpointImage] = useState<HTMLImageElement>();
  const endpointReady = !!endpointImage;
  const [endpointFailed, setEndpointFailed] = useState(false);
  const composite = landing && standalone;
  const sourceFailed = () => {
    if (!usePngFallback) setUsePngFallback(true);
    else if (composite) setSourceUnavailable(true);
  };
  const image = (
    <img src={standalone ? (usePngFallback ? standaloneAnkleStanceImage : standaloneAnkleStanceWebp) : "/assessment-visuals/ankle-mobility-half-kneeling.webp"} alt={t('ankleMobility.illustrationAlt')}
      width={1774} height={887} loading={landing ? 'eager' : 'lazy'} decoding="async" className="h-auto w-full rounded-md"
      onLoad={composite ? event => {
        if (event.currentTarget.naturalWidth !== 1774 || event.currentTarget.naturalHeight !== 887) sourceFailed();
      } : undefined}
      onError={standalone && (!usePngFallback || composite) ? sourceFailed : undefined} />
  );
  const figure = sourceUnavailable && composite ? (
    <figure className="space-y-2 text-center">
      <p role="status" className="text-sm text-slate-700">{t('movementArt.motion.assessmentArtUnavailable')}</p>
      <Link to="#ankle-method" className="focus-ring inline-flex min-h-11 items-center rounded-md font-semibold text-calm-800 underline underline-offset-4">{t('movementArt.motion.assessmentWrittenSteps')}</Link>
    </figure>
  ) : (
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
      {composite && motionPreview && (endpointFailed || usePngFallback) && <p role="status" className="text-center text-xs text-slate-600">{t('movementArt.motion.unavailable')}</p>}
    </figure>
  );
  if (!composite) return figure;

  const compose = (canvas: ReactNode) => (
    <figure data-ankle-motion-composite className="space-y-1">
      <div className="grid grid-cols-2 items-start gap-2">
        <div className="min-w-0">
          <div className="w-full" style={{ aspectRatio: '510 / 610' }}>{canvas}</div>
          <p data-ankle-preparation-label className="text-center text-[13px] font-bold leading-tight text-calm-800">{t('movementArt.motion.assessmentPreparationLabel')}</p>
        </div>
        <div className="min-w-0">
          <div data-ankle-endpoint-crop className="relative w-full overflow-hidden rounded-lg" style={{ aspectRatio: '510 / 610' }}>
            <img data-ankle-endpoint-image src={motionPreview || endpointReady || endpointFailed ? standaloneAnkleStanceWebp : undefined}
              width={1774} height={887} alt={t('movementArt.motion.assessmentEndpointAlt')}
              decoding="async" className="absolute top-0 h-auto max-w-none"
              style={{ width: (1774 / panelSourceWidth * 100) + '%', left: (-endpointSourceX / panelSourceWidth * 100) + '%' }}
              onLoad={async event => {
                const source = event.currentTarget;
                try {
                  if (source.naturalWidth !== 1774 || source.naturalHeight !== 887) throw new Error('Unexpected assessment art dimensions');
                  await source.decode();
                  if (source.isConnected && source.complete
                    && source.currentSrc === new URL(standaloneAnkleStanceWebp, document.baseURI).href
                    && source.naturalWidth === 1774 && source.naturalHeight === 887) setEndpointImage(source);
                } catch {
                  if (source.isConnected) { setEndpointImage(undefined); setEndpointFailed(true); }
                }
              }}
              onError={() => { setEndpointImage(undefined); setEndpointFailed(true); }} />
          </div>
          <p data-ankle-endpoint-label className="text-center text-[13px] font-bold leading-tight text-calm-800">{t('movementArt.motion.assessmentEndpointLabel')}</p>
        </div>
      </div>
    </figure>
  );
  return (
    <ExerciseMotionPreview motion={ankleAssessmentMotion}
      enabled={motionPreview && endpointReady && !endpointFailed && !usePngFallback && !sourceUnavailable}
      exerciseTitle={t('ankleMobility.standaloneTitle')}
      visualLabel={t('movementArt.motion.assessmentLabel')}
      description={t('movementArt.motion.assessmentNote')}
      idleDescription={t('movementArt.motion.assessmentIdleNote')}
      decodedSourceImage={endpointImage}
      composeFigure={compose}>{figure}</ExerciseMotionPreview>
  );
}
