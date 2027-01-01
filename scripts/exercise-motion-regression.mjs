import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import { build } from 'vite';

const previewSource = readFileSync('src/components/ExerciseMotionPreview.tsx','utf8');
assert.match(previewSource,/matchMedia\('\(prefers-reduced-motion: reduce\)'\)/);
assert.match(previewSource,/if \(event\.matches\)/);
assert.match(previewSource,/resumeAfterBFCache = event\.isTrusted && event\.persisted && looping/);
assert.match(previewSource,/!pageFrozen \|\| !event\.isTrusted \|\| !event\.persisted/);
assert.match(previewSource,/window\.removeEventListener\('pageshow', onPageShow\)/);
assert.match(previewSource,/if \(preference\.matches\) finish\('reduced'\)/);
assert.match(previewSource,/controller\.abort\(\)/);
assert.match(previewSource,/const maxAutoMotionMs = 5000/);
assert.match(previewSource,/if \(drawn === transitionCount\)/);
assert.match(previewSource,/const transitionCount = once \? frameCount - 1 : frameCount/);
assert.match(previewSource,/preference\.removeEventListener\('change', onPreference\)/);
// Execute the actual worker restoration branch using synthetic distinct pixel
// buffers, independent of browser resampling. Lower moving shoe pixels must
// survive while the planted shoe, hand/chair and distant floor stay original.
// Browser contour readback separately checks the actual calibrated artwork.
{
  let response;
  const self={postMessage(value){response=value}};
  runInNewContext(readFileSync('src/utils/singleLegStandMotion.worker.js','utf8'),{self});
  const send=data=>{response=null;self.onmessage({data});assert(response&&!response.error,'single-leg stand worker rejected valid fixture');return response;};
  const raw=new Uint8ClampedArray(827*951*4),mask=raw.slice();
  assert(send({type:'init',raw:raw.buffer,mask:mask.buffer}).background);
  const base=new Uint8ClampedArray(530*610*4).fill(97),baseline=new Uint8ClampedArray(base.length).fill(97);
  assert(send({type:'base',base:base.buffer,baseline:baseline.buffer}).ready);
  const frame=new Uint8ClampedArray(base.length).fill(173),ret=send({type:'stable',phase:0,buffer:frame.buffer});
  assert.equal(ret.phase,0);
  const actual=new Uint8ClampedArray(ret.buffer),value=(x,y)=>actual[(y*530+x)*4];
  // These renderer-scale rows include the moving sole's actual earliest-phase
  // bounds. A full-width restore at source y>=872/875 clips them flat.
  for(let y=559;y<=563;y++)for(let x=232;x<=258;x++)assert.equal(value(x,y),173,'moving sole clipped by fixed-support restore');
  for(let y=514;y<=583;y++)for(let x=0;x<207;x++)assert.equal(value(x,y),97,'planted shoe or left support changed');
  for(let y=0;y<610;y++)for(let x=280;x<530;x++)assert.equal(value(x,y),97,'chair/right support changed');
  for(let y=0;y<285;y++)for(let x=0;x<530;x++)assert.equal(value(x,y),97,'head/torso/hand support changed');
  for(let y=584;y<610;y++)for(let x=0;x<530;x++)assert.equal(value(x,y),97,'distant floor changed');
}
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
import { WallStretchDeltaCache, WALL_STRETCH_RETAINED_BYTE_CAP } from '../src/utils/wallStretchDeltaCache';
import { getMovementArt } from '../src/data/movementArtRegistry';
import ExerciseCard from '../src/components/ExerciseCard';
import ExerciseDetailPage from '../src/pages/ExerciseDetailPage';
export const ids = exercises.map(exercise => exercise.id);
export { getExerciseMotion, getMovementArt, WallStretchDeltaCache, WALL_STRETCH_RETAINED_BYTE_CAP };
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
  // Lossless adjacent RGB runs retain both base/scratch and exact metadata bytes.
  assert.equal(app.WALL_STRETCH_RETAINED_BYTE_CAP,12*1024*1024);
  const cache=new app.WallStretchDeltaCache(16,8), sample=[];
  for(let phase=0;phase<27;phase++){
    const pixels=new Uint8ClampedArray(16*8*4);
    for(let i=0;i<pixels.length;i+=4){pixels[i]=i/4+phase;pixels[i+1]=i%19;pixels[i+2]=phase;pixels[i+3]=255;}
    sample.push(pixels.slice());cache.append(phase,pixels);
  }
  assert.equal(cache.count,27);assert(cache.bytes<=app.WALL_STRETCH_RETAINED_BYTE_CAP);
  for(const phase of [0,1,14,26,5,0,26])assert.deepEqual(cache.frame(phase),sample[phase],'wall cache byte parity');
  const limited=new app.WallStretchDeltaCache(16,8,16*8*4*2);
  limited.append(0,sample[0].slice());assert.equal(limited.bytes,16*8*4*2);
  assert.throws(()=>limited.append(1,sample[1].slice()),/budget exceeded/);assert.equal(limited.count,1);
  const bad=sample[1].slice();bad[3]=254;assert.throws(()=>limited.append(1,bad),/Non-opaque/);
  assert.throws(()=>limited.append(2,sample[2].slice()),/Unexpected/);limited.clear();assert.equal(limited.bytes,0);assert.equal(limited.count,0);
  cache.clear();assert.equal(cache.bytes,0);
  const target = 'ankle-seated-soleus-raise';
  const standing = 'ankle-calf-raise';
  const knee = 'knee-calf-raise';
  const onceMotions = new Map([['ankle-gastrocnemius-stretch',28],['ankle-soleus-stretch',28],['ankle-alphabet',71],['ankle-single-leg-stand',29]]);
  const neck='neck-rotation-stretch', neckMotion=app.getExerciseMotion(neck);
  assert.equal(neckMotion.playback,'once');
  assert.equal(neckMotion.frameCount,29);assert.equal(neckMotion.frameInterval,85);
  assert.equal(createHash('sha256').update(readFileSync('public'+neckMotion.source)).digest('hex'),neckMotion.sourceSha256);
  const armSwing = 'shoulder-standing-arm-swings', armSwingMotion=app.getExerciseMotion(armSwing);
  assert.equal(armSwingMotion.playback,'cycle');
  assert.equal(armSwingMotion.frameCount,40);assert.equal(armSwingMotion.frameInterval,70);
  assert.equal(createHash('sha256').update(readFileSync('public'+armSwingMotion.source)).digest('hex'),armSwingMotion.sourceSha256);
  const chin='shoulder-neck-chin-tuck',chinMotion=app.getExerciseMotion(chin);
  assert.equal(chinMotion.playback,'cycle');assert.equal(chinMotion.frameCount,40);assert.equal(chinMotion.frameInterval,70);
  assert.equal(createHash('sha256').update(readFileSync('public'+chinMotion.source)).digest('hex'),chinMotion.sourceSha256);
  assert.equal(createHash('sha256').update(readFileSync('public/exercise-visuals/detail/'+chin+'/chin-retract.webp')).digest('hex'),'0c19a7f027326d9803df614a830c9849aa1e59811241389392bf524a5d2a7dbc');
  assert.equal(createHash('sha256').update(readFileSync('public/exercise-visuals/detail/'+chin+'/fallback.webp')).digest('hex'),'2b49463c461197b506e069e8a6572a78ee389544e9de4b5e507619705ac74305');
  const bench='catalog-bench-press', benchMotion=app.getExerciseMotion(bench);
  assert.equal(benchMotion.playback,'cycle');assert.equal(benchMotion.frameCount,40);assert.equal(benchMotion.frameInterval,80);
  assert.equal(createHash('sha256').update(readFileSync('public'+benchMotion.source)).digest('hex'),benchMotion.sourceSha256);
  const sideSquat = 'catalog-side-squat', sideSquatMotion=app.getExerciseMotion(sideSquat);
  assert.equal(sideSquatMotion.playback,'cycle');assert.equal(sideSquatMotion.frameCount,80);assert.equal(sideSquatMotion.frameInterval,60);assert(sideSquatMotion.frameCount*sideSquatMotion.frameInterval<=5000,'bilateral demonstration must remain within shared playback limit');
  assert.equal(createHash('sha256').update(readFileSync('public'+sideSquatMotion.source)).digest('hex'),sideSquatMotion.sourceSha256);
  assert.equal(createHash('sha256').update(readFileSync('public/exercise-visuals/movements/catalog-side-squat.png')).digest('hex'),'3eafbba84a9ca9d5a1baaeffc962f772aee276623838cc75eaebb4fa041e5ee7');
  const hamstring='knee-hamstring-curl',hamstringMotion=app.getExerciseMotion(hamstring);
  assert.equal(hamstringMotion.playback,'cycle');assert.equal(hamstringMotion.frameCount,40);assert.equal(hamstringMotion.frameInterval,70);
  assert.equal(createHash('sha256').update(readFileSync('public'+hamstringMotion.source)).digest('hex'),hamstringMotion.sourceSha256);
  const bridge=app.getExerciseMotion('glute-bridge');
  assert.equal(bridge.playback,'cycle');assert.equal(bridge.frameCount,40);assert.equal(bridge.frameInterval,70);
  assert.equal(createHash('sha256').update(readFileSync('public'+bridge.source)).digest('hex'),bridge.sourceSha256);
  const machineExtension='catalog-leg-extension', machine=app.getExerciseMotion(machineExtension);
  assert.equal(machine.playback,'cycle');assert.equal(machine.frameCount,40);assert.equal(machine.frameInterval,70);
  assert.equal(createHash('sha256').update(readFileSync('public'+machine.source)).digest('hex'),machine.sourceSha256);
  const thoracic='shoulder-neck-thoracic-extension-chair', thoracicMotion=app.getExerciseMotion(thoracic);
  assert.equal(thoracicMotion.playback,'cycle');
  assert.equal(thoracicMotion.frameCount,40);assert.equal(thoracicMotion.frameInterval,70);
  assert.equal(createHash('sha256').update(readFileSync('public'+thoracicMotion.source)).digest('hex'),thoracicMotion.sourceSha256);
  assert.equal(createHash('sha256').update(readFileSync('public/exercise-visuals/movements/'+thoracic+'.png')).digest('hex'),'32bc9e88d56144554159f2c4c0ff377ea363540d38d6ef076e985bbb319bf9c1');
  const serratus='shoulder-neck-serratus-wall-push', serratusMotion=app.getExerciseMotion(serratus);
  assert.equal(serratusMotion.playback,'cycle');assert.equal(serratusMotion.frameCount,40);assert.equal(serratusMotion.frameInterval,80);
  assert.equal(createHash('sha256').update(readFileSync('public'+serratusMotion.source)).digest('hex'),serratusMotion.sourceSha256);
  const reach='ankle-single-leg-reach', reachMotion=app.getExerciseMotion(reach);
  assert.equal(reachMotion.playback,'cycle');assert.equal(reachMotion.frameCount,40);assert.equal(reachMotion.frameInterval,80);
  assert.equal(createHash('sha256').update(readFileSync('public'+reachMotion.source)).digest('hex'),reachMotion.sourceSha256);
  const row='catalog-seated-row', rowMotion=app.getExerciseMotion(row);
  assert.equal(rowMotion.playback,'cycle');assert.equal(rowMotion.frameCount,40);assert.equal(rowMotion.frameInterval,80);
  assert.equal(createHash('sha256').update(readFileSync('public'+rowMotion.source)).digest('hex'),rowMotion.sourceSha256);
  const straightRaise=app.getExerciseMotion('knee-straight-leg-raise');
  assert.equal(straightRaise.source,'/exercise-visuals/detail/knee-straight-leg-raise/breathing-style-v2.webp');
  assert.equal(straightRaise.playback,'cycle');assert.equal(straightRaise.frameCount,40);assert.equal(straightRaise.frameInterval,80);
  assert.equal(createHash('sha256').update(readFileSync('public'+straightRaise.source)).digest('hex'),straightRaise.sourceSha256);
  const targets = new Set(['knee-straight-leg-raise',target, standing, knee, chin, sideSquat, 'ankle-circles', neck, armSwing, hamstring, 'glute-bridge', machineExtension, thoracic, serratus, reach, row, bench, ...onceMotions.keys()]);
  for(const id of [target,standing,knee,'ankle-circles'])assert.equal(app.getExerciseMotion(id).playback,'cycle');
  for(const [id,frameCount] of [...onceMotions,['ankle-circles',32]]){
    const motion=app.getExerciseMotion(id);
    assert(motion && motion.playback===(id==='ankle-circles'?'cycle':'once'));
    assert.equal(motion.frameCount,frameCount);assert.equal(motion.frameInterval,100);
    assert.equal(createHash('sha256').update(readFileSync('public'+motion.source)).digest('hex'),motion.sourceSha256,id+' calibration source bytes changed');
  }
  assert.equal(app.getExerciseMotion('ankle-single-leg-stand').descriptionKey,'movementArt.motion.singleLegStandNote');
  assert.equal(app.getExerciseMotion('ankle-alphabet').extendedOnce,true,'only full projected alphabet uses controlled extended once');
  for(const id of app.ids) if(id!=='ankle-alphabet') assert.equal(app.getExerciseMotion(id)?.extendedOnce,undefined,'ordinary bound unchanged');
  assert.match(previewSource,/const maxExtendedOnceMs = 8000/);
  assert.match(previewSource,/!extendedOnce \|\| hasStopControl\(\)/);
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
        if(id===chin){assert(card.includes('data-catalog-frame-pair'));assert(card.includes(chinMotion.source));assert(card.includes('/chin-retract.webp'));assert(card.includes('chin-catalog-motion-cue'));}
        else {assert(card.includes('data-frozen-art-picture="catalog"'));assert(card.includes(app.getMovementArt(id).src));}
        assert(card.includes('data-motion-state="idle"'));
        assert.match(card,/<canvas[^>]*width="1" height="1"/,'offscreen catalogue canvas not bounded');
        assert(!card.includes(language==='en'?'Play animation':'播放動畫'));
      }
      assert.equal(detail.includes('data-exercise-motion'),targets.has(id),'motion control inventory: '+id);
      assert.equal(detail.includes('<canvas'), targets.has(id), 'only supported details contain the hidden canvas: '+id);
      if(targets.has(id)){
        if(id===neck){
          const note=language==='en'?'Illustrative head turn toward one side':'僅示意轉頭至單側';
          assert(card.includes(note)&&detail.includes(note),'neck finite-motion note missing');
        }
        if(id==='ankle-alphabet'){
          assert.equal((detail.match(/<option /g)||[]).filter(Boolean).length >=26,true);
          assert(detail.includes('data-ankle-alphabet-path'));
          assert(!card.includes('data-ankle-alphabet-path'),'letter selection only in detail');
        }
        assert(!detail.includes(language==='en'?'Play animation':'播放動畫'),'manual activation must not be needed');
        assert(detail.includes('data-motion-state="idle"'));
        if(id===chin){
          assert(detail.includes('data-chin-hero'));assert(detail.includes(chinMotion.source));
          assert(detail.includes('visibility:hidden'));assert.match(detail,/aria-hidden="true" inert=""/,'active composition hidden/inert before playback');
          assert(detail.includes('data-chin-direction="backward"'));
        }else {
          assert.match(detail,/<div hidden="" class="absolute inset-0"><div[^>]*><canvas/,'canvas hidden until visible complete frame');
          assert(detail.includes(app.getMovementArt(id).src),'canonical image fallback missing');
        }
        assert(detail.includes('/exercise-visuals/detail/'+id+'/'),'current paired illustration remains the static default (may be approved arrow variant)');
        for(const anchor of ((id===machineExtension||id===row||id===sideSquat||id===bench)?['steps','safety','record']:['steps','safety','start','record']))assert(detail.includes('id="'+anchor+'"'),'existing section lost: '+anchor);
        if(id===machineExtension||id===row||id===sideSquat||id===bench)assert(!detail.includes('id="start"'),'catalog-only exercise must not gain guided training');
        if(id===sideSquat)assert(!detail.includes('/session/'+id),'catalog-only session link added');
      }
    }
  }
  console.log('Exercise motion static regression PASS: exact source hash, fixed support/heel motion and '+app.ids.length+' detail/cards in TW/EN; initial original fallback, hidden canvas for supported library cards/details only, no Play or storage writes.');
}finally{
  if(beforeWindow===undefined)delete globalThis.window;else globalThis.window=beforeWindow;
  rmSync(temporary,{recursive:true,force:true});
}
