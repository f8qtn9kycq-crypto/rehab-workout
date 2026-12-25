#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

const rootDir = process.cwd();

const files = {
  main: 'src/main.tsx',
  styles: 'src/styles.css',
  safetyRouteGuard: 'src/components/SafetyRouteGuard.tsx',
  safetyGate: 'src/components/SafetyGate.tsx',
  redFlagChecklist: 'src/components/RedFlagChecklist.tsx',
  safetyUtils: 'src/utils/safety.ts',
  painRules: 'src/utils/painRules.ts',
  sessionSave: 'src/utils/sessionSave.ts',
  sessionTracker: 'src/components/SessionTracker.tsx',
  activeSessionPanel: 'src/components/ActiveSessionPanel.tsx',
  sessionPage: 'src/pages/SessionPage.tsx',
  logService: 'src/services/logService.ts',
  outcomeStorage: 'src/services/outcomeStorage.ts',
  assessmentStorage: 'src/services/assessmentStorage.ts',
  localStorageService: 'src/services/localStorageService.ts',
  i18nService: 'src/services/i18n.js',
  logsPage: 'src/pages/LogsPage.tsx',
  progressSummary: 'src/utils/progressSummary.ts',
  progressSummaryComponent: 'src/components/ProgressSummary.tsx',
  functionalOutcomeCheckIn: 'src/components/FunctionalOutcomeCheckIn.tsx',
  trainingLog: 'src/components/TrainingLog.tsx',
  localizedExercise: 'src/utils/localizedExercise.ts',
  recordsPresentation: 'src/utils/recordsPresentation.ts',
  exerciseIdentityVisual: 'src/components/ExerciseIdentityVisual.tsx',
  activityIdentityVisual: 'src/components/ActivityIdentityVisual.tsx',
  bodyTrainingEntry: 'src/components/BodyTrainingEntry.tsx',
  bodyMapSelector: 'src/components/BodyMapSelector.tsx',
  muscleMapSelector: 'src/components/MuscleMapSelector.tsx',
  assessmentPage: 'src/pages/AssessmentPage.tsx',
  exerciseFilter: 'src/components/ExerciseFilter.tsx',
  trainingLogStopReasons: 'src/utils/trainingLogStopReasons.ts',
  homePage: 'src/pages/HomePage.tsx',
  routinePage: 'src/pages/RoutinePage.tsx',
  mobileNav: 'src/components/MobileBottomNav.tsx',
  desktopNav: 'src/components/DesktopNav.tsx',
  onboardingFlow: 'src/components/OnboardingFlow.tsx',
  practiceCategoryLinks: 'src/components/PracticeCategoryLinks.tsx',
  weeklyRoutineBuilder: 'src/components/WeeklyRoutineBuilder.tsx',
  educationPage: 'src/pages/EducationPage.tsx',
  localeEn: 'src/locales/en.js',
  localeZh: 'src/locales/zh-TW.js',
  localDataLocale: 'src/locales/localData.js',
  rehabTypes: 'src/types/rehab.ts',
  exercisesData: 'src/data/exercises.ts',
  recommendationEngine: 'src/utils/recommendationEngine.ts',
};

function readSource(filePath) {
  return fs.readFileSync(path.join(rootDir, filePath), 'utf8');
}

function fail(message) {
  throw new Error(message);
}

function assertIncludes(source, value, label) {
  if (!source.includes(value)) {
    fail(`${label}: expected to find ${JSON.stringify(value)}`);
  }
}

function assertNotIncludes(source, value, label) {
  if (source.includes(value)) {
    fail(`${label}: expected not to find ${JSON.stringify(value)}`);
  }
}

function assertMatch(source, pattern, label) {
  if (!pattern.test(source)) {
    fail(`${label}: expected ${pattern}`);
  }
}

function assertFileExists(filePath, label = filePath) {
  if (!fs.existsSync(path.join(rootDir, filePath))) {
    fail(`${label}: missing file`);
  }
}

function section(name, checks) {
  checks();
  console.log(`pass: ${name}`);
}

Object.values(files).forEach((filePath) => assertFileExists(filePath));

const source = Object.fromEntries(
  Object.entries(files).map(([key, filePath]) => [key, readSource(filePath)]),
);

section('app shell and routed pages are present', () => {
  assertIncludes(source.main, 'ReactDOM.createRoot', 'React app boot');
  assertIncludes(source.main, '<BrowserRouter>', 'SPA router');
  assertIncludes(source.main, '<Route path="/" element={<HomePage />} />', 'home route');
  assertIncludes(source.main, '<Route path="/safety" element={<SafetyPage />} />', 'safety route');
  assertIncludes(source.main, '<Route path="/logs" element={<LogsPage />} />', 'logs route');
  assertIncludes(source.main, '<Route path="/education" element={<EducationPage />} />', 'education route');
  assertIncludes(source.main, '<Route path="*" element={<Navigate to="/" replace />} />', 'fallback route');
});

