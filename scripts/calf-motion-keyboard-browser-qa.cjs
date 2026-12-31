// No activation control; keyboard access to original steps and preserved focus on worker failure or lifecycle changes.
// The former explicit playback controls were superseded by #523.
process.env.QA_CASE = 'keyboard';
require('./exercise-motion-autoplay-browser-qa.cjs');
