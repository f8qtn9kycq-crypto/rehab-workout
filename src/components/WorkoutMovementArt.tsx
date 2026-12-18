import { useState } from 'react';
import { getMovementArt, hasMovementArt } from '../data/movementArtRegistry';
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

export default function WorkoutMovementArt({ id, loading = 'lazy', webp }: { id: string; loading?: 'eager' | 'lazy'; webp?: WebpArt }) {
  const { t } = useI18n();
  const art = getMovementArt(id);
  if (!art) return null;

  return <span className="block w-full" data-caption-webp={webp?.surface}>
    {webp ? <WebpMovementImage key={webp.src} {...webp} loading={loading} /> : <span aria-hidden="true" className="block aspect-[40/23] w-full overflow-hidden bg-white">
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
