// A power's or an exponential's argument kept in a colour evaluation (#3341, #3367: GLSLRoots.KEEP_FNS in GLChain.LIB).
// Software renderers flush float32 subnormals to 0, so no GPU row shows how a subnormal is treated: here the helpers'
// GLSL text runs as JavaScript (test/lib/keep_twin.js), with each component they return rounded to float32 and flushed
// under the least normal, as such a GPU gives it.
// - cx_keepout(w, z) is true for a finite, nonzero base z and w below CX_KEEP_BAND (1e-33: 0, a subnormal, the least
//   normal, 5e-34) or with no finite value (infinity, NaN); false for w of 2e-33, 1e-30 or 2e38 and for a base of 0 or
//   of no finite value;
// - cx_keepat(w, L, t) (the stand-in): for every t in TS (0.03 and pi/2 - 0.05 among them, beside the axes), at
//   L = ln 1e-40 its modulus is the floor, e^CX_KEEP_LN_FLOOR = 1e-35, and its argument within the least normal / 1e-35
//   of t; at L = ln 3e-34, inside the band, its modulus e^L and its argument within the least normal / 3e-34; with w
//   not finite (infinity, or (0, NaN)) its modulus 2.9e38 and its argument t;
// - cx_keepexp(z): at Re z = -78 (between the floor and the band) e^z itself, at -90 the floor with argument Im z, and
//   0 at Re z = -infinity; CX_EXP_LOW is ln CX_KEEP_BAND;
// - continuity across the band: z^5 at |w| from 1e-33 to 3e-33 (just outside it), the product's float32 value (cmul with
//   subnormals flushed) and the stand-in of the same z agree within 1e-6 rad and 1e-5 in ln |w|, over SAMPLES bases;
// - the argument and the log-modulus are formed only where the stand-in is drawn: carg and log appear in KEEP_FNS only
//   on the lines that return cx_keepat after cx_keepout; cx_keepout, cx_keepat and cx_keepexp only under CX_KEEP;
// - GLChain.LIB holds KEEP_FNS once, ahead of cexp; cexp returns CX_EXP_UNDER below CX_EXP_LOW, and cpowr keeps its
//   argument with its own s and t.
// Run: node test/t_keeparg.js
global.CX = require('../src/cx.js');
global.Expr = require('../src/parse.js');
global.Funcs = require('../src/funcs.js');
const GLChain = require('../src/glsl.js');
const { GLSLRoots } = require('../src/glslroots.js');
const { keepTwin, ipow32, LEAST_NORMAL } = require('./lib/keep_twin.js');
let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg); } };
const F = GLSLRoots.KEEP_FNS;
const K = keepTwin(F);
ok(!K.error, `KEEP_FNS's helpers run as JavaScript: ${K.error || ''}`);
const TS = [0, 0.03, 0.7, Math.PI / 2 - 0.05, Math.PI / 2, 2.0, Math.PI - 0.02, -Math.PI / 2 + 0.04, -2.6];
const SAMPLES = 400;
const P = (x, y) => ({ x, y });
const argErr = (w, t) => Math.abs(Math.atan2(Math.sin(Math.atan2(w.y, w.x) - t), Math.cos(Math.atan2(w.y, w.x) - t)));

