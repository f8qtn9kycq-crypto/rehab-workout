// Run a local production build at 127.0.0.1:4293.
// PW_PACKAGE=/absolute/path/to/playwright node scripts/ankle-standalone-webp-browser-qa.cjs
// Disposable synthetic contexts only. No actual user storage or production.
const { chromium, webkit } = require(process.env.PW_PACKAGE || 'playwright');
const assert = require('node:assert/strict');
const { launchBrowser, enginesFor } = require('./motion-qa-autoplay-fixture.cjs');
const base = 'http://127.0.0.1:4293';
const png = '/assessment-visuals/ankle-mobility-standalone-stance.png';
const webp = '/assessment-visuals/ankle-mobility-standalone-stance.webp';
const embedded = '/assessment-visuals/ankle-mobility-half-kneeling.webp';
const alt = {
  'zh-TW': '同一人側面半跪朝牆。雙格的後膝都著地，前腳全掌貼地。左圖前膝未碰牆，右圖前膝輕碰牆。',
  en: 'Side view of the same person half-kneeling toward a wall. In both panels, the rear knee is down and the entire front foot is flat. The front knee is away from the wall on the left and touching it gently on the right.',
};
const receipts = [];
(async () => {
  for (const launcher of enginesFor(chromium, webkit)) {
    const engine = launcher.name();
    const browser = await launchBrowser(launcher);
    try {
      for (const width of [320, 375, 390]) {
        for (const language of ['zh-TW', 'en']) {
          for (const mode of ['normal', 'webp404', 'both404']) {
            const context = await browser.newContext({ viewport: { width, height: 780 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
            try {
              const requests = { png: 0, webp: 0 };
              await context.addInitScript(language => {
                localStorage.setItem('rehab.language.v1', language);
                localStorage.setItem('rehab.onboardingSeen.v1', 'true');
              }, language);
              await context.route('**/*', route => {
                const url = new URL(route.request().url());
                if (url.origin !== base) return route.abort();
                if (url.pathname === webp) {
                  requests.webp++;
                  if (mode !== 'normal') return route.fulfill({ status: 404, body: '' });
                }
                if (url.pathname === png) {
                  requests.png++;
                  if (mode === 'both404') return route.fulfill({ status: 404, body: '' });
                }
                return route.continue();
              });
              const page = await context.newPage();
              await page.goto(base + '/ankle-mobility');
              const image = page.locator('#ankle-diagram img:not([data-ankle-endpoint-image])');
              const expected = mode === 'normal' ? webp : png;
              if (mode === 'both404') {
                const missing = page.locator('#ankle-diagram [role=status]').filter({ hasText: language === 'en' ? 'Illustration unavailable.' : '圖解無法載入' });
                await missing.waitFor({ state: 'visible' });
                assert.equal(await image.count(), 0);
                assert(await page.locator('#ankle-diagram a[href="/ankle-mobility#ankle-method"]').isVisible());
              } else {
                await page.waitForFunction(expected => {
                  const image = document.querySelector('#ankle-diagram img:not([data-ankle-endpoint-image])');
                  return image?.complete && image.currentSrc.endsWith(expected) && image.naturalWidth === 1774;
                }, expected);
                assert.equal(await image.count(), 1);
                assert(await image.isVisible());
                assert.equal(await image.getAttribute('src'), expected);
                assert.equal(await image.getAttribute('alt'), alt[language]);
                assert.equal(await image.getAttribute('width'), '1774');
                assert.equal(await image.getAttribute('height'), '887');
              }
              assert.equal(await page.locator('#ankle-diagram [data-ankle-motion-composite]').isVisible(), false);
              assert.equal(requests.webp, 1);
              assert.equal(requests.png, mode === 'normal' ? 0 : 1);
              if (mode !== 'both404') {
                const metrics = await image.evaluate(img => {
                  const r = img.getBoundingClientRect(), parent = img.closest('#ankle-diagram').getBoundingClientRect();
                  const svg = img.closest('figure').querySelector('svg').getBoundingClientRect();
                  return { height: r.height, width: r.width, inside: r.left >= parent.left && r.right <= parent.right,
                    overlay: Math.abs(r.width-svg.width)<1 && Math.abs(r.height-svg.height)<1,
                    pageWidth: document.documentElement.scrollWidth, naturalHeight: img.naturalHeight };
                });
                assert.equal(metrics.naturalHeight, 887);
                assert.ok(metrics.inside && metrics.overlay && metrics.pageWidth <= width + 1);
                assert.ok(Math.abs(metrics.height - metrics.width / 2) < 1);
              }
              // Changing tabs must not restart failed requests or hide the existing safety guard.
              await page.locator('a[href="/ankle-mobility#ankle-check"]').first().click();
              await page.locator('#none-of-above-label').waitFor({ state: 'attached' });
              assert.equal(await page.locator('#ankle-cm-left').count(), 0);
              await page.locator('nav[aria-label] a').nth(1).click();
              await page.locator('nav[aria-label] a').nth(0).click();
              await page.waitForTimeout(350);
              assert.equal(requests.webp, 1);
              assert.equal(requests.png, mode === 'normal' ? 0 : 1);
              // Embedded image remains the original WebP (unchanged outside standalone).
              if (mode === 'normal') {
                await page.evaluate(() => localStorage.setItem('rehab.safetyGate.v1', JSON.stringify({
                  completed: true, blocked: false, redFlags: [], safetyDate: new Date().toLocaleDateString('en-CA'),
                })));
                await page.goto(base + '/assessment?bodyArea=ankle&tool=ankle-mobility#ankle-mobility');
                const img = page.locator('img[src="' + embedded + '"]');
                await img.scrollIntoViewIfNeeded();
                await page.waitForFunction(path => {
                  const i = document.querySelector('img[src="' + path + '"]');
                  return i?.complete && i.naturalWidth === 1774 && i.currentSrc.endsWith(path);
                }, embedded);
                assert.equal(await img.getAttribute('alt'), alt[language]);
              }
              const receipt = {engine,width,language,mode,requests};
              receipts.push(receipt);
              console.log('PASS', JSON.stringify(receipt));
            } finally { await context.close(); }
          }
        }
      }
    } finally { await browser.close(); }
  }
  console.log('ALL PASS', receipts.length);
})().catch(error => {console.error(error);process.exitCode=1;});
