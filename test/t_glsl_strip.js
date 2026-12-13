'use strict';
// tools/glsl_strip.js (#3065): the comments and unreached functions taken out of a program's source. The preprocessor lines around a
// function stay with the program: a cut that took an #ifdef along with the function after it would leave its #else or #endif.
//   node test/t_glsl_strip.js
const { strip } = require('../tools/glsl_strip.js');
const { preprocess } = require('../ci/glsl_inline.js');
let fails = 0, rows = 0;
const ok = (name, pass, detail) => { rows++; if (!pass) { fails++; console.log('FAIL ' + name, detail === undefined ? '' : JSON.stringify(detail)); } };
const SRC = `precision highp float;
// a comment about used
float used(float x) { return x * 2.0; /* inline */ }
float deadHelper(float x) { return x + 1.0; }
float dead(float x) { return deadHelper(x); }
float gated(float x) { return helper(x); }
float helper(float x) { return x * x; }
void main() { gl_FragColor = vec4(used(1.0), gated(1.0), 0.0, 1.0); }
`;
{
  const out = strip(SRC, {});
  ok('strip: an unreached function (and what only it reaches) and the comments go, the reached ones stay',
    !/dead/.test(out) && !/a comment|inline \*\//.test(out) && /float used/.test(out) && /float gated/.test(out) && /float helper/.test(out), out);
  ok('strip: the same text again changes nothing', strip(out, {}) === out);
}
{
  // (an unreached function right after an #ifdef, a reached one before its #endif: the cut leaves the #ifdef in its place)
  const src = `float used(float x) { return x; }
#ifdef OPT
float deadFirst(float x) { return x + 1.0; }
float usedLater(float x) { return x - 1.0; }
#else
float usedElse(float x) { return x * 2.0; }
#endif
float deadAfterIf(float x) { return x * 3.0; }
void main() { gl_FragColor = vec4(used(1.0), usedLater(1.0), usedElse(1.0), 1.0); }
`;
  const out = strip(src, {});
  let err = '';
  try { preprocess(out); } catch (e) { err = e.message; }
  const n = (re) => (out.match(re) || []).length;
  ok('strip: the preprocessor line before an unreached function stays, and the result preprocesses',
    err === '' && n(/^#ifdef/gm) === 1 && n(/^#else/gm) === 1 && n(/^#endif/gm) === 1 && !/dead/.test(out) && /usedLater/.test(out) && /usedElse/.test(out), { err, out });
}
console.log(fails ? `${fails} of ${rows} checks FAILED` : `t_glsl_strip: ${rows} passed, 0 failed`);
process.exit(fails ? 1 : 0);
