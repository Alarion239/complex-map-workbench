'use strict';
// tools/glsl_strip.js (#3065): the comments and unreached functions taken out of a program's source, and the stubs that take out what a plan's
// options reach only through a uniform-gated branch. A synthetic program for the text rules, and the inverse program the page builds for the
// default example for the stubs: each stub's function must still be in it, and taking it out must shrink the program the compiler sees
// (ci/glsl_inline.js: every call expanded).
//   node test/t_glsl_strip.js
const { strip, inject, options, STUBS } = require('../tools/glsl_strip.js');
const { inline, preprocess } = require('../ci/glsl_inline.js');
const ctx = require('./lib/gl_vm').loadGL();
const { Funcs, Inverse, GLChain, GLR } = ctx;
let fails = 0, rows = 0;
const ok = (name, pass, detail) => { rows++; if (!pass) { fails++; console.log('FAIL ' + name, detail === undefined ? '' : JSON.stringify(detail)); } };
const stripped = (src, opt) => { strip.missed = []; const out = strip(src, opt); return { out, missed: strip.missed.slice() }; };

const SRC = `precision highp float;
// a comment about used
float used(float x) { return x * 2.0; /* inline */ }
float deadHelper(float x) { return x + 1.0; }
float dead(float x) { return deadHelper(x); }
float gated(float x) {
  float s = 0.0;
  for (int i = 0; i < 3; i++) { s += helper(x); }
  return s;
}
float helper(float x) { return x * x; }
float split(float x) {
#ifdef OPT
  { return x; }
#else
  return x; }
float other() { {
#endif
  return 0.0;
}
void main() { gl_FragColor = vec4(used(1.0), gated(1.0), 0.0, 1.0); }
`;
{
  const a = stripped(SRC.replace(/float split[\s\S]*?\n}\n(?=void main)/, ''), {});
  ok('strip: an unreached function (and what only it reaches) and the comments go, the reached ones stay',
    !/dead/.test(a.out) && !/a comment|inline \*\//.test(a.out) && /float used/.test(a.out) && /float gated/.test(a.out) && /float helper/.test(a.out), a.out);
  const b = stripped(SRC.replace(/float split[\s\S]*?\n}\n(?=void main)/, ''), { stub: { gated: 'return 1.0;' } });
  ok('stub: the body of the named function is replaced and what only it reached goes', /float gated\(float x\) \{ return 1\.0; \}/.test(b.out) && !/helper/.test(b.out) && b.missed.length === 0, { out: b.out, missed: b.missed });
  const c = stripped(SRC, { stub: { split: 'return 0.0;' } });
  ok('stub: a body with a #else is left as it is, and named as missed', c.missed.join() === 'split' && /#else/.test(c.out), c.missed);
  const d = stripped(SRC.replace(/float split[\s\S]*?\n}\n(?=void main)/, ''), { stub: { nothere: 'return 0.0;' } });
  ok('stub: a name that is not defined is named as missed', d.missed.join() === 'nothere', d.missed);
  const e = stripped(SRC.replace(/float split[\s\S]*?\n}\n(?=void main)/, ''), { stub: { gated: 'return 1.0;' } });
  ok('strip: the same text again changes nothing', strip(e.out, {}) === e.out);
  ok('stub: a call of the function is not a definition', stripped('float f(float x) { return x; }\nvoid main() { float y = f(1.0); }\n', { stub: { main: '' } }).out.includes('void main() {  }'));
}
{
  const src = 'float f(float x, int rk) {\n  float s = 0.0;\n  if (rk == 1) { s = x; } else if (rk == 2) { s = x * 2.0; { s += 1.0; } } else if (rk == 3) { s = x * 3.0; } else { s = 0.0; }\n  return s;\n}\nvoid main() { gl_FragColor = vec4(f(1.0, 1)); }\n';
  const out = strip(src, { cut: ['rk == 2', 'rk == 3'] });
  ok('cut: the else-if blocks named by their condition go, the others stay, and the braces still match',
    !/x \* 2\.0|x \* 3\.0/.test(out) && /rk == 1\) \{ s = x; \} else \{ s = 0\.0; \}/.test(out) && (out.match(/\{/g) || []).length === (out.match(/\}/g) || []).length, out);
  strip.missed = []; strip.cut = 0;
  strip(src, { cut: ['rk == 2', 'rk == 9'] });
  ok('cut: the blocks cut are counted, and a condition that found none is named as missed', strip.cut === 1 && strip.missed.join() === 'cut rk == 9', { cut: strip.cut, missed: strip.missed });
}
{
  // (a function that only a macro's body calls: the use of the macro reaches it, as the compiler's preprocessor would)
  const src = `float hidden(float x) { return x * 2.0; }
float deepHidden(float x) { return x * 3.0; }
float dead(float x) { return x * 4.0; }
#define VIA(x) (hidden(x) + 1.0)
#define NEST(x) VIA(x) + deepHidden(x)
float used(float x) { return NEST(x); }
void main() { gl_FragColor = vec4(used(1.0)); }
`;
  const out = strip(src, {});
  ok('strip: a function that a macro calls stays (through a macro of macros too), an unreached one goes',
    /float hidden/.test(out) && /float deepHidden/.test(out) && !/float dead\(/.test(out), out);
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
// the inverse program of the default example's first glide, as t_inverse_size builds it
const St = (type, params = {}) => ({ type, params: Object.assign(Funcs.defaults(type), params), on: true });
function program() {
  const steps = [St('exp'), St('mobius', { a: '1', b: '-1', c: '1', d: '1' })];
  const built = steps.map(Funcs.build), info = GLChain.build(steps, built, 1024);
  const bh = built.slice();
  bh[0] = Inverse.homBuilt(built[0], Inverse.homOps(built[0], 0.5));
  const full = Object.assign({}, info, { inverse: GLChain.buildInverse(steps, bh) });
  return GLR._src.invSources(GLR.inverseB(1), false, [], GLR._src.INV_CARRY, full)[1];
}
const P = program(), base = inline(strip(P)).size;
ok('the program the stubs read is one of the big ones (40 kB or more)', P.length >= 40000, P.length);
const all = [];
for (const name of Object.keys(STUBS)) {
  all.push(name);
  const r = stripped(P, options([name])), size = inline(r.out).size;
  ok(`stub ${name}: every function it names is in the program, and its body goes`, r.missed.length === 0, r.missed);
  ok(`stub ${name}: the program the compiler sees is smaller by at least ${name === 'boxkind' ? 0.3 : 1} kB`, base - size >= (name === 'boxkind' ? 300 : 1000), { base, size });
}
{
  const r = stripped(P, options(all)), size = inline(r.out).size;
  ok('all the stubs together: nothing missed and the program is smaller by at least 5 kB', r.missed.length === 0 && base - size >= 5000, { base, size, missed: r.missed });
}
{
  let err = '';
  try { inject({ stub: ['nope'] }); } catch (e) { err = String(e.message); }
  ok('inject: an unknown stub name is an error that lists the names', /no stub named nope/.test(err) && Object.keys(STUBS).every((k) => err.includes(k)), err);
  ok('inject: with stubs the script carries them, without it carries none', inject({ stub: ['tieorder'] }).includes('ixTieOrder') && !inject().includes('ixTieOrder'));
}
console.log(fails ? `${fails} of ${rows} checks FAILED` : `t_glsl_strip: ${rows} passed, 0 failed`);
process.exit(fails ? 1 : 0);
