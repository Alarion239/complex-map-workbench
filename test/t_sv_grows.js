'use strict';
// node test/t_sv_grows.js : the steps view's growth test of a pole the seed search found (svPoleGrows, src/app/19-steps-poles.js)
// keeps a point only where |F| grows towards it as a pole's does (at least 3 times from 10 d to d off it), from at least three
// of the four directions along the axes (#3311):
// - kept: a simple pole (1 / z), a pole of order 5 (1 / z^5), a pole with a zero beside it (z / (z^2 - 1)), each from a point
//   1e-9 off it, as the search's refine leaves it; the pole of 1 / (sqrt z - w0) 1e-4 and 2e-5 off the negative axis (d is 2e-4 there), where
//   a step of d across the cut reads the other branch, which has no pole (one direction fails);
// - dropped: the points of cos(z^3) where the search's stop test holds (|F| past 1e8, |1 / F| < 1e-8, with no pole: |F| runs
//   up one way along an axis and down another, so a test along the real axis alone kept some of those points, and none passes
//   in more than 2 directions), exp(-z) far out on the negative axis, where |F| is huge and smooth.
// The test's text is taken from the app's source and run on CX.
const C = (re, im) => ({ re, im });
const CX = require('../src/cx.js');
const { appText, braced } = require('./src_text');

let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, info); } };

const APP = appText();
const at = APP.indexOf('  function* svPoleGrowDirs('), last = APP.indexOf('  function* svPoleGrows(');
if (at < 0 || last < at) throw new Error('src/app: no svPoleGrowDirs or svPoleGrows');
const open = APP.indexOf(') {', last) + 2, end = open + braced(APP, open, 'svPoleGrows').length;
const { svPoleGrowDirs, svPoleGrows, SV_GROW_D } = new Function('CX', 'C', `const svPoleTick = function* () {};\n${APP.slice(at, end)}\nreturn { svPoleGrowDirs, svPoleGrows, SV_GROW_D };`)(CX, C);

const run = (g) => { let r; do r = g.next(); while (!r.done); return r.value; };
const grows = (F, p) => run(svPoleGrows(F, p, { n: 0, at: 0 }));
// (the most directions any step of SV_GROW_D gives)
const dirs = (F, p) => Math.max(...SV_GROW_D.map((k) => run(svPoleGrowDirs(F, p, { n: 0, at: 0 }, k * (1 + CX.abs(p))))));
const cube = (z) => CX.mul(z, CX.mul(z, z));
const cosCube = (z) => { const w = cube(z); return C(Math.cos(w.re) * Math.cosh(w.im), -Math.sin(w.re) * Math.sinh(w.im)); };
const pow5 = (z) => CX.inv(CX.mul(CX.mul(z, z), CX.mul(CX.mul(z, z), z)));

