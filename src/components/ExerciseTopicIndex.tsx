import { CalendarCheck, Dumbbell, Search, Star, Wind } from 'lucide-react';
import { type PointerEvent, type RefObject, useEffect, useId, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import bodyMapGeometry from '../data/bodyMapGeometry.json';
import { useI18n } from '../services/i18n';

const shortcuts = [
  { id: 'breath', to: '/breathing/index.html', externalPage: true, Icon: Wind },
  { id: 'strength', to: '/exercises?mode=all&bodyArea=all&purpose=strength', externalPage: false, Icon: Dumbbell },
] as const;

// Three preview sizes in the same original 1024 × 1536 art space.
const mapSizes = {
  a: { scale: 0.2988, height: 402 },
  b: { scale: 0.312, height: 420 },
  c: { scale: 0.324, height: 437 },
} as const;

const maxCGrowth = 87;

function useExtraMapHeight(enabled: boolean, topicRef: RefObject<HTMLElement | null>) {
  const [extra, setExtra] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const topics = topicRef.current;
    const page = topics?.parentElement;
    const title = page?.querySelector('h1');
    const shortcutsRow = topics?.querySelector('[data-testid="exercise-topic-shortcuts"]');
    const utilityRow = topics?.querySelector('[data-testid="exercise-topic-utilities"]');
    if (!page || !title || !shortcutsRow || !utilityRow) return;
    const viewport = window.visualViewport;
    const bottomNav = document.querySelector('.mobile-bottom-nav');
    const update = () => {
      if (bottomNav && window.innerWidth <= 768) {
        page.style.setProperty('--exercise-topic-nav-offset', `${bottomNav.getBoundingClientRect().height}px`);
      } else {
        page.style.removeProperty('--exercise-topic-nav-offset');
      }
      const screen = viewport?.height ?? window.innerHeight;
      const visibleTop = Math.min(screen, bottomNav?.getBoundingClientRect().top ?? screen);
      const baseBottom = title.getBoundingClientRect().bottom + window.scrollY
        + shortcutsRow.getBoundingClientRect().height + mapSizes.c.height + utilityRow.getBoundingClientRect().height
        + 12; // Minimum 4px gaps between the four page rows, before distributing spare space.
      // On short safe-area screens, reserve room for the utility row before
      // growing the illustration. Keep the 44px targets unchanged.
      const hasBottomInset = bottomNav && Number.parseFloat(getComputedStyle(bottomNav).paddingBottom) > 0;
      const available = Math.floor(visibleTop - baseBottom - (hasBottomInset ? 24 : 8));
      const minimum = hasBottomInset ? -88 : 0;
      setExtra(window.innerWidth <= 768 && (viewport?.scale ?? 1) === 1
        ? Math.max(minimum, Math.min(maxCGrowth, available)) : 0);
    };
    update();
    const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(update);
    [title, shortcutsRow, utilityRow].forEach(row => resize?.observe(row));
    if (bottomNav) resize?.observe(bottomNav);
    window.addEventListener('resize', update);
    viewport?.addEventListener('resize', update);
    return () => {
      page.style.removeProperty('--exercise-topic-nav-offset');
      resize?.disconnect();
      window.removeEventListener('resize', update);
      viewport?.removeEventListener('resize', update);
    };
  }, [enabled, topicRef]);
  return enabled ? extra : 0;
}

// Reuse closed interior contours in the original app ink path. The first move
// identifies each contour without copying, redrawing, or editing that shared asset.
const originalContours = bodyMapGeometry.ink.match(/M[^M]+/g) ?? [];
const bodyPaint = [
  { part: 'hair', fill: '#433930', starts: ['M492 85'] },
  { part: 'shirt', fill: '#96a796', starts: ['M434 309'] },
  { part: 'shorts', fill: '#526771', starts: ['M621 730'] },
  { part: 'socks', fill: '#85998d', starts: ['M389 1312', 'M623 1312'] },
  { part: 'shoes', fill: '#f4eee3', starts: ['M354 1335', 'M653 1335'] },
  { part: 'soles', fill: '#fffaf1', starts: ['M590 1370', 'M423 1372'] },
].flatMap(({ part, fill, starts }) =>
  starts.flatMap(start => {
    const contour = originalContours.find(path => path.startsWith(`${start}L`));
    return contour ? [{ start, part, fill, contour }] : [];
  }),
);

