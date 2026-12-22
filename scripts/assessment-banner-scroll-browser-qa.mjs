import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium, webkit } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const base = process.env.REHAB_QA_URL || 'http://127.0.0.1:4188';
const origin = new URL(base).origin;
const scenes = {
  none: { legacyPain: 5, extendedPain: 5 },
  'current-only': { legacyPain: 5, extendedPain: 6 },
  'saved-high-new-low': { legacyPain: 6, extendedPain: 5 },
  'both-high': { legacyPain: 6, extendedPain: 6 },
};
let cases = 0;
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch();
  try {
    for (const viewport of [{ width: 320, height: 844 }, { width: 375, height: 844 }, { width: 1024, height: 844 }]) {
      const mobile = viewport.width < 769;
      for (const locale of ['zh-TW', 'en']) for (const scale of mobile ? [100, 125] : [100]) {
        for (const [scene, fixture] of Object.entries(scenes)) {
          const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile });
          try {
            const page = await context.newPage();
            await page.route('**/*', route => (
              new URL(route.request().url()).origin === origin ? route.continue() : route.abort()
            ));
            await page.addInitScript(({ locale, fixture }) => {
              localStorage.setItem('rehab.language.v1', locale);
              localStorage.setItem('rehab.onboardingSeen.v1', 'true');
              localStorage.setItem('rehab.assessment.v1', JSON.stringify({
                bodyArea: 'shoulder', pain: fixture.legacyPain, mode: 'standard', completedAt: '2026-12-16T12:00:00.000Z',
              }));
              localStorage.setItem('rehab.assessment.core.v1', JSON.stringify({
                bodyArea: 'core', pain: fixture.extendedPain, completedAt: '2026-12-18T12:00:00.000Z',
                confidence: 3, functionalBaseline: 5, equipment: ['chair'], sessionLength: 5,
              }));
            }, { locale, fixture });
            for (const [url, shouldShow] of [
              ['/exercises', scene !== 'none'],
              ['/exercises?mode=recommended', scene !== 'none'],
              ['/shoulder-neck', fixture.legacyPain >= 6],
            ]) {
              await page.goto(base + url);
              await page.locator('#main-content h1').waitFor();
              if (scale !== 100) await page.addStyleTag({ content: `html { font-size: ${scale}% !important; }` });
              const tag = [engine.name(), viewport.width, locale, scale, scene, url].join(' / ');
              const alert = page.getByRole('alert');
              assert.equal(await alert.count(), Number(shouldShow), tag + ' one or no alert');
              const wrap = page.locator('#main-content > .page');
              const scoped = url === '/exercises' && shouldShow;
              assert.equal(await wrap.evaluate(el => el.classList.contains('exercise-topic-page-with-alert')), scoped, tag);
              assert.equal(await page.evaluate(() => window.scrollY), 0, tag + ' no automatic scroll');
              assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width, tag + ' no horizontal overflow');
              if (mobile && url === '/exercises' && !shouldShow) {
                assert.equal(await wrap.evaluate(el => getComputedStyle(el).paddingBottom), '0px', tag + ' unused space stays unchanged');
              }
              if (!mobile) {
                assert.equal(await wrap.evaluate(el => getComputedStyle(el).paddingBottom), '48px', tag + ' desktop unchanged');
              }
              if (mobile && shouldShow) {
                const bounds = await alert.evaluate(async el => {
                  // A reader can scroll naturally; check reachability, not artificial focus or scrollIntoView alignment.
                  const nav = document.querySelector('nav.mobile-bottom-nav');
                  const gap = el.getBoundingClientRect().bottom - nav.getBoundingClientRect().top;
                  if (gap > 0) window.scrollBy({ top: gap + 8, behavior: 'instant' });
                  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
                  return { bottom: el.getBoundingClientRect().bottom, navTop: nav.getBoundingClientRect().top };
                });
                assert(bounds.bottom <= bounds.navTop + 1, tag + ' full alert scrolls above fixed nav: ' + JSON.stringify(bounds));
              }
              cases++;
            }
          } finally { await context.close(); }
        }
      }
    }
  } finally { await browser.close(); }
}
console.log(`Passed ${cases} assessment alert scroll/scope checks (phone, enlarged text, and desktop).`);
