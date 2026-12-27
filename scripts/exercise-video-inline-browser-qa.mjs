// playwright-cli run-code entrypoint. Start the app at localhost:4173.
async (page, base = 'http://127.0.0.1:4173') => {
  const results = [];
  const cases = [
    { id: 'catalog-prone-ytw', expected: ['QdGTI4Lshg4', 'B-cl8xpt4U8'], supplement: true },
    { id: 'catalog-side-squat', expected: ['PyreKoKV-j0', 'kR7ykIAuq_0', 'MxLqzfxOodI'] },
    { id: 'glute-bridge', embed: true, guided: true },
    { id: 'shoulder-flexion', fallback: true, guided: true },
  ];
  for (const width of [320, 375, 390]) {
    await page.setViewportSize({ width, height: 844 });
    for (const language of ['zh-TW', 'en']) {
      for (const test of cases) {
        await page.goto(base + '/exercise/' + test.id);
        await page.locator('main h1').waitFor();
        const langControl = page.getByRole('button', { name: language === 'en' ? /切換到英文|switch to English/i : /切換到繁體中文|switch to Traditional Chinese/i }).first();
        if (await langControl.count()) await langControl.click();
        if (await page.getByRole('button', { name: /Enlarge video|放大觀看影片/ }).count() || await page.locator('dialog').count()) throw new Error('Extra video dialog: ' + test.id);
        const videos = page.locator('iframe[src*="youtube.com/embed/"]');
        if (test.expected || test.embed) await videos.first().waitFor();
        const attrs = await videos.evaluateAll(frames => frames.map(frame => ({ id: new URL(frame.src).pathname.split('/').at(-1), fullscreen: frame.hasAttribute('allowfullscreen'), title: frame.title })));
        if (test.expected && JSON.stringify(attrs.map(v => v.id)) !== JSON.stringify(test.expected)) throw new Error('Wrong player order: ' + test.id);
        if (test.embed && attrs.length !== 1) throw new Error('Expected one inline video: ' + test.id);
        if (attrs.some(v => !v.fullscreen || !v.title)) throw new Error('Missing fullscreen permission or title: ' + test.id);
        if (test.fallback && (attrs.length || !await page.locator('a[href*="youtube.com/results"]').count())) throw new Error('Video fallback unavailable: ' + test.id);
        if (Boolean(await page.locator('a[href^="/session/"]').count()) !== Boolean(test.guided)) throw new Error('Guided entry changed: ' + test.id);
        const supplementary = page.locator('[data-ytw-video-reference]');
        if (Boolean(await supplementary.count()) !== Boolean(test.supplement)) throw new Error('Supplementary note leaked or missing: ' + test.id);
        if (test.supplement) {
          const copy = language === 'en' ? 'Any sets or reps in this video are not app recommendations.' : '影片提到的組次不是 App 的訓練建議。';
          if (!(await supplementary.innerText()).includes(copy)) throw new Error('Incorrect localized note: ' + language);
        }
        if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) throw new Error('Horizontal overflow: ' + width + ' ' + test.id);
        results.push({ width, language, id: test.id, result: 'PASS' });
      }
    }
  }
  return results;
}
