import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';

const temporary = mkdtempSync(join(process.cwd(), '.ankle-inline-regression-'));
const originalWindow = globalThis.window;
assert.equal(createHash('sha256').update(readFileSync('public/assessment-visuals/ankle-mobility-standalone-stance.png')).digest('hex'),
  '4faec31ddd2e2cae437cc9b5dc9c6b7585da11a91327d5b2e9f3d57596acb502');
assert.equal(createHash('sha256').update(readFileSync('public/assessment-visuals/ankle-mobility-standalone-stance.webp')).digest('hex'),
  '21dfcd74ed25b0f090e0b4df9704b80c076008ceb812d468ea666ebbf2057c2c');
assert.ok(readFileSync('public/assessment-visuals/ankle-mobility-standalone-stance.webp').length <
  readFileSync('public/assessment-visuals/ankle-mobility-standalone-stance.png').length);
try {
  const entry = join(temporary, 'entry.tsx');
  writeFileSync(entry, `
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { I18nProvider } from '../src/services/i18n';
import { AnkleMobilityLanding } from '../src/pages/AnkleMobilityPage';
export function render(to) {
  return renderToStaticMarkup(<MemoryRouter initialEntries={[to]}><I18nProvider><AnkleMobilityLanding /></I18nProvider></MemoryRouter>);
}
`);
  const result = await build({ configFile: false, logLevel: 'silent', build: { ssr: entry, write: false } });
  const file = join(temporary, 'entry.mjs');
  writeFileSync(file, result.output.find(item => item.type === 'chunk').code);
  const { render } = await import(pathToFileURL(file));
  const today = new Date().toLocaleDateString('en-CA');
  const allowed = { completed: true, blocked: false, redFlags: [], safetyDate: today };
  const old = { ...allowed, safetyDate: '1900-01-01' };
  const blocked = { ...allowed, blocked: true, redFlags: ['acute-severe-pain'] };
  const inconsistent = { ...blocked, blocked: false };
  const route = '/ankle-mobility';
  const anchor = route + '#ankle-check';
  for (const language of ['zh-TW', 'en']) {
    function as(status, url) {
      globalThis.window = { localStorage: {
        getItem(key) {
          if (key === 'rehab.language.v1') return language;
          if (key === 'rehab.safetyGate.v1' && status) return JSON.stringify(status);
          return null;
        },
        setItem() { assert.fail('Render must not write storage'); },
      } };
      return render(url);
    }
    for (const fixture of [null, old, blocked, inconsistent]) {
      const page = as(fixture, anchor);
      assert.match(page, /id="ankle-check"/);
      assert.match(page, /id="none-of-above-label"/);
      assert.doesNotMatch(page, /id="ankle-cm-left"|<form/);
    }
    const beforeStart = as(allowed, route);
    assert.doesNotMatch(beforeStart, /id="ankle-check"|id="ankle-cm-left"/);
    const started = as(allowed, anchor);
    assert.match(started, /id="ankle-panel-why" hidden=""/);
    assert.match(started, /id="ankle-panel-next" hidden=""/);
    const why = as(allowed, route + '#ankle-why');
    assert.match(why, /id="ankle-panel-method" hidden=""/);
    assert.doesNotMatch(why, /id="ankle-panel-why" hidden=""/);
    const sources = as(allowed, route + '#ankle-references');
    assert.doesNotMatch(sources, /id="ankle-panel-why" hidden=""/);
    const next = as(allowed, route + '#ankle-next');
    assert.doesNotMatch(next, /id="ankle-panel-next" hidden=""/);
    assert.match(started, /id="ankle-method-title" tabindex="-1"/);
    const heading = started.indexOf('id="ankle-method-title"');
    const check = started.indexOf('id="ankle-check"');
    assert.ok(heading >= 0 && check > heading);
    assert.match(started.slice(heading, check), /data-ankle-test-steps/);
    assert.equal((started.slice(heading, check).match(/<ol\b/g) ?? []).length, 1);
    assert.match(started.slice(heading, check), /href="\/ankle-mobility#ankle-record-entry"/);
    assert.doesNotMatch(as(blocked, route + '#ankle-record-entry'), /id="ankle-cm-left"|<form/);
    assert.match(started, /<section hidden="" id="ankle-check"/);
    const measuring = as(allowed, route + '#ankle-record-entry');
    assert.doesNotMatch(measuring, /<section hidden="" id="ankle-check"/);
    const result = as(allowed, route + '#ankle-result');
    assert.match(result, /<section hidden="" aria-labelledby="ankle-record"/);
    assert.match(started, /id="ankle-cm-left"/);
    assert.match(started, /id="ankle-cm-right"/);
    assert.doesNotMatch(started, /id="none-of-above-label"/);
    assert.equal((started.match(/<form\b/g) ?? []).length, 1);
    assert.equal((started.match(/<img\b[^>]*src="\/assessment-visuals\/ankle-mobility-standalone-stance\.png"/g) ?? []).length, 1);
    assert.match(started, /<picture\b[^>]*><source\b[^>]*srcSet="\/assessment-visuals\/ankle-mobility-standalone-stance\.webp"[^>]*type="image\/webp"[^>]*\/><img\b[^>]*src="\/assessment-visuals\/ankle-mobility-standalone-stance\.png"/);
    assert.match(started, /href="\/ankle-mobility#ankle-diagram"/);
    assert.match(started, /M1162 887 1300 816 M1602 887 1382 816/);
    assert.equal((started.match(/https:\/\/www.youtube.com\/watch\?v=-pwlbTaqawA/g) ?? []).length, 1);
    assert.match(started, /href="\/ankle-mobility#ankle-check"/);
  }
  console.log('Standalone ankle regression passed: gated initial states in both languages, one form/diagram/source, read-only rendering.');
} finally {
  globalThis.window = originalWindow;
  rmSync(temporary, { recursive: true, force: true });
}