section('SafetyRouteGuard protects assessment and session while browse remains readable', () => {
  const guardStart = source.main.indexOf('<Route element={<SafetyRouteGuard />}>');
  const guardEnd = source.main.indexOf('</Route>', guardStart);
  const guardedRoutes = source.main.slice(guardStart, guardEnd);

  assertIncludes(source.main, '<Route element={<SafetyRouteGuard />}>', 'guard wrapper');
  assertIncludes(guardedRoutes, '<Route path="/assessment" element={<AssessmentPage />} />', 'assessment route inside guard');
  assertIncludes(source.main, '<Route path="/exercises" element={<ExercisesPage />} />', 'exercise library route remains available for browsing');
  assertIncludes(source.main, '<Route path="/exercise/:exerciseId" element={<ExerciseDetailPage />} />', 'exercise detail route remains available for browsing');
  assertNotIncludes(guardedRoutes, '<Route path="/exercises" element={<ExercisesPage />} />', 'exercise library route stays outside guard');
  assertNotIncludes(guardedRoutes, '<Route path="/exercise/:exerciseId" element={<ExerciseDetailPage />} />', 'exercise detail route stays outside guard');
  assertIncludes(guardedRoutes, '<Route path="/session/:exerciseId" element={<SessionPage />} />', 'session route inside guard');
  assertIncludes(source.safetyRouteGuard, 'isSafetyGateCurrentForToday(safety)', 'today safety check');
  assertIncludes(source.safetyRouteGuard, 'canEnterSession(safety)', 'blocked safety check');
  assertIncludes(source.safetyRouteGuard, 'to="/safety"', 'unsafe redirect target');
});

section('assessment progressively reuses a preselected body area', () => {
  assertIncludes(source.assessmentPage, 'const hasPreselectedBodyArea = isBodyArea(bodyAreaParam)', 'valid query body area is detected');
  assertIncludes(source.assessmentPage, "useState(!hasPreselectedBodyArea)", 'preselected body area starts collapsed');
  assertIncludes(source.assessmentPage, "useState<'condition' | 'settings'>('condition')", 'today setup starts with current condition');
  assertIncludes(source.assessmentPage, "setStep('settings')", 'condition continues to training settings');
  assertIncludes(source.assessmentPage, "setStep('condition')", 'settings can return without losing inputs');
  assertIncludes(source.assessmentPage, 'aria-pressed={equipment.includes(item.id)}', 'equipment choices expose selected state');
  assertIncludes(source.assessmentPage, 'aria-pressed={sessionLength === length}', 'session length choices expose selected state');
  assertIncludes(source.assessmentPage, 'saveAssessment({ bodyArea, pain, confidence, functionalBaseline, equipment, sessionLength, mode', 'existing assessment storage contract is preserved');
  assertIncludes(source.assessmentPage, 'to={`/exercises?mode=recommended&bodyArea=${bodyArea}`}', 'existing recommendation entry route is preserved');
});

section('red flags still block training and none-of-above stays exclusive', () => {
  assertIncludes(source.safetyUtils, 'blocked: input.redFlags.length > 0', 'red flags block status');
  assertIncludes(source.safetyUtils, 'return isSafetyGateCurrentForToday(status) && !status.blocked', 'blocked status prevents entry');
  assertIncludes(source.safetyGate, 'if (!nextStatus.blocked) navigate(from)', 'blocked safety gate does not navigate forward');
  assertIncludes(source.redFlagChecklist, 'onNoneChange(false)', 'choosing a red flag clears none-of-above');
  assertIncludes(source.redFlagChecklist, 'if (nextSelected) onChange([])', 'choosing none-of-above clears red flags');
});

section('pain rules and required pain inputs are preserved', () => {
  assertIncludes(source.painRules, 'recoveryModeAbove: 3', 'pain >3 recovery threshold');
  assertIncludes(source.painRules, 'blockSessionAt: 6', 'pain >=6 stop threshold');
  assertIncludes(source.painRules, 'afterSessionWarningIncrease: 2', 'pain-after warning delta');
  assertIncludes(source.painRules, 'pain !== null', 'pain zero remains valid');
  assertIncludes(source.sessionTracker, 'useState<number | null>(null)', 'pain state starts unset');
  assertIncludes(source.sessionTracker, 'const painBlocksStart = shouldStopForPain(painBefore)', 'pain-before stop check');
  assertIncludes(source.sessionTracker, 'const canStart = hasPainValue(painBefore) && !painBlocksStart', 'pain-before required to start');
  assertIncludes(source.sessionTracker, 'const canSaveLog = hasPainValue(painBefore) && hasPainValue(painAfter)', 'pain-before and pain-after required to save');
  assertIncludes(source.sessionTracker, 'if (!hasPainValue(painBefore) || !hasPainValue(painAfter)) return', 'save guard requires both pain values');
  assertIncludes(source.sessionTracker, "t('session.painRequiredBefore')", 'pain-before required copy');
  assertIncludes(source.sessionTracker, "t('session.painRequiredAfter')", 'pain-after required copy');
  assertIncludes(source.sessionTracker, 'shouldWarnForPainIncrease(painBefore, painAfter)', 'pain-after increase warning');
});

