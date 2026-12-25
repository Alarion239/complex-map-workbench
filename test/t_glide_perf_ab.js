'use strict';
// tools/glide_perf_ab.js's rule (#4027), on made-up rounds, no browser: per scene, the median A/B difference (B minus the
// mean of the round's two A runs) is at most 2 x the sample SD of the A/A differences (the second A run minus the first),
// over at least MIN_ROUNDS rounds with no run in error; and a run's frame ms, the median of glide_perf's seq.
//   node test/t_glide_perf_ab.js
const { verdict, frameMs, MIN_ROUNDS, SD_TIMES } = require('../tools/glide_perf_ab.js');
let fails = 0, rows = 0;
const eq = (name, got, want) => { rows++; if (JSON.stringify(got) !== JSON.stringify(want)) { fails++; console.log(`FAIL ${name}: ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); } };

eq('the rule\'s constants: 5 rounds, 2 x the A/A SD', [MIN_ROUNDS, SD_TIMES], [5, 2]);
// (A/A differences 1, -1, 1, -1, 1: SD 1.0954; the bar 2.191 ms. A/B differences: b minus 10.5, 9.5, 10.5, 9.5, 10.5)
const R = (bs) => bs.map((b, i) => ({ a1: 10, a2: i % 2 ? 9 : 11, b }));
eq('B as fast as A: pass', verdict(R([10, 10, 10, 10, 10])).pass, true);
eq('B slower by a median 2 ms, under 2 x the A/A SD (2.19 ms): pass', verdict(R([12.5, 12, 12.5, 12, 12.5])).pass, true);
eq('B slower by a median 2.5 ms, over it: fail', verdict(R([13, 12, 13, 12, 13])).pass, false);
eq('B faster by any amount: pass', verdict(R([5, 5, 5, 5, 5])).pass, true);
eq('the A/B difference is B minus the mean of the round\'s A runs', verdict(Array.from({ length: 5 }, () => ({ a1: 10, b: 13, a2: 12 }))).ab, 2);
eq('the median, not the mean, of the A/B differences: one slow round does not fail it', verdict(R([10, 10, 10, 10, 40])).pass, true);
eq('A/A runs that agree exactly: SD 0, so only B no slower than A passes', [verdict(R([10, 10, 10, 10, 10]).map((r) => Object.assign(r, { a2: 10 }))).pass, verdict(Array.from({ length: 5 }, () => ({ a1: 10, b: 10.1, a2: 10 }))).pass], [true, false]);
eq('fewer than MIN_ROUNDS rounds: fail', verdict(R([10, 10])).pass, false);
eq('4 rounds, one short of MIN_ROUNDS: fail', verdict(R([10, 10, 10, 10])).pass, false);
eq('a run in error (null) fails the scene', verdict(R([10, 10, 10, 10, 10]).map((r, i) => (i === 1 ? Object.assign(r, { b: null }) : r))).pass, false);

eq('frame ms: the median over every frame of every glide', frameMs({ def: { seq: [[1, 2, 9], [3, 4]] } }, 'def'), 3);
eq('frame ms of a scene in error: null', frameMs({ def: { error: 'x' } }, 'def'), null);
eq('frame ms of a scene not run: null', frameMs({}, 'def'), null);
eq('frame ms of a run with no output: null', frameMs(null, 'def'), null);

console.log(`${fails ? 'FAIL' : 'ok'}: ${rows - fails} of ${rows}`);
process.exit(fails ? 1 : 0);
