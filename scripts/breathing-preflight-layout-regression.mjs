import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const app=readFileSync(new URL('../public/breathing/app.js',import.meta.url),'utf8');
const line=(prefix)=>app.split('\n').find(row=>row.startsWith(prefix));
const markup=line('function preflight()');
assert.match(markup,/id="preflight-warning-actions"><div id="gate-message" aria-live="polite" aria-atomic="true"/);
assert.equal((markup.match(/id="rest"/g)??[]).length,1);
assert.match(markup,/preflight-warning-actions.*fit-check.*id="start".*id="rest"/);
const rest={}, slot={append(node){node.parentElement=this;},scrollIntoView(options){this.scroll=options.block;}};
const card={}, start={after(node){node.parentElement=card;}};
rest.parentElement=card;
const message={};
const nodes={'#preflight-warning-actions':slot,'#rest':rest,'#start':start,'#gate-message':message};
const sandbox=vm.createContext({$:selector=>nodes[selector]});
const placement=app.slice(app.indexOf('function placePreflightWarning('),app.indexOf('function gate('));
vm.runInContext([placement,line('function gate('),line('function canStart(')].join('\n'),sandbox);
let cases=0;
for(const before of [null,...Array.from({length:11},(_,i)=>i)])
 for(const flags of [null,true,false])
  for(const fit of [false,true])
   for(const [plannedMove,draft] of [[0,null],[null,{kind:'practice',painBefore:1}],[null,{kind:'practice',painBefore:3}]]){
    Object.assign(sandbox,{before,flags,fit,plannedMove,draft});
    vm.runInContext('placePreflightWarning(); gate();',sandbox);
    const expected=before!==null&&before<=3&&flags===false&&fit&&(!draft||before<=draft.painBefore);
    assert.equal(!start.disabled,expected);
    assert.equal(vm.runInContext('canStart()',sandbox),expected);
    assert.equal(rest.parentElement,flags===true?slot:card);
    if(flags===true||before>=6)assert.match(message.className,/blocked/);
    cases++;
   }
Object.assign(sandbox,{flags:true});
vm.runInContext('placePreflightWarning(true)',sandbox);
assert.equal(slot.scroll,'nearest');
console.log(`Breathing preflight presentation: ${cases} safety cases pass; one rest action and stable live region.`);
