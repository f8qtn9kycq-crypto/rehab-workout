import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';
const temporary = mkdtempSync(join(process.cwd(), '.identity-art-regression-'));
try {
  const ytwFolder = '/exercise-visuals/detail/catalog-prone-ytw/';
  for (const [file, digest] of [
    ['y.webp', 'a9c70e37d86f58151fdd9c4c6ef1d50d2212e1e0dab46d466a0e96e615ba3343'],
    ['t.webp', '691df33a8638870bc8a98df5842c66da21486570a5a61b88cc1bf409ea8e214e'],
    ['w.webp', 'cd0ab35b2a6fcbfd0175d1430c67adf10890e668d5184cfdab196ee03aa1c93b'],
    ['side-start.webp', '749469ebc69f55c813ff53acbbe3153c0e5bf877a4b29bdba9e56d27ed72266a'],
    ['side-lift.webp', '86812c885a1dfa27fde3b8336db3b8c0db6be464c9e2bf03c6fbc3be7523743d'],
  ]) {
    const bytes = readFileSync('public' + ytwFolder + file);
    assert.equal(bytes.subarray(8, 12).toString(), 'WEBP', 'YT/W phase is WebP: ' + file);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), digest, 'candidate Y/T/W asset bytes: ' + file);
  }
  const chinStart = '/exercise-visuals/detail/shoulder-neck-chin-tuck/chin-start.webp';
  const chinFinish = '/exercise-visuals/detail/shoulder-neck-chin-tuck/chin-retract.webp';
  const chinOriginal = '/exercise-visuals/movements/shoulder-neck-chin-tuck.png';
  for (const [url, digest] of [
    [chinStart, 'b55cd389a66e4b7bc82eaa803a553da74bac8b33a75c4567c275c91973159f9e'],
    [chinFinish, '0c19a7f027326d9803df614a830c9849aa1e59811241389392bf524a5d2a7dbc'],
    [chinOriginal, '6f36f6a38cd46cc931a1ffe94806fd91c56d5ee115c534a89eb2a45e4bfa02fb'],
  ]) {
    assert.equal(createHash('sha256').update(readFileSync('public' + url)).digest('hex'), digest, 'reviewed chin asset bytes: ' + url);
  }
  assert(!existsSync('public/exercise-visuals/hip-sit-to-stand.svg'), 'obsolete second pose asset stays removed');
  assert(!readFileSync('src/components/ExerciseIdentityVisual.tsx', 'utf8').includes('/hip-sit-to-stand.svg'), 'no legacy pose fallback remains');
  const entry = join(temporary, 'entry.tsx');
  writeFileSync(entry, `
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { I18nProvider } from '../src/services/i18n';
import ExerciseCard from '../src/components/ExerciseCard';
import ExerciseIdentityVisual from '../src/components/ExerciseIdentityVisual';
import ExerciseDetailPage from '../src/pages/ExerciseDetailPage';
export { exercises } from '../src/data/exercises';
export function renderCard(exercise) { return renderToStaticMarkup(<MemoryRouter><I18nProvider><ExerciseCard exercise={exercise} /></I18nProvider></MemoryRouter>); }
export function renderDetail(exercise) { return renderToStaticMarkup(<MemoryRouter initialEntries={['/exercise/'+exercise.id+'?mode=all']}><I18nProvider><Routes><Route path="/exercise/:exerciseId" element={<ExerciseDetailPage />} /></Routes></I18nProvider></MemoryRouter>); }
export function renderIdentity(exercise, compact=false) { return renderToStaticMarkup(<I18nProvider><ExerciseIdentityVisual exercise={exercise} compact={compact} /></I18nProvider>); }
export function renderLog(exercise) { return renderToStaticMarkup(<I18nProvider><ExerciseIdentityVisual log={{exerciseId:exercise.id,title:'Stored title',bodyArea:exercise.bodyArea}} compact /></I18nProvider>); }
export function renderMissing() { return renderToStaticMarkup(<I18nProvider><ExerciseIdentityVisual log={{exerciseId:'removed-exercise',exerciseTitle:'Legacy exercise',bodyArea:'hip'}} /></I18nProvider>); }
`);
  const result = await build({configFile:false,logLevel:'silent',esbuild:{jsx:'automatic'},build:{ssr:entry,write:false}});
  const chunks = Array.isArray(result) ? result[0].output : result.output;
  const output = join(temporary,'entry.mjs');
  writeFileSync(output,chunks.find(item=>item.type==='chunk').code);
  const app = await import(pathToFileURL(output));
  const values = new Map();
  globalThis.window={localStorage:{getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)}};
  for (const exercise of app.exercises) {
    if (exercise.dosageStatus === 'unspecified') {
      assert.equal(exercise.catalogOnly, true, 'unspecified dose is catalog-only');
      for (const field of ['sets', 'reps', 'holdSeconds', 'restSeconds']) assert.equal(exercise[field], 0);
    }
  }
  let comparisons=0;
  for(const language of ['zh-TW','en']) {
    values.set('rehab.language.v1',language);
    for(const exercise of app.exercises) {
      const card=app.renderCard(exercise);
      const source=card.match(/<img[^>]*src="([^"]+)"/)?.[1];
      if (exercise.id === 'catalog-prone-ytw') {
        assert(!source, 'new reference does not borrow unrelated movement art');
        assert.equal(exercise.catalogOnly, true);
        assert.equal(exercise.dosageStatus, 'unspecified');
        for (const field of ['sets', 'reps', 'holdSeconds', 'restSeconds']) assert.equal(exercise[field], 0);
        assert(!card.includes('grid-cols-3'), 'unspecified dose is not rendered as numeric prescription');
        const detail = app.renderDetail(exercise);
        const fig = detail.match(/<figure\b[^>]*data-ytw-art[^>]*>[\s\S]*?<\/figure>/)?.[0] ?? '';
        assert.deepEqual([...fig.matchAll(/<img[^>]*src="([^"]+)"/g)].map((match) => match[1]), [ytwFolder + 'y.webp'], 'detail starts with only Y');
        assert.equal((fig.match(/<button\b/g) ?? []).length, 3, 'all three phase buttons exist');
        assert.equal((fig.match(/aria-pressed="true"/g) ?? []).length, 1, 'only one selected phase');
        const names = language === 'en' ? ['Y: Arms lift off the floor diagonally toward the head', 'T: Arms lift off the floor out to the sides', 'W: Elbows bend beside the body and hands lift toward either side of the head'] : ['Y：雙臂朝頭側斜伸，稍微離地', 'T：雙臂向兩側伸展，稍微離地', 'W：手肘在身體兩側彎曲，雙手朝頭部兩旁抬起'];
        assert(fig.includes('alt="'+names[0]+'"'), 'Y image has a localized alternative');
        for (const name of names) assert(fig.includes('aria-label="'+name+'"'), 'phase has localized accessible name: ' + name);
        const side = detail.match(/<figure\b[^>]*data-ytw-side[^>]*>[\s\S]*?<\/figure>/)?.[0] ?? '';
        assert.deepEqual([...side.matchAll(/<img[^>]*src="([^"]+)"/g)].map(m => m[1]), ['side-start.webp', 'side-lift.webp'].map(n => ytwFolder + n));
        for (const text of (language === 'en' ? ['Arm clearance from the side (Y shown)', 'A small gap appears'] : ['側面看手臂離地（以 Y 為例）', '手和前臂下方留有小空隙'])) assert(side.includes(text));
        assert(!side.includes('<button'), 'side comparison is visible without extra interaction');
        assert(!card.includes(ytwFolder), 'catalog card does not gain a detail-only asset');
        assert(!detail.includes('/session/'), 'catalog reference has no guided entry');
        assert.equal(exercise.youtubeEmbedUrl, 'https://www.youtube.com/embed/QdGTI4Lshg4');
        assert(detail.includes('<button'), 'video open control remains available');
        for (const section of ['steps','safety','adjustments']) assert(detail.includes(`id="${section}"`));
        for (const markup of [app.renderIdentity(exercise), app.renderLog(exercise)]) {
          assert(!markup.includes('<img'), 'no unrelated art in detail/records');
          assert(markup.includes('role="img"'), 'accessible identity fallback remains');
        }
        assert(card.includes(language === 'en' ? 'No prescribed dose' : '未設定訓練劑量'));
        comparisons++;
        continue;
      }
      assert(source,`library art exists: ${exercise.id}`);
      for(const compact of [false,true]) {
        const identity=app.renderIdentity(exercise,compact);
        assert.equal(identity.match(/<img[^>]*src="([^"]+)"/)?.[1],source,`same image for ${exercise.id}, ${language}, compact=${compact}`);
        assert(!identity.includes('/hip-sit-to-stand.svg'),'legacy pose must not replace library art');
        if(exercise.id==='hip-sit-to-stand') {
          assert(identity.includes('/exercise-visuals/hip-sit-to-stand-muscles.svg'),'canonical pose retains supplemental muscle map');
          for(const label of (language==='en' ? ['Primary regions','Secondary regions','Glutes and front thighs','Trunk support and back thighs','diagonal stripes'] : ['主要訓練區域','輔助訓練區域','臀部與大腿前側','軀幹穩定與大腿後側','P 加斜線'])) assert(identity.includes(label),'supplemental muscle labels remain');
        }
        comparisons++;
      }
      const detail=app.renderDetail(exercise);
      assert(!detail.includes('data-ytw-art'), 'Y/T/W must not leak to ' + exercise.id);
      const isChinDetail = exercise.id === 'shoulder-neck-chin-tuck';
      if (isChinDetail) {
        assert.equal(source, chinOriginal, 'library, session identity and records keep the canonical PNG');
        const overview = detail.match(/<section\b[^>]*id="overview"[^>]*>[\s\S]*?<\/section>/)?.[0] ?? '';
        const figure = overview.match(/<figure\b[^>]*data-chin-hero[^>]*>[\s\S]*?<\/figure>/)?.[0] ?? '';
        assert.deepEqual([...figure.matchAll(/<img[^>]*src="([^"]+)"/g)].map(match => match[1]), [chinStart], 'initial phase replaces the detail hero without preloading later phase');
        const phaseLabels = language === 'en' ? ['Starting position', 'Gently draw chin back'] : ['起始姿勢', '下巴輕收向後'];
        const startAlt = language === 'en' ? 'Side view: seated on a chair, before the chin moves back.' : '側面圖：坐在椅子上，尚未開始收下巴。';
        assert(figure.includes(`alt="${startAlt}"`), 'initial illustration describes the starting scene without claiming relaxation');
        assert(!figure.includes('data-chin-direction'), 'direction cues are absent before the finish frame is loaded');
        assert.equal((figure.match(/<button\b/g) ?? []).length, 2, 'two phase controls appear in the hero');
        for (const label of phaseLabels) assert(figure.includes(`>${label}</button>`));
        assert(!overview.includes(chinOriginal), 'PNG is not loaded unless a WebP fails');
        assert(!detail.includes(language === 'en' ? 'Step-by-step illustrations' : '分步圖解'), 'no redundant disclosure');
      } else {
        const expectedDetail = exercise.id === 'hip-sit-to-stand'
          ? '/exercise-visuals/detail/hip-sit-to-stand/sit.webp'
          : source;
        assert.equal(detail.match(/<img[^>]*src="([^"]+)"/)?.[1],expectedDetail,`detail image for ${exercise.id}, ${language}`);
      }
      if (exercise.id === 'hip-sit-to-stand') {
        assert.equal(source, '/exercise-visuals/movements/hip-sit-to-stand.png', 'library and records keep the canonical image');
        assert(!detail.includes('/exercise-visuals/detail/hip-sit-to-stand/stand.webp'), 'later phase is not preloaded');
      }
      const detailTitle=card.match(/<h3[^>]*>(.*?)<\/h3>/)?.[1];
      assert(detailTitle && detail.includes(`>${detailTitle}</h1>`),`detail localized title for ${exercise.id}, ${language}`);
      for(const section of ['steps','safety','adjustments']) assert(detail.includes(`id="${section}"`),`detail ${section} remains for ${exercise.id}`);
      assert(detail.includes('<iframe') || /href="https:\/\/www\.youtube\.com\/results\?/.test(detail),'video or search fallback remains');
      assert.equal(detail.includes(`href="/session/${exercise.id}"`),!exercise.catalogOnly,`guided start eligibility for ${exercise.id}`);
      assert(detail.includes('href="/exercises?mode=all"'),'library filter query preserved');
      comparisons++;
      const record=app.renderLog(exercise);
      assert.equal(record.match(/<img[^>]*src="([^"]+)"/)?.[1],source,`saved log image for ${exercise.id}, ${language}`);
      const title=card.match(/<h3[^>]*>(.*?)<\/h3>/)?.[1];
      assert(title && record.includes(title),`saved log localized identity for ${exercise.id}, ${language}`);
      if(exercise.id==='hip-sit-to-stand') assert(record.includes('/exercise-visuals/hip-sit-to-stand-muscles.svg'),'saved log preserves supplemental muscle map');
      assert(!record.includes('Stored title'),'known ID resolves current localized identity');
      comparisons++;
    }
    const missing=app.renderMissing();
    assert(!missing.includes('<img'),'missing catalog record does not borrow another exercise image');
    assert(missing.includes('role="img"'),'missing image retains accessible fallback');
  }
  console.log(`Identity art regression passed: ${comparisons} actual library/detail/session/record source comparisons, bilingual and missing-ID fallback.`);
} finally { rmSync(temporary,{recursive:true,force:true}); }
