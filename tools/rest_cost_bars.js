#!/usr/bin/env node
'use strict';
// The bars of test/steps_rest_reach_cmd.js's cost rows (#4093; the rows reviewer's ruling 8069186105), from the rounds of
// quiet runs of that suite on the gate's renderer: each run's info.cost and info.costJudge, read from ci/browser.js's
// result file (.ci/browser/steps_rest_reach_cmd.js.json, kept before the next run clears it) or from a log holding its
// REST-COST line (ci/browser_suites.js's logLine). A run counts when the suite judged it (costJudge.judged: llvmpipe,
// the load under the guard) and its rounds ran on, off, off, on; each other run is listed with why, and left out.
// A run has its own level, so the rows are derived as ratios judged once a run (the bars reviewer's ruling 8092687744):
// - the median row: the largest of the runs' medians (each the median of its rounds) + 2 x the sample SD of those
//   medians, rounded up to 0.01;
// - the tail row, judged on the largest round: every round of the runs that count pooled, none dropped; the largest
//   round + 2 x the sample SD of those rounds, rounded up to 0.01.
// Each is printed against the suite's bar (COST_MED, COST_TAIL); one above it is a raise. The halfway check: a rest layer
// slower by SLOWER (--slower, a fraction) reads its row's statistic (the largest run median, the largest round) times
// 1 + SLOWER, and a bar sits halfway when it is at most the statistic times 1 + SLOWER / 2; a bar that does not is a
// regression ceiling.
//   node tools/rest_cost_bars.js [--slower 0.10] FILE...
// Exit 0 with at least MIN_RUNS runs that count, 2 with fewer (the numbers still print).
const fs = require('fs');
const path = require('path');

const MIN_RUNS = 6;
const SUITE = path.join(__dirname, '..', 'test', 'steps_rest_reach_cmd.js');

// (the suite's constants: COST_ROUNDS, COST_SLICES, COST_MED, COST_TAIL)
function suiteBars(src = fs.readFileSync(SUITE, 'utf8')) {
  const k = (name) => { const m = new RegExp(`\\b${name} = ([\\d.]+)`).exec(src); if (!m) throw new Error(`${name} not found in the suite`); return +m[1]; };
  return { rounds: k('COST_ROUNDS'), slices: k('COST_SLICES'), med: k('COST_MED'), tail: k('COST_TAIL') };
}

// (a file's text -> its runs, { judge, rounds: [{ r, sides }] } each: a result file's one, or a log's REST-COST lines)
function parseRuns(text) {
  try {
    const o = JSON.parse(text), info = o.out ? o.out.info : o.info;
    if (info && info.cost) return [{ judge: info.costJudge, rounds: info.cost.map((x) => ({ r: x.r, sides: x.sides })) }];
  } catch (e) { /* not a result file: a log */ }
  return text.split('\n').map((l) => /REST-COST (\{.*\})\s*$/.exec(l)).filter(Boolean).map((m) => JSON.parse(m[1]));
}

const ceil2 = (x) => Math.ceil(x * 100 - 1e-9) / 100;
const median = (v) => { const s = v.slice().sort((a, b) => a - b), m = s.length; return m % 2 ? s[(m - 1) / 2] : (s[m / 2 - 1] + s[m / 2]) / 2; };
const sd = (v) => { const m = v.reduce((a, b) => a + b, 0) / v.length; return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1)); };

// (runs, the suite's constants, slower -> { counted, left: [why], rounds, runMeds, medMax, medSd, sd, max, bars: { med, tail },
// halfway })
function derive(runs, k, slower = 0.10) {
  const abba = Array.from({ length: 2 * k.slices }, (_, i) => (i % 4 === 0 || i % 4 === 3 ? 'on' : 'off')).join();
  const counted = [], left = [];
  runs.forEach((run, i) => {
    const j = run.judge || {};
    if (!j.judged) left.push(`run ${i + 1}: not judged (${JSON.stringify(j.load || null)})`);
    else if (run.rounds.length !== k.rounds || !run.rounds.every((x) => (x.sides || []).join() === abba)) left.push(`run ${i + 1}: not ${k.rounds} rounds of ${abba}`);
    else counted.push(run);
  });
  const v = counted.flatMap((x) => x.rounds.map((y) => y.r));
  if (v.length < 2) return { counted: counted.length, left, rounds: v.length };
  const runMeds = counted.map((x) => +median(x.rounds.map((y) => y.r)).toFixed(4));
  const medMax = Math.max(...runMeds), medSd = runMeds.length > 1 ? sd(runMeds) : 0, s = sd(v), max = Math.max(...v);
  const bars = { med: ceil2(medMax + 2 * medSd), tail: ceil2(max + 2 * s) };
  const halfway = { med: bars.med <= medMax * (1 + slower / 2) + 1e-9, tail: bars.tail <= max * (1 + slower / 2) + 1e-9 };
  return { counted: counted.length, left, rounds: v.length, runMeds, medMax, medSd: +medSd.toFixed(4), sd: +s.toFixed(4), max, bars, halfway };
}

if (require.main === module) {
  const argv = process.argv.slice(2), si = argv.indexOf('--slower');
  const slower = si >= 0 ? +argv.splice(si, 2)[1] : 0.10;
  const k = suiteBars(), runs = argv.flatMap((f) => parseRuns(fs.readFileSync(f, 'utf8')));
  const d = derive(runs, k, slower);
  for (const l of d.left) console.log(l);
  console.log(`runs counted ${d.counted} of ${runs.length}, rounds ${d.rounds}`);
  if (d.bars) {
    console.log(`per-run medians: ${d.runMeds.join(', ')}; largest ${d.medMax}, SD ${d.medSd}`);
    console.log(`median row: ${d.medMax} + 2 x ${d.medSd} -> ${d.bars.med} (COST_MED ${k.med}${d.bars.med > k.med ? ': a raise' : ''}); halfway to +${slower * 100}%: ${d.halfway.med ? 'yes' : 'no: a regression ceiling'}`);
    console.log(`rounds: SD ${d.sd}, largest ${d.max}`);
    console.log(`tail row: ${d.max} + 2 x ${d.sd} -> ${d.bars.tail} (COST_TAIL ${k.tail}${d.bars.tail > k.tail ? ': a raise' : ''}); halfway to +${slower * 100}%: ${d.halfway.tail ? 'yes' : 'no: a regression ceiling'}`);
  }
  process.exit(d.counted >= MIN_RUNS ? 0 : 2);
}

module.exports = { suiteBars, parseRuns, derive, MIN_RUNS };
