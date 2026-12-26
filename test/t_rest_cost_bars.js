'use strict';
// tools/rest_cost_bars.js on synthetic runs (no browser): the two forms on the pooled rounds of the runs that count (the
// median + 3 x 1.2533 x SD / sqrt n and the largest + 2 SD, each rounded up to 0.01), a run not judged or not in the order
// on, off, off, on left out, both input forms (a result file, a log's REST-COST lines), and the halfway check.
//   node test/t_rest_cost_bars.js
const { parseRuns, derive } = require('../tools/rest_cost_bars.js');

let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, info); } };
const K = { rounds: 8, slices: 2, med: 1.10, tail: 1.21 }, ABBA = ['on', 'off', 'off', 'on'];
const run = (rs, judged = true, sides = ABBA) => ({ judge: { judged, load: [1, 1, 4] }, rounds: rs.map((r) => ({ r, sides })) });
// (8 rounds: 1 and 1.1 alternating; pooled over 6 runs: median 1.05, sample SD 0.05 x sqrt(48 / 47))
const R = [1, 1.1, 1, 1.1, 1, 1.1, 1, 1.1], six = Array.from({ length: 6 }, () => run(R));
{
  const d = derive(six, K), s = 0.05 * Math.sqrt(48 / 47);
  check('six runs counted, 48 rounds', d.counted === 6 && d.rounds === 48, JSON.stringify(d));
  check('the median row: median + 3 x 1.2533 x SD / sqrt 8, rounded up', d.bars.med === Math.ceil((1.05 + 3 * 1.2533 * s / Math.sqrt(8)) * 100) / 100 && d.bars.med === 1.12, JSON.stringify(d));
  check('the tail row: largest + 2 SD, rounded up', d.bars.tail === Math.ceil((1.1 + 2 * s) * 100) / 100 && d.bars.tail === 1.21, JSON.stringify(d));
  check('halfway to +10%: the median bar (1.12 > 1.05 x 1.05) and the tail bar (1.21 > 1.1 x 1.05) are not', !d.halfway.med && !d.halfway.tail, JSON.stringify(d.halfway));
  check('halfway to +40%: both are', derive(six, K, 0.4).halfway.med && derive(six, K, 0.4).halfway.tail);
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
