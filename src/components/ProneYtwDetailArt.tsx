import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../services/i18n';

export const PRONE_YTW_DETAIL_ART_ID = 'catalog-prone-ytw';
const frames = ['y', 't', 'w'] as const;
const assetRoot = `/exercise-visuals/detail/${PRONE_YTW_DETAIL_ART_ID}`;

export const proneYtwArtwork = (frame: (typeof frames)[number]) => `${assetRoot}/${frame}.webp`;

export default function ProneYtwDetailArt() {
  const { t } = useI18n();
  const [frame, setFrame] = useState<(typeof frames)[number]>('y');
  const [unavailable, setUnavailable] = useState(false);
  const host = useRef<HTMLElement>(null);
  const fallback = useRef<HTMLAnchorElement>(null);
  const restoreFocus = useRef(false);

  useEffect(() => {
    if (unavailable && restoreFocus.current) fallback.current?.focus({ preventScroll: true });
  }, [unavailable]);

  if (unavailable) {
    return <a ref={fallback} href="#steps" className="focus-ring block rounded-md p-2 text-sm font-semibold underline" data-ytw-fallback>{t('movementArt.ytw.fallback')}</a>;
  }

  return (
      <figure ref={host} aria-label={t('movementArt.ytw.group')} data-ytw-art className="space-y-2">
        <img
          key={frame}
          src={proneYtwArtwork(frame)}
          alt={t(`movementArt.ytw.${frame}`)}
          width={1774}
          height={887}
          decoding="async"
          className="block aspect-[2/1] h-auto w-full rounded-md object-contain"
          onError={() => {
            restoreFocus.current = host.current?.contains(document.activeElement) ?? false;
            setUnavailable(true);
          }}
        />
        <div className="grid grid-cols-3 gap-2">
          {frames.map((item) => (
            <button
              key={item}
              type="button"
              aria-label={t(`movementArt.ytw.select.${item}`)}
              aria-pressed={frame === item}
              onClick={() => setFrame(item)}
              className={`focus-ring min-h-11 rounded-md border px-2 py-2 text-sm font-bold ${frame === item
                ? 'border-calm-700 bg-calm-700 text-white'
                : 'border-slate-200 bg-white text-slate-800'}`}
            >
              {item.toUpperCase()}
            </button>
          ))}
        </div>
      </figure>
  );
}
