// Whole formulas: the share of pane points that break in time, under the zoom (Funcs' generic zoom, as built), the
// straight line and damp (rho 1), plain and after a 1/z step. Two measures, both over t = k/NT, k = 0..NT:
//  M1 (source side, the consultant's on #4105): a 99 x 99 grid of z over |x| <= 3, |y| <= 2; w1 = z (plain) or 1/z;
//     the point's image y_k = H_{t_k}(w1); it breaks when some step d_k = |y_{k+1} - y_k| is over 1 plane unit and
//     over 20 times the larger of its neighbours d_{k-1}, d_{k+1}. z = 0 under 1/z (w1 = infinity) is left out.
//  M2 (pane side): a polar mesh of z (|z| 1e-6 .. 3.61, NR x NA), quads inside the window; at each step k the quads
//     whose vertices move more than 1 plane unit between t_k and t_{k+1} are rasterised at t_k and t_{k+1} onto a
//     150 x 100 grid of the window (0.04 units a cell), leaving out quads whose image is wider than MAXD there (they
//     straddle a cut at that t: the formula's own break in space). M2 is the largest share of cells so covered in one
//     step; any, the share of cells so covered in some step. KS=sel: the steps of SEL only (a finer mesh: NR, NA).
const R = '/home/user/wt-4192/src/';
global.CX = require(R + 'cx.js'); global.Expr = require(R + 'parse.js'); global.Funcs = require(R + 'funcs.js');
const { C } = CX;
const NT = +process.env.NT || 2000, NR = +process.env.NR || 160, NA = +process.env.NA || 160, MAXD = 0.5;
const X0 = -3, X1 = 3, Y0 = -2, Y1 = 2, NX = 150, NY = 100;
const FORMS = (process.env.FORMS || 'log(z-i)+z;2log(z-i)+3log(z+1)').split(';');
const PATHS = (process.argv[2] || 'zoom,line,damp').split(',');
const PRE = (process.argv[3] || 'plain,inv').split(',');
const inv = (z) => { const d = z.re * z.re + z.im * z.im; return C(z.re / d, -z.im / d); };
function pathOf(b, kind) {
  const f = b.f;
  if (kind === 'zoom') return (t) => b.hom(t);
  if (kind === 'line') return (t) => (t >= 1 ? f : (w) => { const v = f(w); return C((1 - t) * w.re + t * v.re, (1 - t) * w.im + t * v.im); });
  return (t) => (t <= 0 ? (w) => w : t >= 1 ? f : (w) => { const v = f(w), a = Math.hypot(1, Math.hypot(w.re, w.im)), be = t / ((1 - t) / a + t); return C(w.re + be * (v.re - w.re), w.im + be * (v.im - w.im)); });
}
function m1(H, pre) {
  const pts = [];
  for (let i = 0; i < 99; i++) for (let j = 0; j < 99; j++) { const z = C(-3 + 6 * i / 98, -2 + 4 * j / 98); if (pre === 'inv' && z.re === 0 && z.im === 0) continue; pts.push(pre === 'inv' ? inv(z) : z); }
  const n = pts.length, D = new Float64Array(NT * n);
  let prev = pts.map(H(0));
  for (let k = 0; k < NT; k++) { const cur = pts.map(H((k + 1) / NT)); for (let p = 0; p < n; p++) { const a = prev[p], b = cur[p]; const v = Math.hypot(b.re - a.re, b.im - a.im); D[k * n + p] = Number.isNaN(v) ? Infinity : v; } prev = cur; }
  let brk = 0, worst = 0, tmin = 1, tmax = 0;
  for (let p = 0; p < n; p++) {
    const d = []; for (let k = 0; k < NT; k++) d.push(D[k * n + p]);
    let hit = false;
    for (let k = 0; k < NT; k++) {
      const nb = Math.max(k > 0 ? d[k - 1] : 0, k + 1 < NT ? d[k + 1] : 0);
      if (d[k] > 1 && d[k] > 20 * nb) { hit = true; worst = Math.max(worst, d[k]); tmin = Math.min(tmin, k / NT); tmax = Math.max(tmax, k / NT); }
    }
    if (hit) brk++;
  }
  return { share: +(100 * brk / n).toFixed(1), n, worst: +worst.toFixed(1), t: brk ? [tmin, tmax] : null };
}
function m2(H, pre) {
  const rr = []; for (let i = 0; i <= NR; i++) rr.push(Math.pow(10, -6 + (Math.log10(3.61) + 6) * i / NR));
  const Z = [];
  for (let i = 0; i <= NR; i++) for (let j = 0; j < NA; j++) { const a = 2 * Math.PI * j / NA; Z.push(C(rr[i] * Math.cos(a), rr[i] * Math.sin(a))); }
  const inW = (z) => z.re >= X0 && z.re <= X1 && z.im >= Y0 && z.im <= Y1;
  const quads = [];
  for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const q = [i * NA + j, i * NA + (j + 1) % NA, (i + 1) * NA + (j + 1) % NA, (i + 1) * NA + j]; if (q.every((k) => inW(Z[k]))) quads.push(q); }
  const W = Z.map((z) => (pre === 'inv' ? inv(z) : z));
  const any = new Uint8Array(NX * NY);
  let best = 0, bestT = null, prev = W.map(H(0));
  const tri = (a, b, c, g) => {
    const i0 = Math.max(0, Math.floor((Math.min(a.re, b.re, c.re) - X0) / (X1 - X0) * NX)), i1 = Math.min(NX - 1, Math.floor((Math.max(a.re, b.re, c.re) - X0) / (X1 - X0) * NX));
    const j0 = Math.max(0, Math.floor((Math.min(a.im, b.im, c.im) - Y0) / (Y1 - Y0) * NY)), j1 = Math.min(NY - 1, Math.floor((Math.max(a.im, b.im, c.im) - Y0) / (Y1 - Y0) * NY));
    const ar = (b.re - a.re) * (c.im - a.im) - (b.im - a.im) * (c.re - a.re); if (!(i0 <= i1 && j0 <= j1) || ar === 0) return;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = X0 + (i + 0.5) * (X1 - X0) / NX, y = Y0 + (j + 0.5) * (Y1 - Y0) / NY;
      const d1 = ((b.re - a.re) * (y - a.im) - (b.im - a.im) * (x - a.re)) / ar, d2 = ((c.re - b.re) * (y - b.im) - (c.im - b.im) * (x - b.re)) / ar, d3 = ((a.re - c.re) * (y - c.im) - (a.im - c.im) * (x - c.re)) / ar;
      if (d1 >= 0 && d2 >= 0 && d3 >= 0) g[j * NX + i] = 1;
    }
  };
  const fin = (v) => Number.isFinite(v.re) && Number.isFinite(v.im);
  const put = (Y, q, g) => { const p = q.map((k) => Y[k]); if (!p.every(fin)) return; let d = 0; for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) d = Math.max(d, Math.hypot(p[a].re - p[b].re, p[a].im - p[b].im)); if (d > MAXD) return; tri(p[0], p[1], p[2], g); tri(p[0], p[2], p[3], g); };
  // (KS=sel: only the steps k of SEL, each from its own t_k: the last 20 steps and every 100th, for a finer mesh)
  const SEL = [...Array.from({ length: 20 }, (_, i) => i * 100), ...Array.from({ length: 20 }, (_, i) => NT - 20 + i)];
  const KS = process.env.KS === 'sel' ? SEL : Array.from({ length: NT }, (_, k) => k);
  for (const k of KS) {
    if (process.env.KS === 'sel') prev = W.map(H(k / NT));
    const cur = W.map(H((k + 1) / NT));
    const mv = new Uint8Array(W.length);
    for (let p = 0; p < W.length; p++) { const a = prev[p], b = cur[p]; mv[p] = !(Math.hypot(b.re - a.re, b.im - a.im) <= 1) ? 1 : 0; }
    const g = new Uint8Array(NX * NY);
    let m = 0;
    for (const q of quads) if (mv[q[0]] || mv[q[1]] || mv[q[2]] || mv[q[3]]) { m++; put(prev, q, g); put(cur, q, g); }
    if (m) { let s = 0; for (let c = 0; c < g.length; c++) { s += g[c]; any[c] |= g[c]; } if (s > best) { best = s; bestT = k / NT; } }
    prev = cur;
  }
  return { share: +(100 * best / (NX * NY)).toFixed(1), at: bestT, any: +(100 * any.reduce((a, b) => a + b, 0) / (NX * NY)).toFixed(1) };
}
for (const e of FORMS) {
  const b = Funcs.build({ type: 'custom', params: Object.assign(Funcs.defaults('custom'), { expr: e }), on: true });
  for (const pre of PRE) for (const kind of PATHS) {
    const H = pathOf(b, kind), r = { M1: m1(H, pre) };
    if (!process.env.NOM2) r.M2 = m2(H, pre);
    console.log(JSON.stringify({ formula: e, pre, path: kind, ...r }));
  }
}
