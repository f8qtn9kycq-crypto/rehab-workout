import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { ExerciseMotion } from '../data/exerciseMotion';
import { createExerciseMotionRenderer, motionFrameCount, motionFrameInterval, type PreparedMotionRenderer } from '../utils/exerciseMotionRenderer';
import { useI18n } from '../services/i18n';

type Mode = 'idle' | 'loading' | 'playing' | 'held' | 'fallback' | 'reduced' | 'failed';

// A single short visual example, not a training timer. Motion that cannot fit
// into this window must retain its static art until it has an accessible stop
// mechanism; never speed up the approved motion to fit the budget.
const maxAutoMotionMs = 5000;
const maxPreparationMs = 8000;

function isFigureOnscreen(figure: HTMLElement | null) {
  if (!figure) return false;
  const rect = figure.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.right > 0
    && rect.top < window.innerHeight && rect.left < window.innerWidth;
}

type Props = {
  motion: ExerciseMotion;
  exerciseTitle: string;
  children: ReactNode;
  // For a future tabbed surface: disable while that surface is hidden.
  // A true -> false -> true transition is a deliberate new entry.
  enabled?: boolean;
};

export default function ExerciseMotionPreview({ motion, exerciseTitle, children, enabled = true }: Props) {
  const { t } = useI18n();
  const descriptionId = useId();
  const figureRef = useRef<HTMLDivElement>(null);
  const originalRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<Mode>('idle');
  const active = enabled && (mode === 'playing' || mode === 'held');
  const frameCount = 'frameCount' in motion ? motion.frameCount : motionFrameCount;
  const frameInterval = 'frameInterval' in motion ? motion.frameInterval : motionFrameInterval;

  useEffect(() => {
    setMode('idle');
    const figure = figureRef.current;
    const canvas = canvasRef.current;
    if (!enabled || !figure || !canvas) return;

    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const controller = new AbortController();
    let disposed = false;
    let started = false;
    let finished = false;
    let canStart = false;
    let image: HTMLImageElement | null = null;
    let clock: number | undefined;
    let limit: number | undefined;
    let initialCheck: number | undefined;
    let observer: IntersectionObserver | undefined;
    const valid = () => !disposed && !finished && !controller.signal.aborted;
    const canAnimate = () => !document.hidden && !preference.matches && isFigureOnscreen(figure);

    function stopWork() {
      window.clearInterval(clock);
      window.clearTimeout(limit);
      if (image) {
        image.onload = null;
        image.onerror = null;
        image.removeAttribute('src');
      }
      controller.abort();
    }

    function finish(next: Mode) {
      if (disposed) return;
      finished = true;
      stopWork();
      setMode(next);
    }

    function fail() { if (valid()) finish('failed'); }
    function stopIfHidden() {
      if (started && valid() && !canAnimate()) finish(preference.matches ? 'reduced' : 'fallback');
    }

    async function prepare(illustration: HTMLImageElement) {
      try {
        const renderer = await createExerciseMotionRenderer(canvas!, illustration, motion, controller.signal);
        if (!valid()) return;
        // Prepare each needed phase while the original remains visible. The
        // renderers deduplicate their reverse phases. This bounds the visible
        // cycle even on a slow worker without skipping or accelerating poses.
        // One request is in flight at a time, and cancellation stops the rest.
        for (let next = 1; next < frameCount; next++) {
          if (!valid()) return;
          if (!canAnimate()) { finish(preference.matches ? 'reduced' : 'fallback'); return; }
          if (!renderer.has(next)) await renderer.prepare(next);
        }
        if (!valid()) return;
        if (!canAnimate()) { finish(preference.matches ? 'reduced' : 'fallback'); return; }
        // An original-image fallback can contain a focusable written-steps link.
        // Never remove the focused control automatically.
        if (originalRef.current?.contains(document.activeElement)) { finish('fallback'); return; }
        begin(renderer);
      } catch { fail(); }
    }

    function begin(renderer: PreparedMotionRenderer) {
      window.clearTimeout(limit);
      renderer.draw(0);
      setMode('playing');
      const visibleSince = performance.now();
      let drawn = 0;
      // Even when worker preparation is slow, do not leave automatic motion
      // running indefinitely. Fall back to the original if the cycle stalls.
      limit = window.setTimeout(fail, maxAutoMotionMs);
      clock = window.setInterval(() => {
        if (!valid()) return;
        if (!canAnimate()) { finish(preference.matches ? 'reduced' : 'fallback'); return; }
        if (performance.now() - visibleSince >= maxAutoMotionMs) { fail(); return; }
        try {
          const next = (drawn + 1) % frameCount;
          if (!renderer.has(next)) { fail(); return; } // no skipped phase
          renderer.draw(next);
          drawn++;
          if (drawn === frameCount) {
            // One complete return to the starting pose, then hold the last
            // rendered frame. Abort releases workers and cached patches; it
            // does not clear the already displayed canvas.
            finish('held');
          }
        } catch { fail(); }
      }, frameInterval);
    }

    function startIfVisible() {
      if (!valid() || started || !canStart || !canAnimate()) return;
      started = true;
      if (!Number.isInteger(frameCount) || frameCount < 2 || !Number.isFinite(frameInterval)
        || frameInterval <= 0 || frameCount * frameInterval > maxAutoMotionMs) { fail(); return; }
      setMode('loading');
      limit = window.setTimeout(fail, maxPreparationMs);
      image = new Image();
      image.onerror = fail;
      image.onload = () => { if (valid()) void prepare(image!); };
      image.src = motion.source;
    }

    // Observe the stable illustration area, which exists even while the
    // canvas is hidden. Do not fetch/prepare until the viewer has actually
    // reached the illustration. Unknown visibility is not autoplay consent.
    if (preference.matches) finish('reduced');
    else if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(entries => {
        const entry = entries.find(item => item.target === figure);
        if (!entry || !valid()) return;
        const visible = entry.isIntersecting && entry.intersectionRatio > 0;
        canStart = visible && entry.intersectionRatio >= 0.25;
        if (!visible && started) finish('fallback');
        else startIfVisible();
      }, { threshold: [0, 0.25] });
      observer.observe(figure);
    } else {
      // Native geometry fallback for older browsers. Scroll/resize events
      // drive this check; no invisible polling or repeated playback.
      const check = () => { canStart = isFigureOnscreen(figure); startIfVisible(); };
      initialCheck = window.requestAnimationFrame(check);
    }

    function onGeometry() {
      stopIfHidden();
      if (!observer && valid() && !started) {
        canStart = isFigureOnscreen(figure);
        startIfVisible();
      }
    }
    function onVisibility() {
      if (document.hidden) stopIfHidden();
      else startIfVisible();
    }
    function onPageHide() {
      // Do not reanimate BFCache restores or create a new worker after leaving.
      if (valid()) finish('fallback');
    }
    function onPreference(event: MediaQueryListEvent) {
      // Reduced motion always restores original art, including a finished
      // still frame. A later no-preference change does not automatically replay.
      if (event.matches) finish('reduced');
    }
    if (preference.addEventListener) preference.addEventListener('change', onPreference);
    else preference.addListener?.(onPreference);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('scroll', onGeometry, { capture: true, passive: true });
    window.addEventListener('resize', onGeometry);

    return () => {
      disposed = true;
      observer?.disconnect();
      if (initialCheck !== undefined) window.cancelAnimationFrame(initialCheck);
      stopWork();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('scroll', onGeometry, true);
      window.removeEventListener('resize', onGeometry);
      if (preference.removeEventListener) preference.removeEventListener('change', onPreference);
      else preference.removeListener?.(onPreference);
    };
  }, [enabled, motion, frameCount, frameInterval]);

  return (
    <div data-exercise-motion data-motion-state={enabled ? mode : 'idle'} className="space-y-2">
      {/* Reserve a single stable visual slot during decoding and when returning
          to the original. Both surfaces have their original aspect ratio. */}
      <div ref={figureRef} data-motion-figure className="relative mx-auto w-full" style={{
        aspectRatio: motion.canvasSize.join(' / '), maxHeight: '22rem',
      }}>
        <div ref={originalRef} hidden={active} className="absolute inset-0">
          <div className="flex h-full w-full flex-col justify-center gap-2">
            {children}
            {enabled && mode === 'reduced' && <p role="status" className="text-center text-xs text-slate-600">{t('movementArt.motion.reducedStatic')}</p>}
            {enabled && mode === 'failed' && <p role="status" className="text-center text-sm text-slate-600">{t('movementArt.motion.unavailable')}</p>}
          </div>
        </div>
        <div hidden={!active} className="absolute inset-0">
          <div className="h-full w-full">
            <canvas ref={canvasRef}
              role="img"
              aria-label={active ? t(mode === 'playing' ? 'movementArt.motion.labelPlaying' : 'movementArt.motion.labelHeld', { title: exerciseTitle }) : undefined}
              aria-describedby={active ? descriptionId : undefined}
              width={motion.canvasSize[0]}
              height={motion.canvasSize[1]}
              className="block h-full w-full rounded-lg bg-[#faf1e5] object-contain"
              style={{ backgroundColor: 'background' in motion ? motion.background : undefined }}
            />
          </div>
        </div>
      </div>
      <p id={descriptionId} className="text-center text-xs text-slate-600">{t('movementArt.motion.note')}</p>
    </div>
  );
}
