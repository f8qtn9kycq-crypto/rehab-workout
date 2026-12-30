import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import en from '../src/locales/en.js';
import zh from '../src/locales/zh-TW.js';
import { AnkleAssessmentDeltaCache, ANKLE_ASSESSMENT_CACHE_CAP } from '../src/utils/ankleAssessmentDeltaCache.js';
const read=p=>readFileSync(p,'utf8');
for (const [path,hash] of [
 ['public/assessment-visuals/ankle-mobility-standalone-stance.webp','21dfcd74ed25b0f090e0b4df9704b80c076008ceb812d468ea666ebbf2057c2c'],
 ['public/assessment-visuals/ankle-mobility-standalone-stance.png','4faec31ddd2e2cae437cc9b5dc9c6b7585da11a91327d5b2e9f3d57596acb502'],
 ['public/assessment-visuals/ankle-mobility-half-kneeling.webp','f7146fbe00dc634dc6aa303fb2966250efca29b7e3da3721362c11b112b500fb'],
]) assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'),hash);
for (const [path,hash] of [
 ['src/data/ankleAssessmentMotion.ts','f406669478c09f6da9b97d0682bd1fca47eb874d'],
 ['src/utils/ankleAssessmentMotion.worker.js','c5f626aeab13501a60d34259d2b47c403add5f75'],
 ['src/utils/ankleAssessmentMotionPixels.js','592e7e8db335ad8d2dd57deb4017a0b1367825de'],
 ['src/utils/ankleAssessmentMotionRenderer.js','930d57ab99dd54e48a8460979694fa7d2ce099a1'],
 ['src/utils/ankleAssessmentDeltaCache.js','4f0f29d1c16d4963446e812db2ac544bd77a9ed5'],
]) {
 const bytes=readFileSync(path);
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),hash,'pinned assessment source/cache/renderer changed');
}
assert.equal(ANKLE_ASSESSMENT_CACHE_CAP,12*1024*1024);
const cache=new AnkleAssessmentDeltaCache(8,4),frames=[];
for(let f=0;f<33;f++){
 const a=new Uint8ClampedArray(8*4*4);
 for(let i=0;i<a.length;i+=4){a[i]=(i/4+f)%256;a[i+1]=(i*7+f*9)%256;a[i+2]=(i*3+f*37)%256;a[i+3]=255;}
 frames.push(a.slice());cache.append(f,a);
}
assert.equal(cache.count,33);assert(cache.bytes<=ANKLE_ASSESSMENT_CACHE_CAP);
for(const f of [0,1,17,32,5,0,32])assert.deepEqual(cache.frame(f),frames[f]);
const limited=new AnkleAssessmentDeltaCache(8,4,8*4*4*2);limited.append(0,frames[0].slice());
assert.throws(()=>limited.append(1,frames[1].slice()),/budget exceeded/);
const nonopaque=frames[1].slice();nonopaque[3]=254;assert.throws(()=>limited.append(1,nonopaque),/non-opaque/i);
assert.throws(()=>limited.append(2,frames[2].slice()),/Unexpected/);limited.clear();cache.clear();assert.equal(cache.bytes,0);
const config=read('src/data/ankleAssessmentMotion.ts');
assert.match(config,/frameCount:33/);assert.match(config,/frameInterval:100/);assert.match(config,/playback:'once'/);
const illustration=read('src/components/AnkleMobilityIllustration.tsx');
assert.match(illustration,/const composite = landing && standalone/);
assert.match(illustration,/if \(!composite\) return figure/);
assert.match(illustration,/enabled=\{motionPreview && endpointReady && !endpointFailed && !usePngFallback && !sourceUnavailable\}/);
assert.match(illustration,/data-ankle-endpoint-image src=\{motionPreview \|\| endpointReady \|\| endpointFailed \? standaloneAnkleStanceWebp : undefined\}/);
assert.match(illustration,/await source\.decode\(\)/);
assert.match(illustration,/decodedSourceImage=\{endpointImage\}/);
assert.match(illustration,/const endpointSourceX = 944/);assert.match(illustration,/const sourceScale = \.72/);
assert(illustration.includes('/assessment-visuals/ankle-mobility-half-kneeling.webp'));
assert.match(illustration,/to="#ankle-method"/);
const preview=read('src/components/ExerciseMotionPreview.tsx');
assert.match(preview,/decodedSourceImage\.currentSrc !== new URL\(motion\.source, document\.baseURI\)\.href/);
assert.match(preview,/void prepare\(decodedSourceImage\);\s*return;/);
assert.match(preview,/const maxAssessmentPlaybackMs = 8000/);
// The alphabet's separate extended-once budget must not change assessment nominal timing or ordinary motion.
assert.doesNotMatch(config,/extendedOnce/);
assert.match(preview,/const maxAutoMotionMs = 5000/);
assert.match(preview,/const motionLimitMs = extendedOnce \? maxExtendedOnceMs : maxAutoMotionMs/);
assert.match(preview,/once && assessmentComposition \? maxAssessmentPlaybackMs : motionLimitMs/);
assert.match(preview,/transitionCount \* frameInterval > motionLimitMs/);
assert.match(preview,/window\.setTimeout\(fail, playbackLimit\)/);
assert.match(preview,/performance\.now\(\) - visibleSince >= playbackLimit/);
assert.match(preview,/const transitionCount = once \? frameCount - 1 : frameCount/);
assert.match(preview,/aria-describedby=\{active \? descriptionId : undefined\}/);
assert.match(preview,/inert=\{active\}/);assert.match(preview,/inert=\{!active\}/);
assert.match(read('src/pages/AnkleMobilityPage.tsx'),/motionPreview=\{stage === 'home' && tab === 'method'\}/);
for (const [locale,cue,wall,endpoint,limit,measure] of [
 [en,'rear knee','before wall contact','not the animation’s endpoint','not a measurement result','toe tip to the wall'],
 [zh,'後膝跪地、前腳跟貼地','碰牆前','不是動畫終點','不表示量測數值','大拇趾尖到牆面'],
]) {
 const m=locale.movementArt.motion, note=m.assessmentNote.toLowerCase();
 for (const x of [cue,wall,endpoint,limit,measure]) assert(note.includes(x.toLowerCase()),x);
 assert(m.assessmentPreparationLabel && m.assessmentEndpointLabel && m.assessmentEndpointAlt && m.assessmentWrittenSteps);
}
console.log('Ankle composite regression PASS: source art and original 9e8d5c4 geometry/config exact; bounded lossless renderer cache, one-way playback, isolated landing, endpoint crop, fallback/labels and measurement scope.');
