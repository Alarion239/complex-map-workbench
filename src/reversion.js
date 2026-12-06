// @ts-check
'use strict';
// Series reversion (#1937, round 2's design (a)): a table of local inverses of an analytic step f, so that a glide
// frame finds every preimage of a value by evaluating polynomials instead of by Newton from seeds.
//
// The table covers the preimages z in a source box S of the values v in a value box V. S is tiled by a quadtree of
// cells; each cell kept holds the Taylor series of the branch of f⁻¹ through it, about its centre's value
// v_c = f(z_c), to order K: g(v) = Σ a_k (v − v_c)^k, valid in the disc |v − v_c| ≤ ρ that covers the cell's image.
// The coefficients are f's own Taylor series about z_c (f sampled on a circle about z_c, its discrete Fourier
// transform) reverted, and a cell is split until its series takes the values of check points inside it back to those
// points within the tolerance there. A
// cell within four of its sizes of a critical point z₀ of f (f′(z₀) = 0, found by Newton on f′) holds a Puiseux series in
// s = √(v − f(z₀)) instead, both signs of s tried: next to z₀ a cell's image is as large as its distance from f(z₀)
// whatever its size, so no series in v about the cell's own value covers it. Likewise a cell within four of its sizes
// of a pole q of f (o.poles) holds a series in w = 1/v about q, z = q + Σ c_k w^k, for |w| ≤ ρ: |v| ≥ 1/ρ. A cell
// whose image misses V is dropped, so a pole's cells are (their values are larger than V's); a cell that cannot be
// fitted at the smallest size is dropped and counted.
//
// solve(v): the cells whose disc holds v (a grid of buckets over V), each series evaluated at v, kept where the point
// lies in its own cell widened by the cell's tolerance (the tolerance at its centre, cell.e), and once: a preimage on an
// edge two cells share (f real on the real axis puts real values' real preimages on one) comes back from each cell's
// series a little apart, within the tolerance of it either side, so each cell keeps it and the second, within twice
// the tolerance of the first, is dropped. So are two distinct preimages that close (next to a critical point), which a frame cannot tell apart. On the
// GPU the same table is a texture.
//
// Reversion.build({ f, df, fInto, S, V, tol, K, minCell, critical, poles, prune }) -> table
//   f, df: the step and its derivative (complex -> complex, CX numbers); fInto (optional): f at n points at once,
//   fInto(re, im, outRe, outIm, n) on Float64Arrays (CX.gammaInto for Γ), which the table's samples are taken by;
//   S, V: boxes {x0, x1, y0, y1};
//   tol(z): the error allowed for the preimage z (a number or a function of z); K: the series' order (default 10);
//   minCell: the smallest cell's half-size, a share of S's (default 1/2048); critical: f's critical points in S and
//   within a quarter of its size of it (default: Newton on f′ from a grid); poles: f's poles (simple ones; default none);
//   prune: false keeps every index leaf's list as the cells' discs and image boxes give it (default: pruned, prune)
// table: { cells, solve(v) -> z[], solveD(v) -> [{z, d}] (d = dz/dv), bytes, buckets (the index's references), index (per
//   bucket, row by row, its cells' numbers), maxBucket (the most in one bucket), BUCKETS (a side), S, V, K, critical,
//   stats: { cells, puiseux, pole, dropped, failed, evals, ms }, failedAt }; a cell: { vc, rho, box, a (K CX
//   coefficients), e (its tolerance), crit | pole }
const Reversion = (() => {
  const { C } = CX;
  const COVER = 1.1;       // the disc's radius, a multiple of the farthest image of the cell's edge points from v_c
  // the check points, in half-sizes from a cell's centre: its centre, four inside and 16 round its edge (the farthest
  // point of its image from v_c lies on the edge's image)
  const EDGE = [-1, -0.5, 0, 0.5].flatMap((t) => [[t, -1], [1, t], [-t, 1], [-1, -t]]);
  const CHECK = [[0, 0], [0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5], ...EDGE];
  // the edge points in CHECK in their order round the edge (bottom, right, top, left)
  const ROUND = [0, 4, 8, 12, 1, 5, 9, 13, 2, 6, 10, 14, 3, 7, 11, 15].map((e) => 5 + e);
  const NEWT = 12;         // Newton's steps at most per sample
  const BUCKETS = 64;      // the index's buckets a side over V
  // a bucket that lists more than SPLIT cells is split SUB × SUB, again where a part still lists more, at most SPLIT_DEPTH
  // times, and not where a part would keep more than SPLIT_KEEP of them: Γ's values crowd about 0 (left of its poles Γ is
  // tiny), so one bucket there would list thousands
  const SPLIT = 256, SUB = 4, SPLIT_DEPTH = 5, SPLIT_KEEP = 0.9;
  // (then each leaf lists only the cells whose series can put a preimage in their own box for a value in the leaf, prune; a
  // leaf that still lists more than PRUNE_SPLIT is split SUB × SUB where its parts list at most PRUNE_GAIN of it on average:
  // a few values crowd where the table is finest, as Γ's about f(p) near the start of a zoom, #2901)
  const PRUNE_SPLIT = 20, PRUNE_GAIN = 0.9, EPS32 = 2 ** -23;

  // f(z) = v by Newton from z0, at most NEWT steps; null when it does not converge to within eps
  function newton(f, df, v, z0, eps, counter) {
    let z = z0;
    for (let i = 0; i < NEWT; i++) {
      const fz = f(z), d = df(z);
      counter.n += 2;
      if (!CX.isFin(fz) || !CX.isFin(d)) return null;
      const r = CX.sub(fz, v);
      if (CX.abs(r) <= eps * (1 + CX.abs(v))) return z;
      const st = CX.div(r, d);
      if (!CX.isFin(st)) return null;
      z = CX.sub(z, st);
    }
    const r = CX.abs(CX.sub(f(z), v));
    counter.n++;
    return r <= 1e3 * eps * (1 + CX.abs(v)) ? z : null;
  }
  // Σ a_k d^k by Horner
  const inBox = (z, b, e = 0) => z.re >= b.x0 - e && z.re <= b.x1 + e && z.im >= b.y0 - e && z.im <= b.y1 + e;
  const meets = (a, b) => a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1;

  // f's critical points in S widened by a quarter of its size (its edge cells look four of their sizes out): Newton on
  // f′ from a grid of seeds over that box, a seed given up once it leaves the box, kept once each. f″ is f′'s central difference, at a step of 1e-6 (1 + |z|):
  // next to a pole of f it loses digits, so a critical point there may be missed (Γ's lie half-way between its poles).
  // The grid, 16 × 12 intervals over S's own size, finds Γ's and the cubic's; an f whose critical points lie closer
  // together than a grid step passes them (o.critical), or the cells about one it misses fail.
  function criticalPoints(df, S, counter) {
    const out = [], g = 0.25 * Math.max(S.x1 - S.x0, S.y1 - S.y0), B = { x0: S.x0 - g, x1: S.x1 + g, y0: S.y0 - g, y1: S.y1 + g };
    const w = B.x1 - B.x0, h = B.y1 - B.y0, nx = Math.ceil((16 * w) / (S.x1 - S.x0)), ny = Math.ceil((12 * h) / (S.y1 - S.y0)), eps = 1e-10 * (1 + Math.max(w, h));
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) {
      let z = C(B.x0 + (w * i) / nx, B.y0 + (h * j) / ny), ok = false;
      for (let it = 0; it < 30; it++) {
        const d = df(z), hh = 1e-6 * (1 + CX.abs(z));
        const dd = CX.div(CX.sub(df(CX.add(z, C(hh, 0))), df(CX.sub(z, C(hh, 0)))), C(2 * hh, 0));
        counter.n += 3;
        if (!CX.isFin(d) || !CX.isFin(dd)) break;
        const st = CX.div(d, dd);
        if (!CX.isFin(st)) break;
        z = CX.sub(z, st);
        if (CX.abs(st) <= eps) { ok = true; break; }
        if (!inBox(z, B)) break;
      }
      if (ok && inBox(z, B) && !out.some((q) => CX.abs(CX.sub(q, z)) <= 1e-6 * (1 + CX.abs(z)))) out.push(z);
    }
    return out;
  }

  // |(x, y)| as √(x² + y²): Math.hypot's scaling against overflow costs several times more, and a prune takes millions of
  // moduli (#2794). A modulus past 1e154 squares to Infinity, and a bound of enclose's that takes it is Infinity or NaN,
  // which canHold answers true. One under 1.5e-154 squares to a subnormal or 0: r and sum are then short by under 1.5e-154
  // times rx^j or ax^k, which a nonzero coefficient's term (Γ's tables hold none under 8e-29 but a cancellation's residue)
  // outweighs by far, as canHold's 4ε₃₂ margins do. Γ's tables, the worker's one map, keep their moduli between 1e-29 and
  // 1e108. drift's few bounds keep Math.hypot (enclose's md)
  const mod = (x, y) => Math.sqrt(x * x + y * y);
  // the disc {cr, ci, r} that holds Σ a_k x^k for every x with |x − (xr, xi)| ≤ rx, mag, a bound of the shifted terms'
  // moduli there, and sum, Σ |a_k| (|x₀| + rx)^k, a bound of the unshifted terms' moduli (the GPU's Horner sums those): the
  // series shifted to the disc's centre (b_j = Σ_k C(k, j) a_k x₀^(k−j), by repeated synthetic division), its value within
  // Σ_{j≥1} |b_j| rx^j of b_0; md takes the moduli (mod in a prune, Math.hypot in drift, whose bounds are few)
  const ENC_R = new Float64Array(64), ENC_I = new Float64Array(64);
  function enclose(a, xr, xi, rx, md) {
    const K = a.length, br = ENC_R, bi = ENC_I;
    for (let k = 0; k < K; k++) { br[k] = a[k].re; bi[k] = a[k].im; }
    for (let i = 0; i < K; i++) for (let k = K - 2; k >= i; k--) {
      const tr = br[k + 1] * xr - bi[k + 1] * xi, ti = br[k + 1] * xi + bi[k + 1] * xr;
      br[k] += tr; bi[k] += ti;
    }
    let r = 0, p = 1;
    for (let j = 1; j < K; j++) { p *= rx; r += md(br[j], bi[j]) * p; }
    const ax = md(xr, xi) + rx;
    let sum = 0;
    for (let k = K - 1; k >= 0; k--) sum = sum * ax + md(a[k].re, a[k].im);
    return { cr: br[0], ci: bi[0], r, mag: md(br[0], bi[0]) + r, sum };
  }
  // whether cell c's series can put a preimage in its box (widened by its tolerance, as solve's and the GPU's test) for a
  // value v in box b: false only where it cannot, for all of them. b is held in a disc, its x (v − v_c, √(v − v_c) of
  // either sign, 1/v) in a disc widened by the GPU's float32 rounding of v and of x, the series' values in enclose's disc,
  // and the cell's box widened by the rounding of the series' sum (the GPU's Horner of K terms over the unshifted series,
  // within 2Kε₃₂ of enclose's sum, taken twice) and of the box itself
  function canHold(c, b) {
    const qr = (b.x0 + b.x1) / 2, qi = (b.y0 + b.y1) / 2, rq = mod(b.x1 - b.x0, b.y1 - b.y0) / 2;
    const vm = mod(qr, qi) + rq, dv = 4 * EPS32 * (vm + CX.abs(c.vc));
    let E;
    if (c.pole) {
      const q2 = qr * qr + qi * qi - rq * rq;
      if (!(q2 > 0)) return true;
      const xr = qr / q2, xi = -qi / q2, rx = rq / q2;
      E = enclose(c.a, xr, xi, rx + 8 * EPS32 * (mod(xr, xi) + rx), mod);
    } else if (c.crit) E = enclose(c.a, 0, 0, Math.sqrt(mod(qr - c.vc.re, qi - c.vc.im) + rq + dv) * (1 + 4 * EPS32), mod);
    else E = enclose(c.a, qr - c.vc.re, qi - c.vc.im, rq + dv, mod);
    if (!Number.isFinite(E.r) || !Number.isFinite(E.mag) || !Number.isFinite(E.sum)) return true;
    const bx = c.box, m = c.e + EPS32 * Math.max(64 * E.mag, 4 * c.a.length * E.sum) + 4 * EPS32 * Math.max(Math.abs(bx.x0), Math.abs(bx.x1), Math.abs(bx.y0), Math.abs(bx.y1), 1);
    const dx = Math.max(bx.x0 - m - E.cr, 0, E.cr - bx.x1 - m), dy = Math.max(bx.y0 - m - E.ci, 0, E.ci - bx.y1 - m);
    // (Math.hypot here: a distance that squared to Infinity would drop a cell that can hold)
    return Math.hypot(dx, dy) <= E.r * (1 + 1e-9);
  }
  // the index's leaves pruned by canHold, top down (nodes: the BUCKETS² buckets over V, then their parts), each leaf that
  // still lists more than PRUNE_SPLIT cells split where its parts list at most PRUNE_GAIN of it on average, at most to
  // SPLIT_DEPTH; a leaf's cells keep their order, so the values a leaf still holds find the same preimages in the same
  // order. A leaf is tested on its box grown by g, the reach of the GPU's float32 lookup past it (its bucket's (v − V₀) B /
  // |V| and the parts' corners, summed over SPLIT_DEPTH levels: about ε₃₂ of V's largest corner a step): a value the GPU
  // sends to a neighbour's leaf finds its preimages there
  function prune(cells, nodes, B, V) {
    const g = 4 * EPS32 * (SPLIT_DEPTH + 2) * Math.max(Math.abs(V.x0), Math.abs(V.x1), Math.abs(V.y0), Math.abs(V.y1));
    const grown = (b) => ({ x0: b.x0 - g, x1: b.x1 + g, y0: b.y0 - g, y1: b.y1 + g });
    const parts = (q) => {
      const w = (q.box.x1 - q.box.x0) / SUB, h = (q.box.y1 - q.box.y0) / SUB, out = [];
      for (let j = 0; j < SUB; j++) for (let i = 0; i < SUB; i++) out.push({ x0: q.box.x0 + i * w, x1: q.box.x0 + (i + 1) * w, y0: q.box.y0 + j * h, y1: q.box.y0 + (j + 1) * h });
      return out;
    };
    let level = [];
    for (let k = 0; k < B * B; k++) level.push(k);
    for (let depth = 0; level.length; depth++) {
      const next = [];
      for (const k of level) {
        const q = nodes[k];
        if (q.kids >= 0) { for (let i = 0; i < SUB * SUB; i++) next.push(q.kids + i); continue; }
        const qb = grown(q.box);
        q.list = q.list.filter((n) => canHold(cells[n], qb));
        if (q.list.length <= PRUNE_SPLIT || depth >= SPLIT_DEPTH) continue;
        const kids = parts(q).map((box) => { const gb = grown(box); return { box, list: q.list.filter((n) => canHold(cells[n], gb)), kids: -1 }; });
        if (kids.reduce((s, k2) => s + k2.list.length, 0) / kids.length > PRUNE_GAIN * q.list.length) continue;
        q.kids = nodes.length; q.list = [];
        for (const k2 of kids) { next.push(nodes.length); nodes.push(k2); }
      }
      level = next;
    }
  }
  function build(o) {
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const { f, df, S, V } = o, K = o.K || 10;
    const size = Math.max(S.x1 - S.x0, S.y1 - S.y0), hmin = (o.minCell || 1 / 2048) * size;
    const tol = typeof o.tol === 'function' ? o.tol : () => o.tol || 1e-4 * size;
    const counter = { n: 0 };
    const crit = o.critical || criticalPoints(df, S, counter), poles = (o.poles || []).filter((q) => inBox(q, S, size));
    const cells = [], failedAt = [], stats = { cells: 0, puiseux: 0, pole: 0, dropped: 0, failed: 0, evals: 0, ms: 0, maxErr: 0 };
    // f at the n points (xr[i], xi[i]) into (vr, vi): by fInto at once, or point by point
    const NB = Math.max(CHECK.length, 2 * K + 8), xr = new Float64Array(NB), xi = new Float64Array(NB), vr = new Float64Array(NB), vi = new Float64Array(NB);
    const fMany = (n) => {
      counter.n += n;
      if (o.fInto) { o.fInto(xr, xi, vr, vi, n); return; }
      for (let i = 0; i < n; i++) { const v = f(C(xr[i], xi[i])); vr[i] = v.re; vi[i] = v.im; }
    };
    // f at a cell's check points (the box's edges and middle): [{z, v}], those not finite left out (all: keep)
    const checkPts = (zc, h, all) => {
      CHECK.forEach(([a, b], i) => { xr[i] = zc.re + a * h; xi[i] = zc.im + b * h; });
      fMany(CHECK.length);
      const pts = [];
      for (let i = 0; i < CHECK.length; i++) {
        if (Number.isFinite(vr[i]) && Number.isFinite(vi[i])) pts.push({ z: C(xr[i], xi[i]), v: C(vr[i], vi[i]) });
        else if (all) return null;
      }
      return pts;
    };
    // a cell's image: f at its check points, or null where one is not finite
    const image = (zc, h) => checkPts(zc, h, true);
    // the Taylor coefficients b_k (k < K) about z0 of phi, from M = K + 4 samples on the circle |z − z0| = r: the DFT of
    // phi(z0 + r e^{2πij/M}) over r^k (re, im: Float64Arrays); null where a sample is not finite
    const M = K + 4, COS = new Float64Array(M), SIN = new Float64Array(M);
    for (let j = 0; j < M; j++) { COS[j] = Math.cos((2 * Math.PI * j) / M); SIN[j] = Math.sin((2 * Math.PI * j) / M); }
    // (phi: f's value at the sample, (vr, vi), to phi's: [re, im], or null)
    const cauchy = (phi, z0, r) => {
      const yr = new Float64Array(M), yi = new Float64Array(M);
      for (let j = 0; j < M; j++) { xr[j] = z0.re + r * COS[j]; xi[j] = z0.im + r * SIN[j]; }
      fMany(M);
      for (let j = 0; j < M; j++) {
        const y = Number.isFinite(vr[j]) && Number.isFinite(vi[j]) ? phi(vr[j], vi[j]) : null;
        if (!y || !Number.isFinite(y[0]) || !Number.isFinite(y[1])) return null;
        yr[j] = y[0]; yi[j] = y[1];
      }
      const re = new Float64Array(K), im = new Float64Array(K);
      for (let k = 0; k < K; k++) {
        let sr = 0, si = 0;
        for (let j = 0; j < M; j++) { const q = (j * k) % M, c = COS[q], sn = -SIN[q]; sr += yr[j] * c - yi[j] * sn; si += yr[j] * sn + yi[j] * c; }
        const sc = 1 / (M * Math.pow(r, k));
        re[k] = sr * sc; im[k] = si * sc;
      }
      return { re, im };
    };
    // the reverted series by Lagrange inversion: for phi = Σ_{k≥1} b_k h^k (b_1 ≠ 0), h(d) = Σ_{n≥1} a_n d^n with
    // a_n = [h^{n−1}] (h/phi)^n / n, h/phi = 1/(b_1 + b_2 h + …); -> the CX coefficients a_0 (0) … a_{K−1}, or null
    const PR = new Float64Array(K), PI = new Float64Array(K), TR = new Float64Array(K), TI = new Float64Array(K);
    const revert = (b) => {
      const n = K, br = b.re, bi = b.im;
      if (!(Math.hypot(br[1], bi[1]) > 0)) return null;
      // q = 1/(b_1 + b_2 h + …) to order n − 1
      const qr = new Float64Array(n), qi = new Float64Array(n), d = br[1] * br[1] + bi[1] * bi[1], ir = br[1] / d, ii = -bi[1] / d;
      qr[0] = ir; qi[0] = ii;
      for (let k = 1; k < n; k++) {
        let sr = 0, si = 0;
        for (let j = 1; j <= k && j + 1 < n; j++) { const cr = br[j + 1], ci = bi[j + 1]; sr += cr * qr[k - j] - ci * qi[k - j]; si += cr * qi[k - j] + ci * qr[k - j]; }
        qr[k] = -(sr * ir - si * ii); qi[k] = -(sr * ii + si * ir);
      }
      // the powers q^m, each times q (into the other of two buffers), and their coefficients [h^{m−1}]
      const a = [C(0, 0)];
      let pr = PR, pi = PI, tr = TR, ti = TI;
      pr.set(qr); pi.set(qi);
      for (let m = 1; m < n; m++) {
        a.push(C(pr[m - 1] / m, pi[m - 1] / m));
        if (m === n - 1) break;
        tr.fill(0); ti.fill(0);
        for (let i = 0; i < n; i++) { const xr = pr[i], xi = pi[i]; for (let j = 0; i + j < n; j++) { tr[i + j] += xr * qr[j] - xi * qi[j]; ti[i + j] += xr * qi[j] + xi * qr[j]; } }
        [pr, tr] = [tr, pr]; [pi, ti] = [ti, pi];
      }
      return a;
    };
    // the inverse series through z_c: phi = f(z_c + h) − v_c sampled on |h| = RZ·h (the cell's corners at √2 h),
    // reverted; the series in v − v_c, its constant z_c
    const RZ = 1.6;
    const fit = (zc, vc, h) => {
      const b = cauchy((x, y) => [x - vc.re, y - vc.im], zc, RZ * h), a = b && revert(b);
      if (a) a[0] = zc;
      return a;
    };
    // the Puiseux series through the critical point z0: phi = √(f(z0 + h) − v0), its sign continued round the circle
    // (both branches: s and −s), on a circle about z0 past the cell's farthest corner; reverted, a series in s. Where the
    // circle also holds another zero of f − v0, or z0 is degenerate (f″(z0) = 0), the continued signs jump where the
    // circle closes, the series misses the check points and the cell is split; about a degenerate z0 that happens at
    // every size, and its cells count as failed
    const fitCrit = (z0, v0, R) => {
      let prev = null;
      const b = cauchy((x, y) => {
        let s = CX.sqrt(C(x - v0.re, y - v0.im));
        if (prev && CX.abs(CX.sub(s, prev)) > CX.abs(CX.add(s, prev))) s = CX.neg(s);
        prev = s;
        return [s.re, s.im];
      }, z0, R);
      const a = b && revert(b);
      if (a) a[0] = z0;
      return a;
    };
    // the series through the pole q: phi = 1/f(q + h), reverted; a series in w = 1/v
    const fitPole = (q, R) => {
      const b = cauchy((x, y) => { const d = x * x + y * y; return [x / d, -y / d]; }, q, R);
      if (b) { b.re[0] = 0; b.im[0] = 0; }
      const a = b && revert(b);
      if (a) a[0] = q;
      return a;
    };
    // how far the cell's nearest value at p.v is from the check point p.z (Horner in plain numbers: d the series'
    // variable, v − v_c, 1/v or ±√(v − v_c))
    const dist = (a, dr, di, z) => {
      let sr = a[K - 1].re, si = a[K - 1].im;
      for (let k = K - 2; k >= 0; k--) { const t = sr * dr - si * di + a[k].re; si = sr * di + si * dr + a[k].im; sr = t; }
      return Math.hypot(sr - z.re, si - z.im);
    };
    const off = (c, p) => {
      const v = p.v;
      if (c.pole) { const d = v.re * v.re + v.im * v.im; return dist(c.a, v.re / d, -v.im / d, p.z); }
      const dr = v.re - c.vc.re, di = v.im - c.vc.im;
      if (!c.crit) return dist(c.a, dr, di, p.z);
      const s = CX.sqrt(C(dr, di));
      return Math.min(dist(c.a, s.re, s.im, p.z), dist(c.a, -s.re, -s.im, p.z));
    };
    // whether cell c's series is within tl of every check point, its largest error kept as a share of tl (stats.maxErr: the
    // table's largest checked error over its tolerance, 1 where a cell sits at it): the zoom a table in use serves past its
    // cover while its successor is built (GlideRev's revStaleZoom) follows from it
    const within = (c, pts, tl) => {
      let m = 0;
      for (const p of pts) m = Math.max(m, off(c, p));
      if (!(m <= tl)) return false;
      stats.maxErr = Math.max(stats.maxErr, tl > 0 ? m / tl : 0);
      return true;
    };
    // (the series' last two terms at the disc's edge: within a quarter of the tolerance where the samples' circle lies
    // inside the branch's disc of convergence; past it the coefficients do not fall off and the cell is split)
    const tail = (a, rho) => CX.abs(a[K - 1]) * Math.pow(rho, K - 1) + CX.abs(a[K - 2]) * Math.pow(rho, K - 2);
    const visit = (zc, h) => {
      const box = { x0: zc.re - h, x1: zc.re + h, y0: zc.im - h, y1: zc.im + h };
      const pts = image(zc, h);
      // (ib: the box of the edge's image, widened as below; the cell's values lie inside it, since each is enclosed by the
      // edge's image, so the index lists the cell only where ib meets its disc)
      let ib = null;
      if (pts) {
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (const { v } of pts) { x0 = Math.min(x0, v.re); x1 = Math.max(x1, v.re); y0 = Math.min(y0, v.im); y1 = Math.max(y1, v.im); }
        // (widened by a quarter of the box, or by the largest step between consecutive edge points' images where that is
        // more: the edge's image between two of them can bulge out by about that step)
        let step = 0;
        ROUND.forEach((i, k) => { step = Math.max(step, CX.abs(CX.sub(pts[i].v, pts[ROUND[(k + 1) % ROUND.length]].v))); });
        const m = Math.max(0.25 * Math.max(x1 - x0, y1 - y0), step);
        ib = { x0: x0 - m, x1: x1 + m, y0: y0 - m, y1: y1 + m };
        if (!meets(ib, V)) { stats.dropped++; return; }
      }
      const split = () => { const q = h / 2; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) visit(C(zc.re + a * q, zc.im + b * q), q); };
      const pq = poles.find((q) => inBox(q, box, 4 * h));
      if (pq) {
        // (the check points' values where finite: the pole itself maps to w = 0)
        const pp = checkPts(zc, h, false).filter((p) => CX.abs(p.v) > 0);
        if (pp.length && pp.every((p) => CX.abs(p.v) > 4 * Math.max(Math.abs(V.x0), Math.abs(V.x1), Math.abs(V.y0), Math.abs(V.y1)))) { stats.dropped++; return; }
        const rho = COVER * Math.max(...pp.map((p) => 1 / CX.abs(p.v)));
        const far = Math.max(...CHECK.map(([u, w]) => CX.abs(CX.sub(C(zc.re + u * h, zc.im + w * h), pq))));
        const a = pp.length ? fitPole(pq, 1.15 * far + 0.2 * h) : null;
        const c = a && { vc: C(0, 0), rho, box, a, pole: true };
        const tl = tol(zc);
        if (c && tail(a, rho) <= tl / 4 && within(c, pp, tl)) { c.e = tl; cells.push(c); stats.pole++; return; }
        if (h > hmin) { split(); return; }
        stats.failed++; failedAt.push([zc.re, zc.im, h]); return;
      }
      if (!pts) { if (h > hmin) split(); else stats.dropped++; return; }
      const cz = crit.find((q) => inBox(q, box, 4 * h));
      const tl = tol(zc);
      if (cz) {
        const v0 = f(cz); counter.n++;
        const rho = COVER * Math.max(...pts.map((p) => CX.abs(CX.sub(p.v, v0))));
        const far = Math.max(...CHECK.map(([u, w]) => CX.abs(CX.sub(C(zc.re + u * h, zc.im + w * h), cz))));
        const a = fitCrit(cz, v0, 1.15 * far + 0.2 * h);
        const c = a && { vc: v0, rho, box, a, crit: true };
        if (c && tail(a, Math.sqrt(rho)) <= tl / 4 && within(c, pts, tl)) { c.e = tl; c.ib = ib; cells.push(c); stats.puiseux++; return; }
        if (h > hmin) { split(); return; }
        stats.failed++; failedAt.push([zc.re, zc.im, h]); return;
      }
      const vc = f(zc); counter.n++;
      const rho = COVER * Math.max(...pts.map((p) => CX.abs(CX.sub(p.v, vc))));
      const a = fit(zc, vc, h);
      const c = a && { vc, rho, box, a, crit: false };
      if (c && tail(a, rho) <= tl / 4 && within(c, pts, tl)) { c.e = tl; c.ib = ib; cells.push(c); return; }
      if (h > hmin) { split(); return; }
      stats.failed++; failedAt.push([zc.re, zc.im, h]);
    };
    // the root cells: squares of about a quarter of S's shorter side from S's corner (the last row and column may reach
    // past S, whose points solve() leaves out)
    const side = Math.min(S.x1 - S.x0, S.y1 - S.y0) / 4, nx = Math.ceil((S.x1 - S.x0) / side - 1e-9), ny = Math.ceil((S.y1 - S.y0) / side - 1e-9);
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) visit(C(S.x0 + (i + 0.5) * side, S.y0 + (j + 0.5) * side), side / 2);
    // the index: a grid of BUCKETS² buckets over V, each split as SPLIT says; a node {box, list, kids} lists the cells whose
    // values can lie in its box: a pole cell's where some |v| in it reaches 1/rho, another's where its disc's box and the
    // box of its edge's image (ib) meet it. kids: the first of its SUB² parts (row by row), or −1 (a leaf)
    const bw = (V.x1 - V.x0) / BUCKETS, bh = (V.y1 - V.y0) / BUCKETS, nodes = [];
    const vbox = cells.map((c) => (c.pole ? null : { x0: Math.max(c.vc.re - c.rho, c.ib.x0), x1: Math.min(c.vc.re + c.rho, c.ib.x1), y0: Math.max(c.vc.im - c.rho, c.ib.y0), y1: Math.min(c.vc.im + c.rho, c.ib.y1) }));
    const holds = (n, b) => (cells[n].pole ? Math.hypot(Math.max(Math.abs(b.x0), Math.abs(b.x1)), Math.max(Math.abs(b.y0), Math.abs(b.y1))) * cells[n].rho >= 1 : meets(vbox[n], b));
    for (let j = 0; j < BUCKETS; j++) for (let i = 0; i < BUCKETS; i++) nodes.push({ box: { x0: V.x0 + i * bw, x1: V.x0 + (i + 1) * bw, y0: V.y0 + j * bh, y1: V.y0 + (j + 1) * bh }, list: [], kids: -1 });
    cells.forEach((c, n) => {
      if (c.pole) { nodes.forEach((q, k) => { if (k < BUCKETS * BUCKETS && holds(n, q.box)) q.list.push(n); }); return; }
      const b = vbox[n], i0 = Math.max(0, Math.floor((b.x0 - V.x0) / bw)), i1 = Math.min(BUCKETS - 1, Math.floor((b.x1 - V.x0) / bw));
      const j0 = Math.max(0, Math.floor((b.y0 - V.y0) / bh)), j1 = Math.min(BUCKETS - 1, Math.floor((b.y1 - V.y0) / bh));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) nodes[j * BUCKETS + i].list.push(n);
    });
    const split = (q, depth) => {
      if (q.list.length <= SPLIT || depth >= SPLIT_DEPTH) return;
      const w = (q.box.x1 - q.box.x0) / SUB, h = (q.box.y1 - q.box.y0) / SUB, first = nodes.length, kids = [];
      for (let j = 0; j < SUB; j++) for (let i = 0; i < SUB; i++) {
        const box = { x0: q.box.x0 + i * w, x1: q.box.x0 + (i + 1) * w, y0: q.box.y0 + j * h, y1: q.box.y0 + (j + 1) * h }, k = { box, list: q.list.filter((n) => holds(n, box)), kids: -1 };
        nodes.push(k); kids.push(k);
      }
      // (a split that leaves a part with more than SPLIT_KEEP of q's cells is undone: those cells' values spread over all of q)
      if (kids.some((k) => k.list.length > SPLIT_KEEP * q.list.length)) { nodes.length = first; return; }
      q.kids = first; q.list = [];
      for (const k of kids) split(k, depth + 1);
    };
    for (let k = 0; k < BUCKETS * BUCKETS; k++) split(nodes[k], 0);
    if (o.prune !== false) prune(cells, nodes, BUCKETS, V);
    const buckets = nodes.map((q) => q.list);
    stats.cells = cells.length; stats.evals = counter.n;
    stats.ms = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
    // (the table as a GPU texture would hold it: per cell v_c, rho, the box's corner and half-size, a flag, and K
    // complex coefficients, float32; and per bucket its cells' indices, uint32)
    const refs = buckets.reduce((s, b) => s + b.length, 0);
    const bytes = cells.length * 4 * (2 + 1 + 3 + 1 + 2 * K) + 4 * (refs + 2 * nodes.length);
    const tab = fromPacked(pack(cells, nodes, { BUCKETS, S, V, K, critical: crit.map((z) => [z.re, z.im]) }));
    return Object.assign(tab, { cells, bytes, buckets: refs, index: buckets, stats, failedAt });
  }
  // The table as plain arrays, which a worker posts without copying: {f64, starts, counts, refs, BUCKETS, S, V, K,
  // maxBucket, critical}. f64, CELL64(K) numbers a cell: v_c (re, im), rho, kind (0 a Taylor cell, 1 a Puiseux one, 2 a
  // pole's), its box (x0, y0, x1, y1), its tolerance e, then its K coefficients (re, im). Per index node (the BUCKETS²
  // buckets row by row, then the parts of those split): a leaf's start and count of its cells' numbers in refs, a split
  // node's first part and −1
  const CELL64 = (K) => 9 + 2 * K;
  function pack(cells, nodes, meta) {
    const W = CELL64(meta.K), f64 = new Float64Array(cells.length * W);
    cells.forEach((c, i) => {
      const o = i * W, b = c.box;
      f64.set([c.vc.re, c.vc.im, c.rho, c.pole ? 2 : c.crit ? 1 : 0, b.x0, b.y0, b.x1, b.y1, c.e], o);
      c.a.forEach((a, k) => { f64[o + 9 + 2 * k] = a.re; f64[o + 10 + 2 * k] = a.im; });
    });
    const starts = new Int32Array(nodes.length), counts = new Int32Array(nodes.length);
    const refs = new Int32Array(nodes.reduce((n, q) => n + q.list.length, 0));
    let r = 0;
    nodes.forEach((q, k) => {
      if (q.kids >= 0) { starts[k] = q.kids; counts[k] = -1; return; }
      starts[k] = r; counts[k] = q.list.length;
      for (const n of q.list) refs[r++] = n;
    });
    return Object.assign({ f64, starts, counts, refs, maxBucket: counts.reduce((m, n) => Math.max(m, n), 0) }, meta);
  }
  // Reversion.fromPacked(p) -> table {solve, solveD, packed: p, cellCount, BUCKETS, S, V, K, maxBucket, critical}, from
  // pack's arrays (a worker's table, or build's own). solveD(v) -> [{z, d}] (d = dz/dv): the cells of v's index leaf (its
  // bucket, then down the parts that hold v) whose disc
  // holds v, each series by Horner with its derivative at v (a Taylor cell's in v − v_c; a Puiseux cell's at both signs of
  // s = √(v − v_c), d = g′/(2s); a pole cell's in w = 1/v, d = −g′ w²), a point kept where it lies in its cell's box
  // widened by the cell's tolerance e, in S, and not within 2e of one kept (the owner rule of the header)
  function fromPacked(p) {
    const { f64, starts, counts, refs, BUCKETS: B, S, V, K } = p, W = CELL64(K);
    const bw = (V.x1 - V.x0) / B, bh = (V.y1 - V.y0) / B;
    // (the series of the cell at o at x: [zr, zi, gr, gi], value and derivative)
    const series = (o, xr, xi) => {
      let sr = 0, si = 0, gr = 0, gi = 0;
      for (let k = K - 1; k >= 0; k--) {
        const tr = gr * xr - gi * xi + sr; gi = gr * xi + gi * xr + si; gr = tr;
        const ur = sr * xr - si * xi + f64[o + 9 + 2 * k]; si = sr * xi + si * xr + f64[o + 10 + 2 * k]; sr = ur;
      }
      return [sr, si, gr, gi];
    };
    const solveD = (v) => {
      const i = Math.floor((v.re - V.x0) / bw), j = Math.floor((v.im - V.y0) / bh);
      if (i < 0 || j < 0 || i >= B || j >= B) return [];
      const out = [];
      let bi = j * B + i, x0 = V.x0 + i * bw, y0 = V.y0 + j * bh, w = bw, h = bh;
      while (counts[bi] < 0) {
        w /= SUB; h /= SUB;
        const ci = Math.min(SUB - 1, Math.max(0, Math.floor((v.re - x0) / w))), cj = Math.min(SUB - 1, Math.max(0, Math.floor((v.im - y0) / h)));
        x0 += ci * w; y0 += cj * h; bi = starts[bi] + cj * SUB + ci;
      }
      for (let r = starts[bi], end = r + counts[bi]; r < end; r++) {
        const o = refs[r] * W, kind = f64[o + 3], rho = f64[o + 2], e = f64[o + 8];
        const cand = [];
        if (kind === 2) {
          if (Math.hypot(v.re, v.im) * rho < 1) continue;
          const q = v.re * v.re + v.im * v.im, wr = v.re / q, wi = -v.im / q, [zr, zi, gr, gi] = series(o, wr, wi);
          const w2r = wr * wr - wi * wi, w2i = 2 * wr * wi;
          cand.push([zr, zi, -(gr * w2r - gi * w2i), -(gr * w2i + gi * w2r)]);
        } else {
          const dr = v.re - f64[o], di = v.im - f64[o + 1];
          if (Math.hypot(dr, di) > rho) continue;
          if (kind === 0) { const [zr, zi, gr, gi] = series(o, dr, di); cand.push([zr, zi, gr, gi]); }
          else {
            const s = CX.sqrt(C(dr, di));
            for (const g of [1, -1]) {
              const xr = g * s.re, xi = g * s.im, [zr, zi, gr, gi] = series(o, xr, xi), q = 4 * (xr * xr + xi * xi);
              cand.push([zr, zi, (2 * (gr * xr + gi * xi)) / q, (2 * (gi * xr - gr * xi)) / q]);
            }
          }
        }
        for (const [zr, zi, dr, di] of cand) {
          if (!(Number.isFinite(zr) && Number.isFinite(zi))) continue;
          if (!(zr >= f64[o + 4] - e && zr <= f64[o + 6] + e && zi >= f64[o + 5] - e && zi <= f64[o + 7] + e)) continue;
          if (!(zr >= S.x0 && zr <= S.x1 && zi >= S.y0 && zi <= S.y1)) continue;
          if (out.some((m) => Math.hypot(m.z.re - zr, m.z.im - zi) <= 2 * e)) continue;
          out.push({ z: C(zr, zi), d: C(dr, di) });
        }
      }
      return out;
    };
    return { solve: (v) => solveD(v).map((m) => m.z), solveD, packed: p, cellCount: f64.length / W, BUCKETS: B, S, V, K, maxBucket: p.maxBucket, critical: p.critical.map(([re, im]) => C(re, im)) };
  }
  // Reversion.drift(p, A) -> {d, dp}, or null: for the map G whose inverse is y = γ x + δ of the table's preimage x of
  // v = (w − β) / α (A: {alpha, beta, delta} complex, gamma > 0 real), at the values v in the disc of centre A.q and radius
  // A.rq, the bounds d of |w − y| and dp of |G′(y) − 1| = |α / (γ x′(v)) − 1| over the cells that can put a preimage y in
  // the box A.Y: those whose disc meets the values' and whose box (± e) mapped by γ x + δ meets A.Y (enclose, over a Taylor
  // cell's series in v − v_c and its derivative's). null: such a cell is a pole's or a Puiseux cell, or x′ may vanish
  // there (a generic zoom's blend below t0, Inverse.homOps, is then not taken; #2901)
  function drift(p, A) {
    const { f64, K } = p, W = CELL64(K), out = { d: 0, dp: 0 }, g = CX.div(A.alpha, C(A.gamma, 0)), ag = CX.abs(g), Y = A.Y;
    for (let o = 0; o < f64.length; o += W) {
      const kind = f64[o + 3], rho = f64[o + 2], e = f64[o + 8], xr = A.q.re - f64[o], xi = A.q.im - f64[o + 1];
      const at = (x, d) => A.gamma * x + d;
      if (at(f64[o + 4] - e, A.delta.re) > Y.x1 || at(f64[o + 6] + e, A.delta.re) < Y.x0 || at(f64[o + 5] - e, A.delta.im) > Y.y1 || at(f64[o + 7] + e, A.delta.im) < Y.y0) continue;
      if (kind === 2 ? (CX.abs(A.q) + A.rq) * rho < 1 : Math.hypot(xr, xi) > rho + A.rq) continue;
      if (kind !== 0) return null;
      const a = [], vc = C(f64[o], f64[o + 1]);
      for (let k = 0; k < K; k++) a.push(C(f64[o + 9 + 2 * k], f64[o + 10 + 2 * k]));
      // (w − y in v − v_c: α v_c + β − γ a_0 − δ, α − γ a_1, then −γ a_j; x′: (j + 1) a_{j+1})
      const b = a.map((c) => CX.scale(c, -A.gamma)), a1 = a.slice(1).map((c, j) => CX.scale(c, j + 1));
      b[0] = CX.add(b[0], CX.sub(CX.add(CX.mul(A.alpha, vc), A.beta), A.delta));
      b[1] = CX.add(b[1], A.alpha);
      const D = enclose(b, xr, xi, A.rq, Math.hypot), X = enclose(a1, xr, xi, A.rq, Math.hypot), m = Math.hypot(X.cr, X.ci), q2 = m * m - X.r * X.r;
      if (!(m > X.r) || !Number.isFinite(D.r)) return null;
      // (1 / x′ over its disc: the disc of centre conj(c) / (|c|² − r²) and radius r / (|c|² − r²))
      const gc = CX.sub(CX.mul(g, C(X.cr / q2, -X.ci / q2)), C(1, 0));
      out.d = Math.max(out.d, Math.hypot(D.cr, D.ci) + D.r);
      out.dp = Math.max(out.dp, CX.abs(gc) + (ag * X.r) / q2);
    }
    return out;
  }
  return { build, newton, pack, fromPacked, drift, CELL64, SUB, SPLIT_DEPTH };
})();
import { CX } from './cx.js';
export { Reversion, Reversion as 'module.exports' };
