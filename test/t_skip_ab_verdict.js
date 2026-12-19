'use strict';
// ci/skip_ab.js's verdict on synthetic runs (no browser): per place, the median over the pairs of (head - base) of the frame
// with the exclusion on must be at most MAX_MS, over at least MIN_PAIRS pairs counted; a pair either run made no check of
// (noCheck) is left out of that place, and a base with no place timed fails.
//   node test/t_skip_ab_verdict.js
const { verdict, median, MAX_MS, MIN_PAIRS } = require('../ci/skip_ab.js');

let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, info); } };
const P = 'x 1.05, dpr 2';
// (a run timing place P's on frame at on ms, its off frame at 3 on, and nc its noCheck)
const run = (on, nc = []) => ({ ms: { [P]: { off: 3 * on, on } }, noCheck: nc });
const pairs = (b, h) => b.map((x, i) => ({ base: run(x), head: run(h[i]) }));
const B = [2700, 2745, 2701, 2690, 2720];

check('median of odd and even counts', median([3, 1, 2]) === 2 && median([4, 1, 3, 2]) === 2.5);
check('head much faster passes', verdict(pairs(B, [1024, 1029, 1262, 1010, 1040])).code === 0);
check('head at base passes', verdict(pairs(B, B)).code === 0);
check(`head slower by MAX_MS passes, by more fails`, verdict(pairs(B, B.map((x) => x + MAX_MS))).code === 0 && verdict(pairs(B, B.map((x) => x + MAX_MS + 1))).code === 1);
// (one pair slower by much, the median holding)
check('one outlier pair does not decide', verdict(pairs(B, [1024, 9999, 1262, 1010, 1040])).code === 0);
check(`fewer than MIN_PAIRS pairs fail`, verdict(pairs(B.slice(0, MIN_PAIRS - 1), B.slice(0, MIN_PAIRS - 1))).code === 1);
{
  // (a pair whose base run made no check of P: left out, so MIN_PAIRS - 1 are counted)
  const p = pairs(B, B);
  p[0].base = run(B[0], [`${P}: the frame with the exclusion on over the one with it off, 0.3 (load 9)`]);
  const v = verdict(p);
  check('a pair left out by noCheck', v.code === 1 && v.places[P].d.length === MIN_PAIRS - 1 && v.places[P].left === 1, JSON.stringify(v.places));
}
check('a base with no place timed fails', verdict([{ base: { ms: {}, noCheck: [] }, head: run(1000) }]).code === 1);
check('a head missing the place leaves the pair out', verdict(B.map((x) => ({ base: run(x), head: { ms: {}, noCheck: [] } }))).places[P].left === B.length);
console.log(`t_skip_ab_verdict: ${n - bad} passed, ${bad} failed`);
if (bad) process.exit(1);
