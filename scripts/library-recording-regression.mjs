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
import ManualWorkoutPage from '../src/pages/ManualWorkoutPage';
export { readLibraryRecordingSelection, libraryRecordingUrl } from '../src/utils/libraryRecording';
export { exercises } from '../src/data/exercises';
export { equipmentChoiceIds } from '../src/data/manualWorkoutOptions';
export function detail(id) {return renderToStaticMarkup(<MemoryRouter initialEntries={['/exercise/'+id]}><I18nProvider><Routes><Route path="/exercise/:exerciseId" element={<ExerciseDetailPage/>}/></Routes></I18nProvider></MemoryRouter>);}
export function card(exercise) {return renderToStaticMarkup(<MemoryRouter initialEntries={['/exercises?mode=all']}><I18nProvider><ExerciseCard exercise={exercise}/></I18nProvider></MemoryRouter>);}
export function manual(search) {return renderToStaticMarkup(<MemoryRouter initialEntries={['/logs/new'+search]}><I18nProvider><ManualWorkoutPage/></I18nProvider></MemoryRouter>);}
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
    for(const exercise of api.exercises) {
      const detail=api.detail(exercise.id);
      const wallSources={
        'knee-wall-squat': ['2UeAYq2tOv0',language==='en'?'Deeper squat variation video':'較深蹲姿影片',language==='en'?'Keep the App exercise shallow, comfortable and pain-free.':'本頁仍以舒適、無痛的淺蹲為準。'],
        'neck-wall-posture': ['FPc4UQVOwC8',language==='en'?'Wall posture variation video':'靠牆姿勢變化影片'],
      };
      const wallSource=wallSources[exercise.id];
      const sourceCount=(detail.match(/data-supplemental-video-source/g)||[]).length;
      assert.equal(sourceCount,wallSource?1:0,'supplemental video source is scoped to the two original exercises');
      for(const [id,[video]] of Object.entries(wallSources)) {
        assert.equal(detail.includes('https://www.youtube.com/watch?v='+video),exercise.id===id,'exact external source is not leaked into another detail page');
      }
      if(wallSource){
        const [video,label,note]=wallSource;
        const sourceMarkup=detail.split('data-supplemental-video-source="true"')[1].split('</div>')[0];
        assert(sourceMarkup.includes('href="https://www.youtube.com/watch?v='+video+'" target="_blank" rel="noopener noreferrer"'),'source opens the exact original video separately');
        assert(sourceMarkup.includes(label)&&sourceMarkup.includes('@ReChilll_001'));
        const newTabLabel=language==='en'?'(YouTube, new tab)':'（YouTube 新分頁）';
        assert(sourceMarkup.includes(newTabLabel),'external/new-tab behavior is clearly identified in both languages');
        if(note) {
          const noteId='supplemental-video-note-'+exercise.id+'-0';
          assert(sourceMarkup.includes('aria-describedby="'+noteId+'"'),'link is associated with its own safety note');
          assert(sourceMarkup.includes('<p id="'+noteId+'"')&&sourceMarkup.includes(note),'deeper variation is not the prescribed range');
          assert.equal(detail.split('id="'+noteId+'"').length-1,1,'note id is unique within the exercise detail');
        } else {
          assert(!sourceMarkup.includes('aria-describedby'),'no dangling note relation when no note is present');
        }
        if (exercise.id === 'knee-wall-squat') {
          const overview = detail.split('<section id="overview"')[1].split('</section>')[0];
          const adjustments = detail.split('<section id="adjustments"')[1].split('</section>')[0];
          assert(overview.includes('data-wall-squat-primary-video="true"'));
          assert.equal((overview.match(/<iframe\b/g)||[]).length,1,'one main demo');
          assert(overview.includes('href="https://www.youtube.com/watch?v=2UeAYq2tOv0"'),'supplied video is the overview source');
          assert(overview.includes(language==='en'?'Main demo (deeper squat)':'主要示範（較深蹲姿）'));
          assert(adjustments.includes('data-wall-squat-alternate-video="true"'));
          assert.equal((adjustments.match(/<iframe\b/g)||[]).length,1,'one low-intensity demo separate from overview');
          assert(exercise.youtubeEmbedUrl === 'https://www.youtube.com/embed/j9BIE5Pfpzw','canonical original video remains available');
          assert(!adjustments.includes('2UeAYq2tOv0'),'main video is absent from adjustments');
          assert(adjustments.includes(language==='en'?'Original video (lower-intensity reference)':'原影片（低強度參考）'));
          assert(adjustments.includes('href="https://www.youtube.com/watch?v=j9BIE5Pfpzw" target="_blank" rel="noopener noreferrer"'));
          assert(!overview.includes('j9BIE5Pfpzw'));
        } else {
          assert(!detail.includes('data-wall-squat-primary-video')&&!detail.includes('data-wall-squat-alternate-video'));
          assert(!detail.includes('https://www.youtube.com/embed/'+video),'posture variation remains external only');
        }
      }
      if (exercise.id !== 'knee-wall-squat') assert(!detail.includes('data-wall-squat-primary-video')&&!detail.includes('data-wall-squat-alternate-video'),'wall video placement is scoped');
      assert(detail.includes('id="record"'),'record setup exists for every library exercise');
      const recordMarkup = detail.split('<section id="record"')[1].split('</section>')[0];
      const pullUp = exercise.id === 'catalog-pull-up';
      const shoulderPress = exercise.id === 'catalog-shoulder-press';
      const sideSquat = exercise.id === 'catalog-side-squat';
      const wallHold = exercise.id === 'neck-wall-posture';
      const dip = exercise.id === 'catalog-dip';
      const machineReps = ['catalog-seated-row','catalog-lat-pulldown','catalog-leg-extension'].includes(exercise.id);
      const wallSlide = exercise.id === 'shoulder-wall-slide';
      assert.equal(recordMarkup.includes('type="submit"'), pullUp || shoulderPress || sideSquat || wallHold || dip || machineReps || wallSlide, 'only scoped exercises have same-page save');
      if (dip) {
        assert(recordMarkup.includes(language === 'en' ? 'Reps<input' : '次數<input'));
        assert(!recordMarkup.includes(language === 'en' ? 'Reps per side' : '每側次數'));
        assert.match(recordMarkup, /input[^>]*required=""[^>]*max="1000"[^>]*value=""/, 'no reference reps prefilled');
        assert(recordMarkup.includes('/logs/new?exercise=catalog-dip&amp;equipment=bodyweight'), 'original fallback');
        assert(api.manual('?exercise=catalog-dip&equipment=bodyweight').includes('value="bodyweight" selected'));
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
      if (!wallHold) for(const id of api.equipmentChoiceIds) assert(detail.includes('value="'+id+'"'),`shared equipment ${id}`);
      assert.equal(detail.includes(`href="/session/${exercise.id}"`),!exercise.catalogOnly,'guided eligibility unchanged');
      assert(api.card(exercise).includes(`/exercise/${exercise.id}?mode=all#record`),'card keeps library context and points to setup');
    }
    assert(api.detail('hip-sit-to-stand').includes('value="chair" selected'),'required chair wins over globally sorted optional bodyweight');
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
