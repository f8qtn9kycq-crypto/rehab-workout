import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const source = fileURLToPath(new URL('../public/breathing/', import.meta.url));
const rehabHome = 'https://rehab-workout.vercel.app/';
const responseSlot = '${integratedBreathingResponse(l.id)}';
const responseStart = '// BEGIN integrated breathing response\n';
const responseEnd = '// END integrated breathing response\n';
const cleanupPrefix = 'function render(){for(const cleanup of breathingFrameCleanups)cleanup();breathingFrameCleanups.clear();';

function replaceOne(original, from, to) {
  if (original.split(from).length !== 2) throw new Error('Breathing template changed: review the standalone integration boundary.');
  return original.replace(from, to);
}

export function buildStandalone(output) {
  if (typeof output !== 'string' || !isAbsolute(output) || existsSync(output)) {
    throw new Error('Pass a new absolute output path (no existing files are overwritten).');
  }
  const index = readFileSync(join(source, 'index.html'), 'utf8');
  const app = readFileSync(join(source, 'app.js'), 'utf8');
  const homeLink = '<a class="rehab-home" href="/">返回復健主站</a>';
  let indexStandalone = replaceOne(index, homeLink, '<a class="rehab-home" href="' + rehabHome + '">返回復健主站</a>');
  indexStandalone = replaceOne(indexStandalone, '<main id="main" tabindex="-1"></main>', '<p id="standalone-storage-note" class="small muted" style="max-width:46rem;margin:.55rem auto;padding:0 1rem">這是獨立呼吸站。練習紀錄只存在此站、此瀏覽器，不會同步到 Rehab‑Workout。</p><main id="main" tabindex="-1"></main>');
  let appStandalone = replaceOne(app, responseSlot, '');
  const start = appStandalone.indexOf(responseStart);
  const end = appStandalone.indexOf(responseEnd);
  if (start < 0 || end <= start || appStandalone.split(responseStart).length !== 2 || appStandalone.split(responseEnd).length !== 2) {
    throw new Error('Breathing template changed: review the standalone integration boundary.');
  }
  appStandalone = appStandalone.slice(0, start) + appStandalone.slice(end + responseEnd.length);
  appStandalone = replaceOne(appStandalone, cleanupPrefix, 'function render(){');
  if (/\/logs\/(?:body-response|breathing-response-panel)|integratedBreathingResponse|breathingFrameCleanups|data-breathing-response/.test(appStandalone)) {
    throw new Error('Unexpected integrated record link in standalone output.');
  }
  mkdirSync(output);
  cpSync(source, output, { recursive: true });
  writeFileSync(join(output, 'index.html'), indexStandalone);
  writeFileSync(join(output, 'app.js'), appStandalone);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  buildStandalone(process.argv[2]);
  console.log('Static standalone breathing target built from public/breathing.');
}
