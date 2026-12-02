// Series reversion's table (src/reversion.js; #1937, round 2's design (a), the go/no-go PR): a step's preimages found
// by its table of local inverses against the exact ones. For Γ over the window [−4, 4] × [−3, 3] (800 px wide: a pixel
// is PX) with values in the same box, its poles given (0, −1, −2, …), and for z³ − 2z + 1:
// - every cell fits (no cell left out at the smallest size), and the critical points found are f's in S and within a
//   quarter of its size of it (Γ: −5.6672, −4.6532, −3.6353, −2.6107, −1.5735, −0.5041 and 1.4616; the cubic: ±√(2/3));
// - for SAMPLES values v in the box, and for REAL values on the real axis (where f is real, so their real preimages lie
//   on the edges cells share), every exact preimage in the window (Newton from a seed grid, and from rings round each
//   pole, kept once each) is found by the table within HIT px and only once, the table finds no point that is not one,
//   and the worst distance is at most TOL px (the build's tolerance, half a pixel);
// - the table, as the GPU would hold it, is at most MAX_BYTES (8 MB, the go/no-go's bar);
// - Γ's table built from CX.gammaInto (f at many points at once, in plain numbers) solves as the one built from CX.gamma
//   (the same preimages within TOL px), and CX.gammaInto is CX.gamma within GAMMA_REL at points across the window and
//   about its poles.
// - the index pruned (Reversion's prune, #2901), on the tables a glide of Γ's zoom about p = 2 asks for (the window at s 90
//   and at s 22.5, with a disc of radius 0.9 Inside regions: steps_glide_rev's scene): every value's preimages and their
//   derivatives are the unpruned index's, in the same order, at a grid of PRUNE_GRID² values over V and PRUNE_NEAR values
//   within 0.05 of Γ(2) = 1 (where a zoom's early frames put every pixel's value); the leaves there list at most
//   PRUNE_LEAF cells (unpruned, 42 and 78), and the index's references are at most PRUNE_REFS times the unpruned's.
// The build's time is reported, not gated (its bar, 0.3 s in a worker, is measured on the PR).
// Run: node test/t_reversion.js   (exit code 1 on any failure)
global.CX = require('../src/cx.js');
const Reversion = require('../src/reversion.js');
const C = CX.C;
let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, typeof info === 'string' ? info : JSON.stringify(info)); } };
const PX = 8 / 800, TOL = 0.5, HIT = 2, SAMPLES = 40, REAL = 41, MAX_BYTES = 8 * 1024 * 1024, GAMMA_REL = 1e-12;
const S = { x0: -4, x1: 4, y0: -3, y1: 3 };
const inS = (z) => z.re >= S.x0 && z.re <= S.x1 && z.im >= S.y0 && z.im <= S.y1;
// a seeded generator, so the values sampled are the same each run
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const cases = [
  {
    name: 'Γ', f: CX.gamma, df: (z) => CX.mul(CX.gamma(z), CX.digamma(z)), poles: Array.from({ length: 41 }, (_, k) => C(-k, 0)),
    crit: [-5.6672, -4.6532, -3.6353, -2.6107, -1.5735, -0.5041, 1.4616].map((x) => C(x, 0)),
  },
  {
    name: 'z³ − 2z + 1', f: (z) => CX.add(CX.sub(CX.mul(z, CX.mul(z, z)), CX.mul(C(2, 0), z)), C(1, 0)), df: (z) => CX.sub(CX.mul(C(3, 0), CX.mul(z, z)), C(2, 0)), poles: [],
    crit: [C(Math.sqrt(2 / 3), 0), C(-Math.sqrt(2 / 3), 0)],
  },
];
for (const cs of cases) {
  const T = Reversion.build({ f: cs.f, df: cs.df, S, V: S, tol: TOL * PX, K: 10, poles: cs.poles });
  console.log(`${cs.name}: ${T.stats.cells} cells (${T.stats.puiseux} Puiseux, ${T.stats.pole} about poles), ${(T.bytes / 1024).toFixed(0)} KB, built in ${T.stats.ms.toFixed(0)} ms from ${T.stats.evals} evaluations`);
  check(`${cs.name}: every cell fits`, T.stats.failed === 0, T.failedAt);
  check(`${cs.name}: the critical points found are f's`, T.critical.length === cs.crit.length && cs.crit.every((q) => T.critical.some((z) => CX.abs(CX.sub(z, q)) < 1e-3)), T.critical.map((z) => CX.fmt(z, 5)));
  check(`${cs.name}: the table is at most ${MAX_BYTES} bytes`, T.bytes <= MAX_BYTES, T.bytes);
  // (the exact preimages: Newton from a seed grid over the window and from rings round each pole, each kept once)
  const seeds = [];
  for (let i = 0; i <= 160; i++) for (let j = 0; j <= 120; j++) seeds.push(C(S.x0 + (i * 8) / 160, S.y0 + (j * 6) / 120));
  for (const q of cs.poles.filter((p) => inS(p))) for (let a = 0; a < 48; a++) for (const r of [0.005, 0.02, 0.06, 0.15]) seeds.push(C(q.re + r * Math.cos((a * Math.PI) / 24), q.im + r * Math.sin((a * Math.PI) / 24)));
  const exact = (v) => {
    const out = [], ctr = { n: 0 };
    for (const s0 of seeds) { const z = Reversion.newton(cs.f, cs.df, v, s0, 1e-13, ctr); if (z && inS(z) && !out.some((q) => CX.abs(CX.sub(q, z)) < 1e-6)) out.push(z); }
    return out;
  };
  // (the table's preimages of the values vs against the exact ones: refs exact, missed, extra (found, not a preimage),
  // twice (an exact preimage found more than once within HIT px) and the worst distance)
  const compare = (vs) => {
    const r = { refs: 0, missed: 0, extra: 0, twice: 0, worst: 0 };
    for (const v of vs) {
      const a = exact(v), b = T.solve(v);
      r.refs += a.length;
      for (const z of a) {
        const ds = b.map((q) => CX.abs(CX.sub(q, z))), d = Math.min(Infinity, ...ds), near = ds.filter((x) => x <= HIT * PX).length;
        if (!(d <= HIT * PX)) r.missed++; else r.worst = Math.max(r.worst, d);
        if (near > 1) r.twice += near - 1;
      }
      for (const q of b) if (!a.some((z) => CX.abs(CX.sub(q, z)) <= HIT * PX)) r.extra++;
    }
    return r;
  };
  const box = compare(Array.from({ length: SAMPLES }, () => C(S.x0 + rnd() * 8, S.y0 + rnd() * 6)));
  console.log(`${cs.name}: ${box.refs} exact preimages of ${SAMPLES} values; the worst found ${(box.worst / PX).toFixed(3)} px off`);
  check(`${cs.name}: every exact preimage is found within ${HIT} px`, box.missed === 0 && box.refs > SAMPLES, box);
  check(`${cs.name}: the table finds no point that is not a preimage`, box.extra === 0, box);
  check(`${cs.name}: no preimage is found twice`, box.twice === 0, box);
  check(`${cs.name}: the worst preimage found is at most ${TOL} px off`, box.worst <= TOL * PX, { px: box.worst / PX });
  // (real values: f is real on the real axis, which is an edge of the quadtree's cells, so a real value's real
  // preimages lie on edges that two cells share)
  const axis = compare(Array.from({ length: REAL }, (_, k) => C(-3.9 + (7.8 * k) / (REAL - 1), 0)));
  console.log(`${cs.name}: ${axis.refs} exact preimages of ${REAL} real values; the worst found ${(axis.worst / PX).toFixed(3)} px off`);
  check(`${cs.name}: every exact preimage of a real value is found within ${HIT} px, once`, axis.missed === 0 && axis.twice === 0 && axis.refs > REAL, axis);
  check(`${cs.name}: for real values, no point that is not a preimage, and the worst at most ${TOL} px off`, axis.extra === 0 && axis.worst <= TOL * PX, axis);
}
// (CX.gammaInto against CX.gamma, and the table it builds)
{
  const N = 2000, re = new Float64Array(N), im = new Float64Array(N), oR = new Float64Array(N), oI = new Float64Array(N);
  for (let i = 0; i < N; i++) { const near = i % 4 === 0, k = Math.floor(rnd() * 5); re[i] = near ? -k + 0.02 * (rnd() - 0.5) : S.x0 + rnd() * 8; im[i] = near ? 0.02 * (rnd() - 0.5) : S.y0 + rnd() * 6; }
  CX.gammaInto(re, im, oR, oI, N);
  let worst = 0;
  for (let i = 0; i < N; i++) { const g = CX.gamma(C(re[i], im[i])); worst = Math.max(worst, Math.hypot(g.re - oR[i], g.im - oI[i]) / Math.hypot(g.re, g.im)); }
  check(`CX.gammaInto is CX.gamma within ${GAMMA_REL} (relative)`, worst <= GAMMA_REL, { worst });
  const g = cases[0], A = Reversion.build({ f: g.f, df: g.df, S, V: S, tol: TOL * PX, K: 10, poles: g.poles }), B = Reversion.build({ f: g.f, df: g.df, fInto: CX.gammaInto, S, V: S, tol: TOL * PX, K: 10, poles: g.poles });
  let differ = 0;
  for (let k = 0; k < SAMPLES; k++) {
    const v = C(S.x0 + rnd() * 8, S.y0 + rnd() * 6), a = A.solve(v), b = B.solve(v);
    if (a.length !== b.length || a.some((z) => !b.some((q) => CX.abs(CX.sub(q, z)) <= TOL * PX))) differ++;
  }
  console.log(`Γ by CX.gammaInto: built in ${B.stats.ms.toFixed(0)} ms (by CX.gamma ${A.stats.ms.toFixed(0)} ms)`);
  check(`Γ's table from CX.gammaInto solves as the one from CX.gamma (the same preimages within ${TOL} px)`, differ === 0, { differ });
}
// (the pruned index against the unpruned one)
{
  const PRUNE_GRID = 300, PRUNE_NEAR = 20000, PRUNE_LEAF = 24, PRUNE_REFS = 1.2;
  const g = cases[0], p = C(2, 0), fp = CX.gamma(p);
  const asks = [
    { tag: 's 90', S: { x0: -1.35, x1: 2, y0: -1.35, y1: 1.35 }, V: { x0: -7.691678574363462, x1: 6.691678574363462, y0: -6.125011907696796, y1: 6.125011907696796 }, tol: { px: 1 / 180, D: 4.302615483633182 } },
    { tag: 's 22.5', S: { x0: -1.3759201747777499, x1: 2, y0: -1.3759201747777499, y1: 1.3759201747777499 }, V: { x0: -29.238234019722153, x1: 28.238234019722153, y0: -24.471567353055487, y1: 24.471567353055487 }, tol: { px: 1 / 45, D: 4.355394624590654 } },
  ];
  for (const q of asks) {
    const o = { f: g.f, df: g.df, fInto: CX.gammaInto, poles: g.poles, S: q.S, V: q.V, K: 10, tol: (z) => q.tol.px * Math.max(0.05, CX.abs(CX.sub(z, p)) / q.tol.D) };
    const A = Reversion.build(Object.assign({ prune: false }, o)), B = Reversion.build(o);
    const same = (v) => { const a = A.solveD(v), b = B.solveD(v); return a.length === b.length && a.every((m, i) => m.z.re === b[i].z.re && m.z.im === b[i].z.im && m.d.re === b[i].d.re && m.d.im === b[i].d.im); };
    let differ = 0, total = 0, near = 0;
    for (let j = 0; j < PRUNE_GRID; j++) for (let i = 0; i < PRUNE_GRID; i++) { total++; if (!same(C(q.V.x0 + (i + rnd()) * (q.V.x1 - q.V.x0) / PRUNE_GRID, q.V.y0 + (j + rnd()) * (q.V.y1 - q.V.y0) / PRUNE_GRID))) differ++; }
    for (let k = 0; k < PRUNE_NEAR; k++) { total++; const a = rnd() * 2 * Math.PI, d = 0.05 * Math.sqrt(rnd()), v = C(fp.re + d * Math.cos(a), fp.im + d * Math.sin(a)); if (!same(v)) differ++; }
    // (the most cells a value within 0.05 of Γ(2) scans: its leaf's)
    const leafOf = (T, v) => { const { starts, counts, BUCKETS: NB, V } = T.packed, bw = (V.x1 - V.x0) / NB, bh = (V.y1 - V.y0) / NB; const i = Math.floor((v.re - V.x0) / bw), j = Math.floor((v.im - V.y0) / bh); let bi = j * NB + i, x0 = V.x0 + i * bw, y0 = V.y0 + j * bh, w = bw, h = bh; while (counts[bi] < 0) { w /= 4; h /= 4; const ci = Math.min(3, Math.max(0, Math.floor((v.re - x0) / w))), cj = Math.min(3, Math.max(0, Math.floor((v.im - y0) / h))); x0 += ci * w; y0 += cj * h; bi = starts[bi] + cj * 4 + ci; } return counts[bi]; };
    for (let k = 0; k < 2000; k++) { const a = rnd() * 2 * Math.PI, d = 0.05 * Math.sqrt(rnd()); near = Math.max(near, leafOf(B, C(fp.re + d * Math.cos(a), fp.im + d * Math.sin(a)))); }
    const refs = [A.packed.refs.length, B.packed.refs.length];
    console.log(`Γ's zoom table at ${q.tag}: built in ${A.stats.ms.toFixed(0)} ms unpruned; references ${refs[0]} -> ${refs[1]}, leaves near Γ(2) at most ${near} cells`);
    check(`Γ's zoom table at ${q.tag}: pruned, every value's preimages and derivatives are the unpruned table's, in order (${total} values)`, differ === 0, { differ, total });
    check(`Γ's zoom table at ${q.tag}: pruned, a value within 0.05 of Γ(2) scans at most ${PRUNE_LEAF} cells, and the references are at most ${PRUNE_REFS} times the unpruned's`, near <= PRUNE_LEAF && refs[1] <= PRUNE_REFS * refs[0], { near, refs });
  }
}
console.log(`${n - bad}/${n} passed`);
process.exit(bad ? 1 : 0);
