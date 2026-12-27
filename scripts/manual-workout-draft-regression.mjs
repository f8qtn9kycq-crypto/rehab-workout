import assert from 'node:assert/strict';
import { build } from 'vite';
const result = await build({configFile:false,logLevel:'silent',build:{write:false,lib:{entry:'src/services/manualWorkoutDraftStorage.ts',formats:['es']},rollupOptions:{output:{inlineDynamicImports:true}}}});
const code = (Array.isArray(result)?result[0]:result).output.find(c=>c.type==='chunk').code;
const api = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
let queue=Promise.resolve();
Object.defineProperty(globalThis, 'navigator', {value:{locks:{request:(_name,run)=>{const task=queue.then(run);queue=task.catch(()=>{});return task;}}},configurable:true});
const data = new Map(); let failKey = '';
globalThis.window={localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>{if(k===failKey)throw Error('quota');data.set(k,v);}}};
const HISTORY='rehab.manualWorkouts.v1';
const date=new Date().toLocaleDateString('en-CA');
const draft={id:'today',date,createdAt:new Date().toISOString(),revision:0,cyclingConfirmed:false,cyclingMinutes:30,exercises:[api.draftExercise({name:'下拉',exerciseId:'catalog-lat-pulldown',equipmentId:'cable',equipment:'滑輪',notes:'控制優先',sets:[{reps:10,weightKg:39},{reps:6,weightKg:32}]})]};
assert.equal(await api.persistManualDraft(draft),'ok');
assert.deepEqual(JSON.parse(data.get(HISTORY)),[],'old numbers do not enter history');
const stale=structuredClone(draft);
draft.exercises[0].sets[0].completed=true;
draft.exercises[0].sets[0].grip='長直桿';
draft.exercises[0].sets[1].grip='V 握把';
assert.equal(await api.persistManualDraft(draft),'ok');
let rows=JSON.parse(data.get(HISTORY));
assert.equal(rows.length,1);assert.equal(rows[0].exercises[0].sets.length,1);
assert.equal(await api.persistManualDraft(stale),'conflict');
assert.equal(await api.persistManualDraft(draft),'ok');
assert.equal(JSON.parse(data.get(HISTORY)).length,1,'repeated save updates one ID');
draft.cyclingConfirmed=true;
assert.equal(await api.persistManualDraft(draft),'ok');
assert.equal(JSON.parse(data.get(HISTORY))[0].cyclingMinutes,30);
draft.exercises[0].painBefore=0;
assert.equal(await api.persistManualDraft(draft),'ok','completed sets allow partial feedback in draft');
assert.equal(api.readManualDrafts().drafts[0].exercises[0].painBefore,0);
assert.equal(JSON.parse(data.get(HISTORY))[0].exercises[0].painBefore,undefined,'partial pain never enters history');
draft.exercises[0].painAfter=2;
assert.equal(await api.persistManualDraft(draft),'ok');
assert.equal(JSON.parse(data.get(HISTORY))[0].exercises[0].painBefore,0);
assert.equal(JSON.parse(data.get(HISTORY))[0].exercises[0].painAfter,2);
const parallel1=structuredClone(draft), parallel2=structuredClone(draft);
const parallel=await Promise.all([api.persistManualDraft(parallel1),api.persistManualDraft(parallel2)]);
assert.deepEqual(parallel,['ok','conflict'],'simultaneous same-draft writes cannot silently overwrite');
draft.revision=parallel1.revision;
const original=data.get(HISTORY);
failKey=HISTORY;draft.exercises[0].sets[1].completed=true;
assert.equal(await api.persistManualDraft(draft),'write-failed');
assert.equal(data.get(HISTORY),original,'second write failure preserves prior history');
assert.equal(api.readManualDrafts().drafts[0].exercises[0].sets[1].completed,true,'draft survives failed projection');
failKey='';assert.equal(await api.persistManualDraft(draft),'ok');
assert.equal(JSON.parse(data.get(HISTORY))[0].exercises[0].sets.length,2,'retry reconciles');
assert.deepEqual(JSON.parse(data.get(HISTORY))[0].exercises[0].sets.map(s=>s.grip),['長直桿','V 握把']);
draft.exercises[0].sets.forEach(s=>s.completed=false);
assert.equal(await api.persistManualDraft(draft),'ok');assert.deepEqual(JSON.parse(data.get(HISTORY)),[]);
const incomplete={...draft,id:'partial',revision:0,exercises:[api.draftExercise()]};
assert.equal(await api.persistManualDraft(incomplete),'ok','unselected partial draft survives');
assert.equal(api.readManualDrafts().drafts.length,2,'other drafts are preserved');
failKey=api.MANUAL_DRAFT_KEY;
const before=data.get(api.MANUAL_DRAFT_KEY);
assert.equal(await api.persistManualDraft(incomplete),'write-failed');assert.equal(data.get(api.MANUAL_DRAFT_KEY),before);
failKey='';data.set(api.MANUAL_DRAFT_KEY,'corrupt');
assert.equal(await api.persistManualDraft(draft),'corrupt');assert.equal(data.get(api.MANUAL_DRAFT_KEY),'corrupt');
console.log('Draft persistence passed: partial input, stable IDs, completed-only history, revisions, cycling confirmation, quota failure, reconciliation, no duplicates and corrupt preservation.');

