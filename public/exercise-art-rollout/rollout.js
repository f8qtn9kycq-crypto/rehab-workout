for (const candidate of document.querySelectorAll('[data-comparison]')) {
  const article = candidate.parentElement;
  const frames = Array.from(candidate.querySelectorAll('img'));
  const original = article.querySelector('[data-original]');
  const controls = article.querySelector('.controls');
  const buttons = Array.from(controls.querySelectorAll('button'));
  const show = selected => {
    candidate.hidden = selected === 'original';
    original.hidden = selected !== 'original';
    frames.forEach((frame, index) => { frame.hidden = String(index) !== selected; });
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.frame === selected)));
  };
  const fallback = () => {
    if (article.dataset.fallback) return;
    article.dataset.fallback = 'true';
    show('original');
    original.querySelector('figcaption').textContent = '新版未載入，顯示原圖';
    controls.hidden = true;
  };
  for (const image of frames) {
    image.addEventListener('error', fallback, { once: true });
    if (image.complete && image.naturalWidth === 0) fallback();
  }
  for (const button of buttons) button.addEventListener('click', () => show(button.dataset.frame));
  if (!article.dataset.fallback) controls.hidden = false;
}
