'use strict';
// test/t_open_wait.js (#3594): tools/lib/open_wait.js's reading of a page that did not open in time: its samples (one a second: the page's
// hooks, its draws, its load state, how long the sampling call itself took, the long tasks seen) -> the cause named and the series printed.
// Canned samples, no browser.
//   node test/t_open_wait.js
const W = require('../tools/lib/open_wait.js');
let fails = 0, rows = 0;
const eq = (name, got, want) => {
  rows++;
  if (JSON.stringify(got) !== JSON.stringify(want)) { fails++; console.log(`FAIL ${name}: ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); }
};
// a sample: t ms since the open began, lat the sampling call's own ms, steps typeof __cmwSteps, draws __perf.draws, rs document.readyState,
// glr whether GLR exists, lost whether its context is lost (null: unknown), long the longest long task so far
const S = (o) => Object.assign({ t: 0, lat: 3, steps: 'undefined', draws: 0, rs: 'complete', glr: true, lost: false, long: 0, ok: false }, o);
const series = (n, o) => Array.from({ length: n }, (_, i) => S(Object.assign({ t: i * 1000 }, typeof o === 'function' ? o(i) : o)));

eq('hooks never defined once the page has loaded: the page has no __cmwSteps', W.classify(series(60, {})).cause, 'hooks-missing');
eq('the document still loading at the end: the load did not finish', W.classify(series(60, { rs: 'loading' })).cause, 'page-loading');
eq('hooks there, a context lost, no draw: the context was lost', W.classify(series(60, { steps: 'function', lost: true })).cause, 'context-lost');
eq('hooks there, no draw, the sampling calls took seconds at the end: the main thread was blocked',
  W.classify(series(60, (i) => ({ steps: 'function', lat: i > 50 ? 9000 : 3 }))).cause, 'main-thread-blocked');
eq('hooks there, no draw, nothing blocked, nothing lost: no first draw', W.classify(series(60, { steps: 'function' })).cause, 'no-first-draw');
eq('a lost context is named before a blocked main thread', W.classify(series(60, { steps: 'function', lost: true, lat: 9000 })).cause, 'context-lost');
eq('hooks missing while the main thread was blocked: still the missing hooks (the page never got that far)',
  W.classify(series(60, { lat: 9000 })).cause, 'hooks-missing');
eq('a call of exactly 5 s is a block', W.classify(series(60, { steps: 'function', lat: 5000 })).cause, 'main-thread-blocked');
eq('a block early in the open that recovered is no block at the end: no first draw',
  W.classify(series(60, (i) => ({ steps: 'function', lat: i >= 5 && i <= 10 ? 9000 : 3 }))).cause, 'no-first-draw');
eq('a slow call (under 5 s) is no block', W.classify(series(60, { steps: 'function', lat: 4999 })).cause, 'no-first-draw');
eq('what is missing: the hook and the first draw', W.classify(series(3, {})).missing, ['__cmwSteps', '__perf.draws > 0']);
eq('what is missing once the hooks are there: the first draw', W.classify(series(3, { steps: 'function' })).missing, ['__perf.draws > 0']);
eq('no samples: unknown', W.classify([]).cause, 'unknown');
eq('the blocked time is the longest sampling call', W.classify(series(60, (i) => ({ steps: 'function', lat: i === 20 ? 12000 : 7000 }))).blockedMs, 12000);

// the printed series: only the samples where something changed (hooks, draws, load state, a call over 1 s, a new long task), and the last
const run = series(60, (i) => ({
  steps: i >= 30 ? 'function' : 'undefined', rs: i < 5 ? 'loading' : 'complete', draws: 0, lat: i === 40 ? 2500 : 3, long: i >= 45 ? 6000 : 0,
}));
const lines = W.format(run);
eq('the series has a line for the first sample, each change and the last', lines.map((l) => l.t), [0, 5000, 30000, 40000, 45000, 59000]);
eq('the printed line names what changed', lines.find((l) => l.t === 30000).text.includes('__cmwSteps function'), true);
eq('a call of over 1 s is printed with its ms', lines.find((l) => l.t === 40000).text.includes('2500'), true);
eq('a long task is printed with its ms', lines.find((l) => l.t === 45000).text.includes('6000'), true);
eq('a GLR that appears is printed', W.format([S({ glr: false }), S({ t: 1000, glr: true }), S({ t: 2000, glr: true })]).map((l) => l.t), [0, 1000, 2000]);
eq('a context that is lost is printed', W.format([S({}), S({ t: 1000, lost: true }), S({ t: 2000, lost: true })]).map((l) => l.t), [0, 1000, 2000]);
const slow1s = [S({}), S({ t: 1000, lat: 1000 }), S({ t: 2000, lat: 3 }), S({ t: 3000, lat: 3 })];
eq('a call of exactly 1 s is printed', W.format(slow1s).map((l) => l.t), [0, 1000, 3000]);
eq('an unchanging series prints its first and last sample only', W.format(series(60, { steps: 'function' })).map((l) => l.t), [0, 59000]);

// the error text: the cause, what is missing, the series, the log
const cond = 'typeof __cmwSteps === "function" && __perf.draws > 0';
const msg = W.explain(run, { loadFired: false, logs: [{ t: 'EXC', m: 'TypeError: x is not a function' }] }, 60000, cond);
eq('the message says it timed out and what it waited for', msg.startsWith('timeout (60000 ms) waiting for: typeof __cmwSteps'), true);
eq('the message names the cause and what is missing', msg.includes('cause: no-first-draw; missing: __perf.draws > 0'), true);
eq('the message says the load event did not fire', msg.includes('load event: not fired'), true);
const noise = [{ t: 'log', m: 'plain log' }, { t: 'warning', m: 'a warning' }, { t: 'log-warning', m: 'GPU stall' }];
const noisy = W.explain(run, { logs: noise }, 1, 'x');
eq('the console lines that are no error or exception are left out', ['plain log', 'a warning', 'GPU stall'].some((m) => noisy.includes(m)), false);
const many = Array.from({ length: 15 }, (_, i) => ({ t: 'EXC', m: `exception ${i}` }));
const manyMsg = W.explain(run, { logs: many }, 1, 'x');
const has = (m) => manyMsg.includes(m);
eq('only the last 10 exceptions are printed', [has('exception 4'), has('exception 5'), has('exception 14')], [false, true, true]);
eq('the message carries the console and exception lines', msg.includes('TypeError: x is not a function'), true);
eq('and the load event that did fire', W.explain(run, { loadFired: true, logs: [] }, 60000, 'x').includes('load event: fired'), true);

// waitOpen on a fake browser: B.ev answers the sample expression from a script, B.logs the console
(async () => {
  const fake = (answers, logs = []) => {
    let n = 0;
    return { ev: async () => { const a = answers(n++); if (a instanceof Error) throw a; return a; }, logs: () => logs };
  };
  const page = (o) => Object.assign({ ok: false, steps: 'undefined', draws: 0, rs: 'complete', glr: true, lost: false, long: 0, load: true }, o);
  const t0 = Date.now();
  eq('it resolves as soon as the condition holds', await W.waitOpen(fake((n) => page({ ok: n >= 3 })), 'c', { timeout: 5000, every: 1 }), true);
  eq('and does not wait out the limit', Date.now() - t0 < 2000, true);
  let err = null;
  const tl = Date.now();
  const fast = { timeout: 150, every: 5, sampleMs: 20 };
  try { await W.waitOpen(fake(() => page({}), [{ t: 'EXC', m: 'ReferenceError: boom' }]), 'cond-expr', fast); } catch (e) { err = e; }
  eq('the limit is the one asked for: it threw within a second of 150 ms', Date.now() - tl < 2000, true);
  const m = err ? err.message : '';
  eq('at the limit it throws the wait it was in, the cause and the console',
    [/^timeout \(150 ms\) waiting for: cond-expr/.test(m), m.includes('cause: hooks-missing'), m.includes('ReferenceError: boom')], [true, true, true]);
  eq('the series in the message has the first and the last sample', m.split('\n').filter((l) => l.startsWith('  t ')).length >= 2, true);
  err = null;
  const te = Date.now();
  const gone = fake(() => new Error('page eval failed: ReferenceError: __perf is not defined'));
  try { await W.waitOpen(gone, 'c', { timeout: 60000, every: 5, sampleMs: 20 }); } catch (e) { err = e; }
  eq('an evaluation error fails at once, as B.until does, not at the limit', Date.now() - te < 2000 && !!err, true);
  const em = err.message;
  eq('its header says the evaluation failed, not that time ran out',
    [em.startsWith('evaluation failed while waiting for: c'), em.includes('timeout (')], [true, false]);
  eq('and its text is in the message, with the cause',
    [em.includes('ReferenceError: __perf is not defined'), em.includes('cause: evaluate-failed')], [true, true]);
  const noLoad = await W.waitOpen(fake(() => page({ load: false })), 'c', { timeout: 60, every: 5, sampleMs: 20 }).catch((e) => e.message);
  eq('the load event the page saw is in the message', noLoad.includes('load event: not fired'), true);
  
// the long-task observer: off once the open is judged (the timed glide that follows runs without it)
{
  const state = { observing: false, disconnects: 0 };
  class FakeObserver { constructor(f) { this.f = f; } observe() { state.observing = true; } disconnect() { state.observing = false; state.disconnects++; } }
  const win = { addEventListener: () => {} };
  new Function('window', 'PerformanceObserver', 'addEventListener', W.INIT)(win, FakeObserver, () => {});
  eq('the page\'s observer is on after INIT', state.observing, true);
  new Function('window', W.STOP)(win);
  eq('and off after the stop expression', [state.observing, state.disconnects], [false, 1]);
  const seen = [];
  const reads = (ok) => ({ ok, steps: ok ? 'function' : 'undefined', draws: ok ? 1 : 0, rs: 'complete', glr: true, lost: false, long: 0, load: true });
  const B = { ev: async (e) => { seen.push(e); return e.includes('ok:') ? reads(true) : null; }, logs: () => [] };
  await W.waitOpen(B, 'c', { timeout: 1000, every: 1 });
  eq('waitOpen stops the observer before it returns', seen[seen.length - 1], W.STOP);
  const seen2 = [];
  const B2 = { ev: async (e) => { seen2.push(e); return e.includes('ok:') ? reads(false) : null; }, logs: () => [] };
  await W.waitOpen(B2, 'c', { timeout: 30, every: 1, sampleMs: 5 }).catch(() => {});
  eq('and when it throws at the limit', seen2[seen2.length - 1], W.STOP);
}
console.log(`t_open_wait: ${rows - fails} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
