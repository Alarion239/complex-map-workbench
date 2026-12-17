'use strict';
// node test/t_sv_first.js : the steps view's warm-up holds ready while a job of tier 1 or 2 is left (svInvCount's first,
// src/app/19-steps-warm.js): svInvFirstLeft(jobs, flush, tier) is true while a job whose tier is 1 (the regions' mask's
// program) or 2 (what a press draws first) is queued or its frame still runs on the GPU (flush), and false with tier 3 alone.
// The helper's text is taken from the app's source and run with each job's tier given by the job itself. (Ready while the
// queue is another place's, and a series-reversion table's arrival there, are #3698's.)
const { appText } = require('./src_text');

let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, info); } };

const APP = appText();
const at = APP.indexOf('  const svInvFirstLeft = ');
if (at < 0) throw new Error('src/app: no svInvFirstLeft');
const svInvFirstLeft = new Function(`${APP.slice(at, APP.indexOf('\n', at))}\nreturn svInvFirstLeft;`)();
const tier = (j) => j.t;
const left = (jobs, flush = null) => svInvFirstLeft(jobs, flush, tier);

check('a tier-1 job queued: not done', left([{ t: 3 }, { t: 1 }]) === true);
check('a tier-1 job flushing, none queued: not done', left([], { t: 1 }) === true);
check('tier 3 alone, queued and flushing: done', left([{ t: 3 }, { t: 3 }], { t: 3 }) === false);
check('a tier-2 job queued: not done', left([{ t: 3 }, { t: 2 }]) === true);
check('a tier-2 job flushing: not done', left([{ t: 3 }], { t: 2 }) === true);
check('nothing left: done', left([], null) === false);

console.log(bad ? `t_sv_first: ${bad} of ${n} failed` : `t_sv_first: ${n} passed, 0 failed`);
process.exit(bad ? 1 : 0);