// Navigation markers only: existing front joint centers, neck junction, trunk and lower leg.
// Offset the knee and calf labels to keep their 44px touch rows separate.
// One link per region; no soreness selection, scales, or storage are attached.
const regions = [
  { id: 'shoulderNeck', side: 'right', x: 581, y: 319, to: '/exercises?mode=all&bodyArea=shoulder_neck' },
  { id: 'shoulder', side: 'left', x: 350, y: 393, to: '/exercises?mode=all&bodyArea=shoulder' },
  { id: 'core', side: 'right', x: 512, y: 665, to: '/exercises?mode=all&bodyArea=all&purpose=strength&group=core' },
  { id: 'hip', side: 'left', x: 419, y: 797, to: '/exercises?mode=all&bodyArea=hip' },
  { id: 'knee', side: 'right', x: 602, y: 1039, labelOffset: -15, to: '/exercises?mode=all&bodyArea=knee' },
  { id: 'calf', side: 'right', x: 615, y: 1157, labelOffset: 14, to: '/calf-self-massage-guide.html' },
  { id: 'ankle', side: 'left', x: 390, y: 1290, to: '/exercises?mode=all&bodyArea=ankle' },
];
const shortcutClass = 'exercise-topic-action flex h-full min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg border border-[#d7ddd0] bg-[#fffdf9] px-3 py-1.5 text-center text-sm font-bold leading-tight text-[#214d45]';
const utilityClass = 'exercise-topic-action flex min-h-11 min-w-0 items-center justify-center gap-1 rounded-md px-1 text-center text-sm font-semibold text-[#214d45] underline underline-offset-4';

// Touch browsers can delay :active until release. Mirror contact without intercepting
// scrolling or navigation, and clear immediately when a gesture is cancelled.
function setTouchFeedback(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== 'touch' || !event.isPrimary) return;
  const target = event.target;
  if (!(target instanceof Element)) return;
  const action = target.closest('.exercise-topic-action, .exercise-topic-map-action');
  if (!action || !event.currentTarget.contains(action)) return;
  action.toggleAttribute('data-touch-pressed', event.type === 'pointerdown');
}

