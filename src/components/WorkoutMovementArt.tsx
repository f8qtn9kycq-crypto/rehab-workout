import { useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { getMovementArt, hasMovementArt, type MovementArt } from '../data/movementArtRegistry';
import { useI18n } from '../services/i18n';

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

function WebpMovementImage({ src, fallbackSrc, surface, loading }: WebpArt & { fallbackSrc?: string; loading: 'eager' | 'lazy' }) {
  const [attempt, setAttempt] = useState<'primary' | 'original' | 'unavailable'>('primary');
  const { t } = useI18n();

  if (attempt === 'unavailable') {
    return (
      <span data-caption-webp-fallback={surface} className="flex aspect-[40/23] w-full flex-col items-center justify-center bg-white px-2 text-center text-sm text-slate-600">
        <span role="status">{t(surface === 'detail' ? 'movementArt.detailImageUnavailable' : 'movementArt.catalogImageUnavailable')}</span>
        {surface === 'detail' && <a href="#steps" className="focus-ring inline-flex min-h-11 min-w-11 items-center justify-center px-2 underline">{t('detail.sectionSteps')}</a>}
      </span>
    );
  }

  const showingOriginal = attempt === 'original';
  const imageSrc = showingOriginal ? fallbackSrc : src;
  return (
    <span aria-hidden="true" className="block aspect-[40/23] w-full overflow-hidden bg-white">
      <img key={imageSrc} src={imageSrc} alt="" width={320} height={184} loading={loading} decoding="async"
        className="h-full w-full object-contain"
        onError={() => setAttempt(!showingOriginal && fallbackSrc && fallbackSrc !== src ? 'original' : 'unavailable')} />
    </span>
  );
}

const subscribeToImageMount = () => () => {};
const getMountedImageSnapshot = () => false;
const getServerImageSnapshot = () => true;

function FrozenMovementPicture({ art, src, surface, loading }: WebpArt & { art: MovementArt; loading: 'eager' | 'lazy' }) {
  const [failed, setFailed] = useState<'webp' | 'png'>();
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

  return (
    <span aria-hidden="true" className="block aspect-[40/23] w-full overflow-hidden bg-white">
      <picture data-frozen-art-picture={surface}>
        {failed !== 'webp' && <source type="image/webp" srcSet={src} />}
        <img src={mounted || isStaticRender ? art.src : undefined} alt="" width={art.width} height={art.height} loading={loading} decoding="async"
          className="h-full w-full object-contain"
          onError={event => {
            const { currentSrc, src: originalSrc } = event.currentTarget;
            setFailed(failed === 'webp' || currentSrc === originalSrc ? 'png' : 'webp');
          }} />
      </picture>
    </span>
  );
}

export default function WorkoutMovementArt({ id, loading = 'lazy', webp, frozenWebp }: { id: string; loading?: 'eager' | 'lazy'; webp?: WebpArt; frozenWebp?: WebpArt }) {
  const { t } = useI18n();
  const art = getMovementArt(id);
  if (!art) return null;

  // Clamshell's previous library/search/detail image is the first error fallback.
  const clamshellFallback = id === 'hip-clamshell' ? '/exercise-visuals/detail/hip-clamshell/legacy.webp' : undefined;

  return <span className="block w-full" data-caption-webp={webp?.surface}>
    {frozenWebp ? <FrozenMovementPicture key={id} art={art} {...frozenWebp} loading={loading} /> : webp ? <WebpMovementImage key={webp.src} {...webp} fallbackSrc={clamshellFallback} loading={loading} /> : <span aria-hidden="true" className="block aspect-[40/23] w-full overflow-hidden bg-white">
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