// The pre-instanceId projection contract was introduced in eed70ab200c8c60fb33b2b1c991b42373d199db8.
// Historical records without that ID compare without writes; all other values, including explicit IDs, remain significant.
const atomicResult = await build({configFile:false,logLevel:'silent',build:{write:false,lib:{entry:'src/services/manualWorkoutAtomic.ts',formats:['es']},rollupOptions:{output:{inlineDynamicImports:true}}}});
const atomicCode = (Array.isArray(atomicResult)?atomicResult[0]:atomicResult).output.find(c=>c.type==='chunk').code;
const { recoveryDraftIds, recoveryConfirmationFor } = await import(`data:text/javascript;base64,${Buffer.from(atomicCode).toString('base64')}`);
const historicDraft = {id:'old-workout',date,createdAt:new Date().toISOString(),revision:2,cyclingConfirmed:false,
  exercises:[{id:'old-ex1',name:'Exercise',equipment:'',doseMode:'reps',legacy:false,sets:[{id:'old-set1',equipment:'',reps:5,completed:true}]},
    {id:'old-ex2',name:'Exercise two',equipment:'',doseMode:'reps',legacy:false,sets:[{id:'old-set2',equipment:'',reps:6,completed:true}]}]};
const modernHistory = api.projectManualDraft(historicDraft);
const oldHistory = structuredClone(modernHistory); oldHistory.exercises.forEach(e=>delete e.instanceId);
const recovery = history => recoveryDraftIds({history,drafts:[historicDraft]});
assert.deepEqual(recovery([oldHistory]), []);
assert.deepEqual(recovery([modernHistory]), []);
const mixed = structuredClone(modernHistory); delete mixed.exercises[0].instanceId;
assert.deepEqual(recovery([mixed]), []);
mixed.exercises[1].instanceId='other-id';
assert.deepEqual(recovery([mixed]), [historicDraft.id]);
const explicitUndefined=structuredClone(oldHistory); explicitUndefined.exercises[0].instanceId=undefined;
assert.deepEqual(recovery([explicitUndefined]), [historicDraft.id]);
const changed=structuredClone(oldHistory); changed.exercises[0].sets[0].reps=9;
assert.deepEqual(recovery([changed]), [historicDraft.id]);
const reordered=structuredClone(oldHistory); reordered.exercises.reverse();
assert.deepEqual(recovery([reordered]), [historicDraft.id]);
assert.deepEqual(recovery([]),[historicDraft.id]);
const uncompleted=structuredClone(historicDraft); uncompleted.exercises.forEach(e=>e.sets.forEach(s=>s.completed=false));
assert.deepEqual(recoveryDraftIds({history:[oldHistory],drafts:[uncompleted]}),[historicDraft.id]);
assert.deepEqual(recoveryDraftIds({history:[],drafts:[uncompleted]}),[]);
console.log('Recovery projection passed: historical absent IDs, mixed shape, explicit mismatch, true content/order mismatch, missing history, interrupted last uncheck.');


