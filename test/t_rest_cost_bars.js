'use strict';
// tools/rest_cost_bars.js on synthetic runs (no browser): the two forms on the runs that count (the largest run median
// + 2 x the SD of the run medians, and the largest pooled round + 2 x the SD of the pooled rounds, each rounded up to 0.01), a run not judged or not in the order
// on, off, off, on left out, both input forms (a result file, a log's REST-COST lines), and the halfway check.
//   node test/t_rest_cost_bars.js
const { parseRuns, derive } = require('../tools/rest_cost_bars.js');

let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, info); } };
const K = { rounds: 8, slices: 2, med: 1.10, tail: 1.21 }, ABBA = ['on', 'off', 'off', 'on'];
const run = (rs, judged = true, sides = ABBA) => ({ judge: { judged, load: [1, 1, 4] }, rounds: rs.map((r) => ({ r, sides })) });
// (8 rounds: 1 and 1.1 alternating; each run's median 1.05; pooled over 6 runs: sample SD 0.05 x sqrt(48 / 47))
const R = [1, 1.1, 1, 1.1, 1, 1.1, 1, 1.1], six = Array.from({ length: 6 }, () => run(R));
{
  const d = derive(six, K), s = 0.05 * Math.sqrt(48 / 47);
  check('six runs counted, 48 rounds', d.counted === 6 && d.rounds === 48, JSON.stringify(d));
  check('the median row on equal run medians: the largest, 1.05, + 2 x 0', d.bars.med === 1.05 && d.medSd === 0, JSON.stringify(d));
  check('the tail row: largest + 2 SD of the pooled rounds, rounded up', d.bars.tail === Math.ceil((1.1 + 2 * s) * 100) / 100 && d.bars.tail === 1.21, JSON.stringify(d));
  check('halfway to +10%: the median bar is (1.05 <= 1.05 x 1.05), the tail bar (1.21 > 1.1 x 1.05) is not', d.halfway.med && !d.halfway.tail, JSON.stringify(d.halfway));
  check('halfway to +40%: both are', derive(six, K, 0.4).halfway.med && derive(six, K, 0.4).halfway.tail);
}
{
  // (run i's rounds raised by 0.01 i: run medians 1.05 to 1.10, their sample SD 0.01 x sqrt 3.5, so 1.10 + 0.0374 -> 1.14;
  // a run's level, not its rounds' spread, sets the median bar)
  const d = derive(Array.from({ length: 6 }, (_, i) => run(R.map((x) => x + 0.01 * i))), K);
  check('the median row: the largest run median + 2 x the SD of the run medians, rounded up', d.medMax === 1.1 && Math.abs(d.medSd - 0.0187) < 1e-4 && d.bars.med === 1.14, JSON.stringify(d));
  check('halfway to +10%: that median bar is (1.14 <= 1.10 x 1.05)', d.halfway.med, JSON.stringify(d.halfway));
}
{
  const d = derive(six.concat([run(R.map((x) => x + 1), false), run(R, true, ['on', 'on', 'off', 'off'])]), K);
  check('a run not judged and a run in a fixed order are left out', d.counted === 6 && d.left.length === 2 && d.bars.tail === 1.21, JSON.stringify(d));
}
{
  const res = JSON.stringify({ file: 'steps_rest_reach_cmd.js', out: { info: { cost: R.map((r) => ({ r, sides: ABBA, ms: [[1], [1], [1], [1]] })), costJudge: { judged: true } } } });
  const log = `== pass steps_rest_reach_cmd.js\nREST-COST ${JSON.stringify(run(R))}\nother\nREST-COST ${JSON.stringify(run(R))}\n`;
  check('a result file is one run', parseRuns(res).length === 1 && parseRuns(res)[0].rounds.length === 8);
  check('a log gives a run per REST-COST line', parseRuns(log).length === 2 && derive(parseRuns(log), K).counted === 2);
}
console.log(`${n - bad} of ${n} passed`);
process.exit(bad ? 1 : 0);
