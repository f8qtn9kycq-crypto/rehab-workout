import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { ExerciseMotion } from '../data/exerciseMotion';
import { createExerciseMotionRenderer, motionFrameCount, motionFrameInterval, type PreparedMotionRenderer } from '../utils/exerciseMotionRenderer';
import { useI18n } from '../services/i18n';
import { preloadSeatedSoleusFirstPhase } from '../utils/seatedSoleusPreparedRenderer';
import { useMotionPlaybackEnabled } from './MotionPlaybackControl';
import { createCatalogueMotionScheduler, type CatalogueSlot } from '../utils/catalogueMotionScheduler';

type Mode = 'idle' | 'loading' | 'playing' | 'held' | 'fallback' | 'reduced' | 'paused' | 'failed';

// A single short visual example, not a training timer. Motion that cannot fit
// into this window must retain its static art until it has an accessible stop
// mechanism; never speed up the approved motion to fit the budget.
const maxAutoMotionMs = 5000;
// The assessment has an accessible global stop and a finite 32-phase entry.
// Allow measured slow timer delivery to finish those same phases, never a
// faster catch-up or longer nominal motion. All other surfaces keep 5s.
const maxAssessmentPlaybackMs = 8000;
const maxPreparationMs = 8000;
const preparationRetryDelayMs = 500;
const maxExtendedOnceMs = 8000;
const initialVisibilityRatio = 0.25;

// Match IntersectionObserver's viewport-area threshold without assuming that
// any single visible pixel means the viewer has reached the illustration.
function figureVisibilityRatio(figure: HTMLElement | null) {
  if (!figure) return 0;
  const rect = figure.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return 0;
  const root = document.documentElement;
  const width = Math.min(window.innerWidth, root.clientWidth || window.innerWidth);
  const height = Math.min(window.innerHeight, root.clientHeight || window.innerHeight);
  const visibleWidth = Math.max(0, Math.min(rect.right, width) - Math.max(rect.left, 0));
  const visibleHeight = Math.max(0, Math.min(rect.bottom, height) - Math.max(rect.top, 0));
  return visibleWidth * visibleHeight / (rect.width * rect.height);
}

// Expensive preparation is serialized; at most three visible cache slots.
// A waiting card receives a slot when a looping card completes a natural cycle.
const queueCatalogueMotion = createCatalogueMotionScheduler();

type Props = {
  motion: ExerciseMotion;
  exerciseTitle: string;
  children: ReactNode;
  // For a future tabbed surface: disable while that surface is hidden.
  // A true -> false -> true transition is a deliberate new entry.
  enabled?: boolean;
  surface?: 'detail' | 'catalog';
  // Optional assessment-only composite: keep the original paired source context.
  composeFigure?: (canvas: ReactNode) => ReactNode;
  visualLabel?: string;
  description?: string;
  idleDescription?: string;
  // Assessment already owns a decoded immutable source image. It must not
  // start another cold fetch or clear a DOM-owned image on controller cleanup.
  decodedSourceImage?: HTMLImageElement;
  onDirectionAvailableChange?: (available: boolean) => void;
  // Letter selection explicitly remounts a finite trace, so it can recover
  // after an interruption or failed preparation without replaying on visibility.
  allowSelectionRetry?: boolean;
};

