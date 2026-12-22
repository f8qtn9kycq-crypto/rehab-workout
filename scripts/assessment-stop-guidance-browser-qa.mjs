import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium, webkit } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const base = process.env.REHAB_QA_URL || 'http://127.0.0.1:4188';
const repro = process.env.REHAB_REPRO_MISSING_ALERT === '1';
let cases = 0;
for (const engine of repro ? [chromium] : [chromium, webkit]) {
  const browser = await engine.launch();
  try {
    for (const width of repro ? [375] : [320, 375]) for (const locale of repro ? ['zh-TW'] : ['zh-TW', 'en']) {
      const context = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: true });
      try {
        const page = await context.newPage();
        await page.addInitScript(locale => {
          localStorage.setItem('rehab.language.v1', locale);
          localStorage.setItem('rehab.onboardingSeen.v1', 'true');
          localStorage.setItem('rehab.safetyGate.v1', JSON.stringify({
            completed: true, blocked: false, redFlags: [], safetyDate: new Date().toLocaleDateString('en-CA'),
          }));
        }, locale);
        for (const area of repro ? ['core'] : ['core', 'calf']) for (const pain of repro ? [6] : [0, 5, 6, 10]) {
          await page.goto(base + '/assessment?bodyArea=' + area);
          const painSlider = page.getByRole('slider').first();
          await painSlider.press('Home');
          for (let i = 0; i < pain; i++) await painSlider.press('ArrowRight');
          await page.getByRole('button', { name: /繼續.*設定|continue.*settings/i }).click();
          const guidance = page.getByRole('alert').filter({ hasText: /停止訓練|stop training/i });
          const expected = Number(!repro && pain >= 6);
          assert.equal(await guidance.count(), expected, [engine.name(), width, locale, area, pain, 'before save'].join(' '));
          const before = new URL(page.url()).pathname;
          await page.getByRole('button', { name: /只儲存|僅儲存|儲存評估|save assessment|save only/i }).click();
          assert.equal(await guidance.count(), expected, 'guidance after save');
          assert.equal(new URL(page.url()).pathname, before, 'save must not navigate');
          const stored = await page.evaluate(area => JSON.parse(localStorage.getItem('rehab.assessment.' + area + '.v1')), area);
          assert.equal(stored?.pain, pain, 'save-only path stores selected pain');
          assert.equal(stored?.bodyArea, area);
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
          cases++;
        }
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}
console.log(repro ? 'Reproduced missing warning on the original revision' : `Passed ${cases} stop-training guidance / save-only checks`);
