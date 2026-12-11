import ExerciseEquipmentIcon from '../components/ExerciseEquipmentIcon';
import ExercisePurposeBadges, { ExerciseLevelBadge, ExerciseTypeBadge } from '../components/ExercisePurposeBadges';
import ExerciseRecordingSetup from '../components/ExerciseRecordingSetup';
import { ChevronDown, Clock, MapPin, PlayCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import SavedRoutineReturnLink from '../components/SavedRoutineReturnLink';
import { getSavedRoutineContext } from '../utils/savedRoutineNavigation';
import ExerciseDetailModal from '../components/ExerciseDetailModal';
import YouTubeEmbed from '../components/YouTubeEmbed';
import WorkoutMovementArt, { hasWorkoutMovementArt } from '../components/WorkoutMovementArt';
import { useI18n } from '../services/i18n';
import { getExerciseById, getExerciseEquipment } from '../utils/exerciseModel';
import { getLocalizedExercise } from '../utils/localizedExercise';
import { isBreathingGuideRelated, matchesBrowseArea } from '../data/exerciseBrowseMembership';

export default function ExerciseDetailPage() {
  const { exerciseId } = useParams();
  const location = useLocation();
  const { language, t } = useI18n();
  const exercise = getExerciseById(exerciseId);
  const [modalVideo, setModalVideo] = useState<'original' | 'alternate' | null>(null);
  const origin = new URLSearchParams(location.search).get('from');
  const fromShoulderNeck = exercise && origin === 'shoulder-neck' && matchesBrowseArea(exercise, 'shoulder_neck');
  const fromBreathingRelated = exercise && origin === 'breathing-related' && isBreathingGuideRelated(exercise);
  const backTarget = fromShoulderNeck ? '/shoulder-neck' : fromBreathingRelated ? '/breathing-related' : `/exercises${location.search}`;

  useEffect(() => {
    if (location.hash === '#record') {
      const frame = window.requestAnimationFrame(() => document.getElementById('record')?.scrollIntoView({ block: 'start' }));
      return () => window.cancelAnimationFrame(frame);
    }
    if (!location.hash) window.scrollTo({ left: 0, top: 0 });
  }, [exerciseId, location.hash]);

  if (!exercise) return <Navigate to="/exercises" replace />;

  const routine = getSavedRoutineContext(location.search, exercise.id);
  const displayExercise = getLocalizedExercise(exercise, language);
  const stopRules = displayExercise.stopRules.length > 0 ? displayExercise.stopRules : [t('detail.defaultStopRule')];
  const regressions = displayExercise.regressions.length > 0 ? displayExercise.regressions : [t('detail.defaultStopRule')];
  const progressions = displayExercise.progressions.length > 0 ? displayExercise.progressions : [];
  const equipmentBadges = getExerciseEquipment(exercise);
  const alternate = exercise.alternateVideo;
  const modalExercise = modalVideo === 'alternate' && alternate
    ? { ...exercise, youtubeEmbedUrl: alternate.url, youtubeSearchUrl: alternate.url }
    : exercise;
  const renderVideo = (kind: 'original' | 'alternate', title: string, url: string, fallbackUrl: string) => (
    <>
      <YouTubeEmbed title={title} url={url} fallbackUrl={fallbackUrl} />
      <button
        type="button"
        onClick={(event) => { event.currentTarget.focus(); setModalVideo(kind); }}
        className="focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-4 font-bold text-slate-800"
      >
        <PlayCircle size={20} aria-hidden="true" />
        {t('detail.enlargeVideo')}
      </button>
    </>
  );
  const videoLinkClass = 'focus-ring inline-flex min-h-11 items-center rounded-md px-1 font-semibold text-calm-800 underline underline-offset-4';
  const primarySectionLinks = [
    ['steps', t('detail.sectionSteps')],
    ['safety', t('detail.sectionSafety')],
    ...(!exercise.catalogOnly ? [['start', t('detail.sectionStart')] as const] : []),
  ] as const;
  const secondarySectionLinks = [
    ['overview', t('detail.sectionOverview')],
    ['adjustments', t('detail.sectionAdjustments')],
    ['record', t('detail.recordingSetup')],
  ] as const;

  return (
    <div className="page space-y-5">
      <div className="sticky top-0 z-20 -mx-4 space-y-2 bg-slate-50/95 px-4 py-2 backdrop-blur md:top-[72px]">
        <Link
          to={backTarget}
          className="focus-ring inline-flex min-h-11 items-center rounded-md px-2 text-sm font-semibold text-calm-800 underline underline-offset-4"
        >
          {t(fromShoulderNeck ? 'discovery.bodyAreas.shoulder_neck' : fromBreathingRelated ? 'exercises.breathingRelated' : 'detail.backToLibrary')}
        </Link>
        <nav className="flex gap-1" aria-label={t('detail.sectionNavLabel')}>
          {primarySectionLinks.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="focus-ring inline-flex min-h-11 min-w-11 flex-1 items-center justify-center rounded-md px-1 text-center text-sm font-semibold text-calm-800 hover:bg-calm-100">
              {label}
            </a>
          ))}
          <details
            key={exercise.id}
            className="relative min-w-11 flex-1"
            onKeyDown={(event) => {
              if (event.key === 'Escape' && event.currentTarget.open) {
                event.currentTarget.open = false;
                event.currentTarget.querySelector('summary')?.focus();
              }
            }}
          >
            <summary className="focus-ring flex min-h-11 cursor-pointer list-none items-center justify-center gap-1 rounded-md px-1 text-center text-sm font-semibold text-calm-800 hover:bg-calm-100 [&::-webkit-details-marker]:hidden">
              {t('nav.more')} <ChevronDown size={14} className="shrink-0" aria-hidden="true" />
            </summary>
            <ul className="absolute right-0 z-10 mt-1 w-48 rounded-md border border-slate-200 bg-white p-1 shadow-md">
              {secondarySectionLinks.map(([id, label]) => (
                <li key={id}>
                  <a
                    href={`#${id}`}
                    onClick={(event) => {
                      const disclosure = event.currentTarget.closest('details');
                      if (disclosure) disclosure.open = false;
                    }}
                    className="focus-ring flex min-h-11 items-center rounded-md px-3 py-1 text-sm font-semibold text-calm-800 hover:bg-calm-100"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </details>
        </nav>
      </div>
      <SavedRoutineReturnLink exerciseId={exercise.id} />
      <section id="overview" className="card scroll-mt-36 md:scroll-mt-56 space-y-5 p-4">
        <div>
          <h1 className="text-3xl font-bold text-ink">{displayExercise.title}</h1>
          {exercise.catalogOnly && <p className="mt-3 rounded-md bg-calm-100 p-3 font-semibold text-calm-800">{t('detail.catalogOnlyNotice')}</p>}
        </div>
        {hasWorkoutMovementArt(exercise.id) && (
          <div className="mx-auto w-full max-w-sm">
            <WorkoutMovementArt id={exercise.id} loading="eager" />
          </div>
        )}
        <p className="text-lg text-slate-600">{displayExercise.description}</p>
        <ExercisePurposeBadges exerciseId={exercise.id} />
        <div className="flex flex-wrap gap-2 text-sm font-semibold">
          <span className="inline-flex items-center gap-1 rounded-md bg-calm-100 px-2 py-1 text-calm-700"><MapPin size={14} />{t(`discovery.bodyAreas.${exercise.bodyArea}`)}</span>
          <ExerciseTypeBadge exercise={exercise} />
          <ExerciseLevelBadge level={exercise.level} />
          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-slate-700"><Clock size={14} />{displayExercise.durationText}</span>
          {equipmentBadges.map((equipment) => (
            <span key={equipment} className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-slate-700"><ExerciseEquipmentIcon equipment={equipment} size={14} />{t(`equipmentLabels.${equipment}`)}</span>
          ))}
        </div>
        {alternate ? (
          <>
            <section className="space-y-2" aria-labelledby="alternate-video-title">
              <h2 id="alternate-video-title" className="text-lg font-bold text-ink">{t('detail.alternateVideo', { credit: alternate.credit })}</h2>
              <p className="text-sm text-slate-600">{t('detail.alternateVideoNote')}</p>
              {renderVideo('alternate', alternate.credit, alternate.url, alternate.url)}
              <a href={alternate.url} target="_blank" rel="noopener noreferrer" className={videoLinkClass}>{t('detail.watchOnYoutube')}</a>
            </section>
            <section className="space-y-2" aria-labelledby="original-video-title">
              <h2 id="original-video-title" className="text-lg font-bold text-ink">{t('detail.originalVideo')}</h2>
              {renderVideo('original', displayExercise.title, exercise.youtubeEmbedUrl, exercise.youtubeSearchUrl)}
              <a href={exercise.youtubeSearchUrl} target="_blank" rel="noopener noreferrer" className={videoLinkClass}>{t('detail.watchOnYoutube')}</a>
            </section>
          </>
        ) : renderVideo('original', displayExercise.title, exercise.youtubeEmbedUrl, exercise.youtubeSearchUrl)}
        <div className="rounded-lg bg-slate-50 p-3 text-slate-700">
          <p>{displayExercise.detail}</p>
          <p className="mt-3"><strong>{t('detail.benefits')}:</strong> {displayExercise.benefits}</p>
        </div>
      </section>
      <section id="steps" className="card scroll-mt-36 md:scroll-mt-56 p-4">
        <h2 className="text-xl font-bold text-ink">{t('detail.sectionSteps')}</h2>
        <ol className="mt-3 space-y-2">
          {displayExercise.steps.map((step, index) => (
            <li key={step} className="rounded-md bg-slate-50 p-3 text-slate-700">{index + 1}. {step}</li>
          ))}
        </ol>
      </section>
      <section id="safety" className="card scroll-mt-36 md:scroll-mt-56 space-y-4 p-4">
        <h2 className="text-xl font-bold text-ink">{t('detail.sectionSafety')}</h2>
        <div>
          <h3 className="font-bold text-slate-900">{t('detail.safetyCautions')}</h3>
          <ul className="mt-2 space-y-1 text-slate-700">
            {displayExercise.cautions.map((caution) => <li key={caution}>- {caution}</li>)}
          </ul>
        </div>
        <div>
          <h3 className="font-bold text-slate-900">{t('detail.stopRules')}</h3>
          <ul className="mt-2 space-y-1 text-slate-700">
            {stopRules.map((rule) => <li key={rule}>- {rule}</li>)}
          </ul>
        </div>
      </section>
      <section id="adjustments" className="card scroll-mt-36 md:scroll-mt-56 space-y-4 p-4">
        <h2 className="text-xl font-bold text-ink">{t('detail.sectionAdjustments')}</h2>
        <div>
          <h3 className="font-bold text-slate-900">{t('detail.regressions')}</h3>
          <ul className="mt-2 space-y-1 text-slate-700">
            {regressions.map((regression) => <li key={regression}>- {regression}</li>)}
          </ul>
        </div>
        {progressions.length > 0 ? (
          <div>
            <h3 className="font-bold text-slate-900">{t('detail.progressions')}</h3>
            <ul className="mt-2 space-y-1 text-slate-700">
              {progressions.map((progression) => <li key={progression}>- {progression}</li>)}
            </ul>
          </div>
        ) : null}
      </section>
      {!exercise.catalogOnly && <section id="start" className="card scroll-mt-36 md:scroll-mt-56 space-y-4 p-4">
        <h2 className="text-xl font-bold text-ink">{t('detail.sectionStart')}</h2>
        <div className="grid grid-cols-3 gap-2 text-center text-sm">
          <div className="rounded-md bg-slate-50 p-2"><strong className="block text-xl">{exercise.sets}</strong>{t('exercises.setsUnit')}</div>
          <div className="rounded-md bg-slate-50 p-2"><strong className="block text-xl">{exercise.reps}</strong>{t('exercises.repsUnit')}</div>
          <div className="rounded-md bg-slate-50 p-2"><strong className="block text-xl">{exercise.restSeconds}</strong>{t('exercises.restUnit')}</div>
        </div>
        <div>
          <h3 className="font-bold text-slate-900">{t('detail.equipment')}</h3>
          <div className="mt-2 flex flex-wrap gap-2 text-sm font-semibold text-slate-700">
            {equipmentBadges.map((equipment) => (
              <span key={equipment} className="rounded-md bg-slate-50 px-2 py-1">{t(`equipmentLabels.${equipment}`)}</span>
            ))}
          </div>
        </div>
        <Link to={`/session/${exercise.id}${routine ? `?routine=${encodeURIComponent(routine.id)}` : ''}`} className="focus-ring flex min-h-12 items-center justify-center rounded-md bg-calm-700 px-4 font-bold text-white">
          {t('detail.startSession')}
        </Link>
      </section>}
      <ExerciseRecordingSetup key={exercise.id} exercise={exercise} />
      <ExerciseDetailModal exercise={modalExercise} isOpen={modalVideo !== null} onClose={() => setModalVideo(null)} />
    </div>
  );
}
