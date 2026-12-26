import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { build } from 'vite';

const temporary = mkdtempSync(join(process.cwd(), '.knee-calf-motion-'));
try {
  const entry = join(temporary, 'entry.ts');
  writeFileSync(entry, "export * from '../src/utils/kneeCalfMotionRenderer'");
  const result = await build({ configFile:false, logLevel:'silent', build:{ ssr:entry, write:false } });
  const file = join(temporary, 'entry.mjs');
  writeFileSync(file, (Array.isArray(result) ? result[0].output : result.output).find(v=>v.type==='chunk').code);
  const { kneeCalfMotion: cfg, kneeCalfProgress: phase, kneeCalfWarp: warp } = await import(pathToFileURL(file));
  assert.equal(createHash('sha256').update(readFileSync('public' + cfg.source)).digest('hex'), cfg.sourceSha256);
  assert.equal(cfg.frameCount, 40);
  assert.equal(phase(0), 0);
  assert.equal(phase(0.4), 1);
  assert.equal(phase(0.55), 1);
  assert.equal(phase(0.95), 0);
  for (let frame = 0; frame < cfg.frameCount; frame++) {
    const p = phase(frame / cfg.frameCount);
    assert(p >= 0 && p <= 1);
    const m = warp(p);
    for (const point of [[281,882], [378,868], [410,405], [510,394]]) {
      const result = m(...point);
      assert(Math.hypot(result[0]-point[0],result[1]-point[1]) < 1e-8, 'support/grip drift: '+point);
    }
    if (p > 0) {
      assert(m(220,875)[1] < 875, 'near heel should rise');
      assert(m(320,850)[1] < 850, 'far heel should rise');
      assert(m(275,145)[1] < 145, 'upright body should rise');
    }
  }
  console.log('Knee calf motion isolated regression PASS: exact art SHA, visual phase sequence, both grounded pivot points, fixed grips and heel/body rise.');
} finally {
  rmSync(temporary, { recursive:true, force:true });
}
