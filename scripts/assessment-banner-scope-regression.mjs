import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';

const dir = mkdtempSync(join(process.cwd(), '.assessment-banner-qa-'));
const previousWindow = globalThis.window;
let cases = 0;
try {
  const entry = join(dir, 'entry.tsx');
  writeFileSync(entry, `
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { I18nProvider } from '../src/services/i18n';
import ExercisesPage from '../src/pages/ExercisesPage';
export function library(url, standaloneShoulderNeck) {
  return renderToStaticMarkup(<MemoryRouter initialEntries={[url]}><I18nProvider><ExercisesPage standaloneShoulderNeck={standaloneShoulderNeck} /></I18nProvider></MemoryRouter>);
}
`);
  const buildVariant = async (name, file) => {
    const plugins = file ? [{
      name: 'paired-exact-source',
      enforce: 'pre',
      load(id) {
        if (id === resolve('src/pages/ExercisesPage.tsx')) return readFileSync(file, 'utf8');
      },
    }] : [];
    const output = await build({ configFile: false, logLevel: 'silent', plugins, esbuild: { jsx: 'automatic' },
      build: { ssr: entry, write: false } });
    const compiled = join(dir, name + '.mjs');
    writeFileSync(compiled, (Array.isArray(output) ? output[0] : output).output.find(part => part.type === 'chunk').code);
    return import(pathToFileURL(compiled));
  };
  const candidate = await buildVariant('candidate');
  const oldHead = process.env.REHAB_PRE_FIX_PAGE ? await buildVariant('exact-history', process.env.REHAB_PRE_FIX_PAGE) : null;
  const mainPage = process.env.REHAB_MAIN_PAGE ? await buildVariant('original-main', process.env.REHAB_MAIN_PAGE) : null;
  const earlier = '2026-12-16T12:00:00.000Z';
  const later = '2026-12-18T12:00:00.000Z';
  const legacy = (bodyArea, pain, completedAt = earlier) => ({ bodyArea, pain, completedAt });
  const extended = (bodyArea, pain, completedAt = later) => ({
    bodyArea, pain, completedAt, confidence: 3, functionalBaseline: 5, equipment: ['chair'], sessionLength: 5,
  });
  const urls = [
    ['/exercises', false], ['/exercises?mode=all&bodyArea=shoulder_neck', false],
    ['/exercises?mode=recommended', false], ['/shoulder-neck', true],
  ];
  const row = (scenario, legacyEntry, extendedEntries, rules) => ({ scenario, legacyEntry, extendedEntries, ...rules });
  const fixtures = [
    row('no-data', null, [], { library: null, standalone: false, old: null }),
    ...['core', 'calf'].flatMap(area => [
      row(area + '-latest-low', legacy('shoulder', 6), [extended(area, 5)],
        { library: 'savedArea', standalone: true, old: null, noFit: true }),
      row(area + '-latest-high', legacy('shoulder', 5), [extended(area, 6)],
        { library: area, standalone: false, old: area, noFit: true }),
      row(area + '-both-high', legacy('shoulder_neck', 6), [extended(area, 6)],
        { library: area, standalone: true, old: area, noFit: true, secondary: 'savedArea' }),
      row(area + '-both-high-unknown-legacy', legacy(undefined, 10, null), [extended(area, 10)],
        { library: area, standalone: true, old: area, noFit: true, secondary: 'savedUnknown' }),
      row(area + '-extended-after-undated-unknown-legacy', legacy(undefined, 10, null), [extended(area, 0)],
        { library: 'savedUnknown', standalone: true, old: null, noFit: true }),
      row(area + '-only-high', null, [extended(area, 10)],
        { library: area, standalone: false, old: area, noFit: true }),
      row(area + '-only-low', null, [extended(area, 5)],
        { library: null, standalone: false, old: null, noFit: true }),
    ]),
    row('hip-main-compatibility', legacy('hip', 6), [], { library: 'legacy', standalone: true, old: 'legacy' }),
    row('older-extended-does-not-override-latest-legacy', legacy('shoulder', 5, later), [extended('core', 6, earlier)],
      { library: null, standalone: false, old: null }),
    row('latest-extended-policy-unchanged', null, [extended('core', 6, earlier), extended('calf', 5, later)],
      { library: null, standalone: false, old: null, noFit: true }),
  ];
  const alerts = html => [...html.matchAll(/<div[^>]+role="alert"[^>]*>(.*?)<\/div>/gs)].map(m => m[1]);
  const cards = html => [...html.matchAll(/href="\/exercise\/([^?/#"]+)/g)].map(m => m[1]);
  for (const language of ['zh-TW', 'en']) for (const fixture of fixtures) {
    const entries = new Map([['rehab.language.v1', language]]);
    if (fixture.legacyEntry) entries.set('rehab.assessment.v1', JSON.stringify(fixture.legacyEntry));
    for (const e of fixture.extendedEntries) entries.set(`rehab.assessment.${e.bodyArea}.v1`, JSON.stringify(e));
    globalThis.window = { localStorage: {
      getItem: key => entries.get(key) ?? null,
      setItem: () => { throw Error('banner must not write storage'); },
      removeItem: () => { throw Error('banner must not remove storage'); },
    } };
    const baseline = JSON.stringify([...entries]);
    for (const [url, standalone] of urls) {
      const expected = standalone ? (fixture.standalone ? 'legacy' : null) : fixture.library;
      const tag = [language, fixture.scenario, url].join(' / ');
      const rendered = candidate.library(url, standalone);
      const found = alerts(rendered);
      assert.equal(found.length, expected ? 1 : 0, tag);
      if (expected === 'savedArea' || expected === 'savedUnknown') {
        assert.match(found[0], language === 'en' ? /A saved assessment recorded high pain/ : /已儲存的評估顯示/);
        assert.doesNotMatch(found[0], /current|目前|Stop training|停止訓練/);
        if (expected === 'savedArea') assert.match(found[0], language === 'en' ? /shoulder/i : /肩/);
      } else if (expected) {
        assert.match(found[0], language === 'en' ? /current pain score/ : /目前疼痛分數/);
      }
      if (expected === 'core' || expected === 'calf') {
        const names = { core: ['Core', '核心'], calf: ['Calf', '小腿'] };
        const alertBody = found[0];
        const source = language === 'en' ? 'Assessment area: ' : '評估部位：';
        const guidance = language === 'en' ? 'Stop training' : '建議先停止訓練';
        const historical = language === 'en' ? 'A saved assessment recorded high pain' : '已儲存的評估顯示';
        assert(alertBody.includes(source + names[expected][language === 'en' ? 0 : 1]), tag + ' explicit current source');
        assert(alertBody.indexOf(source) < alertBody.indexOf(guidance), tag + ' current source before stop guidance');
        if (fixture.secondary) {
          assert(alertBody.indexOf(historical) > alertBody.indexOf(guidance), tag + ' saved observation is secondary');
          const historicalLine = alertBody.slice(alertBody.indexOf(historical));
          assert.doesNotMatch(historicalLine, /current|目前|Stop training|停止訓練/);
          if (fixture.secondary === 'savedArea') assert.match(historicalLine, language === 'en' ? /shoulder/i : /肩/);
          else assert.doesNotMatch(historicalLine, language === 'en' ? / for / : /「/);
        } else {
          assert(!alertBody.includes(historical), tag + ' no duplicate historic line');
        }
      }
      const recommended = url.includes('mode=recommended');
      if (recommended && fixture.noFit) {
        assert.equal(cards(rendered).length, 0, tag + ' no-fit cards');
        assert(rendered.includes('id="no-assessment-exercises"'), tag + ' no-fit marker');
      }
      if (oldHead) {
        const old = oldHead.library(url, standalone);
        assert.equal(alerts(old).length, fixture.old ? 1 : 0, tag + ' exact-head symptom');
        assert.deepEqual(cards(rendered), cards(old), tag + ' exercise cards identical to old head');
      }
      if (mainPage && standalone) assert.deepEqual(found, alerts(mainPage.library(url, true)), tag + ' identical standalone to main');
      assert.equal(JSON.stringify([...entries]), baseline, tag + ' no writes');
      cases++;
    }
  }
  console.log(`Assessment banner: ${cases} bilingual synthetic renders passed; paired #409 old head=${!!oldHead}, main standalone=${!!mainPage}.`);
} finally {
  globalThis.window = previousWindow;
  rmSync(dir, { recursive: true, force: true });
}
