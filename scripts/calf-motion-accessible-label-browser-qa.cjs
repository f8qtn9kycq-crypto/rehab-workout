// Localized accessible canvas name, unchanged between phases and after locale switch; reduced preference fallback.
// The former explicit playback controls were superseded by #523.
process.env.QA_CASE = 'accessibility';
require('./exercise-motion-autoplay-browser-qa.cjs');
