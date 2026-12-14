'use strict';
// The size of a few standard inverse programs, held: on Windows, ANGLE hands each program to Direct3D's compiler (FXC)
// with every call inlined, and the link time grows faster than that inlined size (about as its 1.7th power), so a program
// that grows makes every user there wait longer for a glide's exact frames. Each program is built offline
// (GLR._src.invSources) and sized as ci/fxc_size.js sizes the live ones (ci/glsl_inline.js: after the preprocessor, every
// call expanded). Each program's recorded size is held within MARGIN either way: a program that grows past it fails, and
// so does one that shrinks below it, until its row records the new size, so that a cut leaves no room for later growth
// to use unseen. A program with no carried colour (the walk alone: every plain inverse draw's) is held byte for byte: the sha1 of its
// preprocessed text, recorded, changes only with a change to the walk or the library it is built from.
// A row's recorded size moves with the code, by this rule (#3453). The largest is the largest carried row in this
// table at the head (the Mountain King's, about 124 KB today), so the line moves with it:
//   - a rise of up to 5 % is recorded as it is;
//   - over 5 %, a program of at least 80 % of the largest's size needs the link-time A/B of that program under FXC
//     (tools/example_link_time.js) before its row is re-recorded;
//   - over 5 %, a smaller program is re-recorded with the reason when its absolute rise is about 6 KB or less (5 % of
//     the largest); over about 6 KB it needs the A/B too, or is cut back.
//   node test/t_inverse_size.js
const vm = require('vm'), path = require('path');
const crypto = require('crypto');
const { inline, preprocess } = require('../ci/glsl_inline.js');
const { source } = require('./src_text');
const ctx = require('./lib/gl_vm').loadGL();
const { Funcs, Inverse, GLChain, GLR } = ctx;
vm.runInContext(source('seasong.js', path.join(__dirname, '..', 'src'), { esm: 'strip' }) + '\n;globalThis.SEASONG = SEASONG;', ctx, { filename: 'seasong.js' });
let fails = 0;
const ok = (name, pass, detail) => { if (!pass) { fails++; console.log('FAIL ' + name, detail === undefined ? '' : JSON.stringify(detail)); } };
// (the uniform vectors of Chrome on Direct3D 11, whose programs these are: the Mountain King's chain needs more than
// WebGL2's guaranteed minimum)
const UNIFORM_VECS = 1024;
const St = (type, params = {}) => ({ type, params: Object.assign(Funcs.defaults(type), params), on: true });
// the carried colour's program (the steps view's exact frames) of a glide into plane k at time t: step k standing for
// its homotopy at t (GLChain.buildInverse), drawn opaque, on the plane or on the globe; under Inside regions (the shapes'
// tests in), or with whole under Everywhere (IX_WHOLE: the whole plane, the steps view's default scope) -> the fragment
// stage's source
const { INV_CARRY: CARRY, INV_CARRY_WHOLE: CARRY_WHOLE } = GLR._src;
// the carried program's lean twin (IX_LEAN: the box range kind and ixKindLevel's other kinds out), as the draw of a formula shape with clip range
// kinds is asked for it (GLR.leanExtra, from the plan's range kinds and the shape's record)
const leanOf = (extra) => GLR.leanProbe.extra({ prep: { rspec: [] } }, { ok: true, kind: 7, stage: 0 }, extra, 1, false);
function glideProgram(steps, k, t, globe, whole) {
  const built = steps.map(Funcs.build), info = GLChain.build(steps, built, UNIFORM_VECS);
  const hom = Inverse.homOps(built[k - 1], t), bh = built.slice();
  bh[k - 1] = Inverse.homBuilt(built[k - 1], hom);
  const inverse = GLChain.buildInverse(steps, bh);
  const full = Object.assign({}, info, { inverse }), src = (extra) => GLR._src.invSources(GLR.inverseB(1), globe, [], extra, full)[1];
  const carried = whole ? CARRY_WHOLE : CARRY;
  return { ops: inverse.ops.map((o) => o.kind).join(','), fs: src(carried), lean: src(leanOf(carried)), plain: src(undefined) };
}
// the programs, with the ops they invert and their recorded sizes in KB (1 KB = 1024 characters inlined), each held
// within MARGIN of it. exp(sin z): the program its first exact frame waits for (t = 0.25: the
// homotopy halfway through sin), under Inside regions and under Everywhere (whole); the default example (Strip to disk)
// and the Mountain King: their first glide halfway, under Inside regions; a typed sum of ten terms, sin(z)/z and zeta:
// NEWT ops (Newton's method on the homotopy, which a typed formula the inverse does not recognise gets), halfway
const MARGIN = 0.01;
const SUM10 = 'sin(z)+cos(2z)+exp(z/3)+log(z+2)+z^5+1/(z-1)+sqrt(z)+tan(z/2)+sinh(z)+z^2*exp(-z)';
// (the Mountain King and the ten-term sum: the kept colour stage of the carried variants, the stand-ins of
// cx_keeparg and cx_keepargn at each kept power site. Their rows' rises, plane / globe, 118.86 to 124.29 KB and 120.90
// to 126.29 KB for the Mountain King: +5.43 / +5.39 KB, +4.6 / +4.5 %, near the 5 % line; 60.90 to 65.32 KB and
// 62.94 to 67.31 KB for the sum: +4.42 / +4.37 KB, +7.3 / +6.9 %, which at 65 KB is under 80 % of the largest's size
// and a rise under 6 KB)
const PROGRAMS = [
  { name: 'exp(sin z), glide 1 at t = 0.25', steps: [St('custom', { expr: 'exp(sin(z))' })], t: 0.25, ops: 'AFF,SIN,AFF', nc: { plane: '5d44876513e0', globe: 'a88dcdf84fa5' }, kb: { plane: 52.76, globe: 55.93 }, lean: { plane: 49.19, globe: 52.31 } },
  { name: 'exp(sin z), glide 1 at t = 0.25, Everywhere', steps: [St('custom', { expr: 'exp(sin(z))' })], t: 0.25, whole: true, ops: 'AFF,SIN,AFF', nc: { plane: '5d44876513e0', globe: 'a88dcdf84fa5' }, kb: { plane: 47.72, globe: 50.89 }, lean: { plane: 47.52, globe: 50.64 } },
  { name: 'the default example, glide 1', steps: [St('exp'), St('mobius', { a: '1', b: '-1', c: '1', d: '1' })], t: 0.5, ops: 'AFF,EXPM1,AFF,MOB', nc: { plane: 'f18bd320d7c2', globe: '87a053a69d4b' }, kb: { plane: 56.87, globe: 60.61 }, lean: { plane: 53.30, globe: 56.99 } },
  { name: 'the Mountain King, glide 1', steps: ctx.SEASONG.steps.map((s) => St(s.type, s.params)), t: 0.5, ops: 'MOB,X', nc: { plane: '939f854ac35c', globe: '8a113fe9e7cd' }, kb: { plane: 124.29, globe: 126.29 }, lean: { plane: 120.93, globe: 122.92 } },
  { name: 'a sum of ten terms, glide 1', steps: [St('custom', { expr: SUM10 })], t: 0.5, ops: 'NEWT', nc: { plane: '30b477b8c28e', globe: 'd068beb93aa4' }, kb: { plane: 65.32, globe: 67.31 }, lean: { plane: 61.95, globe: 63.94 } },
  { name: 'sin(z)/z, glide 1', steps: [St('custom', { expr: 'sin(z)/z' })], t: 0.5, ops: 'NEWT', nc: { plane: '30b477b8c28e', globe: 'd068beb93aa4' }, kb: { plane: 42.36, globe: 44.40 }, lean: { plane: 39.38, globe: 41.37 } },
  { name: 'zeta, glide 1', steps: [St('zeta')], t: 0.5, ops: 'NEWT', nc: { plane: '1e239d732f52', globe: '89f5007b9bcd' }, kb: { plane: 66.33, globe: 68.38 }, lean: { plane: 63.38, globe: 65.37 } },
];
const rows = [];
for (const p of PROGRAMS) {
  for (const view of ['plane', 'globe']) {
    const g = glideProgram(p.steps, 1, p.t, view === 'globe', !!p.whole);
    const kb = inline(g.fs).size / 1024, budget = p.kb[view] * (1 + MARGIN), floor = p.kb[view] * (1 - MARGIN);
    ok(`${p.name} (${view}): the program inverts ${p.ops}`, g.ops === p.ops, g.ops);
    ok(`${p.name} (${view}): ${kb.toFixed(2)} KB inlined, within its budget of ${budget.toFixed(2)} KB`, kb <= budget, { kb: +kb.toFixed(2), set: p.kb[view] });
    ok(`${p.name} (${view}): ${kb.toFixed(2)} KB inlined, under its recorded ${p.kb[view]} KB by more than ${MARGIN * 100} %: lower its recorded size to ${kb.toFixed(2)}`, kb >= floor, { kb: +kb.toFixed(2), set: p.kb[view] });
    const kl = inline(g.lean).size / 1024, lbudget = p.lean[view] * (1 + MARGIN), lfloor = p.lean[view] * (1 - MARGIN);
    ok(`${p.name} (${view}), lean: ${kl.toFixed(2)} KB inlined, within its budget of ${lbudget.toFixed(2)} KB`, kl <= lbudget, { kb: +kl.toFixed(2), set: p.lean[view] });
    ok(`${p.name} (${view}), lean: ${kl.toFixed(2)} KB inlined, under its recorded ${p.lean[view]} KB by more than ${MARGIN * 100} %: lower its recorded size to ${kl.toFixed(2)}`, kl >= lfloor, { kb: +kl.toFixed(2), set: p.lean[view] });
    ok(`${p.name} (${view}): the lean program is smaller than the full one (${kl.toFixed(2)} KB against ${kb.toFixed(2)})`, kl < kb, { lean: +kl.toFixed(2), full: +kb.toFixed(2) });
    const h = crypto.createHash('sha1').update(preprocess(g.plain).text).digest('hex').slice(0, 12);
    ok(`${p.name} (${view}): the program without a carried colour is unchanged (preprocessed text sha1 ${p.nc[view]})`, h === p.nc[view], { sha1: h });
    rows.push(`${p.name} (${view}) ${kb.toFixed(2)} KB, lean ${kl.toFixed(2)} KB`);
  }
}
console.log(rows.join('\n'));
console.log(fails ? `${fails} checks FAILED` : `the standard inverse programs are within ${MARGIN * 100} % of their recorded sizes`);
process.exit(fails ? 1 : 0);
