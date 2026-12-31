const { chromium, webkit } = require(process.env.PW_PACKAGE || 'playwright');
const { enginesFor, launchBrowser } = require('./motion-qa-autoplay-fixture.cjs');
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const root = process.env.QA_DIST || path.join(__dirname, '../dist');
const contentTypes = { '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = createServer((request, response) => {
  const pathname = new URL(request.url, 'http://localhost').pathname;
  try {
    response.setHeader('Content-Type', contentTypes[path.extname(pathname)] || 'text/html');
    response.end(fs.readFileSync(path.join(root, path.extname(pathname) ? pathname : 'index.html')));
  } catch {
    response.writeHead(404);
    response.end();
  }
});

async function runProfile(browser, origin, width, locale, kind) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, locale, serviceWorkers: 'block' });
  let blockWorker = kind === 'worker404';
  try {
    await context.addInitScript(({ origin, locale }) => {
      if (location.origin !== origin) return;
      localStorage.setItem('rehab.language.v1', locale);
      localStorage.setItem('rehab.onboardingSeen.v1', 'true');
      const draw = CanvasRenderingContext2D.prototype.putImageData;
      window.__alphabetDraws = [];
      CanvasRenderingContext2D.prototype.putImageData = function (...args) {
        const result = draw.apply(this, args);
        if (this.canvas.closest('[data-ankle-alphabet-path]') && args[0]?.width === 505 && args[0]?.height === 610) {
          window.__alphabetDraws.push(performance.now());
        }
        return result;
      };
      // Use the actual visibilitychange listener; this is a synthetic visibility
      // transition, not a claim of native OS tab switching.
      let hidden = false;
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
      window.__setAlphabetHidden = value => {
        hidden = value;
        document.dispatchEvent(new Event('visibilitychange'));
      };
    }, { origin, locale });
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (blockWorker && url.pathname.includes('ankleProjectedPathPreparation.worker')) return route.fulfill({ status: 404, body: 'missing' });
      return route.continue();
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin + '/exercise/ankle-alphabet');
    const scope = page.locator('[data-ankle-alphabet-path]');
    const motion = scope.locator('[data-exercise-motion]');
    const select = scope.locator('select');
    const canvas = motion.locator('canvas');
    const figure = motion.locator('[data-motion-figure]');
    const control = page.locator('[data-motion-page-control]');
    await select.waitFor();
    assert.deepEqual(await select.locator('option').evaluateAll(options => options.map(option => option.value)), [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']);
    assert.equal(await select.inputValue(), 'A');
    await figure.scrollIntoViewIfNeeded();
    const baseline = await page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
    const state = () => motion.getAttribute('data-motion-state');
    const wait = expected => page.waitForFunction(expected =>
      document.querySelector('[data-ankle-alphabet-path] [data-exercise-motion]')?.dataset.motionState === expected,
      expected, { timeout: 18000 });
    const drawCount = () => page.evaluate(() => window.__alphabetDraws.length);

    if (kind === 'worker404') {
      await wait('failed');
      assert.equal(await drawCount(), 0);
      blockWorker = false;
    } else {
      await wait('playing');
      await page.waitForFunction(() => window.__alphabetDraws.length >= 4);
      if (kind === 'scroll') {
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      } else {
        await page.evaluate(() => window.__setAlphabetHidden(true));
      }
      await wait('fallback');
      assert(!(await canvas.isVisible()));
      if (kind === 'hidden') await page.evaluate(() => window.__setAlphabetHidden(false));
    }
    await figure.scrollIntoViewIfNeeded();
    const priorDraws = await drawCount();
    await page.waitForTimeout(400);
    assert.equal(await drawCount(), priorDraws, 'no implicit replay after interruption');
    assert.equal(await state(), kind === 'worker404' ? 'failed' : 'fallback');
    assert(await motion.locator('picture img').isVisible(), 'original image remains visible');
    assert(await select.isEnabled(), 'selection must stay available after a recoverable interruption');
    await select.focus();
    assert(await select.evaluate(element => element === document.activeElement));
    const nextLetter = locale === 'en' ? 'Z' : 'B';
    await select.selectOption(nextLetter);
    await wait('playing');
    await wait('held');
    assert(await canvas.isVisible());
    assert.equal(await select.inputValue(), nextLetter);
    const after = await page.evaluate(() => window.__alphabetDraws.slice());
    assert.equal(after.length - priorDraws, 71, 'new letter completes all frames exactly once');
    assert(after.at(-1) - after[priorDraws] >= 6900 && after.at(-1) - after[priorDraws] < 8000);
    await page.waitForTimeout(300);
    assert.equal(await drawCount(), after.length, 'held letter must not implicitly replay or advance');
    assert.equal(await select.inputValue(), nextLetter);
    assert(await select.isEnabled(), 'held letter remains selectable');

    // No retry exception may bypass the reduced-motion or global-stop state.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await wait('reduced');
    await page.waitForFunction(() => document.querySelector('[data-ankle-alphabet-path] select')?.disabled);
    assert(!(await canvas.isVisible()));
    assert.equal(await control.getAttribute('aria-checked'), 'false');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await control.click();
    await wait('paused');
    await page.waitForFunction(() => document.querySelector('[data-ankle-alphabet-path] select')?.disabled);
    assert(!(await canvas.isVisible()));
    assert.equal(await control.getAttribute('aria-checked'), 'false');
    assert.equal(await drawCount(), after.length);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.equal(await page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort())), baseline);
    assert.deepEqual(errors, []);
    return { width, locale, kind, priorDraws, recoveryDraws: after.length - priorDraws, elapsed: Math.round(after.at(-1) - after[priorDraws]), finalLetter: nextLetter };
  } finally {
    await context.close();
  }
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  try {
    for (const engine of enginesFor(chromium, webkit)) {
      const browser = await launchBrowser(engine);
      try {
        const widths = process.env.QA_SMOKE ? [320] : [320, 375, 390];
        const locales = process.env.QA_SMOKE ? ['zh-TW'] : ['zh-TW', 'en'];
        for (const width of widths) for (const locale of locales) for (const kind of ['scroll', 'hidden', 'worker404']) {
          if (process.env.QA_KIND && kind !== process.env.QA_KIND) continue;
          const row = await runProfile(browser, origin, width, locale, kind);
          console.log(JSON.stringify({ engine: engine.name(), version: browser.version(), ...row }));
        }
      } finally { await browser.close(); }
    }
  } finally { server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