const changedHistory = structuredClone(oldHistory); changedHistory.exercises[0].sets[0].reps = 12;
const proposed = recoveryConfirmationFor(historicDraft, changedHistory, historicDraft, 'fixture-epoch');
assert.deepEqual(proposed, {status:'confirmation-required', epoch:'fixture-epoch', draftId:historicDraft.id,
  revision:historicDraft.revision, saved:changedHistory, projected:modernHistory});
assert.equal(recoveryConfirmationFor(historicDraft, oldHistory, historicDraft, 'fixture-epoch'), null, 'matching old projection never prompts');
const ordinaryEdit = structuredClone(historicDraft); ordinaryEdit.exercises[0].sets[0].reps=8;
assert.equal(recoveryConfirmationFor(historicDraft, oldHistory, ordinaryEdit, 'fixture-epoch'), null, 'ordinary edit retains existing write flow');
assert.equal(recoveryConfirmationFor(historicDraft, undefined, historicDraft, 'fixture-epoch'), null, 'new or missing history does not prompt');
const corrected = structuredClone(historicDraft); corrected.exercises[0].sets[0].reps=12;
assert.equal(recoveryConfirmationFor(historicDraft, changedHistory, corrected, 'fixture-epoch'), null, 'proposal matching saved history does not replace content');
const removal = recoveryConfirmationFor(uncompleted, oldHistory, uncompleted, 'fixture-epoch');
assert.equal(removal?.projected, null, 'interrupted last-set removal requires confirmation');
assert.deepEqual(removal?.saved, oldHistory);
assert.equal(recoveryConfirmationFor(undefined, oldHistory, uncompleted, 'fixture-epoch'), null, 'no existing draft cannot authorize history replacement');
console.log('Recovery confirmation classification passed: exact prior history, proposal, revision and epoch; replacement/removal only for actual divergence.');

