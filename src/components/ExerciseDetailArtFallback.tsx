import { useState } from 'react';
import { useI18n } from '../services/i18n';

type ExerciseWithDetailFallback = 'shoulder-neck-chin-tuck' | 'hip-sit-to-stand';

export default function ExerciseDetailArtFallback({ id }: { id: ExerciseWithDetailFallback }) {
  return <ExerciseDetailStaticArt key={id} src={`/exercise-visuals/detail/${id}/fallback.webp`} chinLabels={id === 'shoulder-neck-chin-tuck'} />;
}

export function ExerciseDetailStaticArt({ src, chinLabels = false }: { src: string; chinLabels?: boolean }) {
  const { t } = useI18n();
  const [failed, setFailed] = useState(false);

  if (failed) return (
    <div className="space-y-1 rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
      <p role="status">{t('movementArt.detailImageUnavailable')}</p>
      <a href="#steps" className="focus-ring inline-flex min-h-11 items-center underline">{t('detail.sectionSteps')}</a>
    </div>
  );

  return (
    <span className="block w-full">
      <span aria-hidden="true" className="block aspect-[40/23] w-full overflow-hidden bg-white">
        <img
          src={src}
          alt=""
          width={320}
          height={184}
          loading="eager"
          decoding="async"
          onError={() => setFailed(true)}
          className="h-full w-full object-contain"
        />
      </span>
      {chinLabels && <span className="grid grid-cols-2 gap-1 text-center text-xs text-slate-600">
        <span>{t('movementArt.chin.start')}</span>
        <span>{t('movementArt.chin.finish')}</span>
      </span>}
    </span>
  );
}