if (!K.error) {
  ok(+K.defs.CX_KEEP_BAND === 1e-33 && Math.abs(Math.exp(+K.defs.CX_KEEP_LN_FLOOR) / 1e-35 - 1) < 1e-5 && Math.abs(+K.defs.CX_EXP_LOW - Math.log(1e-33)) < 1e-5, `the band 1e-33, the floor 1e-35 and CX_EXP_LOW ln 1e-33: ${JSON.stringify(K.defs)}`);
  // cx_keepout
  const z = P(1e-7 * Math.cos(0.3), 1e-7 * Math.sin(0.3));
  const ROWS = [
    ['w = 0', P(0, 0), z, true], ['w subnormal', P(3e-41, -1e-41), z, true], ['w at the least normal', P(1.2e-38, 0), z, true],
    ['w 5e-34', P(5e-34, 1e-34), z, true], ['w infinite', P(Infinity, 0), z, true], ['w NaN', P(NaN, 1), z, true],
    ['w 2e-33', P(2e-33, 0), z, false], ['w 1e-30', P(1e-30, -1e-30), z, false], ['w 2e38', P(2e38, 0), z, false],
    ['base 0', P(0, 0), P(0, 0), false], ['base infinite', P(0, 0), P(Infinity, 0), false],
  ];
  for (const [name, w, b, want] of ROWS) ok(K.keepout(w, b) === want, `cx_keepout, ${name}: ${want} (got ${K.keepout(w, b)})`);
  // cx_keepat: the floor, the band, the ceiling
  for (const t of TS) {
    const lo = K.keepat(P(0, 0), Math.log(1e-40), t), mid = K.keepat(P(1e-34, 0), Math.log(3e-34), t);
    ok(Math.abs(Math.hypot(lo.x, lo.y) / 1e-35 - 1) < 2e-3 && argErr(lo, t) <= 1.01 * LEAST_NORMAL / 1e-35, `cx_keepat at L = ln 1e-40, t = ${t.toFixed(4)}: modulus 1e-35, argument within ${(LEAST_NORMAL / 1e-35).toExponential(1)} (got ${JSON.stringify(lo)}, error ${argErr(lo, t).toExponential(2)})`);
    ok(Math.abs(Math.hypot(mid.x, mid.y) / 3e-34 - 1) < 2e-3 && argErr(mid, t) <= 1.01 * LEAST_NORMAL / 3e-34, `cx_keepat at L = ln 3e-34, t = ${t.toFixed(4)}: modulus e^L, argument within ${(LEAST_NORMAL / 3e-34).toExponential(1)} (error ${argErr(mid, t).toExponential(2)})`);
    for (const w of [P(Infinity, 0), P(0, NaN)]) {
      const hi = K.keepat(w, 200, t);
      ok(Math.abs(Math.hypot(hi.x, hi.y) / 2.9e38 - 1) < 1e-6 && argErr(hi, t) < 1e-6 && Math.abs(hi.x) < 3e38 && Math.abs(hi.y) < 3e38, `cx_keepat with w ${JSON.stringify(w)}, t = ${t.toFixed(4)}: modulus 2.9e38, argument t (got ${JSON.stringify(hi)})`);
    }
  }
  // cx_keepexp
  // cx_keepln and cx_keepth: ln |z| and arg z of a finite, nonzero z, at every magnitude (subnormal ones: no NaN) and on the axes
  let worstLn = 0, worstTh = 0, bad = 0;
  for (const r of [1e-40, 1e-30, 1e-10, 1, 1e10, 1e30, 3e38]) for (const t of TS.concat([-Math.PI + 1e-3, 0.5, 3.1])) {
    const z = P(r * Math.cos(t), r * Math.sin(t)), ln = K.keepln(z), th = K.keepth(z);
    if (!Number.isFinite(ln) || !Number.isFinite(th)) { bad++; continue; }
    if (r >= 1e-30) worstLn = Math.max(worstLn, Math.abs(ln - Math.log(r)) / Math.max(1, Math.abs(Math.log(r))));
    if (Math.hypot(z.x, z.y) > 0) worstTh = Math.max(worstTh, Math.abs(Math.atan2(Math.sin(th - Math.atan2(z.y, z.x)), Math.cos(th - Math.atan2(z.y, z.x)))));
  }
  ok(bad === 0 && worstLn < 1e-12 && worstTh < 1e-9, `cx_keepln and cx_keepth over magnitudes 1e-40 to 3e38 and ${TS.length + 3} directions: finite, ln |z| within 1e-12 and arg z within 1e-9 (worst ${worstLn.toExponential(1)}, ${worstTh.toExponential(1)}, ${bad} not finite)`);
  const AX = [[P(-2, 0), Math.log(2), Math.PI], [P(2, 0), Math.log(2), 0], [P(0, 3), Math.log(3), Math.PI / 2], [P(0, -3), Math.log(3), -Math.PI / 2], [P(-1e-30, 0), Math.log(1e-30), Math.PI]];
  for (const [z, ln, th] of AX) {
    ok(Math.abs(K.keepln(z) - ln) < 1e-9, `cx_keepln on the axis, z = ${JSON.stringify(z)}: ${ln} (got ${K.keepln(z)})`);
    ok(Math.abs(K.keepth(z) - th) < 1e-12, `cx_keepth on the axis, z = ${JSON.stringify(z)}: ${th} (got ${K.keepth(z)})`);
  }
  const e78 = K.keepexp(P(-78, 1.25)), e90 = K.keepexp(P(-90, -2.5)), einf = K.keepexp(P(-Infinity, 1));
  ok(Math.abs(Math.hypot(e78.x, e78.y) / Math.exp(-78) - 1) < 2e-3 && argErr(e78, 1.25) < 1e-6, `cx_keepexp at Re z = -78: e^z itself (got ${JSON.stringify(e78)})`);
  ok(Math.abs(Math.hypot(e90.x, e90.y) / 1e-35 - 1) < 2e-3 && argErr(e90, -2.5) <= 1.01 * LEAST_NORMAL / 1e-35, `cx_keepexp at Re z = -90: the floor 1e-35 with argument Im z (got ${JSON.stringify(e90)})`);
  ok(einf.x === 0 && einf.y === 0, `cx_keepexp at Re z = -infinity: 0 (got ${JSON.stringify(einf)})`);
  // continuity across the band: the product just outside it and the stand-in of the same base
  let seed = 7, worstA = 0, worstL = 0;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < SAMPLES; i++) {
    const mw = 1e-33 * (1 + 2 * rnd()), a = (rnd() * 2 - 1) * Math.PI, r = Math.pow(mw, 1 / 5);
    const b = P(Math.fround(r * Math.cos(a)), Math.fround(r * Math.sin(a)));
    const w = ipow32(b, 5), L = Math.fround(5 * Math.log(Math.hypot(b.x, b.y))), t = Math.fround(5 * Math.atan2(b.y, b.x));
    const s = K.keepat(w, L, t), wa = Math.atan2(w.y, w.x), sa = Math.atan2(s.y, s.x);
    worstA = Math.max(worstA, Math.abs(Math.atan2(Math.sin(wa - sa), Math.cos(wa - sa))));
    worstL = Math.max(worstL, Math.abs(Math.log(Math.hypot(w.x, w.y)) - Math.log(Math.hypot(s.x, s.y))));
  }
  ok(worstA < 1e-6 && worstL < 1e-5, `continuity across the band, z^5 at |w| 1e-33 to 3e-33: the product and the stand-in within 1e-6 rad and 1e-5 in ln |w| (worst ${worstA.toExponential(2)} rad, ${worstL.toExponential(2)})`);
}

