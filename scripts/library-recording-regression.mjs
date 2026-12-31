import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';
const temporary = mkdtempSync(join(process.cwd(), '.library-recording-'));
try {
  const entry = join(temporary, 'entry.tsx');
  writeFileSync(entry, `
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { I18nProvider } from '../src/services/i18n';
import ExerciseDetailPage from '../src/pages/ExerciseDetailPage';
import ExerciseCard from '../src/components/ExerciseCard';
import WallExerciseVideo from '../src/components/WallExerciseVideo';
import ManualWorkoutPage from '../src/pages/ManualWorkoutPage';
export { readLibraryRecordingSelection, libraryRecordingUrl } from '../src/utils/libraryRecording';
export { exercises } from '../src/data/exercises';
export { equipmentChoiceIds } from '../src/data/manualWorkoutOptions';
export function detail(id) {return renderToStaticMarkup(<MemoryRouter initialEntries={['/exercise/'+id]}><I18nProvider><Routes><Route path="/exercise/:exerciseId" element={<ExerciseDetailPage/>}/></Routes></I18nProvider></MemoryRouter>);}
export function card(exercise) {return renderToStaticMarkup(<MemoryRouter initialEntries={['/exercises?mode=all']}><I18nProvider><ExerciseCard exercise={exercise}/></I18nProvider></MemoryRouter>);}
export function manual(search) {return renderToStaticMarkup(<MemoryRouter initialEntries={['/logs/new'+search]}><I18nProvider><ManualWorkoutPage/></I18nProvider></MemoryRouter>);}
export function wallVideo(url) {return renderToStaticMarkup(<I18nProvider><WallExerciseVideo title="Wall demo" url={url} fallbackUrl="https://www.youtube.com/results?search_query=wall+squat"/></I18nProvider>);}
`);
  const result = await build({configFile:false,logLevel:'silent',esbuild:{jsx:'automatic'},build:{ssr:entry,write:false}});
  const chunks=Array.isArray(result)?result[0].output:result.output;
  const output=join(temporary,'entry.mjs');writeFileSync(output,chunks.find(c=>c.type==='chunk').code);
  const api=await import(pathToFileURL(output));
  const data=new Map();
  globalThis.window={localStorage:{getItem:k=>data.get(k)??null,setItem:()=>{throw Error('render and selection must never write');}}};
  const selection={exerciseId:'catalog-lat-pulldown',equipmentId:'cable',grip:'V 握把 & <test>'};
  const url=api.libraryRecordingUrl(selection);
  assert.deepEqual(api.readLibraryRecordingSelection(url.slice(url.indexOf('?'))),selection);
  for(const search of ['?exercise=custom-private','?exercise=unknown','?exercise=catalog-lat-pulldown&equipment=unknown','?exercise=catalog-lat-pulldown&equipment=','?exercise=catalog-lat-pulldown&grip='+encodeURIComponent('字'.repeat(101))]) {
    assert.equal(api.readLibraryRecordingSelection(search),null,search);
  }
  for(const language of ['zh-TW','en']) {
    data.set('rehab.language.v1',language);
    const before=JSON.stringify([...data]);
    for (const invalid of ['', 'https://www.youtube.com/watch?v=bad']) {
      const markup=api.wallVideo(invalid);
      assert(!markup.includes('<iframe'), 'no invalid embed');
      assert(!markup.includes('data-wall-video-help'), 'no fabricated original source');
      assert(markup.includes('https://www.youtube.com/results?search_query=wall+squat'), 'invalid/missing URL preserves actual search fallback');
    }

    for(const exercise of api.exercises) {
      const detail=api.detail(exercise.id);
      const overview = detail.split('<section id="overview"')[1].split('</section>')[0];
      const steps = detail.split('<section id="steps"')[1].split('</section>')[0];
      const suppressGenericHeatAdjustments = exercise.id === 'neck-heat-relax' && language === 'en';
      const adjustments = detail.split('<section id="adjustments"')[1]?.split('</section>')[0] ?? '';
      assert.equal(detail.includes('id="adjustments"'), !suppressGenericHeatAdjustments, 'only English neck heat omits inapplicable movement adjustments');
      assert.equal(detail.includes('href="#adjustments"'), !suppressGenericHeatAdjustments, 'secondary navigation follows the scoped section');
      if (suppressGenericHeatAdjustments) {
        assert(steps.includes('Stop if heat feels uncomfortable.'), 'original heat discomfort stop remains');
        for (const unsuitable of ['Use a smaller range of motion.', 'Reduce repetitions or use extra support.', 'Add repetitions only if pain stays below 3/10.', 'Move more slowly before adding load.']) {
          assert(!detail.includes(unsuitable), 'no generic movement adjustment on static heat: ' + unsuitable);
        }
      }
      const rollerSeconds = exercise.id === 'catalog-quadriceps-foam-roller' ? 389 : null;
      if (rollerSeconds) {
        assert.equal((overview.match(/data-supplemental-video-source/g)||[]).length, 1);
        assert(overview.includes('https://www.youtube.com/watch?v=HilapPJDS2A&amp;t=' + rollerSeconds + 's'));
        assert(!overview.includes('<iframe'));
        assert(!overview.includes(language === 'en' ? 'video time is not a training dose' : '影片時間不代表訓練劑量'));
        assert.equal(exercise.progressions.length, 0, 'no prescribed progression');
        assert(!adjustments.includes(language === 'en' ? '>Progressions<' : '>進階選項<'));
        assert(detail.includes('/logs/new?exercise=' + exercise.id + '&amp;equipment=foam_roller'));
        assert(!detail.includes('href="/session/' + exercise.id));
      } else if (exercise.id === 'ankle-calf-raise') {
        assert.equal((overview.match(/data-supplemental-video-source/g)||[]).length, 1, 'one owner-requested supplementary reference');
        assert(overview.includes('https://www.youtube.com/watch?v=mkHmanFkXIQ') && overview.includes('Squat University'));
        assert(overview.includes(language==='en'?'the 100 repetitions in the video title':'標題提及的 100 次並非本頁訓練建議'));
        assert.equal((overview.match(/<iframe\b/g)||[]).length,1,'existing primary demo only');
        assert.equal(exercise.youtubeEmbedUrl,'https://www.youtube.com/embed/UV8gOrHmuKc');
        assert.deepEqual([exercise.sets,exercise.reps,exercise.holdSeconds,exercise.restSeconds],[3,20,1,45],'canonical guided timing unchanged');
      } else {
        assert(!detail.includes('data-supplemental-video-source'), 'no redundant external rows for prior sources');
      }
      if (exercise.id === 'knee-wall-squat') {
        assert(overview.includes('data-wall-squat-primary-video="true"') && (overview.match(/<iframe\b/g)||[]).length===1);
        assert(overview.includes('@ReChilll_001') && !overview.includes('j9BIE5Pfpzw'));
        assert(steps.includes(language==='en'?'feet slightly forward of the wall':'雙腳離牆一小步'));
        assert(overview.includes('https://www.youtube.com/watch?v=2UeAYq2tOv0'));
        assert(!overview.includes(language==='en'?'Keep the App exercise shallow, comfortable and pain-free.':'本頁仍以舒適、無痛的淺蹲為準。'));
        assert(overview.includes(language==='en'?'The deeper bend is illustrative only. Keep the exercise shallow, comfortable, controlled and pain-free.':'較深的蹲姿僅供示意，訓練以舒適、可控制、無痛的淺蹲為主。'));
        assert(steps.includes(language==='en'?'comfortable, controlled, pain-free shallow squat and hold for a few seconds':'舒適、可控制、無痛的淺蹲角度，停留數秒'));
        assert(steps.includes(language==='en'?'90 degrees is not required':'不必蹲到 90 度'));
        assert.deepEqual([exercise.sets, exercise.reps, exercise.holdSeconds, exercise.restSeconds], [2, 8, 5, 45], 'canonical guided timing preserved');
        assert.equal((steps.match(/<li\b/g)||[]).length,4);
        assert(adjustments.includes('data-wall-squat-alternate-video="true"') && adjustments.includes('data-wall-squat-shallow-steps="true"'));
        assert.equal((adjustments.match(/<iframe\b/g)||[]).length,1);
        assert(adjustments.includes('Rehab My Patient') && adjustments.includes('https://www.youtube.com/watch?v=vSrxia0hZiY'));
        assert(!adjustments.includes('0:00–0:42') && !adjustments.includes('vSrxia0hZiY&amp;t=0s'), 'no redundant start-at-zero timestamp label or link');
        const alternateDisclosure=adjustments.match(/<details[^>]*data-wall-video-help[^>]*>/);
        assert(alternateDisclosure && !/\bopen(?:=|\s|>)/.test(alternateDisclosure[0]), 'alternate recovery collapsed by default');
        const shallow=adjustments.split('data-wall-squat-shallow-steps="true"')[1].split('</ol>')[0];
        assert.equal((shallow.match(/<li\b/g)||[]).length,4);
        if(language==='zh-TW') for(const original of exercise.steps) assert(shallow.includes(original));
        assert.equal(exercise.youtubeEmbedUrl,'https://www.youtube.com/embed/j9BIE5Pfpzw','archival canonical source not rewritten');
      } else {
        assert(!detail.includes('data-wall-squat-primary-video') && !detail.includes('data-wall-squat-alternate-video'));
        if (exercise.id === 'neck-wall-posture') {
          assert(overview.includes('data-wall-posture-primary-video="true"'));
          assert(overview.match(/<h2[^>]*>([^<]+)<\/h2>/g)?.some(h=>h.includes(language==='en'?'Wall posture variation demo':'靠牆姿勢變化示範')), 'variation is a visible heading, not just iframe title');
          assert(!adjustments.includes('FPc4UQVOwC8'), 'sole posture player is not repeated in adjustments');
          assert(overview.includes('@ReChilll_001') && (overview.match(/<iframe\b/g)||[]).length===1);
          assert(overview.includes('https://www.youtube.com/watch?v=FPc4UQVOwC8'));
        } else assert(!detail.includes('data-wall-posture-primary-video'));
      }
      if (['knee-wall-squat','neck-wall-posture'].includes(exercise.id)) {
        const disclosure = overview.match(/<details[^>]*data-wall-video-help[^>]*>/);
        assert(disclosure && !/\bopen(?:=|\s|>)/.test(disclosure[0]), 'playback help collapsed by default');
        assert(overview.includes(language==='en'?'Video not playing?':'影片無法播放？'));
        assert(overview.includes('rel="noopener noreferrer"'));
      } else assert(!detail.includes('data-wall-video-help'), 'no other exercise receives wall recovery controls');
      assert(detail.includes('id="record"'),'record setup exists for every library exercise');
      const recordMarkup = detail.split('<section id="record"')[1].split('</section>')[0];
      const pullUp = exercise.id === 'catalog-pull-up';
      const shoulderPress = exercise.id === 'catalog-shoulder-press';
      const sideSquat = exercise.id === 'catalog-side-squat';
      const wallHold = exercise.id === 'neck-wall-posture';
      const elapsed = exercise.id === 'shoulder-standing-arm-swings';
      const dip = exercise.id === 'catalog-dip';
      const machineReps = ['catalog-seated-row','catalog-lat-pulldown','catalog-leg-extension'].includes(exercise.id);
      const wallSlide = exercise.id === 'shoulder-wall-slide';
      const loadedRepsEquipment = exercise.id === 'catalog-bench-press' ? 'dumbbell' : exercise.id === 'catalog-squat' ? 'barbell' : null;
      const guidedRepsEquipment = exercise.id === 'shoulder-neck-band-row-low' ? 'resistance_band' : exercise.id === 'shoulder-neck-serratus-wall-push' ? 'wall' : ['hip-sit-to-stand','ankle-calf-raise','knee-calf-raise','ankle-seated-soleus-raise'].includes(exercise.id) ? 'chair' : null;
      assert.equal(recordMarkup.includes('type="submit"'), pullUp || shoulderPress || sideSquat || wallHold || dip || machineReps || wallSlide || Boolean(loadedRepsEquipment) || Boolean(guidedRepsEquipment) || elapsed, 'only scoped exercises have same-page save');
      if (dip) {
        assert(recordMarkup.includes(language === 'en' ? 'Reps<input' : '次數<input'));
        assert(!recordMarkup.includes(language === 'en' ? 'Reps per side' : '每側次數'));
        assert.match(recordMarkup, /input[^>]*required=""[^>]*max="1000"[^>]*value=""/, 'no reference reps prefilled');
        assert(recordMarkup.includes('/logs/new?exercise=catalog-dip&amp;equipment=bodyweight'), 'original fallback');
        assert(api.manual('?exercise=catalog-dip&equipment=bodyweight').includes('value="bodyweight" selected'));
      }
      if (elapsed) {
        assert.equal(exercise.holdSeconds, 0);
        assert.equal(exercise.reps, 10);
        assert.equal(exercise.durationText, '30 到 60 秒');
        assert(recordMarkup.includes(language === 'en' ? 'Duration per set (seconds)<input' : '每組持續時間（秒）<input'));
        assert.match(recordMarkup, /input[^>]*min="1"[^>]*max="86400"[^>]*step="1"[^>]*value=""/);
        assert(!recordMarkup.includes('<details'));
        assert(!recordMarkup.includes('value="30"') && !recordMarkup.includes('value="60"') && !recordMarkup.includes('value="10"'));
        assert(recordMarkup.includes('/logs/new?exercise=shoulder-standing-arm-swings&amp;equipment=bodyweight'));
        const full = api.manual('?exercise=shoulder-standing-arm-swings&equipment=bodyweight');
        assert(full.includes('value="durationSeconds"')); assert(full.includes('value="bodyweight" selected'));
        assert(!/<input[^>]*type="number"[^>]*value="\d+"/.test(full));
      }
      if (wallHold) {
        assert(recordMarkup.includes(language === 'en' ? 'Hold time (seconds)<input' : '停留時間（秒）<input'));
        assert.match(recordMarkup, /input[^>]*min="1"[^>]*max="86400"[^>]*step="1"[^>]*value=""/, 'empty static hold uses full-form boundaries');
        assert(!recordMarkup.includes('<details'), 'no unrelated optional weight/reps controls on Hold');
        assert(recordMarkup.includes('/logs/new?exercise=neck-wall-posture&amp;equipment=wall'), 'original fallback');
        const wallForm = api.manual('?exercise=neck-wall-posture&equipment=wall');
        assert(wallForm.includes('value="wall" selected'));
        assert(wallForm.includes('value="holdSeconds"'), 'existing full form offers Hold');
      }
      if (pullUp) {
        assert(recordMarkup.includes(language === 'en' ? 'Reps<input' : '次數<input'));
        assert(!recordMarkup.includes(language === 'en' ? 'Reps per side' : '每側次數'));
        assert(recordMarkup.includes('/logs/new?exercise=catalog-pull-up&amp;equipment=bodyweight'), 'full-form link retains original default equipment');
        assert(!recordMarkup.includes('value="3"'), 'reference reps are never prefilled');
      }
      if (shoulderPress) {
        assert(recordMarkup.includes(language === 'en' ? 'Reps<input' : '次數<input'));
        assert(!recordMarkup.includes(language === 'en' ? 'Reps per side' : '每側次數'));
        assert(recordMarkup.includes('/logs/new?exercise=catalog-shoulder-press&amp;equipment=barbell'), 'original barbell default stays on full-form link');
        assert.match(recordMarkup, /input[^>]*inputMode="decimal"[^>]*value=""/, 'advanced weight is optional and blank by default');
        assert(!recordMarkup.includes('value="8"'), 'reference reps are never prefilled');
        if (language === 'zh-TW') assert(recordMarkup.includes('填寫這次實際完成的槓鈴肩推。'), 'accurate same-page context');
      }
      if (machineReps) {
        assert(recordMarkup.includes(language === 'en' ? 'Reps<input' : '次數<input'));
        assert(!recordMarkup.includes(language === 'en' ? 'Reps per side' : '每側次數'));
        assert(recordMarkup.includes(`/logs/new?exercise=${exercise.id}&amp;equipment=machine`), 'machine default stays on full-form link');
        assert.match(recordMarkup, /input[^>]*inputMode="decimal"[^>]*value=""/, 'advanced weight is optional and blank by default');
        assert(!recordMarkup.includes('value="8"'), 'reference reps are never prefilled');
        const machineForm = api.manual(`?exercise=${exercise.id}&equipment=machine`);
        assert(machineForm.includes('value="machine" selected'), 'existing full form keeps machine default');
        assert(!/<input[^>]*type="number"[^>]*value="\d+"/.test(machineForm), 'fallback never fabricates actual dose');
      }
      if (loadedRepsEquipment) {
        assert(recordMarkup.includes(language === 'en' ? 'Reps<input' : '次數<input'));
        assert(!recordMarkup.includes(language === 'en' ? 'Reps per side' : '每側次數'));
        assert(recordMarkup.includes(`/logs/new?exercise=${exercise.id}&amp;equipment=${loadedRepsEquipment}`));
        assert.match(recordMarkup, /input[^>]*inputMode="decimal"[^>]*value=""/);
        assert(!recordMarkup.includes('value="8"'));
        const fallback = api.manual(`?exercise=${exercise.id}&equipment=${loadedRepsEquipment}`);
        assert(fallback.includes(`value="${loadedRepsEquipment}" selected`));
        assert(!/<input[^>]*type="number"[^>]*value="\d+"/.test(fallback));
      }
      if (guidedRepsEquipment) {
        assert.equal(exercise.catalogOnly, undefined, 'existing guided eligibility');
        assert.equal(exercise.reps, {'ankle-calf-raise':20,'knee-calf-raise':12,'ankle-seated-soleus-raise':10}[exercise.id] ?? 8); assert.equal(exercise.holdSeconds, 1, 'cadence metadata unchanged');
        assert(recordMarkup.includes(language === 'en' ? 'Reps<input' : '次數<input'));
        assert(!recordMarkup.includes(language === 'en' ? 'Reps per side' : '每側次數'));
        assert(recordMarkup.includes(`/logs/new?exercise=${exercise.id}&amp;equipment=${guidedRepsEquipment}`));
        assert.match(recordMarkup, /input[^>]*inputMode="decimal"[^>]*value=""/);
        assert(!recordMarkup.includes(`value="${exercise.reps}"`));
        const fallback = api.manual(`?exercise=${exercise.id}&equipment=${guidedRepsEquipment}`);
        assert(fallback.includes(`value="${guidedRepsEquipment}" selected`));
        assert(!/<input[^>]*type="number"[^>]*value="\d+"/.test(fallback));
      }
      const cadenceOnly = ['knee-calf-raise','ankle-seated-soleus-raise'].includes(exercise.id);
      const cadenceHint = language === 'en' ? 'Quick record logs reps, not hold time. To record hold time instead, select Hold time in the full form.' : '快速紀錄只記次數，不記停留時間。若要記停留時間，請在完整表單改選停留時間。';
      assert.equal(recordMarkup.includes(cadenceHint), cadenceOnly, 'only new cadence IDs explain reps-only record');
      if (cadenceOnly) {
        assert(!recordMarkup.includes('max="86400"'), 'quick form never offers or infers hold or elapsed actual seconds');
        assert.match(recordMarkup, /input[^>]*required=""[^>]*max="1000"[^>]*value=""/, 'actual reps always explicit');
        const full = api.manual('?exercise='+exercise.id+'&equipment=chair');
        assert(full.includes('value="holdSeconds"'), 'full form keeps separately selectable Hold mode');
        assert(full.includes('value="reps" selected'), 'full form remains single selected mode; reps default blank');
      }
      if (wallSlide) {
        assert(recordMarkup.includes(language === 'en' ? 'Reps<input' : '次數<input'));
        assert(!recordMarkup.includes(language === 'en' ? 'Reps per side' : '每側次數'));
        assert(recordMarkup.includes('/logs/new?exercise=shoulder-wall-slide&amp;equipment=wall'), 'wall default stays on full-form link');
        assert.match(recordMarkup, /input[^>]*inputMode="decimal"[^>]*value=""/, 'advanced weight is optional and blank by default');
        assert(!recordMarkup.includes('value="10"'), 'reference reps are never prefilled');
        const wallSlideForm = api.manual('?exercise=shoulder-wall-slide&equipment=wall');
        assert(wallSlideForm.includes('value="wall" selected'), 'existing full form keeps wall default');
        assert(!/<input[^>]*type="number"[^>]*value="\d+"/.test(wallSlideForm), 'fallback never fabricates actual dose');
        assert(detail.includes('href="/session/shoulder-wall-slide"'), 'wall-slide keeps its existing guided Start');
      }
      if (sideSquat) assert(recordMarkup.includes(language === 'en' ? 'Reps per side' : '每側次數'));
      if (!wallHold && !elapsed) for(const id of api.equipmentChoiceIds) assert(detail.includes('value="'+id+'"'),`shared equipment ${id}`);
      assert.equal(detail.includes(`href="/session/${exercise.id}"`),!exercise.catalogOnly,'guided eligibility unchanged');
      assert(api.card(exercise).includes(`/exercise/${exercise.id}?mode=all#record`),'card keeps library context and points to setup');
    }
    assert(api.detail('hip-sit-to-stand').includes('/logs/new?exercise=hip-sit-to-stand&amp;equipment=chair'),'required chair wins over globally sorted optional bodyweight');
    assert(api.detail('catalog-rear-foot-elevated-split-squat').includes('value="chair" selected'),'required support wins over optional loaded progressions');
    const markup=api.manual(url.slice(url.indexOf('?')));
    assert(markup.includes('value="V 握把 &amp; &lt;test&gt;"'),'grip is escaped and copied');
    assert(markup.includes('value="cable" selected'),'recording equipment is selected');
    assert(!/<input[^>]*type="number"[^>]*value="\d+"/.test(markup),'handoff never fabricates actual dose');
    const invalid=api.manual('?exercise=missing');
    assert(invalid.includes(language==='en'?'Invalid exercise or equipment selection':'動作或器材設定無效'));
    assert.equal(JSON.stringify([...data]),before,'library browsing/handoff rendering never writes history');
  }
  console.log('Library recording consistency passed: bilingual card/detail, all shared choices, validated handoff, no fabricated dose, canonical-only guided eligibility and no storage writes.');
} finally { rmSync(temporary,{recursive:true,force:true}); }
