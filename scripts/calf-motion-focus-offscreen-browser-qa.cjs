// Loading/visible cancellation, offscreen entry, finite deadline and no replay.
// The former explicit playback controls were superseded by #523.
process.env.QA_CASE = 'lifecycle';
require('./exercise-motion-autoplay-browser-qa.cjs');
