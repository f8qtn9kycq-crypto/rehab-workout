// Actual mounted alphabet, normal and synthetic delayed browser callbacks.
// Every visible canvas phase is fingerprinted against its authored sequence.
const { chromium, webkit } = require(process.env.PW_PACKAGE || 'playwright');
const { enginesFor, launchBrowser } = require('./motion-qa-autoplay-fixture.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const root = process.env.QA_DIST || path.join(__dirname, '../dist');
const modulePath = '/assets/' + fs.readdirSync(path.join(root, 'assets')).find(file => /^ankleAlphabetPreparedRenderer-.*\.js$/.test(file));
const mime = { '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => {
  const p = new URL(q.url, 'http://localhost').pathname;
  if (p === '/__alphabet_reference') { r.setHeader('Content-Type', 'text/html'); return r.end('<!doctype html><title>Alphabet reference</title>'); }
  try { r.setHeader('Content-Type', mime[path.extname(p)] || 'text/html'); r.end(fs.readFileSync(path.join(root, path.extname(p) ? p : 'index.html'))); }
  catch { r.writeHead(404); r.end(); }
});

async function expectedPhases(browser, origin) {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const page = await context.newPage();
    await page.goto(origin + '/__alphabet_reference');
    return await page.evaluate(async modulePath => {
      const { createAnkleAlphabetPreparedRenderer } = await import(modulePath);
      const image = new Image();
      image.src = '/exercise-visuals/detail/ankle-alphabet/breathing-style-v2.webp';
      await image.decode();
      const canvas = document.createElement('canvas'); canvas.width = 505; canvas.height = 610;
      const ctx = canvas.getContext('2d');
      const ctrl = new AbortController();
      const put = ctx.putImageData.bind(ctx);
      let current = [];
      const fingerprint = (pixels, x, y) => {
        const words = new Uint32Array(pixels.data.buffer, pixels.data.byteOffset, pixels.data.byteLength / 4);
        let hash = 2166136261;
        for (let i = 0; i < words.length; i++) hash = Math.imul(hash ^ words[i], 16777619);
        return [pixels.width, pixels.height, x, y, hash >>> 0].join(':');
      };
      ctx.putImageData = (pixels, x, y, ...args) => { current.push(fingerprint(pixels, x, y)); return put(pixels, x, y, ...args); };
      try {
        const renderer = await createAnkleAlphabetPreparedRenderer(canvas, image, 'A', ctrl.signal);
        const frames = [];
        for (let i = 0; i < 71; i++) { current = []; renderer.draw(i); frames.push(current.join('|')); }
        return frames;
      } finally { ctrl.abort(); }
    }, modulePath);
  } finally { await context.close(); }
}

