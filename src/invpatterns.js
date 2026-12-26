// @ts-check
'use strict';
// The patterns of the mapped views with analytic footprints, float64 (notes/sphere-design/SPEC.md, 6.1-6.3): the
// CPU twin of the GPU's (gl.js). Inverse takes these names
// at the top of its closure (const { ... } = InvPatterns). A closure of its own, as every module of src/ is.
const InvPatterns = (() => {
  const { C } = CX;
  const { add, sub, mul, div, abs, log, scale, isZero, isFin } = CX;
  const PI = Math.PI, TAU = 2 * PI, LN2 = Math.LN2;
  const ONE = C(1, 0), ZERO = C(0, 0);

  // =====================================================================================================
  // 10. Patterns with analytic footprints (SPEC 6.1-6.3), float64
  // =====================================================================================================
  const PATTERNS = { solid: 0, checker: 1, polar: 2, tiles: 3, grid: 4, polargrid: 5, phase: 6, stretch: 7, sphere: 8 };
  const fract = (x) => x - Math.floor(x);
  const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  const clampS = (x) => (x < -1 ? -1 : x > 1 ? 1 : x);
  const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  // the GPU's ixChecker (gl.js): for w < 1 the box-filtered square wave as the ramp around the nearest cell edge
  // (no cancellation), else the difference of two fract() terms
  const sqAA = (p, w) => {
    if (w >= 1) return clampS(2 * (Math.abs(fract((p - 0.5 * w) * 0.5) - 0.5) - Math.abs(fract((p + 0.5 * w) * 0.5) - 0.5)) / w);
    const n = Math.floor(p + 0.5), q = p - n, sg = ((n % 2) + 2) % 2 ? -1 : 1;
    return sg * clampS(2 * q / Math.max(w, 2.4e-7 * Math.abs(p), 1e-300));
  };
  function checkerAA(px, py, wx, wy) { return 0.5 - 0.5 * sqAA(px, wx) * sqAA(py, wy); }
  const moire = (wx, wy) => smooth(0.18, 0.45, Math.max(wx, wy));
  const iso = (x, w, px) => { const d = Math.abs(fract(x + 0.5) - 0.5) / Math.max(w, 1e-6); return 1 - smooth(0.5 * px - 0.5, 0.5 * px + 0.6, d); };
  const iso0 = (x, w, px) => { const d = Math.abs(x) / Math.max(w, 1e-30); return 1 - smooth(0.5 * px - 0.5, 0.5 * px + 0.6, d); };
  const dfade = (w) => 1 - smooth(0.15, 0.35, w);
  const Gsaw = (x) => { const f = fract(x); return 0.5 * Math.floor(x) + 0.5 * f * f; };
  const sawAA = (x, w) => { w = Math.max(w, 1e-5); const f = fract(x); return (Gsaw(f + 0.5 * w) - Gsaw(f - 0.5 * w)) / w; };
  const net = (gx, gy, wx, wy) => Math.max(iso(gx, wx, 1), iso(gy, wy, 1)) * (1 - moire(wx, wy));
  const sdBox = (qx, qy, ax, ay, bx, by) => {
    const cx0 = 0.5 * (ax + bx), cy0 = 0.5 * (ay + by), hx = 0.5 * (bx - ax), hy = 0.5 * (by - ay);
    const dx = Math.abs(qx - cx0) - hx, dy = Math.abs(qy - cy0) - hy;
    return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0);
  };
  const hexRGB = (h, d) => { const m = /^#?([0-9a-f]{6})/i.exec(String(h || '')); const x = m ? m[1] : d.replace('#', ''); return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16) / 255); };
  const par2 = (a, b) => ((((Math.floor(a) + Math.floor(b)) % 2) + 2) % 2);
  // Inverse.patternColor(look, cand) -> {col: [r, g, b] (sRGB 0..1), par: parity of the checker cell (-1: none),
  //  mo: moiré fade}. look: {pattern (id or name), c0, c1, k ([r, g, b]), cell, lines, origin [x, y], sphN, dpr};
  //  cand: {z, dX, dY, lam, dLX, dLY, J, JL}. The pattern-aligned origin Q is 0 (float64 needs no snapping).
  function patternColor(lk, e) {
    const pat = typeof lk.pattern === 'number' ? lk.pattern : (PATTERNS[lk.pattern] ?? 1);
    const c0 = lk.c0, c1 = lk.c1, k = lk.k, cell = lk.cell || 1, dpr = lk.dpr || 1;
    const avg = mixc(c0, c1, 0.5);
    let z = e.z;
    const dX = e.dX, dY = e.dY;
    // a leaf near a saturation anchor p (z = p + delta): cell coordinates relative to Q (p snapped to 10 cells, as the
    // GPU's vQ) and log z = log p + log(1 + delta / p) without the rounding of p + delta (the GPU's anchored pattern)
    let g = [z.re / cell, z.im / cell], lamA = null, gK = [0, 0];
    if (e.anc) {
      // Q: the cell corner nearest to p; g relative to it (precise), its integer shift k mod 10 added after the
      // magnification below (the GPU's gK)
      const p = e.anc.p, kx = Math.round(p.re / cell), ky = Math.round(p.im / cell);
      g = [(p.re - kx * cell + e.anc.d.re) / cell, (p.im - ky * cell + e.anc.d.im) / cell];
      gK = [((kx % 10) + 10) % 10, ((ky % 10) + 10) % 10];
      if (isZero(p)) lamA = { lam: e.anc.l, dLX: e.anc.dLX, dLY: e.anc.dLY };
      else {
        const eps = div(e.anc.d, p), zz = add(p, e.anc.d);
        const l1 = abs(eps) < 1e-4 ? sub(eps, scale(mul(eps, eps), 0.5)) : log(add(ONE, eps));
        lamA = { lam: add(log(p), l1), dLX: div(dX, zz), dLY: div(dY, zz) };
        // the log-polar cells relative to the corner nearest to log p (the GPU's gpA)
        const lp = log(p), gx = lp.re * 16 / TAU, gy = lp.im * 16 / TAU, nx = Math.round(gx), ny = Math.round(gy);
        lamA.gpA = [(gx - nx) + l1.re * 16 / TAU, (gy - ny) + l1.im * 16 / TAU, ((nx % 2) + 2) % 2, ((ny % 2) + 2) % 2];
      }
      z = add(p, e.anc.d);
    }
    const gw = [(Math.abs(dX.re) + Math.abs(dY.re)) / cell, (Math.abs(dX.im) + Math.abs(dY.im)) / cell];
    // the GPU's magnification of footprints far below the AA filters' resolution (gl.js PATTERN_SRC 'analytic'): the
    // position relative to the nearest cell edge is magnified with the footprint (a sheet compressed onto a cell
    // corner shows its cells, not the average), where the footprint is above the float32 resolution of g
    {
      const gm = Math.max(gw[0], gw[1]);
      if (pat !== 3 && gm < 1e-6 && gm > 4.8e-7 * Math.max(Math.abs(g[0]), Math.abs(g[1]))) {
        const sc = 1e-3 / Math.max(gm, 1e-37);
        for (let i = 0; i < 2; i++) { const ne = Math.floor(g[i] + 0.5); g[i] = ne + Math.max(-0.49, Math.min(0.49, (g[i] - ne) * sc)); gw[i] *= sc; }
      }
    }
    g[0] += gK[0]; g[1] += gK[1];
    const m = moire(gw[0], gw[1]);
    const o = lk.origin || [0, 0], ox = o[0] ?? o.re ?? 0, oy = o[1] ?? o.im ?? 0;
    const LA = lamA || (e.lam && e.dLX ? { lam: e.lam, dLX: e.dLX, dLY: e.dLY } : null);
    const useLam = !!(LA && ox === 0 && oy === 0);
    // log-polar coordinates about the origin and their per-pixel derivatives d(log v) = dz / v
    const polar = () => {
      if (useLam) return { lr: LA.lam.re, th: LA.lam.im, qX: LA.dLX, qY: LA.dLY };
      const v = C(z.re - ox, z.im - oy), r = abs(v);
      return { lr: Math.log(Math.max(r, 1e-300)), th: Math.atan2(v.im, v.re), qX: div(dX, v), qY: div(dY, v) };
    };
    let col = c0, par = -1, mo = 0;
    switch (pat) {
      case 1: {
        col = mixc(mixc(c0, c1, checkerAA(g[0], g[1], gw[0], gw[1])), avg, m);
        if (lk.lines) col = mixc(col, k, 0.35 * net(g[0], g[1], gw[0], gw[1]));
        par = par2(g[0], g[1]); mo = m; break;
      }
      case 2: {
        const P = polar(), f = 16 / TAU;
        const gA = useLam && lamA && lamA.gpA ? lamA.gpA : null;
        const gp = gA ? [gA[0], gA[1]] : [P.lr * f, P.th * f], gpw = [(Math.abs(P.qX.re) + Math.abs(P.qY.re)) * f, (Math.abs(P.qX.im) + Math.abs(P.qY.im)) * f];
        if (gA) {   // the GPU's magnification of sub-resolution log-polar footprints (programs with anchors: IX_ANC)
          const gm = Math.max(gpw[0], gpw[1]);
          if (gm < 1e-6 && gm > 4.8e-7 * Math.max(Math.abs(gp[0]), Math.abs(gp[1]))) {
            const sc = 1e-3 / Math.max(gm, 1e-37);
            for (let i = 0; i < 2; i++) { const ne = Math.floor(gp[i] + 0.5); gp[i] = ne + Math.max(-0.49, Math.min(0.49, (gp[i] - ne) * sc)); gpw[i] *= sc; }
          }
          if (gA) { gp[0] += gA[2]; gp[1] += gA[3]; }
        }
        const mp = moire(gpw[0], gpw[1]);
        col = mixc(mixc(c0, c1, checkerAA(gp[0], gp[1], gpw[0], gpw[1])), avg, mp);
        if (lk.lines) col = mixc(col, k, 0.35 * net(gp[0], gp[1], gpw[0], gpw[1]));
        const rr = Math.exp(P.lr), gr = rr / cell, fgr = (Math.abs(P.qX.re) + Math.abs(P.qY.re)) * rr / cell;
        // the near-origin fade to c0 only without an exact Lambda (gl.js PATTERN_SRC 'analytic': with Lambda the cells
        // are resolved for any |z|, and fading the sheets near 0 made seams under z^i)
        const rc = gr * 12;
        if (!useLam) col = mixc(c0, col, clamp01(0.5 + (rc - 1) / Math.max(fgr * 12, 1e-9)));
        par = par2(gp[0], gp[1]); mo = mp; break;
      }
      case 3: {
        const ca = c1, cb = mixc(c1, c0, 0.35);
        col = mixc(ca, cb, checkerAA(g[0], g[1], gw[0], gw[1]));
        const qx = fract(g[0]), qy = fract(g[1]);
        const d = Math.min(sdBox(qx, qy, 0.30, 0.18, 0.42, 0.82), sdBox(qx, qy, 0.30, 0.70, 0.72, 0.82), sdBox(qx, qy, 0.30, 0.46, 0.62, 0.56));
        const pw = Math.max(0.5 * (gw[0] + gw[1]), 1e-12);
        const cov = clamp01(0.5 - d / pw) * smooth(10, 16, 1 / (pw * dpr));
        col = mixc(mixc(col, k, cov), mixc(ca, cb, 0.5), m);
        par = par2(g[0], g[1]); mo = m; break;
      }
      case 4: {
        const fs = [Math.abs(dX.re) + Math.abs(dY.re), Math.abs(dX.im) + Math.abs(dY.im)];
        const re1 = iso(g[0], gw[0], 1.25 * dpr) * dfade(gw[0]), re5 = iso(g[0] / 5, gw[0] / 5, 1.75 * dpr) * dfade(gw[0] / 5);
        const im1 = iso(g[1], gw[1], 1.0 * dpr) * dfade(gw[1]), im5 = iso(g[1] / 5, gw[1] / 5, 1.5 * dpr) * dfade(gw[1] / 5);
        const ax = Math.max(iso0(z.re, fs[0], 2 * dpr), iso0(z.im, fs[1], 2 * dpr));
        col = mixc(c1, mixc(c0, k, 0.5), 0.3 * m);
        col = mixc(col, c0, Math.max(im1, im5));
        col = mixc(col, k, Math.max(re1, re5));
        col = mixc(col, k, ax);
        mo = m; break;
      }
      case 5: {
        const P = polar(), rr = Math.exp(P.lr);
        const gr = rr / cell, fgr = (Math.abs(P.qX.re) + Math.abs(P.qY.re)) * rr / cell;
        const ra = P.th * (12 / PI), fra = (Math.abs(P.qX.im) + Math.abs(P.qY.im)) * (12 / PI);
        col = mixc(c1, mixc(c0, k, 0.5), 0.2 * moire(fgr, fgr));
        col = mixc(col, c0, iso(gr, fgr, dpr) * dfade(fgr));
        col = mixc(col, k, 0.7 * iso(ra, fra, dpr) * dfade(fra));
        col = mixc(col, k, iso(ra / 6, fra / 6, 1.75 * dpr) * dfade(fra / 6));
        break;
      }
      case 6: {                                                          // source phase: the GPU's formula
        // sw = mix(sawAA(lr, flr), 0.5, moire(flr)), wheel(arg, 0.62 + 0.14 sw): the OKLCH LUT through GLR.phaseRGB (the
        // same texels, bilinear) when gl.js is loaded; lr = ln|z| 6/pi, flr = (|Re(dX/z)| + |Re(dY/z)|) 6/pi
        const th = Math.atan2(z.im, z.re), lr = Math.log(Math.max(abs(z), 1e-300)) * (6 / PI);
        const zz = isZero(z) ? C(1e-300, 0) : z, qx = div(dX, zz), qy = div(dY, zz);
        const flr = (Math.abs(qx.re) + Math.abs(qy.re)) * (6 / PI);
        const sw = sawAA(lr, flr) * (1 - moire(flr, flr)) + 0.5 * moire(flr, flr);
        const L = 0.62 + 0.14 * sw;
        if (GLR.phaseRGB) col = GLR.phaseRGB(th, L);
        else {
          const h = (th / TAU + 1) % 1, v = L;
          const f = (n) => { const kk = (n + h * 6) % 6; return v - v * 0.55 * Math.max(0, Math.min(kk, 4 - kk, 1)); };
          col = [f(5), f(3), f(1)];
        }
        if (lk.lines) col = mixc(col, k, 0.35 * net(g[0], g[1], gw[0], gw[1]));
        break;
      }
      case 7: {
        const J = e.J;
        let lj;
        if (e.lam && e.JL) { const T = e.JL; lj = 2 * e.lam.re / LN2 + Math.log2(Math.abs(T[0] * T[3] - T[1] * T[2])); }
        else lj = Math.log2(Math.abs(J[0] * J[3] - J[1] * J[2]));
        const vJac = -0.5 * lj, t = Math.max(-1, Math.min(1, vJac / 3));
        const sx = lk.stretch || {};
        const shrink = hexRGB(sx.shrink, '#2E69B2'), grow = hexRGB(sx.grow, '#D79628'), mid = hexRGB(sx.mid, '#E9F0F2');
        col = t < 0 ? mixc(mid, shrink, Math.pow(-t, 0.8)) : mixc(mid, grow, Math.pow(t, 0.8));
        col = mixc(col, k, 0.18 * Math.max(iso(g[0], gw[0], dpr), iso(g[1], gw[1], dpr)) * (1 - m));
        break;
      }
      case 8: {                                                          // spherical checker (6.3)
        const P = polar(), nLon = Math.max(4, lk.sphN || 16), nLat = nLon / 2;
        const lat = P.lr > 0 ? PI - 2 * Math.atan(Math.exp(-P.lr)) : 2 * Math.atan(Math.exp(P.lr));
        const sc = 1 / Math.cosh(P.lr);                                   // 2 rho / (1 + rho^2)
        const gs = [P.th * nLon / TAU, lat * nLat / PI];
        const gsw = [(Math.abs(P.qX.im) + Math.abs(P.qY.im)) * nLon / TAU, (Math.abs(P.qX.re) + Math.abs(P.qY.re)) * sc * nLat / PI];
        const ms = moire(gsw[0], gsw[1]);
        col = mixc(mixc(c0, c1, checkerAA(gs[0], gs[1], gsw[0], gsw[1])), avg, ms);
        if (lk.lines) col = mixc(col, k, 0.35 * net(gs[0], gs[1], gsw[0], gsw[1]));
        par = par2(gs[0], gs[1]); mo = ms; break;
      }
      default:
        if (lk.lines) col = mixc(col, k, 0.35 * net(g[0], g[1], gw[0], gw[1]));
        par = 0; mo = 0;
    }
    return { col, par, mo };
  }

  // The early stop's power prefix (Inverse.prepare, 3.6; #2889). powPrefix(pre, affOf): the ops pre before an additive
  // family all affine (affOf) but one IPOW n > 1 or one ROOTPOW of real s > 0, u = A2((A1 z)^n) or A2((A1 z)^s):
  // {g: 0, al, be, ia, inv, c0}, y = al u + be = (A1 z)^q (q = n, s), so a member's points z (n of them, or the branch's
  // one) lie on the circle about c0 = A1^-1(0) of radius |y|^inv ia (ia = 1 / |A1'|, inv = 1 / q; g, prefixStopLB's kind:
  // a power prefix); else null
  function powPrefix(pre, affOf) {
    const k = pre.findIndex((x) => x.kind === 'IPOW' || x.kind === 'ROOTPOW');
    if (k < 0 || pre.some((x, i) => i !== k && !affOf(x))) return null;
    const P = pre[k].p, q = pre[k].kind === 'IPOW' ? (P.n > 1 ? P.n : NaN) : (P.s.im === 0 && P.s.re > 0 ? P.s.re : NaN);
    if (!(q > 0)) return null;
    const A1 = affCompose(pre.slice(0, k), affOf), A2 = affCompose(pre.slice(k + 1), affOf), al = CX.inv(A2.a);
    return { g: 0, al, be: scale(mul(al, A2.b), -1), ia: 1 / abs(A1.a), inv: 1 / q, c0: scale(div(A1.b, A1.a), -1) };
  }
  // affCompose(xs, affOf): the affine ops xs composed in order, {a, b}: u -> a u + b
  function affCompose(xs, affOf) {
    let a = ONE, b = C(0, 0);
    for (const x of xs) {
      const f = affOf(x);
      a = mul(f.a, a); b = add(mul(f.a, b), f.b);
    }
    return { a, b };
  }
  // prefixStopLB(sp, R, u, p, goUp) (the GPU's ixPrefixStop): the stop of a prefix sp whose members' points y = al u + be
  // run along a line with the family's members u: from member u on along +-p (goUp), every member's points have sheet
  // keys at least this when |y| grows that way (|y|^2 is convex along the line, so it keeps growing, and each G below
  // grows with it). The next member's points z have |z - the window's centre| >= r - sp.F, r = G(|y +- al p|), G by the
  // prefix's kind sp.g (PREFIX_G; the GPU's uIxStopT[1].w and uIxPreT[1].w):
  //   0, a power prefix: r = |y|^inv ia, the radius of the circle about c0 its points lie on, F the most c0 is from the
  //      window's centre;
  //   1, exp (prePrefix: y = e^x, x = A1 z + B1): Re x = ln|y|, r = ln|y| ia, F = Re x_c ia (x_c the centre's x; F
  //      signed, as r is);
  //   2, sin, cos (|y| <= cosh Im x) and sinh, cosh (|y| <= cosh Re x): r = acosh(max(1, |y|)) ia, or ln|y| ia past |y|
  //      = 1e18 (below acosh; the GPU's float32 acosh overflows there), F = |Im x_c| ia (Re x_c's for sinh and cosh);
  // ia = 1 / |A1'|. The key log2(1 + |z - centre| / R) + its singular terms (each at least 0) is then at least
  // log2(1 + max(0, r - F) / R); else -Infinity
  // (the bound less POW_EPS (|r| + |F|), the float32 rounding of r - F on the GPU, its twin: far from the centre at a deep
  // zoom that rounding passes a step of the key)
  const POW_EPS = 4.77e-7;
  const PREFIX_G = [(sp, a) => Math.pow(a, sp.inv) * sp.ia, (sp, a) => Math.log(a) * sp.ia, (sp, a) => (a > 1e18 ? Math.log(a) : Math.acosh(Math.max(1, a))) * sp.ia];
  function prefixStopLB(sp, R, u, p, goUp) {
    const y = add(mul(sp.al, u), sp.be), ap = scale(mul(sp.al, p), goUp ? 1 : -1);
    if (y.re * ap.re + y.im * ap.im < 0) return -Infinity;
    const r = PREFIX_G[sp.g](sp, abs(add(y, ap)));
    return Math.log2(1 + Math.max(0, r - sp.F - POW_EPS * (Math.abs(r) + Math.abs(sp.F))) / R);
  }
  // Two periodic families (Inverse.prepare; #3187). prePrefix(ops, fam, affOf, c): the plan's window families are exactly
  // two additive ones, the inner (op j0) one of PRE_KINDS behind affine ops, the outer (op j1) behind it and affine ops
  // only, every other op affine: x = A1 z + B1 is the inner op's input (EXPC's x scaled by its L0), u = A2 P(x) + B2 the
  // outer op's, so the outer family's members carry y = al u + be = P(x) along a line. {op: j1, inner: j0, g, al, be, ia,
  // F}, prefixStopLB's data for the outer family (kinds 1 and 2), with c the window's centre; else null
  const PRE_KINDS = { EXP: 1, EXPC: 1, SIN: 2, COS: 2, SINH: 2, COSH: 2 };
  function prePrefix(ops, fam, affOf, c) {
    const js = [];
    fam.forEach((F, j) => { if (F && (F.type === 'add' || (F.type === 'log' && F.inf))) js.push(j); });
    if (js.length !== 2 || js.some((j) => fam[j].type !== 'add')) return null;
    const [j0, j1] = js, g = PRE_KINDS[ops[j0].kind];
    if (!g || ops.some((x, j) => j !== j0 && j !== j1 && !affOf(x))) return null;
    let A1 = affCompose(ops.slice(0, j0), affOf);
    const A2 = affCompose(ops.slice(j0 + 1, j1), affOf);
    if (ops[j0].kind === 'EXPC') A1 = { a: mul(ops[j0].p.L0, A1.a), b: mul(ops[j0].p.L0, A1.b) };
    if (isZero(A1.a) || isZero(A2.a)) return null;
    const al = CX.inv(A2.a), xc = add(mul(A1.a, c), A1.b), ia = 1 / abs(A1.a);
    const X = g === 1 ? xc.re : ops[j0].kind === 'SIN' || ops[j0].kind === 'COS' ? Math.abs(xc.im) : Math.abs(xc.re);
    return { op: j1, inner: j0, g, al, be: scale(mul(al, A2.b), -1), ia, F: X * ia };
  }
  // preCert(plan, prep, walk, stopAt, pane) (Inverse.prepare's grant of prePrefix's plans): the walks (walk(w) -> its
  // leaves, the walker's own count) of pixels w of the pane, the box the plan's pixels lie in (the whole plane is the steps
  // view's, whose planes share one camera: its screen pane, grown by the most a pan or zoom moves it before the plan is
  // prepared again, 03-exact-images' invCertPane): a 6 x 6 grid over it, its edges and corners
  // included, and the images w = F(z) that fall in it of a 4 x 4 grid of z = c + delta, |delta| up to pi / |A1'| each
  // way: half the inner family's period (2 pi in x) along it, within which every pixel's nearest preimage to c lies;
  // across the period that distance has no bound, and those pixels are covered by t_pre_stop's measured margin (the
  // pane's worst walk at most twice the certificate's), not by this construction. A sample within PRE_OMIT (1 + |omega|)
  // of one of the outer op's finite asymptotic values omega (carried to w by the ops after it) walks the near-pole branch
  // and is left out. {max, walks, dropped}; the samples stop once one walk passes stopAt
  // PRE_OMIT: a distance in w, the value space (relative to 1 + |omega|), not in pixels
  const PRE_OMIT = 1e-6;
  function preCert(plan, prep, walk, stopAt, pane) {
    const W = prep.win, cx0 = (W.x0 + W.x1) / 2, cy0 = (W.y0 + W.y1) / 2, hc = PI * prep.stopPre.ia;
    const ops = plan.ops, jq = prep.stopPre.op, fwd = (z, from, to) => { let w = z; for (const x of ops.slice(from, to)) w = x.fwd(w); return w; };
    const inPane = (w) => w.re >= pane.x0 && w.re <= pane.x1 && w.im >= pane.y0 && w.im <= pane.y1;
    const ws = [];
    for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) ws.push(C(pane.x0 + (pane.x1 - pane.x0) * a / 5, pane.y0 + (pane.y1 - pane.y0) * b / 5));
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
      const w = fwd(C(cx0 + ((-1 + 2 * a / 3) * 0.999 + 1e-3) * hc, cy0 + ((-1 + 2 * b / 3) * 0.999 + 7e-4) * hc), 0, ops.length);
      if (CX.isFin(w) && inPane(w)) ws.push(w);
    }
    const om = ((ops[jq].critical ? ops[jq].critical().asym : null) || []).filter((a) => a && CX.isFin(a)).map((a) => fwd(a, jq + 1, ops.length)).filter(CX.isFin);
    const out = { max: 0, walks: [], dropped: 0 };
    for (const w of ws) {
      if (om.some((q) => abs(sub(w, q)) < PRE_OMIT * (1 + abs(q)))) { out.dropped++; continue; }
      const n = walk(w);
      out.walks.push(n);
      if (n > out.max) out.max = n;
      if (out.max > stopAt) break;
    }
    return out;
  }
  // powStopSet(prep, pre, affOf, win): prep's stop by the power prefix of the ops pre before its window family (prep.stopPow,
  // its F the most its circles' centre is from win's centre) -> whether there is one
  function powStopSet(prep, pre, affOf, win) {
    prep.stopPow = powPrefix(pre, affOf);
    if (prep.stopPow) prep.stopPow.F = abs(add(prep.stopPow.c0, CX.C(-0.5 * (win.x0 + win.x1), -0.5 * (win.y0 + win.y1))));
    return !!prep.stopPow;
  }
  // The early stop of an additive family behind affine ops (3.6; #2987). addStopSet(prep, j, cap): op j is prep's stop op,
  // and prep.stopPer its bound's data when op j is an additive family on a clipped member line (prep.rspec[j], u = A z + B):
  // { d, n, o, eps }, n the most members a side walks (prep.N[j], at most cap), o = |B / A| + |c| (c the window's centre),
  // and, when the member step q = p / A is within 1e-9 |q| of a whole multiple k T of the key's period T and the key has
  // singular points P, d = n |q - k T| + PER_EPS max |P|, the step's drift over n members and the rounding of the points;
  // else d = -1. PER_EPS: the float32 rounding of a member and of its distances on the GPU, per unit of their magnitudes
  // (4 ulps), which both twins take off the distances (eps: it, for the GPU's uniform)
  const PER_EPS = 9.54e-7;
  function addStopSet(prep, j, cap) {
    prep.stopOp = j;
    const F = prep.fam[j], sp = prep.rspec[j], T = prep.per;
    if (!(F && F.type === 'add' && sp && sp.kind === 'clip')) return;
    const q = div(F.p, sp.A), n = Math.min(prep.N[j], cap), k = T ? Math.round((q.re * T.re + q.im * T.im) / (T.re * T.re + T.im * T.im)) : 0;
    const dq = k ? abs(sub(q, scale(T, k))) : Infinity;
    const W = prep.win, pe = PER_EPS * Math.max(0, ...prep.sing.map((p) => abs(p)));
    prep.stopPer = { d: prep.sing.length && dq <= 1e-9 * abs(q) ? n * dq + pe : -1, n, o: abs(div(sp.B, sp.A)) + Math.hypot(0.5 * (W.x0 + W.x1), 0.5 * (W.y0 + W.y1)), eps: PER_EPS };
  }
  // addStopLB(prep, zm, v, keyW) (Inverse's affStopLB, the GPU's ixAddStopLB): a lower bound of the keys of the
  // members after zm on the side of step v, the members on the ray a + s v, a = zm + v, s >= 0. Each key is
  // log2(1 + |z - c| / R) (c the window's centre) plus the singular terms w_P max(0, log2(rs / |z - P|_T)), each at least 0:
  //   - |z - c| is at least the ray's distance to c, less e = PER_EPS (|zm| + n |v| + o), the rounding of the members and of
  //     that distance;
  //   - with d >= 0 (prep.stopPer), every member is zm + j k T + j (q - k T), 1 <= j <= n, and |z - P|_T, the distance from
  //     z - P to the multiples of T, moves by at most |y| when z does by y: it is at most |zm - P|_T + d + e (d holds the
  //     drift and the rounding of P), so each singular term is at least w_P max(0, log2(rs / that)).
  function addStopLB(prep, zm, v, keyW) {
    const W = prep.win, sp = prep.stopPer, ac = sub(add(zm, v), C(0.5 * (W.x0 + W.x1), 0.5 * (W.y0 + W.y1))), u = scale(v, 1 / abs(v));
    const e = PER_EPS * (abs(zm) + sp.n * abs(v) + sp.o);
    let lb = Math.log2(1 + Math.max(0, abs(add(ac, scale(u, Math.max(0, -(ac.re * u.re + ac.im * u.im))))) - e) / prep.R);
    if (sp.d >= 0) for (const p of prep.sing) if (!p.fade) lb += keyW(p) * Math.max(0, Math.log2(prep.rs / (abs(perReduce(sub(zm, p), prep.per)) + sp.d + e)));
    return lb;
  }
  // The Möbius stop's bound (3.6): the members still to come lie within r = |z - pAcc| of the accumulation point pAcc,
  // so their key is at least log2(1 + max(0, dist(pAcc, W) - r) / R) plus, when pAcc is one of the key's points P, its
  // weight times max(0, log2(rs / r)) (sm.pInP). The GPU's ixStop implements the same bound
  function mobStopLB(prep, sm, z) {
    const r = abs(sub(z, sm.pAcc)), p = sm.pAcc, W = prep.win;
    const dxp = Math.max(W.x0 - p.re, 0, p.re - W.x1), dyp = Math.max(W.y0 - p.im, 0, p.im - W.y1);
    return Math.log2(1 + Math.max(0, Math.hypot(dxp, dyp) - r) / prep.R) + sm.pInP * Math.max(0, Math.log2(prep.rs / r));
  }
  // d reduced modulo the period per (null: d): d - k per with k the integer nearest the component of d along per
  function perReduce(d, per) {
    if (!per) return d;
    const k = Math.round((d.re * per.re + d.im * per.im) / (per.re * per.re + per.im * per.im));
    return k === 0 ? d : C(d.re - k * per.re, d.im - k * per.im);
  }
  // keyRamp(t): the sheet key's pole term (Inverse.sheetKey) of t = log2(rs / |z - p|): 0 for t <= -h, (t + h)^2 / 4h
  // for |t| < h, t for t >= h (h, KEY_RAMP_H, in log2 units of the radius ratio). It is C¹, so the key's switch between
  // two sheets turns no corner where a point crosses a pole's circle |z - p| = rs or two circles overlap (#3423); it
  // is max(0, t) outside the annulus rs 2^-h < |z - p| < rs 2^h and above it inside, so every lower bound the walk
  // takes from max(0, t) stays one. The GPU's keys take the same ramp and h (KEY_RAMP, 01-sheet-key.js)
  const KEY_RAMP_H = 0.125;
  // frontTake(st, c, tie, before): candidate c = {D, z, lam} into st, the front of a stream of candidates by
  // Inverse.order's rule (a glide frame's start key, #3267, Inverse.enumerate's): st.m, the smallest key so far, st.c,
  // the one in front of the others within the tie band of it, and st.r, the runner-up, the one next in that order (tie
  // and before: Inverse's dTie and tieBefore, larger Im z, then Re z). The inverse pass's IX_FADE_LEAF keeps the
  // same two
  function frontTake(st, c, tie, before) {
    const r = st.r;
    const front = c.D < st.m ? !(st.c && tie(c.D, st.c.D) && before(st.c, c)) : tie(st.m, c.D) && before(c, st.c);
    if (front) {
      st.r = st.c || null;
      st.c = c;
    } else if (!r || (c.D < r.D ? !(tie(c.D, r.D) && before(r, c)) : tie(r.D, c.D) && before(c, r))) {
      st.r = c;
    }
    st.m = Math.min(st.m, c.D);
  }
  // frontSteady(j, f) -> whether a tie point is the same preimage over the pixel's quad: j its fwidth (|x| + |y|), f its
  // footprint (|dX| + |dY|, dz per pixel step). A preimage moves by about its footprint from pixel to pixel, so one
  // moving more than FRONT_JUMP footprints is another preimage. frontJump(jF, fF, jR, fR) -> whether the front is the
  // same preimage over the quad and the runner-up is not (jF, fF the front's, jR, fR the runner-up's; frontWeight's
  // jump; the inverse pass's IX_FADE_MIX): the runner-up changed across the quad, and d with it, with no crossing
  const FRONT_JUMP = 4;
  const frontSteady = (j, f) => j <= FRONT_JUMP * f;
  const frontJump = (jF, fF, jR, fR) => frontSteady(jF, fF) && !frontSteady(jR, fR);
  // frontWeight(f, r, U, fw, before, band, jump) -> the front f's weight over the runner-up r in the start colour, as
  // the inverse pass's IX_FADE_MIX takes it (f, r: {D, cv, z}; U: the pixel's largest coverage; fw: the pixel's fwidth
  // of d, the first's key less the second's, the pair ordered front first where the front is the same preimage over
  // the quad (frontSteady), else by before, so that d keeps its orientation over the quad; band: the tie band at the
  // smaller key; jump: frontJump's answer at the pixel): 1 with no runner-up; else the front's coverage over U times
  // its key share, clamp(0.5 - d / fw) for the first, the rest for the second, 1 where fw is within the band or the
  // pair jumps (fw then spans the runner-up's change, not a crossing)
  function frontWeight(f, r, U, fw, before, band, jump) {
    if (!r || !(Math.abs(f.D - r.D) < 1e30)) return 1;
    const p = before(f, r), d = p ? f.D - r.D : r.D - f.D, q = Math.min(1, Math.max(0, 0.5 - d / fw));
    return (fw > band && !jump ? (p ? q : 1 - q) : 1) * Math.min(f.cv / U, 1);
  }
  const keyRamp = (t) => (t >= KEY_RAMP_H ? t : t <= -KEY_RAMP_H ? 0 : (t + KEY_RAMP_H) * (t + KEY_RAMP_H) / (4 * KEY_RAMP_H));
  // keyClasses(sing, per, keyW) (Inverse.keyClasses, with its weight keyW) -> sing with one point of each class modulo
  // per (the first, in sing's order, with the largest weight of its class), points within KEY_SAME (1 + |p|) of each
  // other one, in the inverse pass's key and the steps view's alike, so the two order a place's points the same way. A
  // multiple point found by Newton's method settles as a spread of copies (J(z^2)'s double pole at 0 as four points
  // 2e-7 to 5e-7 apart, from the steps view's pole tracks), each of which would add its term to the key. The inverse
  // pass's own points come exact (a multiple one once, dedupe, 1e-9), and two distinct ones nearer than KEY_SAME (1 +
  // |p|) are one here too: a view tells them apart only zoomed in past about 1e6 (500 px apart at the deepest, s 1e9),
  // where the key then weighs them as one point
  const KEY_SAME = 1e-6;
  function keyClasses(sing, per, keyW) {
    const out = [];
    for (const p of sing) {
      const j = out.findIndex((q) => abs(per ? perReduce(sub(p, q), per) : sub(p, q)) < KEY_SAME * (1 + abs(p)));
      if (j < 0) out.push(p);
      else if (keyW(p) > keyW(out[j])) {
        out[j] = Object.assign(C(out[j].re, out[j].im), { w: keyW(p) }, out[j].fade ? { fade: out[j].fade, ks: out[j].ks } : null);
      }
    }
    return out;
  }
  // The tests the whole plane's covers through a root share (halfCover, sectorSpec): ROOT_S_TOL, how far a root's power
  // may pass 1/2 and still count as it; alongStep(d, e), whether the directions d and e are parallel, within 1e-9 of
  // |d| |e| (a branch's boundary along a family's step)
  const ROOT_S_TOL = 1e-12;
  const alongStep = (d, e) => Math.abs(d.re * e.im - d.im * e.re) <= 1e-9 * abs(d) * abs(e);
  // The whole plane through one branch of a root into an additive family (Inverse.prepare; #3192). sectorSpec(pre, F, affOf):
  // the ops pre before the additive family F all affine but one ROOTPOW of power s = 1/n (a whole n >= 2), u =
  // A2((A1 z)^s): the n branches' points y = al u + be = (A1 z)^s tile the plane in sectors of angle 2 pi / n, one copy
  // of the chain each, and a point y is z = A1^-1(y^n) whatever its sector. Every copy then walks the same members
  // (sectorRange) and keeps its own sector's share of each layer (sectorShare), so the copies add up to the one walk over
  // all sectors: {kind: 'sector', root: the ROOTPOW's index, al, be, prep}; prep, what Inverse.prepare takes from it,
  // whatever key the caller gives: {secRoot: root, sing: [], per: null}, the key with no singular points and no period
  // in every copy. The step's poles through the root are a lattice with no period in z (tan's at ((pi/2 + k pi)/u)^2), so
  // a key that holds some of them (at most 4) and not the rest puts a far pixel's front beside the first it leaves out,
  // whose colour does not near the arrival plane's; with none the front is the member nearest the window's centre, as in
  // the step alone, whose period makes every pole one class. A side of a copy's sector may run along the members' step
  // (al p): every copy walks the same line, the power stop ends it by |y| alone, and the shares of a run of members
  // beside that side sum to 1 as anywhere. Null for any other prefix, and for halfCover's case (n = 2, a side along the
  // step, halfCover true: #3189's plan, each copy's half-plane holding its members whole)
  function sectorSpec(pre, F, affOf) {
    const r = pre.findIndex((x) => x.kind === 'ROOTPOW');
    if (!F || F.type !== 'add' || r < 0 || pre.some((x, i) => i !== r && !affOf(x))) return null;
    const P = pre[r].p, s = P.s.re, n = Math.round(1 / s);
    if (P.s.im !== 0 || !(n >= 2 && n <= SEC_N_MAX) || Math.abs(n * s - 1) > ROOT_S_TOL) return null;
    const A2 = affCompose(pre.slice(r + 1), affOf);
    if (isZero(A2.a)) return null;
    if (n === 2 && halfCover(pre, F.p, affOf)) return null;
    const al = CX.inv(A2.a);
    return { kind: 'sector', root: r, al, be: scale(mul(al, A2.b), -1), prep: { secRoot: r, sing: [], per: null } };
  }
  // sectorRange(sp, base, p, ms) (the GPU's ixRangeAdd, range kind 4): every copy walks the whole member line u_m = base +
  // m p, the members of every sector (a pixel's front over all of them may be any copy's), from the member nearest the
  // apex y = 0 of y_m = al u_m + be (else ms; |y_m| is convex in m, so it grows both ways from there and the power stop,
  // prefixStopLB, ends each side), as {lo, hi, ms}; the caller clamps ms into [lo, hi]
  function sectorRange(sp, base, p, ms) {
    const y0 = add(mul(sp.al, base), sp.be), dy = mul(sp.al, p), dya = abs(dy);
    const ma = Math.round(-(y0.re * dy.re + y0.im * dy.im) / (dya * dya));
    return { lo: -Infinity, hi: Infinity, ms: Number.isFinite(ma) ? ma : ms };
  }
  // (the most copies sectorShare sums: the GPU's loop bound; sectorSpec refuses a root of more)
  const SEC_N_MAX = 16;
  // sectorShare(a, p, k) (the GPU's ixSecShare): a leaf's share of its layer for this copy of a root's sector (the
  // root's op, Inverse.prepare's secRoot; the walk keeps its members below the ramp). p: the ROOTPOW's params, s = 1/n
  // and the branch's window (lo, hi) of width W; a: the member's place in it, Im L - lo; k: px per unit of a (|s| |u| over
  // the pixel's footprint). The n copies' windows tile Im L's period n W; each copy's coverage is clamp(lv_d + 1/2),
  // lv_d = (W/2 - |a - W/2 - d W|) k its level (a's offset from window d's middle reduced modulo n W), and its share is
  // its own coverage over the n coverages' sum: they sum to 1 at every point, also within a pixel of the apex y = 0,
  // where every level tends to 0. The layer itself covers by the shape alone (Inverse.enumerate's leaf)
  function sectorShare(a, p, k) {
    const n = Math.round(1 / Math.abs(p.s.re)), W = p.hi - p.lo;
    let own = 0, sum = 0;
    for (let d = 0; d < n; d++) {
      let c = a - W / 2 - d * W;
      c -= n * W * Math.round(c / (n * W));
      const cv = Math.min(1, Math.max(0, (W / 2 - Math.abs(c)) * k + 0.5));
      if (d === 0) own = cv;
      sum += cv;
    }
    return own / sum;
  }
  // sectorMember(p, w, mem, px, lv) (Inverse.enumerate's apply; the GPU's ROOTPOW member under IX_SEC): the member mem of
  // the root's op (params p, input w) in a copy of a root's sector: its point u = exp(beta Log w), the branch's member 0
  // (exp(L) whatever its branch; every copy rounds it alike, so that every copy's walk has the same points to the bit),
  // d = du/dw, and own, its share of its layer
  // (sectorShare, |s| |w| / px px per unit of Im L; px 0, past a critical value: by the sign of its level lv)
  function sectorMember(p, w, mem, px, lv) {
    const u = CX.exp(mul(p.beta, CX.log(w)));
    return { u, d: mul(mem.dlam, u), own: px ? sectorShare(mem.lam.im - p.lo, p, Math.abs(p.s.re) * abs(w) / px) : +(lv > 0) };
  }
  // the distance from z to the box b (0 inside it)
  const boxDist = (b, z) => Math.hypot(Math.max(b.x0 - z.re, 0, z.re - b.x1), Math.max(b.y0 - z.im, 0, z.im - b.y1));
  // distance from the set {a + s v : 0 <= s <= smax} (smax may be Infinity) to the box W; 0 when they meet. Exact for
  // a segment or ray and a box: when disjoint, the minimum is attained at an end point of the segment or at a box corner.
  function rayBoxDist(a, v, smax, W) {
    let lo = 0, hi = smax;
    const slab = (p0, d, b0, b1) => {
      if (!(Math.abs(d) > 1e-300)) { if (p0 < b0 || p0 > b1) lo = Infinity; return; }
      const t1 = (b0 - p0) / d, t2 = (b1 - p0) / d;
      lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2));
    };
    slab(a.re, v.re, W.x0, W.x1); slab(a.im, v.im, W.y0, W.y1);
    if (lo <= hi) return 0;
    let d = boxDist(W, a);
    if (Number.isFinite(smax)) d = Math.min(d, boxDist(W, C(a.re + smax * v.re, a.im + smax * v.im)));
    const vv = v.re * v.re + v.im * v.im;
    if (vv > 0) {
      for (const x of [W.x0, W.x1]) for (const y of [W.y0, W.y1]) {
        const s = Math.min(smax, Math.max(0, ((x - a.re) * v.re + (y - a.im) * v.im) / vv));
        d = Math.min(d, Math.hypot(a.re + s * v.re - x, a.im + s * v.im - y));
      }
    }
    return d;
  }
  // opFeatures(ops, isAdd): an inverse program's compile-time features (GLChain.buildInverse's defines): lam, Lambda = log z
  // can reach a leaf (op 0 is LOG or ROOTPOW); mob, the Mobius-prefix centre and stop can apply (an additive family, isAdd,
  // behind AFF / MOB ops with at least one MOB); pow, the power prefix's stop can (one behind AFF / MOB ops and one IPOW
  // or ROOTPOW: the program has the stop's code wherever that holds, and Inverse.prepare sets it where powPrefix finds the
  // prefix, an IPOW of degree over 1 or a ROOTPOW of real power over 0, the rest affine); sec, a root's sector can apply
  // (one ROOTPOW behind AFF / MOB ops: Inverse.prepare grants it where sectorSpec does, every copy then keeping its own
  // share of each layer); anc, an ATANH / ATAN op can be the saturation anchor of a plan (SPEC 13.12); rept, a REPT op;
  // pre, two periodic families' outer stop can (prePrefix's shape, every op but the two families AFF or MOB:
  // Inverse.prepare sets it where those are affine)
  function opFeatures(ops, isAdd) {
    const before = (j, ok) => ops.slice(0, j).every((q) => ok.includes(q.kind));
    return {
      lam: ops.length > 0 && (ops[0].kind === 'LOG' || ops[0].kind === 'ROOTPOW'),
      mob: ops.some((o, j) => isAdd(o) && before(j, ['AFF', 'MOB']) && ops.slice(0, j).some((q) => q.kind === 'MOB')),
      pow: ops.some((o, j) => isAdd(o) && before(j, ['AFF', 'MOB', 'IPOW', 'ROOTPOW'])
        && ops.slice(0, j).filter((q) => q.kind === 'IPOW' || q.kind === 'ROOTPOW').length === 1),
      sec: ops.some((o, j) => isAdd(o) && before(j, ['AFF', 'MOB', 'ROOTPOW']) && ops.slice(0, j).filter((q) => q.kind === 'ROOTPOW').length === 1),
      anc: ops.some((o) => o.kind === 'ATANH' || o.kind === 'ATAN'),
      rept: ops.some((o) => o.kind === 'REPT'),
      pre: !!prePrefix(ops, ops.map((o) => (isAdd(o) ? { type: 'add' } : null)), (o) => (o.kind === 'AFF' || o.kind === 'MOB' ? { a: ONE, b: C(0, 0) } : null), C(0, 0)),
    };
  }
  // a step that maps a neighbourhood of infinity onto one less finitely many points: a non-constant entire step (a polynomial,
  // exp, e^{L0 u} with L0 ≠ 0, sin, cos, sinh, cosh), or a branch of u^s with |s|² ≥ Re s > 0, which sends log's 2π strip to
  // one whose cut is 2π|s|²/Re s long, so onto ℂ less 0 (√u's image is a half-plane only); not a Möbius map with a pole, log,
  // a negative power, tan or Joukowski (Inverse.imageBox's far cover of the whole plane)
  const ENTIRE = new Set(['EXP', 'SIN', 'COS', 'SINH', 'COSH', 'QUAD']);
  const entireOp = (o) => ENTIRE.has(o.kind) || (o.kind === 'EXPC' && !isZero(o.p.L0)) || (o.kind === 'AFF' && !isZero(o.p.a)) || (o.kind === 'IPOW' && o.p.n > 0) || (o.kind === 'ROOTPOW' && o.p.s.re > 0 && o.p.s.re * o.p.s.re + o.p.s.im * o.p.s.im >= o.p.s.re) || (o.kind === 'NEWT' && !!o.p.deg && !o.p.pole) || (/^RAT\d+$/.test(o.kind) && o.p.Q.slice(0, -1).every(isZero));
  // the whole plane through one branch of √ (ROOTPOW, s = 1/2) after entire steps, then affine ones (affOf: Inverse's
  // affine part of an op, or null), into an additive family whose step e is parallel to the branch's half-plane's
  // boundary (the line through 0 at angle s·hi, times the affine steps' a): the family's members over a pixel share their
  // offset across that line, so either every member lies in the half-plane (running to infinity both ways, as through
  // entire steps) or none does, and the other branch's copy holds them. Each copy's far members then cover on both sides
  // wherever it has any (#3182). Not for another s (a wedge holds no far member; for 1/2 < s < 1 membership depends on
  // the member) nor a step across the line (sin's along the reals)
  function halfCover(ops, e, affOf) {
    const r = ops.findIndex((o) => o.kind === 'ROOTPOW');
    if (r < 0) return false;
    const s = ops[r].p.s;
    if (s.im !== 0 || Math.abs(s.re - 0.5) > ROOT_S_TOL || !ops.slice(0, r).every(entireOp)) return false;
    let a = ONE;
    for (const x of ops.slice(r + 1)) {
      const f = affOf(x);
      if (!f || isZero(f.a)) return false;
      a = mul(f.a, a);
    }
    const h = s.re * ops[r].p.hi, d = mul(a, C(Math.cos(h), Math.sin(h)));
    return alongStep(d, e);
  }

  // Stacked members that cover the same part of a pixel (the GLSL's ixSameSet, ixLayerA, ixRest and ixRestFold): an
  // entry's direction g is a cut leaf's range gradient (under 50), or a partial region edge's normal as 200 plus its
  // angle; 100 for a full cover or none. Two partial entries whose covers differ by up to SET_C and whose directions by
  // up to acos(SET_COS) cover one half-plane of the pixel, so n of them composite as their union: the entry behind n
  // others of its set at alpha a and cover c draws c a t / (1 - c + c t), t = (1 - af)^n
  const SET_C = 2e-2, SET_COS = 0.9995;
  const sameSet = (c1, g1, c2, g2) => c1 < 1 && c2 < 1 && g1 !== 100 && g2 !== 100 && (g1 < 50) === (g2 < 50) && Math.abs(c1 - c2) <= SET_C
    && Math.cos(g1 - g2) > SET_COS;
  // an entry's direction g (invLeaf's ga) from its cover cv, its point z, its range gradient in the pixel's axes lgi (a cut
  // leaf's, else null) and the region's edge normal sh.nx, sh.ny
  const setDir = (cv, z, lgi, sh) => (!CX.isFin(z) || !(cv < 1) ? 100 : lgi ? Math.atan2(lgi[1], lgi[0]) : 200 + Math.atan2(sh.ny, sh.nx));
  // ent[i]'s alpha in a composite front to back at alpha a (af the alpha of the entries in front), c its cover there
  function layerA(ent, i, a, c, af = a) {
    const e = ent[i];
    let n = 0;
    if (e.cv < 1 && e.g !== 100) for (let j = 0; j < i; j++) if (sameSet(ent[j].cv, ent[j].g, e.cv, e.g)) n++;
    if (!n) return a * c;
    const t = Math.pow(Math.max(1 - af, 0), n);
    return c * a * t / Math.max(1 - c + c * t, 1e-6);
  }
  // the covering candidates the buffer does not keep, at alpha: add(cv, g, U) takes one, with the running union U; T(ent,
  // U) their transmittance behind the buffer ent. A run of them in one set (the first partial one's) enters as the
  // union of that set with the buffer's entries in it; every other one as an independent layer, 1 - alpha cv / U
  function restAcc(alpha) {
    let T = 1, c = 1, g = 99, n = 0;
    return {
      add(cv, ga, U) {
        if (cv < 1 && ga !== 100 && (n === 0 || sameSet(c, g, cv, ga))) { if (!n) { c = cv; g = ga; } n++; return; }
        T *= 1 - alpha * Math.min(1, cv / Math.max(U, 1e-6));
      },
      T(ent, U) {
        if (!n) return T;
        const n0 = ent.filter((e) => sameSet(e.cv, e.g, c, g)).length, cc = Math.min(1, c / Math.max(U, 1e-6)), q = Math.max(1 - alpha, 0), t0 = Math.pow(q, n0);
        return T * (1 - cc + cc * t0 * Math.pow(q, n)) / Math.max(1 - cc + cc * t0, 1e-6);
      },
    };
  }

  // The key the early stops compare their lower bounds with (Inverse.enumerate's DK, the GPU's ixDK): the front's, the key
  // of the first entry of ent (the compositing buffer front to back, {D, cv}), the K-th or past it, at which the
  // transmittance of the entries up to it, prod (1 - layerA) at the drawn alpha a, falls below SAT_T, half a level (a member
  // behind shows less than that); while the front lets more through, none (Infinity): a front that covers its pixel
  // partly, at a region's anti-aliased edge, leaves the rest of the pixel to the members behind it (#3496). dimB: a
  // dimmed draw's buffer size when its K passes it (0 otherwise): the B-th key once the buffer holds B
  const SAT_T = 1 / 510;
  function satKey(ent, K, alpha, dimB) {
    const a = alpha >= 0.999 ? 1 : alpha;
    let T = 1;
    for (let i = 0; i < ent.length; i++) {
      T *= 1 - layerA(ent, i, a, ent[i].cv);
      if (T < SAT_T && i >= K - 1) return ent[i].D;
    }
    return dimB && ent.length >= dimB ? ent[dimB - 1].D : Infinity;
  }

  // =====================================================================================================
  // secRange(plan, prep, grid) -> {op, lo, hi} | null: a draw's member range of a root's sector family (Inverse.prepare's
  // inner op of kind 'sector') for a copy drawn alone (GLR.drawInverse's st.secAll false), the members u_m = base + m p
  // outside which none has a share of any pixel of the draw: GLR.drawInverse's uIxKOp and uIxK, Inverse.enumerate's
  // kRange. grid {cx, cy, sx, sy, nx, ny}: the draw's pixel centres w = (cx, cy) + ((i + 1/2 - nx/2) sx, (j + 1/2 -
  // ny/2) sy). A member's share is positive only where its point y_m = al u_m + be (sectorSpec) lies within the copy's
  // window of arg y widened by the share's ramp (InvPatterns.sectorShare: 1/2 px each side, an arc of half the pixel's
  // footprint in y), so within c of the copy's cone, c the footprint. The members lie on a line in y, along al p: a cone
  // that holds either end of it holds infinitely many members (their walk ends at the stop, not the range), so it gets
  // none. Else the family's input v over the pixel centres (the affine ops after the family undone) bounds each base's
  // box in u (SEC_BASE: its place along p within one period, half a period more each side, and across p from v's
  // distances to the family's critical and asymptotic values, slice by slice where the footprint grows) and the
  // footprint, |dy/dw| times the pixel; the members whose box comes within that slice's c (twice the ramp's arc, for
  // float32's rounding) of the cone's two sides are an interval of m, and the range is their union, one more each
  // side. None (null) as well: an op after the family not affine, a family SEC_BASE does not hold, a pixel centre on a
  // critical or an asymptotic value of the family (within float32's rounding), exp's slices of |v - point| short of the
  // pane's farthest v after 64 doublings (logSlices), or a range wider than SEC_K_MAX members (SEC_K_MAX: four times the
  // walk's leaf budget, Inverse.LEAF_CAP)
  const SEC_K_MAX = 256, SEC_F32 = 2 ** -20;
  // kind: [the points whose distances from v bound |du/dv| (1 / d, or 1 / sqrt(d_1 d_2)), boxes(R, d, D): each base's box
  // as [Re u interval, Im u interval, d] (its principal branch; d the least distance in that slice), from v's largest
  // modulus R and its least and largest distances d, D from the first point; exp's in slices of |v - point| doubling
  // from d, the footprint's growth near its asymptotic value]
  // (null where 64 slices do not reach D: no range)
  const logSlices = (d, D) => {
    const out = [];
    let r = d;
    for (; r < D && out.length < 64; r *= 2) out.push([[Math.log(r), Math.log(Math.min(2 * r, D))], [-PI, PI], r]);
    if (r < D) return null;
    if (!out.length) out.push([[Math.log(d), Math.log(D)], [-PI, PI], d]);
    return out;
  };
  const SEC_BASE = {
    EXP: [[ZERO], (R, d, D) => logSlices(d, D)],
    EXPM1: [[C(-1, 0)], (R, d, D) => logSlices(d, D)],
    SIN: [[ONE, C(-1, 0)], (R) => { const y = Math.asinh(R); return [[[-PI / 2, PI / 2], [-y, y]], [[PI / 2, 3 * PI / 2], [-y, y]]]; }],
    COS: [[ONE, C(-1, 0)], (R) => { const y = Math.asinh(R); return [[[0, PI], [-y, y]], [[-PI, 0], [-y, y]]]; }],
    SINH: [[C(0, 1), C(0, -1)], (R) => { const x = Math.asinh(R); return [[[-x, x], [-PI / 2, PI / 2]], [[-x, x], [PI / 2, 3 * PI / 2]]]; }],
  };
  // (whether the angle a lies within SEC_EPS of the closed arc from t1 to t2, t1 < t2 < t1 + 2 pi: a cone gets a range
  // only where the member line's direction is outside it by more than that, one along its side among those that get none)
  const SEC_EPS = 1e-6;
  const inArc = (a, t1, t2) => { const x = a - t1 - TAU * Math.floor((a - t1) / TAU); return x <= t2 - t1 + SEC_EPS || x >= TAU - SEC_EPS; };
  function secRange(plan, prep, grid) {
    const j = prep.inner, sp = prep.rspec && prep.rspec[j], ops = plan.ops;
    if (!sp || sp.kind !== 'sector' || !ops[j] || !ops[j].fam || ops[j].fam.type !== 'add') return null;
    const tab = SEC_BASE[ops[j].kind];
    if (!tab) return null;
    const p = ops[j].fam.p, al = sp.al, be = sp.be, dy = mul(al, p);
    // the copy's cone: arg y within the root's window (lo, hi) of its input's argument, times its power s; one that holds
    // the member line's direction either way holds infinitely many members
    const rp = ops[sp.root].p, s = rp.s.re, t1 = Math.min(rp.lo, rp.hi) * s, t2 = Math.max(rp.lo, rp.hi) * s;
    const ad = Math.atan2(dy.im, dy.re);
    if (!(t2 - t1 < TAU) || inArc(ad, t1, t2) || inArc(ad + PI, t1, t2)) return null;
    // v = alv w + bev: the affine ops after the family undone, outermost first
    let alv = ONE, bev = ZERO;
    for (let i = ops.length - 1; i > j; i--) {
      if (ops[i].kind !== 'AFF') return null;
      const ia = CX.inv(ops[i].p.a);
      alv = mul(ia, alv); bev = mul(ia, sub(bev, ops[i].p.b));
    }
    // the pixel centres: their corners in w and v, and the least distance from a point of v to a centre's v
    const { cx, cy, sx, sy, nx, ny } = grid, pix = Math.max(Math.abs(sx), Math.abs(sy));
    const ex = ((nx - 1) / 2) * sx, ey = ((ny - 1) / 2) * sy;
    const V = [[cx - ex, cy - ey], [cx + ex, cy - ey], [cx + ex, cy + ey], [cx - ex, cy + ey]].map(([x, y]) => add(mul(alv, C(x, y)), bev));
    if (!V.every(isFin)) return null;
    const near = (q) => {
      const wq = div(sub(q, bev), alv);
      const i = Math.min(nx - 1, Math.max(0, Math.round((wq.re - cx) / sx + nx / 2 - 0.5)));
      const k = Math.min(ny - 1, Math.max(0, Math.round((wq.im - cy) / sy + ny / 2 - 0.5)));
      const wc = C(cx + (i + 0.5 - nx / 2) * sx, cy + (k + 0.5 - ny / 2) * sy);
      return abs(mul(alv, sub(wc, wq))) - SEC_F32 * (1 + abs(q));
    };
    const ds = tab[0].map(near);
    if (!ds.every((d) => d > 0)) return null;
    const R = Math.max(...V.map(abs)), D = tab[0].length === 1 ? Math.max(...V.map((v) => abs(sub(v, tab[0][0])))) : 0;
    const dudv = ds.length === 1 ? null : 1 / Math.sqrt(ds[0] * ds[1]);
    // the cone as two half-planes n1 . y >= 0, n2 . y >= 0 (its angle under pi: one of pi or more holds the line's
    // direction one way or the other), each moved out by c: they hold the cone widened by c. A box translated by m d meets
    // both only if each holds a corner, and n1 . d, n2 . d have opposite signs (the cone holds neither d nor -d), so m
    // lies between the two bounds they give
    const n1 = C(-Math.sin(t1), Math.cos(t1)), n2 = C(Math.sin(t2), -Math.cos(t2)), dot = (a, b) => a.re * b.re + a.im * b.im;
    const k1 = dot(n1, dy), k2 = dot(n2, dy), hx = Math.abs(p.re) / 2, hy = Math.abs(p.im) / 2;
    let lo = Infinity, hi = -Infinity;
    const slices = tab[1](R, ds[0], Math.max(D, ds[0]));
    if (!slices) return null;
    for (const [ix, iy, dl] of slices) {
      // the slice's box in u, half a period more each side along p (p along an axis in every SEC_BASE family), and c,
      // twice the ramp's arc at the slice's largest footprint (for float32's rounding)
      const box = [C(ix[0] - hx, iy[0] - hy), C(ix[1] + hx, iy[0] - hy), C(ix[1] + hx, iy[1] + hy), C(ix[0] - hx, iy[1] + hy)];
      const c = abs(al) * (dudv ?? 1 / dl) * abs(alv) * pix;
      if (!box.every(isFin) || !(c < Infinity)) return null;
      const Y = box.map((u) => add(mul(al, u), be)), M1 = Math.max(...Y.map((y) => dot(n1, y))), M2 = Math.max(...Y.map((y) => dot(n2, y)));
      const b1 = (-c - M1) / k1, b2 = (-c - M2) / k2;
      const l = Math.ceil(Math.max(k1 > 0 ? b1 : -Infinity, k2 > 0 ? b2 : -Infinity));
      const h = Math.floor(Math.min(k1 < 0 ? b1 : Infinity, k2 < 0 ? b2 : Infinity));
      if (!(l > -Infinity && h < Infinity)) return null;
      if (l <= h) { lo = Math.min(lo, l); hi = Math.max(hi, h); }
    }
    if (hi - lo > SEC_K_MAX) return null;
    return lo > hi ? { op: j, lo: 1, hi: 0 } : { op: j, lo: lo - 1, hi: hi + 1 };
  }
  return { PATTERNS, sqAA, hexRGB, patternColor, powPrefix, POW_EPS, prefixStopLB, prePrefix, preCert, PRE_OMIT, boxDist, rayBoxDist, powStopSet, PER_EPS,
    addStopSet, addStopLB, mobStopLB, opFeatures, perReduce, keyRamp, KEY_RAMP_H, KEY_SAME, keyClasses, frontTake, frontWeight, frontSteady, frontJump, FRONT_JUMP,
    sectorSpec, sectorRange, sectorShare, sectorMember, SEC_N_MAX, secRange, SEC_K_MAX, logSlices, entireOp, halfCover, satKey, SAT_T, layerA, restAcc, setDir };
})();
import { CX } from './cx.js';
import { GLR } from './gl.js';
export { InvPatterns };
