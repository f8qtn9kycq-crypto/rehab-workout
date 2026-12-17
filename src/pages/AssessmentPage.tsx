import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, MapPin } from 'lucide-react';
import BodyMapSelector from '../components/BodyMapSelector';
import PainScale from '../components/PainScale';
import PracticeCategoryLinks from '../components/PracticeCategoryLinks';
import EquipmentRequirementIcon from '../components/EquipmentRequirementIcon';
import { ASSESSMENT_EQUIPMENT_OPTIONS } from '../data/equipmentOptions';
import { saveAssessment } from '../services/assessmentStorage';
import { useI18n } from '../services/i18n';
import { getExtendedAssessment, isExtendedArea, saveExtendedAssessment, type AssessmentArea } from '../services/extendedAssessmentStorage';
import type { Equipment } from '../types/rehab';
import { isBodyArea } from '../utils/exerciseModel';
import { shouldStopForPain } from '../utils/painRules';

export default function AssessmentPage() {
  const { t } = useI18n();
  const [searchParams] = useSearchParams();
  const bodyAreaParam = searchParams.get('bodyArea');
  const hasPreselectedBodyArea = isBodyArea(bodyAreaParam) || isExtendedArea(bodyAreaParam);
  const [bodyArea, setBodyArea] = useState<AssessmentArea>(() => {
    return hasPreselectedBodyArea ? bodyAreaParam : 'shoulder';
  });
  const [showBodyAreaPicker, setShowBodyAreaPicker] = useState(!hasPreselectedBodyArea);
  const [hasChosenArea, setHasChosenArea] = useState(hasPreselectedBodyArea);
  const [step, setStep] = useState<'condition' | 'settings'>('condition');
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(step);
  useEffect(() => {
    if (previousStep.current !== step) { stepHeading.current?.focus(); previousStep.current = step; }
  }, [step]);
  const [pain, setPain] = useState(0);
  const [confidence, setConfidence] = useState(3);
  const [functionalBaseline, setFunctionalBaseline] = useState(5);
  const [sessionLength, setSessionLength] = useState(10);
  const [equipment, setEquipment] = useState<Equipment[]>(['bodyweight']);

  const [saveStatus, setSaveStatus] = useState<'saved' | 'failed' | null>(null);
  const extendedArea = isExtendedArea(bodyArea) ? bodyArea : null;
  const [savedAreas, setSavedAreas] = useState(() => ({ core: getExtendedAssessment('core'), calf: getExtendedAssessment('calf') }));
  const previous = extendedArea ? savedAreas[extendedArea] : null;

  function closeAreaPicker(): void {
    setShowBodyAreaPicker(false);
    stepHeading.current?.focus();
  }

  function selectArea(area: AssessmentArea): void {
    setBodyArea(area);
    setHasChosenArea(true);
    setSaveStatus(null);
    closeAreaPicker();
  }

  function saveNewArea(): void {
    if (!extendedArea) return;
    const ok = saveExtendedAssessment({ bodyArea: extendedArea, pain, confidence, functionalBaseline,
      equipment, sessionLength, completedAt: new Date().toISOString() });
    if (ok) setSavedAreas(old => ({ ...old, [extendedArea]: getExtendedAssessment(extendedArea) }));
    setSaveStatus(ok ? 'saved' : 'failed');
  }

  const mode = pain > 3 ? 'recovery' : confidence <= 2 ? 'beginner' : 'standard';
  const modeLabel = mode === 'recovery'
    ? t('assessment.recoveryMode')
    : mode === 'beginner'
      ? t('assessment.beginnerPlan')
      : t('assessment.standardPlan');

  function toggle(item: Equipment): void {
    setEquipment(equipment.includes(item) ? equipment.filter((value) => value !== item) : [...equipment, item]);
  }

  function save(): void {
    if (isExtendedArea(bodyArea)) return;
    saveAssessment({ bodyArea, pain, confidence, functionalBaseline, equipment, sessionLength, mode, completedAt: new Date().toISOString() });
  }

  return (
    <div className="page space-y-5">
      <section className="card space-y-5 p-4">
        <div>
          <p className="text-sm font-bold text-calm-700">
            {t('assessment.stepLabel', { current: step === 'condition' ? 1 : 2, total: 2 })}
          </p>
          <h1 className="text-2xl font-bold text-ink">{t('assessment.title')}</h1>
          <p className="mt-2 text-slate-600">{t('assessment.subtitle')}</p>
        </div>

        {step === 'condition' && !showBodyAreaPicker && <PracticeCategoryLinks headingId="assessment-practice-options" />}

        {step === 'condition' ? (
          <>
            {showBodyAreaPicker ? (
              <div className="!mt-2 space-y-1.5">
                <h2 className="text-lg font-bold text-slate-800">{t('assessment.bodyAreaLabel')}</h2>
                <BodyMapSelector selected={bodyArea} onChange={selectArea} ariaLabel={t('assessment.bodyAreaLabel')} variant="assessment-preview" />
                {hasChosenArea ? (
                  <button type="button" onClick={closeAreaPicker} className="focus-ring min-h-11 w-full rounded-md border border-slate-300 px-4 py-2 font-bold text-slate-700">
                    {t('assessment.keepSelectedArea', { bodyArea: t(`bodyAreas.${bodyArea}.label`) })}
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-calm-200 bg-calm-50 p-4">
                <div className="flex items-center gap-3">
                  <MapPin className="shrink-0 text-calm-700" size={22} aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold text-slate-600">{t('assessment.selectedAreaLabel')}</p>
                    <p className="font-bold text-calm-800">{t(`bodyAreas.${bodyArea}.label`)}</p>
                  </div>
                </div>
                <button type="button" onClick={() => setShowBodyAreaPicker(true)} className="focus-ring min-h-11 rounded-md px-3 font-bold text-calm-700 underline underline-offset-4">
                  {t('assessment.changeArea')}
                </button>
              </div>
            )}

            {showBodyAreaPicker && <PracticeCategoryLinks headingId="assessment-practice-options" />}

            <div className="space-y-5" aria-labelledby="assessment-condition-title">
              <h2 ref={stepHeading} tabIndex={-1} id="assessment-condition-title" className="text-lg font-bold text-slate-800">{t('assessment.conditionTitle')}</h2>
              <PainScale usePainBands label={t('assessment.painLabel')} value={pain} onChange={setPain} />
              <PainScale label={t('assessment.confidenceLabel')} value={confidence} onChange={setConfidence} levelDescriptions={Object.fromEntries(Array.from({ length: 11 }, (_, value) => [value, t(`assessment.confidenceLevels.${value}`)]))} />
              <PainScale label={t('assessment.functionalLabel')} value={functionalBaseline} onChange={setFunctionalBaseline} levelDescriptions={Object.fromEntries(Array.from({ length: 11 }, (_, value) => [value, t(`outcomes.scoreLabels.${value}`)]))} />
            </div>

            <button type="button" onClick={() => setStep('settings')} className="focus-ring flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-calm-700 px-4 font-bold text-white">
              {t('assessment.continueToSettings')}
              <ArrowRight size={20} aria-hidden="true" />
            </button>
          </>
        ) : (
          <>
            <div>
              <h2 ref={stepHeading} tabIndex={-1} className="text-lg font-bold text-slate-800">{t('assessment.settingsTitle')}</h2>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                {t('assessment.settingsSummary', {
                  bodyArea: t(`bodyAreas.${bodyArea}.label`),
                  pain,
                })}
              </p>
            </div>
            <div>
              <span className="mb-2 block font-semibold text-slate-800">{t('assessment.equipmentLabel')}</span>
              <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
                {ASSESSMENT_EQUIPMENT_OPTIONS.map((item) => {
                  const pressed = equipment.includes(item.id);
                  return (
                    <button key={item.id} type="button" aria-pressed={equipment.includes(item.id)} onClick={() => toggle(item.id)} className={`focus-ring min-h-11 min-w-0 rounded-md px-2 py-2 text-start text-sm font-semibold ${pressed ? 'bg-calm-700 text-white ring-2 ring-inset ring-white/90' : 'bg-slate-100 text-slate-700'}`}>
                      <span className="block break-words">
                        <EquipmentRequirementIcon equipment={item.id} size={15} className="mr-1.5 inline-block align-[-0.16em]" />
                        {t(`equipmentLabels.${item.id}`)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <span className="mb-2 block font-semibold text-slate-800">{t('assessment.timeLabel')}</span>
              <div className="grid grid-cols-3 gap-2">
                {[5, 10, 15].map((length) => (
                  <button key={length} type="button" aria-pressed={sessionLength === length} onClick={() => setSessionLength(length)} className={`focus-ring min-h-11 rounded-md px-3 py-2 font-bold ${sessionLength === length ? 'bg-calm-700 text-white' : 'bg-slate-100 text-slate-700'}`}>
                    {t('assessment.minutes', { count: length })}
                  </button>
                ))}
              </div>
            </div>
            {extendedArea && shouldStopForPain(pain) && (
              <div role="alert" className="rounded-md border border-amber-200 bg-amber-50 p-4 font-semibold text-amber-900">
                {t('exercises.painStopEmpty')}
              </div>
            )}
            <div className="rounded-lg bg-calm-100 p-4 text-calm-700">
              {extendedArea ? t('assessment.noReviewedExercises') : t('assessment.recommendation', { mode: modeLabel })}
            </div>
            <p id="assessment-save-notice" className="text-sm leading-6 text-slate-600">{t('assessment.saveNotice')}</p>
            <div className="space-y-3">
              {extendedArea ? <>
                <button type="button" aria-describedby="assessment-save-notice" onClick={saveNewArea} className="focus-ring flex min-h-12 w-full items-center justify-center rounded-md bg-calm-700 px-4 font-bold text-white">
                  {t('assessment.saveOnly')}
                </button>
                <p aria-live="polite" role="status">{saveStatus === null ? '' : t(saveStatus === 'saved' ? 'assessment.savedOnly' : 'assessment.saveFailed')}</p>
                {previous ? <p className="text-sm text-slate-600" data-testid="last-extended-assessment">
                  {t('assessment.previousIntake', { area: t(`bodyAreas.${previous.bodyArea}.label`), pain: previous.pain, minutes: previous.sessionLength })}
                </p> : null}
              </> : <Link aria-describedby="assessment-save-notice" onClick={save} to={`/exercises?mode=recommended&bodyArea=${bodyArea}`} className="focus-ring flex min-h-12 items-center justify-center rounded-md bg-calm-700 px-4 font-bold text-white">
                {t('assessment.saveAndChoose')}
              </Link>}
              <button type="button" onClick={() => { setSaveStatus(null); setStep('condition'); }} className="focus-ring flex min-h-11 w-full items-center justify-center gap-2 rounded-md px-4 font-bold text-slate-700">
                <ArrowLeft size={18} aria-hidden="true" />
                {t('assessment.backToCondition')}
              </button>
              <Link to="/exercises" className="focus-ring flex min-h-11 items-center justify-center rounded-md px-4 font-semibold text-calm-800 underline underline-offset-4">
                {t('assessment.browseExercises')}
              </Link>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
