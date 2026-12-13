'use strict';
// The lean variant of the inverse program (#3065, lever A′): IX_LEAN compiles out what a plan whose range kinds are {none, clip} and whose
// shape is a formula (kind 7) never reaches: the box range kind (`rk == 2`, in ixRangeAdd and ixRangeLog) and the other shape kinds'
// level code (ixKindLevel). Without IX_LEAN the program is as it was: the text rows hold that, and the sha1 of a program's preprocessed text
// (t_inverse_size holds the walk's) does not move.
//   node test/t_lean_inverse.js
const crypto = require('crypto');
const { preprocess } = require('../ci/glsl_inline.js');
const ctx = require('./lib/gl_vm').loadGL();
const { Funcs, Inverse, GLChain, GLR } = ctx;
let fails = 0, rows = 0;
const ok = (name, pass, detail) => { rows++; if (!pass) { fails++; console.log('FAIL ' + name, detail === undefined ? '' : JSON.stringify(detail)); } };
const St = (type, params = {}) => ({ type, params: Object.assign(Funcs.defaults(type), params), on: true });
// the default example's first glide's inverse program, as t_inverse_size builds it
const steps = [St('exp'), St('mobius', { a: '1', b: '-1', c: '1', d: '1' })];
const built = steps.map(Funcs.build), info = GLChain.build(steps, built, 1024);
const bh = built.slice();
bh[0] = Inverse.homBuilt(built[0], Inverse.homOps(built[0], 0.5));
const full = Object.assign({}, info, { inverse: GLChain.buildInverse(steps, bh) });
const source = (extra) => GLR._src.invSources(GLR.inverseB(1), false, [], extra, full)[1];
const text = (extra) => preprocess(source(extra)).text;
const sha = (t) => crypto.createHash('sha1').update(t).digest('hex').slice(0, 12);
const lean = (extra) => Object.assign({ pre: '', main: '' }, extra, { pre: ((extra && extra.pre) || '') + '#define IX_LEAN 1\n' });
const { INV_CARRY: CARRY, INV_CARRY_WHOLE: WHOLE } = GLR._src;
for (const [name, extra] of [['the carried colour', CARRY], ['the whole plane\'s', WHOLE], ['the walk alone', undefined]]) {
  const f = text(extra), l = text(lean(extra));
  ok(`${name}: the program with no IX_LEAN holds the box range kind and every shape kind's level code`, /rk == 2/.test(f) && /kind == 8\b/.test(f) && /kind == 6\b/.test(f));
  ok(`${name}: IX_LEAN takes out the box range kind (rk == 2) and ixKindLevel's kinds, and keeps the clip range kind`, !/rk == 2/.test(l) && !/kind == 8\b/.test(l) && !/kind == 6\b/.test(l) && /rk == 1/.test(l));
  ok(`${name}: IX_LEAN's program is shorter by at least 2 kB (preprocessed)`, f.length - l.length >= 2000, { full: f.length, lean: l.length });
  ok(`${name}: the same program built twice is the same text (the sha1 pins mean something)`, sha(f) === sha(text(extra)));
}
console.log(fails ? `${fails} of ${rows} checks FAILED` : `t_lean_inverse: ${rows} passed, 0 failed`);
process.exit(fails ? 1 : 0);