check('1 / z grows towards its pole, from a point 1e-9 off it', grows((z) => CX.inv(z), C(1e-9, 5e-10)));
check('1 / z^5 grows towards its pole, from a point 1e-9 off it', grows(pow5, C(1e-9, 5e-10)));
check('z / (z^2 - 1) beside its zero grows towards its pole', grows((z) => CX.div(z, CX.sub(CX.mul(z, z), C(1, 0))), C(1 + 1e-9, 5e-10)));
// (a pole beside a branch cut: F = 1 / (sqrt z - w0), the principal root, has its pole at w0^2, 2 Re w0 above the negative
// axis; the search's refine leaves a point 1e-9 off it)
const sqrtC = (z) => { const r = Math.hypot(z.re, z.im), a = Math.atan2(z.im, z.re) / 2; return C(Math.sqrt(r) * Math.cos(a), Math.sqrt(r) * Math.sin(a)); };
const cutPole = (w) => ({ F: (z) => CX.inv(CX.sub(sqrtC(z), w)), p: (() => { const q = CX.mul(w, w); return C(q.re + 1e-9, q.im + 5e-10); })() });
for (const [name, w] of [['1e-4', C(5e-5, 1)], ['2e-5', C(1e-5, 1)]]) {
  const { F, p } = cutPole(w);
  check(`the pole of 1 / (sqrt z - w0) ${name} off the negative axis is kept (the step across the cut fails, three directions pass)`, grows(F, p), dirs(F, p));
}
// (points of cos(z^3) the search's stop test held at in a scale 160 and 320 view of z^3 then cos, |F| past 1e8 at each; the first two are
// the ones a test along the real axis alone kept)
for (const p of [C(-6.1833, -4.5213), C(3.0917, -9.0425), C(3.0343, 1.5123), C(2.8581, 1.716)]) {
  check(`cos(z^3) at ${p.re}${p.im >= 0 ? '+' : ''}${p.im}i is a point where the search's stop test holds (|F| past 1e8)`, CX.abs(cosCube(p)) > 1e8, CX.abs(cosCube(p)));
  check(`cos(z^3) at ${p.re}${p.im >= 0 ? '+' : ''}${p.im}i does not grow towards it: it is no pole`, !grows(cosCube, p));
  check(`cos(z^3) at ${p.re}${p.im >= 0 ? '+' : ''}${p.im}i grows towards it from at most 2 directions`, dirs(cosCube, p) <= 2, dirs(cosCube, p));
}
// (a pole beside another feature: F = (z - delta) / z has its pole at 0 and a zero at delta, so |F| is about 1 a few steps off
// the pole, and a step of d = 1e-4 or more reaches that background. Poles kept from a point 1e-9 off the pole; the row with
// delta = 5e-4 is the control: four directions pass at the widest step already)
for (const delta of [1e-4, 2e-4, 5e-4]) {
  const F = (z) => CX.div(CX.sub(z, C(delta, 0)), z);
  check(`the pole of (z - delta) / z with the zero delta = ${delta} off it is kept`, grows(F, C(1e-9, 5e-10)), dirs(F, C(1e-9, 5e-10)));
}
// (dense poles: tan(z^3) has poles at z^3 = pi / 2 + n pi, about pi / (3 |z|^2) apart on the real axis, 0.01 at |z| 10: the next
// pole is within the read at 10 d of the widest step, 1.1e-3 at |z| 10)
const tanCube = (z) => { const w = cube(z), den = Math.cos(2 * w.re) + Math.cosh(2 * w.im); return C(Math.sin(2 * w.re) / den, Math.sinh(2 * w.im) / den); };
for (const m of [318, 500, 1000, 3000]) {
  const z = Math.cbrt(Math.PI / 2 + m * Math.PI), p = C(z + 1e-9, 5e-10);
  check(`the pole of tan(z^3) at |z| ${z.toFixed(2)} is kept`, grows(tanCube, p), dirs(tanCube, p));
}
check('exp(-z) at -30 + i, huge and smooth, does not grow towards it', !grows((z) => C(Math.exp(-z.re) * Math.cos(-z.im), Math.exp(-z.re) * Math.sin(-z.im)), C(-30, 1)));

// (a seeded stress: 200 points of cos(z^3) and 200 of exp(z^3) past |F| = 1e8, both huge and finite, where the stop test holds: none is kept)
const lcg = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const expCube = (z) => { const w = cube(z), m = Math.exp(w.re); return C(m * Math.cos(w.im), m * Math.sin(w.im)); };
for (const [name, F, R] of [['cos(z^3)', cosCube, 8], ['exp(z^3)', expCube, 8]]) {
  const rnd = lcg(12345), kept = [];
  let n = 0;
  while (n < 200) {
    const p = C((rnd() * 2 - 1) * R, (rnd() * 2 - 1) * R), m = CX.abs(F(p));
    if (!(m > 1e8 && m < 1e300)) continue;
    n++;
    if (grows(F, p)) kept.push([p.re, p.im]);
  }
  check(`200 seeded points of ${name} past 1e8: none is kept`, kept.length === 0, kept.slice(0, 3));
}

console.log(bad ? `${bad} of ${n} FAILED` : `ok: ${n} checks`);
process.exit(bad ? 1 : 0);
