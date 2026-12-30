import { useRef, useSyncExternalStore } from 'react';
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
  const changed = (event: MediaQueryListEvent) => {
    // The renderer deliberately does not replay when reduction is lifted.
    // Reflect that stopped state so the next action can resume in one step.
    if (!event.matches && enabled) toggle();
    listener();
  };
  if (query.addEventListener) query.addEventListener('change', changed);
  else query.addListener(changed);
  return () => {
    if (query.removeEventListener) query.removeEventListener('change', changed);
    else query.removeListener(changed);
  };
}
function getReduced() {
  return typeof window !== 'undefined' && window.matchMedia(reducedQuery).matches;
}

export default function MotionPlaybackControl({ placement = 'standalone' }: { placement?: 'standalone' | 'mobile-more' | 'desktop-settings' }) {
  const { t } = useI18n();
  const on = useMotionPlaybackEnabled();
  const reduced = useSyncExternalStore(subscribeReduced, getReduced, () => false);
  const checked = on && !reduced;
  const menu = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  function close() {
    if (menu.current) menu.current.open = false;
    trigger.current?.focus();
  }
  const action = <button type="button" disabled={reduced} data-motion-page-control data-motion-enabled={checked}
    onClick={() => { toggle(); if (placement !== 'mobile-more') close(); }}
    className="focus-ring min-h-11 w-full rounded-md px-3 py-2 text-left text-sm font-semibold text-slate-700 disabled:opacity-75">
    {t(reduced ? 'movementArt.motion.pageControlReduced' : checked ? 'movementArt.motion.pause' : 'movementArt.motion.resume')}
  </button>;
  if (placement === 'mobile-more') return <div data-motion-more-setting className="rounded-md bg-slate-100">{action}</div>;
  return (
    <details ref={menu} data-motion-options className="relative" onKeyDown={event => {
      if (event.key === 'Escape' && menu.current?.open) {
        event.stopPropagation();
        event.preventDefault();
        close();
      }
    }}>
      <summary ref={trigger} aria-label={t('movementArt.motion.displayOptions')} title={t('movementArt.motion.displayOptions')}
        className={placement === 'desktop-settings' ? 'focus-ring inline-flex min-h-11 cursor-pointer items-center px-3 text-sm text-slate-600 underline' : 'focus-ring inline-flex min-h-11 min-w-12 cursor-pointer list-none items-center justify-center rounded-full border border-slate-200 bg-white/95 px-1 text-xl font-semibold text-slate-700 shadow-sm backdrop-blur'}>
        {placement === 'desktop-settings' ? t('movementArt.motion.displayOptions') : <span aria-hidden="true">⋯</span>}
      </summary>
      <div className={placement === 'desktop-settings' ? 'rounded-lg border border-slate-200 bg-white p-1' : 'absolute right-0 top-full z-50 mt-1 min-w-40 max-w-[calc(100vw-2rem)] rounded-lg border border-slate-200 bg-white p-1 shadow-lg'}>{action}</div>
    </details>
  );
}
