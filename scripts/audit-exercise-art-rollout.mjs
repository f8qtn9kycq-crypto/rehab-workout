import assert from 'node:assert/strict';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { auditMovementArt, sha256 } from './audit-movement-art.mjs';
import { resolveMovementArtSource } from './movement-art-source.mjs';

const require = createRequire(new URL('../src/data/movementArtRegistry.ts', import.meta.url));
const read = path => readFileSync(path);
const json = path => JSON.parse(read(path));
const load = path => {
  const module = { exports: {} };
  const js = ts.transpileModule(read(path).toString(), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true }
  }).outputText;
  runInNewContext(js, { module, exports: module.exports, require }, { filename: path });
  return module.exports;
};

const manifest = json('src/data/movementArtManifest.json');
const frozen = json('docs/visual-qa/approved-style-baseline.json');
const exercises = structuredClone(load('src/data/exercises.ts').exercises);
const { getMovementArt } = load('src/data/movementArtRegistry.ts');
const root = 'public/exercise-art-rollout';
const refs = 'public/exercise-visuals/movements';
const generation = 'cef0a497baf02781ebbcfff87e4d2f5c0f4d76db';

auditMovementArt(manifest, frozen);
assert.deepEqual(readdirSync(refs).sort(), manifest.map(x => x.id + '.png').sort());

const pending = ['hip-sit-to-stand', 'shoulder-neck-band-row-low'];
const codes = new Map([
  ['hip-sit-to-stand', ['sit', 'stand']],
  ['shoulder-neck-band-row-low', ['reach', 'row']]
]);
const filename = asset => root + '/assets/' + asset + '.webp';
const find = id => exercises.find(x => x.id === id);

const inventory = {
  scope: 'Current main React exercise catalog and the entire canonical movement-art registry. Standalone breathing and calf guide artwork, anatomy maps, and body-map navigation are not migration targets.',
  pilotCommit: generation,
  styleReference: 'public/breathing/assets/exercises/seated-breath-pose.webp',
  styleReferenceSha256: sha256(read('public/breathing/assets/exercises/seated-breath-pose.webp')),
  existingStyleContract: 'docs/exercise-visual-qa.md',
  assets: manifest.map(entry => {
    const runtime = getMovementArt(entry.id);
    const ids = [entry.id, ...(entry.aliases ?? [])];
    for (const id of ids) assert.equal(getMovementArt(id)?.id, entry.id, id + ': registry resolution mismatch');
    const source = resolveMovementArtSource(entry);
    return {
      assetId: entry.id,
      aliases: entry.aliases ?? [],
      detailIds: ids.filter(find),
      group: entry.group,
      source: source.path,
      sourceKind: source.kind,
      ...(source.kind === 'sheet' && { cell: [entry.column, entry.row], grid: [entry.columns, entry.rows] }),
      png: runtime.src,
      pngSha256: sha256(read('public' + runtime.src)),
      frozenReference: frozen.assets.find(item => item.id === entry.id)?.path ?? null,
      status: pending.includes(entry.id) ? 'preview-candidate' :
        entry.id === 'shoulder-neck-chin-tuck' ? 'separate-pr-273' : 'awaits-candidate',
      ...(codes.has(entry.id) && { preview: codes.get(entry.id).map(code => ({
        file: filename(code),
        sha256: sha256(read(filename(code))),
        bytes: read(filename(code)).length
      })) })
    };
  }),
  exercises: exercises.map(item => ({
    id: item.id,
    title: item.title,
    assetId: getMovementArt(item.id)?.id ?? null,
    sourceRef: item.sourceRef ?? null,
    videoBasis: item.youtubeEmbedUrl ? 'embed-present-not-verified' :
      item.youtubeSearchUrl ? 'search-link-not-verified' : 'no-listed-video',
    requiredEquipment: item.requiredEquipment ?? null,
    catalogOnly: item.catalogOnly === true,
    status: getMovementArt(item.id) ? 'existing-fallback' : 'no-canonical-art-do-not-borrow'
  }))
};
assert.equal(new Set(inventory.exercises.map(x => x.id)).size, inventory.exercises.length);
for (const item of inventory.assets) assert(item.detailIds.length > 0, item.assetId + ': no exact catalog resolution');
assert.deepEqual(inventory.exercises.filter(x => !x.assetId).map(x => x.id), ['catalog-prone-ytw']);
const out = 'docs/visual-qa/exercise-art-rollout-inventory.json';
const serialized = JSON.stringify(inventory, null, 2) + '\n';
if (process.argv.includes('--write')) writeFileSync(out, serialized);
else assert.equal(serialized, read(out).toString(), 'Inventory drift: check the change, then run this audit with --write.');
console.log(`Rollout inventory: ${inventory.exercises.length} catalog IDs, ${inventory.assets.length} canonical PNGs, ${inventory.assets.reduce((n, x) => n + x.aliases.length, 0)} aliases, ${frozen.assets.length} frozen controls verified, ${pending.length} preview candidates.`);
