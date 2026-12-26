import { useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { getMovementArt, hasMovementArt, type MovementArt } from '../data/movementArtRegistry';
import { useI18n } from '../services/i18n';
import { getSharedFrozenExerciseWebp } from '../data/frozenExerciseWebp';
import { wallSquatMainArt, wallSquatResponsiveSrcSet, wallSquatCatalogSizes, wallSquatDetailSizes, isWallSquatDerivative } from '../data/wallSquatResponsiveArt';

const heldPositions = new Set([
  'neck-isometric', 'neck-heat-relax', 'neck-wall-posture', 'pec-doorway-stretch',
  'knee-rice-care', 'ankle-gastrocnemius-stretch', 'ankle-soleus-stretch',
]);

const motionPhases: Record<string, string> = {
  'shoulder-scapular-squeeze': 'scapular',
  'hip-clamshell': 'clam',
  'shoulder-neck-chin-tuck': 'chin',
  'shoulder-neck-thoracic-extension-chair': 'thoracic',
  'shoulder-neck-serratus-wall-push': 'serratus',
  'ankle-circles': 'circle',
  'ankle-alphabet': 'alphabet',
  'ankle-band-inversion-eversion': 'band',
  'ankle-seated-soleus-raise': 'heel',
};

export function hasWorkoutMovementArt(id: string | undefined): id is string {
  return hasMovementArt(id);
}

type WebpArt = { src: string; surface: 'catalog' | 'detail' };
type FrozenWebpArt = { src: string; surface: WebpArt['surface'] | 'shared' };

function WebpMovementImage({ src, surface, loading }: WebpArt & { loading: 'eager' | 'lazy' }) {
  const [failed, setFailed] = useState(false);
  const { t } = useI18n();

  if (failed) {
    return (
      <span data-caption-webp-fallback={surface} className="flex aspect-[40/23] w-full flex-col items-center justify-center bg-white px-2 text-center text-sm text-slate-600">
        <span role="status">{t(surface === 'detail' ? 'movementArt.detailImageUnavailable' : 'movementArt.catalogImageUnavailable')}</span>
        {surface === 'detail' && <a href="#steps" className="focus-ring inline-flex min-h-11 min-w-11 items-center justify-center px-2 underline">{t('detail.sectionSteps')}</a>}
      </span>
    );
  }

  return (
    <span aria-hidden="true" className="block aspect-[40/23] w-full overflow-hidden bg-white">
      <img src={src} alt="" width={320} height={184} loading={loading} decoding="async"
        className="h-full w-full object-contain" onError={() => setFailed(true)} />
    </span>
  );
}

const subscribeToImageMount = () => () => {};
const getMountedImageSnapshot = () => false;
const getServerImageSnapshot = () => true;

// Geometry measured on the original, approved two-panel WebPs. Keep these
// cues dormant when an exercise is displaying different or fallback artwork.
const heelLiftCues = {
  'ankle-calf-raise': { width: 1654, height: 951, x: 1397, y: 785 },
  'ankle-seated-soleus-raise': { width: 1654, height: 951, x: 1184, y: 809 },
  'knee-calf-raise': { width: 1655, height: 950, x: 967, y: 773 },
} as const;
type HeelLiftCue = typeof heelLiftCues[keyof typeof heelLiftCues];

const circleDirectionArt = '/exercise-visuals/detail/ankle-circles/breathing-style-v2.webp';

function FrozenMovementPicture({ art, src, surface, loading, showCircleDirections, heelLiftCue }: FrozenWebpArt & {
  art: MovementArt; loading: 'eager' | 'lazy'; showCircleDirections: boolean; heelLiftCue?: HeelLiftCue;
}) {
  const [directionArtLoaded, setDirectionArtLoaded] = useState(false);
  const [cueImageLoaded, setCueImageLoaded] = useState(false);
  const [failed, setFailed] = useState<'webp' | 'png'>();
  const [responsiveFailed, setResponsiveFailed] = useState(false);
  const responsive = src === wallSquatMainArt && !responsiveFailed;
  const [mounted, setMounted] = useState(false);
  const isStaticRender = useSyncExternalStore(subscribeToImageMount, getMountedImageSnapshot, getServerImageSnapshot);
  // WebKit can fetch img.src on a detached node. Arm the fallback only after
  // the picture and source are connected; static HTML already has this order.
  useLayoutEffect(() => setMounted(true), []);
  const { t } = useI18n();

  if (failed === 'png') {
    return (
      <span data-frozen-art-fallback={surface} className="flex aspect-[40/23] w-full flex-col items-center justify-center bg-white px-2 text-center text-sm text-slate-600">
        <span role="status">{t(surface === 'detail' ? 'movementArt.detailImageUnavailable' : 'movementArt.catalogImageUnavailable')}</span>
        {surface === 'detail' && <a href="#steps" className="focus-ring inline-flex min-h-11 min-w-11 items-center justify-center px-2 underline">{t('detail.sectionSteps')}</a>}
      </span>
    );
  }

  return (<>
    <span aria-hidden="true" className={`block aspect-[40/23] w-full overflow-hidden bg-white${heelLiftCue ? ' relative' : ''}`}>
      <picture data-frozen-art-picture={surface}>
        {failed !== 'webp' && <source type="image/webp" srcSet={responsive ? wallSquatResponsiveSrcSet(wallSquatMainArt) : src} sizes={responsive ? (surface === 'catalog' ? wallSquatCatalogSizes : wallSquatDetailSizes) : undefined} />}
        <img src={mounted || isStaticRender ? art.src : undefined} alt="" width={art.width} height={art.height} loading={loading} decoding="async"
          className="h-full w-full object-contain"
          onLoad={showCircleDirections || heelLiftCue ? ({ currentTarget: img }) => {
            if (!img.currentSrc) return;
            const selected = new URL(img.currentSrc);
            if (showCircleDirections) setDirectionArtLoaded(selected.origin === img.ownerDocument.location.origin && selected.pathname === circleDirectionArt);
            if (heelLiftCue) setCueImageLoaded(selected.origin === img.ownerDocument.location.origin &&
              selected.pathname === src && img.naturalWidth === heelLiftCue.width &&
              img.naturalHeight === heelLiftCue.height);
          } : undefined}
          onError={event => {
            const { currentSrc, src: originalSrc } = event.currentTarget;
            if (responsive && isWallSquatDerivative(wallSquatMainArt, currentSrc, event.currentTarget.ownerDocument.location.origin)) {
              setResponsiveFailed(true);
              return;
            }
            setFailed(failed === 'webp' || currentSrc === originalSrc ? 'png' : 'webp');
          }} />
      </picture>
      {heelLiftCue && cueImageLoaded && !failed && (
        <svg aria-hidden="true" focusable="false" data-heel-lift-cue=""
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox={`0 0 ${heelLiftCue.width} ${heelLiftCue.height}`} preserveAspectRatio="xMidYMid meet">
          <path d={`M${heelLiftCue.x} ${heelLiftCue.y + 49}V${heelLiftCue.y}m-13 14 13 -14 13 14`}
            fill="none" stroke="#40766b" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
    {showCircleDirections && directionArtLoaded && !failed && (
      <span data-circle-direction-caption="" className="block text-center text-sm font-semibold text-slate-700">
        {t('movementArt.circle.directions')}
      </span>
    )}
  </>);
}

export default function WorkoutMovementArt({ id, loading = 'lazy', webp, frozenWebp }: { id: string; loading?: 'eager' | 'lazy'; webp?: WebpArt; frozenWebp?: FrozenWebpArt }) {
  const { t } = useI18n();
  const art = getMovementArt(id);
  if (!art) return null;
  const shared = !webp && !frozenWebp ? getSharedFrozenExerciseWebp(id) : undefined;
  const displayed: FrozenWebpArt | undefined = frozenWebp ?? (shared ? { src: shared, surface: 'shared' } : undefined);
  const showCircleDirections = id === 'ankle-circles' && displayed?.src === circleDirectionArt;
  const isHeelLift = Object.hasOwn(heelLiftCues, id);
  const heelLiftCue = isHeelLift && displayed?.src === `/exercise-visuals/detail/${id}/breathing-style-v2.webp`
    ? heelLiftCues[id as keyof typeof heelLiftCues]
    : undefined;

  return <span className="block w-full" data-caption-webp={webp?.surface}>
    {displayed ? <FrozenMovementPicture key={id === 'ankle-circles' || isHeelLift ? `${id}:${displayed.src}` : id} art={art} {...displayed}
      loading={loading} showCircleDirections={showCircleDirections} heelLiftCue={heelLiftCue} /> : webp ? <WebpMovementImage key={webp.src} {...webp} loading={loading} /> : <span aria-hidden="true" className="block aspect-[40/23] w-full overflow-hidden bg-white">
      <img
        src={art.src}
        alt=""
        width={art.width}
        height={art.height}
        loading={loading}
        decoding="async"
        className="h-full w-full object-contain"
      />
    </span>}
    {motionPhases[id] && <span className="grid grid-cols-2 gap-1 text-center text-xs text-slate-600">
      <span>{t(`movementArt.${motionPhases[id]}.start`)}</span>
      <span>{t(`movementArt.${motionPhases[id]}.finish`)}</span>
    </span>}
    {heldPositions.has(id) && <span className="block text-center text-xs text-slate-600">
      {t('movementArt.hold')}
    </span>}
  </span>;
}
