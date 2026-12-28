// Mounted preparation responsiveness and cancellation regression. Delays are
// synthetic browser timer/message delivery, not physical-device measurements.
const { chromium, webkit } = require(process.env.PW_PACKAGE || 'playwright');
const { enginesFor, launchBrowser } = require('./motion-qa-autoplay-fixture.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createServer } = require('node:http');
const root = process.env.QA_DIST || path.join(__dirname, '../dist');
const mime = { '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = createServer((q, r) => {
  const pathname = new URL(q.url, 'http://localhost').pathname;
  try {
    r.setHeader('Content-Type', mime[path.extname(pathname)] || 'text/html');
    r.end(fs.readFileSync(path.join(root, path.extname(pathname) ? pathname : 'index.html')));
  } catch { r.writeHead(404); r.end(); }
});

function init({ origin, kind }) {
  if (location.origin !== origin) return;
  localStorage.setItem('rehab.language.v1', 'en');
  localStorage.setItem('rehab.onboardingSeen.v1', 'true');
  const trace = window.__alphabetPrep = { states: [], frames: [], slices: [], channels: [], zeroTimers: 0, fallbackTimers: 0, fallbackCancelled: 0, raf: [], longTasks: [], draws: [], worker: [] };
  const now = () => performance.now();
  const actualSet = window.setTimeout.bind(window);
  const actualClear = window.clearTimeout.bind(window);
  const trackedTimers = new Set();
  const fallback = kind === 'fallback' || kind === 'fallback-abort';
  window.setTimeout = (callback, delay, ...args) => {
    if (delay !== 0) return actualSet(callback, delay, ...args);
    trace.zeroTimers++;
    const prepared = fallback && trace.frames.length > 0 && /ankleAlphabetPreparedRenderer/.test(new Error().stack || '');
    const clamped = kind === 'clamp' ? 125 : kind === 'fallback-abort' && prepared ? 250 : 0;
    if (!prepared) return actualSet(callback, clamped, ...args);
    trace.fallbackTimers++;
    const handle = actualSet(() => { trackedTimers.delete(handle); callback(...args); }, clamped);
    trackedTimers.add(handle);
    return handle;
  };
  window.clearTimeout = handle => {
    if (trackedTimers.delete(handle)) trace.fallbackCancelled++;
    actualClear(handle);
  };
  if (fallback) Object.defineProperty(window, 'MessageChannel', { configurable: true, writable: true, value: undefined });
  else {
    const NativeChannel = MessageChannel;
    window.MessageChannel = function () {
      const channel = new NativeChannel();
      if (!/ankleAlphabetPreparedRenderer/.test(new Error().stack || '')) return channel;
      const record = { posts: 0, closes: 0, delayed: 0 };
      trace.channels.push(record);
      let lastFrame = trace.frames.length;
      const pending = new Set();
      const send = channel.port2.postMessage.bind(channel.port2);
      channel.port2.postMessage = (...args) => {
        const frames = trace.frames.slice(lastFrame);
        trace.slices.push({ count: frames.length, duration: now() - frames[0]?.start });
        lastFrame = trace.frames.length;
        record.posts++;
        if (['stop', 'reduced', 'offscreen'].includes(kind)) {
          // Make the cancellation window deterministic without changing the
          // app's frame calculation, actual visibility check or stop control.
          const id = actualSet(() => { pending.delete(id); send(...args); }, 35);
          pending.add(id);
          record.delayed++;
        } else send(...args);
      };
      for (const port of [channel.port1, channel.port2]) {
        const close = port.close.bind(port);
        port.close = () => { record.closes++; for (const id of pending) actualClear(id); pending.clear(); close(); };
      }
      return channel;
    };
    window.MessageChannel.prototype = NativeChannel.prototype;
  }

  const frameByCanvas = new WeakMap();
  const clearRect = CanvasRenderingContext2D.prototype.clearRect;
  const read = CanvasRenderingContext2D.prototype.getImageData;
  const write = CanvasRenderingContext2D.prototype.putImageData;
  CanvasRenderingContext2D.prototype.clearRect = function (...args) {
    if (!this.canvas.isConnected && this.canvas.width === 505 && this.canvas.height === 610 && args.join(',') === '0,0,505,610') {
      const frame = { start: now(), end: null };
      frameByCanvas.set(this.canvas, frame);
      trace.frames.push(frame);
    }
    return clearRect.apply(this, args);
  };
  CanvasRenderingContext2D.prototype.getImageData = function (...args) {
    const frame = frameByCanvas.get(this.canvas);
    if (frame && kind === 'renderer-error' && trace.frames.length === 4 && args.join(',') === '0,0,505,610') throw new Error('Synthetic alphabet raster error');
    const result = read.apply(this, args);
    if (frame) frame.end = now();
    return result;
  };
  CanvasRenderingContext2D.prototype.putImageData = function (...args) {
    const result = write.apply(this, args);
    if (this.canvas.closest('[data-ankle-alphabet-path]') && args[0]?.width === 505 && args[0]?.height === 610) trace.draws.push(now());
    return result;
  };
  const NativeWorker = Worker;
  window.Worker = function (...args) {
    const worker = new NativeWorker(...args);
    if (String(args[0]).includes('ankleProjectedPathPreparation.worker')) {
      const record = { messages: 0, errors: 0, terminated: 0 };
      trace.worker.push(record);
      worker.addEventListener('message', () => record.messages++);
      worker.addEventListener('error', () => record.errors++);
      const terminate = worker.terminate.bind(worker);
      worker.terminate = () => { record.terminated++; return terminate(); };
    }
    return worker;
  };
  window.Worker.prototype = NativeWorker.prototype;
  const state = () => document.querySelector('[data-ankle-alphabet-path] [data-exercise-motion]')?.dataset.motionState;
  new MutationObserver(() => {
    const current = state();
    if (current && current !== trace.states.at(-1)?.state) trace.states.push({ state: current, when: now() });
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-motion-state'] });
  const pulse = time => { if (state() === 'loading') trace.raf.push(time); requestAnimationFrame(pulse); };
  requestAnimationFrame(pulse);
  if (typeof PerformanceObserver !== 'undefined' && PerformanceObserver.supportedEntryTypes?.includes('longtask')) {
    trace.longTaskSupported = true;
    new PerformanceObserver(list => { for (const entry of list.getEntries()) trace.longTasks.push({ start: entry.startTime, duration: entry.duration }); }).observe({ type: 'longtask' });
  } else trace.longTaskSupported = false;
}
const summarize = values => values.length ? { count: values.length, min: Math.round(Math.min(...values)), p50: Math.round([...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]), max: Math.round(Math.max(...values)) } : null;

async function run(browser, origin, kind) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  try {
    await context.addInitScript(init, { origin, kind });
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (kind === 'worker404' && url.pathname.includes('ankleProjectedPathPreparation.worker')) return route.fulfill({ status: 404, body: 'missing' });
      return route.continue();
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin + '/exercise/ankle-alphabet');
    const motion = page.locator('[data-ankle-alphabet-path] [data-exercise-motion]');
    const figure = motion.locator('[data-motion-figure]');
    const control = page.locator('[data-motion-page-control]');
    const canvas = motion.locator('canvas');
    await figure.waitFor();
    await figure.scrollIntoViewIfNeeded();
    const baselineStorage = await page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
    const wait = states => page.waitForFunction(states =>
      states.includes(document.querySelector('[data-ankle-alphabet-path] [data-exercise-motion]')?.dataset.motionState),
      states, { timeout: 18000 });
    const success = ['normal', 'clamp', 'fallback'].includes(kind);

    if (['stop', 'reduced', 'offscreen', 'fallback-abort'].includes(kind)) {
      await page.waitForFunction(kind => {
        const q = window.__alphabetPrep;
        return document.querySelector('[data-ankle-alphabet-path] [data-exercise-motion]')?.dataset.motionState === 'loading'
          && (kind === 'fallback-abort' ? q.fallbackTimers > 0 : q.channels.some(c => c.posts > 0 && c.closes === 0));
      }, kind, { timeout: 15000 });
      if (kind === 'stop' || kind === 'fallback-abort') await control.click();
      if (kind === 'reduced') await page.emulateMedia({ reducedMotion: 'reduce' });
      if (kind === 'offscreen') await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    }
    await wait(success ? ['held', 'failed', 'fallback'] : ['paused', 'reduced', 'fallback', 'failed']);
    const observed = await motion.getAttribute('data-motion-state');
    // The baseline must fail the same clamp acceptance: no special exception.
    const expected = success ? 'held' : kind === 'stop' || kind === 'fallback-abort' ? 'paused'
      : kind === 'reduced' ? 'reduced' : kind === 'offscreen' ? 'fallback' : 'failed';
    await page.waitForTimeout(200);
    const q = await page.evaluate(() => window.__alphabetPrep);
    const prep = q.states.find(s => s.state === 'loading');
    const terminal = q.states.find(s => s.when > prep.when && s.state !== 'loading');
    const rows = q.frames.filter(frame => frame.end !== null);
    const frameTimes = rows.map(frame => frame.end - frame.start);
    const sliceTimes = q.slices.map(slice => slice.duration);
    const rafGaps = q.raf.slice(1).map((time, i) => time - q.raf[i]);
    const longTasks = q.longTasks.filter(task => task.start >= prep.when && task.start < terminal.when).map(task => task.duration);
    const result = {
      kind, observed, expected, prepMs: Math.round(terminal.when - prep.when), frames: q.frames.length,
      draws: q.draws.length, traceMs: q.draws.length ? Math.round(q.draws.at(-1) - q.draws[0]) : null,
      frameReadbackMs: summarize(frameTimes), sliceMs: summarize(sliceTimes),
      maxSliceFrames: q.slices.length ? Math.max(...q.slices.map(slice => slice.count)) : null,
      rafCount: q.raf.length, maxRafGap: rafGaps.length ? Math.round(Math.max(...rafGaps)) : null,
      longTaskSupported: q.longTaskSupported, longTasks: summarize(longTasks), channels: q.channels,
      fallbackTimers: q.fallbackTimers, fallbackCancelled: q.fallbackCancelled, zeroTimers: q.zeroTimers, workers: q.worker,
    };
    console.log(JSON.stringify({ engine: browser.browserType().name(), version: browser.version(), ...result }));
    assert.equal(observed, expected, 'bounded preparation under timer delay');
    if (success) {
      assert.equal(q.frames.length, 71);
      assert.equal(q.draws.length, 71);
      assert(result.prepMs < 8000);
      assert(result.traceMs >= 6900 && result.traceMs < 8000);
      assert(await canvas.isVisible());
      assert.equal(await page.locator('[data-ankle-alphabet-path] select').inputValue(), 'A');
      assert(q.raf.length > 2, 'browser must retain animation-frame task opportunities during preparation');
    } else {
      assert.equal(q.draws.length, 0, 'interrupted preparation never reaches visible draw');
      assert(!(await canvas.isVisible()));
      assert(await motion.locator('picture img').isVisible());
      if (['stop', 'reduced', 'offscreen', 'fallback-abort'].includes(kind)) assert(q.frames.length < 71, 'preparation stops before full raster');
    }
    assert(q.worker.every(worker => worker.terminated === 1));
    if (kind === 'worker404' || ['fallback', 'fallback-abort'].includes(kind) || process.env.QA_BASELINE) assert.equal(q.channels.length, 0);
    else {
      assert.equal(q.channels.length, 1);
      assert.equal(q.channels[0].closes, 2, 'both task ports must be closed on success, error or abort');
      assert(result.maxSliceFrames <= 4, 'at most four exact frames per cooperative slice');
    }
    if (kind === 'fallback') assert(q.fallbackTimers > 0);
    if (kind === 'fallback-abort') assert(q.fallbackTimers > 0 && q.fallbackCancelled > 0, 'pending fallback timer cleaned on abort');
    assert.equal(await page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort())), baselineStorage);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  try {
    for (const engine of enginesFor(chromium, webkit)) {
      const browser = await launchBrowser(engine);
      try {
        for (const kind of (process.env.QA_CASE || 'normal,clamp,stop,reduced,offscreen,worker404,renderer-error,fallback,fallback-abort').split(',')) {
          await run(browser, origin, kind);
        }
      } finally { await browser.close(); }
    }
  } finally { server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
