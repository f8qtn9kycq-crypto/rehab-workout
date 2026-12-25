import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { build } from 'vite';

// Render actual components with real exercise data and i18n. No browser/physical-device claim.
const temporary = mkdtempSync(join(process.cwd(), '.heat-rendered-regression-'));
const originalWindow = globalThis.window;
const baseline = process.env.BASELINE === '1';
const resultManifest = [];
try {
  const entry = join(temporary, 'entry.tsx');
  writeFileSync(entry, `
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { I18nProvider } from '../src/services/i18n';
import { exercises } from '../src/data/exercises';
import ExerciseCard from '../src/components/ExerciseCard';
import ExerciseDetailPage from '../src/pages/ExerciseDetailPage';
export const IDs = exercises.map(e => e.id);
export function renderCard(id, path, prioritizeSelection) {
  const exercise = exercises.find(e=>e.id===id)!;
  return renderToStaticMarkup(<MemoryRouter initialEntries={[path]}><I18nProvider><ExerciseCard exercise={exercise} prioritizeSelection={prioritizeSelection}/></I18nProvider></MemoryRouter>);
}
export function renderDetail(id) {
  return renderToStaticMarkup(<MemoryRouter initialEntries={['/exercise/'+id+'#start']}><I18nProvider><Routes><Route path="/exercise/:exerciseId" element={<ExerciseDetailPage/>}/></Routes></I18nProvider></MemoryRouter>);
}
export function dose(id) {const x=exercises.find(e=>e.id===id)!;return [x.sets,x.reps,x.restSeconds,x.durationText,x.catalogOnly,x.dosageStatus];}
`);
  const result=await build({configFile:false,logLevel:'silent',esbuild:{jsx:'automatic'},build:{ssr:entry,write:false}});
  const output=Array.isArray(result)?result[0].output:result.output;
  const file=join(temporary,'entry.mjs');writeFileSync(file,output.find(v=>v.type==='chunk').code);
  const app=await import(pathToFileURL(file));
  const heat='neck-heat-relax';
  // Match the actual tightly scoped three-tile markup, not surrounding text mentions.
  const dosePattern=/<div class="(?:mt-4 )?grid grid-cols-3 gap-2 text-center text-sm">(?:<div class="rounded-md bg-slate-50 p-2"><strong class="block (?:text-slate-900|text-xl)">\d+<\/strong>[^<]+<\/div>){3}<\/div>/g;
  const hash=s=>createHash('sha256').update(s).digest('hex');
  // Check rendered text, not tag/class names. Join adjacent text nodes for split
  // number/unit markup; only scan the heat card and Start section (not safety or record).
  const assertNoMovementDose=(html,language,surface)=>{
    const nodes=html.split(/<!--[\s\S]*?-->|<[^>]+>/g).map(text=>text.replace(/&nbsp;|&#160;|&#xA0;/gi,' ').trim()).filter(Boolean);
    const visible=nodes.join(' ');
    const quantifiedDose=language==='en'
      ? /\b(?:\d+(?:\.\d+)?\s*(?:sets?|reps?|repetitions?|sec(?:onds?)?\s+rest)|(?:sets?|reps?|repetitions?|sec(?:onds?)?\s+rest)\s*[:：]?\s*\d+(?:\.\d+)?)\b/i
      : /(?:\d+(?:\.\d+)?\s*(?:組(?!織|合)|次(?!要)|秒\s*休息)|(?:組數|次數|重複次數|秒\s*休息)\s*[:：]?\s*\d+(?:\.\d+)?)/;
    const standaloneLabel=language==='en'
      ? /^(?:sets?|reps?|repetitions?|sec(?:onds?)?\s+rest)\s*[:：]?$/i
      : /^(?:組|次|組數|次數|重複次數|秒\s*休息)\s*[:：]?$/;
    assert(!quantifiedDose.test(visible)&&!nodes.some(text=>standaloneLabel.test(text)),`static heat movement dose text ${language} ${surface}`);
  };
  for(const language of ['zh-TW','en']) {
    const values=new Map([['rehab.language.v1',language],['rehab.trainingLogs.v2','[]'],['rehab.onboardingSeen.v1','true']]);
    globalThis.window={localStorage:{getItem:key=>values.get(key)??null,setItem(){assert.fail('render wrote storage');},removeItem(){assert.fail('render removed storage');}}};
    const before=JSON.stringify([...values]),duration=language==='en'?'15 min':'15 分鐘',units=language==='en'?['sets','reps','sec rest']:['組','次','秒休息'];
    for(const id of app.IDs){
      const dose=app.dose(id),hasCatalogDose=!(dose[4]&&dose[5]==='unspecified')&&(baseline||id!==heat);
      for(const [path,prioritized] of [['/exercises?mode=all&bodyArea=all',false],['/shoulder-neck',false],['/exercises?mode=all&bodyArea=all&q=heat',true]]){
        const html=app.renderCard(id,path,prioritized),grids=[...html.matchAll(dosePattern)];
        assert.equal(grids.length,hasCatalogDose?1:0,`card dose ${language} ${id} ${path}`);
        if(hasCatalogDose)for(let i=0;i<3;i++)assert(grids[0][0].includes(`>${dose[i]}</strong>${units[i]}`),`dose ${id} ${i}`);
        if(id===heat){assert(html.includes(duration));assert(html.includes('#record'));if(!baseline)assertNoMovementDose(html,language,`card ${path}`);}
        resultManifest.push(['card',language,id,path,hash(id===heat?html.replace(dosePattern,''):html)]);
      }
      const detail=app.renderDetail(id),start=detail.match(/<section id="start"[^>]*>[\s\S]*?<\/section>/)?.[0];
      assert.equal(Boolean(start),!dose[4],`start availability ${id}`);
      if(start){const grids=[...start.matchAll(dosePattern)],hasGrid=baseline||id!==heat;assert.equal(grids.length,hasGrid?1:0,`start dose ${language} ${id}`);if(hasGrid)for(let i=0;i<3;i++)assert(grids[0][0].includes(`>${dose[i]}</strong>${units[i]}`));assert(start.includes(`href="/session/${id}"`));if(id===heat&&!baseline)assertNoMovementDose(start,language,'Start');}
      if(id===heat){assert(detail.includes(duration));for(const section of ['overview','steps','safety','record'])assert(detail.includes(`id="${section}"`),section);}
      resultManifest.push(['detail',language,id,hash(id===heat?detail.replace(dosePattern,''):detail)]);
    }
    assert.equal(JSON.stringify([...values]),before);
  }
  if(process.env.RENDER_MANIFEST)writeFileSync(process.env.RENDER_MANIFEST,JSON.stringify(resultManifest,null,2)+'\n');
  console.log(`Static heat rendered regression PASS: ${resultManifest.length} exact component renders, ${app.IDs.length} IDs, TW/EN; semantic heat dose guard, movement/unspecified controls and no writes; baseline=${baseline}.`);
} finally {
  if(originalWindow===undefined)delete globalThis.window;else globalThis.window=originalWindow;
  rmSync(temporary,{recursive:true,force:true});
}
