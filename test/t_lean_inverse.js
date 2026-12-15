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
// the predicate: what a draw is about to set decides the variant. A formula shape (kind 7) and range kinds none or clip are lean; every
// other is full, and the reason is named
{
  const { refusal, extra: pick, key } = GLR.leanProbe;
  const rec = (o) => Object.assign({ ok: true, kind: 7, stage: 0, edge: null }, o);
  const st = (rspec, o) => Object.assign({ prep: { rspec } }, o);
  const none = undefined, clip = { kind: 'clip' };
  ok('lean: a formula shape and no range kind', refusal(st([none, none]), rec()) === null);
  ok('lean: a formula shape and clip range kinds (the default page\'s)', refusal(st([clip, none]), rec()) === null && refusal(st([none, clip, none, none]), rec()) === null);
  ok('full (rk): a box range kind', refusal(st([clip, { kind: 'box' }]), rec()) === 'rk');
  ok('full (rk): a branch range kind', refusal(st([{ kind: 'branch' }]), rec()) === 'rk');
  ok('full (rk): a root\'s sector range kind', refusal(st([{ kind: 'sector' }]), rec()) === 'rk');
  ok('full (kind): a shape other than a formula (a disc, a polygon, a curve)', [1, 2, 3, 4, 5, 6, 8, 11, 16, 20].every((k) => refusal(st([clip]), rec({ kind: k })) === 'kind'));
  ok('full (kind): a formula shape strokes its dashed edge (uShape.x 16)', refusal(st([clip], { edge: { dash: [4, 4] } }), rec({ stage: 1, edge: { nPts: 3, ptsOff: 0 } })) === 'kind'
    && refusal(st([clip], { edge: { dash: [4, 4], tint: [0, 0, 0, 1] } }), rec({ stage: 1, edge: { nPts: 3, ptsOff: 0 } })) === null);
  ok('full (none): a draw with no usable shape record', refusal(st([clip]), null) === 'none' && refusal(st([clip]), rec({ ok: false })) === 'none');
  // the choice of the program: the lean twin of a carried program, once per extra, and nothing else changes
  const lt = pick(st([clip]), rec(), CARRY);
  ok('the choice: an admitted draw of a carried program takes its lean twin (carried, IX_LEAN in its source, a stable object)',
    lt !== CARRY && lt.lean === true && lt.carry === true && lt.pre.includes('#define IX_LEAN 1') && pick(st([none]), rec(), CARRY) === lt);
  ok('the choice: a refused draw, a forced full draw (st.full) and a program that is not a carried one keep their extra',
    pick(st([{ kind: 'box' }]), rec(), CARRY) === CARRY && pick(st([clip], { full: true }), rec(), CARRY) === CARRY && pick(st([clip]), rec(), undefined) === undefined
    && pick(st([clip]), rec(), { carry: true, nrPass: true, pre: '', main: 'x' }).lean === undefined);
  // the key of the program: the lean mark is in the id of every carried variant, and the plain draw's is not touched
  const variants = [CARRY, WHOLE, GLR._src.INV_CARRY_STAGED, GLR._src.INV_CARRY_CZ, GLR._src.INV_CARRY_STAGED_CZ, GLR._src.INV_CARRY_WHOLE_CZ].filter(Boolean);
  ok('the key: every carried variant\'s lean twin has a key of its own', variants.length >= 3 && variants.every((e) => key(pick(st([clip]), rec(), e)) !== key(e) && /lean/.test(key(pick(st([clip]), rec(), e)))), variants.length);
  ok('the key: a plain draw (no extra) keeps the key it had and is never lean', key(undefined) === '' && pick(st([clip]), rec(), undefined) === undefined);
}
// ixKindLevel's callers are the two the lean variant's exactness rests on: ixLevelAt (the shape's level at a point of a later plane) and
// ixShapePx (the shape's level at a pixel). A formula shape (kind 7) takes the formula's own path in both under IX_FORMS, and without it reaches
// ixKindLevel's last return, the one IX_LEAN keeps; a third caller would have to be checked before the lean variant drops the other kinds
{
  const { functions } = require('../ci/glsl_inline.js');
  const fns = functions(text(GLR._src.INV_CARRY_STAGED)), callers = [...fns].filter(([n, f]) => n !== 'ixKindLevel' && /\bixKindLevel\(/.test(f.body)).map(([n]) => n).sort();
  ok('ixKindLevel is called by exactly ixLevelAt and ixShapePx', callers.join() === 'ixLevelAt,ixShapePx', callers);
  const kl = fns.get('ixKindLevel').body, tail = kl.slice(kl.lastIndexOf('return'));
  ok('ixKindLevel\'s last return is the one a kind 7 reaches, and IX_LEAN\'s whole body', /return vec3\(-1\.0, 0\.0, 0\.0\);\s*\}?\s*$/.test(tail) && !/kind == 7/.test(kl));
}
// the switch back to full (LEAN_VARIANT, 06-inverse-lean.js), read from a build whose constant is edited (the edits argument of test/lib/gl_vm.js): with it false every draw takes the full variant, the plan the predicate admits among them
{
  const off = require('./lib/gl_vm').loadGL([{ file: 'gl.js', from: 'const LEAN_VARIANT = true;', to: 'const LEAN_VARIANT = false;' }]).GLR.leanProbe;
  const on = GLR.leanProbe, st = { prep: { rspec: [] } }, rec = { ok: true, kind: 7, stage: 0 };
  ok('the switch on: a draw the predicate admits asks for the lean twin', on.extra(st, rec, CARRY, 1, false) !== CARRY && on.key(on.extra(st, rec, CARRY, 1, false)) !== on.key(CARRY));
  ok('the switch off: the same draw asks for the full program (the extra itself, its key the full one\'s)', off.extra(st, rec, CARRY, 1, false) === CARRY && off.key(off.extra(st, rec, CARRY, 1, false)) === off.key(CARRY));
}
console.log(fails ? `${fails} of ${rows} checks FAILED` : `t_lean_inverse: ${rows} passed, 0 failed`);
process.exit(fails ? 1 : 0);
