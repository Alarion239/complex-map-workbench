'use strict';
// tools/lib/gl_trace_stats.js (#3692, #3065): the statistics of tools/probes/gl_trace.js, read from the logs the in-page tracer keeps:
// the GPU fences of the warm jobs (GLR.gpuDone: submit, resolve, caller), the gaps between a fence's resolve and the next one's submit,
// the first use of each draw state, and the table per job; and the click's delays (tools/lib/press_timing.js). Canned logs, no browser.
//   node test/t_gl_trace.js
const S = require('../tools/lib/gl_trace_stats.js');
const P = require('../tools/lib/press_timing.js');
const { source } = require('../tools/lib/gl_trace_inject.js');
let fails = 0, rows = 0;
const eq = (name, got, want) => { rows++; if (JSON.stringify(got) !== JSON.stringify(want)) { fails++; console.log(`FAIL ${name}: ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); } };

// percentile: the nearest rank, ceil(p n) of the sorted values
eq('p50 of 8 values is the 4th', S.percentile([8, 1, 7, 2, 6, 3, 5, 4], 0.5), 4);
eq('p95 of 8 values is the 8th', S.percentile([8, 1, 7, 2, 6, 3, 5, 4], 0.95), 8);
eq('p95 of 20 values is the 19th', S.percentile(Array.from({ length: 20 }, (_, i) => i + 1), 0.95), 19);
eq('the rank is rounded UP: p51 of 1..10 is the 6th (round would give the 5th)', S.percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.51), 6);
eq('one value is every percentile', S.percentile([5], 0.95), 5);
eq('no values: null', S.percentile([], 0.5), null);
eq('null entries (a fence not resolved) are left out', S.percentile([3, null, 1, null, 2], 0.5), 2);

// the lines of a stack as the tracer prints it ("<" between frames, "url:line:col" for an anonymous function)
eq('two frames: their lines in order', S.callerLines('http://h/test.html?glprof&ns=a:105840:30<http://h/test.html?glprof&ns=a:105807:13'), [105840, 105807]);
eq('a named frame has no line', S.callerLines('svWarmCarry<step'), []);
eq('a named frame between two lines is skipped', S.callerLines('http://h/t.html:12:3<next<http://h/t.html:99:1'), [12, 99]);

// the function a line is in: the nearest "function name(" above it
const SRC = ['  function svWarmCarry(n) {', '    const made = () => {', '      go();', '    };', '  }', '  function svInvWarmNext(gen = 1) {', '    svIdle(() => {', '      GLR.gpuDone().then(() => {', '      });', '    });', '  }'];
eq('a line inside an arrow in the function', S.enclosingFunction(SRC, 3), 'svWarmCarry');
eq('a line in the second function', S.enclosingFunction(SRC, 8), 'svInvWarmNext');
eq('the line of the declaration itself', S.enclosingFunction(SRC, 6), 'svInvWarmNext');
eq('a line before any function: null', S.enclosingFunction(['const a = 1;', 'x();'], 2), null);
eq('a stack: the first caller line that is in a function names the site', S.siteOf('http://h/t.html:8:1<http://h/t.html:3:1', SRC), 'svInvWarmNext@8');
eq('a stack with no line: "?"', S.siteOf('svWarmCarry', SRC), '?');

// --isolate's per-key census (#4037): the llvmpipe opaque flag, the inlined KiB, ms per KiB, and the A/B of two saved runs
const KEY = (mask, blend, fbo, ...more) => ['c1', 'p1', mask, blend, fbo, 'Arrays', ...more].join('|');
eq('opaque: one target, s0, no blend, mask 1111, no depth', S.isOpaque(KEY('1111', '-', 'fb1'), 'f32x1 s0 64x64'), true);
eq('opaque: the canvas (no attachment count) counts as one target', S.isOpaque(KEY('1111', '-', 'def'), 'def s0 64x64'), true);
eq('not opaque: blending', S.isOpaque(KEY('1111', 'B', 'fb1'), 'f32x1 s0 64x64'), false);
eq('not opaque: a colour mask', S.isOpaque(KEY('1110', '-', 'fb1'), 'f32x1 s0 64x64'), false);
eq('not opaque: two targets', S.isOpaque(KEY('1111', '-', 'fb1'), 'f32x2 s0 64x64'), false);
eq('not opaque: samples', S.isOpaque(KEY('1111', '-', 'fb1'), 'f32x1 s4 64x64'), false);
eq('not opaque: depth test', S.isOpaque(KEY('1111', '-', 'fb1', 'depth'), 'f32x1 s0 64x64'), false);
eq('not opaque: stencil test', S.isOpaque(KEY('1111', '-', 'fb1', 'stencil'), 'f32x1 s0 64x64'), false);
eq('KiB: 2048 characters', S.kiB(2048), 2);
eq('ms per KiB: 30 ms over 3 KiB', S.msPerKiB(30, 3), 10);
eq('ms per KiB: no size, no figure', S.msPerKiB(30, null), null);
eq('ms per KiB: an empty source, no figure', S.msPerKiB(30, 0), null);
const isoRun = (builds, inl = 4096) => ({
  pic: 1000, ready: 2000, inl: { h1: inl },
  prof: [['chainA', 0, 500, 'k', 10, 100]],
  keysAbs: [[500, KEY('1111', '-', 'fb1'), 'h1', 'f<g', 500, 1, builds[0], 'f32x1 s0 64x64', 100], [1500, KEY('1111', 'B', 'fb1'), 'h1', 'f<g', 500, 1, builds[1], 'f32x1 s0 64x64', 100]],
});
const rowsA = S.isolateRows([isoRun([40, 8]), isoRun([60, 12]), isoRun([50, 10])]);
eq('one row per key over the runs, in first-use order', rowsA.map((r) => [r.name, r.n, r.opaque]), [['chainA', 3, true], ['chainA', 3, false]]);
eq('the row: median build, inlined KiB, ms per KiB', [rowsA[0].med, rowsA[0].kib, rowsA[0].perKiB], [50, 4, 12.5]);
eq('the row: min and max of the builds', [rowsA[0].min, rowsA[0].max], [40, 60]);
eq('before: the first picture, then ready', rowsA.map((r) => r.before), ['P', 'R']);
eq('a program with no inlined size has no KiB and no ms per KiB', S.isolateRows([Object.assign(isoRun([5, 5]), { inl: {} })])[0].perKiB, null);
const rowsB = S.isolateRows([isoRun([20, 9]), isoRun([22, 11]), isoRun([24, 10])]);
const ab = S.abRows(rowsA, rowsB);
eq('A/B: matched by key, biggest change first', ab.map((r) => [r.a.med, r.b.med, r.delta]), [[50, 22, -28], [10, 10, 0]]);
eq('A/B: a change beyond both runs\' spread is flagged, one inside it is not', ab.map((r) => r.beyond), [true, false]);
eq('A/B: the totals of the medians', S.abTotals(ab), { a: 60, b: 32 });
eq('A/B: a key on one side only', S.abRows(rowsA.slice(0, 1), rowsB.slice(1)).map((r) => [r.a && r.a.med, r.b && r.b.med]), [[50, null], [null, 10]]);

// fences: sorted by submit, the length of each, null while unresolved
const gd = [[3000, 9000, 'c'], [-500, 2900, 'b'], [-23000, -20000, 'a'], [9500, null, 'd']];
eq('sorted by submit, with lengths', S.fences(gd).map((f) => [f.sub, f.done, f.len]), [[-23000, -20000, 3000], [-500, 2900, 3400], [3000, 9000, 6000], [9500, null, null]]);
// gaps: the next submit minus this resolve, in submit order; negative = the next was submitted before this one resolved (overlap)
eq('gaps in submit order: the next submit minus this resolve, negative when it overlapped', S.gaps(S.fences([[0, 3000, 'a'], [3100, 9000, 'b'], [8000, 8500, 'c']])).map((g) => [g.gap, g.overlap]), [[100, false], [-1000, true]]);
eq('the gap after an unresolved fence is unknown', S.gaps(S.fences([[0, null, 'a'], [100, 200, 'b']])).map((g) => [g.gap, g.overlap]), [[null, null]]);
eq('one fence has no gap', S.gaps(S.fences([[0, 10, 'a']])), []);
eq('a gap of exactly 0 is no overlap', S.gaps(S.fences([[0, 5, 'a'], [5, 9, 'b']])).map((g) => g.overlap), [false]);

// first use: a state belongs to the first fence submitted at or after it (within BEFORE ms), the draws a job makes just before its gpuDone
const keys = [[-23060, 'c1|p6|1111|-|fb2|Arrays', '70ce8ab9', 'x', 67069], [-23040, 'c1|p9|0000|-|def|ArraysInstanced', 'e9598f06', 'x', 73393], [-20870, 'c1|p5|1111|B|def|Arrays', 'eb75d73d', 'x', 76786], [-12000, 'c1|p7|1111|-|def|Arrays', '1', 'x', 5]];
const F = S.fences([[-23000, -20000, 'a'], [-20863, -4300, 'b']]);
eq('each state to the fence submitted just after it', S.firstUses(F, keys, 600).map((u) => u.map((k) => k.key)), [['c1|p6|1111|-|fb2|Arrays', 'c1|p9|0000|-|def|ArraysInstanced'], ['c1|p5|1111|B|def|Arrays']]);
eq('a state after the last fence belongs to none (−12000 is after both fences)', S.firstUses(F, keys, 600).flat().length, 3);
{
  // (one fence at 10000 ms; BEFORE = 600: a state 600 ms ahead of it is its draw, 601 ms ahead is not; SLACK = 30: a state 30 ms after the submit still is)
  const F1 = S.fences([[10000, 12000, 'a']]), K = (t) => [[t, 'c1|p1|1111|-|def|Arrays', 'h', 'x', 1]];
  eq('a state exactly BEFORE ms ahead of the fence is its own', S.firstUses(F1, K(9400), 600)[0].length, 1);
  eq('a state one ms further ahead belongs to no fence', S.firstUses(F1, K(9399), 600)[0].length, 0);
  eq('a state SLACK ms after the submit is its own (the call is logged before the draw state is)', S.firstUses(F1, K(10030), 600)[0].length, 1);
  eq('a state one ms past SLACK belongs to no fence', S.firstUses(F1, K(10031), 600)[0].length, 0);
}
eq('a state keeps its program hash and source length', S.firstUses(F, keys, 600)[1][0], { t: -20870, key: 'c1|p5|1111|B|def|Arrays', fsh: 'eb75d73d', fsl: 76786 });

// the table per job over runs
const lines = ['  function svWarmCarry() {', '    GLR.gpuDone();', '  }', '  function svWarmPlots() {', '    GLR.gpuDone();', '  }'];
const run = (k, plots) => ({ rest: 0, gd: [[-22000 + k, -19000 + k, 'http://h/t.html:2:1'], [-20800 + k, -20800 + k + plots, 'http://h/t.html:5:1']], keys: [[-22010 + k, 'c1|p6|1111|-|fb2|Arrays', '70ce8ab9', 'x', 67069], [-20810 + k, 'c1|p5|1111|B|def|Arrays', 'eb75d73d', 'x', 76786]] });
const T = S.byJob([run(0, 16000), run(10, 3000), run(20, 16200), run(30, 16100)], lines);
eq('one row per job, in submit order of the first run', T.map((r) => r.job), ['svWarmCarry@2', 'svWarmPlots@5']);
eq('the carry job: 4 fences of 3 s', [T[0].n, T[0].median, T[0].p95], [4, 3000, 3000]);
eq('the plots job: median and p95 of the four fences', [T[1].n, T[1].median, T[1].p95, T[1].min, T[1].max], [4, 16000, 16200, 3000, 16200]);
eq('each job lists its first-use states once (pipelines), with the count', [T[1].pipelines.length, T[1].pipelines[0].key, T[1].pipelines[0].fsl], [1, 'c1|p5|1111|B|def|Arrays', 76786]);
eq('a state seen in several runs counts once', T[0].pipelines.length, 1);
// (the program's id and the target's number are the order of first use and of binding in that run: the same state in another run has other ones)
{
  const r2 = { rest: 0, gd: [[-5000, -2000, 'http://h/t.html:2:1']], keys: [[-5010, 'c1|p9|1111|-|fb3|Arrays', '70ce8ab9', 'x', 67069], [-5005, 'c1|p4|1111|-|def|Arrays', '70ce8ab9', 'x', 67069]] };
  const r1 = { rest: 0, gd: [[-5000, -2000, 'http://h/t.html:2:1']], keys: [[-5010, 'c1|p6|1111|-|fb2|Arrays', '70ce8ab9', 'x', 67069]] };
  eq('the same state under another program id and target number is one pipeline; another target kind (def) is another', S.byJob([r1, r2], lines)[0].pipelines.map((u) => u.key), ['c1|p6|1111|-|fb2|Arrays', 'c1|p4|1111|-|def|Arrays']);
}
// the gaps over runs: per job pair
const G = S.gapTable([run(0, 16000), run(10, 3000)], lines);
eq('gap rows per consecutive pair: carry → plots (gap = plots submit − carry resolve)', G.map((g) => [g.from, g.to, g.n, g.median, g.overlaps]), [['svWarmCarry@2', 'svWarmPlots@5', 2, -1800 + 0, 2]]);
{
  const U = S.gapTable([{ gd: [[0, null, 'http://h/t.html:2:1'], [100, 200, 'http://h/t.html:5:1']] }], lines);
  eq('a pair whose first fence never resolved: no gap value, counted as unknown', U.map((g) => [g.n, g.unknown, g.median, g.p95, g.min, g.overlaps]), [[0, 1, null, null, null, 0]]);
}
// the text of the table names the caveat
eq('the printed gap table says what a resolve time is', /resolve time is when the page saw gpuDone settle/.test(S.formatGaps(G)), true);
eq('the printed job table has a row per job', S.formatJobs(T).split('\n').filter((l) => /svWarm(Carry|Plots)@/.test(l)).length, 2);

// capped: gpuDone settles with false when its cap (3 s by default) ran out or when the fence was never made, with true once the GPU signalled;
// the tracer logs that value as a fence's 4th element; a fence settled at the cap says so, its length being the cap and not the GPU's time
{
  const cg = [[0, 3002, 'http://h/t.html:2:1', false], [3010, 3500, 'http://h/t.html:5:1', true], [3600, 9600, 'http://h/t.html:5:1', false], [9700, null, 'http://h/t.html:2:1', null], [9800, 9900, 'http://h/t.html:2:1']];
  const f = S.fences(cg);
  eq('a fence settled with false is capped; true is not; no value (older log) or unresolved is unknown', f.map((x) => x.capped), [true, false, true, null, null]);
  eq('a gap after a capped fence is marked, so the table can say it is an upper bound', S.gaps(f).map((g) => [g.gap, g.afterCapped]), [[8, true], [100, false], [100, true], [null, false]]);
  const T2 = S.byJob([{ rest: 0, gd: cg, keys: [] }], lines);
  eq('per job: how many of its fences settled at the cap, and how many have a verdict', T2.map((r) => [r.job, r.n, r.capped, r.known]), [['svWarmCarry@2', 3, 1, 1], ['svWarmPlots@5', 2, 1, 2]]);
  eq('the printed job table has the capped column', /capped/.test(S.formatJobs(T2).split('\n')[0]), true);
  eq('the printed gap table counts the gaps after a capped fence', S.gapTable([{ gd: cg }], lines).map((g) => g.afterCapped), [1, 0, 1, 0]);
}
// the link fences (programs linking while the idle queue waits): the part of each gap between two jobs that no link fence covers
{
  const W = S.gapWindows(S.fences([[0, 3000, 'a'], [3400, 5000, 'b'], [6000, 7000, 'c']]));
  eq('the windows are the positive gaps, from a resolve to the next submit', W, [[3000, 3400], [5000, 6000]]);
  eq('a gap of exactly 0 (the next fence submitted at the resolve) is no window', S.gapWindows(S.fences([[0, 3000, 'a'], [3000, 5000, 'b']])), []);
  eq('an overlap is no window: only the positive gap is kept', S.gapWindows(S.fences([[0, 5000, 'a'], [3000, 8000, 'b'], [9000, 9500, 'c']])), [[8000, 9000]]);
  eq('a window with nothing covering it, exactly at the tolerance, is within it', S.coverage([[0, 1000]], [], 1000)[0], { from: 0, to: 1000, uncovered: 1000, ok: true });
  eq('one ms over the tolerance is not', S.coverage([[0, 1001]], [], 1000)[0].ok, false);
  eq('a window with a link fence across it is covered', S.uncovered([3000, 3400], [[2900, 3500]]), 0);
  eq('two link fences that overlap are one: the union', S.uncovered([5000, 6000], [[4900, 5300], [5200, 5700]]), 300);
  eq('a link fence outside the window covers none of it', S.uncovered([5000, 6000], [[100, 200]]), 1000);
  eq('adjacent link fences cover a window together', S.uncovered([5000, 6000], [[5000, 5500], [5500, 6000]]), 0);
  eq('the coverage per window: uncovered ms and the verdict at 1 s', S.coverage(W, [[2900, 3500], [5100, 5400]], 1000), [{ from: 3000, to: 3400, uncovered: 0, ok: true }, { from: 5000, to: 6000, uncovered: 700, ok: true }]);
  eq('the verdict fails past the tolerance', S.coverage([[5000, 7500]], [[5000, 5100]], 1000)[0].ok, false);
  eq('a link fence not yet settled (null) is open-ended: from its start on', S.linkIntervals([[5500, null, 'p', 1, null], [100, 200, 'q', 1, true]]), [[5500, Infinity], [100, 200]]);
  eq('an unsettled link fence across a window covers what follows its start', S.uncovered([5000, 6000], S.linkIntervals([[5500, null]])), 500);
  eq('the windows\' coverage reads the log\'s link fences', S.coverage([[5000, 6000]], S.linkIntervals([[5000, null]]), 0)[0].ok, true);
}

// the click's delays (tools/lib/press_timing.js): the watcher's record (the page's clock, origin = its time origin in epoch ms) and the send time
{
  const w = { origin: 1000000, ts: 500, t0: 2300, t1: 2900 };
  eq('send→input: the page clock of the time stamp on the epoch, less the send time', P.summarizePress(w, 1000450).sentToInput, 50);
  eq('input→handler and input→moved, from the input time stamp', [P.summarizePress(w, 1000450).inputToHandler, P.summarizePress(w, 1000450).inputToMoved], [1800, 2400]);
  eq('the delays are rounded to a ms', P.summarizePress({ origin: 0, ts: 0.4, t0: 1.6, t1: 2.2 }, 0), { sentToInput: 0, inputToHandler: 1, inputToMoved: 2 });
  eq('a time stamp missing with the handler and the frame seen: every delay unknown', P.summarizePress({ origin: 0, ts: null, t0: 40, t1: 90 }, 0), { sentToInput: null, inputToHandler: null, inputToMoved: null });
  eq('no record at all (the watcher never armed): every delay unknown', P.summarizePress(undefined, 0), { sentToInput: null, inputToHandler: null, inputToMoved: null });
  eq('no input seen: every delay unknown', P.summarizePress({ origin: 1000000, ts: null, t0: null, t1: null }, 1000450), { sentToInput: null, inputToHandler: null, inputToMoved: null });
  eq('input seen, no frame moved: the handler delay is known, input→moved is not', P.summarizePress({ origin: 0, ts: 10, t0: 40, t1: null }, 0).inputToMoved, null);
  eq('the watcher is the one armed on pointerdown in the capture phase', /pointerdown.*capture: true/s.test(P.ARM), true);
}

// the tracer's fence wrap, run on a fake page: GLR's gpuDone, warmFence and warmVariant, each call one entry that settles with its promise
// (warmVariant with { fence: false } makes no fence: no entry)
(async () => {
  const trace = async (GLR) => {
    const timers = [], win = { GLR }, t = { v: 0 };
    const env = { window: win, performance: { now: () => t.v }, CanvasRenderingContext2D: { prototype: {} }, WebGL2RenderingContext: { prototype: {} },
      setInterval: (f) => timers.push(f), clearInterval: () => {}, GLR, Error };
    new Function(...Object.keys(env), source({ from: 1e9, jobsEvery: 1e9 }))(...Object.values(env));
    timers[0]();
    return { win, t, GLR };
  };
  const held = [];
  const later = () => new Promise((res) => held.push(res));
  const mk = () => ({ gpuDone: () => Promise.resolve(true), warmFence: later, warmVariant: (p, st = {}) => (st.fence === false ? Promise.resolve(true) : later()) });
  {
    const { win, t, GLR } = await trace(mk());
    t.v = 0; const a = GLR.warmVariant('p', {});
    t.v = 3000; held[0](true); await a;
    t.v = 4500; await GLR.warmVariant('p', { fence: false }); await GLR.warmVariant('q', { fence: false });
    t.v = 6000; const b = GLR.warmFence();
    t.v = 7000; held[1](false); await b;
    const f = S.fences(win.__glt.gd);
    eq('a warmVariant call with fence: false makes no fence: it is not logged', win.__glt.gd.length, 2);
    eq('the others settle with their promise: warmVariant true, warmFence false (signalled or capped)', win.__glt.gd.map((e) => [e[0], e[1], e[3]]), [[0, 3000, true], [6000, 7000, false]]);
    // (rvD's canned case: the window between the two fences is one, not cut at the calls that made none)
    eq('a window between two fences is not cut at the calls that made none', S.gapWindows(f), [[3000, 6000]]);
    t.v = 8000; await GLR.gpuDone();
    eq('gpuDone is logged too', win.__glt.gd.length, 3);
  }
  {
    const { win, GLR } = await trace({ gpuDone: () => Promise.resolve(true) });
    await GLR.gpuDone();
    eq('a page without warmFence and warmVariant: only gpuDone is traced, and nothing throws', win.__glt.gd.length, 1);
  }
  console.log(`t_gl_trace: ${rows - fails} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
