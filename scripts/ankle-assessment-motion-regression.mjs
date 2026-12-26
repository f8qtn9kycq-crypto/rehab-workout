import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import en from '../src/locales/en.js';
import zh from '../src/locales/zh-TW.js';
const config=readFileSync('src/data/ankleAssessmentMotion.ts','utf8');
const source='/assessment-visuals/ankle-mobility-standalone-stance.webp';
const raw=readFileSync('public'+source);
assert.equal(createHash('sha256').update(raw).digest('hex'),'21dfcd74ed25b0f090e0b4df9704b80c076008ceb812d468ea666ebbf2057c2c');
for (const [file,hash] of [
  ['public/assessment-visuals/ankle-mobility-standalone-stance.png','4faec31ddd2e2cae437cc9b5dc9c6b7585da11a91327d5b2e9f3d57596acb502'],
  ['public/assessment-visuals/ankle-mobility-half-kneeling.webp','f7146fbe00dc634dc6aa303fb2966250efca29b7e3da3721362c11b112b500fb'],
]) assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'),hash);
assert(config.includes(source));
assert.match(config,/playback:'once'/);
assert.match(config,/import\('\.\.\/utils\/ankleAssessmentMotionRenderer'\)/);
const illustration=readFileSync('src/components/AnkleMobilityIllustration.tsx','utf8');
assert.match(illustration,/landing && standalone\s*\? <ExerciseMotionPreview motion=\{ankleAssessmentMotion\} enabled=\{motionPreview\}/);
assert(illustration.includes('/assessment-visuals/ankle-mobility-half-kneeling.webp'));
assert.match(illustration,/visualLabel=\{t\('movementArt.motion.assessmentLabel'\)\} description=\{t\('movementArt.motion.assessmentNote'\)\} idleDescription=\{t\('movementArt.motion.assessmentIdleNote'\)\}/);
const preview=readFileSync('src/components/ExerciseMotionPreview.tsx','utf8');
assert.match(preview,/description \?\? t\('movementArt.motion.note'\)/);
assert.match(preview,/aria-describedby=\{descriptionId\}/);
assert.match(preview,/active \? \[t\(mode === 'playing'[^\n]*visualLabel\]/);
for (const [locale,cue,wall,notMeasure,staticRear,staticHeel] of [
 [en,'Rear knee on the floor, front heel flat','before wall contact','does not establish wall contact or measurement values','Back knee down','Front heel flat'],
 [zh,'後膝跪地、前腳跟貼地','尚未碰牆','不表示碰牆、測量數值','後膝跪地','前腳跟貼地'],
]) {
  const {assessmentLabel,assessmentNote,assessmentIdleNote}=locale.movementArt.motion;
  assert(!assessmentIdleNote.includes(wall) && assessmentIdleNote.length<assessmentNote.length);
  assert(assessmentLabel.includes(cue) && assessmentNote.includes(cue));
  assert(assessmentLabel.includes(wall) && assessmentNote.includes(notMeasure));
  assert.equal(locale.ankleMobility.backKneeLabel,staticRear);
  assert.equal(locale.ankleMobility.frontHeelLabel,staticHeel);
}
const landing=readFileSync('src/pages/AnkleMobilityPage.tsx','utf8');
assert.match(landing,/motionPreview=\{stage === 'home' && tab === 'method'\}/);
const renderer=readFileSync('src/utils/ankleAssessmentMotionPixels.js','utf8');
assert.match(renderer,/support=supportFade\(sourceY\)/);
assert.match(renderer,/\(y-595\)\/\(740-595\)/);
assert.match(renderer,/if\(d1<=d0\)throw new Error/);
assert.doesNotMatch(renderer,/localStorage|indexedDB|saveAnkle|navigate\(/);
console.log('Ankle assessment pose regression PASS: exact left-source, opt-in lazy renderer, once, standalone home-only, embedded unchanged, fixed wall/floor, bilingual active support cues, unchanged fallback/source and no storage or route coupling.');