// the argument and the log-modulus only where the stand-in is drawn, and the stand-in's functions only under CX_KEEP
const lines = F.split('\n');
const formed = lines.filter((l) => /\b(cx_keepln|cx_keepth|carg|log|atan)\(/.test(l) && !/^(float cx_keepln|float cx_keepth)/.test(l));
const SITE = /^ {2}if \(CX_KEEP_IF cx_keepout\(w, z\)\) return cx_keepat\(w, /;
ok(formed.length === 4 && formed.filter((l) => SITE.test(l)).length === 2 && formed.filter((l) => /^ {2}return log\(a\)|^ {2}return z\.y == 0\.0/.test(l)).length === 2, `ln |z| and arg z are formed only in cx_keepln and cx_keepth, called only after cx_keepout: ${JSON.stringify(formed)}`);
const guarded = F.slice(0, F.indexOf('#else'));
ok(F.startsWith('#ifdef CX_KEEP\n') && ['bool cx_keepout', 'vec2 cx_keepat', 'vec2 cx_keepexp', 'float cx_keepln', 'float cx_keepth'].every((s) => guarded.includes(s) && !F.slice(F.indexOf('#else')).includes(s)), 'cx_keepout, cx_keepat, cx_keepexp, cx_keepln and cx_keepth are defined only under CX_KEEP');

// GLChain.LIB takes KEEP_FNS once, ahead of cexp
const L = GLChain.LIB, at = L.indexOf(F);
ok(at >= 0 && L.indexOf(F, at + 1) < 0 && at < L.indexOf('vec2 cexp(') && L.indexOf('vec2 cexp(') === at + F.length, 'GLChain.LIB holds KEEP_FNS once, right ahead of cexp');
ok(/if \(z\.x < CX_EXP_LOW && !cx_isnan\(z\.y\)\) return CX_EXP_UNDER;/.test(L), 'cexp returns CX_EXP_UNDER below CX_EXP_LOW');
ok(/return cx_keeparg\(vec2\(m \* cx_cos\(t\), m \* cx_sin\(t\)\), z, s, t\);/.test(L), 'cpowr keeps its argument with its own s and t');
// cx_sc is the stand-in's one sine-and-cosine call: the accurate-trig renderer (SwiftShader) takes the one on cx_sincos, every other
// renderer the built-in one (GLSLRoots.KEEP_SC_ACCURATE takes KEEP_SC's place in LIB_ACCURATE)
const { KEEP_SC, KEEP_SC_ACCURATE } = GLSLRoots;
GLChain.useRenderer('SwiftShader');
ok(GLChain.LIB.includes(KEEP_SC_ACCURATE) && !GLChain.LIB.includes(KEEP_SC), 'the accurate-trig renderer\'s library has the accurate cx_sc');
GLChain.useRenderer('llvmpipe');
ok(GLChain.LIB.includes(KEEP_SC) && !GLChain.LIB.includes(KEEP_SC_ACCURATE), 'any other renderer\'s library has the built-in cx_sc');

console.log(`${fails ? 'FAIL' : 'ok'} t_keeparg: ${n - fails}/${n}`);
process.exit(fails ? 1 : 0);
