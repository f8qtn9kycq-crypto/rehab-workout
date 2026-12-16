import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { buildStandalone } from './build-breathing-standalone.mjs';

const source='public/breathing';
const tmp=mkdtempSync(join(tmpdir(),'breathe-standalone-test-')), output=join(tmp,'out');
const index=readFileSync(join(source,'index.html'),'utf8'), app=readFileSync(join(source,'app.js'),'utf8');
try {
  buildStandalone(output);
  const home=readFileSync(join(output,'index.html'),'utf8'), runtime=readFileSync(join(output,'app.js'),'utf8');
  assert.match(home,/class="rehab-home" href="https:\/\/rehab-workout\.vercel\.app\/"/);
  assert.match(home,/練習紀錄只存在此站、此瀏覽器，不會同步到 Rehab‑Workout/);
  assert.doesNotMatch(runtime,/\/logs\/(?:body-response|breathing-response-panel)|linkedRecordId|data-breathing-response|integratedBreathingResponse|breathingFrameCleanups/);
  assert.match(runtime,/if\(view==='guide'\)mountRelatedGuideLink\(\)/);
  assert.match(runtime,/function exportLogs\(/);
  assert.match(runtime,/cyfit-daily:v1:logs/);
  assert.match(runtime,/cyfit-daily:v1:draft/);
  // All exercises, illustrations, sources, and safety rules precede history.
  assert.equal(runtime.split('function history()')[0],app.split('function history()')[0]);
  assert.equal(runtime.split('function exportLogs(')[1],app.split('function exportLogs(')[1]);
  for(const p of readdirSync(source,{recursive:true,withFileTypes:true}).filter(x=>x.isFile())){
    const relative=join(p.parentPath,p.name).slice(source.length+1);
    if(relative!=='index.html'&&relative!=='app.js')assert.deepEqual(readFileSync(join(output,relative)),readFileSync(join(source,relative)),relative);
  }
  assert.equal(readFileSync(join(source,'index.html'),'utf8'),index);
  assert.equal(readFileSync(join(source,'app.js'),'utf8'),app);
  assert.throws(()=>buildStandalone(output),/no existing files/);
  const check=spawnSync(process.execPath,['--check',join(output,'app.js')],{encoding:'utf8'});
  assert.equal(check.status,0,check.stderr);
  console.log('Standalone breathing build: context links, local-only notice, same assets and practice code, export, untouched integrated source and safe output passed.');
} finally { rmSync(tmp,{recursive:true,force:true}); }
