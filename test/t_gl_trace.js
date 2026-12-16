'use strict';
// tools/lib/gl_trace_stats.js (#3692, #3065): the statistics of tools/probes/gl_trace.js, read from the logs the in-page tracer keeps:
// the GPU fences of the warm jobs (GLR.gpuDone: submit, resolve, caller), the gaps between a fence's resolve and the next one's submit,
// the first use of each draw state, and the table per job. Canned logs, no browser.
//   node test/t_gl_trace.js
const S = require('../tools/lib/gl_trace_stats.js');
let fails = 0, rows = 0;
const eq = (name, got, want) => { rows++; if (JSON.stringify(got) !== JSON.stringify(want)) { fails++; console.log(`FAIL ${name}: ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); } };

// percentile: the nearest rank, ceil(p n) of the sorted values
eq('p50 of 8 values is the 4th', S.percentile([8, 1, 7, 2, 6, 3, 5, 4], 0.5), 4);
eq('p95 of 8 values is the 8th', S.percentile([8, 1, 7, 2, 6, 3, 5, 4], 0.95), 8);
eq('p95 of 20 values is the 19th', S.percentile(Array.from({ length: 20 }, (_, i) => i + 1), 0.95), 19);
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
eq('a state more than BEFORE ms before the next submit belongs to none (−12000 is after both fences: none)', S.firstUses(F, keys, 600).flat().length, 3);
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
// the gaps over runs: per job pair
const G = S.gapTable([run(0, 16000), run(10, 3000)], lines);
eq('gap rows per consecutive pair: carry → plots (gap = plots submit − carry resolve)', G.map((g) => [g.from, g.to, g.n, g.median, g.overlaps]), [['svWarmCarry@2', 'svWarmPlots@5', 2, -1800 + 0, 2]]);
// the text of the table names the caveat
eq('the printed gap table says what a resolve time is', /resolve time is when the page saw gpuDone settle/.test(S.formatGaps(G)), true);
eq('the printed job table has a row per job', S.formatJobs(T).split('\n').filter((l) => /svWarm(Carry|Plots)@/.test(l)).length, 2);

console.log(`t_gl_trace: ${rows - fails} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
