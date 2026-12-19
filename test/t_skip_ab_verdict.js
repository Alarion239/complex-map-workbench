'use strict';
// ci/skip_ab.js's verdict on synthetic runs (no browser): per place, the median over the pairs of (head - base) of the frame
// with the exclusion on must be at most MAX_MS, over at least the place's count of pairs (MIN_PAIRS, or 12 for ∛z then exp at
// x 1.25, dpr 2, PLACES); a pair either run's guard did not judge (judged false, or without it a noCheck entry) is left out of
// that place, and a place no pair timed fails. The runs whose on frame is the longer are counted, and the head's ratios are those
// its guard judged.
//   node test/t_skip_ab_verdict.js
const { verdict: verdictOf, median, ratios, MAX_MS, MIN_PAIRS, PLACES } = require('../ci/skip_ab.js');

let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, info); } };
const P = 'x 1.05, dpr 2', verdict = (pairs) => verdictOf(pairs, { [P]: MIN_PAIRS });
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
{
  // (judged: the guard's own decision; a noCheck entry naming the place for another reason leaves no pair out)
  const p = pairs(B, B);
  p[0].base = { ms: { [P]: { off: 3 * B[0], on: B[0], judged: false } }, noCheck: [] };
  const why = `${P}: the frame with the exclusion on over the one with it off, 0.3: its runs' spread is over half the way to 1 (RATIO)`;
  for (const q of p.slice(1)) for (const r of [q.base, q.head]) { r.ms[P].judged = true; r.noCheck = [why]; }
  const v = verdict(p);
  check('judged false leaves the pair out, judged true counts despite a noCheck entry', v.places[P].left === 1 && v.places[P].d.length === MIN_PAIRS - 1, JSON.stringify(v.places[P]));
}
check('a place no pair timed fails', verdict([{ base: { ms: {}, noCheck: [] }, head: run(1000) }]).code === 1);
check('PLACES: the ratio rows at MIN_PAIRS, ∛z then exp at x 1.25, dpr 2 at 12', PLACES['∛z then sin, x 1.05, dpr 2'] === MIN_PAIRS && PLACES['∛z then exp, x 1.25, dpr 2'] === 12);
{
  // (a place needing 12: 11 pairs fail, 12 pass)
  const E = '∛z then exp, x 1.25, dpr 2', r = (on) => ({ ms: { [E]: { off: 300, on } }, noCheck: [] }), ps = (k) => Array.from({ length: k }, () => ({ base: r(400), head: r(420) }));
  check('a place needing 12 pairs: 11 fail, 12 pass', verdictOf(ps(11), { [E]: 12 }).code === 1 && verdictOf(ps(12), { [E]: 12 }).code === 0);
  const v = verdictOf(ps(12), { [E]: 12 });
  check('the runs whose on frame is the longer counted', v.places[E].onLonger.base === 12 && v.places[E].onLonger.head === 12, JSON.stringify(v.places[E].onLonger));
}
{
  // (the head's ratios: those its guard judged)
  const p = pairs(B, [1000, 1000, 1000, 1000, 1000]);
  p[1].head = run(1000, [`${P}: the frame with the exclusion on over the one with it off, 0.3 (load 9)`]);
  check('the head\'s ratios leave out the runs its guard skipped', JSON.stringify(ratios(p, P)) === JSON.stringify([0.333, 0.333, 0.333, 0.333]), JSON.stringify(ratios(p, P)));
}
check('a head missing the place leaves the pair out', verdict(B.map((x) => ({ base: run(x), head: { ms: {}, noCheck: [] } }))).places[P].left === B.length);
console.log(`t_skip_ab_verdict: ${n - bad} passed, ${bad} failed`);
if (bad) process.exit(1);
