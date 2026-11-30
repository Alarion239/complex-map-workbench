// Series reversion's table (src/reversion.js; #1937, round 2's design (a), the go/no-go PR): a step's preimages found
// by its table of local inverses against the exact ones. For Γ over the window [−4, 4] × [−3, 3] (800 px wide: a pixel
// is PX) with values in the same box, its poles given (0, −1, −2, …), and for z³ − 2z + 1:
// - every cell fits (no cell left out at the smallest size), and the critical points found are f's (Γ: −3.6353,
//   −2.6107, −1.5735, −0.5041 and 1.4616; the cubic: ±√(2/3));
// - for SAMPLES values v in the box, every exact preimage in the window (Newton from a seed grid, and from rings round
//   each pole, kept once each) is found by the table within HIT px, the table finds no point that is not one, and the
//   worst distance is at most TOL px (the build's tolerance, half a pixel);
// - the table, as the GPU would hold it, is at most MAX_BYTES (8 MB, the go/no-go's bar);
// - Γ's table built from CX.gammaInto (f at many points at once, in plain numbers) solves as the one built from CX.gamma
//   (the same preimages within TOL px), and CX.gammaInto is CX.gamma within GAMMA_REL at points across the window and
//   about its poles.
// The build's time is reported, not gated (its bar, 0.3 s in a worker, is measured on the PR).
// Run: node test/t_reversion.js   (exit code 1 on any failure)
global.CX = require('../src/cx.js');
const Reversion = require('../src/reversion.js');
const C = CX.C;
let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, typeof info === 'string' ? info : JSON.stringify(info)); } };
const PX = 8 / 800, TOL = 0.5, HIT = 2, SAMPLES = 40, MAX_BYTES = 8 * 1024 * 1024, GAMMA_REL = 1e-12;
const S = { x0: -4, x1: 4, y0: -3, y1: 3 };
const inS = (z) => z.re >= S.x0 && z.re <= S.x1 && z.im >= S.y0 && z.im <= S.y1;
// a seeded generator, so the values sampled are the same each run
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const cases = [
  {
    name: 'Γ', f: CX.gamma, df: (z) => CX.mul(CX.gamma(z), CX.digamma(z)), poles: Array.from({ length: 41 }, (_, k) => C(-k, 0)),
    crit: [-3.6353, -2.6107, -1.5735, -0.5041, 1.4616].map((x) => C(x, 0)),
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
  let refs = 0, missed = 0, extra = 0, worst = 0;
  for (let k = 0; k < SAMPLES; k++) {
    const v = C(S.x0 + rnd() * 8, S.y0 + rnd() * 6), a = exact(v), b = T.solve(v);
    refs += a.length;
    for (const z of a) { const d = Math.min(Infinity, ...b.map((q) => CX.abs(CX.sub(q, z)))); if (!(d <= HIT * PX)) missed++; else worst = Math.max(worst, d); }
    for (const q of b) if (!a.some((z) => CX.abs(CX.sub(q, z)) <= HIT * PX)) extra++;
  }
  console.log(`${cs.name}: ${refs} exact preimages of ${SAMPLES} values; the worst found ${(worst / PX).toFixed(3)} px off`);
  check(`${cs.name}: every exact preimage is found within ${HIT} px`, missed === 0 && refs > SAMPLES, { refs, missed });
  check(`${cs.name}: the table finds no point that is not a preimage`, extra === 0, { extra });
  check(`${cs.name}: the worst preimage found is at most ${TOL} px off`, worst <= TOL * PX, { px: worst / PX });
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
console.log(`${n - bad}/${n} passed`);
process.exit(bad ? 1 : 0);