section('static heat recovery shows neutral copy and preserves the existing TW option', () => {
  assertIncludes(source.sessionTracker, "const isStaticHeat = exercise.id === 'neck-heat-relax'", 'scope to exact static heat ID');
  assertIncludes(source.sessionTracker, "isStaticHeat && language === 'en' ? undefined : exercise.regressions?.[0]", 'only English heat regression fallback is suppressed');
  assertIncludes(source.sessionTracker, "t(isStaticHeat ? 'session.staticHeatRecoveryCopy' : 'session.recoveryCopy')", 'heat-specific pre-session recovery text');
  assertIncludes(source.activeSessionPanel, "t(isStaticHeat ? 'session.staticHeatRecoveryActive' : 'session.recoveryActive')", 'heat-specific checked recovery banner');
  assertIncludes(source.localeEn, "staticHeatRecoveryCopy: 'Pain is above 3 today. Recovery mode is suggested.'", 'English neutral recovery suggestion');
  assertIncludes(source.localeEn, "staticHeatRecoveryActive: 'Recovery mode is on.'", 'English neutral recovery status');
  assertIncludes(source.localeZh, "staticHeatRecoveryCopy: '疼痛大於 3 分。建議今天採用恢復模式。'", 'TW neutral recovery suggestion');
  assertIncludes(source.localeZh, "staticHeatRecoveryActive: '已開啟恢復模式。'", 'TW neutral recovery status');
  assertIncludes(source.sessionTracker, 'recoveryMode: useRecoveryMode', 'existing recovery record flag retained');
});

section('static heat active guidance and progress hide repetitions in both modes', () => {
  assertIncludes(source.activeSessionPanel, "const isStaticHeat = exercise.id === 'neck-heat-relax'", 'only static heat is special-cased');
  assertIncludes(source.activeSessionPanel, "t(isStaticHeat ? 'session.staticHeatActiveHint' : 'session.activeHint')", 'heat uses neutral guidance, movement keeps original');
  assertIncludes(source.activeSessionPanel, "t(isStaticHeat ? 'session.staticHeatProgressA11y' : 'session.progressA11y'", 'accessible heat progress does not announce reps');
  assertIncludes(source.activeSessionPanel, "isStaticHeat ? t('session.staticHeatInstruction') : t('session.repInstruction', { reps: exercise.reps })", 'visible heat progress does not announce reps');
  assertIncludes(source.localeEn, "staticHeatActiveHint: 'Remove the heat and stop right away if it feels too hot, burns, or causes discomfort, sharp pain, numbness, or dizziness.'", 'preserve English stop symptoms');
  assertIncludes(source.localeZh, "staticHeatActiveHint: '過熱、皮膚灼熱、不適、尖銳疼痛、麻木或頭暈，請立即移開熱源並停止。'", 'preserve TW stop symptoms');
  assertIncludes(source.localeEn, "staticHeatInstruction: 'Heat and relaxation'", 'English heat label');
  assertIncludes(source.localeZh, "staticHeatInstruction: '熱敷與放鬆'", 'TW heat label');
  assertIncludes(source.localeEn, "staticHeatProgressA11y: 'Current set {set} of {sets}. Heat and relaxation.'", 'English non-repetition accessible label');
  assertIncludes(source.localeZh, "staticHeatProgressA11y: '目前第 {set} 組，共 {sets} 組。熱敷與放鬆。'", 'TW non-repetition accessible label');
});

