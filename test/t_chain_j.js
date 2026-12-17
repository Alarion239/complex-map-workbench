// A chain's value with its derivative on the GPU (ChainJ, GLChain's chainRangeJ; #3514): a later plane's shape takes its
// points' images and their footprints' from it in the colour pass (gl.js's ixChain3, bk 0) in place of three
// finite-difference evaluations of the chain. No GPU here (test/steps_shape_chain_j_cmd.js draws it):
// (a) each step type with a derivative (Funcs.derivAst, which ChainJ.derivPlan writes as GLSL) is the step's derivative,
//     and so is a root's w / (n z) from its value w (ChainJ.stepPlan's): against the central difference of the step's
//     map, within J_TOL relative, at points of a grid where the map is smooth over the difference's span (the forward
//     and backward differences agree within SMOOTH: no cut, pole or branch point between them), every branch and cut
//     of root, log and powa;
// (b) chainRangeJ applies the maps in (a, b] as chainRange does, the same calls in the same order, so its value, the
//     shape's level, is chainRange's: its lines less the derivative's are chainRange's lines;
// (c) a chain gets chainRangeJ (CHAIN_J, in its sourceJ alone) exactly when every live step is one of ChainJ.J_TYPES
//     and none is a d/dz; one whose derivative cells would pass the uniform cap keeps its differences, and builds as it
//     would without them; a chain's source (every program's but a later plane's shape's) is the same with it or not;
// (d) a chain with chainRangeJ keeps its key, its source and its sourceJ when a step's parameters change, for every
//     J type and every parameter: the key holds none of chainRangeJ, so its code must follow from what the key holds.
// Run: node test/t_chain_j.js   (exit code 1 on any failure)
const ctx = require('./lib/gl_vm').loadGL();   // (gl.js: src/gl/*.js joined, as build.py does)
const { Funcs, GLChain, CX, Expr, ChainJ } = ctx;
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
// a root's derivative from its value, as chainRangeJ takes it
for (const p of [{}, { n: 3, k: 1 }, { n: 3, k: 2, cut: 90 }, { n: 5, k: 4, cut: -60 }]) CASES.push(['root', p, 'w']);
let compared = 0;
for (const [t, p, how] of CASES) {
  const b = Funcs.build(St(t, p));
  if (!b || b.error || !b.def) { check(`${t} ${JSON.stringify(p)}: builds`, false); continue; }
  let df;
  if (how === 'w') df = (z) => CX.scale(CX.div(b.f(z), z), 1 / b.vals.n);
  else {
    const d = Funcs.derivAst(b, { stable: true });
    if (!check(`${t} ${JSON.stringify(p)}: has a derivative`, !!d && !d.error, d && d.error)) continue;
    df = Expr.compile(d.ast, { theta: d.cut * Math.PI / 180 });
  }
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
  check(`${t} ${JSON.stringify(p)}${how ? ' from its value' : ''}: the derivative is the map's, within ${J_TOL} relative (${k} points)`, k > 0 && worst <= J_TOL, { worst, at });
}
check('(a) points compared', compared > 1000, compared);

// (b), (c)
const jOf = (src) => { const m = src.match(/vec2 chainRangeJ\(vec2 z, int a, int b, out vec2 d\) \{\n([\s\S]*?)\n\}/); return m ? m[1] : null; };
const rawOf = (src) => { const m = src.match(/vec2 chainRange\(vec2 z, int a, int b\) \{\n([\s\S]*?)\n\}/); return m ? m[1] : null; };
const CHAINS = [
  [['root', { n: 3, cut: 180, k: 0 }], ['sin']], [['root', { n: 3, cut: 180, k: 0 }], ['exp']], [['exp'], ['mobius'], ['sin']],
  [['powa', { k: 1 }], ['log', { k: 1 }]], [['tan'], ['arcsin'], ['joukowski'], ['pown', { n: 3 }]],
];
// a step's line in chainRangeJ less its derivative: chainRange's line
const VAL = [[/\{ (?:vec2 \w+_q = [^;]*; )?d = cmul\([^;]*\); (z = \w+_f\(z\);) \}/, '$1'],
  [/\{ vec2 (\w+)_w = \1_f\(z\); d = cmul\([^;]*\); z = \1_w; \}/, 'z = $1_f(z);']];
