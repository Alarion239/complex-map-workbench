// The whole plane's far cover through one branch of √ (#3182: InvPatterns.halfCover, Inverse.imageBox's): granted for
// ROOTPOW with s = 1/2 after entire steps and before affine ones, into an additive family whose step runs along the
// branch's half-plane's boundary (the line through 0 at angle s·hi, times the affine steps' a); refused for every other
// case: another s (1/3, 2/3, 2), a step across the line (along the reals, as sin's), a cut that turns the boundary off
// the step, a non-affine step after the root (a Möbius map with a pole among them; one with no pole is affine, Inverse's
// affOf), a non-entire step before it, no root at all, and an affine step with a = 0.
// The other branch's copy (k = 1) is granted as the principal's is: its half-plane's boundary is the same line.
// Run: node test/t_half_cover.js   (exit code 1 on any failure)
global.CX = require('../src/cx.js');
global.Expr = require('../src/parse.js');
global.Funcs = require('../src/funcs.js');
const { InvOps } = require('../src/invops.js');
const { InvPatterns } = require('../src/invpatterns.js');
const Inverse = require('../src/inverse.js');
const { C } = CX;
const { halfCover } = InvPatterns;
let bad = 0, n = 0;
const check = (name, ok) => { n++; if (!ok) { bad++; console.log('FAIL', name); } };
const PI = Math.PI;
// (Inverse's own affine part of an op: AFF's {a, b}, a Möbius map's with no pole, else null)
const { affOf } = Inverse;
// a branch of u^s with its cut at angle th (the steps' cut 180° is theta π), branch k
const root = (s, th = PI, k = 0) => InvOps.opRootPow(C(s, 0), th, k);
const aff = (a, b = C(0, 0)) => InvOps.opAff(a, b);
const IM = C(0, 1), RE = C(1, 0);
check('√ (cut 180°) into a family along i: granted', halfCover([root(0.5)], IM, affOf));
check('√, then an affine step with a real a: granted', halfCover([root(0.5), aff(C(4, 0), C(1, 0))], IM, affOf));
check('√, then an affine step that turns by i: the boundary turns onto the reals, granted along them',
  halfCover([root(0.5), aff(IM)], RE, affOf));
check('√, then an affine step that turns by i: refused along i', !halfCover([root(0.5), aff(IM)], IM, affOf));
check('√, then a Möbius map with no pole ((i u + 1) / 1): affine, the boundary turns onto the reals, granted along them',
  halfCover([root(0.5), InvOps.opMob([IM, C(1, 0), C(0, 0), C(1, 0)])], RE, affOf));
check('√, then a Möbius map with a pole: refused',
  !halfCover([root(0.5), InvOps.opMob([C(1, 0), C(0, 0), C(1, 0), C(1, 0)])], IM, affOf));
check('√ on its other branch (k = 1): granted', halfCover([root(0.5, PI, 1)], IM, affOf));
check('√, a long step along i (the family step 2πi/t): granted, the tolerance scaled by |e|',
  halfCover([root(0.5)], C(0, 40 * PI), affOf));
check('√ into a family along the reals (sin\'s): refused', !halfCover([root(0.5)], RE, affOf));
check('√ with its cut at 90°: the boundary off i, refused', !halfCover([root(0.5, PI / 2)], IM, affOf));
check('∛: refused (a wedge holds no far member)', !halfCover([root(1 / 3)], IM, affOf));
check('u^(2/3): refused', !halfCover([root(2 / 3)], IM, affOf));
check('u²: refused here (entireOp grants it)', !halfCover([root(2)], IM, affOf));
check('√, then a non-affine step: refused', !halfCover([root(0.5), InvOps.opExp()], IM, affOf));
check('an affine step with a = 0 after √: refused', !halfCover([root(0.5), aff(C(0, 0), C(1, 0))], IM, affOf));
check('a non-entire step (log) before √: refused', !halfCover([InvOps.opLog(PI, 0), root(0.5)], IM, affOf));
check('an entire step (exp) before √: granted', halfCover([InvOps.opExp(), root(0.5)], IM, affOf));
check('no root: refused', !halfCover([aff(C(2, 0))], IM, affOf));
console.log(`t_half_cover: ${n - bad} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
