import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const source = fileURLToPath(new URL('../public/breathing/', import.meta.url));
const rehabHome = 'https://rehab-workout.vercel.app/';
const responseLink = '<a class="body-response-link" href="${responseUrl}">補記身體反應的精確位置</a>';
const responseUrlDefinition = ',responseUrl=`/logs/body-response?source=breathing&linkedRecordId=${encodeURIComponent(`breathing:${l.id}`)}&label=${encodeURIComponent(label)}&observedOn=${encodeURIComponent(l.date??\'\')}`';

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
  let appStandalone = replaceOne(app, responseLink, '');
  appStandalone = replaceOne(appStandalone, responseUrlDefinition, '');
  appStandalone = replaceOne(appStandalone, 'const items=queueForRecord(l),label=l.mode===\'single\'&&items.length===1?moves[items[0].move].name:\'呼吸與身體控制練習\';', 'const items=queueForRecord(l);');
  if (appStandalone.includes('/logs/body-response') || appStandalone.includes('responseUrl')) throw new Error('Unexpected integrated record link in standalone output.');
  mkdirSync(output);
  cpSync(source, output, { recursive: true });
  writeFileSync(join(output, 'index.html'), indexStandalone);
  writeFileSync(join(output, 'app.js'), appStandalone);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  buildStandalone(process.argv[2]);
  console.log('Static standalone breathing target built from public/breathing.');
}
