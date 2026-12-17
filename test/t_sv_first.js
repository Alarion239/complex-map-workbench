'use strict';
// node test/t_sv_first.js : the steps view's warm-up holds ready while a job of tier 1 or 2 is left (svInvCount's first,
// src/app/19-steps-warm.js): svInvFirstLeft(jobs, flush, tier) is true while a job whose tier is 1 (the regions' mask's
// program) or 2 (what a press draws first) is queued or its frame still runs on the GPU (flush), and false with tier 3 alone.
// A queued job the memo calls done (warms nothing new: done(j)) is not counted; the job flushing always is.
// The helper's text is taken from the app's source and run with each job's tier given by the job itself. And ready's hold
// for a prestart scheduled (svPrestartHolds): only one for a place the queue was not made for; a series-reversion table's
// arrival is no new place.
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
// (done: a queued job that warms nothing new, svInvWarmDone's memo: not counted; the job whose frame is in flight still is)
const leftDone = (jobs, flush = null) => svInvFirstLeft(jobs, flush, tier, (j) => !!j.done);
check('a tier-2 job queued that warms nothing new: done', leftDone([{ t: 3 }, { t: 2, done: true }]) === false);
check('a tier-2 job queued that warms nothing new beside one that does: not done', leftDone([{ t: 2, done: true }, { t: 2 }]) === true);
check('a tier-2 job flushing that warms nothing new: still not done (its frame runs)', leftDone([], { t: 2, done: true }) === true);

// svPrestartHolds(timer): a prestart scheduled holds ready only where the queue was made for another place (svInvWarmPlace,
// svInvPlaceKey: the chain, surface, scope, colour plane, colour style and plane shown) or none was made yet; a
// series-reversion table's arrival or taking in changes svInvKey alone (from arrival's rows for #3682's stale unit)
const pat = APP.indexOf('  const svPrestartHolds = ');
if (pat < 0) throw new Error('src/app: no svPrestartHolds');
const holds = (o) => new Function('svInvWarmPlace', 'svInvPlaceKey', 'svInvWarmKey', 'svInvKey', `${APP.slice(pat, APP.indexOf('\n', pat))}\nreturn svPrestartHolds;`)(
  o.place0, () => o.place, o.place0 === null ? null : `${o.place0}|${o.rev0}`, () => `${o.place}|${o.rev}`)(o.timer);
check('a prestart pending at the same place, a table arrived (svInvKey\'s reversion part changed): ready not held', holds({ timer: 7, place0: 'p0', place: 'p0', rev0: '7:7', rev: '8:7' }) === false);
check('a prestart pending at the same place and key: ready not held', holds({ timer: 7, place0: 'p0', place: 'p0', rev0: '7:7', rev: '7:7' }) === false);
check('a prestart pending for another place (the plane shown changed): ready held', holds({ timer: 7, place0: 'p0', place: 'p1', rev0: '7:7', rev: '7:7' }) === true);
check('a prestart pending with no queue made yet: ready held', holds({ timer: 7, place0: null, place: 'p1', rev0: '0:0', rev: '0:0' }) === true);
check('no prestart pending, another place: ready not held (the timer has fired, and its queue goes on)', holds({ timer: 0, place0: 'p0', place: 'p1', rev0: '7:7', rev: '7:7' }) === false);

console.log(bad ? `t_sv_first: ${bad} of ${n} failed` : `t_sv_first: ${n} passed, 0 failed`);
process.exit(bad ? 1 : 0);
