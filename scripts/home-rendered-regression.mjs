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
import OnboardingFlow from '../src/components/OnboardingFlow';
export function render(path = '/', onboardingView = false) {
  return renderToStaticMarkup(<MemoryRouter initialEntries={[path]}><I18nProvider>{onboardingView ? <OnboardingFlow /> : <HomePage />}</I18nProvider></MemoryRouter>);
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
    function render({ plan = JSON.stringify(one), safety = currentSafety, assessment = true, onboarded = true, path = '/', denied = false, onboardingView = false } = {}) {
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
      const html = app.render(path, onboardingView);
      assert.equal(JSON.stringify([...values]), before);
      return html;
    }
    function checkHome(html, title, href) {
      const section = html.match(/<section\b[^>]*aria-labelledby="home-next-action-title"[^>]*>[\s\S]*?<\/section>/)?.[0] ?? '';
      assert(section.includes(title), title);
      assert.deepEqual([...section.matchAll(/<a\b[^>]*href="([^"]*)"/g)].map(m => m[1]), [href]);
      const practices = html.match(/<section\b[^>]*aria-labelledby="today-practices-title"[^>]*>[\s\S]*?<\/section>/)?.[0] ?? '';
      assert.deepEqual([...practices.matchAll(/<a\b[^>]*href="([^"]*)"/g)].map(m => m[1]), [
        '/breathing/index.html',
        '/exercises?mode=all&amp;bodyArea=all&amp;purpose=rehab',
        '/exercises?mode=all&amp;bodyArea=all&amp;purpose=strength',
        '/logs/body-response',
      ]);
      for (const label of zh ? ['復健', '肌力', '呼吸'] : ['Rehab', 'Strength', 'Breathing']) assert(practices.includes(`>${label}</a>`), label);
      const soreness = practices.match(/<a\b[^>]*href="\/logs\/body-response"[^>]*>([\s\S]*?)<\/a>/)?.[1] ?? '';
      assert(soreness.includes(zh ? '>記一下哪裡痠痛</span>' : '>Log where it feels sore</span>'));
      assert.equal((soreness.match(/aria-hidden="true"/g) ?? []).length, 2);
      assert(!html.includes('href="/logs/new"'));
      assert(!html.includes('href="/session/ankle-circles"'));
    }
    checkHome(render(), zh ? '查看今日安排' : 'View today’s plan', '/?today=plan');
    const home = render();
    const firstUse = render({ onboarded: false, path: '/onboarding', onboardingView: true });
    const sorenessRow = html => [...html.matchAll(/<a\b[^>]*href="\/logs\/body-response"[^>]*>[\s\S]*?<\/a>/g)].map(match => match[0]);
    assert.equal(sorenessRow(home).length, 1, 'Home has exactly one soreness row');
    assert.deepEqual(sorenessRow(firstUse), sorenessRow(home), 'first-use and Home must render exactly the same soreness row');
    const firstPractice = firstUse.match(/<section\b[^>]*aria-labelledby="onboarding-practice-options"[^>]*>[\s\S]*?<\/section>/)?.[0] ?? '';
    assert.deepEqual([...firstPractice.matchAll(/<a\b[^>]*href="([^"]*)"/g)].map(m => m[1]), [
      '/breathing/index.html', '/exercises?mode=all&amp;bodyArea=all&amp;purpose=rehab',
      '/exercises?mode=all&amp;bodyArea=all&amp;purpose=strength', '/logs/body-response',
    ]);
    assert(!firstUse.includes('class="group space-y-4"'));

    const homeSummaries = [...render().matchAll(/<details\s[^>]*class="group(?: |")[^>]*><summary\b[^>]*>([\s\S]*?)<\/summary>/g)];
    assert.equal(homeSummaries.length, 2);
    const expectedSummaries = zh ? ['計畫與進度', '活動與週安排'] : ['Plans &amp; progress', 'Activity &amp; weekly schedule'];
    homeSummaries.forEach(([, summary], index) => {
      assert(summary.includes(`>${expectedSummaries[index]}</span>`));
      assert.equal((summary.match(/aria-hidden="true"/g) ?? []).length, 2);
    });
    const stale = { ...currentSafety, safetyDate: '2000-01-01' };
    checkHome(render({ safety: stale, path: '/?today=preview' }), zh ? '先做安全確認' : 'Start safety check', '/safety');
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
    const noSafety = { completed: false, blocked: false, redFlags: [] };
    for (const safety of [noSafety, stale, currentSafety, blocked]) {
      for (const assessment of [true, false]) {
        const home = render({ safety, assessment });
        checkHome(home, zh ? '查看今日安排' : 'View today’s plan', '/?today=plan');
        const plan = render({ plan: JSON.stringify(many), safety, assessment, path: '/?today=plan' });
        const section = plan.match(/<section\b[^>]*aria-labelledby="today-plan-title"[^>]*>[\s\S]*?<\/section>/)?.[0] ?? '';
        const destinations = [...section.matchAll(/<a\b[^>]*href="([^"]*)"/g)].map(m => m[1]);
        assert.deepEqual(destinations, [
          '/exercises?mode=all&amp;bodyArea=all&amp;purpose=strength&amp;group=push',
          '/logs#records-cycling', '/logs#records-cycling', ...(assessment ? [] : ['/assessment']), '/',
        ]);
        assert(section.includes(zh ? '安全確認' : 'safety check'));
        if (safety === blocked) assert(section.includes(zh ? '安全確認未通過' : 'The safety check did not pass'));
        assert(!plan.includes('href="/session/'));
      }
    }
    checkHome(render({ plan: JSON.stringify(off), path: '/?today=plan' }), zh ? '今天休息' : 'Rest day', '/routine#weekly-schedule');
    checkHome(render({ plan: null, path: '/?today=plan' }), zh ? '尚未設定課表' : 'No saved schedule', '/routine#weekly-schedule');
    checkHome(render({ plan: 'corrupt', path: '/?today=plan' }), zh ? '暫時讀不到課表' : 'Schedule unavailable', '/routine#weekly-schedule');
    assert.equal(render({ onboarded: false }), '');
    assert.equal(render({ onboarded: false, path: '/?today=plan' }), '');
  }
  console.log('Today plan regression passed: read-only states, exact browse destinations, legacy guarded preview, no storage writes and first-run protection.');
} finally {
  if (originalWindow === undefined) delete globalThis.window;
  else globalThis.window = originalWindow;
  rmSync(temporary, { recursive: true, force: true });
}