// Dependency-free transaction harness exercises the exact atomic decision
// callback with a synthetic envelope; native browser QA covers actual IDB.
const fixtureAtomic = await build({configFile:false,logLevel:'silent',plugins:[{
  name:'manual-atomic-fixture', enforce:'pre',
  resolveId(source){if(source==='./manualWorkoutPersistence')return '\0manual-atomic-fixture';},
  load(id){if(id==='\0manual-atomic-fixture')return `
    export const MANUAL_HISTORY_KEY='rehab.manualWorkouts.v1';
    export const MANUAL_DRAFTS_KEY='rehab.manualWorkoutDrafts.v1';
    export function clearManualWorkoutData(){throw Error('clear must not be called by confirmation');}
    export async function transactManualWorkouts(operation) {
      return operation(structuredClone(globalThis.__manualAtomicFixture.state), value=>{
        globalThis.__manualAtomicFixture.state=structuredClone(value);
        globalThis.__manualAtomicFixture.writes++;
      });
    }
  `;}
}],build:{write:false,lib:{entry:'src/services/manualWorkoutAtomic.ts',formats:['es']},rollupOptions:{output:{inlineDynamicImports:true}}}});
const fixtureCode=(Array.isArray(fixtureAtomic)?fixtureAtomic[0]:fixtureAtomic).output.find(c=>c.type==='chunk').code;
assert.ok(fixtureCode.includes('__manualAtomicFixture'), 'transaction fixture must replace IndexedDB boundary');
const {persistManualAtomic}=await import(`data:text/javascript;base64,${Buffer.from(fixtureCode).toString('base64')}`);
const originalPair={rawHistory:JSON.stringify([changedHistory]),rawDrafts:JSON.stringify([historicDraft])};
let livePair=originalPair;
globalThis.localStorage={getItem:key=>key===HISTORY?livePair.rawHistory:key===api.MANUAL_DRAFT_KEY?livePair.rawDrafts:null};
const originalEnvelope={version:1,mode:'authoritative',epoch:'fixture-epoch',history:[changedHistory],drafts:[historicDraft],cleared:false,...originalPair};
globalThis.__manualAtomicFixture={state:structuredClone(originalEnvelope),writes:0};
const attempted=structuredClone(historicDraft);
const initial=await persistManualAtomic(attempted,'fixture-epoch');
assert.equal(initial.status,'confirmation-required',JSON.stringify(initial));
assert.equal(globalThis.__manualAtomicFixture.writes,0);assert.deepEqual(globalThis.__manualAtomicFixture.state,originalEnvelope);
assert.equal(attempted.revision,historicDraft.revision);
const staleConsent=structuredClone(initial);staleConsent.projected.exercises[0].sets[0].reps=99;
assert.equal(await persistManualAtomic(attempted,'fixture-epoch',staleConsent),'conflict');
assert.equal(globalThis.__manualAtomicFixture.writes,0);assert.deepEqual(globalThis.__manualAtomicFixture.state,originalEnvelope);
assert.equal(await persistManualAtomic(attempted,'fixture-epoch',initial),'ok');
assert.equal(globalThis.__manualAtomicFixture.writes,1);
assert.equal(globalThis.__manualAtomicFixture.state.drafts[0].revision,historicDraft.revision+1);
assert.deepEqual(globalThis.__manualAtomicFixture.state.history,[modernHistory]);
assert.equal(globalThis.__manualAtomicFixture.state.rawHistory,originalPair.rawHistory);
assert.equal(globalThis.__manualAtomicFixture.state.rawDrafts,originalPair.rawDrafts);
assert.equal(await persistManualAtomic(structuredClone(historicDraft),'fixture-epoch',initial),'conflict');
assert.equal(globalThis.__manualAtomicFixture.writes,1,'stale consent must never repeat a write');
globalThis.__manualAtomicFixture={state:{...structuredClone(originalEnvelope),drafts:[uncompleted]},writes:0};
const attemptRemove=structuredClone(uncompleted);
const confirmRemove=await persistManualAtomic(attemptRemove,'fixture-epoch');
assert.equal(confirmRemove.status,'confirmation-required');assert.equal(confirmRemove.projected,null);
assert.equal(globalThis.__manualAtomicFixture.writes,0);
globalThis.__manualAtomicFixture.state.epoch='other-epoch';
assert.equal(await persistManualAtomic(attemptRemove,'fixture-epoch',confirmRemove),'conflict');
assert.equal(globalThis.__manualAtomicFixture.writes,0);
globalThis.__manualAtomicFixture.state.epoch='fixture-epoch';
assert.equal(await persistManualAtomic(attemptRemove,'fixture-epoch',confirmRemove),'ok');
assert.equal(globalThis.__manualAtomicFixture.writes,1);assert.deepEqual(globalThis.__manualAtomicFixture.state.history,[]);
assert.equal(globalThis.__manualAtomicFixture.state.rawHistory,originalPair.rawHistory);
assert.equal(globalThis.__manualAtomicFixture.state.rawDrafts,originalPair.rawDrafts);
// A late raw-source change invalidates a formerly valid preview, even
// if the authoritative revision has not changed.
globalThis.__manualAtomicFixture={state:structuredClone(originalEnvelope),writes:0};
livePair={...originalPair,rawHistory:'late-raw-change'};
assert.equal(await persistManualAtomic(structuredClone(historicDraft),'fixture-epoch',initial),'conflict');
assert.deepEqual(globalThis.__manualAtomicFixture.state,originalEnvelope);assert.equal(globalThis.__manualAtomicFixture.writes,0);
livePair=originalPair;
globalThis.__manualAtomicFixture={state:{...structuredClone(originalEnvelope),history:[oldHistory]},writes:0};
assert.equal(await persistManualAtomic(structuredClone(ordinaryEdit),'fixture-epoch'),'ok','matching editor still saves without confirmation');
assert.equal(globalThis.__manualAtomicFixture.writes,1);
globalThis.__manualAtomicFixture={state:{...structuredClone(originalEnvelope),history:[],drafts:[]},writes:0};
const newDraft={...structuredClone(historicDraft),id:'new-fixture-workout',revision:0};
assert.equal(await persistManualAtomic(newDraft,'fixture-epoch'),'ok','new quick/manual draft still saves without confirmation');
assert.equal(globalThis.__manualAtomicFixture.writes,1);
delete globalThis.__manualAtomicFixture;delete globalThis.localStorage;
console.log('Atomic recovery confirmation harness passed: no write without consent, immutable proposal, stale revision/epoch refusal, one intentional replacement/removal and retained raw bytes.');
