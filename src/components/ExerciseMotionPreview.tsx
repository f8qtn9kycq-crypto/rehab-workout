import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Pause, Play } from 'lucide-react';
import type { ExerciseMotion } from '../data/exerciseMotion';
import { createExerciseMotionRenderer, motionFrameCount, motionFrameInterval, type PreparedMotionRenderer } from '../utils/exerciseMotionRenderer';
import { useI18n } from '../services/i18n';

type Mode = 'idle' | 'loading' | 'playing' | 'paused' | 'held' | 'failed';

function isCanvasOnscreen(canvas: HTMLCanvasElement | null) {
  if (!canvas) return false;
  const rect = canvas.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.right > 0
    && rect.top < window.innerHeight && rect.left < window.innerWidth;
}

export default function ExerciseMotionPreview({ motion, exerciseTitle, children, visualLabel, description, idleDescription, enabled = true }: { motion: ExerciseMotion; exerciseTitle: string; children: ReactNode; visualLabel?: string; description?: string; idleDescription?: string; enabled?: boolean }) {
  const { t } = useI18n();
  const descriptionId = useId();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const restoreRef = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const render = useRef<PreparedMotionRenderer | null>(null);
  const frame = useRef(0);
  const pendingLoad = useRef<AbortController | null>(null);
  const [mode, setMode] = useState<Mode>('idle');
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const [reducedNotice, setReducedNotice] = useState(false);
  const [onscreen, setOnscreen] = useState(false);
  const active = enabled && (mode === 'playing' || mode === 'paused' || mode === 'held');
  const requested = enabled && (mode === 'loading' || active);
  const once = 'playback' in motion && motion.playback === 'once';
  useEffect(() => { if (!enabled) { pendingLoad.current?.abort(); setMode('idle'); setReducedNotice(false); } }, [enabled]);
  const frameCount = 'frameCount' in motion ? motion.frameCount : motionFrameCount;
  const frameInterval = 'frameInterval' in motion ? motion.frameInterval : motionFrameInterval;

  // The illustration stays visible until the first complete frame is ready.
  // Load the calibrated source only after an explicit user action. No network
  // source is selected from external data, and the static illustration remains
  // mounted, including any later direction cues and existing fallback behavior.
  useEffect(() => {
    if (!requested) {
      render.current = null;
      frame.current = 0;
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const controller = new AbortController();
    pendingLoad.current = controller;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const initialReduced = preference.matches;
    let cancelled = false;
    const stale = () => cancelled || controller.signal.aborted;
    const image = new Image();
    const fail = () => { if (!stale()) setMode('failed'); };
    image.onerror = fail;
    image.onload = () => {
      if (stale()) return;
      try {
        const draw=createExerciseMotionRenderer(canvas,image,motion,controller.signal);
        const start=(ready:PreparedMotionRenderer)=>{
          if(stale())return;
          if (!initialReduced && preference.matches) { controller.abort(); setReducedNotice(true); setMode('idle'); return; }
          ready.draw(0);
          if (pendingLoad.current === controller) pendingLoad.current = null;
          render.current = ready;
          if (initialReduced || preference.matches) { setReducedNotice(true); setMode('paused'); }
          else setMode(document.hidden ? 'paused' : 'playing');
        };
        void draw.then(start).catch(fail);
      } catch { fail(); }
    };
    image.src = motion.source;
    return () => {
      cancelled = true;
      controller.abort();
      if (pendingLoad.current === controller) pendingLoad.current = null;
      image.onload = null;
      image.onerror = null;
      render.current = null;
      frame.current = 0;
    };
  }, [motion, requested]);

  // Unknown visibility is not permission to animate. Observe the actual
  // canvas, not the taller card/controls; scrolling offscreen preserves the
  // user's play intent but stops the timer until a visible intersection.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!active || !canvas) { setOnscreen(false); return; }
    let disposed = false;
    const update = (intersecting: boolean) => {
      if (!disposed) setOnscreen(intersecting && isCanvasOnscreen(canvas));
    };
    if (typeof IntersectionObserver !== 'undefined') {
      const observer = new IntersectionObserver(entries => {
        update(entries.some(entry => entry.target === canvas && entry.isIntersecting && entry.intersectionRatio > 0));
      });
      observer.observe(canvas);
      return () => { disposed = true; observer.disconnect(); };
    }
    // Older browsers still stop offscreen activity without a polling timer.
    const check = () => update(true);
    check();
    window.addEventListener('scroll', check, { capture: true, passive: true });
    window.addEventListener('resize', check);
    return () => {
      disposed = true;
      window.removeEventListener('scroll', check, true);
      window.removeEventListener('resize', check);
    };
  }, [active]);

  useEffect(() => {
    if (!enabled || mode !== 'playing' || !onscreen || !isCanvasOnscreen(canvasRef.current)) return;
    let cancelled=false;
    const renderer=render.current;
    if(!renderer)return;
    // Prepare at most one frame ahead. A reply cannot draw or enqueue more
    // work after pause; cached data is reused only for the same mounted preview.
    const fail = () => {
      if (cancelled) return;
      restoreFocus.current = document.activeElement === restoreRef.current;
      setMode('failed');
    };
    const prepareNext=()=>{
      if (cancelled || !isCanvasOnscreen(canvasRef.current)) return;
      const next=once?Math.min(frame.current+1,frameCount-1):(frame.current+1)%frameCount;
      if(!renderer.has(next))void renderer.prepare(next).catch(fail);
    };
    prepareNext();
    const timer = window.setInterval(() => {
      if (document.hidden) {
        setMode('paused');
        return;
      }
      // An observer callback may be queued after a scroll; recheck actual
      // geometry before drawing/scheduling. At most the already-dispatched
      // worker patch can finish offscreen; it never draws or queues another.
      if (!isCanvasOnscreen(canvasRef.current)) return;
      try {
        const next=once?Math.min(frame.current+1,frameCount-1):(frame.current+1)%frameCount;
        if(!renderer.has(next))return; // Preserve order if worker is late.
        renderer.draw(next);
        frame.current=next;
        if(once&&next===frameCount-1)setMode('held');else prepareNext();
      } catch { fail(); }
    }, frameInterval);
    return () => {cancelled=true;window.clearInterval(timer);};
  }, [mode, onscreen, frameCount, frameInterval, enabled, once]);

  useEffect(() => {
    if (!enabled) return;
    const pause = () => {
      pendingLoad.current?.abort();
      setMode(current => current === 'playing' ? 'paused' : current === 'loading' ? 'idle' : current);
    };
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onPreference = (event: MediaQueryListEvent) => {
      if (event.matches) {
        if (modeRef.current === 'playing' || modeRef.current === 'loading') setReducedNotice(true);
        pause();
      }
    };
    if (preference.addEventListener) preference.addEventListener('change', onPreference);
    else preference.addListener?.(onPreference);
    const onVisibility = () => { if (document.hidden) pause(); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', pause);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', pause);
      if (preference.removeEventListener) preference.removeEventListener('change', onPreference);
      else preference.removeListener?.(onPreference);
    };
  }, [enabled]);

  // Return focus only when the focused restore control was removed by an
  // explicit restore or playback failure. Never steal unrelated focus.
  useLayoutEffect(() => {
    if (!active && restoreFocus.current) {
      restoreFocus.current = false;
      if (document.activeElement === document.body || document.activeElement === null) toggleRef.current?.focus();
    }
  }, [active]);

  function toggle() {
    setReducedNotice(false);
    if (mode === 'loading') { pendingLoad.current?.abort(); setMode('idle'); }
    else if (mode === 'playing') setMode('paused');
    else if (mode === 'paused') setMode('playing');
    else if (mode === 'held') {
      try { frame.current=0; render.current?.draw(0); setMode('playing'); } catch { setMode('failed'); }
    } else setMode('loading');
  }

  return (
    <div data-exercise-motion className="space-y-2">
      <div hidden={active}>{children}</div>
      {requested && <canvas
        ref={canvasRef}
        hidden={!active}
        role="img"
        aria-label={active ? [t(mode === 'playing' ? 'movementArt.motion.labelPlaying' : mode === 'held' ? 'movementArt.motion.labelHeld' : 'movementArt.motion.labelPaused', { title: exerciseTitle }), visualLabel].filter(Boolean).join(' ') : undefined}
        width={motion.canvasSize[0]}
        height={motion.canvasSize[1]}
        className="mx-auto max-w-full rounded-lg bg-[#faf1e5] object-contain"
        style={{ width: 'auto', height: 'auto', maxHeight: '22rem', backgroundColor: 'background' in motion ? motion.background : undefined }}
      />}
      {enabled && <div className="flex flex-wrap items-center justify-center gap-2">
        <button ref={toggleRef} type="button" onClick={toggle} aria-describedby={descriptionId}
          className="focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-calm-700 px-3 text-sm font-semibold text-calm-800">
          {mode === 'playing' ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
          {t(mode === 'loading' ? 'movementArt.motion.cancel' : mode === 'playing' ? 'movementArt.motion.pause' : mode === 'paused' ? 'movementArt.motion.resume' : mode === 'held' ? 'movementArt.motion.replay' : 'movementArt.motion.play')}
        </button>
        {active && <button ref={restoreRef} type="button" onClick={event => {
          restoreFocus.current = document.activeElement === event.currentTarget;
          setReducedNotice(false);
          setMode('idle');
        }}
          className="focus-ring inline-flex min-h-11 items-center justify-center rounded-md px-2 text-sm font-semibold text-calm-800 underline underline-offset-4">
          {t('movementArt.motion.staticArt')}
        </button>}
      </div>}
      {enabled && <p id={descriptionId} className="text-center text-xs text-slate-600">{(!active && idleDescription) || (description ?? t('movementArt.motion.note'))}</p>}
      {enabled && reducedNotice && <p role="status" className="text-center text-sm text-slate-600">{t(mode === 'paused' ? 'movementArt.motion.reducedPaused' : 'movementArt.motion.reducedCancelled')}</p>}
      {enabled && mode === 'failed' && <p role="status" className="text-center text-sm text-slate-600">{t('movementArt.motion.unavailable')}</p>}
    </div>
  );
}
