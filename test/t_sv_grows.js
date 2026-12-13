'use strict';
// node test/t_sv_grows.js : the steps view's growth test of a pole the seed search found (svPoleGrows, src/app/19-steps-poles.js)
// keeps a point only where |F| grows towards it as a pole's does, from 10 d to d off it at least 3 times, in each of the four
// directions along the axes (#3311):
// - kept: a simple pole (1 / z), a pole of order 5 (1 / z^5), a pole with a zero beside it (z / (z^2 - 1)), each from a point
//   1e-9 off it, as the search's refine leaves it;
// - dropped: the stops of cos(z^3) where |F| is past 1e8 (the search's test |1 / F| < 1e-8 holds there with no pole: |F| runs
//   up one way along an axis and down another, so a test along the real axis alone kept some of its stops), exp(-z) far
//   out on the negative axis, where |F| is huge and smooth.
// The test's text is taken from the app's source and run on CX.
const C = (re, im) => ({ re, im });
const CX = require('../src/cx.js');
const { appText, braced } = require('./src_text');

let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, info); } };

const APP = appText();
const at = APP.indexOf('  function* svPoleGrows(');
if (at < 0) throw new Error('src/app: no svPoleGrows');
const open = APP.indexOf(') {', at) + 2, end = open + braced(APP, open, 'svPoleGrows').length;
const { svPoleGrows } = new Function('CX', 'C', `const svPoleTick = function* () {};\n${APP.slice(at, end)}\nreturn { svPoleGrows };`)(CX, C);

const grows = (F, p) => { const g = svPoleGrows(F, p, { n: 0, at: 0 }); let r; do r = g.next(); while (!r.done); return r.value; };
const cube = (z) => CX.mul(z, CX.mul(z, z));
const cosCube = (z) => { const w = cube(z); return C(Math.cos(w.re) * Math.cosh(w.im), -Math.sin(w.re) * Math.sinh(w.im)); };
const pow5 = (z) => CX.inv(CX.mul(CX.mul(z, z), CX.mul(CX.mul(z, z), z)));

check('1 / z grows towards its pole, from a point 1e-9 off it', grows((z) => CX.inv(z), C(1e-9, 5e-10)));
check('1 / z^5 grows towards its pole, from a point 1e-9 off it', grows(pow5, C(1e-9, 5e-10)));
check('z / (z^2 - 1) beside its zero grows towards its pole', grows((z) => CX.div(z, CX.sub(CX.mul(z, z), C(1, 0))), C(1 + 1e-9, 5e-10)));
// (stops of cos(z^3) the search found in a scale 160 and 320 view of z^3 then cos, |F| past 1e8 at each; the first two are
// the ones a test along the real axis alone kept)
for (const p of [C(-6.1833, -4.5213), C(3.0917, -9.0425), C(3.0343, 1.5123), C(2.8581, 1.716)]) {
  check(`cos(z^3) at ${p.re}${p.im >= 0 ? '+' : ''}${p.im}i is a stop of the search (|F| past 1e8)`, CX.abs(cosCube(p)) > 1e8, CX.abs(cosCube(p)));
  check(`cos(z^3) at ${p.re}${p.im >= 0 ? '+' : ''}${p.im}i does not grow towards it: it is no pole`, !grows(cosCube, p));
}
check('exp(-z) at -30 + i, huge and smooth, does not grow towards it', !grows((z) => C(Math.exp(-z.re) * Math.cos(-z.im), Math.exp(-z.re) * Math.sin(-z.im)), C(-30, 1)));

console.log(bad ? `${bad} of ${n} FAILED` : `ok: ${n} checks`);
process.exit(bad ? 1 : 0);
