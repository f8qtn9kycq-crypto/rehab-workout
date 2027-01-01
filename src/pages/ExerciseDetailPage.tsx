import { wallSquatShallowArt, wallSquatResponsiveSrcSet, wallSquatDetailSizes, isWallSquatDerivative } from '../data/wallSquatResponsiveArt';
import ExerciseEquipmentIcon from '../components/ExerciseEquipmentIcon';
import ExercisePurposeBadges, { ExerciseLevelBadge, ExerciseTypeBadge } from '../components/ExercisePurposeBadges';
import ExerciseRecordingSetup from '../components/ExerciseRecordingSetup';
import ExerciseQuickRecord from '../components/ExerciseQuickRecord';
import { isExerciseQuickRecordId } from '../utils/exerciseQuickRecording';
import { libraryRecordingUrl } from '../utils/libraryRecording';
import { ChevronDown, Clock, MapPin } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import SavedRoutineReturnLink from '../components/SavedRoutineReturnLink';
import { getSavedRoutineContext } from '../utils/savedRoutineNavigation';
import YouTubeEmbed from '../components/YouTubeEmbed';
import WallExerciseVideo from '../components/WallExerciseVideo';
import ExerciseMotionPreview from '../components/ExerciseMotionPreview';
import AnkleCircleMotionPreview from '../components/AnkleCircleMotionPreview';
import AnkleAlphabetMotionPreview from '../components/AnkleAlphabetMotionPreview';
import { getExerciseMotion } from '../data/exerciseMotion';
import WorkoutMovementArt, { hasWorkoutMovementArt } from '../components/WorkoutMovementArt';
import BenchPressDetailArt, { BENCH_PRESS_DETAIL_ART_ID } from '../components/BenchPressDetailArt';
import ProneYtwDetailArt, { PRONE_YTW_DETAIL_ART_ID } from '../components/ProneYtwDetailArt';
import ChinTuckDetailArt, { CHIN_TUCK_DETAIL_ART_ID, ChinTuckAnimatedDetailArt } from '../components/ChinTuckDetailArt';
import SitToStandDetailArt from '../components/SitToStandDetailArt';
import { ExerciseDetailStaticArt } from '../components/ExerciseDetailArtFallback';
import { getCaptionedExerciseWebp, getExerciseLosslessWebp } from '../data/exerciseLosslessWebp';
import { getFrozenExerciseWebp } from '../data/frozenExerciseWebp';
import { useI18n } from '../services/i18n';
import { getExerciseById, getExerciseEquipment, getRequiredEquipment } from '../utils/exerciseModel';
import { getLocalizedExercise } from '../utils/localizedExercise';
import { isBreathingGuideRelated, matchesBrowseArea } from '../data/exerciseBrowseMembership';

