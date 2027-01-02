import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { hasReviewedProgressionField } from './exercise-progression-policy.mjs';
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';

const temporary = mkdtempSync(join(process.cwd(), '.exercise-discovery-'));
const originalWindow = globalThis.window;
try {
  const entry = join(temporary, 'entry.tsx');
  writeFileSync(entry, `
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { I18nProvider } from '../src/services/i18n';
import ExercisesPage from '../src/pages/ExercisesPage';
import BreathingRelatedPage from '../src/pages/BreathingRelatedPage';
export { BODY_AREAS } from '../src/types/rehab';
export { matchesBrowseArea, isBreathingGuideRelated } from '../src/data/exerciseBrowseMembership';
export function breathingLibrary() { return renderToStaticMarkup(<MemoryRouter initialEntries={['/breathing-related']}><I18nProvider><BreathingRelatedPage /></I18nProvider></MemoryRouter>); }
export { exercises } from '../src/data/exercises';
export { exercisePurposes } from '../src/data/exercisePurposes';
export * from '../src/utils/exerciseDiscovery';
export { getRecommendedExercises } from '../src/utils/recommendationEngine';
export function library(url, standaloneShoulderNeck) { return renderToStaticMarkup(<MemoryRouter initialEntries={[url]}><I18nProvider><ExercisesPage standaloneShoulderNeck={standaloneShoulderNeck} /></I18nProvider></MemoryRouter>); }
`);
  async function buildLibrary(name, plugins = []) {
    const result = await build({ configFile: false, logLevel: 'silent', plugins, esbuild: { jsx: 'automatic' }, build: { ssr: entry, write: false } });
    const chunks = Array.isArray(result) ? result[0].output : result.output;
    const compiled = join(temporary, name + '.mjs');
    writeFileSync(compiled, chunks.find(item => item.type === 'chunk').code);
    return import(pathToFileURL(compiled));
  }
  const api = await buildLibrary('entry');
  const registry = JSON.parse(readFileSync('public/breathing/related-exercises.json', 'utf8'));
  for (const [id, row] of Object.entries(registry)) {
    const exercise = api.exercises.find(exercise => exercise.id === id);
    assert(exercise, 'membership must name a canonical exercise: ' + id);
    assert(row && Object.keys(row).every(key => ['extraAreas', 'breathingGuide'].includes(key)), id);
    const extra = row.extraAreas ?? [];
    assert(Array.isArray(extra) && new Set(extra).size === extra.length, id);
    assert(extra.every(area => api.BODY_AREAS.includes(area) && area !== exercise.bodyArea), id);
    assert(row.breathingGuide === undefined || row.breathingGuide === true, id);
  }
  const sampleId = 'shoulder-neck-chin-tuck'; // Synthetic membership only, never shipped as content.
  const fixture = await buildLibrary('fixture', [{
    name: 'synthetic-discovery-membership', enforce: 'pre',
    resolveId(id) { if (id.endsWith('/related-exercises.json')) return '\0virtual:synthetic-membership'; },
    load(id) {
      if (id === '\0virtual:synthetic-membership') return 'export default ' + JSON.stringify({
        [sampleId]: { extraAreas: ['shoulder', 'shoulder'], breathingGuide: true },
        'nonexistent-fixture': { extraAreas: ['shoulder'], breathingGuide: true },
      });
    },
  }]);
  const { exercises, exercisePurposes, matchesExerciseDiscovery, matchesExercisePurpose, getExercisePurposeInfo, parseExercisePurpose } = api;
  assert.deepEqual(Object.keys(exercisePurposes).sort(), exercises.map(item => item.id).sort(), 'every canonical ID has exactly one curated mapping');
  for (const [id, info] of Object.entries(exercisePurposes)) {
    assert(['rehab', 'strength'].includes(info.primaryPurpose), id);
    assert.equal(new Set([info.primaryPurpose, ...(info.secondaryPurposes ?? [])]).size, 1 + (info.secondaryPurposes?.length ?? 0), id);
  }
  assert.equal(getExercisePurposeInfo('missing-id'), undefined);
  assert.equal(getExercisePurposeInfo('__proto__'), undefined);
  assert.equal(matchesExercisePurpose('custom-private', 'rehab'), false, 'legacy kind is not a purpose');
  for (const value of [null, '', 'mobility', 'invalid']) assert.equal(parseExercisePurpose(value), 'all');
  assert.equal(parseExercisePurpose('strength'), 'strength');
  assert.equal(getExercisePurposeInfo('shoulder-external-rotation-band').primaryPurpose, 'rehab', 'movement type strength is not purpose');
  assert(matchesExercisePurpose('catalog-prone-ytw', 'rehab') && matchesExercisePurpose('catalog-prone-ytw', 'strength'));
  assert.equal(getExercisePurposeInfo('catalog-worlds-greatest-stretch').rehabGroup, 'mobility');
  assert.deepEqual(Object.entries(exercisePurposes).filter(([, value]) => value.rehabGroup === 'care').map(([id]) => id).sort(), ['catalog-quadriceps-foam-roller', 'knee-rice-care', 'neck-heat-relax']);
  const newIds = ['catalog-quadriceps-foam-roller'];
  const originalExercises = exercises.filter(exercise => !newIds.includes(exercise.id));
  assert.equal(originalExercises.length, 47);
  assert(originalExercises.every(exercise => exercise.progressions.length > 0 && hasReviewedProgressionField(exercise)));
  assert.deepEqual(exercises.filter(exercise => exercise.progressions.length === 0).map(exercise => exercise.id).sort(), [...newIds].sort());
  const eligibleEmptyProgressions = {catalogOnly: true, type: 'relaxation', dosageStatus: 'unspecified', progressions: []};
  assert(hasReviewedProgressionField(eligibleEmptyProgressions));
  for (const invalid of [
    {...eligibleEmptyProgressions, progressions: undefined}, {...eligibleEmptyProgressions, progressions: null},
    {...eligibleEmptyProgressions, progressions: 'none'}, {...eligibleEmptyProgressions, catalogOnly: false},
    {...eligibleEmptyProgressions, type: 'strength'}, {...eligibleEmptyProgressions, dosageStatus: undefined},
  ]) assert(!hasReviewedProgressionField(invalid), 'missing/malformed fields and unrelated empty progression arrays must fail');
  // The owner approved exactly one supplemental source-only change. Preserve
  // the original full-definition fingerprint by reversing only those two fields.
  const calf = originalExercises.find(exercise => exercise.id === 'ankle-calf-raise');
  assert.equal(calf.supplementalVideoSources.length, 1);
  assert.equal(calf.supplementalVideoSources[0].url, 'https://www.youtube.com/watch?v=mkHmanFkXIQ');
  assert.equal(calf.supplementalVideoSources[0].credit, 'Squat University');
  assert.equal(calf.sourceRef, '互動式踝關節穩定性指南.txt; user-provided supplemental reference: Squat University, https://www.youtube.com/watch?v=mkHmanFkXIQ (metadata checked 2026-12-31; content not assessed)');
  const baselineDefinitions = originalExercises.map(exercise => {
    if (exercise.id !== 'ankle-calf-raise') return exercise;
    const { supplementalVideoSources, ...unchanged } = exercise;
    return { ...unchanged, sourceRef: '互動式踝關節穩定性指南.txt' };
  });
  assert.equal(createHash('sha256').update(JSON.stringify(baselineDefinitions)).digest('hex'), '631200c5c7c8e5cb29ad0c9f8770894b1c6164afc78d11cb3744092c3e79a4df', 'original 47 definitions unchanged apart from the one approved source-only reference');
  for (const id of newIds) {
    const item = exercises.find(exercise => exercise.id === id);
    assert(item?.catalogOnly);
    assert.equal(item.dosageStatus, 'unspecified');
    assert.deepEqual([item.sets, item.reps, item.holdSeconds, item.restSeconds], [0, 0, 0, 0]);
    assert.deepEqual(item.requiredEquipment, ['foam_roller']);
    assert(matchesExercisePurpose(id, 'rehab')); assert(!matchesExercisePurpose(id, 'strength'));
  }
  const snapshot = JSON.stringify(exercises);
  const ids = (purpose, query = '') => exercises.filter(item => matchesExerciseDiscovery(item, purpose, query)).map(item => item.id);
  assert.equal(ids('all').length, 48);
  assert.equal(ids('rehab').length, 38);
  assert.equal(ids('strength').length, 27);
  assert(ids('rehab', 'external rotation').includes('shoulder-external-rotation-band'));
  assert(ids('rehab', '肩關節外旋').includes('shoulder-external-rotation-band'));
  assert(ids('strength', 'ＳＱＵＡＴ').includes('catalog-squat'), 'NFKC search');
  assert.equal(ids('rehab', 'bench press').length, 0, 'purpose and name intersect');
  assert.equal(JSON.stringify(exercises), snapshot, 'discovery never mutates canonical content');

  let values;
  function seed(language, assessment = null, favorites = []) {
    values = new Map([['rehab.language.v1', language], ['rehab.trainingLogs.v2', '[]'], ['rehab.favoriteExercises.v1', JSON.stringify(favorites)]]);
    if (assessment) values.set('rehab.assessment.v1', JSON.stringify(assessment));
    globalThis.window = { localStorage: {
      getItem: key => values.get(key) ?? null,
      setItem: () => { throw Error('discovery must not write storage'); },
      removeItem: () => { throw Error('discovery must not remove storage'); },
    } };
  }
  function renderedIds(url, standaloneShoulderNeck = false, target = api) {
    const before = JSON.stringify([...values]);
    const html = target.library(url, standaloneShoulderNeck);
    assert.equal(JSON.stringify([...values]), before);
    const links = [...html.matchAll(/href="\/exercise\/([^?/#"]+)/g)].map(match => match[1]);
    const unique = [...new Set(links)];
    for (const id of unique) assert.equal(links.filter(value => value === id).length, 2, `one card with two detail/record links: ${id}`);
    return { html, ids: unique };
  }
  for (const language of ['zh-TW', 'en']) {
    seed(language);
    const integratedNeck = renderedIds('/exercises?mode=all&bodyArea=shoulder_neck');
    const standaloneNeck = renderedIds('/shoulder-neck?bodyArea=hip&q=not-applied', true);
    assert.deepEqual(standaloneNeck.ids, integratedNeck.ids);
    assert.deepEqual(standaloneNeck.ids, exercises.filter(item => api.matchesBrowseArea(item, 'shoulder_neck')).map(item => item.id));
    assert(standaloneNeck.ids.every(id => standaloneNeck.html.includes('/exercise/' + id + '?from=shoulder-neck')));
    assert(!integratedNeck.html.includes('from=shoulder-neck'));
    const neckFirst = standaloneNeck.html.match(/<article\b[\s\S]*?<\/article>/)?.[0] ?? '';
    const integratedFirst = integratedNeck.html.match(/<article\b[\s\S]*?<\/article>/)?.[0] ?? '';
    const click = (card) => card.indexOf('/exercise/shoulder-neck-chin-tuck?');
    const art = (card) => card.indexOf('<img');
    assert(art(neckFirst) > 0 && click(neckFirst) > neckFirst.indexOf('<h3') && click(neckFirst) < art(neckFirst), 'Standalone first card has title and its detail link above the artwork');
    assert(art(integratedFirst) > 0 && click(integratedFirst) > integratedFirst.indexOf('<h3') && click(integratedFirst) < art(integratedFirst), 'Integrated body-area cards show title and detail link above the artwork');

    const shoulder = '/exercises?mode=all&bodyArea=shoulder';
    const all = '/exercises?mode=all&bodyArea=all';
    assert.deepEqual(renderedIds(shoulder, false, fixture).ids,
      exercises.filter(item => item.bodyArea === 'shoulder' || item.id === sampleId).map(item => item.id));
    assert.deepEqual(renderedIds('/shoulder-neck', true, fixture).ids, renderedIds('/exercises?mode=all&bodyArea=shoulder_neck', false, fixture).ids);
    assert(renderedIds('/shoulder-neck', true, fixture).ids.includes(sampleId));
    assert.deepEqual(renderedIds(all, false, fixture).ids, renderedIds(all).ids, 'All stays deduplicated');
    const breathing = fixture.breathingLibrary();
    const linkedIds = [...breathing.matchAll(/href="\/exercise\/([^?/#"]+)\?from=breathing-related/g)].map(value => value[1]);
    assert.deepEqual(new Set(linkedIds), new Set([sampleId]), 'same canonical ID; no unknown or untagged cards');
    assert.equal(linkedIds.length, 2, 'one card, standard detail plus record links');
    assert(breathing.includes('/breathing/index.html#related-guide'));
    assert.deepEqual(new Set([...api.breathingLibrary().matchAll(/href="\/exercise\/([^?/#"]+)\?/g)].map(hit => hit[1])), new Set(exercises.filter(api.isBreathingGuideRelated).map(item => item.id)));

    const landing = renderedIds('/exercises');
    assert.equal(landing.ids.length, 0, 'topic index does not show unrelated results');
    assert(!landing.html.includes('type="search"'), 'search is progressively disclosed');
    const topicLabels = language === 'en'
      ? ['Breathing', 'Strength', 'Neck &amp; shoulder', 'Shoulder', 'Core', 'Hip', 'Knee', 'Calf relief', 'Ankle', 'For today', 'Search exercises', 'Saved']
      : ['呼吸練習', '肌力', '肩頸', '肩', '核心', '髖', '膝', '小腿放鬆', '踝', '今日建議', '搜尋動作', '收藏'];
    const topicTargets = [
      '/breathing/index.html',
      '/exercises?mode=all&amp;bodyArea=all&amp;purpose=strength',
      '/exercises?mode=all&amp;bodyArea=shoulder_neck',
      '/exercises?mode=all&amp;bodyArea=shoulder',
      '/exercises?mode=all&amp;bodyArea=all&amp;purpose=strength&amp;group=core',
      ...['hip', 'knee'].map(area => `/exercises?mode=all&amp;bodyArea=${area}`),
      '/calf-self-massage-guide.html', '/exercises?mode=all&amp;bodyArea=ankle',
      '/exercises?mode=recommended', '/exercises?mode=all&amp;bodyArea=all&amp;view=search',
      '/exercises?mode=all&amp;bodyArea=all&amp;favorites=1',
    ];
    const topicLinks = [...landing.html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)]
      .map(([, href, content]) => [href, content.replace(/<[^>]*>/g, '')]);
    assert.deepEqual(topicLinks, topicTargets.map((target, index) => [target, topicLabels[index]]));
    const global = renderedIds('/exercises?mode=all&bodyArea=all&view=search');
    assert.equal(global.ids.length, 48);
    assert.equal((global.html.match(/type="search"/g) ?? []).length, 1);
    assert(!global.html.includes('<details'), 'inline results do not show the duplicate filters');
    const previousAll = renderedIds('/exercises?mode=all&bodyArea=all');
    assert.deepEqual(previousAll.ids, global.ids);
    assert(previousAll.html.indexOf('type="search"') > previousAll.html.indexOf('<details'), 'legacy browse URL preserves filters');
    assert(renderedIds('/exercises?mode=all&bodyArea=all&view=search&q=external+rotation').ids.includes('shoulder-external-rotation-band'));
    assert.match(landing.html, /data-testid="exercise-topic-map" data-map-size="c"/);
    for (const [size, height] of Object.entries({ a: 402, b: 420, c: 437 })) {
      const { html, ids } = renderedIds(`/exercises?size=${size}`);
      assert.equal(ids.length, 0, 'preview size keeps the topic index');
      assert(html.includes(`data-testid="exercise-topic-map" data-map-size="${size}"`));
      assert(html.includes(`viewBox="0 0 280 ${height}" preserveAspectRatio="xMidYMid meet"`));
    }
    assert(renderedIds('/exercises?size=unknown').html.includes('data-map-size="c"'));
    assert.match(landing.html, /aria-hidden="true" data-testid="exercise-topic-backdrop"/);
    for (const icon of ['calendar-check', 'search', 'star']) {
      assert.match(landing.html, new RegExp(`<svg[^>]*class="[^"]*lucide-${icon}[^"]*"[^>]*aria-hidden="true"`));
    }
    const existingBodyArt = JSON.parse(readFileSync('src/data/bodyMapGeometry.json', 'utf8'));
    assert(landing.html.includes(`data-testid="exercise-topic-existing-body-art" d="${existingBodyArt.silhouette}"`));
    assert(landing.html.includes(`d="${existingBodyArt.ink}"`));
    const existingContours = new Set(existingBodyArt.ink.match(/M[^M]+/g));
    const paintedContours = [...landing.html.matchAll(/data-body-paint="([^"]+)" d="([^"]+)" fill="([^"]+)"/g)];
    assert.deepEqual(paintedContours.map(([, part]) => part), ['hair', 'shirt', 'shorts', 'socks', 'socks', 'shoes', 'shoes', 'soles', 'soles']);
    assert(paintedContours.every(([, , d]) => existingContours.has(d)));
    assert.equal(new Set(paintedContours.map(([, , , fill]) => fill)).size, 6);
    assert.equal((landing.html.match(/data-map-connector=/g) ?? []).length, 7);
    assert.equal((landing.html.match(/data-map-pin=/g) ?? []).length, 7);
    assert.equal((landing.html.match(/data-map-hip-hit=/g) ?? []).length, 1);

    assert(!landing.html.includes('data-region-key='), 'navigation does not expose soreness hotspot UI');
    for (const group of ['core', 'push', 'pull', 'legs']) {
      const results = renderedIds(`/exercises?mode=all&bodyArea=all&purpose=strength&group=${group}`);
      assert.deepEqual(results.ids.sort(), Object.entries(exercisePurposes)
        .filter(([, info]) => info.strengthGroups?.includes(group)).map(([id]) => id).sort());
      assert(!results.html.includes('id="library-topics-title"'), 'deep link skips the topic index');
      assert.match(results.html, /<details[^>]*><summary[^>]*>/);
      assert.doesNotMatch(results.html, /<details[^>]* open=/);
    }
    assert.deepEqual(renderedIds('/exercises?mode=all').ids.sort(), ids('all').sort());
    const rehab = renderedIds('/exercises?mode=all&purpose=rehab');
    assert.deepEqual(rehab.ids.sort(), ids('rehab').sort());
    const calfPath = 'href="/calf-self-massage-guide.html"';
    assert(rehab.html.includes(calfPath), 'rehab browse keeps the calf shortcut above results');
    assert(!renderedIds('/exercises?mode=all&purpose=rehab&favorites=1').html.includes(calfPath), 'favorite-only results do not add an unfiltered shortcut');
    assert(!renderedIds('/exercises?mode=all&purpose=strength').html.includes(calfPath), 'strength results do not display the rehab shortcut');
    assert(rehab.html.includes(language === 'en' ? 'Care and relaxation' : '照護與放鬆'));
    assert(rehab.html.includes('aria-pressed="true"'));
    assert.deepEqual(renderedIds('/exercises?mode=all&purpose=strength&q=squat').ids.sort(), ids('strength', 'squat').sort());
    const empty = renderedIds('/exercises?mode=all&purpose=rehab&q=bench%20press');
    assert.equal(empty.ids.length, 0);
    assert(empty.html.includes(language === 'en' ? 'Clear purpose and search' : '清除用途與搜尋'));
    const invalid = renderedIds('/exercises?mode=all&purpose=invalid');
    assert.equal(invalid.ids.length, 48);
    seed(language, null, ['catalog-prone-ytw', 'catalog-bench-press']);
    assert.deepEqual(renderedIds('/exercises?mode=all&purpose=rehab&favorites=1').ids, ['catalog-prone-ytw']);

    const assessment = { bodyArea: 'shoulder', mode: 'beginner', pain: 1, equipment: ['bodyweight'] };
    seed(language, assessment);
    assert.equal(renderedIds('/exercises?mode=all&bodyArea=all').ids.length, 48, 'explicit all areas overrides browsing default without changing assessment');
    const filters = { mode: 'recommended', bodyArea: 'shoulder', type: 'all', level: 'all', equipment: [], noEquipmentOnly: false, duration: 'all', painSensitive: false };
    const recommended = api.getRecommendedExercises(exercises, filters, { assessment, assessmentEquipment: ['bodyweight'], logs: [] });
    for (const area of ['ankle', 'knee']) {
      const rollerContext = { assessment: { ...assessment, bodyArea: area, equipment: ['foam_roller'] }, assessmentEquipment: ['foam_roller'], logs: [] };
      const rollerFilters = {...filters, bodyArea: area, equipment: ['foam_roller']};
      const originalRecommended = api.getRecommendedExercises(originalExercises, rollerFilters, rollerContext).map(item => item.id);
      const currentRecommended = api.getRecommendedExercises(exercises, rollerFilters, rollerContext).map(item => item.id);
      assert.deepEqual(currentRecommended, originalRecommended, 'roller catalog-only additions do not alter recommendations');
      assert(currentRecommended.every(id => !newIds.includes(id)));
    }
    const recommendedAllAreas = renderedIds('/exercises?bodyArea=all');
    assert.deepEqual(recommendedAllAreas.ids, recommended.map(item => item.id), 'all areas in recommended scope still uses the assessment area');
    assert.deepEqual(renderedIds('/exercises?bodyArea=all', false, fixture).ids, recommendedAllAreas.ids, 'cross-listing does not affect assessment recommendations');
    assert(!recommendedAllAreas.html.includes(language === 'en' ? '>All body areas</button>' : '>全部部位</button>'), 'recommended scope must not offer an ineffective all-body control');
    const recommendedStrength = renderedIds('/exercises?purpose=strength').ids;
    assert.deepEqual(recommendedStrength, recommended.filter(item => matchesExerciseDiscovery(item, 'strength', '')).map(item => item.id), 'purpose only narrows the original recommendation order');
    assert(recommendedStrength.every(id => !exercises.find(item => item.id === id).catalogOnly), 'catalog-only cannot leak through purpose');
    const recommendPath = '/exercises?mode=recommended&bodyArea=shoulder';
    const safetyKey = 'rehab.safetyGate.v1';
    const today = new Date().toLocaleDateString('en-CA');
    const current = { completed: true, safetyDate: today, blocked: false, redFlags: [] };
    const blocked = { ...current, blocked: true, redFlags: ['acute-severe-pain'] };
    const notice = 'data-testid="recommendation-safety-notice"';
    const starting = 'id="starting-choices-title"';
    const guardLink = 'href="/safety"';
    const normal = renderedIds(recommendPath);
    assert.ok(normal.ids.length > 0);
    assert.ok(normal.html.includes(starting));
    for (const status of [current, { ...blocked, safetyDate: '2000-01-01' }, { ...blocked, completed: false }, { ...blocked, redFlags: [] }]) {
      values.set(safetyKey, JSON.stringify(status));
      assert.deepEqual(renderedIds(recommendPath), normal, 'no inferred warning or safety approval');
    }
    values.set(safetyKey, '{');
    assert.deepEqual(renderedIds(recommendPath), normal, 'malformed prior data does not create a new recommendation state');
    const readValue = globalThis.window.localStorage.getItem;
    globalThis.window.localStorage.getItem = key => {
      if (key === safetyKey) throw Error('storage denied');
      return readValue(key);
    };
    assert.deepEqual(renderedIds(recommendPath), normal, 'failed reads do not create a new recommendation state');
    globalThis.window.localStorage.getItem = readValue;
    values.set(safetyKey, JSON.stringify(blocked));
    const paused = renderedIds(recommendPath);
    assert.equal(paused.ids.length, 0);
    assert.ok(paused.html.includes(notice) && paused.html.includes(guardLink));
    assert.ok(!paused.html.includes(starting) && !paused.html.includes('<details'));
    assert.ok(paused.html.includes(language === 'en' ? 'Skip training today.' : '今天先不要訓練。'));
    assert.equal(renderedIds('/exercises?mode=all&bodyArea=all').ids.length, 47, 'normal library remains unchanged');
    assert.ok(renderedIds('/shoulder-neck', true).ids.length > 0, 'standalone browse remains unchanged');
    seed(language, { ...assessment, pain: 6 });
    values.set(safetyKey, JSON.stringify(blocked));
    const painful = renderedIds(recommendPath);
    assert.equal(painful.ids.length, 0);
    assert.ok(painful.html.includes(notice));
    assert.ok(painful.html.includes(language === 'en' ? 'Your current pain score is high.' : '目前疼痛分數偏高'));
    seed(language, { ...assessment, pain: 6 });
    assert.equal(renderedIds('/exercises?purpose=strength').ids.length, 0);
  }
  console.log('Exercise discovery Pass: 48 curated IDs, dual-purpose overlap, care/mobility, bilingual name search, actual Library SSR intersections, deduplication, unchanged recommendation order/eligibility, pain stop and storage bytes.');
} finally {
  globalThis.window = originalWindow;
  rmSync(temporary, { recursive: true, force: true });
}
