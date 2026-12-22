import { useLayoutEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { canEnterSession, canUpdateSavedSafety, getSafetyStatus, isSafetyGateCurrentForToday } from '../utils/safety';

export default function SafetyRouteGuard() {
  const location = useLocation();
  const safety = getSafetyStatus();
  const eligible = canEnterSession(safety);
  const [verified, setVerified] = useState<{ locationKey: string; ok: boolean } | null>(null);
  useLayoutEffect(() => {
    if (!eligible) return;
    setVerified({ locationKey: location.key, ok: canUpdateSavedSafety() });
  }, [eligible, location.key]);

  if (!isSafetyGateCurrentForToday(safety)) {
    return <Navigate to="/safety" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }

  if (!eligible) {
    return <Navigate to="/safety" replace />;
  }

  if (verified?.locationKey !== location.key) return null;
  if (!verified.ok) return <Navigate to="/safety" replace state={{ verificationBlocked: true }} />;
  return <Outlet />;
}
