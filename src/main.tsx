import BreathingRelatedPage from './pages/BreathingRelatedPage';
import React from 'react';
import ReactDOM from 'react-dom/client';
import EntryDemoPage from './pages/EntryDemoPage';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import AppShell from './components/AppShell';
import SafetyRouteGuard from './components/SafetyRouteGuard';
import AssessmentPage from './pages/AssessmentPage';
import { AnkleMobilityLanding, AnkleMobilityLegacyEntry, AnkleMobilityShell } from './pages/AnkleMobilityPage';
import { ANKLE_MOBILITY_MEASURE_PATH, ANKLE_MOBILITY_PATH, ANKLE_MOBILITY_SAFETY_PATH } from './utils/ankleMobilityRoutes';
import EducationPage from './pages/EducationPage';
import ExerciseDetailPage from './pages/ExerciseDetailPage';
import ExercisesPage from './pages/ExercisesPage';
import HomePage from './pages/HomePage';
import LogsPage from './pages/LogsPage';
import SorenessMapPage from './pages/SorenessMapPage';
import ManualWorkoutPage from './pages/ManualWorkoutPage';
import RoutinePage from './pages/RoutinePage';
import OnboardingPage from './pages/OnboardingPage';
import SafetyPage from './pages/SafetyPage';
import SessionPage from './pages/SessionPage';
import ScrollToTop from './components/ScrollToTop';
import { I18nProvider } from './services/i18n';
import './styles.css';
import { initializeManualReader } from './services/manualWorkoutReader';

void initializeManualReader();
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <I18nProvider>
      <BrowserRouter>
        <ScrollToTop />
        <Routes>
          <Route element={<AnkleMobilityShell />}>
            <Route path={ANKLE_MOBILITY_PATH} element={<AnkleMobilityLanding />} />
            <Route path={ANKLE_MOBILITY_SAFETY_PATH} element={<AnkleMobilityLegacyEntry />} />
            <Route path={ANKLE_MOBILITY_MEASURE_PATH} element={<AnkleMobilityLegacyEntry />} />
          </Route>
          <Route element={<AppShell />}>
            {__ENTRY_DEMO__ && <Route path="/demo-entry" element={<EntryDemoPage />} />}
            <Route path="/" element={<HomePage />} />
            <Route path="/onboarding" element={<OnboardingPage />} />
            <Route path="/safety" element={<SafetyPage />} />
            <Route path="/exercises" element={<ExercisesPage />} />
            <Route path="/shoulder-neck" element={<ExercisesPage standaloneShoulderNeck />} />
            <Route path="/breathing-related" element={<BreathingRelatedPage />} />
            <Route path="/exercise/:exerciseId" element={<ExerciseDetailPage />} />
            <Route element={<SafetyRouteGuard />}>
              <Route path="/assessment" element={<AssessmentPage />} />
              <Route path="/session/:exerciseId" element={<SessionPage />} />
            </Route>
            <Route path="/logs" element={<LogsPage />} />
            <Route path="/logs/body-response" element={<SorenessMapPage />} />
            <Route path="/logs/soreness" element={<SorenessMapPage />} />
            <Route path="/logs/new" element={<ManualWorkoutPage />} />
            <Route path="/routine" element={<RoutinePage />} />
            <Route path="/education" element={<EducationPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </I18nProvider>
  </React.StrictMode>,
);