export default function ExerciseMotionPreview({ motion, exerciseTitle, children, enabled = true, surface = 'detail', composeFigure, visualLabel, description, idleDescription, decodedSourceImage, onDirectionAvailableChange, allowSelectionRetry = false }: Props) {
  const { t } = useI18n();
  const catalog = surface === 'catalog';
  const motionEnabled = useMotionPlaybackEnabled();
  const looping = motion.playback === 'cycle';
  const once = motion.playback === 'once';
  const assessmentComposition = !!composeFigure;
  const descriptionKey = 'descriptionKey' in motion ? motion.descriptionKey : undefined;
  const descriptionId = useId();
  const extendedOnce = once && 'extendedOnce' in motion && motion.extendedOnce === true;
  const catalogCaptionKey = 'catalogCaptionKey' in motion ? motion.catalogCaptionKey : undefined;
  const figureRef = useRef<HTMLDivElement>(null);
  const originalRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<Mode>('idle');
  useEffect(() => {
    const recoverable = mode === 'fallback' || mode === 'failed';
    onDirectionAvailableChange?.(enabled && motionEnabled && mode !== 'reduced' && mode !== 'paused'
      && (!recoverable || allowSelectionRetry));
  }, [enabled, motionEnabled, mode, onDirectionAvailableChange, allowSelectionRetry]);
  const [visibilityEpoch, setVisibilityEpoch] = useState(0);
  // A transient deadline may recover once across the effect restart, without
  // turning permanent source errors or user stops into a repeated retry loop.
  const preparationRetryUsed = useRef(false);
  const progressiveDisabled = useRef(false);
  const active = enabled && motionEnabled && (mode === 'playing' || mode === 'held');
  const frameCount = 'frameCount' in motion ? motion.frameCount : motionFrameCount;
  const frameInterval = 'frameInterval' in motion ? motion.frameInterval : motionFrameInterval;
  const transitionCount = once ? frameCount - 1 : frameCount;

  useEffect(() => {
    setMode(motionEnabled ? 'idle' : 'paused');
    const figure = figureRef.current;
    const canvas = canvasRef.current;
    if (!enabled || !motionEnabled || !figure || !canvas) return;

    // A longer authored letter path is allowed only when the page owns a
    // visible, keyboard-reachable stop disclosure. Other motions retain the five-second cap.
    const hasStopControl = () => {
      const available = (control: HTMLButtonElement | null | undefined) => !!control && !control.disabled && control.dataset.motionEnabled === 'true';
      const desktopOrStandalone = Array.from(document.querySelectorAll<HTMLDetailsElement>('details[data-motion-options]')).some(options =>
        !!options.querySelector('summary')?.getClientRects().length && available(options.querySelector<HTMLButtonElement>('button[data-motion-page-control]')));
      // The already-visible More navigation exposes the same global stop in
      // two steps; the setting is mounted but hidden when that panel is closed.
      const more = document.querySelector<HTMLButtonElement>('button[data-motion-more-trigger]');
      const panel = more?.getAttribute('aria-controls');
      const mobile = !!more?.getClientRects().length && !!panel && available(document.getElementById(panel)?.querySelector<HTMLButtonElement>('button[data-motion-page-control]'));
      return desktopOrStandalone || mobile;
    };
    const motionLimitMs = extendedOnce ? maxExtendedOnceMs : maxAutoMotionMs;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const controller = new AbortController();
    let disposed = false;
    let started = false;
    let finished = false;
    let held = false;
    let releaseSlot: CatalogueSlot | undefined;
    let restartOnVisibility = false;
    let restartIssued = false;
    let pageFrozen = false;
    let resumeAfterBFCache = false;
    let canStart = false;
    let image: HTMLImageElement | null = null;
    let clock: number | undefined;
    let firstMotionFrame: number | undefined;
    let workStartedAt = 0;
    let progressivePreparing = false;
    let precomputedFirst: Promise<Uint8ClampedArray|undefined> | undefined;
    let firstPhaseController: AbortController | undefined;
    let alphabetWakeTimer: number | undefined;
    let alphabetWakeFrame: number | undefined;
    let limit: number | undefined;
    let initialCheck: number | undefined;
    let preparationRetryWake: number | undefined;
    let observer: IntersectionObserver | undefined;
    let warmObserver: IntersectionObserver | undefined;
    let warmStarted = false;
    const valid = () => !disposed && !finished && !controller.signal.aborted;
    const canAnimate = () => !pageFrozen && !document.hidden && !preference.matches && figureVisibilityRatio(figure) > 0 && (!extendedOnce || hasStopControl());

    function cancelSlot() {
      releaseSlot?.release();
      releaseSlot = undefined;
    }

    function releaseCanvas() {
      canvas!.width = 1; canvas!.height = 1;
    }

    function stopWork() {
      cancelSlot();
      window.clearInterval(clock);
      if (firstMotionFrame !== undefined) window.cancelAnimationFrame(firstMotionFrame);
      firstMotionFrame = undefined;
      window.clearTimeout(alphabetWakeTimer);
      window.clearTimeout(preparationRetryWake);
      preparationRetryWake = undefined;
      alphabetWakeTimer = undefined;
      if (alphabetWakeFrame !== undefined) window.cancelAnimationFrame(alphabetWakeFrame);
      alphabetWakeFrame = undefined;
      window.clearTimeout(limit);
      if (image) {
        image.onload = null;
        image.onerror = null;
        image.removeAttribute('src');
      }
      firstPhaseController?.abort();
      controller.abort();
    }

    function finish(next: Mode, retryVisible = false) {
      if (disposed) return;
      finished = true;
      restartOnVisibility = looping && retryVisible;
      held = next === 'held';
      stopWork();
      if (!held) releaseCanvas();
      setMode(next);
    }

    function fail() { if (valid()) finish('failed'); }
    function onPreparationTimeout() {
      if (!valid()) return;
      if (progressivePreparing) progressiveDisabled.current = true;
      if (!looping || preparationRetryUsed.current) { fail(); return; }
      preparationRetryUsed.current = true;
      // Show the original, release the stalled slot/worker, and admit one
      // fresh normal visibility-checked attempt. Offscreen/paused/reduced
      // motion never starts new work from this wake.
      finish('fallback', true);
      preparationRetryWake = window.setTimeout(restartIfVisible, preparationRetryDelayMs);
    }
    function stopIfHidden() {
      if (catalog && !started && !canAnimate()) cancelSlot();
      if ((started && valid() || catalog && held) && !canAnimate()) {
        finish(preference.matches ? 'reduced' : 'fallback', !preference.matches);
      }
    }

    function restartIfVisible() {
      if (restartOnVisibility && !restartIssued && canAnimate() && figureVisibilityRatio(figure) >= initialVisibilityRatio) {
        restartIssued = true;
        setVisibilityEpoch(epoch => epoch + 1);
      }
    }

    function progressiveFallback() {
      if (!valid()) return;
      progressiveDisabled.current = true;
      onPreparationTimeout();
    }

    async function prepare(illustration: HTMLImageElement) {
      try {
        // Safari can deliver load before the accelerated first texture draw is
        // stable. Decode fully before creating the opt-in lightweight renderer.
        if (warmRenderer || progressiveEligible) await illustration.decode();
        if (!valid()) return;
        const renderer = await createExerciseMotionRenderer(canvas!, illustration, motion, controller.signal, precomputedFirst);
        if (!valid()) return;
        // Only an individually tested worker-backed cycle may overlap first
        // playback and remaining preparation. A slow worker uses the existing
        // all-frames gate, and the catalogue retains its one preparation slot.
        if (progressiveEligible && !progressiveDisabled.current) {
          const phaseStart = performance.now();
          if (!renderer.has(1)) await renderer.prepare(1);
          if (!valid()) return;
          if (!canAnimate()) { finish(preference.matches ? 'reduced' : 'fallback', !preference.matches); return; }
          if (performance.now() - phaseStart < frameInterval * .7
            && !originalRef.current?.contains(document.activeElement)) {
            progressivePreparing = true;
            begin(renderer);
            for (let next = 2; next < frameCount; next++) {
              if (!valid()) return;
              if (!canAnimate()) { finish(preference.matches ? 'reduced' : 'fallback', !preference.matches); return; }
              if (!renderer.has(next)) await renderer.prepare(next);
            }
            if (valid()) {
              progressivePreparing = false;
              window.clearTimeout(limit);
              preparationRetryUsed.current = false;
              releaseSlot?.prepared();
            }
            return;
          }
        }
        // Prepare each needed phase while the original remains visible. The
        // renderers deduplicate their reverse phases. This bounds the visible
        // cycle even on a slow worker without skipping or accelerating poses.
        // One request is in flight at a time, and cancellation stops the rest.
        for (let next = 1; next < frameCount; next++) {
          if (!valid()) return;
          if (!canAnimate()) { finish(preference.matches ? 'reduced' : 'fallback', !preference.matches); return; }
          if (!renderer.has(next)) await renderer.prepare(next);
        }
        if (!valid()) return;
        if (!canAnimate()) { finish(preference.matches ? 'reduced' : 'fallback', !preference.matches); return; }
        // An original-image fallback can contain a focusable written-steps link.
        // Never remove the focused control automatically.
        if (originalRef.current?.contains(document.activeElement)) { finish('fallback'); return; }
        begin(renderer);
      } catch { if (progressivePreparing) progressiveFallback(); else fail(); }
    }

    function begin(renderer: PreparedMotionRenderer) {
      if (!progressivePreparing) { window.clearTimeout(limit); preparationRetryUsed.current = false; }
      renderer.draw(0);
      const alphabetFirstDrawAt = extendedOnce ? performance.now() : undefined;
      setMode('playing');
      if (!progressivePreparing) releaseSlot?.prepared();
      const visibleSince = alphabetFirstDrawAt ?? performance.now();
      const playbackLimit = once && assessmentComposition ? maxAssessmentPlaybackMs : motionLimitMs;
      let drawn = 0;
      // Even when worker preparation is slow, do not leave automatic motion
      // running indefinitely. Fall back to the original if the cycle stalls.
      if (!looping) limit = window.setTimeout(fail, playbackLimit);
      function drawNext() {
        if (!valid()) return;
        if (!canAnimate()) { finish(preference.matches ? 'reduced' : 'fallback', !preference.matches); return; }
        if (!looping && performance.now() - visibleSince >= playbackLimit) { fail(); return; }
        try {
          const next = once ? drawn + 1 : (drawn + 1) % frameCount;
          if (!renderer.has(next)) { if (progressivePreparing) progressiveFallback(); else fail(); return; } // no skipped phase
          renderer.draw(next);
          if (extendedOnce && performance.now() - visibleSince >= playbackLimit) { fail(); return; }
          drawn++;
          if (drawn === transitionCount) {
            if (!looping) { finish('held'); return; }
            drawn = 0; // one exact return, then next phase; no clock catch-up
            if (catalog && releaseSlot?.waiting()) {
              // The next visible card has waited for a bounded cache slot. A
              // completed cycle yields the slot and re-enters at the queue tail.
              finish('fallback', true);
              restartIfVisible();
            }
          }
        } catch { fail(); }
      }

      if (extendedOnce) {
        // A visible alphabet trace has 70 transitions in a 7s nominal trace.
        // Timer delivery may drift; either the timer or a painted browser frame
        // can wake the SAME next phase, at least 100ms after the previous draw
        // completes. Never draw several phases to catch up to an absolute clock.
        let nextDue = visibleSince + frameInterval;
        let timerRevision = 0;
        let nearWakeArmed = false;
        function armTimer(delay = frameInterval) {
          window.clearTimeout(alphabetWakeTimer);
          const revision = ++timerRevision;
          alphabetWakeTimer = window.setTimeout(() => {
            if (revision !== timerRevision || !valid()) return;
            alphabetWakeTimer = undefined;
            attemptNext('timer');
            // An unusually early timer must not shorten the phase interval.
            if (valid() && alphabetWakeTimer === undefined) armTimer(Math.max(1, nextDue - performance.now()));
          }, delay);
        }
        function attemptNext(source: 'timer' | 'frame') {
          if (!valid()) return;
          const now = performance.now();
          if (now - visibleSince >= playbackLimit) { fail(); return; }
          if (now < nextDue) {
            // If the frame just precedes the deadline, re-arm the one timer
            // for the small remainder. Missing this wake can otherwise cost
            // an extra display refresh per phase. The same due check still
            // prevents an early draw, even when this timer itself is delayed.
            if (source === 'frame' && !nearWakeArmed && nextDue - now <= 8) {
              nearWakeArmed = true;
              armTimer(Math.max(1, nextDue - now));
            }
            return;
          }
          drawNext();
          if (!valid()) return;
          nextDue = performance.now() + frameInterval;
          nearWakeArmed = false;
          armTimer();
        }
        function onAlphabetFrame() {
          alphabetWakeFrame = undefined;
          attemptNext('frame');
          if (valid()) alphabetWakeFrame = window.requestAnimationFrame(onAlphabetFrame);
        }
        armTimer();
        alphabetWakeFrame = window.requestAnimationFrame(onAlphabetFrame);
      } else {
        // The ordinary loops and assessment entry retain their existing clock.
        if (looping && (warmRenderer || progressivePreparing) && performance.now() - workStartedAt >= frameInterval) {
          // The original has already been visible for one nominal phase while
          // loading. Let actual neutral canvas paint once, then transition on
          // the next paint rather than adding another full idle interval.
          // Every subsequent phase keeps the original interval; no catch-up.
          firstMotionFrame = window.requestAnimationFrame(() => {
            firstMotionFrame = window.requestAnimationFrame(() => {
              firstMotionFrame = undefined;
              if (!valid()) return;
              drawNext();
              if (valid()) clock = window.setInterval(drawNext, frameInterval);
            });
          });
        } else clock = window.setInterval(drawNext, frameInterval);
      }
    }

    const eligible = () => valid() && !started && canStart && canAnimate()
      && figureVisibilityRatio(figure) >= initialVisibilityRatio;
    function startIfVisible() {
      if (!eligible()) { if (!started) cancelSlot(); return; }
      if (!catalog) { startWork(); return; }
      if (!releaseSlot) releaseSlot = queueCatalogueMotion(() => {
        if (!eligible()) { cancelSlot(); return; }
        startWork();
      });
    }

    // Pilot: only explicitly opted-in lightweight cyclic modules. The native
    // lazy original image already fetches near the viewport; decode that same
    // image, not an independent additional offscreen source. No worker, canvas
    // draw or playback timer is allocated until normal visible eligibility.
    const warmRenderer = looping && 'preloadRenderer' in motion ? motion.preloadRenderer : undefined;
    const progressiveEligible = looping && 'progressiveFirstPhase' in motion && motion.progressiveFirstPhase;
    function warmNear() {
      if ((!warmRenderer && !progressiveEligible) || warmStarted || disposed || finished || document.hidden || pageFrozen || preference.matches) return;
      warmStarted = true;
      void warmRenderer?.().catch(() => { /* visible renderer owns normal error/fallback */ });
      const original = originalRef.current?.querySelector<HTMLImageElement>('picture img');
      if (original?.currentSrc === new URL(motion.source, document.baseURI).href) void original.decode().catch(() => {});
    }

    function startWork() {
      started = true;
      workStartedAt = performance.now();
      if(progressiveEligible && !progressiveDisabled.current
        && motion.sourceSha256==='9b3d7811c6002157ebd0cdcc7c460c6c0baacd1643bed5d3c2196483835da7f2'){
        firstPhaseController=new AbortController();
        precomputedFirst=preloadSeatedSoleusFirstPhase(firstPhaseController.signal);
      }
      if (!Number.isInteger(frameCount) || frameCount < 2 || !Number.isFinite(frameInterval)
        || frameInterval <= 0 || transitionCount * frameInterval > motionLimitMs) { fail(); return; }
      canvas!.width = motion.canvasSize[0]; canvas!.height = motion.canvasSize[1];
      setMode('loading');
      limit = window.setTimeout(onPreparationTimeout, maxPreparationMs);
      if (decodedSourceImage) {
        if (!decodedSourceImage.isConnected || !decodedSourceImage.complete
          || decodedSourceImage.currentSrc !== new URL(motion.source, document.baseURI).href
          || decodedSourceImage.naturalWidth !== motion.sourceSize[0]
          || decodedSourceImage.naturalHeight !== motion.sourceSize[1]) { fail(); return; }
        void prepare(decodedSourceImage);
        return;
      }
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
        if (!entry) return;
        const visible = entry.isIntersecting && entry.intersectionRatio > 0;
        canStart = visible && entry.intersectionRatio >= initialVisibilityRatio;
        if (!visible && (started && valid() || catalog && held)) finish('fallback', true);
        else if (finished) restartIfVisible();
        else startIfVisible();
      }, { threshold: [0, initialVisibilityRatio] });
      observer.observe(figure);
      if (warmRenderer || progressiveEligible) {
        warmObserver = new IntersectionObserver(entries => {
          if (entries.some(entry => entry.target === figure && entry.isIntersecting)) warmNear();
        }, { rootMargin: '600px 0px', threshold: 0 });
        warmObserver.observe(figure);
      }
    } else {
      // Native geometry fallback for older browsers. Scroll/resize events
      // drive this check; no invisible polling or repeated playback.
      const check = () => { canStart = figureVisibilityRatio(figure) >= initialVisibilityRatio; startIfVisible(); };
      initialCheck = window.requestAnimationFrame(check);
    }

    function onGeometry() {
      stopIfHidden();
      if (finished) restartIfVisible();
      if (!observer && valid() && !started) {
        canStart = figureVisibilityRatio(figure) >= initialVisibilityRatio;
        startIfVisible();
      }
    }
    function onVisibility() {
      if (document.hidden) stopIfHidden();
      else if (finished) restartIfVisible();
      else if (!observer) onGeometry();
      else startIfVisible();
    }
    function onPageHide(event: PageTransitionEvent) {
      // Release all live work while away. Only a previously eligible cyclic
      // figure may restart after a real, persisted same-document restoration.
      // Failed sources, finite demonstrations and explicit stops never replay.
      pageFrozen = true;
      resumeAfterBFCache = event.isTrusted && event.persisted && looping
        && !preference.matches && (valid() || restartOnVisibility);
      if (valid() || catalog && held || restartOnVisibility) finish('fallback');
    }
    function onPageShow(event: PageTransitionEvent) {
      if (!pageFrozen || !event.isTrusted || !event.persisted) return;
      pageFrozen = false;
      if (!resumeAfterBFCache) return;
      resumeAfterBFCache = false;
      if (preference.matches) { finish('reduced'); return; }
      // Reuse the scheduler/visibility threshold instead of preparing directly.
      restartOnVisibility = true;
      restartIfVisible();
    }
    function onPreference(event: MediaQueryListEvent) {
      // Reduced motion always restores original art, including a finished
      // still frame. A later no-preference change does not automatically replay.
      if (event.matches) { resumeAfterBFCache = false; finish('reduced'); }
    }
    if (preference.addEventListener) preference.addEventListener('change', onPreference);
    else preference.addListener?.(onPreference);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('scroll', onGeometry, { capture: true, passive: true });
    window.addEventListener('resize', onGeometry);

    return () => {
      disposed = true;
      observer?.disconnect();
      warmObserver?.disconnect();
      if (initialCheck !== undefined) window.cancelAnimationFrame(initialCheck);
      stopWork();
      releaseCanvas();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('scroll', onGeometry, true);
      window.removeEventListener('resize', onGeometry);
      if (preference.removeEventListener) preference.removeEventListener('change', onPreference);
      else preference.removeListener?.(onPreference);
    };
  }, [enabled, motionEnabled, motion, frameCount, frameInterval, catalog, looping, once, transitionCount, visibilityEpoch, decodedSourceImage, assessmentComposition, extendedOnce]);

  // Assessment composition is deliberately isolated from the existing
  // catalogue/detail illustration layout and its reserved status rows.
  if (composeFigure) {
    const assessmentCanvas = (
      <canvas ref={canvasRef} role="img"
        aria-label={active ? [t(mode === 'playing' ? 'movementArt.motion.labelPlaying' : 'movementArt.motion.labelHeld', { title: exerciseTitle }), visualLabel].filter(Boolean).join(' ') : undefined}
        aria-describedby={active ? descriptionId : undefined}
        width={motion.canvasSize[0]} height={motion.canvasSize[1]}
        className="block h-full w-full rounded-lg bg-[#faf1e5] object-contain"
        style={{ backgroundColor: 'background' in motion ? motion.background : undefined }} />
    );
    return (
      <div data-exercise-motion data-motion-state={enabled ? mode : 'idle'} className="space-y-2" data-motion-surface={surface}>
        <div ref={figureRef} data-motion-figure className="grid w-full">
          <div ref={originalRef} aria-hidden={active || undefined} inert={active} className="col-start-1 row-start-1 min-w-0 self-start space-y-2" style={{ visibility: active ? 'hidden' : 'visible' }}>
            <div className="flex h-full w-full flex-col justify-center gap-2">
              {children}
              {enabled && mode === 'reduced' && <p role="status" className="text-center text-xs text-slate-600">{t('movementArt.motion.reducedStatic')}</p>}
              {enabled && mode === 'failed' && <p role="status" className="text-center text-sm text-slate-600">{t('movementArt.motion.unavailable')}</p>}
            </div>
            {idleDescription && <p className="text-center text-sm leading-5 text-slate-700">{idleDescription}</p>}
          </div>
          <div aria-hidden={!active || undefined} inert={!active} className="col-start-1 row-start-1 min-w-0 self-start space-y-2" style={{ visibility: active ? 'visible' : 'hidden' }}>
            {composeFigure(assessmentCanvas)}
            <p id={descriptionId} className="text-center text-sm leading-5 text-slate-700">{description ?? t('movementArt.motion.note')}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div data-exercise-motion data-motion-state={enabled ? mode : 'idle'} className={catalog ? undefined : 'space-y-2'} data-motion-surface={surface}>
      {/* Keep the catalogue fallback in layout, including any original paired
          captions. Its illustration alone is replaced by a contained portrait
          canvas inside the existing 40:23 slot. Detail retains its own slot. */}
      <div ref={figureRef} data-motion-figure className="relative mx-auto w-full" style={{
        aspectRatio: catalog ? undefined : motion.canvasSize.join(' / '), maxHeight: catalog ? undefined : '22rem',
      }}>
        <div ref={originalRef} hidden={!catalog && active} aria-hidden={catalog && active ? true : undefined} className={catalog ? (active ? 'invisible' : undefined) : 'absolute inset-0'}>
          <div className={catalog ? undefined : 'flex h-full w-full flex-col justify-center gap-2'}>
            {children}
            {/* Reserve the same localized status row before and after a
                fallback. Changing a centered flex child at runtime moves
                the picture onto a different subpixel rendering origin. */}
            {!catalog && <div className="grid">
              <p role={enabled && mode === 'reduced' ? 'status' : undefined}
                aria-hidden={!(enabled && mode === 'reduced')}
                className={`col-start-1 row-start-1 text-center text-xs text-slate-600${enabled && mode === 'reduced' ? '' : ' invisible'}`}>
                {t('movementArt.motion.reducedStatic')}
              </p>
              <p role={enabled && mode === 'failed' ? 'status' : undefined}
                aria-hidden={!(enabled && mode === 'failed')}
                className={`col-start-1 row-start-1 text-center text-sm text-slate-600${enabled && mode === 'failed' ? '' : ' invisible'}`}>
                {t('movementArt.motion.unavailable')}
              </p>
            </div>}
          </div>
        </div>
        <div hidden={!active} className={catalog ? 'absolute left-0 right-0 top-0 aspect-[40/23]' : 'absolute inset-0'}>
          <div className="h-full w-full">
            <canvas ref={canvasRef}
              role="img"
              aria-label={active ? t(mode === 'playing' ? 'movementArt.motion.labelPlaying' : 'movementArt.motion.labelHeld', { title: exerciseTitle }) : undefined}
              aria-describedby={active ? descriptionId : undefined}
              width={catalog ? 1 : motion.canvasSize[0]}
              height={catalog ? 1 : motion.canvasSize[1]}
              className="block h-full w-full rounded-lg bg-[#faf1e5] object-contain"
              style={{ backgroundColor: 'background' in motion ? motion.background : undefined }}
            />
          </div>
        </div>
      </div>
      {catalog && catalogCaptionKey && <p aria-hidden={!active} className={`text-center text-xs text-slate-600${active ? '' : ' invisible'}`}>{t(catalogCaptionKey)}</p>}
      <p id={descriptionId} className={catalog ? 'sr-only' : 'text-center text-xs text-slate-600'}>{t(descriptionKey ?? (catalog ? 'movementArt.motion.catalogNote' : 'movementArt.motion.note'))}</p>
    </div>
  );
}
