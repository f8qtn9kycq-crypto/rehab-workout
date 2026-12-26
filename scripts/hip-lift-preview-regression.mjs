import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import {HIP_LIFT_SOURCE,HIP_LIFT_SOURCE_SHA256} from '../public/breathing/hip-lift-preview.js';
const app=readFileSync('public/breathing/app.js','utf8');
const renderer=readFileSync('public/breathing/hip-lift-preview.js','utf8');
assert.equal(createHash('sha256').update(readFileSync('public/breathing/'+HIP_LIFT_SOURCE)).digest('hex'),HIP_LIFT_SOURCE_SHA256);
const controls=app.slice(app.indexOf('function hipLiftPreviewControls('),app.indexOf('function diagram('));
const context=vm.createContext({moves:[{id:'supine-9090-hip-lift'},{id:'supine-breath'}]});
vm.runInContext(controls,context);
for(const move of [0,1])for(const stage of ['guide','session'])for(const frame of [0,1,2]){
 const html=vm.runInContext(`hipLiftPreviewControls(${move},'${stage}',${frame})`,context);
 assert.equal(html.includes('data-hip-lift-toggle'),move===0&&stage==='guide'&&frame===0);
}
assert.match(app,/function render\(\)\{stopHipLiftPreview\(\)/);
assert.match(app,/function changeFigure\(button\) \{\s*stopHipLiftPreview\(\)/);
assert.match(renderer,/frame=Math\.min\(frame\+1,frameCount-1\)/);
assert.match(renderer,/if\(frame===frameCount-1\)return;/);
assert.match(renderer,/matchMedia\('\(prefers-reduced-motion: reduce\)'\)/);
assert.match(renderer,/event\.matches&&\(mode==='playing'\|\|mode==='loading'\)/);
assert.match(renderer,/removeEventListener\('change',preferenceChange\)/);
assert.doesNotMatch(renderer,/localStorage|session\.|counts\[|persistDraft|speechSynthesis/);
assert.match(app,/function clearHipLiftLoadingListeners\(\)/);
assert.match(app,/hipLiftRequest\+\+;clearHipLiftLoadingListeners\(\)/);
assert.match(app,/if\(!initialReduced&&preference\.matches\)\{cancelPending/);
assert.match(app,/window\.addEventListener\('pagehide',onPageHide\)/);
assert.match(app,/window\.removeEventListener\('pagehide',onPageHide\)/);
console.log('Hip-lift preview regression PASS: immutable source, guide setup only, once completion, cleanup and no record/counter/voice integration.');
