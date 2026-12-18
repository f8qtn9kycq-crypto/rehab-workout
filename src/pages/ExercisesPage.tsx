import { EMPTY_TAXONOMY, matchesExerciseTaxonomy, parseExerciseTaxonomy } from '../utils/exerciseTaxonomy';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import ExerciseTopicIndex from '../components/ExerciseTopicIndex';
import ExerciseCard from '../components/ExerciseCard';
import { REHAB_DISCOVERY_GROUPS } from '../data/exercisePurposes';
import { getExercisePurposeInfo, matchesExerciseDiscovery, parseExercisePurpose } from '../utils/exerciseDiscovery';
import ExerciseFilter, { ExerciseSearchField, type FilterAvailability } from '../components/ExerciseFilter';
import { EQUIPMENT_OPTIONS } from '../data/equipmentOptions';
import { exercises } from '../data/exercises';
import { readFavorites } from '../services/favoriteStorage';
import { getLatestAssessment, getSavedAssessment } from '../services/assessmentStorage';
import { useI18n } from '../services/i18n';
import { getLogs } from '../services/logService';
import { BODY_AREAS, type BodyArea, type ExerciseFilterMode, type ExerciseFilters, type SavedAssessment, type Exercise } from '../types/rehab';
import {
  filterExercises,
  isBodyArea,
  isExerciseFilterMode,
} from '../utils/exerciseModel';
import { shouldStopForPain, shouldUseRecoveryMode } from '../utils/painRules';
import { getRecommendedExercises } from '../utils/recommendationEngine';

const validEquipment = EQUIPMENT_OPTIONS.map((item) => item.id);
const libraryFilterParams = ['mode', 'bodyArea', 'favorites', 'purpose', 'q', 'group', 'pattern', 'function'];
const deprecatedFilterParams = ['type', 'level', 'equipment', 'noEquipment', 'duration', 'painSensitive'];

function getBodyAreaParam(value: string | null): BodyArea | 'all' {
  return isBodyArea(value) ? value : 'all';
}

function getModeParam(value: string | null): ExerciseFilterMode {
  return isExerciseFilterMode(value) ? value : 'recommended';
}

function buildInitialFilters(searchParams: URLSearchParams, assessment: SavedAssessment | null): ExerciseFilters {
  const queryBodyArea = getBodyAreaParam(searchParams.get('bodyArea'));

  return {
    mode: getModeParam(searchParams.get('mode')),
    bodyArea: searchParams.get('bodyArea') === 'all' ? 'all' : queryBodyArea !== 'all' ? queryBodyArea : assessment?.bodyArea ?? 'all',
    type: 'all',
    level: 'all',
    equipment: [],
    noEquipmentOnly: false,
    duration: 'all',
    painSensitive: false,
  };
}

function normalizeVisibleFilters(nextFilters: ExerciseFilters): ExerciseFilters {
  return {
    ...nextFilters,
    type: 'all',
    level: 'all',
    equipment: [],
    noEquipmentOnly: false,
    duration: 'all',
    painSensitive: false,
  };
}

function removeDeprecatedFilterParams(searchParams: URLSearchParams): URLSearchParams | null {
  const nextSearchParams = new URLSearchParams(searchParams);
  let changed = false;

  deprecatedFilterParams.forEach((param) => {
    if (nextSearchParams.has(param)) {
      nextSearchParams.delete(param);
      changed = true;
    }
  });

  return changed ? nextSearchParams : null;
}

const shoulderNeckParams = new URLSearchParams({ mode: "all", bodyArea: "shoulder_neck" });