for (const c of CHAINS) {
  const steps = c.map(([t, p]) => St(t, p)), info = GLChain.build(steps, steps.map(Funcs.build)), tag = c.map(([t]) => t).join(' then ');
  const j = jOf(info.sourceJ), raw = rawOf(info.sourceJ);
  if (!check(`(c) ${tag}: chainRangeJ, CHAIN_J, in sourceJ alone`, !!j && info.sourceJ.includes('#define CHAIN_J 1') && !/CHAIN_J|chainRangeJ/.test(info.source))) continue;
  // its lines less the derivative's: each `if (guard) { d = ...; z = P_f(z); }` is chainRange's `if (guard) z = P_f(z);`
  const asRaw = j.split('\n').filter((l) => !/^\s*d = vec2\(1\.0, 0\.0\);$/.test(l)).map((l) => VAL.reduce((a, [re, to]) => a.replace(re, to), l)).join('\n');
  check(`(b) ${tag}: chainRangeJ's value is chainRange's (the same calls in the same order)`, asRaw === raw, { asRaw, raw });
  check(`(b) ${tag}: chainRangeJ takes every map's derivative`, j.split('\n').filter((l) => l.includes(' && b >= ')).every((l) => l.includes('d = cmul(')));
}
for (const c of [[['conj'], ['sin']], [['sin'], ['deriv']], [['dh']], [['rational'], ['log', { k: 1 }]], [['custom'], ['sin']], [['zeta']], [['ijouk']]]) {
  const steps = c.map(([t, p]) => St(t, p)), info = GLChain.build(steps, steps.map(Funcs.build));
  check(`(c) ${c.map(([t]) => t).join(' then ')}: no chainRangeJ (a step not in J_TYPES, or a d/dz)`, info.sourceJ === info.source && !info.source.includes('CHAIN_J'));
}
{
  // (a chain at the cap: its plain cells fit and its derivative's do not; it builds, with no chainRangeJ, as with none.
  // Its source is the source of the chain with chainRangeJ, to the byte: only sourceJ, a later plane's shape's, has it)
  const steps = [St('root', { n: 3, cut: 180, k: 0 }), St('sin')], built = steps.map(Funcs.build);
  const withJ = GLChain.build(steps, built, 1e9);
  const info = GLChain.build(steps, built, withJ.slots - 1 + GLChain.OTHER_UNIFORM_VECS);
  check('(c) one slot short of its derivative\'s cells: builds without chainRangeJ, in fewer slots', !!info && info.sourceJ === info.source && !jOf(info.source) && info.slots < withJ.slots, info && [info.slots, withJ.slots]);
  check('(c) a chain\'s source is the same with chainRangeJ (in sourceJ) and without it', !!info && info.source === withJ.source && info.key === withJ.key);
}
// (d) every J type: each parameter of its defaults set in turn to each of a few values (the default, special cases:
// 0, 1, 2, a negative, an imaginary or complex number, the cuts 0, 90 and -45, every choice), the others at their
// defaults, then before sin: one key, one source and one sourceJ, with chainRangeJ, across them all. A J type with
// fewer than two cases of a parameter (one that builds none but its default), or with no case at all, fails
const TRY = {
  cx: () => ['0', '1', '2', '-1.5', '3i', '-0.5+2i'],
  int: (p) => [p.def, 0, 1, 2, 3, 7, -3, 64, 4096].filter((v) => (p.min === undefined || v >= p.min) && (p.max === undefined || v <= p.max)),
  angle: () => [180, 0, 90, -45],
  choice: (p) => p.choices.map((c) => c[0]),
};
let dCases = 0;
for (const t of ChainJ.J_TYPES) {
  const def = Funcs.DEFS[t];
  if (!check(`(d) ${t}: a step type`, !!def)) continue;
  const cases = [{}];
  for (const p of def.params || []) {
    const vals = (TRY[p.type] || (() => []))(p).filter((v, i, a) => a.indexOf(v) === i);
    const built = vals.filter((v) => { const b = Funcs.build(St(t, { [p.key]: v })); return b && !b.error; });
    check(`(d) ${t}: its parameter ${p.key} (${p.type}) has at least two cases`, built.length >= 2, { vals, built });
    for (const v of built) cases.push({ [p.key]: v });
  }
  const infos = cases.map((p) => { const steps = [St(t, p), St('sin')]; return GLChain.build(steps, steps.map(Funcs.build)); });
  const has = infos.every((i) => i && jOf(i.sourceJ));
  const same = has && infos.every((i) => i.key === infos[0].key && i.source === infos[0].source && i.sourceJ === infos[0].sourceJ);
  dCases += cases.length;
  check(`(d) ${t} then sin over ${cases.length} cases: chainRangeJ, one key, one source and one sourceJ`, same,
    infos.map((i, n) => (i && (i.key !== infos[0].key || i.source !== infos[0].source || i.sourceJ !== infos[0].sourceJ) ? cases[n] : null)).filter(Boolean));
}
check('(d) every J type has its cases', dCases >= ChainJ.J_TYPES.size, dCases);
console.log(`t_chain_j: ${n - bad} passed, ${bad} failed (${compared} points compared, ${dCases} parameter cases)`);
process.exit(bad ? 1 : 0);
