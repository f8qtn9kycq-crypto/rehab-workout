import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';

const temporary = mkdtempSync(join(process.cwd(), '.home-rendered-regression-'));
const originalWindow = globalThis.window;
try {
  const entry = join(temporary, 'entry.tsx');
  writeFileSync(entry, `
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { I18nProvider } from '../src/services/i18n';
import HomePage from '../src/pages/HomePage';
export function render(path = '/') {
  return renderToStaticMarkup(<MemoryRouter initialEntries={[path]}><I18nProvider><HomePage /></I18nProvider></MemoryRouter>);
}
`);
  const result = await build({ configFile: false, logLevel: 'silent', build: { ssr: entry, write: false } });
  const output = Array.isArray(result) ? result[0].output : result.output;
  const file = join(temporary, 'entry.mjs');
  writeFileSync(file, output.find(item => item.type === 'chunk').code);
  const app = await import(pathToFileURL(file));

  const now = new Date();
  const weekday = (now.getDay() + 6) % 7;
  const other = (weekday + 1) % 7;
  const off = Array(7).fill(other);
  const one = [...off]; one[1] = weekday;
  const many = [...one]; many[3] = weekday; many[4] = weekday;
  const currentSafety = { completed: true, blocked: false, redFlags: [], safetyDate: now.toLocaleDateString('en-CA') };

  for (const language of ['zh-TW', 'en']) {
    const zh = language === 'zh-TW';
    function render({ plan = JSON.stringify(one), safety = currentSafety, assessment = true, onboarded = true, path = '/', denied = false } = {}) {
      const values = new Map([
        ['rehab.language.v1', language],
        ['rehab.safetyGate.v1', JSON.stringify(safety)],
        ['rehab.trainingLogs.v2', JSON.stringify([{ id: 'old', exerciseId: 'ankle-circles', bodyArea: 'ankle', completedAt: now.toISOString() }])],
      ]);
      if (onboarded) values.set('rehab.onboardingSeen.v1', 'true');
      if (assessment) values.set('rehab.assessment.v1', '{"bodyArea":"ankle","pain":1,"mode":"beginner","equipment":[]}');
      if (plan !== null) values.set('rehab.weeklyActivityPlan.v1', plan);
      const before = JSON.stringify([...values]);
      globalThis.window = { localStorage: {
        getItem(key) {
          if (denied && key === 'rehab.weeklyActivityPlan.v1') throw Error('storage denied');
          return values.get(key) ?? null;
        },
        setItem() { assert.fail('Today render wrote storage'); },
        removeItem() { assert.fail('Today render removed storage'); },
      } };
      const html = app.render(path);
      assert.equal(JSON.stringify([...values]), before);
      return html;
    }
    function checkHome(html, title, href) {
      const section = html.match(/<section\b[^>]*aria-labelledby="home-next-action-title"[^>]*>[\s\S]*?<\/section>/)?.[0] ?? '';
      assert(section.includes(title), title);
      assert.deepEqual([...section.matchAll(/<a\b[^>]*href="([^"]*)"/g)].map(m => m[1]), [href]);
      const practices = html.match(/<section\b[^>]*aria-labelledby="today-practices-title"[^>]*>[\s\S]*?<\/section>/)?.[0] ?? '';
      assert.deepEqual([...practices.matchAll(/<a\b[^>]*href="([^"]*)"/g)].map(m => m[1]), [
        '/exercises?mode=all&amp;bodyArea=all&amp;purpose=rehab',
        '/exercises?mode=all&amp;bodyArea=all&amp;purpose=strength',
        '/breathing/index.html',
      ]);
      for (const label of zh ? ['復健', '肌力', '呼吸'] : ['Rehab', 'Strength', 'Breathing']) assert(practices.includes(`>${label}</a>`), label);
      assert(!html.includes('href="/logs/new"'));
      assert(!html.includes('href="/session/ankle-circles"'));
    }
    checkHome(render(), zh ? '今日：' : 'Today:', '/?today=preview');
    checkHome(render({ safety: { ...currentSafety, safetyDate: '2000-01-01' } }), zh ? '先做安全確認' : 'Start safety check', '/safety');
    const blocked = { ...currentSafety, blocked: true, redFlags: ['acute-severe-pain'] };
    checkHome(render({ safety: blocked, path: '/?today=preview' }), zh ? '查看安全確認' : 'View safety check', '/safety');
    checkHome(render({ assessment: false, path: '/?today=preview' }), zh ? '確認今天狀況' : 'Check today’s condition', '/assessment');
    checkHome(render({ plan: JSON.stringify(off) }), zh ? '今天休息' : 'Rest day', '/routine#weekly-schedule');
    checkHome(render({ plan: null }), zh ? '尚未設定課表' : 'No saved schedule', '/routine#weekly-schedule');
    checkHome(render({ plan: 'corrupt' }), zh ? '暫時讀不到課表' : 'Schedule unavailable', '/routine#weekly-schedule');
    checkHome(render({ denied: true }), zh ? '暫時讀不到課表' : 'Schedule unavailable', '/routine#weekly-schedule');
    const preview = render({ plan: JSON.stringify(many), path: '/?today=preview' });
    assert(preview.includes('id="today-preview-title"'));
    assert.equal((preview.match(/<li\b/g) ?? []).length, 3);
    assert(preview.includes('href="/exercises?mode=all&amp;bodyArea=all&amp;purpose=strength&amp;group=push"'));
    assert.equal((preview.match(/href="\/logs#records-cycling"/g) ?? []).length, 2);
    assert(!preview.includes('href="/session/'));
    assert.equal(render({ onboarded: false }), '');
  }
  console.log('Today A regression passed: bilingual first-run, safety, unassigned/saved/corrupt schedule, multiple activities, peer practices and storage preservation.');
} finally {
  if (originalWindow === undefined) delete globalThis.window;
  else globalThis.window = originalWindow;
  rmSync(temporary, { recursive: true, force: true });
}
