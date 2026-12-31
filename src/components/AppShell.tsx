import { matchRoutes, Outlet, useLocation } from 'react-router-dom';
import { useI18n } from '../services/i18n';
import DesktopNav from './DesktopNav';
import MobileBottomNav from './MobileBottomNav';
import MotionPlaybackControl from './MotionPlaybackControl';
import { getExerciseMotion } from '../data/exerciseMotion';

export default function AppShell() {
  const location = useLocation();
  const { language, setLanguage, t } = useI18n();
  // Match the same router semantics as /exercise/:exerciseId, including
  // trailing slashes and decoded path parameters, so every cyclic detail
  // has its accessible stop control.
  const motionDetail = matchRoutes([{ path: '/exercise/:exerciseId' }], location)?.[0]?.params.exerciseId;
  const motionLibrary = location.pathname === '/exercises' && ['mode','bodyArea','favorites','purpose','q','group','pattern','function'].some(key => new URLSearchParams(location.search).has(key));
  const showMotionControl = motionLibrary || !!(motionDetail && getExerciseMotion(motionDetail));

  return (
    <div className="min-h-screen overflow-x-clip">
      <DesktopNav />
      <div className="app-language-switch safe-top fixed right-3 top-3 z-50 flex items-center gap-1 min-[769px]:right-5 min-[769px]:top-4">
        <div className="inline-grid grid-cols-2 gap-0.5 rounded-full border border-slate-200 bg-white/80 p-0.5 shadow-sm backdrop-blur" role="group" aria-label={t('app.languageGroup')}>
          <button
            type="button"
            onClick={() => setLanguage('zh-TW')}
            className={`focus-ring inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-xs font-bold ${
              language === 'zh-TW'
                ? 'bg-calm-700 text-white'
                : 'text-slate-600'
            }`}
            aria-label={t('app.switchToChinese')}
            aria-pressed={language === 'zh-TW'}
          >
            TW
          </button>
          <button
            type="button"
            onClick={() => setLanguage('en')}
            className={`focus-ring inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-xs font-bold ${
              language === 'en'
                ? 'bg-calm-700 text-white'
                : 'text-slate-600'
            }`}
            aria-label={t('app.switchToEnglish')}
            aria-pressed={language === 'en'}
          >
            EN
          </button>
        </div>
      </div>
      <main id="main-content" className="min-w-0">
        <Outlet />
      </main>
      {showMotionControl && <footer className="mx-auto hidden max-w-6xl px-6 pb-4 min-[769px]:block"><MotionPlaybackControl placement="desktop-settings" /></footer>}
      <MobileBottomNav currentPath={location.pathname} showMotionControl={showMotionControl} />
    </div>
  );
}
