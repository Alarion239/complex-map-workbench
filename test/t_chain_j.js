// A chain's value with its derivative on the GPU (ChainJ, GLChain's chainRangeJ; #3514): a later plane's shape takes its
// points' images and their footprints' from it in the colour pass (gl.js's ixChain3, bk 0) in place of three
// finite-difference evaluations of the chain. No GPU here (test/steps_shape_chain_j_cmd.js draws it):
// (a) each step type with a derivative (Funcs.derivAst, which ChainJ.derivPlan writes as GLSL) is the step's derivative:
//     against the central difference of the step's map, within J_TOL relative, at points of a grid where the map is
//     smooth over the difference's span (the forward and backward differences agree within SMOOTH: no cut, pole or
//     branch point between them), every branch and cut of root, log and powa;
// (b) chainRangeJ applies the maps in (a, b] as chainRange does, the same calls in the same order, so its value, the
//     shape's level, is chainRange's: its lines less the derivative's are chainRange's lines;
// (c) a chain gets chainRangeJ (CHAIN_J) exactly when every live step has a derivative and none is a d/dz; one whose
//     derivative cells would pass the uniform cap keeps its differences, and builds as it would without them.
// Run: node test/t_chain_j.js   (exit code 1 on any failure)
const ctx = require('./lib/gl_vm').loadGL();   // (gl.js: src/gl/*.js joined, as build.py does)
const { Funcs, GLChain, CX, Expr } = ctx;
const { C } = CX;
let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, typeof info === 'string' ? info : JSON.stringify(info)); } return ok; };
const St = (type, params = {}, on = true) => ({ type, params: Object.assign(Funcs.defaults(type), params), on });
const J_TOL = 1e-6, SMOOTH = 1e-3, H = 1e-6;
// the types with no derivative of their own: they keep the differences
const NO_J = new Set(['dh', 'bottcher', 'conj', 'deriv']);

// (a)
const PTS = [];
for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) PTS.push(C(0.37 * i + 0.011, 0.41 * j + 0.017));
const CASES = Object.keys(Funcs.DEFS).filter((t) => !NO_J.has(t)).map((t) => [t, {}]);
for (const k of [1, 2]) CASES.push(['root', { n: 3, k }], ['root', { n: 3, k, cut: 90 }]);
CASES.push(['log', { k: 1 }], ['log', { cut: 45 }], ['powa', { k: 1 }]);
let compared = 0;
for (const [t, p] of CASES) {
  const b = Funcs.build(St(t, p));
  if (!b || b.error || !b.def) { check(`${t} ${JSON.stringify(p)}: builds`, false); continue; }
  const d = Funcs.derivAst(b, { stable: true });
  if (!check(`${t} ${JSON.stringify(p)}: has a derivative`, !!d && !d.error, d && d.error)) continue;
  const df = Expr.compile(d.ast, { theta: d.cut * Math.PI / 180 });
  let worst = 0, at = null, k = 0;
  for (const z of PTS) {
    const f0 = b.f(z), fp = b.f(CX.add(z, C(H, 0))), fm = b.f(CX.sub(z, C(H, 0)));
    if (![f0, fp, fm].every(CX.isFin)) continue;
    const fwd = CX.scale(CX.sub(fp, f0), 1 / H), bwd = CX.scale(CX.sub(f0, fm), 1 / H), cd = CX.scale(CX.sub(fp, fm), 1 / (2 * H));
    if (CX.abs(CX.sub(fwd, bwd)) > SMOOTH * Math.max(1, CX.abs(cd))) continue;
    const an = df(z);
    const e = CX.abs(CX.sub(an, cd)) / Math.max(1, CX.abs(cd));
    k++;
    if (!(e <= worst)) { worst = e; at = [z.re, z.im]; }
  }
  compared += k;
  check(`${t} ${JSON.stringify(p)}: the derivative is the map's, within ${J_TOL} relative (${k} points)`, k > 0 && worst <= J_TOL, { worst, at });
}
check('(a) points compared', compared > 1000, compared);

// (b), (c)
const jOf = (src) => { const m = src.match(/vec2 chainRangeJ\(vec2 z, int a, int b, out vec2 d\) \{\n([\s\S]*?)\n\}/); return m ? m[1] : null; };
const rawOf = (src) => { const m = src.match(/vec2 chainRange\(vec2 z, int a, int b\) \{\n([\s\S]*?)\n\}/); return m ? m[1] : null; };
const CHAINS = [
  [['root', { n: 3, cut: 180, k: 0 }], ['sin']], [['root', { n: 3, cut: 180, k: 0 }], ['exp']], [['exp'], ['mobius'], ['sin']],
  [['rational'], ['log', { k: 1 }]], [['custom'], ['zeta']],
];
for (const c of CHAINS) {
  const steps = c.map(([t, p]) => St(t, p)), info = GLChain.build(steps, steps.map(Funcs.build)), tag = c.map(([t]) => t).join(' then ');
  const j = jOf(info.source), raw = rawOf(info.source);
  if (!check(`(c) ${tag}: chainRangeJ, CHAIN_J`, !!j && info.source.includes('#define CHAIN_J 1'))) continue;
  // its lines less the derivative's: each `if (guard) { d = ...; z = P_f(z); }` is chainRange's `if (guard) z = P_f(z);`
  const asRaw = j.split('\n').filter((l) => !/^\s*d = vec2\(1\.0, 0\.0\);$/.test(l)).map((l) => l.replace(/\{ d = cmul\(\w+_df\(z\), d\); (z = \w+_f\(z\);) \}/, '$1')).join('\n');
  check(`(b) ${tag}: chainRangeJ's value is chainRange's (the same calls in the same order)`, asRaw === raw, { asRaw, raw });
  check(`(b) ${tag}: chainRangeJ takes every map's derivative`, steps.every((s, i) => j.includes(`cxs${i + 1}_df(z)`)));
}
for (const c of [[['conj'], ['sin']], [['sin'], ['deriv']], [['dh']]]) {
  const steps = c.map(([t, p]) => St(t, p)), info = GLChain.build(steps, steps.map(Funcs.build));
  check(`(c) ${c.map(([t]) => t).join(' then ')}: no chainRangeJ (a step with no derivative, or a d/dz)`, !jOf(info.source) && !info.source.includes('CHAIN_J'));
}
{
  // (a chain at the cap: its plain cells fit and its derivative's do not; it builds, with no chainRangeJ, as with none)
  const steps = [St('root', { n: 3, cut: 180, k: 0 }), St('sin')], built = steps.map(Funcs.build);
  const withJ = GLChain.build(steps, built, 1e9);
  const info = GLChain.build(steps, built, withJ.slots - 1 + GLChain.OTHER_UNIFORM_VECS);
  check('(c) one slot short of its derivative\'s cells: builds without chainRangeJ, in fewer slots', !!info && !jOf(info.source) && info.slots < withJ.slots, info && [info.slots, withJ.slots]);
}
console.log(`t_chain_j: ${n - bad} passed, ${bad} failed (${compared} points compared)`);
process.exit(bad ? 1 : 0);
