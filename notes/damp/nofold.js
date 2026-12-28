'use strict';
// damp's no-fold row (the brief's row 1 on #3898 / #4105), by hand: node notes/damp/nofold.js [nr] (mesh rings and
// angles, default 400). For each case and fall-off, at each s of SS, over the points w of a polar source mesh that are
// away from f's cuts (kit.js offCuts: a margin of 10⁻³ (1 + |w|)) and whose image H_s(w) is in the case's window:
// - n, the points checked, and neg, those where det J <= 0 (J: H_s's real Jacobian, kit.js jacobian);
// - min, the least shape 2 det J / |J|² (1 conformal, below 0 a fold) and the w where it is;
// - fold, the share of the window's cells covered by the images of mesh quads whose four corners are away from the cuts
//   and one of them is a fold point.
// And sup χ, the largest chordal distance from H_s(w) to f(w) at s = 1 − 3·10⁻⁴ over the whole mesh (row 2).
// Cases: example 15's formula part on its desk glide pane (s = 3u on the glide's first sub-step); the two whole formulas
// of #4105 on |x| <= 3, |y| <= 2. Fall-offs: damp (g(a) = a, the panel's), the brief's one retune (g(a) = a^0.5) and
// the straight line (g = 1), which is analytic and cannot fold (the control).
const K = require('./kit');
const N = +process.argv[2] || 400;
const SS = [0.03, 0.1, 0.2, 0.3, 0.45, 0.6, 0.75, 0.9, 0.96, 0.99, 1 - 3e-4];
const FALLS = { damp: K.DAMP_FALL, 'a^0.5': K.fallPow(0.5), line: K.fallPow(0) };
const CASES = [
  { name: 'example 15 part', ...K.seasong(), W: K.paneWindow(K.EX15_PANE), nx: 218, ny: 141, maxd: 0.25, lo: -3, hi: 12 },
  ...['\\log(z-i)+z', '2\\log(z-i)+3\\log(z+1)'].map((e) => ({ name: e, ...K.whole(e), W: { x0: -3, x1: 3, y0: -2, y1: 2 }, nx: 150, ny: 100, maxd: 0.5, lo: -3, hi: 8 })),
];
const fmt = (v) => `${+v.re.toPrecision(4)}${v.im < 0 ? '−' : '+'}${+Math.abs(v.im).toPrecision(4)}i`;
for (const c of CASES) {
  const mesh = K.polarMesh(N, N, c.lo, c.hi), V = mesh.pts.map(c.f), D = mesh.pts.map(c.df), off = K.offCuts(c.f, c.df);
  const away = mesh.pts.map((w, i) => off(w, V[i], D[i]));
  console.log(`\n${c.name}: ${mesh.pts.length} mesh points, ${(100 * away.filter(Boolean).length / away.length).toFixed(1)} % away from the cuts`);
  for (const [fname, fall] of Object.entries(FALLS)) {
    const B = K.blend(fall), J = K.jacobian(fall);
    let sup = 0;
    mesh.pts.forEach((w, i) => { sup = Math.max(sup, K.chi(B(1 - 3e-4, w, V[i]), V[i])); });
    console.log(`  ${fname}: sup χ at s = 1 − 3e-4: ${sup.toPrecision(3)}`);
    for (const s of SS) {
      const Y = mesh.pts.map((w, i) => B(s, w, V[i])), neg = new Uint8Array(mesh.pts.length);
      let n = 0, nn = 0, min = Infinity, at = null;
      mesh.pts.forEach((w, i) => {
        if (!away[i] || !K.inWindow(Y[i], c.W)) return;
        const sh = K.shape(J(s, w, V[i], D[i]));
        n++;
        if (sh <= 0) { nn++; neg[i] = 1; }
        if (sh < min) { min = sh; at = w; }
      });
      const g = new Uint8Array(c.nx * c.ny);
      for (let i = 0; i < mesh.nr; i++) {
        for (let j = 0; j < mesh.na; j++) {
          const q = mesh.quad(i, j);
          if (q.every((k) => away[k]) && q.some((k) => neg[k])) K.fillQuad(q.map((k) => Y[k]), c.W, c.nx, c.ny, c.maxd, (k) => { g[k] = 1; });
        }
      }
      const fold = g.reduce((a, b) => a + b, 0) / g.length;
      console.log(`    s ${s.toFixed(4)}: n ${n}, neg ${nn}, min ${min.toFixed(4)} at w = ${at ? fmt(at) : '-'}, fold ${(100 * fold).toFixed(2)} %`);
    }
  }
}
