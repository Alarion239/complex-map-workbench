// CX.lgamma in plain numbers (src/cx.js, lgammaInto; #2997) is the complex form it replaced, bit for bit: below, that
// form, written with CX's own add, sub, div, mul, scale, sin, exp and log, and its logSin; both components of every
// result Object.is-equal (-0 and NaN included) at 22 × 22 special pairs (±0, ±1, ±½ and the last double under ½, 2,
// −2.5, ±1e±300, 170 and −170.5, ±∞, NaN, 1e−8, ±20/π about logSin's switch, 6.5), at POINTS seeded random points
// over four scales and the integers about the poles, and through CX.gamma (its integer path and exp of lgamma).
// Run: node test/t_cx_lgamma.js   (exit code 1 on any failure)
global.CX = require('../src/cx.js');
const { C, add, sub, div, mul, scale, sin, exp, log } = CX;
const POINTS = 200000;
const ONE = C(1, 0), TAU = 2 * Math.PI, LZ_G = 7;
const LZ = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
  12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
const LOG_2PI_2 = 0.5 * Math.log(TAU), LOG_PI = Math.log(Math.PI);
function logSin(w) {
  if (Math.abs(w.im) <= 20) return log(sin(w));
  const s = w.im > 0 ? 1 : -1;
  const q = exp(C(-2 * s * w.im, 2 * s * w.re));
  const L = add(C(s * w.im, -s * w.re), log(sub(ONE, q)));
  return add(L, C(Math.log(0.5), s * Math.PI / 2));
}
function lgamma(z) {
  if (z.re < 0.5) {
    if (z.im === 0 && Number.isInteger(z.re)) return C(Infinity, 0);
    return sub(sub(C(LOG_PI, 0), logSin(scale(z, Math.PI))), lgamma(sub(ONE, z)));
  }
  const x = sub(z, ONE);
  let A = C(LZ[0], 0);
  for (let k = 1; k < LZ.length; k++) A = add(A, div(C(LZ[k], 0), add(x, C(k, 0))));
  const t = add(x, C(LZ_G + 0.5, 0));
  return add(add(C(LOG_2PI_2, 0), mul(add(x, C(0.5, 0)), log(t))), sub(log(A), t));
}
function gamma(z) {
  if (z.im === 0 && Number.isInteger(z.re) && z.re >= 1 && z.re <= 171) { let f = 1; for (let k = 2; k < z.re; k++) f *= k; return C(f, 0); }
  const L = lgamma(z);
  if (L.re === Infinity) return C(Infinity, Infinity);
  return exp(L);
}
let bad = 0, n = 0;
const fails = [];
const same = (a, b) => Object.is(a.re, b.re) && Object.is(a.im, b.im);
const at = (re, im) => {
  const z = C(re, im);
  for (const [name, f, g] of [['lgamma', CX.lgamma, lgamma], ['gamma', CX.gamma, gamma]]) {
    n++;
    const a = f(z), b = g(z);
    if (!same(a, b)) { bad++; if (fails.length < 5) fails.push({ name, z: [re, im], got: [a.re, a.im], want: [b.re, b.im] }); }
  }
};
const SPECIAL = [0, -0, 0.5, -0.5, 0.49999999999999994, 1, -1, 2, -2.5, 1e-300, -1e-300, 1e300, -1e300, 170, -170.5,
  Infinity, -Infinity, NaN, 1e-8, 20 / Math.PI, -20 / Math.PI, 6.5];
for (const a of SPECIAL) for (const b of SPECIAL) at(a, b);
// (mulberry32, seeded: a run is reproducible)
const rnd = (() => { let a = 0x51c0ffee; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();
for (let i = 0; i < POINTS; i++) { const sc = [1e-3, 1, 10, 100][i % 4], wide = i % 7 === 0 ? 8 : 1; at((rnd() - 0.5) * 2 * sc * wide, (rnd() - 0.5) * 2 * sc); }
for (let k = -60; k <= 10; k++) for (const im of [0, -0, 1e-17, -1e-300]) { at(k, im); at(k + 1e-12, im); at(k - 0.5, im); }
console.log(`CX.lgamma and CX.gamma against the complex form: ${n} results, ${bad} not the same bits`);
if (bad) { console.log('FAIL', JSON.stringify(fails)); process.exit(1); }
console.log('ok');
