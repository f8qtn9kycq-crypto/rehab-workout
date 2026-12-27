import { useSyncExternalStore } from 'react';
import { useI18n } from '../services/i18n';

// Page-level preference persists during navigation, never training/history or
// localStorage. A deliberate on/off transition is the only user restart.
let enabled = true;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function useMotionPlaybackEnabled() {
  return useSyncExternalStore(subscribe, () => enabled, () => true);
}
function toggle() {
  enabled = !enabled;
  listeners.forEach(listener => listener());
}
const reducedQuery = '(prefers-reduced-motion: reduce)';
function subscribeReduced(listener: () => void) {
  const query = window.matchMedia(reducedQuery);
  if (query.addEventListener) query.addEventListener('change', listener);
  else query.addListener(listener);
  return () => {
    if (query.removeEventListener) query.removeEventListener('change', listener);
    else query.removeListener(listener);
  };
}
function getReduced() {
  return typeof window !== 'undefined' && window.matchMedia(reducedQuery).matches;
}

export default function MotionPlaybackControl() {
  const { t } = useI18n();
  const on = useMotionPlaybackEnabled();
  const reduced = useSyncExternalStore(subscribeReduced, getReduced, () => false);
  const checked = on && !reduced;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={t(reduced ? 'movementArt.motion.pageControlReduced' : 'movementArt.motion.pageControl')}
      title={t(reduced ? 'movementArt.motion.pageControlReduced' : 'movementArt.motion.pageControl')}
      disabled={reduced}
      data-motion-page-control
      onClick={toggle}
      className="focus-ring inline-flex min-h-11 min-w-12 flex-col items-center justify-center rounded-full border border-slate-200 bg-white/95 px-1 text-xs font-semibold text-slate-700 shadow-sm backdrop-blur disabled:opacity-75"
    >
      <span>{t('movementArt.motion.pageControlShort')}</span>
      <span className={checked ? 'text-calm-700' : 'text-slate-600'}>{t(checked ? 'movementArt.motion.pageOn' : 'movementArt.motion.pageOff')}</span>
    </button>
  );
}