export default function ExercisesPage({ standaloneShoulderNeck = false }: { standaloneShoulderNeck?: boolean } = {}) {
  const [favorites, setFavorites] = useState(readFavorites);
  useEffect(() => {
    const refresh = () => setFavorites(readFavorites());
    window.addEventListener('rehab:favorites', refresh);
    window.addEventListener('storage', refresh);
    return () => { window.removeEventListener('rehab:favorites', refresh); window.removeEventListener('storage', refresh); };
  }, []);
  const [urlParams, setSearchParams] = useSearchParams();
  const searchParams = standaloneShoulderNeck ? shoulderNeckParams : urlParams;
  const navigate = useNavigate();
  const topicSize = searchParams.get('size');
  const mapTarget = topicSize === 'a' || topicSize === 'b' || topicSize === 'c' ? `/exercises?size=${topicSize}` : '/exercises';
  const favoritesOnly = searchParams.get('favorites') === '1';
  const purpose = parseExercisePurpose(searchParams.get('purpose'));
  const showTopicIndex = !libraryFilterParams.some(key => searchParams.has(key));
  const showInlineSearch = searchParams.get('view') === 'search' && searchParams.get('mode') === 'all'
    && searchParams.get('bodyArea') === 'all' && purpose === 'all' && !favoritesOnly;
  const previousView = useRef({ showTopicIndex, showInlineSearch });
  const libraryTitleRef = useRef<HTMLHeadingElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchLinkRef = useRef<HTMLAnchorElement>(null);
  useLayoutEffect(() => {
    const previous = previousView.current;
    if (showInlineSearch && previous.showTopicIndex) {
      searchInputRef.current?.focus();
    } else if (showTopicIndex && previous.showInlineSearch) {
      searchLinkRef.current?.focus();
    } else if (showTopicIndex !== previous.showTopicIndex) {
      libraryTitleRef.current?.focus();
    }
    previousView.current = { showTopicIndex, showInlineSearch };
  }, [showTopicIndex, showInlineSearch]);
  const query = searchParams.get('q') ?? '';
  const taxonomy = parseExerciseTaxonomy(searchParams, purpose);
  const { t } = useI18n();
  const latest = useMemo(() => getLatestAssessment(), []);
  const assessment = latest?.kind === 'legacy' ? latest.assessment : null;
  const logs = useMemo(() => getLogs(), []);
  const [filters, setFilters] = useState<ExerciseFilters>(() => buildInitialFilters(searchParams, assessment));
  const assessmentEquipment = useMemo(() => assessment?.equipment?.filter((item) => validEquipment.includes(item)) ?? [], [assessment]);
  // The standalone route keeps main’s legacy warning behavior. Keep the
  // library warning independent of the latest record used for recommendations.
  const legacyWarningAssessment = useMemo(() => getSavedAssessment(), []);
  const legacyHigh = shouldStopForPain(legacyWarningAssessment?.pain ?? null);
  const extendedWarningArea = !standaloneShoulderNeck && latest?.kind === 'extended'
    && shouldStopForPain(latest.assessment.pain) ? latest.assessment.bodyArea : null;
  const showHighPainWarning = legacyHigh || extendedWarningArea !== null;
  const showEarlierLegacyWarning = !standaloneShoulderNeck && legacyHigh && latest?.kind === 'extended';
  const legacyWarningArea = legacyWarningAssessment?.bodyArea;
  const earlierLegacyWarningText = showEarlierLegacyWarning
    ? legacyWarningArea
      ? t('exercises.savedHighPainArea', { bodyArea: t(`discovery.bodyAreas.${legacyWarningArea}`) })
      : t('exercises.savedHighPain')
    : null;
  const highPainWarningText = extendedWarningArea ? t('exercises.painStopEmpty')
    : earlierLegacyWarningText ?? t('exercises.painStopEmpty');
  const noFit = filters.mode === 'recommended' && latest?.kind === 'extended';
  const isRecoveryRecommendation =
    filters.mode === 'recommended' &&
    (assessment?.mode === 'recovery' || shouldUseRecoveryMode(assessment?.pain ?? null));

  useEffect(() => {
    const cleanedSearchParams = removeDeprecatedFilterParams(searchParams);
    if (cleanedSearchParams) {
      setSearchParams(cleanedSearchParams, { replace: true });
      return;
    }

    const nextFilters = buildInitialFilters(searchParams, assessment);

    setFilters((current) => {
      return current.mode === nextFilters.mode &&
        current.bodyArea === nextFilters.bodyArea
        ? current
        : nextFilters;
    });
  }, [assessment, searchParams, setSearchParams]);

  function handleFilterChange(nextFilters: ExerciseFilters, discovery = { purpose, query, taxonomy }): void {
    const visibleFilters = normalizeVisibleFilters(nextFilters);
    setFilters(visibleFilters);
    const nextSearchParams = new URLSearchParams();

    if (favoritesOnly) nextSearchParams.set('favorites', '1');
    if (discovery.purpose !== 'all') nextSearchParams.set('purpose', discovery.purpose);
    if (discovery.query) nextSearchParams.set('q', discovery.query);
    if (discovery.taxonomy.strengthGroup !== 'all') nextSearchParams.set('group', discovery.taxonomy.strengthGroup);
    if (discovery.taxonomy.legPattern !== 'all') nextSearchParams.set('pattern', discovery.taxonomy.legPattern);
    if (discovery.taxonomy.rehabFunction !== 'all') nextSearchParams.set('function', discovery.taxonomy.rehabFunction);
    if (visibleFilters.mode !== 'recommended') nextSearchParams.set('mode', visibleFilters.mode);
    nextSearchParams.set('bodyArea', visibleFilters.bodyArea);
    if (showInlineSearch) {
      nextSearchParams.set('view', 'search');
      if (topicSize === 'a' || topicSize === 'b' || topicSize === 'c') nextSearchParams.set('size', topicSize);
    }

    setSearchParams(nextSearchParams, { replace: true });
  }

  function handleDiscoveryChange(nextPurpose: typeof purpose, nextQuery: string): void {
    handleFilterChange(filters, { purpose: nextPurpose, query: nextQuery, taxonomy: nextPurpose === purpose ? taxonomy : EMPTY_TAXONOMY });
  }

  function getFilteredExercises(nextFilters: ExerciseFilters) {
    if (nextFilters.mode === 'recommended' && (latest?.kind === 'extended' || (!assessment && nextFilters.bodyArea === 'all'))) {
      return [];
    }

    if (nextFilters.mode === 'recommended') {
      return getRecommendedExercises(exercises, nextFilters, {
        assessment,
        assessmentEquipment,
        logs,
      });
    }

    return filterExercises(exercises, nextFilters, {
      hasAssessment: Boolean(assessment),
      assessmentEquipment,
    });
  }

  const filtered = useMemo(() => {
    return getFilteredExercises(filters);
  }, [assessment, filters, logs]);

  function visibleMatches(items: Exercise[]): Exercise[] {
    return items.filter(exercise => matchesExerciseDiscovery(exercise, purpose, query)
      && matchesExerciseTaxonomy(exercise.id, purpose, taxonomy)
      && (!favoritesOnly || favorites.ids.includes(exercise.id)));
  }
  const visibleExercises = visibleMatches(filtered);
  const hasDiscoveryFilters = purpose !== 'all' || Boolean(query.trim()) || favoritesOnly;
  const discoveryEmpty = visibleExercises.length === 0 && hasDiscoveryFilters && !showHighPainWarning;
  const resultGroups = purpose === 'rehab'
    ? REHAB_DISCOVERY_GROUPS.map(group => ({
      id: group,
      exercises: visibleExercises.filter(exercise => (getExercisePurposeInfo(exercise.id)?.rehabGroup ?? 'control') === group),
    }))
    : [{ id: 'all', exercises: visibleExercises }];

  const availability = useMemo<FilterAvailability>(() => {
    function countFor(nextFilters: ExerciseFilters): number {
      const matches = getFilteredExercises(nextFilters);
      return visibleMatches(matches).length;
    }

    const bodyArea = Object.fromEntries(BODY_AREAS.map((bodyAreaOption) => [
      bodyAreaOption,
      countFor({ ...filters, bodyArea: bodyAreaOption }),
    ])) as FilterAvailability['bodyArea'];

    return { bodyArea };
  }, [assessment, assessmentEquipment, filters, logs, favoritesOnly, favorites.ids, purpose, query, taxonomy.strengthGroup, taxonomy.legPattern, taxonomy.rehabFunction]);

  function clearExerciseFilters(): void {
    handleFilterChange({
      mode: 'recommended',
      bodyArea: 'all',
      type: 'all',
      level: 'all',
      equipment: [],
      noEquipmentOnly: false,
      duration: 'all',
      painSensitive: false,
    }, { purpose: 'all', query: '', taxonomy: EMPTY_TAXONOMY });
  }

  function tryBodyweightExercises(): void {
    handleFilterChange({
      ...filters,
      mode: assessment ? filters.mode : 'all',
      bodyArea: filters.bodyArea !== 'all' ? filters.bodyArea : (assessment?.bodyArea ?? 'all'),
    });
  }

  function backToRecommended(): void {
    handleFilterChange({
      mode: 'recommended',
      bodyArea: assessment?.bodyArea ?? 'all',
      type: 'all',
      level: 'all',
      equipment: [],
      noEquipmentOnly: false,
      duration: 'all',
      painSensitive: false,
    });
  }

  const purposeBrowse = !standaloneShoulderNeck && filters.mode === 'all' && (purpose === 'rehab' || purpose === 'strength');
  const prioritizeLibraryResults = !showTopicIndex && !standaloneShoulderNeck
    && filters.mode === 'all' && filters.bodyArea === 'all' && purpose === 'all';
  const topicBodyArea = getBodyAreaParam(searchParams.get('bodyArea'));
  const prioritizeBodyAreaResults = !showTopicIndex && !standaloneShoulderNeck
    && filters.mode === 'all' && topicBodyArea !== 'all' && purpose === 'all';
  const resultsTopic = topicBodyArea !== 'all'
    ? t(`discovery.bodyAreas.${topicBodyArea}`)
    : purpose === 'strength'
      ? taxonomy.strengthGroup === 'all' ? t('libraryTopics.strength') : t(`taxonomy.groups.${taxonomy.strengthGroup}`)
      : purpose === 'rehab' ? t('discovery.purposes.rehab') : null;
  const showCalfShortcut = purpose === 'rehab' && filters.mode === 'all'
    && filters.bodyArea === 'all' && !query.trim() && taxonomy.rehabFunction === 'all' && !favoritesOnly;

  useEffect(() => {
    if (!showTopicIndex) return;
    document.documentElement.classList.add('exercise-topic-index-open');
    return () => { document.documentElement.classList.remove('exercise-topic-index-open'); };
  }, [showTopicIndex]);

  const emptyMessage = (() => {
    if (showHighPainWarning) return highPainWarningText;
    if (filters.mode === 'recommended' && !assessment && filters.bodyArea === 'all') {
      return t('exercises.chooseBodyArea');
    }
    if (isRecoveryRecommendation && filtered.length === 0) {
      return t('exercises.recoveryNoMatchEmpty');
    }
    return t('exercises.empty');
  })();

  return (
    <div className={`page ${showTopicIndex ? `space-y-1 exercise-topic-page${showHighPainWarning ? ' exercise-topic-page-with-alert' : ''}` : 'space-y-5'}`}
      onKeyDown={showInlineSearch ? event => {
        if (event.key !== 'Escape' || event.nativeEvent.isComposing || event.defaultPrevented) return;
        event.preventDefault();
        navigate(mapTarget, { replace: true });
      } : undefined}>
      <div>
        <h1 ref={libraryTitleRef} tabIndex={-1} className={`font-bold text-ink ${showTopicIndex ? 'pr-24 text-2xl min-[480px]:pr-0 min-[480px]:text-3xl' : 'text-3xl'}`}>{standaloneShoulderNeck ? t('discovery.bodyAreas.shoulder_neck') : t('exercises.title')}{!standaloneShoulderNeck && resultsTopic ? ` · ${resultsTopic}` : ''}</h1>
        {!showTopicIndex && <Link to={standaloneShoulderNeck ? '/' : showInlineSearch ? mapTarget : '/exercises'} replace={showInlineSearch} className="focus-ring inline-flex min-h-11 items-center font-semibold text-calm-800 underline">{t(standaloneShoulderNeck ? 'nav.home' : showInlineSearch ? 'libraryTopics.backToMap' : 'libraryTopics.back')}</Link>}
      </div>
      {showTopicIndex && <ExerciseTopicIndex searchLinkRef={searchLinkRef} />}
      {!showTopicIndex && filters.mode === 'recommended' && assessment?.bodyArea ? (
        <section className="rounded-lg border border-calm-100 bg-calm-50 p-4" aria-labelledby="starting-choices-title">
          <h2 id="starting-choices-title" className="text-lg font-bold text-calm-800">{t('exercises.startingTitle')}</h2>
          <p className="mt-1 text-sm leading-6 text-calm-700">
            {t('exercises.startingReason', { bodyArea: t(`bodyAreas.${assessment.bodyArea}.label`) })}
          </p>
        </section>
      ) : null}
      {showHighPainWarning ? (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-4 font-semibold text-amber-900" role="alert">
          {extendedWarningArea && (
            <span className="block">{t('exercises.highPainAssessmentArea', { bodyArea: t(`bodyAreas.${extendedWarningArea}.label`) })}</span>
          )}
          {highPainWarningText}
          {extendedWarningArea && earlierLegacyWarningText && (
            <span className="mt-2 block font-normal">{earlierLegacyWarningText}</span>
          )}
        </div>
      ) : null}
      {showCalfShortcut && (
        <a href="/calf-self-massage-guide.html" className="focus-ring inline-flex min-h-11 items-center rounded-lg border border-calm-200 bg-white px-3 py-2 font-bold text-calm-800">
          {t('libraryTopics.calf')}
        </a>
      )}
      {!showTopicIndex && noFit && (
        <section className="card space-y-3 p-4" aria-labelledby="no-assessment-exercises">
          <h2 id="no-assessment-exercises" className="font-semibold">{t('exercises.noAssessmentExercises')}</h2>
          <Link className="focus-ring inline-flex min-h-11 items-center font-semibold underline" to="/exercises?mode=all&bodyArea=all">{t('discovery.viewAll')}</Link>
        </section>
      )}
      {!showTopicIndex && !noFit && <>
      {showInlineSearch && <ExerciseSearchField inputRef={searchInputRef} query={query} onChange={value => handleDiscoveryChange(purpose, value)} />}
      {!standaloneShoulderNeck && !showInlineSearch && <details className="card p-3">
        <summary className="focus-ring min-h-11 cursor-pointer py-2.5 font-bold text-calm-800">{t('libraryTopics.filters')}</summary>
      <div className="space-y-2">
        <button type="button" aria-pressed={favoritesOnly} onClick={() => { const next = !favoritesOnly; const params = new URLSearchParams(searchParams); if (next) params.set('favorites', '1'); else params.delete('favorites'); setSearchParams(params, { replace: true }); }} className="focus-ring min-h-11 rounded-md border border-calm-700 px-4 py-2 font-bold text-calm-800">{t(favoritesOnly ? 'favorites.showAll' : 'favorites.show')}</button>
        <p className="text-sm leading-6">{t('favorites.hint')}</p>
        {favorites.error && <p role="alert" className="text-red-800">{t('favorites.error')}</p>}
      </div>
      <ExerciseFilter filters={filters} availability={availability} onChange={handleFilterChange}
        taxonomy={taxonomy} onTaxonomyChange={value => handleFilterChange(filters, { purpose, query, taxonomy: value })}
        purpose={purpose} query={query} onDiscoveryChange={handleDiscoveryChange} onClear={clearExerciseFilters} />
      </details>}
      {resultGroups.filter(group => group.exercises.length > 0).map(group => <section key={group.id} className="space-y-3" aria-label={group.id === 'all' ? t('exercises.title') : t(`discovery.groups.${group.id}`)}>
        {group.id !== 'all' && <h2 className="text-xl font-bold text-ink">{t(`discovery.groups.${group.id}`)}</h2>}
        {group.id === 'care' && <p className="text-sm leading-6 text-slate-600">{t('discovery.careHint')}</p>}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {group.exercises.map(exercise => <ExerciseCard key={exercise.id} exercise={exercise} prioritizeSelection={purposeBrowse || standaloneShoulderNeck || prioritizeLibraryResults || prioritizeBodyAreaResults} />)}
        </div>
      </section>)}
      {discoveryEmpty && <section className="card space-y-3 p-4" role="status">
        <p>{t(favoritesOnly ? 'favorites.empty' : 'discovery.empty')}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="focus-ring min-h-11 rounded-md border border-calm-700 px-3 font-bold text-calm-800" onClick={() => {
            handleDiscoveryChange('all', '');
            if (showInlineSearch) searchInputRef.current?.focus();
          }}>{t('discovery.clear')}</button>
          {filters.mode === 'recommended' && <button type="button" className="focus-ring min-h-11 rounded-md bg-calm-700 px-3 font-bold text-white" onClick={() => handleFilterChange({ ...filters, mode: 'all' })}>{t('discovery.viewAll')}</button>}
        </div>
      </section>}
      {!standaloneShoulderNeck && !discoveryEmpty && filtered.length === 0 && !showHighPainWarning && !(filters.mode === 'recommended' && !assessment && filters.bodyArea === 'all') ? (
        <div className="card space-y-4 p-5 text-slate-700">
          <div>
            <h2 className="text-lg font-bold text-ink">{t('exercises.emptyTitle')}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">{t('exercises.emptyMessage')}</p>
            {isRecoveryRecommendation ? (
              <p className="mt-2 text-sm leading-6 text-amber-800">{t('exercises.recoveryNoMatchEmpty')}</p>
            ) : null}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <button
              type="button"
              onClick={clearExerciseFilters}
              className="focus-ring min-h-11 rounded-md bg-calm-700 px-4 text-sm font-bold text-white"
            >
              {t('exercises.emptyClearAction')}
            </button>
            <button
              type="button"
              onClick={tryBodyweightExercises}
              className="focus-ring min-h-11 rounded-md border border-slate-200 bg-white px-4 text-sm font-bold text-slate-800"
            >
              {t('exercises.emptyBodyweightAction')}
            </button>
            <button
              type="button"
              onClick={backToRecommended}
              className="focus-ring min-h-11 rounded-md px-4 text-sm font-bold text-calm-700"
            >
              {t('exercises.emptyRecommendedAction')}
            </button>
          </div>
        </div>
      ) : !discoveryEmpty && filtered.length === 0 ? (
        <div className="card p-5 text-slate-600">{emptyMessage}</div>
      ) : null}
      </>}
    </div>
  );
}
