'use strict';
// node test/t_sv_first.js : the steps view's warm-up holds ready while a job of tier 1 or 2 is left (svInvCount's first,
// src/app/19-steps-warm.js): svInvFirstLeft(jobs, flush, tier) is true while a job whose tier is 1 (the regions' mask's
// program) or 2 (what a press draws first) is queued or its frame still runs on the GPU (flush), and false with tier 3 alone.
// A queued job the memo calls done (warms nothing new: done(j)) is not counted; the job flushing always is.
// The helper's text is taken from the app's source and run with each job's tier given by the job itself. And ready's hold
// for a prestart scheduled (svPrestartHolds): only one for a place the queue was not made for; a series-reversion table's
// arrival is no new place. And the memo's key: a new chain or scope is another key, whose jobs are queued again; and the
// queue's filter (svInvQueued): a memo-done job is not queued under its key.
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

// the memo's key (svInvDoneKey): a key changed after the memo was filled (a new chain, another scope, surface, colour plane,
// style or half resolution) is another key, so that key's jobs are queued again and first counts them; the same state and job
// is the same key (rvC 7809554991's guard)
const kat = APP.indexOf('  const svInvDoneKey = ');
if (kat < 0) throw new Error('src/app: no svInvDoneKey');
const keyOf = (st, j) => new Function('chainSig', 'nSteps', 'SV', 'svT', 'S', 'svHalfCan', `${APP.slice(kat, APP.indexOf('\n', kat))}\nreturn svInvDoneKey;`)(
  [st.chain], () => 0, { surf: st.surf, scope: st.scope }, () => st.T, { dc: st.dc }, () => st.half)(j);
const st0 = { chain: 'c1', surf: 'plane', scope: 'in', T: 0, dc: 'hue', half: false }, job = { b: 1, u: 0.5 };
check('memo key: the same state and job is the same key', keyOf(st0, job) === keyOf(Object.assign({}, st0), Object.assign({}, job)));
check('memo key: a new chain is another key (its jobs queued again)', keyOf(st0, job) !== keyOf(Object.assign({}, st0, { chain: 'c2' }), job));
check('memo key: another scope is another key (its jobs queued again)', keyOf(st0, job) !== keyOf(Object.assign({}, st0, { scope: 'all' }), job));
check('memo key: another job kind at the same place is another key', keyOf(st0, { b: 1, u: null }) !== keyOf(st0, { b: 1, u: null, under: true }));

// the queue holds only work (svInvQueued, on the jobs svPrestartInv and svInvRequeueWin build): with the memo filled
// under one state, a job memo-done there is not queued, the regions' mask's and the half job are; under a changed key (a
// new chain, another scope) the same job is queued again
const qat = APP.indexOf('  const svInvQueued = ');
if (qat < 0) throw new Error('src/app: no svInvQueued');
const queuedIn = (memo, st) => new Function('svInvWarmDone', `${APP.slice(qat, APP.indexOf('\n', qat))}\nreturn svInvQueued;`)((j) => memo.has(keyOf(st, j)));
const memo = new Set([keyOf(st0, job), keyOf(st0, { b: 1, u: null, mask: true }), keyOf(st0, { b: 1, u: null, half: true })]);
check('requeue: a job memo-done under the same state is not queued', queuedIn(memo, st0)(job) === false);
check('requeue: a job not memo-done is queued', queuedIn(memo, st0)({ b: 2, u: 0.5 }) === true);
check('requeue: the regions\' mask job is queued though memo-done', queuedIn(memo, st0)({ b: 1, u: null, mask: true }) === true);
check('requeue: the half job is queued though memo-done', queuedIn(memo, st0)({ b: 1, u: null, half: true }) === true);
check('requeue: a new chain queues the memo-done job again', queuedIn(memo, Object.assign({}, st0, { chain: 'c2' }))(job) === true);
check('requeue: another scope queues the memo-done job again', queuedIn(memo, Object.assign({}, st0, { scope: 'all' }))(job) === true);

console.log(bad ? `t_sv_first: ${bad} of ${n} failed` : `t_sv_first: ${n} passed, 0 failed`);
process.exit(bad ? 1 : 0);
