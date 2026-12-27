// The retry of a preimage search stopped by time (#4081, 07-preimages-integrals' updatePre), behind ?view=steps, on z with the
// chain e^{1/z} (its essential singularity at 0 is in the window: the search there ends .incomplete, every time, without being
// stopped) and a point drawn on w₁:
//  - an .incomplete result that was not stopped is final at once: one search, no retry;
//  - a stopped search (__cmwPreStop) is made once more; a retry stopped again is kept, and no more search runs;
//  - retries end per chain: once a retry of the chain was stopped, a new window (a pan) of the same chain searches once, with no
//    retry; a new chain (an edit of the step) has its retry again;
//  - a retry's hard stop, __cmwPre().retryHardMs, is 100 ms at most in all, across its points (the input-to-handler bar). That row
//    reads a constant: the bound rests on its construction (the retry's points share that one deadline), which the timing row
//    measures;
//  - timing: with each call of the map made 0.5 ms slower (__cmwPreSlow, a machine loaded after the search measured its cost), the
//    first search stops at its own hard deadline and its retry at the retry's: the longest main-thread task of a retry is at most
//    retryHardMs + 75 ms, over 6 runs each with one point and with three. The first search's task, which slicing the search
//    (#4091) is to shorten, is in info. Judged on llvmpipe (or a renderer whose name cannot be read) while the 1-min load average
//    is under ci/perf_busy.js's limit at the runs' start and end (after a quiet wait); else the row is in noCheck.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, noCheck, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {}, noCheck = [];
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); return pass; };
// (the 1-min load average under which the timing row is judged, and the wait for it: ci/perf_busy.js's)
const os = process.mainModule.require('os'), BUSY = process.mainModule.require(path.join(DIR, '..', '..', 'ci', 'perf_busy.js'));
const LOAD_MAX = BUSY.defaultLoadMax(os.cpus().length), QUIET_MS = 60000, loadNow = () => +os.loadavg()[0].toFixed(2);
const quietLoad = async () => +(await BUSY.quietWait({ limit: LOAD_MAX, maxWaitMs: QUIET_MS, pollMs: 1000, sleep, log: () => {} })).after.toFixed(2);
// (a search that would follow comes within the retry delay of the last one ending, so a count is read once that delay and a margin of
// ten re-arms of the retry timer (__cmwPre().rearmMs each while the page is busy) have passed; the margin is over twice the 640 ms a
// stopped first search was measured to take)
const MARGIN_REARMS = 10;
// (the timing row's runs, each of the point counts; the bar over the retry's hard stop: the allowance the bars ruling (8051625073)
// set, a frame-like 75 ms on top of the hard stop)
const RUNS = 6, BAR_OVER_MS = 75, SLOW_MS = 0.5;
const { rendererSource } = process.mainModule.require(path.join(DIR, '..', 'lib', 'gpu_probe.js'));
const point = (id, p, num) => ({ id, kind: 'point', p, ci: 2 + num, visible: true, stage: 1, num });
const chain = (expr) => [{ type: 'custom', params: { expr, cut: 180 }, on: true }];
const open = async (expr, pts) => {
  const ns = 'svpr' + Date.now();
  const st = { v3: true, v4: true, v5: true, v6: true, shapes: pts, steps: chain(expr), nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 90 } };
  await go(`http://localhost:${PORT}/gl-helpers.html`);
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && typeof __cmwPre === 'function'` });
  await ev(`__cmwSteps({ go: 0, now: true })`);
  await settled({ max: 20000, until: `(() => { const s = __cmwSteps(); return !s.anim && !s.play; })()` });
  await settled({ max: 20000, only: true, until: `__cmwPre('L').runs > 0 && __cmwPre('L').list.length === ${pts.length}` });
  // (the page's long tasks, from here on)
  await ev(`(() => { window.__lt = []; window.__ltObs = new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push({ s: e.startTime, d: e.duration }); }); window.__ltObs.observe({ type: 'longtask' }); return 1; })()`);
};
const pre = () => ev(`(() => { const p = __cmwPre('L'); return { runs: p.runs, retryMs: p.retryMs, rearmMs: p.rearmMs, retryHardMs: p.retryHardMs, log: p.log, list: p.list.map((e) => ({ id: e.id, sols: e.sols.length, more: e.more })) }; })()`);
const runsReach = (n) => settled({ max: 20000, only: true, until: `__cmwPre('L').runs >= ${n}` });
// (the searches made from the hook's call on, read once no more can come)
const madeAfter = async (r) => { const q = await pre(); await sleep(q.retryMs + MARGIN_REARMS * q.rearmMs); const p = await pre(); return { made: p.runs - r, log: p.log.slice(-(p.runs - r) || p.log.length) }; };

await view(1280, 800, false, false);
await open('e^{1/z}', [point('sb', [1.0, 0.5], 1)]);

// an .incomplete that was not stopped: one search
let r = (await pre()).runs;
await ev(`__cmwPreStop(0)`);
await runsReach(r + 1);
const inc = await madeAfter(r);
const first = inc.log[0] || {};
info.incomplete = inc;
ok('e^{1/z}: the search ends .incomplete and not stopped (the case of the next row)', !first.stopped && (await pre()).list[0].more, inc);
ok('e^{1/z}: a search .incomplete but not stopped is made once, with no retry', inc.made === 1, inc);

// a stopped search: one retry, then kept
r = (await pre()).runs;
await ev(`__cmwPreStop(1)`);
await runsReach(r + 2);
const one = await madeAfter(r);
info.stoppedOnce = one;
ok('a search stopped by time is made once more (a retry), then kept', one.made === 2 && one.log[0].stopped && !one.log[0].retry && one.log[1].retry, one);

// retries end per chain: the stopped retry of a chain ends them for a new window of the same chain, not for another chain
r = (await pre()).runs;
await ev(`__cmwPreStop(Infinity)`);
await runsReach(r + 2);
const keyA = await madeAfter(r);
r = (await pre()).runs;
await ev(`__cmwSet('srcView', { cx: 0.25, cy: 0.1, s: 90 })`);
await runsReach(r + 1);
const keyB = await madeAfter(r);
info.perChain = { keyA, keyB };
ok('a search stopped every time: the first window makes 2 searches (one retry), a pan of the same chain 1 (no retry)', keyA.made === 2 && keyB.made === 1, info.perChain);
r = (await pre()).runs;
await ev(`__cmwStepParam(0, 'expr', 'e^{2/z}')`);
await runsReach(r + 2);
const other = await madeAfter(r);
info.perChain.otherChain = other;
ok('another chain (the step edited) has its retry again', other.log.some((e) => e.retry), other);
await ev(`__cmwPreStop(0)`);

// the retry's hard stop
const hardMs = (await pre()).retryHardMs;
info.retryHardMs = hardMs;
ok('a retry\'s hard stop is at most 100 ms in all (__cmwPre().retryHardMs; by construction)', typeof hardMs === 'number' && hardMs <= 100, hardMs);

// timing: the longest main-thread task of a retry, the map's calls slowed
const drawnBy = (await ev(rendererSource)).renderer;
const timed = !drawnBy || /llvmpipe/i.test(drawnBy) || /^\w*Error/.test(drawnBy);
info.drawnBy = drawnBy;
// (a run's task: the long task that holds its start, else the run's own time, under 50 ms)
const taskOf = (e, lt) => { const t = lt.find((x) => x.s <= e.at + 1 && e.at <= x.s + x.d); return +(t ? t.d : e.ms).toFixed(1); };
for (const n of [1, 3]) {
  if (n > 1) await open('e^{1/z}', [point('sb', [1.0, 0.5], 1), point('sc', [0.4, -0.7], 2), point('sd', [-1.2, 0.3], 3)]);
  const loadStart = await quietLoad();
  await ev(`__cmwPreSlow(${SLOW_MS})`);
  const firstMs = [], retryTask = [];
  for (let i = 0; i < RUNS; i++) {
    r = (await pre()).runs;
    await ev(`window.__lt = []; __cmwPreStop(0)`);
    await runsReach(r + 2);
    // (the observer's queued entries, delivered now: the retry's long task is among them)
    const p = await pre(), lt = await ev('(() => { for (const e of window.__ltObs.takeRecords()) window.__lt.push({ s: e.startTime, d: e.duration }); return window.__lt; })()'), log = p.log.slice(-(p.runs - r));
    const f = log.find((e) => !e.retry), t = log.find((e) => e.retry);
    if (f) firstMs.push(taskOf(f, lt));
    retryTask.push(t ? taskOf(t, lt) : null);
  }
  await ev(`__cmwPreSlow(0)`);
  const loads = [loadStart, loadNow()], bar = hardMs + BAR_OVER_MS, worst = Math.max(...retryTask.map((x) => (x == null ? Infinity : x)));
  info[`timing ${n} point(s)`] = { retryTask, firstSearchTask: firstMs, note: 'the first search blocks up to its own hard stop (3 ms + 40 per point): #4091 slices it', loads, bar };
  const row = `${n} point(s), each call 0.5 ms slower: the longest main-thread task of a retry is at most ${bar} ms (${RUNS} runs)`;
  if (!timed) noCheck.push(`${row}: drawn by ${drawnBy}, not judged`);
  else if (!loads.every((l) => l < LOAD_MAX)) noCheck.push(`${row}: load ${loads.join(' to ')}, not under ${LOAD_MAX}, not judged`);
  else ok(row, worst <= bar, info[`timing ${n} point(s)`]);
}
return { pass: fails.length === 0, fails, noCheck, info };