export default function ExerciseDetailPage() {
  const { exerciseId } = useParams();
  const location = useLocation();
  const { language, t } = useI18n();
  const exercise = getExerciseById(exerciseId);
  const [wallSquatShallowFailed, setWallSquatShallowFailed] = useState(false);
  const [wallSquatShallowResponsiveFailed, setWallSquatShallowResponsiveFailed] = useState(false);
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
  const losslessBridge = getExerciseLosslessWebp(exercise.id);
  const captionedWebp = getCaptionedExerciseWebp(exercise.id);
  const frozenWebp = getFrozenExerciseWebp(exercise.id);
  const exerciseMotion = getExerciseMotion(exercise.id);
  const showWallSquatOptions = exercise.id === 'knee-wall-squat' && Boolean(frozenWebp);
  // Review-only composition: the provided deeper demonstration is primary; the
  // original shallow option and canonical prescription stay unchanged.
  const wallSquatPrimaryVideo = exercise.id === 'knee-wall-squat'
    ? exercise.supplementalVideoSources?.find(source => source.url === 'https://www.youtube.com/watch?v=2UeAYq2tOv0')
    : undefined;
  const wallSquatShallowVideo = exercise.id === 'knee-wall-squat'
    ? exercise.supplementalVideoSources?.find(source => source.url === 'https://www.youtube.com/watch?v=vSrxia0hZiY')
    : undefined;
  const wallPostureVideo = exercise.id === 'neck-wall-posture'
    ? exercise.supplementalVideoSources?.find(source => source.url === 'https://www.youtube.com/watch?v=FPc4UQVOwC8')
    : undefined;
  // This catalog reference uses a timestamped link, not an embedded demonstration.
  const sourceOnlyRoller = exercise.id === 'catalog-quadriceps-foam-roller'
    && !exercise.youtubeEmbedUrl && Boolean(exercise.supplementalVideoSources?.length);
  const detailSteps = wallSquatPrimaryVideo
    ? [t('detail.wallSquatStep1'), t('detail.wallSquatStep2'), t('detail.wallSquatStep3'), t('detail.wallSquatStep4')]
    : displayExercise.steps;
  const doseText = displayExercise.durationText;
  const recordingSuffix = t('detail.sideSquatRecordingSuffix');
  const overviewDose = exercise.id === 'catalog-side-squat' && doseText.endsWith(recordingSuffix)
    ? doseText.slice(0, -recordingSuffix.length)
    : doseText;
  const stopRules = displayExercise.stopRules.length > 0 ? displayExercise.stopRules : [t('detail.defaultStopRule')];
  // English heat care currently inherits generic movement adjustments that do not apply to static heat.
  const showStrengthAdjustments = exercise.id !== 'neck-heat-relax' || language !== 'en';
  const regressions = displayExercise.regressions.length > 0 ? displayExercise.regressions : [t('detail.defaultStopRule')];
  const progressions = displayExercise.progressions.length > 0 ? displayExercise.progressions : [];
  const equipmentBadges = getExerciseEquipment(exercise);
  // Keep the original Y/T/W demonstration first.
  const supplementaryVideos = exercise.id === 'catalog-prone-ytw' ? (exercise.alternateVideos ?? []) : [];
  const [alternate, ...additionalVideos] = exercise.alternateVideos ?? [];
  const quickRecordId = isExerciseQuickRecordId(exercise.id) ? exercise.id : null;
  const requiredRecordingEquipment = quickRecordId && quickRecordId !== 'catalog-side-squat' ? getRequiredEquipment(exercise) : [];
  const primaryQuickRecord = quickRecordId !== null && quickRecordId !== 'neck-wall-posture';
  const primarySectionLinks = [
    ['steps', t('detail.sectionSteps')],
    ['safety', t('detail.sectionSafety')],
    ...(!exercise.catalogOnly ? [['start', t('detail.sectionStart')] as const] : []),
    ...(primaryQuickRecord ? [['record', t('detail.recordSectionTitle')] as const] : []),
  ] as const;
  const secondarySectionLinks = [
    ['overview', t('detail.sectionOverview')],
    ...(showStrengthAdjustments ? [['adjustments', t('detail.sectionAdjustments')] as const] : []),
    ...(!primaryQuickRecord ? [['record', t('detail.recordingSetup')] as const] : []),
  ] as const;

  const showOverviewDetail = exercise.id !== 'catalog-side-squat';

  return (
    <div className="page space-y-5">
      <div className="sticky top-0 z-20 -mx-4 space-y-2 bg-slate-50/95 px-4 py-2 backdrop-blur md:top-[72px]">
        <Link
          to={backTarget}
          data-exercise-detail-back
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
        </div>
        {exercise.id === PRONE_YTW_DETAIL_ART_ID && <div className="mx-auto w-full max-w-sm"><ProneYtwDetailArt key={exercise.id} /></div>}
        {hasWorkoutMovementArt(exercise.id) && (
          <div className="mx-auto w-full max-w-sm">
            {exercise.id === CHIN_TUCK_DETAIL_ART_ID
              ? exerciseMotion ? <ChinTuckAnimatedDetailArt motion={exerciseMotion} exerciseTitle={displayExercise.title} /> : <ChinTuckDetailArt />
              : exercise.id === 'hip-sit-to-stand'
                ? <SitToStandDetailArt />
                : exercise.id === BENCH_PRESS_DETAIL_ART_ID && frozenWebp
                  ? <BenchPressDetailArt defaultWebp={frozenWebp} motion={exerciseMotion} exerciseTitle={displayExercise.title} />
                  : losslessBridge
                    ? <ExerciseDetailStaticArt key={losslessBridge} src={losslessBridge} />
                    : exercise.id === 'ankle-circles' && exerciseMotion && frozenWebp === exerciseMotion.source
                      ? <AnkleCircleMotionPreview key={exercise.id} exerciseTitle={displayExercise.title}><WorkoutMovementArt id={exercise.id} loading="eager" webp={captionedWebp ? { src: captionedWebp, surface: 'detail' } : undefined} frozenWebp={{ src: frozenWebp, surface: 'detail' }} /></AnkleCircleMotionPreview>
                    : exercise.id === 'ankle-alphabet' && exerciseMotion && frozenWebp === exerciseMotion.source
                      ? <AnkleAlphabetMotionPreview key={exercise.id} exerciseTitle={displayExercise.title}><WorkoutMovementArt id={exercise.id} loading="eager" webp={captionedWebp ? { src: captionedWebp, surface: 'detail' } : undefined} frozenWebp={{ src: frozenWebp, surface: 'detail' }} /></AnkleAlphabetMotionPreview>
                    : exerciseMotion && frozenWebp === exerciseMotion.source
                      ? <ExerciseMotionPreview key={exercise.id} motion={exerciseMotion} exerciseTitle={displayExercise.title}><WorkoutMovementArt id={exercise.id} loading="eager" webp={captionedWebp ? { src: captionedWebp, surface: 'detail' } : undefined} frozenWebp={{ src: frozenWebp, surface: 'detail' }} /></ExerciseMotionPreview>
                      : <WorkoutMovementArt id={exercise.id} loading="eager" webp={captionedWebp ? { src: captionedWebp, surface: 'detail' } : undefined} frozenWebp={frozenWebp ? { src: frozenWebp, surface: 'detail' } : undefined} />}
          </div>
        )}
        {showWallSquatOptions && <p className="text-sm text-slate-700">{t('detail.wallSquatIllustrationCue')}</p>}
        <p className="text-lg text-slate-600">{displayExercise.description}</p>
        <div className="space-y-2">
          <ExercisePurposeBadges exerciseId={exercise.id}>
            <span className="inline-flex items-center gap-1 rounded-md bg-calm-100 px-2 py-1 text-calm-700"><MapPin size={14} aria-hidden="true" />{t(`discovery.bodyAreas.${exercise.bodyArea}`)}</span>
            <ExerciseTypeBadge exercise={exercise} />
            <ExerciseLevelBadge level={exercise.level} />
          </ExercisePurposeBadges>
          <div className="flex flex-wrap gap-2 text-sm font-semibold">
            <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-slate-700"><Clock size={14} aria-hidden="true" />{overviewDose}</span>
            {equipmentBadges.map((equipment) => (
              <span key={equipment} className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-slate-700"><ExerciseEquipmentIcon equipment={equipment} size={14} />{t(equipment === 'bodyweight' ? 'equipmentLabels.bodyweightBadge' : `equipmentLabels.${equipment}`)}</span>
            ))}
          </div>
        </div>
        {wallSquatPrimaryVideo ? (
          <div className="space-y-2" data-wall-squat-primary-video>
            <h2 className="text-lg font-bold text-ink">{t('detail.wallSquatPrimaryVideo')}</h2>
            <WallExerciseVideo title={`${wallSquatPrimaryVideo.label[language]} · ${wallSquatPrimaryVideo.credit}`} url={wallSquatPrimaryVideo.url} fallbackUrl={exercise.youtubeSearchUrl} />
          </div>
         ) : wallPostureVideo ? (
          <div className="space-y-2" data-wall-posture-primary-video>
            <h2 className="text-lg font-bold text-ink">{t('detail.wallPosturePrimaryVideo')}</h2>
            <WallExerciseVideo title={`${wallPostureVideo.label[language]} · ${wallPostureVideo.credit}`} url={wallPostureVideo.url} fallbackUrl={exercise.youtubeSearchUrl} />
          </div>
        ) : alternate && supplementaryVideos.length === 0 ? (
          <div className="space-y-3">
            <YouTubeEmbed title={t('detail.alternateVideo', { credit: alternate.credit })} url={alternate.url} fallbackUrl={alternate.url} />
            <YouTubeEmbed title={t('detail.originalVideo')} url={exercise.youtubeEmbedUrl} fallbackUrl={exercise.youtubeSearchUrl} />
            {additionalVideos.map(({ url, credit }) => <YouTubeEmbed key={url} title={t('detail.alternateVideo', { credit })} url={url} fallbackUrl={url} />)}
          </div>
        ) : (
          <>
            {!sourceOnlyRoller && <YouTubeEmbed title={displayExercise.title} url={exercise.youtubeEmbedUrl} fallbackUrl={exercise.youtubeSearchUrl} />}
            {supplementaryVideos.map(({ url, credit }) => (
              <div className="space-y-2" key={url} data-ytw-video-reference>
                <p className="text-sm text-slate-700">
                  <strong>{t('detail.ytwReferenceVideo', { credit })}</strong>{' '}
                  {t('detail.ytwReferenceDose')}
                </p>
                <YouTubeEmbed title={t('detail.ytwReferenceVideo', { credit })} url={url} fallbackUrl={url} />
              </div>
            ))}
          </>
        )}
        {!wallSquatPrimaryVideo && !wallPostureVideo && exercise.supplementalVideoSources?.map(({ url, credit, label, note }, index) => {
          const noteId = `supplemental-video-note-${exercise.id}-${index}`;
          return (
            <div className="space-y-1" key={url} data-supplemental-video-source>
              <a href={url} target="_blank" rel="noopener noreferrer" aria-describedby={note ? noteId : undefined} className="focus-ring inline-flex min-h-11 w-full items-center rounded-md text-sm font-semibold text-calm-800 underline underline-offset-4">
                <span>{label[language]} · {credit} {t('detail.supplementalVideoNewTab')}</span>
              </a>
              {note && <p id={noteId} className="text-sm text-slate-600">{note[language]}</p>}
            </div>
          );
        })}
        <div className="rounded-lg bg-slate-50 p-3 text-slate-700">
          {showOverviewDetail && !wallSquatPrimaryVideo && <p>{displayExercise.detail}</p>}
          <p className={showOverviewDetail && !wallSquatPrimaryVideo ? "mt-3" : undefined}><strong>{t('detail.benefits')}:</strong> {displayExercise.benefits}</p>
        </div>
      </section>
      <section id="steps" className="card scroll-mt-36 md:scroll-mt-56 p-4">
        <h2 className="text-xl font-bold text-ink">{t('detail.sectionSteps')}</h2>
        <ol className="mt-3 space-y-2">
          {detailSteps.map((step, index) => (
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
      {showStrengthAdjustments && <section id="adjustments" className="card scroll-mt-36 md:scroll-mt-56 space-y-4 p-4">
        <h2 className="text-xl font-bold text-ink">{t('detail.sectionAdjustments')}</h2>
        <div>
          <h3 className="font-bold text-slate-900">{t('detail.regressions')}</h3>
          <ul className="mt-2 space-y-1 text-slate-700">
            {regressions.map((regression) => <li key={regression}>- {regression}</li>)}
          </ul>
          {showWallSquatOptions && !wallSquatShallowFailed && (
            <figure className="mx-auto mt-3 w-full max-w-sm">
              <img
                key={wallSquatShallowResponsiveFailed ? 'original' : 'responsive'}
                src={wallSquatShallowArt}
                srcSet={wallSquatShallowResponsiveFailed ? undefined : wallSquatResponsiveSrcSet(wallSquatShallowArt)}
                sizes={wallSquatShallowResponsiveFailed ? undefined : wallSquatDetailSizes}
                alt={t('detail.wallSquatShallowArtAlt')}
                loading="lazy"
                decoding="async"
                className="block h-auto w-full rounded-lg"
                onError={event => {
                  if (!wallSquatShallowResponsiveFailed && isWallSquatDerivative(wallSquatShallowArt, event.currentTarget.currentSrc, event.currentTarget.ownerDocument.location.origin)) {
                    setWallSquatShallowResponsiveFailed(true);
                  } else {
                    setWallSquatShallowFailed(true);
                  }
                }}
              />
              <figcaption className="mt-1 text-sm text-slate-700">{t('detail.wallSquatShallowArtCaption')}</figcaption>
            </figure>
          )}
          {wallSquatShallowVideo && (
            <div className="mt-3 space-y-2" data-wall-squat-alternate-video>
              <h4 className="font-bold text-slate-900">{t('detail.wallSquatShallowVideo')}</h4>
              <ol className="space-y-2" data-wall-squat-shallow-steps>
                {displayExercise.steps.map((step, index) => (
                  <li key={step} className="rounded-md bg-slate-50 p-3 text-slate-700">{index + 1}. {step}</li>
                ))}
              </ol>
              <WallExerciseVideo title={`${wallSquatShallowVideo.label[language]} · ${wallSquatShallowVideo.credit}`} url={wallSquatShallowVideo.url} fallbackUrl={exercise.youtubeSearchUrl} />
            </div>
          )}
        </div>
        {progressions.length > 0 ? (
          <div>
            <h3 className="font-bold text-slate-900">{t('detail.progressions')}</h3>
            <ul className="mt-2 space-y-1 text-slate-700">
              {progressions.map((progression) => <li key={progression}>- {progression}</li>)}
            </ul>
          </div>
        ) : null}
      </section>}
      {!exercise.catalogOnly && <section id="start" className="card scroll-mt-36 md:scroll-mt-56 space-y-4 p-4">
        <h2 className="text-xl font-bold text-ink">{t('detail.sectionStart')}</h2>
        {exercise.id !== 'neck-heat-relax' && <div className="grid grid-cols-3 gap-2 text-center text-sm">
          <div className="rounded-md bg-slate-50 p-2"><strong className="block text-xl">{exercise.sets}</strong>{t('exercises.setsUnit')}</div>
          <div className="rounded-md bg-slate-50 p-2"><strong className="block text-xl">{exercise.reps}</strong>{t('exercises.repsUnit')}</div>
          <div className="rounded-md bg-slate-50 p-2"><strong className="block text-xl">{exercise.restSeconds}</strong>{t('exercises.restUnit')}</div>
        </div>}
        <div>
          <h3 className="font-bold text-slate-900">{t('detail.equipment')}</h3>
          <div className="mt-2 flex flex-wrap gap-2 text-sm font-semibold text-slate-700">
            {equipmentBadges.map((equipment) => (
              <span key={equipment} className="rounded-md bg-slate-50 px-2 py-1">{t(equipment === 'bodyweight' ? 'equipmentLabels.bodyweightBadge' : `equipmentLabels.${equipment}`)}</span>
            ))}
          </div>
        </div>
        <Link to={`/session/${exercise.id}${routine ? `?routine=${encodeURIComponent(routine.id)}` : ''}`} className="focus-ring flex min-h-12 items-center justify-center rounded-md bg-calm-700 px-4 font-bold text-white">
          {t('detail.startSession')}
        </Link>
      </section>}
      {quickRecordId ? <ExerciseQuickRecord key={quickRecordId} exerciseId={quickRecordId} title={displayExercise.title}
        fullRecordingUrl={libraryRecordingUrl({ exerciseId: quickRecordId,
          equipmentId: requiredRecordingEquipment.length === 1 ? requiredRecordingEquipment[0] : undefined })} />
        : <ExerciseRecordingSetup key={exercise.id} exercise={exercise} />}
    </div>
  );
}
