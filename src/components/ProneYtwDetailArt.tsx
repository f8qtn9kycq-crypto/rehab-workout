import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../services/i18n';

export const PRONE_YTW_DETAIL_ART_ID = 'catalog-prone-ytw';
const frames = ['y', 't', 'w'] as const;
const sidePhases = ['start', 'lift'] as const;
const assetRoot = `/exercise-visuals/detail/${PRONE_YTW_DETAIL_ART_ID}`;

export default function ProneYtwDetailArt() {
  const { t } = useI18n();
  const [frame, setFrame] = useState<(typeof frames)[number]>('y');
  const [unavailable, setUnavailable] = useState(false);
  const [sideUnavailable, setSideUnavailable] = useState(false);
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
    <>
      <figure ref={host} aria-label={t('movementArt.ytw.group')} data-ytw-art className="space-y-2">
        <img
          key={frame}
          src={`${assetRoot}/${frame}.webp`}
          alt={t(`movementArt.ytw.${frame}`)}
          width={1024}
          height={512}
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
              aria-label={t(`movementArt.ytw.${item}`)}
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
      <figure data-ytw-side className="mt-3 rounded-md border border-slate-200 p-2">
        <figcaption className="text-sm font-semibold text-slate-700">{t('movementArt.ytw.sideTitle')}</figcaption>
        {sideUnavailable ? (
          <p className="mt-1 text-sm text-slate-600" data-ytw-side-fallback>{t('movementArt.ytw.sideFallback')}</p>
        ) : (
          <div className="mt-1 grid gap-2 sm:grid-cols-2">
            {sidePhases.map((phase) => (
              <div key={phase} className="min-w-0 text-center">
                <img
                  src={`${assetRoot}/side-${phase}.webp`}
                  alt={t(`movementArt.ytw.side.${phase}.alt`)}
                  width={640}
                  height={184}
                  decoding="async"
                  loading="lazy"
                  className="block h-auto w-full rounded bg-slate-50"
                  onError={() => setSideUnavailable(true)}
                />
                <span aria-hidden="true" className="text-xs font-medium text-slate-700">{t(`movementArt.ytw.side.${phase}.label`)}</span>
              </div>
            ))}
          </div>
        )}
      </figure>
    </>
  );
}
