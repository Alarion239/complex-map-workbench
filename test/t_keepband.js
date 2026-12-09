// The band where a power's argument is kept (#3367): a product's argument is quantized well above where the result
// underflows. A float32 emulation with subnormals flushed to 0, as a software renderer does, of cx_ipow32's binary
// exponentiation by cmul (src/glsl.js), against the exact argument n arg z, for z^5 and z^6 over the decades of |w| = |z|^n.
// A colour evaluation draws, where cx_keepout(w, z) holds, the stand-in with the exact argument (cx_keepat), and w itself
// elsewhere, so the argument drawn is exact where cx_keepout holds and the product's where it does not:
// - in every decade of |w| from 1e-27 to 1e-38 the argument drawn is within ARG_TOL of the exact one (99th percentile
//   of the samples of the decade, and no sample over 10 * ARG_TOL);
// - where cx_keepout does not hold, the product's own argument is within BAND_TOL of the exact one (the band's choice).
// Run: node test/t_keepband.js
global.CX = require('../src/cx.js');
const { GLSLRoots } = require('../src/glslroots.js');
let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg); } };
const F = GLSLRoots.KEEP_FNS;
const m = /bool cx_keepout\(vec2 w, vec2 z\) \{\n([\s\S]*?)\n\}/.exec(F);
ok(!!m, 'KEEP_FNS defines cx_keepout(vec2 w, vec2 z)');
const keepout = m ? new Function('w', 'z', m[1].replace(/\babs\(/g, 'Math.abs(').replace(/\bmax\(/g, 'Math.max(')) : () => false;

const ARG_TOL = 1e-5, BAND_TOL = 3e-6, N_PER_DECADE = 300, MIN_N = 100;
const f = Math.fround, LEAST_NORMAL = 1.17549435e-38;
const ftz = (v) => (Math.abs(v) < LEAST_NORMAL ? 0 : f(v));
const mul = (a, b) => ({ x: ftz(ftz(ftz(a.x * b.x) - ftz(a.y * b.y))), y: ftz(ftz(ftz(a.x * b.y) + ftz(a.y * b.x))) });
const ipow = (z, k) => { let r = { x: 1, y: 0 }, b = z, e = k; for (let j = 0; j < 32; j++) { if (j > 0 && e <= 0) break; if (e & 1) r = mul(r, b); b = mul(b, b); e >>= 1; } return r; };
let seed = 12345;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const wrap = (d) => Math.abs((((d + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) - Math.PI);

for (const k of [5, 6]) {
  const by = {};
  for (let i = 0; i < 12 * N_PER_DECADE * 8; i++) {
    const dec = -(27 + Math.floor(rnd() * 12));                      // the decade of |w|, -27 ... -38
    const modw = Math.pow(10, dec + rnd()), mag = Math.pow(modw, 1 / k), a = (rnd() * 2 - 1) * Math.PI;
    const z = { x: f(mag * Math.cos(a)), y: f(mag * Math.sin(a)) };
    const w = ipow(z, k), exact = k * Math.atan2(z.y, z.x);
    const kept = keepout(w, z), err = kept ? 0 : (w.x === 0 && w.y === 0 ? Math.PI : wrap(Math.atan2(w.y, w.x) - exact));
    (by[dec] = by[dec] || []).push({ err, kept });
  }
  for (const dec of Object.keys(by).map(Number).sort((p, q) => q - p)) {
    const e = by[dec].map((s) => s.err).sort((p, q) => p - q);
    if (e.length < MIN_N) continue;
    const p99 = e[Math.floor(e.length * 0.99)], max = e[e.length - 1];
    ok(p99 <= ARG_TOL && max <= 10 * ARG_TOL, `z^${k}, |w| 1e${dec}: the argument drawn is within ${ARG_TOL} rad (99th percentile ${p99.toExponential(1)}, max ${max.toExponential(1)})`);
    const un = by[dec].filter((s) => !s.kept).map((s) => s.err).sort((p, q) => p - q);
    if (un.length >= MIN_N) ok(un[Math.floor(un.length * 0.99)] <= BAND_TOL, `z^${k}, |w| 1e${dec}: where cx_keepout does not hold the product's argument is within ${BAND_TOL} rad (99th percentile ${un[Math.floor(un.length * 0.99)].toExponential(1)})`);
  }
}
console.log(`${fails ? 'FAIL' : 'ok'} t_keepband: ${n - fails}/${n}`);
process.exit(fails ? 1 : 0);
