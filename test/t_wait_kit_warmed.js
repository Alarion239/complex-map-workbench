// test/lib/wait_kit.js's warmed() on a fake page and a fake clock (no browser). The queue's own progress bounds the wait: a queue that ends
// in time records nothing, one that makes progress (a job fewer, a fence resolved, a new generation) is waited for past noProgressMs, one that
// makes none for noProgressMs fails naming its state (jobs left, a fence pending, the warm key dropped and not queued again, or the extra
// condition), and one still progressing at WARM_BACKSTOP_MS (300 s) fails saying so, with the load. READY_WHY_MS apart, two reads of the state.
//   node test/t_wait_kit_warmed.js
const fs = require('fs');
const path = require('path');
let pass = 0, fail = 0;
const ok = (name, c, d) => { if (c) pass++; else { fail++; console.log('FAIL', name, d === undefined ? '' : JSON.stringify(d)); } };
// state(t): the queue at fake time t (ms since the wait began); alsoHolds: whether the extra condition holds
const make = (state, alsoHolds = () => true) => {
  let t = 0;
  const log = [], fails = [];
  const full = (s) => Object.assign({ up: true, jobs: 0, flushing: false, keyOk: true, prestart: false, gen: 3, moving: false, ready: true, pendingLinks: 0 }, s);
  const done = (s) => s.up && s.jobs === 0 && !s.flushing && s.keyOk && alsoHolds(t);
  const settled = async (o) => {
    log.push(['wait', o.until, o.max, o.only]);
    const end = t + o.max;
    while (t < end) { if (done(full(state(t)))) return { ok: true, ms: t }; t = Math.min(t + 500, end); }
    return done(full(state(t))) ? { ok: true, ms: t } : { ok: false, ms: t, busy: ['until'] };
  };
  const ev = async () => { log.push(['ev', t]); return full(state(t)); };
  const sleep = async (ms) => { log.push(['sleep', ms]); t += ms; };
  const kit = eval(fs.readFileSync(path.join(__dirname, 'lib', 'wait_kit.js'), 'utf8'))({ settled, ev, sleep, fails, now: () => t });
  return { kit, log, fails, at: () => t };
};
(async () => {
  let k = make(() => ({}));
  const rec = [];
  let r = await k.kit.warmed('true', 60000, { what: 'a', log: rec });
  ok('a queue already ended answers settled\'s answer, records nothing, and logs its ms and jobs',
    r.ok === true && k.fails.length === 0 && rec.length === 1 && rec[0].ms === 0 && rec[0].jobs === 0 && rec[0].what === 'a' && /__cmwSteps\(\)\.invWarm && \(true\)$/.test(k.log[1][1]), { rec, log: k.log });
  k = make((t) => ({ jobs: t < 9000 ? 4 : 0 }));
  const rec2 = [];
  r = await k.kit.warmed('__cmwSteps().ready.ready', 60000, { only: true, log: rec2 });
  ok('a queue that ends is waited for in slices of at most 5 s, with the extra condition and only', r.ok && k.log.filter((e) => e[0] === 'wait').every((e) => e[2] <= 5000 && e[3] === true && /invWarm && \(__cmwSteps\(\)\.ready\.ready\)/.test(e[1])), k.log);
  ok('the log has the ms it took and the jobs queued when it began', rec2[0].jobs === 4 && rec2[0].ms >= 9000 && rec2[0].ms < 15000, rec2);
  // never changing: fails at 60 s
  k = make(() => ({ jobs: 4, flushing: true }));
  r = await k.kit.warmed('true', 60000, { what: 'x27.5' });
  let f = k.fails[0];
  ok('a queue that never changes: ok false, one failure at 60 s naming the wait, the jobs left, the fence, stuck',
    r.ok === false && k.fails.length === 1 && /^x27\.5: the warm-up queue made no progress in time \(4 job\(s\) left, a frame's fence pending\)$/.test(f.name) && f.got.progressing === false && f.got.waitedMs >= 60000 && f.got.waitedMs < 70000, k.fails);
  ok('the answer carries the failure (why) for a suite that keeps its own row', r.why === f);
  ok('the failure\'s two reads of the state are READY_WHY_MS apart', k.log.slice(-4).map((e) => e[0]).join() === 'ev,ev,sleep,ev' && k.log.slice(-2)[0][1] === 3000, k.log.slice(-4));
  // slow progress passes
  k = make((t) => ({ jobs: Math.max(0, 8 - Math.floor(t / 20000)), flushing: t < 160000 }), () => true);
  r = await k.kit.warmed('true', 60000);
  ok('a queue that loses a job every 20 s ends at 160 s: the wait is past 60 s and passes', r.ok === true && k.fails.length === 0 && k.at() >= 160000 && k.at() < 170000, { at: k.at(), fails: k.fails });
  // a fence resolving and a new generation each count
  k = make((t) => ({ jobs: t < 200000 ? 2 : 0, flushing: Math.floor(t / 20000) % 2 === 0 }));
  r = await k.kit.warmed('true', 60000);
  ok('a fence that resolves counts as progress (jobs kept at 2, a fence resolved every 40 s: the queue ends at 220 s)', r.ok === true && k.fails.length === 0 && k.at() >= 200000 && k.at() < 230000, { at: k.at(), fails: k.fails });
  k = make((t) => ({ jobs: t < 200000 ? 2 : 0, flushing: Math.floor(t / 20000) % 2 === 0 || Math.floor(t / 20000) > 1 }));
  r = await k.kit.warmed('true', 60000);
  ok('a fence that resolved once and no more is no further progress: fails 60 s after the last', r.ok === false && k.fails.length === 1 && k.fails[0].got.waitedMs >= 80000 && k.fails[0].got.waitedMs < 90000, { at: k.at(), fails: k.fails });
  // requeue churn: a new generation each 10 s with the jobs never falling is no progress
  k = make((t) => ({ jobs: 4, gen: 3 + Math.floor(t / 10000) }));
  r = await k.kit.warmed('true', 60000, { what: 'churn' });
  f = k.fails[0];
  ok('a queue remade every 10 s with its jobs never falling fails at 60 s, naming the times it was remade and the generations seen',
    r.ok === false && /^churn: the warm-up queue was remade \d+ times without ending \(4 job\(s\) left\)$/.test(f.name) && f.got.gens.length >= 6 && f.got.waitedMs >= 60000 && f.got.waitedMs < 70000, k.fails);
  // a queue made again whose jobs then fall is progress by the jobs
  k = make((t) => ({ jobs: Math.max(0, 6 - Math.floor(t / 30000)), gen: 3 + Math.floor(t / 10000) }));
  r = await k.kit.warmed('true', 60000);
  ok('a queue remade while its jobs fall every 30 s passes (the jobs are the progress)', r.ok === true && k.fails.length === 0 && k.at() >= 150000, { at: k.at(), fails: k.fails });
  // past the backstop
  k = make((t) => ({ jobs: Math.max(1, 40 - Math.floor(t / 15000)), flushing: true }));
  r = await k.kit.warmed('true', 60000, { what: 'slow' });
  f = k.fails[0];
  ok('a queue still progressing at 300 s fails, saying so, with the load and the time waited',
    r.ok === false && k.fails.length === 1 && /^slow: the warm-up queue was still progressing but not done in 300 s/.test(f.name) && 'load' in f.got && f.got.waitedMs >= 300000 && f.got.waitedMs < 310000, k.fails);
  // no __cmwSteps
  k = make(() => ({ up: false }));
  r = await k.kit.warmed();
  ok('a page with no __cmwSteps is named so, not as a dropped key', /the steps view is not up/.test(k.fails[0].name) && !/#3525/.test(k.fails[0].name), k.fails);
  // dropped key (#3525)
  k = make(() => ({ keyOk: false }));
  r = await k.kit.warmed();
  ok('no job, no fence and a warm key that is not the page\'s, for 60 s: dropped for a changed key and not queued again (#3525)', r.ok === false && /dropped for a changed key and not queued again \(#3525\)/.test(k.fails[0].name), k.fails);
  // fence only
  k = make(() => ({ flushing: true }));
  await k.kit.warmed();
  ok('no job left and a fence pending for 60 s is named so', /no job left, a frame's fence still pending/.test(k.fails[0].name), k.fails);
  // extra condition
  k = make(() => ({}), () => false);
  await k.kit.warmed('document.hidden === false');
  ok('a queue that ended whose extra condition never held names the condition at 60 s', /extra condition/.test(k.fails[0].name) && k.fails[0].got.also === 'document.hidden === false' && k.fails[0].got.waitedMs >= 60000, k.fails);
  // fixed
  k = make((t) => ({ jobs: Math.max(2, 8 - Math.floor(t / 1000)) }));
  r = await k.kit.warmed('true', 6000, { fixed: true, record: false });
  ok('fixed: the bound is the time alone, however the queue progresses: one wait of 6 s, no extension, nothing recorded, why on the answer',
    r.ok === false && k.fails.length === 0 && k.log.filter((e) => e[0] === 'wait').length === 1 && k.log.find((e) => e[0] === 'wait')[2] === 6000 && /2 job\(s\) left/.test(r.why.name), { log: k.log, why: r.why });
  k = make((t) => ({ jobs: t < 100000 ? 1 : 0 }));
  r = await k.kit.warmed('true', 60000, { record: false });
  ok('record false records nothing for a failure and still answers with why', k.fails.length === 0 && r.ok === false && !!r.why, r);
  console.log(`t_wait_kit_warmed: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
