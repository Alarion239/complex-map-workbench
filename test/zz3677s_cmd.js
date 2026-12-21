// Scratch (#3677 pole-seeded spike, not committed for merge): a frame of the default page with ZZ_EXPR as step 1, Inside
// regions, against a Newton-free forward splat of R n W (R: |Im z| < pi/2, W: clipWin), and the colour of the Newton truth.
// Per x of ZZ_XS: F (C1-r's cut and the pole pass on), F0 (the pole pass off: row 7), the splat at TH and TH / 2 (row 1).
const info = {};
const { hold, grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const EXPR = process.env.ZZ_EXPR || 'tan(z)/z', XS = JSON.parse(process.env.ZZ_XS || '[1,2.5]'), DPR = +(process.env.ZZ_DPR || 1);
const R_POLE = +(process.env.ZZ_R || 0.25), K = +(process.env.ZZ_K || 8), TAG = process.env.ZZ_TAG || 'run', FLIP = process.env.ZZ_FLIP === '1';
const VW = +(process.env.ZZ_W || 1200), VH = +(process.env.ZZ_H || 800), EVMAX = +(process.env.ZZ_EVMAX || 6e7);
// (the hard-coded poles: [p, c, c0], f near p = c / (z - p) + c0; fi the pole program's f)
const PI = Math.PI;
const POLES = {
  'tan(z)/z': { fi: 0, P: [PI / 2, -PI / 2, 3 * PI / 2, -3 * PI / 2, 5 * PI / 2, -5 * PI / 2].map((p) => [[p, 0], [-1 / p, 0], [1 / (p * p), 0]]) },
  'exp(z)/z': { fi: 1, P: [[[0, 0], [1, 0], [1, 0]]] },
  'sin(z)/(z+1)': { fi: 2, P: [[[-1, 0], [-Math.sin(1), 0], [Math.cos(1), 0]]] },
  'z*cos(z)': { fi: -1, P: [] },
}[EXPR];
await view(VW, VH, false, false);
await send('Emulation.setDeviceMetricsOverride', { width: VW, height: VH, deviceScaleFactor: DPR, mobile: VW < 600 });
await go(`http://localhost:${PORT}/test.html?ns=zz3677s${Date.now()}&lang=en&view=steps`);
await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
await ev(`__cmwAddStep('custom', { expr: ${JSON.stringify(EXPR)} }, 0), 1`); await settled({ max: 60000 });
await adopted();
if (process.env.ZZ_SV) await ev(`(${process.env.ZZ_SV}), 1`);
await ev(`__cmwSet('paths', false), __cmwHideStrokes(true), __cmwSteps({ scope: 'in', surf: 'plane', go: 0, now: true, bare: true }), __cmwSteps({ T: 0 }), 1`);
await settled({ max: 240000, until: '__cmwSteps().ready && __cmwSteps().ready.ready' });
await ev(`window.__zzGrab = () => { const cv = document.querySelector('#canvasL'), c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const g = c.getContext('2d'); g.drawImage(cv, 0, 0); return { W: c.width, H: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; }; 1`);
await sleep(1500);
await ev('window.__zzP = __zzGrab(), window.__zzPv = Object.assign({}, __cmwSteps().win), 1');
info.W = await ev('__cmwClipWin().win'); info.Pv = await ev('window.__zzPv');
const png = async (name) => { const url = await ev("document.getElementById('canvasL').toDataURL('image/png')"); fs.writeFileSync(`${process.env.ZZ_PNGDIR}/${name}.png`, Buffer.from(url.split(',')[1], 'base64')); };
const nm = EXPR.replace(/[^a-z0-9]/gi, '_');
// (the page-side library: the formula f, the frame's map H and view, the members' mode, the Mobius fit)
await ev(`window.__zzLib = (() => {
  const C = (a, b) => ({ re: a, im: b }), add = (a, b) => C(a.re + b.re, a.im + b.im), sub = (a, b) => C(a.re - b.re, a.im - b.im);
  const mul = (a, b) => C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re), div = (a, b) => { const d = b.re * b.re + b.im * b.im; return C((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d); };
  const exp = (a) => C(Math.exp(a.re) * Math.cos(a.im), Math.exp(a.re) * Math.sin(a.im)), log = (a) => C(Math.log(Math.hypot(a.re, a.im)), Math.atan2(a.im, a.re));
  const sin = (a) => C(Math.sin(a.re) * Math.cosh(a.im), Math.cos(a.re) * Math.sinh(a.im)), cos = (a) => C(Math.cos(a.re) * Math.cosh(a.im), -Math.sin(a.re) * Math.sinh(a.im));
  const tan = (a) => { const d = Math.cos(2 * a.re) + Math.cosh(2 * a.im); return C(Math.sin(2 * a.re) / d, Math.sinh(2 * a.im) / d); };
  const F = { 'tan(z)/z': (z) => div(tan(z), z), 'exp(z)/z': (z) => div(exp(z), z), 'sin(z)/(z+1)': (z) => div(sin(z), add(z, C(1, 0))), 'z*cos(z)': (z) => mul(z, cos(z)) }[${JSON.stringify(EXPR)}];
  // (Mobius through three pairs e_i -> m_i: a e + b - c e m = m with d = 1, solved by Cramer's rule)
  const mobFit = (E, M) => {
    const A = E.map((e, i) => [e, C(1, 0), C(-mul(e, M[i]).re, -mul(e, M[i]).im), M[i]]);
    for (let c = 0; c < 3; c++) {
      let piv = c; for (let r = c + 1; r < 3; r++) if (Math.hypot(A[r][c].re, A[r][c].im) > Math.hypot(A[piv][c].re, A[piv][c].im)) piv = r;
      [A[c], A[piv]] = [A[piv], A[c]];
      for (let r = 0; r < 3; r++) { if (r === c) continue; const f = div(A[r][c], A[c][c]); for (let k = c; k < 4; k++) A[r][k] = sub(A[r][k], mul(f, A[c][k])); }
    }
    return [div(A[0][3], A[0][0]), div(A[1][3], A[1][1]), div(A[2][3], A[2][2]), C(1, 0)];
  };
  return { C, add, sub, mul, div, exp, log, F, mobFit };
})(); 1`);
for (const x of XS) {
  const key = `${EXPR} x ${x} dpr ${DPR} r ${R_POLE}`, row = { x };
  // (the frame's map and view, and the pole pass's later-step mode)
  await ev('globalThis.__zz = null, 1');
  const t0 = Date.now(); await hold(x); row.holdMs = Date.now() - t0;
  row.setup = await ev(`(() => {
    const L = __zzLib, g = __cmwSteps().glide, sh = (__cmwShapes().shapes || [])[0], look = __cmwLook(sh.id, 'L');
    const H = g ? g.H : L.F, view = g ? g.view : { cx: look.view.cx, cy: look.view.cy, s: look.view.s };
    const pts = [[0.3, 0.4], [-0.7, 0.2], [1.1, -0.5], [0.45, -0.9]].map(([a, b]) => L.C(a, b));
    let mode = 0, t = 1, mob = null, chk = null;
    if (g && g.b === 2) { mode = 1; t = g.u; const E = (v) => L.add(L.C((L.exp(L.C(t * v.re, t * v.im)).re - 1) / t, L.exp(L.C(t * v.re, t * v.im)).im / t), L.C(t, 0)); chk = Math.max(...pts.map((z) => { const a = H(z), b = E(L.F(z)); return Math.hypot(a.re - b.re, a.im - b.im); })); }
    if (g && g.b === 3) { mode = 2; const E = pts.map((z) => L.exp(L.F(z))), M = pts.map((z) => H(z)); mob = L.mobFit(E.slice(0, 3), M.slice(0, 3)); const m = (e) => L.div(L.add(L.mul(mob[0], e), mob[1]), L.add(L.mul(mob[2], e), mob[3])); chk = Math.hypot(m(E[3]).re - M[3].re, m(E[3]).im - M[3].im); }
    window.__zzH = H; window.__zzV = view;
    return { glide: g ? { b: g.b, u: g.u, path: g.path } : null, view, mode, t, mob: mob && mob.map((q) => [q.re, q.im]), chk };
  })()`);
  const P = POLES.P, zz = { on: 1, W: info.W, poles: P.map((q) => q[0]), r: R_POLE, mode: row.setup.mode, t: row.setup.t, mob: row.setup.mob, K, f: POLES.fi, c: P.map((q) => q[1]), c0: P.map((q) => q[2]) };
  // F0: C1-r alone (row 7's must-fail), F: with the pole pass
  for (const [tag, pass, on, ex] of [['F0', 0, 1], ['F', 1, 1]].concat(process.env.ZZ_ALONE ? [['FPs', 1, 2, { dbg: 1 }]] : [])) {
    await ev(`globalThis.__zz = ${JSON.stringify(Object.assign({}, zz, { pass, on }, ex || {}))}, globalThis.__zzPoleN = 0, globalThis.__zzPoleErr = null, 1`);
    await hold(+(x + 0.002).toFixed(4)); await hold(x); await sleep(400); await grab(tag);
    await ev(`window.__zz${tag} = __zzGrab(), 1`);
    row[tag + 'pole'] = await ev('({ n: globalThis.__zzPoleN, ms: globalThis.__zzPoleMs, err: globalThis.__zzPoleErr, st: globalThis.__zzState })');
    await png(`s_${nm}_x${x}_d${DPR}_r${R_POLE}_${tag}_${TAG}`);
  }
  if (FLIP) { await hold(+(x + 0.01).toFixed(4)); await sleep(300); await grab('B'); row.flip = await compare('F', 'B'); await hold(x); }
  row.res = await ev(`(() => {
    const L = __zzLib, H = __zzH, v = __zzV, F = window.__zzF, F0 = window.__zzF0, P = window.__zzP, Wd = F.W, Hd = F.H, dpr = ${DPR}, S = v.s * dpr;
    const Wn = ${JSON.stringify(info.W)}, poles = ${JSON.stringify(P.map((q) => q[0]))}, rP = ${R_POLE};
    const inRW = (z) => Math.abs(z.im) < Math.PI / 2 && z.re >= Wn.x0 && z.re <= Wn.x1 && z.im >= Wn.y0 && z.im <= Wn.y1;
    const inDisc = (z) => poles.some((p) => Math.hypot(z.re - p[0], z.im - p[1]) < rP);
    const toPx = (w) => [(w.re - v.cx) * S + Wd / 2, Hd / 2 - (w.im - v.cy) * S];
    // (the splat: cells in the source split until their image is at most TH px across; a cell wholly off the view on one
    // side is left; a point marks its pixel, seam where it lies within 0.01 of |z - p| = r; the pole discs in (ln rho, theta))
    const splat = (TH, rhoMinF) => {
      const cov = new Uint8Array(Wd * Hd), seam = new Uint8Array(Wd * Hd); let ev = 0, unres = 0, off = 0;
      const mark = (z, w) => { if (!w || !isFinite(w.re) || !isFinite(w.im)) return; const X = (w.re - v.cx) * S + Wd / 2, Y = Hd / 2 - (w.im - v.cy) * S, xi = Math.floor(X), yi = Math.floor(Y); if (xi < 0 || yi < 0 || xi >= Wd || yi >= Hd) return; cov[yi * Wd + xi] = 1; if (poles.some((p) => Math.abs(Math.hypot(z.re - p[0], z.im - p[1]) - rP) < 0.01)) seam[yi * Wd + xi] = 1; };
      // (a tile [a0, a1] x [b0, b1] of the parameters, zOf the source point: a 5 x 5 probe sets the spacing so that neighbouring
      // images are at most TH px apart; a tile whose probe needs more than NMAX per side is split, to depth 10, and one past
      // that or past the budget is sampled at NMAX and counted unresolved)
      const tile = (zOf, keep, a0, a1, b0, b1, d, budget) => {
        const pr = []; let allKeep = false;
        for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4; i++) { const z = zOf(a0 + (a1 - a0) * i / 4, b0 + (b1 - b0) * j / 4); const k = keep(z); allKeep = allKeep || k; const w = H(z); ev++; pr.push(w && isFinite(w.re) && isFinite(w.im) ? [(w.re - v.cx) * S + Wd / 2, Hd / 2 - (w.im - v.cy) * S] : null); }
        if (!allKeep && d > 2) return;
        const fin = pr.every((q) => q);
        if (fin && (pr.every((q) => q[0] < -4) || pr.every((q) => q[0] > Wd + 4) || pr.every((q) => q[1] < -4) || pr.every((q) => q[1] > Hd + 4))) { off++; return; }
        let dm = 0;
        if (fin) for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4; i++) { const q = pr[j * 5 + i]; if (i < 4) { const r = pr[j * 5 + i + 1]; dm = Math.max(dm, Math.hypot(q[0] - r[0], q[1] - r[1])); } if (j < 4) { const r = pr[j * 5 + i + 5]; dm = Math.max(dm, Math.hypot(q[0] - r[0], q[1] - r[1])); } }
        const n = fin ? Math.max(1, Math.ceil(4 * dm / TH)) : 1e9, NMAX = 256;
        if (n > NMAX) {
          if (d < 10 && ev < budget) { const am = (a0 + a1) / 2, bm = (b0 + b1) / 2; tile(zOf, keep, a0, am, b0, bm, d + 1, budget); tile(zOf, keep, am, a1, b0, bm, d + 1, budget); tile(zOf, keep, a0, am, bm, b1, d + 1, budget); tile(zOf, keep, am, a1, bm, b1, d + 1, budget); return; }
          unres++;
        }
        const m = Math.min(n, NMAX);
        for (let j = 0; j <= m; j++) for (let i = 0; i <= m; i++) { const z = zOf(a0 + (a1 - a0) * i / m, b0 + (b1 - b0) * j / m); if (!keep(z)) continue; mark(z, H(z)); ev++; }
      };
      const y0 = Math.max(Wn.y0, -Math.PI / 2), y1 = Math.min(Wn.y1, Math.PI / 2), nx = Math.ceil((Wn.x1 - Wn.x0) / 0.25), ny = Math.ceil((y1 - y0) / 0.25);
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) tile((a, b) => L.C(a, b), (z) => inRW(z) && !inDisc(z), Wn.x0 + i * (Wn.x1 - Wn.x0) / nx, Wn.x0 + (i + 1) * (Wn.x1 - Wn.x0) / nx, y0 + j * (y1 - y0) / ny, y0 + (j + 1) * (y1 - y0) / ny, 0, ${EVMAX});
      const evGrid = ev, unresGrid = unres, disc = [];
      for (const p of poles) {
        const e0 = ev, u0 = unres, rhoMin = rP * rhoMinF, NS = 40;
        // (rings from r inward, one band of ln rho at a time; the band where the disc's budget runs out is its rho_min)
        let reached = rP;
        for (let k = 0; k < NS; k++) {
          const s1 = Math.log(rP) - k * (Math.log(rP) - Math.log(rhoMin)) / NS, s0 = Math.log(rP) - (k + 1) * (Math.log(rP) - Math.log(rhoMin)) / NS;
          if (ev - e0 > ${+(process.env.ZZ_EVDISC || 1e7)}) break;
          for (let i = 0; i < 16; i++) tile((s, th) => L.C(p[0] + Math.exp(s) * Math.cos(th), p[1] + Math.exp(s) * Math.sin(th)), (z) => inRW(z), s0, s1, 2 * Math.PI * i / 16, 2 * Math.PI * (i + 1) / 16, 0, ev + ${+(process.env.ZZ_EVDISC || 1e7)});
          reached = Math.exp(s0);
        }
        disc.push({ p, ev: ev - e0, unres: unres - u0, rhoReached: reached });
      }
      return { cov, seam, ev, evGrid, unres, unresGrid, off, disc };
    };
    const A = splat(0.7, 1e-6), B = splat(0.5, 5e-7);
    // (the rows on the 4 px grid, away from the splat's edge: a sample whose 3 x 3 pixels are not all covered or all bare is
    // in the band)
    const sh = (__cmwShapes().shapes || [])[0], ph = __cmwLook(sh.id, 'L').plane, paper = [1, 3, 5].map((i) => parseInt(ph.slice(i, i + 2), 16));
    const isPap = (D, X, Y) => { const i = 4 * (Y * Wd + X); return Math.max(Math.abs(D[i] - paper[0]), Math.abs(D[i + 1] - paper[1]), Math.abs(D[i + 2] - paper[2])) <= 6; };
    const ST = 4 * dpr, NX = Math.floor((Wd - 4) / ST), NY = Math.floor((Hd - 4) / ST);
    const nb = (cov, X, Y) => { let a = 0, n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = X + dx, y = Y + dy; if (x < 0 || y < 0 || x >= Wd || y >= Hd) continue; n++; a += cov[y * Wd + x]; } return a === 0 ? 0 : a === n ? 1 : -1; };
    const out = { splat: { ev: A.ev, evGrid: A.evGrid, unres: A.unres, unresGrid: A.unresGrid, off: A.off, disc: A.disc, evB: B.ev, unresB: B.unres, discB: B.disc }, samples: 0, band: 0, cov: 0, chk: 0 };
    const HM = new Uint8Array(NX * NY), HM0 = new Uint8Array(NX * NY);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const X = 2 + i * ST, Y = 2 + j * ST, a = nb(A.cov, X, Y), b = nb(B.cov, X, Y);
      out.samples++; if ((a === 1) !== (b === 1)) out.chk++;
      if (a !== 1) { if (a === -1) out.band++; continue; }
      out.cov++; if (isPap(F.d, X, Y)) HM[j * NX + i] = 1; if (isPap(F0.d, X, Y)) HM0[j * NX + i] = 1;
    }
    // (hole components, 4-connected, on the grid)
    const comps = (M) => { const seen = new Uint8Array(M.length), sz = []; for (let s = 0; s < M.length; s++) { if (!M[s] || seen[s]) continue; let n = 0; const q = [s]; seen[s] = 1; while (q.length) { const c = q.pop(); n++; const i = c % NX, j = (c - i) / NX; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= NX || jj >= NY) continue; const t = jj * NX + ii; if (M[t] && !seen[t]) { seen[t] = 1; q.push(t); } } } sz.push(n); } return sz.sort((a, b) => b - a); };
    const c1 = comps(HM), c0 = comps(HM0);
    // (the pole pass replayed on the CPU at up to 6 hole samples: each start, its Newton residual and the test that drops it)
    const PC = ${JSON.stringify(P.map((q) => [q[1], q[2]]))}, dbg = [];
    for (let s = 0; s < HM.length && dbg.length < 6; s += 97) {
      if (!HM[s]) continue;
      const i = s % NX, j = (s - i) / NX, X = 2 + i * ST, Y = 2 + j * ST, w = L.C(v.cx + (X + 0.5 - Wd / 2) / S, v.cy - (Y + 0.5 - Hd / 2) / S), rows = [];
      poles.forEach((p, pi) => {
        const c = L.C(...PC[pi][0]), c0 = L.C(...PC[pi][1]);
        let z = L.add(L.C(p[0], p[1]), L.div(c, L.sub(w, c0)));
        for (let it = 0; it < 2; it++) { const f = L.F(z), h = 1e-7, d = L.div(L.sub(L.F(L.C(z.re + h, z.im)), f), L.C(h, 0)); z = L.sub(z, L.div(L.sub(f, w), d)); }
        const f = L.F(z), res = Math.hypot(f.re - w.re, f.im - w.im) / (1 + Math.hypot(w.re, w.im)), dp = Math.hypot(z.re - p[0], z.im - p[1]);
        rows.push([+z.re.toFixed(4), +z.im.toFixed(4), +res.toExponential(1), +dp.toFixed(3), inRW(z) ? 1 : 0]);
      });
      dbg.push({ X, Y, w: [+w.re.toFixed(3), +w.im.toFixed(3)], rows });
    }
    out.dbg = dbg;
    out.holes = c1.reduce((a, b) => a + b, 0); out.holeComp = c1.slice(0, 6); out.holes0 = c0.reduce((a, b) => a + b, 0); out.holeComp0 = c0.slice(0, 3);
    // (shards and the seam at 1 px: a coloured pixel with no covered pixel within 1 px; a bare pixel whose 3 x 3 is all
    // covered and seam-marked)
    let shards = 0, seamHole = 0, seamPx = 0; const exS = [], exM = [];
    for (let Y = 1; Y < Hd - 1; Y++) for (let X = 1; X < Wd - 1; X++) {
      const c = nb(A.cov, X, Y);
      if (c === 0 && !isPap(F.d, X, Y)) { shards++; if (exS.length < 6) exS.push([X, Y]); }
      if (c === 1 && A.seam[Y * Wd + X]) { seamPx++; if (isPap(F.d, X, Y)) { seamHole++; if (exM.length < 6) exM.push([X, Y]); } }
    }
    Object.assign(out, { shards, exS, seamPx, seamHole, exM });
    return out;
  })()`, 1800000);
  info[key] = row;
}
return { pass: true, fails: [], info };
