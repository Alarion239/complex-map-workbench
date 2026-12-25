// The start key's front and its runner-up (#3936: InvPatterns.frontTake, frontWeight, the CPU twin of the inverse pass's
// IX_FADE_LEAF and IX_FADE_MIX). In a glide frame with fading poles the start colour is the front's over the runner-up's
// at the front's weight, so where two preimages' start keys cross, the front's switch from one to the other is blended:
// - frontTake keeps the smallest key's candidate in front and the next in the order as the runner-up, a displaced front
//   becoming the runner-up, the tie rule deciding within the tie band;
// - frontWeight is 1 with no runner-up; on a row of pixels across a crossing, the weight each of the two preimages takes
//   (as front or as runner-up) moves by at most half the key difference's step over fwidth, 0.5 each at the crossing, 1
//   and 0 a pixel away; within the tie band of fwidth (keys equal over the quad) the front takes all; and the front's
//   share is scaled by its coverage over U.
// Run: node test/t_front_take.js   (exit code 1 on any failure)
global.CX = require('../src/cx.js');
global.Expr = require('../src/parse.js');
global.Funcs = require('../src/funcs.js');
global.Region = require('../src/region.js');
require('../src/inverse.js');
const { InvPatterns } = require('../src/invpatterns.js');
const C = CX.C;
let bad = 0, n = 0;
const check = (name, ok, got) => { n++; if (!ok) { bad++; console.log('FAIL ' + name + (got === undefined ? '' : ': ' + JSON.stringify(got))); } };
// (Inverse's tie band and tie rule, by value: keys within 2^-17 (1 + D) tie; a before b when its point has the larger
// Im z, then the larger Re z)
const band = (D) => 2 ** -17 * (1 + D), tie = (a, b) => a === b || Math.abs(a - b) <= band(Math.min(a, b));
const before = (a, b) => (a.z.im !== b.z.im ? a.z.im > b.z.im : a.z.re > b.z.re);
const take = (cs) => { const st = { c: null, r: null, m: Infinity }; for (const c of cs) InvPatterns.frontTake(st, c, tie, before); return st; };
const cand = (name, D, im, cv = 1) => ({ name, D, z: C(0, im), cv });
const names = (st) => [st.c && st.c.name, st.r && st.r.name];

let st = take([cand('a', 5, 0), cand('b', 3, 0), cand('c', 4, 0)]);
check('frontTake: the smallest key in front, the next as the runner-up (a displaced front among them)', names(st).join() === 'b,c', names(st));
st = take([cand('a', 3, 0), cand('b', 5, 0), cand('c', 4, 0)]);
check('frontTake: a later candidate between front and runner-up becomes the runner-up', names(st).join() === 'a,c', names(st));
st = take([cand('a', 3, 0), cand('b', 3 + band(3) / 2, 1)]);
check('frontTake: within the tie band the tie rule puts the larger Im z in front, the other runner-up', names(st).join() === 'b,a', names(st));
st = take([cand('a', 3, 0)]);
check('frontWeight: 1 with no runner-up', InvPatterns.frontWeight(st.c, st.r, 1, 0.1, before, band(3)) === 1, names(st));

// (a row of pixels across the crossing of two preimages' start keys: P's key 1 + g x, Q's 1 - g x, so their difference
// d = 2 g x moves by fw = 2 g a pixel)
const g = 0.01, fw = 2 * g, row = [];
for (let x = -3; x <= 3; x += 0.25) {
  const P = cand('P', 1 + g * x, 1), Q = cand('Q', 1 - g * x, 0), s = take([P, Q]), w = InvPatterns.frontWeight(s.c, s.r, 1, fw, before, band(1));
  row.push({ x, front: s.c.name, wP: s.c.name === 'P' ? w : 1 - w });
}
const jumps = row.slice(1).map((r, i) => Math.abs(r.wP - row[i].wP));
check('frontWeight: across the crossing P\'s weight moves by at most a quarter pixel\'s share (0.25) per quarter pixel, through the front\'s switch',
  Math.max(...jumps) <= 0.25 + 1e-9 && row.some((r) => r.front === 'P') && row.some((r) => r.front === 'Q'), row);
const at = (x) => row.find((r) => r.x === x).wP;
check('frontWeight: 0.5 at the crossing, all and none a pixel away', Math.abs(at(0) - 0.5) < 1e-9 && at(-1) === 1 && at(1) === 0, [at(-1), at(0), at(1)]);
st = take([cand('P', 2, 1), cand('Q', 2, 0)]);
check('frontWeight: keys equal over the quad (fwidth within the tie band): the front takes all', InvPatterns.frontWeight(st.c, st.r, 1, band(2) / 2, before, band(2)) === 1, names(st));
st = take([cand('P', 1, 1, 0.4), cand('Q', 2, 0)]);
check('frontWeight: a front far ahead takes its coverage over U, the runner-up the rest', Math.abs(InvPatterns.frontWeight(st.c, st.r, 0.8, fw, before, band(1)) - 0.5) < 1e-12, names(st));
console.log(bad ? `t_front_take: ${bad} of ${n} checks FAILED` : `t_front_take: all ${n} checks pass`);
process.exit(bad ? 1 : 0);