function init({ origin, surface, kind }) {
  if (location.origin !== origin) return;
  localStorage.setItem('rehab.language.v1', 'en');
  localStorage.setItem('rehab.onboardingSeen.v1', 'true');
  const trace = window.__alphabetDelivery = { phases: [], states: [], attempted: 0, timerCallbacks: 0, rafCallbacks: 0, timerCancelled: 0, rafCancelled: 0, maxActiveTimers: 0, maxActiveRafs: 0 };
  const now = () => performance.now();
  const motion = () => surface === 'detail' ? document.querySelector('[data-ankle-alphabet-path] [data-exercise-motion]')
    : [...document.querySelectorAll('article')].find(article => article.querySelector('a[href^="/exercise/ankle-alphabet?"]'))?.querySelector('[data-exercise-motion]');
  const live = () => trace.phases.length > 0 && ['loading', 'playing'].includes(motion()?.dataset.motionState);
  let wakeSource = 'initial';
  const activeTimers = new Set(), activeRafs = new Map();
  let alphabetRaf, syntheticId = -1;
  const set = window.setTimeout.bind(window), clear = window.clearTimeout.bind(window);
  const interval = window.setInterval.bind(window);
  const raf = window.requestAnimationFrame.bind(window), cancel = window.cancelAnimationFrame.bind(window);
  window.setTimeout = (callback, delay, ...args) => {
    if (!(live() && delay > 0 && delay <= 100)) return set(callback, delay, ...args);
    const actualDelay = kind === 'severe' ? 150 : kind === 'hard-timer125' ? 125 : kind === 'timer125' && delay >= 90 ? 125 : delay;
    const id = set(() => {
      activeTimers.delete(id); trace.timerCallbacks++; wakeSource = 'timer';
      try { callback(...args); } finally { wakeSource = 'initial'; }
    }, actualDelay);
    activeTimers.add(id); trace.maxActiveTimers = Math.max(trace.maxActiveTimers, activeTimers.size);
    return id;
  };
  window.clearTimeout = id => { if (activeTimers.delete(id)) trace.timerCancelled++; clear(id); };
  window.setInterval = (callback, delay, ...args) => delay === 100 && ['timer125', 'hard-timer125', 'severe'].includes(kind)
    ? interval(callback, kind === 'severe' ? 150 : 125, ...args) : interval(callback, delay, ...args);
  window.requestAnimationFrame = callback => {
    if (live() && !alphabetRaf) alphabetRaf = callback;
    if (callback !== alphabetRaf) return raf(callback);
    const delayed = kind === 'severe' || kind === 'raf150';
    const id = delayed ? syntheticId-- : null;
    let handle;
    const invoke = time => {
      activeRafs.delete(delayed ? id : handle); trace.rafCallbacks++; wakeSource = 'raf';
      try { callback(time); } finally { wakeSource = 'initial'; }
    };
    handle = delayed ? set(() => invoke(now()), 150) : raf(invoke);
    activeRafs.set(delayed ? id : handle, { delayed, handle });
    trace.maxActiveRafs = Math.max(trace.maxActiveRafs, activeRafs.size);
    return delayed ? id : handle;
  };
  window.cancelAnimationFrame = id => {
    const info = activeRafs.get(id);
    if (!info) return cancel(id);
    activeRafs.delete(id); trace.rafCancelled++;
    if (info.delayed) clear(info.handle); else cancel(info.handle);
  };
  window.__alphabetActiveWakes = () => ({ timers: activeTimers.size, rafs: activeRafs.size });
  if (kind === 'hidden') {
    let hidden = false;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    window.__hideAlphabet = () => { hidden = true; document.dispatchEvent(new Event('visibilitychange')); };
  }
  const fingerprint = (pixels, x, y) => {
    const words = new Uint32Array(pixels.data.buffer, pixels.data.byteOffset, pixels.data.byteLength / 4);
    let hash = 2166136261;
    for (let i = 0; i < words.length; i++) hash = Math.imul(hash ^ words[i], 16777619);
    return [pixels.width, pixels.height, x, y, hash >>> 0].join(':');
  };
  const put = CanvasRenderingContext2D.prototype.putImageData;
  CanvasRenderingContext2D.prototype.putImageData = function (pixels, x, y, ...args) {
    if (!this.canvas.isConnected || this.canvas.closest('[data-exercise-motion]') !== motion()) return put.call(this, pixels, x, y, ...args);
    const base = pixels.width === 505 && pixels.height === 610 && x === 0 && y === 0;
    if (base) {
      trace.attempted++;
      if (kind === 'draw-error' && trace.attempted === 8) throw new Error('Synthetic visible alphabet draw error');
      trace.phases.push({ start: now(), end: null, calls: [], wake: wakeSource });
    }
    const phase = trace.phases.at(-1);
    if (phase) phase.calls.push(fingerprint(pixels, x, y));
    const result = put.call(this, pixels, x, y, ...args);
    if (phase) phase.end = now();
    return result;
  };
  new MutationObserver(() => {
    const m = motion(), state = m?.dataset.motionState;
    if (state && state !== trace.states.at(-1)?.state) trace.states.push({ state, when: now(), hidden: document.hidden });
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-motion-state'] });
}

async function run(browser, origin, surface, kind, references, repetition) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'en', serviceWorkers: 'block' });
  try {
    await context.addInitScript(init, { origin, surface, kind });
    await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const page = await context.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const url = surface === 'detail' ? '/exercise/ankle-alphabet' : '/exercises?mode=all&bodyArea=all&view=search&q=' + encodeURIComponent('Seated ankle alphabet');
    await page.goto(origin + url);
    const scope = surface === 'detail' ? page.locator('[data-ankle-alphabet-path]') : page.locator('article').filter({ has: page.locator('a[href^="/exercise/ankle-alphabet?"]') });
    const motion = scope.locator('[data-exercise-motion]'), figure = motion.locator('[data-motion-figure]');
    await figure.waitFor(); await figure.scrollIntoViewIfNeeded();
    const baselineStorage = await page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
    const wait = states => page.waitForFunction(({ states, surface }) => {
      const m = surface === 'detail' ? document.querySelector('[data-ankle-alphabet-path] [data-exercise-motion]') : [...document.querySelectorAll('article')].find(article => article.querySelector('a[href^="/exercise/ankle-alphabet?"]'))?.querySelector('[data-exercise-motion]');
      return states.includes(m?.dataset.motionState);
    }, { states, surface }, { timeout: 18000 });
    await wait(['playing']);
    if (['stop', 'hidden', 'reduced', 'offscreen', 'pagehide', 'unmount', 'stall'].includes(kind)) {
      await page.waitForFunction(() => window.__alphabetDelivery.phases.length >= 5);
      if (kind === 'stop') await page.locator('[data-motion-page-control]').click();
      if (kind === 'hidden') await page.evaluate(() => window.__hideAlphabet());
      if (kind === 'reduced') await page.emulateMedia({ reducedMotion: 'reduce' });
      if (kind === 'pagehide') await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
      if (kind === 'offscreen') {
        // A filtered catalogue may have only one short card; add synthetic
        // document length solely to exercise its real scroll/visibility path.
        await page.evaluate(() => { const spacer = document.createElement('div'); spacer.style.height = '200vh'; document.body.append(spacer); window.scrollTo(0, document.documentElement.scrollHeight); });
      }
      if (kind === 'unmount') {
        await page.locator('a[href="/"]:visible').first().click({ timeout: 5000 });
        await page.waitForURL(origin + '/');
        await motion.waitFor({ state: 'detached', timeout: 5000 });
        assert.equal(await motion.count(), 0);
      }
      if (kind === 'stall') await page.evaluate(() => { const until = performance.now() + 2300; while (performance.now() < until) { /* controlled synthetic main-thread stall */ } });
    }
    if (kind !== 'unmount') await wait(['held', 'failed', 'fallback', 'paused', 'reduced']);
    const observed = kind === 'unmount' ? 'unmounted' : await motion.getAttribute('data-motion-state');
    const before = await page.evaluate(() => window.__alphabetDelivery.phases.length);
    await page.waitForTimeout(300);
    const q = await page.evaluate(() => ({ ...window.__alphabetDelivery, active: window.__alphabetActiveWakes() }));
    const phases = q.phases;
    const gaps = phases.slice(1).map((phase, index) => phase.start - phases[index].end);
    const duration = phases.at(-1).end - phases[0].end;
    const elapsed = Math.round(duration * 100) / 100;
    const minGap = gaps.length ? Math.min(...gaps) : null;
    const maxGap = gaps.length ? Math.max(...gaps) : null;
    const expected = ['normal', 'timer125', 'raf150'].includes(kind) ? 'held'
      : kind === 'stop' ? 'paused' : kind === 'reduced' ? 'reduced'
      : ['hidden', 'offscreen', 'pagehide'].includes(kind) ? 'fallback' : kind === 'unmount' ? 'unmounted' : 'failed';
    const result = { engine: browser.browserType().name(), surface, kind, repetition, observed, expected, phaseCount: phases.length,
      elapsed, minGap, maxGap, active: q.active, maxActiveTimers: q.maxActiveTimers, maxActiveRafs: q.maxActiveRafs,
      timerCancelled: q.timerCancelled, rafCancelled: q.rafCancelled, timerWins: phases.filter(phase => phase.wake === 'timer').length,
      rafWins: phases.filter(phase => phase.wake === 'raf').length, attempted: q.attempted };
    console.log(JSON.stringify(result));
    if (kind === 'hard-timer125') assert(['held', 'failed'].includes(observed));
    else assert.equal(observed, expected, 'bounded visible alphabet delivery');
    assert.deepEqual(phases.map(phase => phase.calls.join('|')), references.slice(0, phases.length), 'every drawn phase is the exact authored prefix');
    assert(gaps.every(gap => gap >= 100 - 0.001), 'no phase drawn earlier than 100ms after prior completed draw');
    assert.equal(phases.length, before, 'no further draw after terminal state');
    assert(q.maxActiveTimers <= 1 && q.maxActiveRafs <= 1, 'at most one timer and one RAF pending');
    assert.deepEqual(q.active, { timers: 0, rafs: 0 });
    if (observed === 'held') {
      assert.equal(phases.length, 71); assert(duration >= 7000 && duration < 8000, 'actual last completed frame must precede deadline');
      if (kind === 'timer125') assert(duration <= 7800 && q.rafCallbacks > 0, 'moderate timer-only drift must retain 200ms deadline margin');
      if (kind === 'raf150') assert(result.timerWins > 0);
      assert(await motion.locator('canvas').isVisible());
    } else if (kind !== 'unmount') {
      assert(phases.length < 71 || duration >= 8000, 'never claim a late final draw as held');
      assert(!(await motion.locator('canvas').isVisible()));
      assert(await motion.locator('picture img').isVisible());
    }
    if (kind !== 'unmount') assert.equal(await page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort())), baselineStorage);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  try {
    await Promise.all(enginesFor(chromium, webkit).map(async engine => {
      const browser = await launchBrowser(engine);
      try {
        const reference = await expectedPhases(browser, origin);
        assert.equal(reference.length, 71);
        for (const kind of (process.env.QA_CASE || 'normal,timer125,raf150,severe,hard-timer125,stop,hidden,reduced,offscreen,pagehide,unmount,draw-error,stall').split(',')) {
          const surfaces = ['raf150', 'stall', 'hard-timer125'].includes(kind) ? ['detail'] : ['detail', 'catalog'];
          for (const surface of surfaces) for (let repetition = 1; repetition <= (kind === 'timer125' ? Number(process.env.QA_REPEAT || 2) : 1); repetition++) {
            await run(browser, origin, surface, kind, reference, repetition);
          }
        }
      } finally { await browser.close(); }
    }));
  } finally { server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