section('static heat safety warnings have bilingual parity and preserve its current dose', () => {
  function evaluateModule(file) {
    const exports = {};
    const js = ts.transpileModule(readSource(file), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
    vm.runInNewContext(js, { exports }, { timeout: 1000 });
    return exports;
  }
  const { exercises } = evaluateModule('src/data/exercises.ts');
  const { getEnglishExerciseContent } = evaluateModule('src/data/exerciseTranslations.ts');
  const heat = exercises.find(e => e.id === 'neck-heat-relax');
  const en = getEnglishExerciseContent(heat);
  if (heat.sets !== 1 || heat.reps !== 1 || heat.holdSeconds !== 900 || heat.restSeconds !== 0 || heat.sourceRef !== 'shoulder_neck_rehab_latest.html' || en.durationText !== '15 min') fail('legacy heat dose/source fields changed in the safety-copy slice');
  const other = getEnglishExerciseContent(exercises.find(e => e.id === 'neck-rotation-stretch'));
  assertIncludes(other.cautions.join(' '), 'Move gently and avoid forcing the neck.', 'neighbor movement retains its original fallback');
  assertNotIncludes(other.cautions.join(' '), 'electric blanket', 'no heat warning leak to movement');
  if (heat.cautions.length !== 4 || en.cautions.length !== 4 || heat.stopRules.length !== 2 || en.stopRules.length !== 2) fail('heat-specific warnings missing');
  for (const [e, expectations] of [[heat, [/燙傷/, /糖尿病/, /溫度感覺遲鈍/, /急性受傷/, /傷口/, /睡眠時勿熱敷/, /電熱毯僅供保暖/, /立即移開熱源/, /尖銳疼痛/, /麻木/, /頭暈/, /延伸至手臂/]], [en, [/burns/, /diabetes/, /reduced temperature sensation/, /acute injury/, /wound/, /while asleep/, /blanket is for warmth/, /Remove the heat immediately/, /sharp pain/, /numbness/, /dizziness/, /spreading into the arm/]]]) {
    const warnings = [...e.cautions, ...e.stopRules].join(' ');
    for (const expected of expectations) assertMatch(warnings, expected, 'heat warning parity');
  }
  assertNotIncludes(heat.steps.join(' '), '40 到 45', 'unverified temperature removed from actionable instruction');
  assertNotIncludes(heat.steps.join(' '), '電熱毯', 'ordinary blanket not recommended');
  assertIncludes(source.sessionTracker, '{isStaticHeat ? (', 'heat-only pre-start caution display');
  assertIncludes(source.sessionTracker, 'id="heat-safety-title"', 'pre-start warning heading');
  assertIncludes(source.sessionTracker, 'exercise.cautions.map(caution =>', 'pre-start warnings use localized exercise data');
});

section('active session keeps one primary action and progressive safety details', () => {
  assertIncludes(source.sessionTracker, '<ActiveSessionPanel', 'session tracker delegates presentation without changing its state machine');
  assertIncludes(source.activeSessionPanel, "resting ? onNextSet : onCompleteSet", 'resting state switches the primary action');
  assertNotIncludes(source.activeSessionPanel, 'disabled={resting}', 'resting state does not show a disabled completion action');
  assertIncludes(source.activeSessionPanel, '<details', 'full instructions use a native disclosure');
  assertIncludes(source.activeSessionPanel, 'exercise.steps[0]', 'one current cue stays visible');
  assertIncludes(source.activeSessionPanel, 'exercise.cautions.map', 'cautions remain available during training');
  assertIncludes(source.activeSessionPanel, 'exercise.stopRules.map', 'stop rules remain available during training');
  assertIncludes(source.activeSessionPanel, 'min-h-12', 'primary action meets the mobile touch target');
  assertIncludes(source.activeSessionPanel, "t('session.stopSession')", 'stop training remains visible');
  assertIncludes(source.activeSessionPanel, 'session-action-dock', 'session actions use the shared mobile navigation offset');
  assertIncludes(source.styles, '--mobile-bottom-nav-offset', 'mobile navigation exposes a shared offset token');
  assertIncludes(source.mobileNav, "root.style.setProperty('--mobile-more-nav-panel-height'", 'expanded More navigation publishes its measured panel height');
  assertIncludes(source.mobileNav, "root.classList.add('mobile-more-nav-open')", 'expanded More navigation exposes its open state without relying on :has support');
  assertIncludes(source.mobileNav, "root.classList.remove('mobile-more-nav-open')", 'expanded More navigation clears its open state');
  assertIncludes(source.mobileNav, 'new ResizeObserver(updatePanelHeight)', 'expanded More navigation tracks responsive panel height changes');
  assertIncludes(source.styles, '--mobile-more-nav-panel-height', 'expanded More navigation height uses a shared token');
  assertIncludes(source.styles, '--mobile-page-padding-bottom: 104px', 'mobile page spacing uses a named shared token');
  assertIncludes(source.styles, ':root.mobile-more-nav-open .session-action-dock', 'expanded More navigation lifts session actions above the panel');
  assertIncludes(source.styles, ':root.mobile-more-nav-open .page', 'expanded More navigation reserves scroll space for session and form content');
  assertNotIncludes(source.styles, ':has(', 'expanded More navigation does not depend on Safari :has support');
  assertNotIncludes(source.styles, '.desktop-nav a,\n.desktop-nav button,\n.mobile-bottom-nav a,', 'mobile navigation height does not alter desktop navigation');
  assertNotIncludes(source.activeSessionPanel, '64px', 'session action offset is not duplicated as a magic number');
});

section('LocalStorage readers fail soft and preserve app keys', () => {
  assertIncludes(source.localStorageService, "'rehab.trainingLogs.v1'", 'training log key preserved');
  assertIncludes(source.localStorageService, "'rehab.trainingLogs.v2'", 'ten-point training log key preserved');
  assertIncludes(source.localStorageService, "'rehab.functionalOutcomes.v1'", 'outcome key preserved');
  assertIncludes(source.localStorageService, "'rehab.functionalOutcomes.v2'", 'ten-point outcome key preserved');
  assertIncludes(source.localStorageService, "'rehab.safetyGate.v1'", 'safety key preserved');
  assertIncludes(source.localStorageService, "'rehab.onboardingSeen.v1'", 'onboarding key preserved');
  assertIncludes(source.localStorageService, "'rehab.assessment.v1'", 'assessment key preserved');
  assertIncludes(source.localStorageService, 'safeReadJson', 'safe JSON reader exists');
  assertIncludes(source.localStorageService, 'catch', 'localStorage helper catches browser/storage failures');
  assertIncludes(source.safetyUtils, 'safeReadJson', 'safety status uses safe JSON reader');
  assertIncludes(source.assessmentStorage, 'getSavedAssessment', 'assessment reader is centralized');
  assertIncludes(source.assessmentStorage, 'normalizeAssessment', 'assessment reader normalizes stored data');
});

section('session logs persist with required fields and refresh-safe readers', () => {
  assertIncludes(source.logService, "const LEGACY_LOG_KEY = 'rehab.trainingLogs.v1'", 'legacy training log storage key preserved');
  assertIncludes(source.logService, "const LOG_KEY = 'rehab.trainingLogs.v2'", 'ten-point training log storage key');
  assertIncludes(source.logService, 'rawDifficultyRating * 2', 'migrate legacy five-point effort to ten-point values');
  assertIncludes(source.logService, 'normalizeLog(log, !hasV2Data)', 'normalize persisted logs with legacy scale awareness');
  assertIncludes(source.logService, 'safeReadJson<unknown>(hasV2Data ? LOG_KEY : LEGACY_LOG_KEY, [])', 'read current or legacy logs through safe storage helper');
  assertIncludes(source.logService, 'safeSetItem(LOG_KEY, JSON.stringify(logs))', 'write logs through safe storage helper');
  assertIncludes(source.logService, 'isBodyArea', 'invalid log body areas ignored safely');
  assertIncludes(source.logService, 'isExerciseType', 'invalid log types ignored safely');
  assertIncludes(source.logService, 'isExerciseLevel', 'invalid log levels ignored safely');
  [
    'painBefore',
    'painAfter',
    'stoppedEarly',
    'stopReason',
    'recoveryMode',
    'painDelta',
  ].forEach((field) => {
    assertIncludes(source.logService, field, `training log preserves ${field}`);
    assertIncludes(source.rehabTypes, field, `TrainingLogEntry type includes ${field}`);
  });
  assertIncludes(source.trainingLogStopReasons, "export const EARLY_STOP_REASON_CODE = 'early_stop'", 'stable early-stop reason code exists');
  assertIncludes(source.trainingLogStopReasons, "export const USER_EXIT_REASON_CODE = 'user_exit'", 'stable user-exit reason code exists');
  assertIncludes(source.trainingLogStopReasons, 'return stoppedEarly && !trimmedReason && !trimmedNotes ? EARLY_STOP_REASON_CODE : trimmedReason', 'blank built-in early stop saves stable code only when notes are also blank');
  assertIncludes(source.trainingLogStopReasons, 'legacyEarlyStopReasonLabels.has(stopReason)', 'legacy translated early-stop labels are localized at render time');
  assertIncludes(source.sessionTracker, 'normalizeStopReasonForSave(stopReason, stoppedEarly, notes)', 'session save normalizes built-in stop reason while preserving notes fallback');
  assertIncludes(source.trainingLog, 'getLocalizedStopReasonLabel(log, t)', 'training history localizes built-in stop reasons');
  assertIncludes(source.sessionTracker, 'persistSessionLogOnce(saveInProgressRef, log, saveLog)', 'session confirmation uses the behavioral duplicate-save guard');
  assertIncludes(source.sessionSave, "if (lock.current) return 'duplicate'", 'duplicate session save activation is blocked synchronously');
  assertIncludes(source.sessionSave, "return 'failed'", 'failed session persistence is reported for retry');
  assertIncludes(source.sessionTracker, "t('session.saveError')", 'session exposes local save failure without claiming success');
  assertIncludes(source.sessionTracker, "setPhase('saved')", 'session completion confirms the saved state before navigation');
  assertIncludes(source.sessionTracker, 'hasRecentOutcome(getOutcomeEntries(), log.bodyArea)', 'saved next step uses same-area recent outcome rules');
  assertIncludes(source.sessionTracker, "savedLog.stoppedEarly ? 'session.savedStoppedEarly' : 'session.savedCompleted'", 'saved confirmation distinguishes completed and stopped-early sessions');
  assertIncludes(source.sessionTracker, "needsOutcomeCheckIn ? addOutcomeNow : returnHome", 'saved confirmation exposes one contextual primary action');
  assertIncludes(source.sessionTracker, "navigate('/logs')", 'saved session routes to logs');
});

section('functional outcomes persist and progress renders from stored data', () => {
  assertIncludes(source.outcomeStorage, "const LEGACY_OUTCOME_KEY = 'rehab.functionalOutcomes.v1'", 'legacy outcome storage key preserved');
  assertIncludes(source.outcomeStorage, "const OUTCOME_KEY = 'rehab.functionalOutcomes.v2'", 'ten-point outcome storage key');
  assertIncludes(source.outcomeStorage, 'safeReadJson<unknown>(hasV2Data ? OUTCOME_KEY : LEGACY_OUTCOME_KEY, [])', 'read current or legacy outcomes through safe storage helper');
  assertIncludes(source.outcomeStorage, 'safeSetItem(OUTCOME_KEY, JSON.stringify(outcomes))', 'write outcomes through safe storage helper');
  assertIncludes(source.outcomeStorage, 'rawScore * 2', 'migrate legacy five-point outcomes to ten-point values');
  assertIncludes(source.outcomeStorage, 'score === null', 'zero remains a valid ten-point outcome score');
  assertIncludes(source.outcomeStorage, 'normalizeOutcome(entry, !hasV2Data)', 'normalize persisted outcomes with legacy scale awareness');
  assertIncludes(source.logsPage, 'getLogs()', 'logs page reads logs');
  assertIncludes(source.logsPage, 'getOutcomeEntries()', 'logs page reads outcomes');
  assertIncludes(source.logsPage, 'buildWeeklyProgressSummary(logs, outcomes)', 'logs page builds progress summary');
  assertIncludes(source.localizedExercise, 'getLocalizedTrainingLogTitle(', 'localized saved-log title helper exists');
  assertIncludes(source.localizedExercise, 'getExerciseById(log.exerciseId)', 'saved logs localize from stable exercise id');
  assertIncludes(source.logsPage, 'buildRecordsPresentation(logs, activities, outcomes, new Date(), manualWorkouts)', 'Records unifies guided logs, activities, and manual workouts through the presentation adapter');
  assertIncludes(source.recordsPresentation, "source: 'training'", 'presentation adapter includes guided sessions');
  assertIncludes(source.recordsPresentation, "source: 'activity'", 'presentation adapter includes standalone activities');
  assertIncludes(source.recordsPresentation, "source: 'manual'", 'presentation adapter includes retrospective workouts');
  assertIncludes(source.recordsPresentation, '.filter(log => !linkedLogIds.has(log.id))', 'logs linked to a resistance aggregate are not duplicated');
  assertIncludes(source.exerciseIdentityVisual, 'getLocalizedTrainingLogTitle(log, language', 'exercise visual uses localized saved-log title');
  assertIncludes(source.exerciseIdentityVisual, "muscles: '/exercise-visuals/hip-sit-to-stand-muscles.svg'", 'supported resistance visual includes a separate muscle map');
  assertIncludes(source.exerciseIdentityVisual, '<WorkoutMovementArt id={sourceExercise.id}', 'supported resistance visual uses canonical movement art');
  assertNotIncludes(source.exerciseIdentityVisual, '/hip-sit-to-stand.svg', 'obsolete second pose system stays removed');
  assertIncludes(source.exerciseIdentityVisual, 'onError={() => markFailed(item.kind)}', 'each exercise image has an independent failure fallback');
  assertIncludes(source.exerciseIdentityVisual, "t('exerciseVisual.primaryLabel')", 'exercise visual keeps a textual primary-region label');
  assertIncludes(source.exerciseIdentityVisual, "t('exerciseVisual.secondaryLabel')", 'exercise visual keeps a textual secondary-region label');
  assertIncludes(source.activityIdentityVisual, 'const Icon = isCycling ? Bike : Dumbbell', 'cycling uses one dedicated cycling icon mapping');
  assertIncludes(source.activityIdentityVisual, "'activityVisual.cyclingAlt'", 'cycling icon has a localized accessible name');
  assertNotIncludes(source.activityIdentityVisual, 'muscleMap', 'cycling activity visual does not render a muscle map');
  assertIncludes(source.logsPage, '<ActivityIdentityVisual activity={item.activity} />', 'Records uses the unified standalone activity visual');
  assertIncludes(source.sessionTracker, '<ExerciseIdentityVisual exercise={exercise} />', 'record input and saved confirmation share the exercise visual');
  assertIncludes(source.logsPage, '<ProgressSummary summary={summary} />', 'progress summary renders');
  assertIncludes(source.logsPage, '<FunctionalOutcomeCheckIn outcomes={outcomes} onSave={saveOutcome} />', 'outcome check-in renders');
  assertIncludes(source.logsPage, '<TrainingLog logs={[item.log]} onLogsChange={setLogs} />', 'filtered training log renders and refreshes after set-detail edits');
  assertIncludes(source.trainingLog, '<ExerciseIdentityVisual log={log} compact />', 'training history uses the shared localized exercise identity');
  assertIncludes(source.logService, 'updateTrainingLogSets', 'set-detail edits update an existing training log');
  assertIncludes(source.sessionTracker, "item === 'dumbbell' || item === 'kettlebell'", 'set details are optional and limited to loadable strength sessions');
});

section('body entry separates training goals from sore-area guidance', () => {
  assertIncludes(source.bodyTrainingEntry, "t('bodyEntry.modeLabel')", 'body entry exposes an accessible goal group label');
  assertIncludes(source.bodyTrainingEntry, 't(`bodyEntry.${kind}Hint`)', 'body entry explains the selected goal before the body map');
  assertIncludes(source.localeZh, "rehab: '復健'", 'zh-TW uses concise rehab mode copy');
  assertIncludes(source.localeZh, "resistance: '重訓'", 'zh-TW uses concise strength mode copy');
  assertIncludes(source.localeZh, "cycling: '騎車'", 'zh-TW uses concise cycling mode copy');
  assertIncludes(source.localeEn, "rehab: 'Rehab'", 'English uses concise rehab mode copy');
  assertIncludes(source.localeEn, "resistance: 'Strength'", 'English uses concise strength mode copy');
  assertIncludes(source.localeEn, "cycling: 'Cycling'", 'English uses concise cycling mode copy');
  assertIncludes(source.localeZh, "legs: '下肢'", 'zh-TW names the combined hip and leg region as lower body');
  assertIncludes(source.localeEn, "legs: 'Lower body'", 'English names the combined hip and leg region as lower body');
  assertIncludes(source.muscleMapSelector, 'M101 205 Q140 220 179 205', 'lower-body highlight includes the hip region');
});

section('Records keeps one clear start action and catalog-only exercises stay out of recommendations', () => {
  assertIncludes(source.logsPage, "t('logs.startTraining')", 'Records exposes one localized start-training CTA');
  assertIncludes(source.logsPage, 'to="/exercises?mode=all"', 'Records sends exercise discovery to the library');
  assertNotIncludes(source.logsPage, '<BodyTrainingEntry', 'Records does not duplicate the full exercise discovery surface');
  assertIncludes(source.rehabTypes, 'catalogOnly?: boolean', 'exercise schema marks catalog-only content explicitly');
  assertIncludes(source.exercisesData, "sourceRef: 'catalog-only: reviewed-content-needed'", 'catalog-only exercise content is traceable');
  assertIncludes(source.exercisesData, 'catalogOnly: true', 'catalog-only exercises are marked in data');
  assertIncludes(source.recommendationEngine, 'if (exercise.catalogOnly) return false', 'recommendations exclude catalog-only exercises');
});

section('assessment and exercise library reuse the interactive body map', () => {
  assertIncludes(source.assessmentPage, '<BodyMapSelector selected={bodyArea}', 'assessment selects the saved body area with the shared body map');
  assertIncludes(source.exerciseFilter, '<BodyMapSelector', 'exercise library filters with the shared body map');
  assertIncludes(source.exerciseFilter, 'availability={availability.bodyArea}', 'exercise body map keeps count-aware availability');
  assertIncludes(source.bodyMapSelector, 'disabled={disabled}', 'shared body map disables unavailable unselected areas');
  assertIncludes(source.bodyMapSelector, 'aria-label={accessibleLabel}', 'shared body map exposes area and availability labels');
  assertIncludes(source.bodyMapSelector, 'd={geometry.regions[area]}', 'rehab body map highlights selectable body regions directly');
  assertIncludes(source.bodyMapSelector, 'fillOpacity={active ? 0.42 : disabled ? 0.12 : 0.2}', 'selectable rehab regions stay visibly light while the selected region is slightly darker');
  assertIncludes(source.bodyMapSelector, 'fillRule="evenodd"', 'body outline remains the final vector line-art layer');
  assertIncludes(source.bodyMapSelector, 'clipPath={`url(#${clipId})`}', 'visual and hit regions are clipped to the same body outline');
  assertIncludes(source.bodyMapSelector, 'useId()', 'multiple selectors keep independent SVG clip IDs');
  assertIncludes(source.bodyMapSelector, 'min-h-11', 'native region buttons preserve 44px touch targets');
  assertIncludes(source.bodyMapSelector, 'focus-visible:stroke-calm-900', 'keyboard focus remains visible on the interactive body region');
  assertNotIncludes(source.bodyMapSelector, 'className={`focus-ring absolute', 'rehab body map does not overlay text boxes on the body');
  assertNotIncludes(source.bodyMapSelector, "t(value ? 'bodyEntry.back' : 'bodyEntry.front')", 'rehab body map does not offer an unnecessary front/back switch');
  assertIncludes(source.muscleMapSelector, "t(value ? 'bodyEntry.back' : 'bodyEntry.front')", 'resistance muscle map keeps the front/back switch');
});

section('clear local data is explicit and confirmed', () => {
  assertIncludes(source.localStorageService, 'clearRehabLocalData', 'clear local data helper exists');
  assertIncludes(source.logsPage, 'window.confirm', 'clear local data requires confirmation');
  assertIncludes(source.logsPage, 'clearRehabLocalData()', 'clear action calls storage helper');
  assertIncludes(source.logsPage, "t('logs.clearLocalDataConfirm')", 'clear confirmation is localized');
  assertIncludes(source.localDataLocale, 'clearLocalDataTitle', 'clear local data zh-TW/en copy exists');
});


section('first-run onboarding stays focused on safe start basics', () => {
  const englishOnboarding = source.localeEn.match(/onboarding:\s*\{[\s\S]*?\n  \},/)?.[0] ?? '';
  const zhOnboarding = source.localeZh.match(/onboarding:\s*\{[\s\S]*?\n  \},/)?.[0] ?? '';

  assertIncludes(source.onboardingFlow, '<ol', 'onboarding presents the original ordered steps');
  assertIncludes(source.onboardingFlow, 'headingId="onboarding-practice-options"', 'new users can choose a practice without assessing first');
  assertIncludes(source.assessmentPage, 'headingId="assessment-practice-options"', 'assessment has a visible browse exit');
  for (const path of ['purpose=rehab', 'purpose=strength', 'href="/breathing/index.html"']) {
    assertIncludes(source.practiceCategoryLinks, path, 'existing practice destination');
  }
  if (/safeSetItem|localStorage|\/session\//.test(source.practiceCategoryLinks)) fail('practice browse must not write or open a session');
  for (const icon of ['HeartPulse', 'Dumbbell', 'Wind']) {
    const decorative = `<${icon} size={18} aria-hidden="true" />`;
    assertIncludes(source.practiceCategoryLinks, decorative, 'browse uses the same decorative icon as Home');
  }


  assertIncludes(source.onboardingFlow, "navigate('/safety')", 'onboarding starts with safety');
  assertIncludes(source.onboardingFlow, "t('onboarding.steps')", 'steps remain localized');
  if (source.onboardingFlow.includes('BodyAreaSelector')) fail('onboarding should not require an early body-area choice');
  assertIncludes(source.redFlagChecklist, "t('safety.whyBody')", 'safety disclosure explains why questions are required');
  assertIncludes(source.redFlagChecklist, "t('safety.fullDetails')", 'full warning copy has a visible disclosure');
  assertIncludes(source.redFlagChecklist, 'aria-describedby={`${flag.id}-description`}', 'checkboxes retain exact described-by reference');
  assertIncludes(source.redFlagChecklist, 'id={`${flag.id}-description`}', 'exact explanation labels keep the IDs');
  assertIncludes(source.sessionPage, 'isSafetyGateCurrentForToday(safety)', 'session checks current safety');
  assertIncludes(englishOnboarding, 'Start safety check', 'English single CTA');
  assertIncludes(zhOnboarding, '開始安全確認', 'zh-TW single CTA');
  ['Pick level', 'Log result'].forEach((outdatedStep) => {
    if (englishOnboarding.includes(outdatedStep)) {
      fail(`onboarding should not expose outdated first-run step ${JSON.stringify(outdatedStep)}`);
    }
  });
  ['選擇難度', '記錄結果'].forEach((outdatedStep) => {
    if (zhOnboarding.includes(outdatedStep)) {
      fail(`onboarding should not expose outdated first-run step ${JSON.stringify(outdatedStep)}`);
    }
  });
});

section('routine builder and education pages remain reachable', () => {
  assertIncludes(source.routinePage, '<WeeklyRoutineBuilder />', 'dedicated page renders unchanged routine builder');
  assertIncludes(source.main, '<Route path="/routine" element={<RoutinePage />} />', 'routine route exists');
  assertIncludes(source.mobileNav, "to: '/routine'", 'routine reachable from mobile More');
  assertIncludes(source.desktopNav, "to: '/routine'", 'routine reachable on desktop');
  if (source.homePage.includes('WeeklyRoutineBuilder') || source.homePage.includes('home.summaryLabel')) fail('home must not render routine or summary clutter');
  if ((source.homePage.match(/to=\{next.to\}/g) ?? []).length !== 1) fail('home must keep exactly one primary Today link');
  if (source.homePage.includes('to="/logs/new"')) fail('retrospective Quick Log belongs in Records');
  assertIncludes(source.homePage, '<PracticeCategoryGrid />', 'Home renders the shared practice grid');
  assertIncludes(source.practiceCategoryLinks, '<PracticeCategoryGrid />', 'onboarding and assessment render the shared practice grid');
  const practiceDestinations = [
    'href="/breathing/index.html"',
    'to="/exercises?mode=all&bodyArea=all&purpose=rehab"',
    'to="/exercises?mode=all&bodyArea=all&purpose=strength"',
  ];
  const practicePositions = practiceDestinations.map(destination => source.practiceCategoryLinks.indexOf(destination));
  if (practicePositions.some((position, index) => position < 0 || (index > 0 && position <= practicePositions[index - 1]))) {
    fail('the shared practice order must be breathing, rehab, strength');
  }
  assertMatch(source.homePage, /<details[^>]*>[\s\S]*<ActivityTracking[^\n]*\/>[\s\S]*<\/details>/, 'activity form stays behind native disclosure');
  assertIncludes(source.weeklyRoutineBuilder, 'weeklyRoutines', 'routine definitions');
  assertIncludes(source.weeklyRoutineBuilder, "to={`/session/${exercise.id}`}", 'routine starts existing session route');
  assertIncludes(source.weeklyRoutineBuilder, "t('weeklyRoutine.sessionGuardHint')", 'routine includes safety guard hint');
  assertIncludes(source.educationPage, 'educationCards.map', 'education cards render');
  assertIncludes(source.educationPage, 'anklePillars.map', 'education pillars render');
});

section('mobile overflow guardrails exist for 320px and 375px review fallback', () => {
  assertIncludes(source.styles, 'min-width: 320px', 'minimum supported mobile width');
  assertMatch(source.styles, /html\s*\{[\s\S]*overflow-x:\s*clip;/, 'html horizontal overflow clipped');
  assertMatch(source.styles, /body\s*\{[\s\S]*overflow-x:\s*clip;/, 'body horizontal overflow clipped');
  assertMatch(source.styles, /#root\s*\{[\s\S]*overflow-x:\s*clip;/, 'root horizontal overflow clipped');
  assertMatch(source.styles, /\.page\s*\{[\s\S]*overflow-x:\s*clip;/, 'page horizontal overflow clipped');
  assertIncludes(source.styles, '@supports not (overflow-x: clip)', 'overflow-x fallback for older browsers');
  assertIncludes(source.styles, 'overflow-x: hidden', 'hidden overflow fallback');
  assertIncludes(source.styles, 'min-height: 44px', 'touch target baseline');
  assertIncludes(source.styles, 'env(safe-area-inset-bottom)', 'iOS bottom safe area');
});

section('required i18n keys for smoke-covered flows exist', () => {
  [
    'session.painBefore',
    'session.painAfter',
    'session.painRequiredBefore',
    'session.painRequiredAfter',
    'session.painAfterWarning',
    'session.saveLog',
    'session.currentCue',
    'session.instructionsAndSafety',
    'session.stepsTitle',
    'session.cautionsTitle',
    'session.stopRulesTitle',
    'safety.blocked',
    'safety.noneOfAbove',
    'logs.title',
    'logs.clearLocalDataTitle',
    'logs.clearLocalDataConfirm',
    'outcomes.title',
    'weeklyRoutine.title',
    'education.title',
  ].forEach((key) => {
    const pathParts = key.split('.');
    const looseKeyPattern = new RegExp(`${pathParts[pathParts.length - 1]}\\s*:`);
    assertMatch(source.localeEn + source.localDataLocale, looseKeyPattern, `English locale has ${key}`);
    assertMatch(source.localeZh + source.localDataLocale, looseKeyPattern, `zh-TW locale has ${key}`);
  });
});

section('language changes update browser metadata', () => {
  assertIncludes(source.i18nService, 'useEffect', 'i18n provider reacts to language changes');
  assertIncludes(source.i18nService, "document.documentElement.lang = language === 'en' ? 'en' : 'zh-Hant'", 'document language follows active locale');
  assertIncludes(source.i18nService, "document.title = resolvePath(resource, 'app.brand')", 'browser title follows active locale');
});

const distIndex = path.join(rootDir, 'dist/index.html');
if (fs.existsSync(distIndex)) {
  section('built app output exists when smoke runs after build', () => {
    const html = fs.readFileSync(distIndex, 'utf8');
    assertIncludes(html, '<div id="root"></div>', 'built HTML root');
    assertMatch(html, /assets\/index-[^"]+\.js/, 'built JS asset');
    assertMatch(html, /assets\/index-[^"]+\.css/, 'built CSS asset');
  });
} else {
  console.log('skip: dist output check; run npm run build before npm run test:smoke to include built app output');
}

console.log('Core flow smoke regression checks passed.');
