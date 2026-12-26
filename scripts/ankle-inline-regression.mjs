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
import { AnkleMobilityReferences } from '../src/components/AnkleMobilityEducation';
import { AnkleMobilityLanding } from '../src/pages/AnkleMobilityPage';
export function render(to) {
  return renderToStaticMarkup(<MemoryRouter initialEntries={[to]}><I18nProvider><AnkleMobilityLanding /></I18nProvider></MemoryRouter>);
}
export function renderEmbeddedReferences() {
  return renderToStaticMarkup(<I18nProvider><AnkleMobilityReferences /></I18nProvider>);
}
`);
  const result = await build({ configFile: false, logLevel: 'silent', build: { ssr: entry, write: false } });
  const file = join(temporary, 'entry.mjs');
  writeFileSync(file, result.output.find(item => item.type === 'chunk').code);
  const { render, renderEmbeddedReferences } = await import(pathToFileURL(file));
  const today = new Date().toLocaleDateString('en-CA');
  const allowed = { completed: true, blocked: false, redFlags: [], safetyDate: today };
  const old = { ...allowed, safetyDate: '1900-01-01' };
  const blocked = { ...allowed, blocked: true, redFlags: ['acute-severe-pain'] };
  const inconsistent = { ...blocked, blocked: false };
  const route = '/ankle-mobility';
  const anchor = route + '#ankle-check';
  const originalLinks = [
    'https://pubmed.ncbi.nlm.nih.gov/11676731/',
    'https://pubmed.ncbi.nlm.nih.gov/25704110/',
    'https://sportsmedicine.tw/content/rehab/knee-osteoarthritis/',
    'https://wwwq.moex.gov.tw/exam/wHandExamQandA_File.ashx?c=311&code=111020&q=1&s=22&t=Q',
    'https://www.bodytalkether.com/posts/ankle-mobility-squat-back-pain',
    'https://www.tpta.org.tw/images/news/202603110509069EBFB2/%E7%89%A9%E7%90%86%E6%B2%BB%E7%99%8291-51%282%29-00%20%E8%AB%96%E6%96%87%E6%91%98%E8%A6%81%201.pdf#page=41',
    'https://www.instagram.com/p/Dg9CIFhAvaA/',
    'https://www.youtube.com/watch?v=-pwlbTaqawA',
  ];
  const chain = 'https://www.youtube.com/watch?v=7tW0vIeTggs';
  const warmup = 'https://www.youtube.com/watch?v=IP_VZPjDUQE';
  const mobility = 'https://www.youtube.com/watch?v=HilapPJDS2A';
  const externalAnchors = html => [...html.matchAll(/<a\b[^>]*href="(https:[^"]+)"[^>]*>/g)]
    .map(match => ({ href: match[1].replaceAll('&amp;', '&'), tag: match[0] }));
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
    const whyPanel = why.slice(why.indexOf('id="ankle-panel-why"'), why.indexOf('id="ankle-panel-next"'));
    const nextPanel = next.slice(next.indexOf('id="ankle-panel-next"'));
    const whyLinks = externalAnchors(whyPanel);
    assert.deepEqual(whyLinks.map(link => link.href).sort(), [...originalLinks, chain, warmup, mobility].sort());
    assert.deepEqual(externalAnchors(nextPanel).map(link => link.href), [warmup, mobility]);
    const mobilityLabel = language === 'zh-TW' ? 'GYMEFIT｜放鬆三肌群改善踝關節活動度' : 'GYMEFIT · Three-muscle-group relaxation for ankle mobility';
    assert.ok(whyPanel.includes(mobilityLabel));
    assert.ok(nextPanel.includes(mobilityLabel));
    for (const link of [...whyLinks, ...externalAnchors(nextPanel)]) {
      assert.match(link.tag, /target="_blank"/);
      assert.match(link.tag, /rel="[^"]*noreferrer[^"]*"/);
      assert.match(link.tag, /min-h-11/);
    }
    const expected = language === 'zh-TW' ? [
      '踝關節背屈受限可能讓深蹲時小腿難以向前移動，但這只是影響深蹲的因素之一。',
      '這項測量用來追蹤自己的變化，不能判定深蹲受限的原因。',
      '啾C物理治療師｜腳踝動力鏈',
      '先在暖身前量測基準。若選擇進行腳踝活動度練習，再用相同條件複測。',
      '林勁瑋｜深蹲前腳踝暖身',
    ] : [
      'Limited ankle dorsiflexion may restrict forward shin travel during a squat, but it is only one contributing factor.',
      'This check helps you track your own changes, not identify why your squat is limited.',
      'Physical therapist Juice · Ankle kinetic chain',
      'Record a baseline before warming up. If you choose to do ankle mobility exercises, retest under the same conditions.',
      'Coach Lin Jin-wei · Pre-squat ankle warm-up',
    ];
    for (const phrase of expected.slice(0, 3)) assert.ok(whyPanel.includes(phrase));
    assert.ok(whyPanel.includes(expected[4]));
    for (const phrase of expected.slice(3)) assert.ok(nextPanel.includes(phrase));
    assert.doesNotMatch(whyPanel + nextPanel, /<(?:iframe|video)\b/);
    assert.deepEqual(externalAnchors(renderEmbeddedReferences()).map(link => link.href), originalLinks);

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
    // Direct Check anchors keep their own step; a newly mounted education-only
    // deep link has no prior Check step and therefore points back to the hero.
    for (const [markup, destination] of [
      [as(allowed, route), '#ankle-title'], [started, '#ankle-check'], [measuring, '#ankle-record-entry'],
      [result, '#ankle-result'], [as(allowed, route + '#ankle-diagram'), '#ankle-diagram'],
      [as(allowed, route + '#ankle-method'), '#ankle-method'],
      [as(allowed, route + '#ankle-why'), '#ankle-title'], [as(allowed, route + '#ankle-next'), '#ankle-title'],
    ]) {
      const link = markup.match(/<a[^>]*aria-controls="ankle-panel-method"[^>]*>/)?.[0] ?? '';
      assert(link.includes('href="/ankle-mobility' + destination + '"'), 'Check tab preserves direct anchors without inventing a prior step');
    }
    assert.match(result, /<section hidden="" aria-labelledby="ankle-record"/);
    assert.match(started, /id="ankle-cm-left"/);
    assert.match(started, /id="ankle-cm-right"/);
    assert.doesNotMatch(started, /id="none-of-above-label"/);
    assert.equal((started.match(/<form\b/g) ?? []).length, 1);
    assert.equal((started.match(/<img\b[^>]*src="\/assessment-visuals\/ankle-mobility-standalone-stance\.webp"/g) ?? []).length, 1);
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
