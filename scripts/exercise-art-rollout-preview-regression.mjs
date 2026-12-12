import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const file = name => readFileSync(new URL('../public/exercise-art-rollout/'+name, import.meta.url), 'utf8');
const html = file('index.html'), css = file('rollout.css'), script = file('rollout.js');

function eventTarget(extra={}) {
  const events = new Map();
  return {...extra, addEventListener(name, callback) {events.set(name,callback);},
    trigger(name) {events.get(name)?.();}};
}

function mount(brokenIndex=-1) {
  const frames = [0,1].map(i=>eventTarget({hidden:i===1,complete:i===brokenIndex,naturalWidth:0}));
  const buttons = ['0','1','original'].map(frame=>eventTarget({
    dataset:{frame},pressed:frame==='0',setAttribute(name,value) {
      assert.equal(name,'aria-pressed');this.pressed=value==='true';
    }
  }));
  const original = {hidden:true,caption:{textContent:'原圖'},querySelector(){return this.caption;}};
  const controls = {hidden:true,querySelectorAll(){return buttons;}};
  const article = {dataset:{},querySelector(s){return s==='[data-original]'?original:controls;}};
  const candidate = {hidden:false,parentElement:article,querySelectorAll(){return frames;}};
  runInNewContext(script,{document:{querySelectorAll(){return [candidate];}}});
  return {frames,buttons,original,controls,candidate};
}

test('row arrow follows only the finish image; arrow is decorative',()=>{
  const row=html.split('<article id="shoulder-neck-band-row-low">')[1];
  assert.equal((html.match(/class="row-direction"/g)||[]).length,1);
  assert.match(row,/<img hidden src="\.\/assets\/row\.webp"[^>]*>\s*<svg class="row-direction"[^>]*aria-hidden="true"[^>]*focusable="false"/);
  assert.match(css,/\.frames img\[hidden\] \+ \.row-direction \{ display: none; \}/);
  assert.match(css,/\.row-direction \{[^}]*pointer-events: none/);
});

test('start, finish and original are mutually exclusive',()=>{
  const a=mount();
  assert.equal(a.controls.hidden,false);
  for(const i of [0,1,2,0]){
    a.buttons[i].trigger('click');
    assert.deepEqual(a.frames.map(f=>f.hidden),[i!==0,i!==1]);
    assert.deepEqual(a.buttons.map(b=>b.pressed),[i===0,i===1,i===2]);
    assert.equal(a.candidate.hidden,i===2);
    assert.equal(a.original.hidden,i!==2);
  }
});

test('either frame error falls back, including already-failed on mounting',()=>{
  for(const index of [0,1]){
    for(const mode of ['before-mount','after-click']){
      const a=mount(mode==='before-mount'?index:-1);
      if(mode==='after-click'){
        a.buttons[index].trigger('click');
        a.frames[index].trigger('error');
      }
      assert.equal(a.original.hidden,false);
      assert.equal(a.candidate.hidden,true);
      assert.equal(a.controls.hidden,true);
      assert.deepEqual(a.frames.map(f=>f.hidden),[true,true]);
      assert.match(a.original.caption.textContent,/原圖/);
    }
  }
});
