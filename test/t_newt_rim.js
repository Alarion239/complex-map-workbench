// Node check of the ray-seeded NEWT op's range level (src/newtray.js, InvOps.opNewt): the Douady-Hubbard map's and the
// Böttcher coordinate's glide H_t = (1 - t) u + t f(u) has a range that ends at its rim, H_t of the domain's edge, and a
// member over w carries its level against the rim (rimLevel), so a pixel by the rim is covered in part. For each step
// and t of CASES, along RAYS rays of w from far outside in towards the set: the last w with a member, w_e, found by
// bisection to EDGE_TOL; at the points FRACS of DEPTH outside it, every member has a finite level, which falls as w nears
// the rim and lies within RATIO of w's distance to w_e along the ray (a first-order distance: Koebe's theorem bounds a
// conformal map's distortion by 4, and the ray need not meet the rim square on). And a NEWT op of a step with no ray
// seed (the inverse Joukowski map's seeded one, a formula's generic one) keeps no level (Infinity). And the GPU's copy: the
// inverse program's uniform cell of each CASES op holds its rim (GLChain.buildInverse's fill, uInv[c].z, which the
// walker's level divides by) with a shape anchor set on the op, as a glide plan Everywhere sets one on every NEWT op of
// its homotopy (03-exact-images.js); the anchor is the ladder's, which a ray-seeded op does not walk. Run: node test/t_newt_rim.js
global.CX = require('../src/cx.js');
global.Expr = require('../src/parse.js');
global.Funcs = require('../src/funcs.js');
global.Region = require('../src/region.js');
global.Curves = require('../src/curves.js');
require('../src/recognize.js');
const Inverse = require('../src/inverse.js');
global.Inverse = Inverse;
const GLChain = require('../src/glsl.js');
const C = CX.C;
let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, info); } };
const St = (type, params = {}) => ({ type, params: Object.assign(Funcs.defaults(type), params), on: true });
const RAYS = 8, EDGE_TOL = 1e-6, DEPTH = 0.08, FRACS = [1, 0.5, 0.25, 0.1], RATIO = [0.25, 4];
// [name, step, t] (t where the rim is smooth at DEPTH's scale: at t = 0.5 the Douady-Hubbard map's is half the set's own
// fractal edge, which a ray meets again past its first crossing; the Böttcher coordinate at c = -1, a connected Julia set: rim 1; at c = 0.5, outside M: rim e^{G_c(0)})
const CASES = [['DH N 24', St('dh', { N: 24 }), 0.8], ['DH N 24', St('dh', { N: 24 }), 0.93], ['Böttcher c = -1', St('bottcher', { c: '-1', N: 24 }), 0.7], ['Böttcher c = 0.5', St('bottcher', { c: '0.5', N: 24 }), 0.7]];
const opAt = (st, t) => { const h = Inverse.homOps(Funcs.build(st), t); return h.ok && h.ops.length === 1 && h.ops[0].kind === 'NEWT' ? h.ops[0] : null; };
for (const [name, st, t] of CASES) {
  const op = opAt(st, t);
  check(`${name} at t = ${t}: one NEWT op with a ray seed and its rim`, !!op && op.p.rim >= 1, op && op.p);
  if (!op) continue;
  const has = (w) => op.pre(w).length > 0;
  for (let k = 0; k < RAYS; k++) {
    const a = 2 * Math.PI * (k + 0.3) / RAYS, dir = C(Math.cos(a), Math.sin(a)), at = (r) => CX.scale(dir, r);
    // (from r = 6, outside the rim, inwards to the last r with a member)
    let hi = 6, lo = 6;
    while (lo > 1e-3 && has(at(lo))) lo /= 1.25;
    if (has(at(lo))) continue;
    hi = lo * 1.25;
    while (hi - lo > EDGE_TOL) { const m = (hi + lo) / 2; if (has(at(m))) hi = m; else lo = m; }
    const lv = FRACS.map((f) => { const d = DEPTH * f, ms = op.pre(at(hi + d)); return { d, lvl: ms.length ? Math.min(...ms.map((e) => e.lvl)) : NaN }; });
    const tag = `${name} at t = ${t}, ray ${k} (rim at r ${hi.toFixed(4)})`;
    check(`${tag}: every member by the rim has a finite level`, lv.every((e) => Number.isFinite(e.lvl) && e.lvl > 0), JSON.stringify(lv));
    check(`${tag}: the level falls as w nears the rim`, lv.every((e, i) => i === 0 || e.lvl < lv[i - 1].lvl), JSON.stringify(lv));
    check(`${tag}: the level is w's distance to the rim to within a factor ${RATIO[1]}`, lv.every((e) => e.lvl / e.d >= RATIO[0] && e.lvl / e.d <= RATIO[1]), JSON.stringify(lv.map((e) => +(e.lvl / e.d).toFixed(3))));
  }
}
// (the GPU's copy, with an anchor on the op: the cell's z is the rim)
for (const [name, st, t] of CASES) {
  const b = Funcs.build(st), h = Inverse.homOps(b, t), op = h.ok && h.ops.find((o) => o.kind === 'NEWT');
  if (!op) continue;
  op.p.anchor = { re: 0, y0: -2, y1: 2 };
  const inv = GLChain.buildInverse([st], [Inverse.homBuilt(b, h)]), cell = inv.ok && inv.ops.find((o) => o.kind === 'NEWT').cell;
  const vals = inv.ok ? inv.fill(new Float64Array(4 * inv.slots)) : null;
  check(`${name} at t = ${t}: with a shape anchor on the op, the GPU's cell holds the rim`, !!vals && vals[4 * cell + 2] === op.p.rim, vals && JSON.stringify([...vals.slice(4 * cell, 4 * cell + 4)]));
}
// (no ray seed: the levels are the op's own, none)
for (const [name, st, w] of [['ijouk', St('ijouk'), C(0.3, 1.2)], ['z³ + z', St('custom', { expr: 'z^3+z', cut: 180 }), C(0.4, 0.7)]]) {
  const h = Inverse.homOps(Funcs.build(st), 0.6), op = h.ok && h.ops.find((o) => o.kind === 'NEWT');
  if (!op) continue;
  const ms = op.pre(w);
  check(`${name}: a NEWT op with no ray seed keeps no level`, ms.length > 0 && ms.every((e) => e.lvl === Infinity) && !op.p.rim, JSON.stringify(ms.map((e) => e.lvl)));
}
console.log(`${n} checks, ${bad} failed`);
process.exit(bad ? 1 : 0);
