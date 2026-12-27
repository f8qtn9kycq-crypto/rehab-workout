import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { build } from 'vite';

const previewSource = readFileSync('src/components/ExerciseMotionPreview.tsx','utf8');
assert.match(previewSource,/matchMedia\('\(prefers-reduced-motion: reduce\)'\)/);
assert.match(previewSource,/if \(event\.matches\)/);
assert.match(previewSource,/if \(preference\.matches\) finish\('reduced'\)/);
assert.match(previewSource,/controller\.abort\(\)/);
assert.match(previewSource,/const maxAutoMotionMs = 5000/);
assert.match(previewSource,/if \(drawn === transitionCount\)/);
assert.match(previewSource,/const transitionCount = once \? frameCount - 1 : frameCount/);
assert.match(previewSource,/preference\.removeEventListener\('change', onPreference\)/);
const temporary = mkdtempSync(join(process.cwd(), '.exercise-motion-regression-'));
const beforeWindow = globalThis.window;
try {
  const entry = join(temporary, 'entry.tsx');
  writeFileSync(entry, `
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { I18nProvider } from '../src/services/i18n';
import { exercises } from '../src/data/exercises';
import { getExerciseMotion } from '../src/data/exerciseMotion';
import ExerciseCard from '../src/components/ExerciseCard';
import ExerciseDetailPage from '../src/pages/ExerciseDetailPage';
export const ids = exercises.map(exercise => exercise.id);
export { getExerciseMotion };
export { createCatalogueMotionScheduler, MAX_CATALOGUE_ACTIVE } from '../src/utils/catalogueMotionScheduler';
export function renderDetail(id) { return renderToStaticMarkup(<MemoryRouter initialEntries={['/exercise/'+id]}><I18nProvider><Routes><Route path="/exercise/:exerciseId" element={<ExerciseDetailPage/>}/></Routes></I18nProvider></MemoryRouter>); }
export function renderCard(id,route='/exercises?mode=all&bodyArea=all') { return renderToStaticMarkup(<MemoryRouter initialEntries={[route]}><I18nProvider><ExerciseCard exercise={exercises.find(e=>e.id===id)!}/></I18nProvider></MemoryRouter>); }
`);
  const result = await build({configFile:false,logLevel:'silent',esbuild:{jsx:'automatic'},build:{ssr:entry,write:false}});
  const file = join(temporary,'entry.mjs');
  writeFileSync(file,(Array.isArray(result)?result[0].output:result.output).find(v=>v.type==='chunk').code);
  const app = await import(pathToFileURL(file));
  // Larger future registries must not retain unbounded simultaneous caches.
  assert.equal(app.MAX_CATALOGUE_ACTIVE,3);
  assert.throws(()=>app.createCatalogueMotionScheduler(4),/Invalid motion cache capacity/);
  const queue=app.createCatalogueMotionScheduler(),starts=[],slots=new Map(),tick=()=>new Promise(resolve=>setTimeout(resolve,0));
  const submit=id=>slots.set(id,queue(()=>starts.push(id)));
  for(const id of [0,1,2,3,4,5])submit(id);
  slots.get(5).release(); // queued offscreen/cancelled never obtains a slot
  await tick();assert.deepEqual(starts,[0]);
  assert.equal(slots.get(0).waiting(),false,'preparation queue is not contention while cache capacity remains');
  slots.get(0).prepared();
  await tick();assert.deepEqual(starts,[0,1]);
  assert.equal(slots.get(0).waiting(),false,'slow preparation must not evict a playing cache when active < maxActive');
  slots.get(1).prepared();
  await tick();assert.deepEqual(starts,[0,1,2]);
  assert.equal(slots.get(0).waiting(),true,'a full cache with queued work must yield at a natural cycle boundary');
  slots.get(2).prepared();
  await tick();assert.deepEqual(starts,[0,1,2]);assert(slots.get(0).waiting());
  slots.get(0).release();submit(0);await tick();assert.deepEqual(starts,[0,1,2,3]);
  slots.get(3).prepared();slots.get(1).release();submit(1);await tick();assert.deepEqual(starts,[0,1,2,3,4]);
  slots.get(4).prepared();slots.get(2).release();await tick();assert.deepEqual(starts,[0,1,2,3,4,0]);
  slots.get(0).prepared();slots.get(3).release();await tick();assert.deepEqual(starts,[0,1,2,3,4,0,1]);
  for(const slot of slots.values())slot.release();
  await tick();assert.deepEqual(starts,[0,1,2,3,4,0,1]);
  const target = 'ankle-seated-soleus-raise';
  const standing = 'ankle-calf-raise';
  const knee = 'knee-calf-raise';
  const targets = new Set([target, standing, knee]);
  for(const id of [target,standing,knee])assert.equal(app.getExerciseMotion(id).playback,'cycle');
  const config = app.getExerciseMotion(target);
  assert(config);
  assert.equal(createHash('sha256').update(readFileSync('public'+config.source)).digest('hex'), config.sourceSha256, 'calibration source bytes changed');
  // Verify the revised prototype's pinned forefoot point, pelvis and chair,
  // rising knee/hand/heel and stable leg length in original coordinates. Browser/visual review are separate.
  for(const p of [0,0.25,0.5,0.75,1]){
    for(const point of [[181,856],[530,570],[390,615],[445,620],[450,853],[90,700],[532,435]]){
      assert.deepEqual(config.warp(...point,p),point,'fixed body/support point drifted');
    }
    const [x,y] = config.warp(305,850,p);
    assert(Number.isFinite(x)&&Number.isFinite(y));
    if(p>0){
      assert(y<850,'heel must move upward');
      const knee=config.warp(285,570,p), ankle=config.warp(285,797,p), hip=config.warp(530,570,p), hand=config.warp(310,505,p);
      assert(knee[1]<570,'knee/thigh must rise with ankle');
      assert(ankle[1]<797,'ankle must rise with heel');
      assert(hand[1]<505,'hand follows supported thigh');
      const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
      assert(Math.abs(distance(knee,ankle)-227)<4,'calf must not visibly shorten');
      assert(Math.abs(distance(knee,hip)-245)<2,'thigh must not visibly lengthen');
    }
  }
  const standingConfig = app.getExerciseMotion(standing);
  assert(standingConfig?.foreground, 'standing calf must mask fixed floor/wall');
  assert.equal(createHash('sha256').update(readFileSync('public'+standingConfig.source)).digest('hex'), standingConfig.sourceSha256, 'standing calibration source bytes changed');
  for(const p of [0,0.25,0.5,0.75,1]){
    assert.deepEqual(standingConfig.warp(353,873,p),[353,873],'forefoot support moved');
    assert.equal(standingConfig.warp(250,270,p)[0],250,'support hand moved away from wall');
    assert.equal(standingConfig.foreground.alphaAt(249,500,255),0,'wall line entered moving silhouette');
    assert.equal(standingConfig.foreground.alphaAt(345,874,255),0,'floor line entered moving silhouette');
    assert.deepEqual(standingConfig.foreground.backgroundSample(249,250),[249,500],'wall repair must sample original wall');
    assert.deepEqual(standingConfig.foreground.backgroundSample(480,874),[550,874],'floor repair must sample original floor');
    const heel=standingConfig.warp(480,855,p), ankle=standingConfig.warp(437,800,p), hip=standingConfig.warp(442,445,p);
    if(p>0){
      assert(heel[1]<855,'standing heel must rise');
      assert(ankle[1]<800,'standing ankle must rise');
      assert(hip[1]<445,'body must rise with heel lift');
    }
  }
  const kneeConfig = app.getExerciseMotion(knee);
  assert.equal(createHash('sha256').update(readFileSync('public'+kneeConfig.source)).digest('hex'), kneeConfig.sourceSha256, 'knee-friendly calibration source bytes changed');
  assert.equal(typeof kneeConfig.createRenderer,'function','knee-friendly original foreground/shadow renderer missing');
  assert.equal(kneeConfig.frameCount,40,'knee-friendly distinct visible hold phase lost');
  assert.equal(kneeConfig.frameInterval,100);
  for(const language of ['zh-TW','en']){
    globalThis.window={localStorage:{getItem:key=>key==='rehab.language.v1'?language:null,setItem(){assert.fail('write during render')},removeItem(){assert.fail('delete during render')}}};
    for(const id of app.ids){
      const card=app.renderCard(id),detail=app.renderDetail(id);
      assert.equal(card.includes('data-exercise-motion'),targets.has(id),'catalogue animation inventory: '+id);
      assert(!app.renderCard(id,'/shoulder-neck').includes('data-exercise-motion'),'motion leaked into other card surface: '+id);
      if(targets.has(id)){
        assert(card.includes('data-motion-surface="catalog"'));
        assert(card.includes('data-frozen-art-picture="catalog"'));
        assert(card.includes('/exercise-visuals/movements/'+id+'.png'));
        assert(card.includes('data-motion-state="idle"'));
        assert.match(card,/<canvas[^>]*width="1" height="1"/,'offscreen catalogue canvas not bounded');
        assert(!card.includes(language==='en'?'Play animation':'播放動畫'));
      }
      assert.equal(detail.includes('data-exercise-motion'),targets.has(id),'motion control inventory: '+id);
      assert.equal(detail.includes('<canvas'), targets.has(id), 'only supported details contain the hidden canvas: '+id);
      if(targets.has(id)){
        assert(!detail.includes(language==='en'?'Play animation':'播放動畫'),'manual activation must not be needed');
        assert(detail.includes('data-motion-state="idle"'));
        assert.match(detail,/<div hidden="" class="absolute inset-0"><div[^>]*><canvas/,'canvas hidden until visible complete frame');
        assert(detail.includes('/exercise-visuals/detail/'+id+'/'),'current paired illustration remains the static default (may be approved arrow variant)');
        assert(detail.includes('/exercise-visuals/movements/'+id+'.png'),'canonical image fallback missing');
        for(const anchor of ['steps','safety','start','record'])assert(detail.includes('id="'+anchor+'"'),'existing section lost: '+anchor);
      }
    }
  }
  console.log('Exercise motion static regression PASS: exact source hash, fixed support/heel motion and '+app.ids.length+' detail/cards in TW/EN; initial original fallback, hidden canvas for supported library cards/details only, no Play or storage writes.');
}finally{
  if(beforeWindow===undefined)delete globalThis.window;else globalThis.window=beforeWindow;
  rmSync(temporary,{recursive:true,force:true});
}
