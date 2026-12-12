'use strict';
// GLSLRoots.KEEP_FNS's colour-evaluation helpers (#3341, #3367) run as JavaScript, for the unit tests: the #defines
// under CX_KEEP, and cx_keepout, cx_keepat, cx_keepexp, cx_keepln and cx_keepth, whose GLSL is written in the subset
// translated here (float locals, abs, min, max, clamp, exp, log, atan, cx_sc, cx_cos, cx_sin, vec2, ternaries). A
// vec2 they return has each component rounded to float32 and flushed to 0 under the least normal, as a GPU that
// flushes subnormals (llvmpipe, SwiftShader) gives it, so a stand-in whose component would be subnormal loses it
// here as it does there.
const LEAST_NORMAL = 1.17549435e-38;
const f = Math.fround;
const ftz = (v) => (Math.abs(v) < LEAST_NORMAL ? 0 : f(v));
// a float32 product of complex numbers, each product, difference and sum rounded and flushed (cmul on such a GPU)
const cmul32 = (a, b) => ({ x: ftz(ftz(ftz(a.x * b.x) - ftz(a.y * b.y))), y: ftz(ftz(ftz(a.x * b.y) + ftz(a.y * b.x))) });
// cx_ipow32's binary exponentiation of z to |k| by cmul32
const ipow32 = (z, k) => {
  let r = { x: 1, y: 0 }, b = z, e = k;
  for (let j = 0; j < 32; j++) {
    if (j > 0 && e <= 0) break;
    if (e & 1) r = cmul32(r, b);
    b = cmul32(b, b);
    e >>= 1;
  }
  return r;
};
// GLSL -> JavaScript, in this order: the declarations, the built-ins, the constants, the stand-in's sine and cosine,
// the rest
const JS = [
  [/\bfloat (\w+) =/g, 'let $1 ='], [/\babs\(/g, 'Math.abs('], [/\bmax\(/g, 'Math.max('], [/\bmin\(/g, 'Math.min('],
  [/\blog\(/g, 'Math.log('], [/\batan\(/g, 'Math.atan2('], [/\bCX_HALF_PI\b/g, 'Math.PI / 2'],
  [/\bCX_PI\b/g, 'Math.PI'],
  [/return (.+) \* cx_sc\((\w+)\)\.yx;/, 'return V(($1) * Math.cos($2), ($1) * Math.sin($2));'],
  [/\bexp\(/g, 'Math.exp('], [/\bcx_sc\(([^)]*)\)/g, 'V(Math.sin($1), Math.cos($1))'], [/\bvec2 (\w+) =/g, 'let $1 ='],
  [/\bcx_cos\(/g, 'Math.cos('], [/\bcx_sin\(/g, 'Math.sin('],
  [/\bclamp\(([^,]+), ([^,]+), ([^)]+)\)/g, 'Math.min(Math.max($1, $2), $3)'], [/\bvec2\(/g, 'V(']
];
// the helpers of KEEP_FNS text F: { defs, keepout(w, z), keepat(w, L, t), keepexp(z), keepln(z), keepth(z) },
// or { error }
function keepTwin(F) {
  const keep = F.slice(F.indexOf('#ifdef CX_KEEP'), F.indexOf('#else'));
  const defs = {};
  for (const m of keep.matchAll(/^#define (\w+) (.+)$/gm)) defs[m[1]] = m[2];
  const fn = (head) => {
    const i = keep.indexOf(head + ' {\n');
    if (i < 0) return null;
    const j = keep.indexOf('\n}\n', i);
    let src = keep.slice(i + head.length + 3, j);
    for (const [k, v] of Object.entries(defs)) src = src.replace(new RegExp('\\b' + k + '\\b', 'g'), v);
    for (const [re, to] of JS) src = src.replace(re, to);
    return src;
  };
  const out = fn('bool cx_keepout(vec2 w, vec2 z)'), at = fn('vec2 cx_keepat(vec2 w, float L, float t)');
  const ex = fn('vec2 cx_keepexp(vec2 z)'), ln = fn('float cx_keepln(vec2 z)'), th = fn('float cx_keepth(vec2 z)');
  if (!out || !at || !ex || !ln || !th) {
    return { error: 'KEEP_FNS lacks cx_keepout, cx_keepat, cx_keepexp, cx_keepln or cx_keepth under CX_KEEP', defs };
  }
  const V = (x, y = x) => ({ x: ftz(x), y: ftz(y) });
  // eslint-disable-next-line no-new-func
  const make = new Function('V', [
    `const cx_keepout = (w, z) => {\n${out}\n};`, `const cx_keepat = (w, L, t) => {\n${at}\n};`,
    `const cx_keepexp = (z) => {\n${ex}\n};`, `const cx_keepln = (z) => {\n${ln}\n};`,
    `const cx_keepth = (z) => {\n${th}\n};`,
    'return { keepout: cx_keepout, keepat: cx_keepat, keepexp: cx_keepexp, keepln: cx_keepln, keepth: cx_keepth };'
  ].join('\n'));
  return Object.assign({ defs }, make(V));
}
module.exports = { keepTwin, cmul32, ipow32, ftz, LEAST_NORMAL };
