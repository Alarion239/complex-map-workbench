// The band where a power's argument is kept (#3367): a product's argument is quantized well above where the result
// underflows. A float32 emulation with subnormals flushed to 0, as a software renderer does, of cx_ipow32's binary
// exponentiation by cmul (src/glsl.js), against the exact argument n arg z, for z^5 and z^6 over the decades of
// |w| = |z|^n. A colour evaluation draws, where cx_keepout(w, z) holds, the stand-in of the exact log-modulus and
// argument (cx_keepat, its own components rounded and flushed the same way: test/lib/keep_twin.js), and w itself
// elsewhere:
// - in every decade of |w| from 1e-27 to 1e-38 the argument drawn is within ARG_TOL of the exact one, or where that
//   modulus lies so close to float32's floor that its components flush, within the least normal / max(|w|, 1e-35), the
//   most any float32 value of that modulus can hold it to (99th percentile of the samples of the decade, and no
//   sample over 10 times its bound);
// - where cx_keepout does not hold, the product's own argument is within BAND_TOL of the exact one (the band's choice).
// Run: node test/t_keepband.js
global.CX = require('../src/cx.js');
const { GLSLRoots } = require('../src/glslroots.js');
const { keepTwin, ipow32, LEAST_NORMAL } = require('./lib/keep_twin.js');
let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg); } };
const K = keepTwin(GLSLRoots.KEEP_FNS);
ok(!K.error, `KEEP_FNS's helpers run as JavaScript: ${K.error || ''}`);
const keepout = K.error ? () => false : K.keepout, keepat = K.error ? (w) => w : K.keepat;

const ARG_TOL = 1e-5, BAND_TOL = 3e-6, N_PER_DECADE = 300, MIN_N = 100, FLOOR = 1e-35;
const f = Math.fround;
let seed = 12345;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const wrap = (d) => Math.abs((((d + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) - Math.PI);

for (const k of [5, 6]) {
  const by = {};
  for (let i = 0; i < 12 * N_PER_DECADE * 8; i++) {
    const dec = -(27 + Math.floor(rnd() * 12));                      // the decade of |w|, -27 ... -38
    const modw = Math.pow(10, dec + rnd()), mag = Math.pow(modw, 1 / k), a = (rnd() * 2 - 1) * Math.PI;
    const z = { x: f(mag * Math.cos(a)), y: f(mag * Math.sin(a)) };
    const w = ipow32(z, k), exact = k * Math.atan2(z.y, z.x);
    const kept = keepout(w, z);
    const d = kept ? keepat(w, f(k * Math.log(Math.hypot(z.x, z.y))), f(exact)) : w;
    const err = d.x === 0 && d.y === 0 ? Math.PI : wrap(Math.atan2(d.y, d.x) - exact);
    (by[dec] = by[dec] || []).push({ err, kept, tol: Math.max(ARG_TOL, 1.01 * LEAST_NORMAL / Math.max(modw, FLOOR)) });
  }
  for (const dec of Object.keys(by).map(Number).sort((p, q) => q - p)) {
    const e = by[dec].map((s) => s.err / s.tol).sort((p, q) => p - q);
    if (e.length < MIN_N) continue;
    const p99 = e[Math.floor(e.length * 0.99)], max = e[e.length - 1];
    ok(p99 <= 1 && max <= 10, `z^${k}, |w| 1e${dec}: the argument drawn is within its bound, ${ARG_TOL} rad or the least normal / max(|w|, ${FLOOR}) (99th percentile ${p99.toFixed(2)} of it, max ${max.toFixed(2)})`);
    const un = by[dec].filter((s) => !s.kept).map((s) => s.err).sort((p, q) => p - q);
    if (un.length >= MIN_N) ok(un[Math.floor(un.length * 0.99)] <= BAND_TOL, `z^${k}, |w| 1e${dec}: where cx_keepout does not hold the product's argument is within ${BAND_TOL} rad (99th percentile ${un[Math.floor(un.length * 0.99)].toExponential(1)})`);
  }
}
console.log(`${fails ? 'FAIL' : 'ok'} t_keepband: ${n - fails}/${n}`);
process.exit(fails ? 1 : 0);
