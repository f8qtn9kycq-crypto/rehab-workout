import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { canEnterSession, getSafetyStatus, isSafetyGateCurrentForToday } from '../utils/safety';
import { ANKLE_MOBILITY_SAFETY_PATH } from '../utils/ankleMobilityRoutes';

export default function SafetyRouteGuard({ standaloneAnkle = false }: { standaloneAnkle?: boolean } = {}) {
  const location = useLocation();
  const safety = getSafetyStatus();
  const safetyPath = standaloneAnkle ? ANKLE_MOBILITY_SAFETY_PATH : '/safety';

  if (!isSafetyGateCurrentForToday(safety)) {
    if (standaloneAnkle) return <Navigate to={safetyPath} replace />;
    return <Navigate to="/safety" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }

  if (!canEnterSession(safety)) {
    if (standaloneAnkle) return <Navigate to={safetyPath} replace />;
    return <Navigate to="/safety" replace />;
  }

  return <Outlet />;
}
