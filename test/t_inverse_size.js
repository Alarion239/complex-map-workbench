'use strict';
// The size of a few standard inverse programs, held: on Windows, ANGLE hands each program to Direct3D's compiler (FXC)
// with every call inlined, and the link time grows faster than that inlined size (about as its 1.7th power), so a program
// that grows makes every user there wait longer for a glide's exact frames. Each program is built offline
// (GLR._src.invSources) and sized as ci/fxc_size.js sizes the live ones (ci/glsl_inline.js: after the preprocessor, every
// call expanded). Each program's recorded size is held within MARGIN either way: a program that grows past it fails, and
// so does one that shrinks below it, until its row records the new size, so that a cut leaves no room for later growth
// to use unseen. A program with no carried colour (the walk alone: every plain inverse draw's) is held token for token: the
// sha1 of its expanded text (ci/glsl_inline.js's expanded: preprocessed, every macro expanded, one space between tokens),
// recorded, changes only with a change to the code the compiler is given, not with a comment, a layout or a macro's name.
// A row's recorded size moves with the code, by this rule (#3453). The largest is the largest carried row in this
// table at the head (the Mountain King's, about 96 KB today), so the line moves with it:
//   - a rise of up to 5 % is recorded as it is;
//   - over 5 %, a program of at least 80 % of the largest's size needs the link-time A/B of that program under FXC
//     (tools/example_link_time.js) before its row is re-recorded;
//   - over 5 %, a smaller program is re-recorded with the reason when its absolute rise is about 5 KB or less (5 % of
//     the largest); over about 5 KB it needs the A/B too, or is cut back.
//   node test/t_inverse_size.js
const vm = require('vm'), path = require('path');
const crypto = require('crypto');
const { inline, expanded } = require('../ci/glsl_inline.js');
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
// tests in), or with whole under Everywhere (IX_WHOLE: the whole plane, the steps view's default scope) in its lazy
// variant (IX_LAZY, the larger: a glide draws it there once GLR.warmLazy has made it; Inside regions draws eagerly) ->
// the fragment stage's source
const { INV_CARRY: CARRY, INV_CARRY_WHOLE: CARRY_WHOLE } = GLR._src, lazy = (extra) => Object.assign({ lazy: true }, extra);
// the carried program's lean twin (IX_LEAN: the box range kind and ixKindLevel's other kinds out), as the draw of a formula shape with clip range
// kinds is asked for it (GLR.leanExtra, from the plan's range kinds and the shape's record)
const leanOf = (extra) => GLR.leanProbe.extra({ prep: { rspec: [] } }, { ok: true, kind: 7, stage: 0 }, extra, 1, false);
function glideProgram(steps, k, t, globe, whole) {
  const built = steps.map(Funcs.build), info = GLChain.build(steps, built, UNIFORM_VECS);
  const hom = Inverse.homOps(built[k - 1], t), bh = built.slice();
  bh[k - 1] = Inverse.homBuilt(built[k - 1], hom);
  const inverse = GLChain.buildInverse(steps, bh);
  const full = Object.assign({}, info, { inverse }), src = (extra) => GLR._src.invSources(GLR.inverseB(1), globe, [], extra, full)[1];
  const carried = whole ? lazy(CARRY_WHOLE) : CARRY;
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
// (the plain programs' pins, nc: the walk's text with a copy drawn alone that skips the shape where its share is none
// (#3560); with it sin(z)/z's plane row rose 42.36 to 42.83 KB, +1.1 %, under the 5 % line)
// (and with a copy drawn alone that draws a member's band, casing and fill where its share is more than half, #3565:
// each row within 0.2 % of its size)
// (and with ixRangeLog's mode 1 walking only the members within dl of the branch's window, #3402: the walk alone
// changes, its pin; each row within 1 % of its size)
// (every row: the compositing buffer's union of stacked members that cover one part of a pixel, ixSameSet, ixLayerA
// through ixCompA, ixRest's run and ixRestFold, in the composite, the early stop's front (ixDK) and the walk's tail; the
// walk alone changes with them (its pin). Rises, measured on the lazy variant (GLR.setLazyShade(true)): the Mountain King
// +3.62 / +3.61 KB (+2.9 / +2.8 %), under the 5 % line; the others +3.6 to +4.3 KB (+5.2 to +8.8 %), each under 80 % of
// the largest's size on that variant (130.42 KB) and a rise under 6 KB)
// (the carried programs are the default's, which shades each candidate on admission: they hold no IX_LAZY block, so each
// links about 1.38 KB (1.1 to 2.9 %) smaller than the lazy variant's, GLR.setLazyShade(true), at the same ops; the
// largest, the Mountain King's globe row, is 131.60 KB)
// (every row: the sheet key's C¹ ramp on its pole terms (keyRamp, #3423) in place of a hard max(0, t), in ixSheetKey
// and ixKeyExp; the walk alone changes with it (its pin). Each row +0.27 KB, at most +0.6 %, under the 5 % line)
// (every row: the hue's fade near float32's floor in dcolorAt and pwheelF with their weight hueW (#3379); the walk alone
// changes with it (its pin). Each row +1.51 KB, 1.2 to 3.3 %, under the 5 % line)
// (every row: the Arb palettes' colour as a mean over the argument's footprint, arbc's one fetch of the 3-D texture of the prefiltered
// palette and argFoot (#3863). Each row +0.71 KB, 0.5 to 1.5 %, under the 5 % line)
// (every row: argFoot's guard for a w that is not finite, and its use by the Landscape's argument lines (#3760), about +0.03 KB a row)
// (and the walker's stop test and loop end as functions, ixStopsAt and ixCapped, for two periodic families' stop and
// leaf total (#3187), with the stop's uniforms in the walk's library: the rows with an AFF op
// rose about 0.16 KB, under 0.3 %, and their lean twins about 0.1 KB, and the others' sizes held; the Everywhere
// row's lean twin links 0.5 KB under its full program, as IX_LEAN's ixKindLevel cut does in the others)
// (and the Everywhere rows in their lazy variant, which a glide draws once GLR.warmLazy has made it (#3629): +1.38 KB,
// 2.6 %, under the 5 % line; Inside regions draws eagerly, its rows held)
// (every row: sawAA takes fract(x) first (#3887), a different token text in the walk's patterns and the colour; the sizes move by under 0.01 KB)
// (every row: the sheet key's distance term by keyLog2p1 (#3939), a series in place of log2(1.0 + x): +0.24 KB a row,
// under 0.5 %)
// (every row: a glide's fading poles of F_{b-1} leave the key in a carried colour's pass, the start layer's macros
// (#3267, 02-glsl-inverse-fade.js): +0.14 KB a row, under 0.3 %; the programs without a carried colour are the same
// token for token)
// (the Mountain King: its log sum's run of 14 terms one loop, with clog called from 3 sites, not 29 (src/glsllogs.js, #4044):
// -35.46 KB a row, -27 %; the others' sizes held)
const PROGRAMS = [
  { name: 'exp(sin z), glide 1 at t = 0.25', steps: [St('custom', { expr: 'exp(sin(z))' })], t: 0.25, ops: 'AFF,SIN,AFF', nc: { plane: '36bff4b6fb1e', globe: 'c6767afb492f' }, kb: { plane: 59.62, globe: 62.74 }, lean: { plane: 55.75, globe: 58.87 } },
  { name: 'exp(sin z), glide 1 at t = 0.25, Everywhere', steps: [St('custom', { expr: 'exp(sin(z))' })], t: 0.25, whole: true, ops: 'AFF,SIN,AFF', nc: { plane: '36bff4b6fb1e', globe: 'c6767afb492f' }, kb: { plane: 55.96, globe: 59.08 }, lean: { plane: 55.46, globe: 58.58 } },
  { name: 'the default example, glide 1', steps: [St('exp'), St('mobius', { a: '1', b: '-1', c: '1', d: '1' })], t: 0.5, ops: 'AFF,EXPM1,AFF,MOB', nc: { plane: '8b644177e649', globe: '5948f1d27ea8' }, kb: { plane: 63.73, globe: 67.41 }, lean: { plane: 59.87, globe: 63.55 } },
  { name: 'the Mountain King, glide 1', steps: ctx.SEASONG.steps.map((s) => St(s.type, s.params)), t: 0.5, ops: 'MOB,X', nc: { plane: 'f5e78d6a5a5b', globe: '3f4cc0797e65' }, kb: { plane: 94.49, globe: 96.48 }, lean: { plane: 91.12, globe: 93.11 } },
  { name: 'a sum of ten terms, glide 1', steps: [St('custom', { expr: SUM10 })], t: 0.5, ops: 'NEWT', nc: { plane: 'a2e209e2ee01', globe: 'd6d5e8bc5652' }, kb: { plane: 70.97, globe: 72.96 }, lean: { plane: 67.61, globe: 69.60 } },
  { name: 'sin(z)/z, glide 1', steps: [St('custom', { expr: 'sin(z)/z' })], t: 0.5, ops: 'NEWT', nc: { plane: 'a2e209e2ee01', globe: 'd6d5e8bc5652' }, kb: { plane: 48.40, globe: 50.39 }, lean: { plane: 45.03, globe: 47.03 } },
  { name: 'zeta, glide 1', steps: [St('zeta')], t: 0.5, ops: 'NEWT', nc: { plane: 'bb37d68a0919', globe: '9647307746b0' }, kb: { plane: 72.40, globe: 74.39 }, lean: { plane: 69.03, globe: 71.03 } },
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
    const h = crypto.createHash('sha1').update(expanded(g.plain)).digest('hex').slice(0, 12);
    ok(`${p.name} (${view}): the program without a carried colour is unchanged (expanded text sha1 ${p.nc[view]})`, h === p.nc[view], { sha1: h });
    rows.push(`${p.name} (${view}) ${kb.toFixed(2)} KB, lean ${kl.toFixed(2)} KB`);
  }
}
console.log(rows.join('\n'));
console.log(fails ? `${fails} checks FAILED` : `the standard inverse programs are within ${MARGIN * 100} % of their recorded sizes`);
process.exit(fails ? 1 : 0);