export default function ExerciseTopicIndex({ searchLinkRef }: { searchLinkRef?: RefObject<HTMLAnchorElement | null> }) {
  const { t } = useI18n();
  const artId = `exercise-topic-art-${useId().replace(/:/g, '')}`;
  const [search] = useSearchParams();
  const requestedSize = search.get('size');
  const searchView = new URLSearchParams({ mode: 'all', bodyArea: 'all', view: 'search' });
  if (requestedSize === 'a' || requestedSize === 'b' || requestedSize === 'c') searchView.set('size', requestedSize);
  const size = requestedSize === 'a' || requestedSize === 'b' ? requestedSize : 'c';
  const topicRef = useRef<HTMLElement>(null);
  const extraHeight = useExtraMapHeight(size === 'c', topicRef);
  const { scale: baseScale, height: baseHeight } = mapSizes[size];
  const scale = baseScale * (1 + 0.2 * extraHeight / maxCGrowth);
  const height = baseHeight + extraHeight;
  const pins = regions.map(region => {
    const offsetX = (region.x - 512) * scale;
    const y = 1 + (region.y - 76) * scale;
    // Clear the fingertips with the hip label while leaving the anatomical pin fixed.
    return { ...region, offsetX, y, labelY: y + (region.id === 'hip' ? Math.round(22 + 115 * scale) : region.labelOffset ?? 0) };
  });
  return (
    <section ref={topicRef} className="exercise-topic-layout max-w-md" aria-labelledby="library-topics-title"
      onPointerDown={setTouchFeedback} onPointerUp={setTouchFeedback} onPointerCancel={setTouchFeedback} onLostPointerCapture={setTouchFeedback}>
      <h2 id="library-topics-title" className="sr-only">{t('libraryTopics.title')}</h2>
      <ul className="mx-auto grid w-max max-w-full grid-cols-2 gap-2" data-testid="exercise-topic-shortcuts">
        {shortcuts.map(({ id, to, externalPage, Icon }) => {
          const content = <><Icon size={18} className="shrink-0" aria-hidden="true" /><span>{t(`libraryTopics.${id}`)}</span></>;
          return (
            <li className="min-w-0" key={id}>
              {externalPage ? <a href={to} className={shortcutClass}>{content}</a>
                : <Link to={to} className={shortcutClass}>{content}</Link>}
            </li>
          );
        })}
      </ul>

      <section className={`relative ${extraHeight > 0 ? '-mx-1' : 'px-2'}`} aria-labelledby="exercise-map-title">
        <h3 id="exercise-map-title" className="absolute z-10 left-2 top-1 max-w-[31%] text-sm font-bold leading-tight text-[#584337]">{t('libraryTopics.bodyMap')}</h3>
        <div className="relative mx-auto max-w-[328px]" style={{ height }} data-testid="exercise-topic-map" data-map-size={size}>
          <div aria-hidden="true" data-testid="exercise-topic-backdrop"
            className="pointer-events-none absolute inset-y-0 left-1/2 w-[78%] -translate-x-1/2 bg-[radial-gradient(ellipse_at_center,#fbf3e5_32%,#fbf7ef_60%,transparent_75%)]" />
          {/* Keep the drawing in a centered pixel space, independent of the width available to the labels. */}
          <svg viewBox={`0 0 280 ${height}`} preserveAspectRatio="xMidYMid meet" className="pointer-events-none absolute inset-y-0 left-1/2 h-full w-[280px] -translate-x-1/2" aria-hidden="true" focusable="false">
            <g transform={`translate(140 1) scale(${scale}) translate(-512 -76)`}>
              <path id={artId} data-testid="exercise-topic-existing-body-art" d={bodyMapGeometry.silhouette} fill="#e4b393" />
              <defs><clipPath id={`${artId}-clip`}><use href={`#${artId}`} /></clipPath></defs>
              <g clipPath={`url(#${artId}-clip)`}>
                {bodyPaint.map(({ start, part, fill, contour }) => <path key={start} data-body-paint={part} d={contour} fill={fill} />)}
              </g>
              <path d={bodyMapGeometry.ink} fill="#24332c" fillRule="evenodd" />
            </g>
          </svg>
          <ul>
            {pins.map(({ id, side, offsetX, y, labelY, to }) => (
              <li key={id}>
                <Link
                  to={to}
                  reloadDocument={id === 'calf'}
                  className={`exercise-topic-map-action absolute flex min-h-11 -translate-y-1/2 items-center rounded-md ${side === 'left' ? 'left-0' : 'flex-row-reverse'} ${id === 'core' ? '-right-2 [--map-shift:8px] min-[350px]:-right-3 min-[350px]:[--map-shift:12px]' : side === 'right' ? 'right-0' : ''}`}
                  style={{ top: labelY, width: `calc(50% + ${side === 'left' ? offsetX : -offsetX}px + 4.5px + var(--map-shift, 0px))` }}
                >
                  <span data-map-label className="inline-flex min-h-11 min-w-[3rem] max-w-[5rem] shrink-0 items-center justify-center rounded-lg border border-[#d7ddd0] bg-[#fffdf9] px-1.5 text-center text-sm font-bold leading-tight text-[#214d45]">{t(`libraryTopics.${id}`)}</span>
                  {/* Share the flex layout with the real label, so translated text never leaves a gap. */}
                  <svg aria-hidden="true" focusable="false" viewBox="0 0 100 44" preserveAspectRatio="none"
                    className={`pointer-events-none h-11 min-w-0 flex-1 ${id === 'hip' ? 'overflow-visible' : ''} ${side === 'left' ? 'mr-[4.5px]' : 'ml-[4.5px]'}`}>
                    <path data-map-connector d={side === 'left' ? `M0 22H${id === 'hip' ? 30 : 72}L100 ${22 + y - labelY}` : `M100 22H28L0 ${22 + y - labelY}`} fill="none" stroke="#58765f" strokeWidth="1.5" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
                  </svg>
                  {id === 'hip' && <span data-map-hip-hit aria-hidden="true" className="absolute right-[4.5px] size-11 -translate-y-1/2 translate-x-1/2" style={{ top: 22 + y - labelY }} />}
                  <span data-map-pin aria-hidden="true" className={`absolute size-[9px] -translate-y-1/2 rounded-full border border-[#faf6ee] bg-[#214d45] ${side === 'left' ? 'right-0' : 'left-0'}`} style={{ top: 22 + y - labelY }} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className="exercise-topic-utilities grid grid-cols-3 gap-1" data-testid="exercise-topic-utilities">
        <Link to="/exercises?mode=recommended" className={utilityClass}><CalendarCheck size={15} className="shrink-0" aria-hidden="true" /><span>{t('libraryTopics.todayShort')}</span></Link>
        <Link ref={searchLinkRef} to={`/exercises?${searchView}`} className={utilityClass}><Search size={15} className="shrink-0" aria-hidden="true" /><span>{t('libraryTopics.searchShort')}</span></Link>
        <Link to="/exercises?mode=all&bodyArea=all&favorites=1" className={utilityClass}><Star size={15} className="shrink-0" aria-hidden="true" /><span>{t('libraryTopics.favoritesShort')}</span></Link>
      </div>
    </section>
  );
}
