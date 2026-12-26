'use strict';
// The staged exclusion's proof, checked case by case (#3685; src/gl/02-glsl-inverse-staged.js). The CPU twin of the walk
// (Inverse.enumerate) does not model a staged shape, so this row checks GLR.stSkipTwin, the float64 twin of ixStSkip,
// against the members themselves: N seeded random cases (the family's line, its walk state, the root's sector, the shape,
// the reach T), and in every case the twin skips, each walked member of the copy's own sector is out of reach, its level in
// px below -T, and none lies within a footprint of the sector's edge rays. A member's level is the GPU's, in float64:
// z = y^n (the prefix's inverse), F = f(root(z)) with the root on its branch, its footprints' forward differences gx, gy,
// and s = L / |J^T grad L| with L the shape's signed distance at F. ixStSkip takes each pass's T from uEdgeW, uEdgeCW,
// uStT (GLR.stTUni: x, half the kept walk's reach; y, 0 but under a test switch) and uStageGrow (passT, its twin): a row
// checks, for the draws of every case's band (its line, casing and, on a draw that keeps its walk, the reach, drawOf), that
// the kept walk's T is stSpec's, an edge draw's is its own band's and at most stSpec's, a fill draw's 1/2 + grow, y 0, and
// that a draw that keeps no walk keeps x as it was. The must-fail rows: with the reach's grow and band terms left out (T at
// 0.5, and each alone), with the reach left out of the kept walk's T where it is the band's widest, with the sector's edges
// not walked, with |f'| taken on the line instead of over its tube, or with
// exp's circle about -1 (the glide's EXPM1 op in place of the step's exp, which F is), some skipped case has a member in
// reach. 15 % of the cases have the line's c about 0 (the ellipse a segment), 15 % dense members at a sector edge, 10 % a
// wide footprint by the top of sin's ellipse.
//   node test/t_st_skip.js [N]
const { GLR, CX } = require('./lib/gl_vm').loadGL();
const N = +(process.argv[2] || 100000);
let fails = 0;
const ok = (name, pass, detail) => { if (!pass) { fails++; console.log('FAIL ' + name, detail === undefined ? '' : JSON.stringify(detail)); } };
let seed = 20261216;
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const U = (a, b) => a + (b - a) * rnd();
const { C, add, sub, mul, div, abs } = CX;
// the root's branch (s = 1 / n, the window (lo, hi] of arg of its argument): y = z^s on it
const rootOn = (z, n, lo) => { const r = Math.pow(abs(z), 1 / n); let a = Math.atan2(z.im, z.re); while (a <= lo) a += 2 * Math.PI; while (a > lo + 2 * Math.PI) a -= 2 * Math.PI; return C(r * Math.cos(a / n), r * Math.sin(a / n)); };
const powN = (y, n) => { let z = C(1, 0); for (let i = 0; i < n; i++) z = mul(z, y); return z; };
const F_OF = { 1: CX.sin, 2: CX.exp, 3: CX.cos };
// the shape's signed distance (positive inside) and its gradient at F: a disc (c, r) or an annulus (c, r1 < r2)
function level(sh, F) {
  const v = sub(F, sh.c), d = abs(v), u = d > 0 ? C(v.re / d, v.im / d) : C(1, 0);
  if (sh.kind === 'disc') return { L: sh.r - d, g: C(-u.re, -u.im) };
  const a = d - sh.r1, b = sh.r2 - d;
  return a < b ? { L: a, g: u } : { L: b, g: C(-u.re, -u.im) };
}
// one random case -> { spec, a, sh, n, lo (the root's branch window start), mem: (m) -> member data }
function makeCase() {
  // (the mix: 15 % with the line's c about 0, where the ellipse is a segment; 15 % with dense members at a sector edge, the
  // footprint near the members' spacing and one member by the edge ray; the rest drawn at large)
  const mode = rnd(), flat = mode < 0.15, dense = mode >= 0.15 && mode < 0.3, wide = mode >= 0.3 && mode < 0.4;
  const k = wide ? 1 : [1, 1, 2, 3][Math.floor(rnd() * 4)];
  const sector = !wide && (dense || rnd() < 0.75), n = sector ? [2, 3, 3, 4, 5][Math.floor(rnd() * 5)] : 1;
  const t = Math.exp(U(Math.log(0.03), 0));
  const a1 = C(t * (rnd() < 0.2 ? -1 : 1), 0), b1 = C(U(-0.5, 0.5), U(-0.5, 0.5)), ia = div(C(1, 0), a1);
  const p = k === 2 ? C(0, 2 * Math.PI) : C(2 * Math.PI, 0);
  let u0 = C(U(-3, 3), U(-2.5, 2.5));
  if (flat) { const yy = C(U(-3, 3), (k === 2 ? 1 : 1e-3) * U(-1, 1) * (k === 2 ? 1 : rnd() < 0.5 ? 1e-3 : 1)); u0 = add(mul(a1, yy), b1); }
  let d0 = div(C(1, 0), k === 2 ? C(1 + U(-0.8, 2), U(-1, 1)) : CX.cos(u0));
  // (wide: a sin line y0 = i c through its member 0, where |f'| = cosh c is its largest, with a footprint in y of 0.75 to 1.6,
  // where e^(e' / 2) passes the bound's sqrt 2; the shape grazes F(y0) = i sinh c from above, where only |f'| over the tube
  // bounds the members' footprints)
  if (wide) { const c = U(0.3, 2.5); u0 = add(mul(a1, C(0, c)), b1); d0 = div(C(1, 0), CX.cos(u0)); }
  const lam = U(0.2, 3), th = U(0, 2 * Math.PI), J = [lam * Math.cos(th), -lam * Math.sin(th), lam * Math.sin(th), lam * Math.cos(th)];
  const pixW = wide ? U(0.75, 1.6) / (abs(mul(d0, ia)) * lam) : 0;
  const pix = wide ? pixW : dense ? Math.exp(U(Math.log(5e-3), Math.log(8e-2))) : Math.exp(U(Math.log(2e-4), Math.log(5e-3)));
  const cut = sector ? U(-Math.PI, Math.PI) : 0, lo = cut - 2 * Math.PI * Math.floor(rnd() * n) - 2 * Math.PI, s = 1 / n, hi = lo + 2 * Math.PI;
  if (dense) {
    // (a member a fraction of a footprint off the copy's first edge ray, the others at the family's spacing)
    const e = C(Math.cos(s * lo), Math.sin(s * lo)), ey = abs(mul(d0, ia)) * lam * pix, yy = add(CX.scale(e, U(0.2, 3)), CX.scale(C(-e.im, e.re), ey * U(-4, 4)));
    u0 = add(mul(a1, yy), b1);
    if (k !== 2) d0 = div(C(1, 0), CX.cos(u0));
  }
  // (30 % of the cases graze: the shape's nearest point a few footprints past the reach from one walked member's point)
  const y0g = mul(sub(u0, b1), ia), dyg = mul(p, ia), msg = Math.round(-(y0g.re * dyg.re + y0g.im * dyg.im) / (dyg.re * dyg.re + dyg.im * dyg.im));
  const yg = add(y0g, CX.scale(dyg, msg + Math.floor(U(-6, 6)))), Fg = F_OF[k](yg), fpg = abs(mul(mul(d0, ia), C(lam, 0))) * pix * abs(k === 2 ? CX.exp(yg) : CX.cos(yg));
  const graze = rnd() < 0.3, gr = U(0.02, 1), gd = gr + fpg * U(0, 12), ga = U(0, 2 * Math.PI);
  const Fw = wide ? CX.sin(mul(sub(u0, b1), ia)) : null, rw = U(0.02, 0.6), fw = wide ? Math.cosh(mul(sub(u0, b1), ia).im) * abs(mul(d0, ia)) * lam * pix : 0;
  const gw = wide ? rw + fw * U(0.3, 4) : 0;
  const cx = wide ? Fw.re : graze ? Fg.re + gd * Math.cos(ga) : U(-3, 3), cy = wide ? Fw.im + gw : graze ? Fg.im + gd * Math.sin(ga) : U(-2, 2), sh = wide ? { kind: 'disc', c: C(cx, cy), r: rw } : graze ? { kind: 'disc', c: C(cx, cy), r: gr } : rnd() < 0.7 ? { kind: 'disc', c: C(cx, cy), r: U(0.02, 1.2) } : (() => { const r1 = U(0.05, 1.5); return { kind: 'annulus', c: C(cx, cy), r1, r2: r1 + U(0.02, 1) }; })();
  const rmax = sh.kind === 'disc' ? sh.r : sh.r2;
  const grow = rnd() < 0.5 ? 0 : U(0, 2), half = rnd() < 0.4 ? 0 : U(0.5, 4), T = half + 0.5 + grow;
  // (q: stSpec's, the line's step along f's period over it, Re(1 / a1), less its nearest whole number)
  const spec = { j: 2, k, y: [ia.re, ia.im, b1.re, b1.im], pre: [n, 0, sector ? 1 : 0, 0], q: ia.re - Math.round(ia.re),
    sec: sector ? [Math.cos(s * lo), Math.sin(s * lo), Math.cos(s * hi), Math.sin(s * hi)] : [0, 0, 0, 0], box: [cx - rmax, cy - rmax, cx + rmax, cy + rmax], T, _g: grow, _h: half };
  // the walk from the member nearest the apex y = 0 of y_m = (u_m - b1) / a1 (the sector's start; without a root, its stand-in)
  const y0 = mul(sub(u0, b1), ia), dy = mul(p, ia), ms = Math.round(-(y0.re * dy.re + y0.im * dy.im) / (dy.re * dy.re + dy.im * dy.im));
  const a = { u0: [u0.re, u0.im], p: [p.re, p.im], d0: [d0.re, d0.im], J, dwX: [pix, 0], dwY: [0, pix], lo: -1e30, hi: 1e30, hl: 1e30, hh: -1e30, ms, nmax: 64, IX_BEND: 0.25, bk: rnd() < 0.5, coarse: rnd() < 0.3 };
  return { spec, a, sh, n, lo, s, k, y0, dy, ia, d0, J, pix, T };
}
// the members walked (the twin's window) and, for each of the copy's own sector, its level in px; the least distance of a walked
// member to an edge ray, in footprints -> { worst (the largest level), edge (the least distance in footprints) }
function members(cs) {
  const { a, n, lo, s, k, y0, dy, ia, d0, J, pix, sh } = cs;
  const m0 = a.ms - 32, m1 = a.ms + 31;
  const jc = C(J[0], J[2]), dzdw = (y) => mul(mul(mul(n > 1 ? mul(C(n, 0), powN(y, n - 1)) : C(1, 0), ia), d0), jc);
  const f = F_OF[k], e1 = C(Math.cos(s * lo), Math.sin(s * lo)), e2 = C(Math.cos(s * (lo + 2 * Math.PI)), Math.sin(s * (lo + 2 * Math.PI)));
  const X = (u, v) => u.re * v.im - u.im * v.re, dot = (u, v) => u.re * v.re + u.im * v.im;
  const rayD = (e, y) => (dot(e, y) >= 0 ? Math.abs(X(e, y)) : abs(y));
  let worst = -Infinity, edge = Infinity;
  for (let m = m0; m <= m1; m++) {
    const y = add(y0, CX.scale(dy, m)), z = n > 1 ? powN(y, n) : y;
    const ey = abs(mul(mul(d0, ia), jc)) * pix;
    const Fz = (q) => f(n > 1 ? rootOn(q, n, lo) : q);
    if (n > 1) {
      edge = Math.min(edge, rayD(e1, y) / ey, rayD(e2, y) / ey);
      if (!(X(e1, y) > 0 && X(y, e2) > 0)) continue;   // (outside the copy's own sector: no share)
    }
    const dz = dzdw(y), dX = mul(dz, C(pix, 0)), dY = mul(dz, C(0, pix));
    const F0 = Fz(z), gx = sub(Fz(add(z, dX)), F0), gy = sub(Fz(add(z, dY)), F0);
    const { L, g } = level(sh, F0), gg = Math.hypot(g.re * gx.re + g.im * gx.im, g.re * gy.re + g.im * gy.im);
    const sPx = gg > 0 ? L / gg : (L > 0 ? Infinity : -Infinity);
    if (sPx > worst) worst = sPx;
  }
  return { worst, edge };
}
// the draws a case's band comes from (its own generator, so makeCase's cases stay as they are): its line, casing and, on a
// draw that keeps its walk (dist keep, 68 % of the cases with a band and every one whose reach is the widest), the reach;
// the widest twice the case's half width -> { st, w, wc, past: the reach the widest }
let seed2 = 20261218;
const rnd2 = () => { seed2 = (Math.imul(seed2, 1103515245) + 12345) | 0; return ((seed2 >>> 8) & 0xFFFFFF) / 16777216; };
function drawOf(spec) {
  const h2 = 2 * spec._h, top = spec._h > 0 ? Math.floor(rnd2() * 5) : -1, cs = rnd2() < 0.5 || top === 1, keep = top >= 2 || rnd2() < 0.2;
  const w = top === 0 ? h2 : h2 * rnd2(), wc = top === 1 ? h2 : cs ? h2 * rnd2() : 0, reach = top >= 2 ? h2 : h2 * rnd2();
  const edge = spec._h > 0 ? Object.assign({ width: w }, cs ? { casing: { width: wc } } : {}, keep ? { reach } : {}) : null;
  const st = { edge, grow: spec._g, dist: edge && keep ? { keep: true } : null };
  return { st, w, wc: cs ? wc : 0, past: !!edge && keep && reach > Math.max(w, cs ? wc : 0) };
}
// (ixStSkip's T in pass o (uEdgeOnly: 0 a fill draw, 1 an edge draw, 2 its kept walk) of staged draw st under uStT (x, y))
const passT = (st, o, x, y) => { const e = st.edge; return (o >= 1 && e ? Math.max(0.5 * e.width, e.casing ? 0.5 * e.casing.width : 0, o === 2 ? x : 0) : 0) + 0.5 + (st.grow || 0) + y; };
const run = (twk) => {
  seed = 20261216; seed2 = 20261218;
  let skips = 0, bad = 0, first = null;
  for (let i = 0; i < N; i++) {
    const cs = makeCase();
    const spec = Object.assign({}, cs.spec, twk.spec ? twk.spec(cs.spec, drawOf(cs.spec)) : {});
    const r = GLR.stSkipTwin(spec, twk.mf ? Object.assign({}, cs.a, { mf: twk.mf }) : cs.a);
    if (!r.skip) continue;
    skips++;
    const mm = members(cs);
    if (mm.worst >= -cs.T || (cs.n > 1 && mm.edge < 1)) { bad++; if (!first) first = { i, worst: mm.worst, T: cs.T, edge: mm.edge, k: cs.k, n: cs.n }; }
  }
  return { skips, bad, first };
};
// the far members' reduction (#3745; the twin's and ixStRy's): f's member y0 + m dy, dy = 2 pi q along f's period (real for sin
// and cos, imaginary for exp) and dy' across it (up to ST_REAL, 1e-9, of |dy|), at y0 + 2 pi r + m dy', r = m q' - round(m q'),
// q' = q - round(q): f there is f at the member within 1e-9 of max(1, |f|), for every |m| <= 300, with q a whole number
// (t = 1 / N: every member at y0 + m dy'), within 1e-3 of one, and any, N up to 1000
{
  let worst = 0, at = null;
  for (let i = 0; i < 3000; i++) {
    const k = [1, 3, 2][Math.floor(i / 3) % 3], f = F_OF[k], N = Math.round(U(1, 1000)), kind = i % 3;
    const q = kind === 0 ? N : kind === 1 ? N + U(-1e-3, 1e-3) : U(1, 1000), qf = q - Math.round(q), y0 = C(U(-3, 3), U(-2, 2));
    const along = (v) => (k === 2 ? C(0, v) : C(v, 0)), dc = 2 * Math.PI * q * U(-1e-9, 1e-9), cross = k === 2 ? C(dc, 0) : C(0, dc);
    for (let m = -300; m <= 300; m++) {
      const r = m * qf - Math.round(m * qf), Fm = f(add(y0, CX.scale(add(along(2 * Math.PI * q), cross), m)));
      const Fr = f(add(add(y0, along(2 * Math.PI * r)), CX.scale(cross, m)));
      const e = abs(sub(Fm, Fr)) / Math.max(1, abs(Fm));
      if (e > worst) { worst = e; at = { k, q, m, kind }; }
    }
  }
  ok(`the reduction: f at the reduced point is f at the member's own (largest ${worst.toExponential(2)})`, worst <= 1e-9, at);
}
// the side test against float32 (#3745; ixStIn's): for each n (2, 3, 5), copy j, cut (170, -170, 90, 180, 179.5 degrees) and
// side, sin's and exp's lines (dy along an axis, y0 off 0 across by the crossing's, m whole) put y_m on the side's ray at |y|
// from 10 to 10^6 (no ray along the line: halfCover's case), then across it, each way, by 0.25, 0.5, 1 and 2 times the float32
// error a float32 y_m meets there (half an ulp of each coordinate, projected across the ray) and by 1.5 and 4 times the split
// test's floor. That floor is 4 ulps of its terms, |y0| and |m c| (c is stSpec's), from the inputs alone, so a point's own
// place does not widen it. The split test (y0 + d and m c, rounded as the GPU rounds them) misplaces no point beyond it, and
// the floor, where a band can be (|across| <= 89.4, past which f overflows), is a small share of a footprint: within it no
// float32 test can place every point, since y_m's rounding lies along dy, an axis, and across a ray it is ulp(across), the
// same floor. The test on a float32 y_m is recorded beside it: it misplaces points within that floor too, none beyond it.
// The must-fails: the split test with d dropped, or against sides turned 1e-3 rad, misplaces points beyond the floor
{
  const F32 = Math.fround, P2 = 2 * Math.PI, half = (x) => { const a = Math.abs(F32(x)); return a ? Math.pow(2, Math.floor(Math.log2(a)) - 24) : 0; };
  const t32 = { points: 0, beyond: 0, split: 0, plain: 0, splitBeyond: 0, plainBeyond: 0, noD: 0, turned: 0, ratio: 0, floor: 0, at: null, plainAt: null };
  // (the split test as the GPU rounds it: q = y0 + d, then each cross plus m c; mf 'noD' drops d, 'turn' turns the sides)
  const splitTest = (sec, y0, d, m, c, mf) => {
    const dd = mf === 'noD' ? C(0, 0) : d, S = sec.map(F32), cc = c.map(F32);
    const qx = F32(F32(y0.re) + F32(dd.re)), qy = F32(F32(y0.im) + F32(dd.im));
    return F32(F32(F32(S[0] * qy) - F32(S[1] * qx)) + F32(m * cc[0])) > 0 && F32(F32(F32(qx * S[3]) - F32(qy * S[2])) + F32(m * cc[1])) > 0;
  };
  const crosses = (sec, dy) => [sec[0] * dy.im - sec[1] * dy.re, dy.re * sec[3] - dy.im * sec[2]];
  for (const n of [2, 3, 5]) for (const cutD of [170, -170, 90, 180, 179.5]) for (let j = 0; j < n; j++) for (const k of [1, 2]) for (const hiSide of [false, true]) {
    const lo = (cutD * Math.PI / 180 - P2 + P2 * j) / n, hi = lo + P2 / n, ang = hiSide ? hi : lo, e = C(Math.cos(ang), Math.sin(ang));
    const sec = [Math.cos(lo), Math.sin(lo), Math.cos(hi), Math.sin(hi)], nrm = hiSide ? C(e.im, -e.re) : C(-e.im, e.re);   // (nrm: into the sector)
    const tw = 1e-3, secT = [Math.cos(lo + tw), Math.sin(lo + tw), Math.cos(hi + tw), Math.sin(hi + tw)];
    for (const R of [10, 1e2, 1e3, 1e4, 1e5, 1e6]) {
      const X = CX.scale(e, R), along = k === 2 ? X.im : X.re;
      // (y0 at the crossing across and within 3 of 0 along, the rest m dy along the line's axis)
      const y0 = k === 2 ? C(X.re, U(-3, 3)) : C(U(-3, 3), X.im);
      if (Math.abs(k === 2 ? e.re : e.im) < 1e-6) continue;   // (a ray along the line never crosses it: halfCover's case, refused)
      const m = Math.max(1, Math.round(Math.abs(along) / 20)) * Math.sign(along || 1), q = (along - (k === 2 ? y0.im : y0.re)) / (P2 * m), dy = k === 2 ? C(0, P2 * q) : C(P2 * q, 0);
      const ym = add(y0, CX.scale(dy, m)), eps = Math.max(half(ym.re) * Math.abs(nrm.re) + half(ym.im) * Math.abs(nrm.im), 1e-12);
      const c = crosses(sec, dy), cT = crosses(secT, dy);
      // (the floor: 4 ulps of the split test's terms, |y0| and |m c| on this side, from the inputs)
      const es = 4 * (half(Math.max(Math.abs(y0.re), Math.abs(y0.im))) * 2 + half(m * c[hiSide ? 1 : 0]) * 2);
      if (Math.abs(k === 2 ? X.re : X.im) <= 89.4) t32.floor = Math.max(t32.floor, es / 1e-3);   // (in footprints of 1e-3 or more)
      for (const dist of [0.25 * eps, 0.5 * eps, eps, 2 * eps, 1.5 * es, 4 * es]) for (const sg of [1, -1]) {
        const d = CX.scale(nrm, sg * dist), Y = add(ym, d);
        const truth = sec[0] * Y.im - sec[1] * Y.re > 0 && Y.re * sec[3] - Y.im * sec[2] > 0, out = dist > es;
        const split = splitTest(sec, y0, d, m, c);
        // (the same on a float32 y_m + d)
        const S = sec.map(F32), yx = F32(F32(F32(y0.re) + F32(m * F32(dy.re))) + F32(d.re)), yy = F32(F32(F32(y0.im) + F32(m * F32(dy.im))) + F32(d.im));
        const plain = F32(F32(S[0] * yy) - F32(S[1] * yx)) > 0 && F32(F32(yx * S[3]) - F32(yy * S[2])) > 0;
        t32.points++; if (out) t32.beyond++;
        if (split !== truth) { t32.split++; t32.ratio = Math.max(t32.ratio, dist / es); if (out) { t32.splitBeyond++; if (!t32.at) t32.at = { n, cutD, j, k, hiSide, R, dist, sg, eps, es }; } }
        if (plain !== truth) { t32.plain++; if (out) { t32.plainBeyond++; if (!t32.plainAt) t32.plainAt = { n, cutD, j, k, hiSide, R, dist, sg, eps, es }; } }
        if (out && splitTest(sec, y0, d, m, c, 'noD') !== truth) t32.noD++;
        if (out && splitTest(secT, y0, d, m, cT, 'turn') !== truth) t32.turned++;
      }
    }
  }
  ok(`the side test, split, in float32: no point beyond its floor (4 ulps of its terms) off its float64 side (${t32.points} points, ${t32.beyond} beyond; off ${t32.split}, all within it)`, t32.points > 2000 && t32.beyond > 1000 && t32.splitBeyond === 0, t32.at);
  ok(`must-fail: the split test with d dropped misplaces points beyond its floor (${t32.noD})`, t32.noD > 0, t32);
  ok(`must-fail: the split test against sides turned 1e-3 rad misplaces points beyond its floor (${t32.turned})`, t32.turned > 0, t32);
  console.log(`side test against float32: ${t32.points} points (${t32.beyond} beyond the floor); split off ${t32.split} (${t32.splitBeyond} beyond the floor; largest misplacement ${t32.ratio.toFixed(3)} of it), float32 y_m off ${t32.plain} (${t32.plainBeyond} beyond); must-fails ${t32.noD} (no d), ${t32.turned} (turned); the floor at most ${t32.floor.toExponential(2)} footprints where a band can be`);
}
const base = run({});
ok(`the twin skips in a share of the cases (${base.skips} of ${N})`, base.skips > N / 20, base);
ok(`every skipped case: each walked member of the copy's own sector below -T px, none within a footprint of an edge ray (${base.bad} bad)`, base.bad === 0, base.first);
// the must-fail rows: the reach's terms left out, the sector's edges not walked
const mfT = run({ spec: (s) => ({ T: 0.5 }) });
ok(`must-fail: with T at 0.5 (no grow, no band) some skipped case has a member in reach (${mfT.bad})`, mfT.bad > 0, mfT);
// (each term alone: the case's grow and band half width, as makeCase draws them, kept on the spec as _g and _h)
const mfG = run({ spec: (s) => ({ T: s.T - s._g }) });
ok(`must-fail: with the grow term left out some skipped case has a member in reach (${mfG.bad})`, mfG.bad > 0, mfG);
const mfR = run({ spec: (s) => ({ T: s.T - s._h }) });
ok(`must-fail: with the band term left out some skipped case has a member in reach (${mfR.bad})`, mfR.bad > 0, mfR);
// (each pass's T, from uEdgeW, uEdgeCW, uStT and uStageGrow: the kept walk's is stSpec's, an edge draw's its own band's and
// at most stSpec's, a fill draw's 1/2 + grow; y 0, and x kept as it was by a draw that keeps no walk)
let sumBad = 0, past = 0, sumFirst = null;
seed = 20261216; seed2 = 20261218;
const near = (a, b) => Math.abs(a - b) <= 1e-12 * (1 + Math.abs(b));
for (let i = 0; i < N; i++) {
  const cs = makeCase(), d = drawOf(cs.spec), st = d.st, T = cs.spec.T, g = cs.spec._g, keep = 7.25;
  const [x, y] = GLR.stTUni(st, T, keep), fill = { edge: null, grow: g, dist: null }, [fx, fy] = GLR.stTUni(fill, 0.5 + g, keep);
  const own = Math.max(d.w, d.wc) / 2 + 0.5 + g, kept = !!st.dist;
  const good = y === 0 && fy === 0 && fx === keep && near(passT(fill, 0, fx, fy), 0.5 + g)
    && (!st.edge || (near(passT(st, 1, x, y), own) && passT(st, 1, x, y) <= T + 1e-12 * T))
    && (kept ? near(passT(st, 2, x, y), T) : x === keep && (!st.edge || near(own, T)));
  if (!good) { sumBad++; if (!sumFirst) sumFirst = { i, T, own, x, y, fx, fy, kept }; }
  if (d.past) past++;
}
ok(`each pass's T: the kept walk's stSpec's, an edge draw's its own band's, a fill draw's 1/2 + grow, y 0, x kept by a draw that keeps no walk (${past} of ${N} cases' reach the widest)`, sumBad === 0 && past > 0, sumFirst);
const mfS = run({ spec: (s, d) => ({ T: s.T - s._h + Math.max(d.w, d.wc) / 2 }) });
ok(`must-fail: with the reach left out of the kept walk's T some skipped case has a member in reach (${mfS.bad})`, mfS.bad > 0, mfS);
const mfE = run({ spec: (s) => ({ pre: [s.pre[0], s.pre[1], 0, 0] }) });
const mfL = run({ mf: 'lineFp' });
ok(`must-fail: with |f'| on the line, not over its tube, some skipped case has a member in reach (${mfL.bad})`, mfL.bad > 0, mfL);
const mfC = run({ mf: 'circM1' });
ok(`must-fail: with exp's circle about -1 (the family op's EXPM1, not the step's exp) some skipped case has a member in reach (${mfC.bad})`, mfC.bad > 0, mfC);
ok(`must-fail: with the sector's edges not walked some skipped case has a member by an edge ray (${mfE.bad})`, mfE.bad > 0, mfE);
// every copy at once (secAll; ixStAll, #3954): the root's sector copies drawn with one walk, each member at f of the root's
// own point of its z, F = f(rho y) (rho turns y into the root's principal sector). In N seeded cases (sin or cos; a root of
// degree 2 to 5 on a random branch; the window across 0; 25 % a member within a footprint of a random one of the n rays, 20
// % far members at t 1/500, 15 % a footprint putting K near 1/2, 30 % a shape grazing a member's reach), the twin's
// narrowing is walked as the walker walks it (from ms, alternately up and down, within [lo, hi] less the hole, at most nmax)
// and that walked set holds every window member whose level in px is -T or more, and every member within a footprint of a
// ray; it lies within the window. Must-fails, each with some case that misses a member in reach or by a ray: the run of the
// sector after the principal one cut whole, Q without the reach (K 0), every member tested as a principal one at f of its
// reduced point, and the edge guard at the principal sector's two rays alone (each over the first fifth of the cases)
const walked = (r, w0, w1, a) => {
  if (r.skip) return new Set();
  const g = r.range || { lo: a.lo <= -1e30 ? -Infinity : a.lo, hi: a.hi >= 1e30 ? Infinity : a.hi, hl: a.hl, hh: a.hh, ms: a.ms };
  const lo = Math.max(g.lo, -Infinity), hi = g.hi, hl = g.hl, hh = g.hh, out = new Set();
  let up = g.ms, dn = g.ms - 1;
  if (dn >= hl && dn <= hh) dn = hl - 1;
  let aU = up >= lo && up <= hi, aD = dn >= lo && dn <= hi, turn = 0;
  for (let t = 0; t < Math.min(a.nmax, 64); t++) {
    if (!(aU || aD)) break;
    let goUp;
    if (aU && aD) { goUp = (turn & 1) === 0; turn++; } else goUp = aU;
    const m = goUp ? up : dn;
    if (goUp) { up += 1; if (up >= hl && up <= hh) up = hh + 1; if (up > hi) aU = false; } else { dn -= 1; if (dn >= hl && dn <= hh) dn = hl - 1; if (dn < lo) aD = false; }
    out.add(m);
  }
  return out;
};
let seedA = 20261221;
const rA = () => { seedA = (Math.imul(seedA, 1664525) + 1013904223) | 0; return (seedA >>> 0) / 4294967296; };
const UA = (a, b) => a + (b - a) * rA();
function caseAll() {
  const mode = rA(), byRay = mode < 0.25, far = mode >= 0.25 && mode < 0.45, khalf = mode >= 0.45 && mode < 0.6;
  const k = rA() < 0.6 ? 1 : 3, n = [2, 3, 3, 4, 5][Math.floor(rA() * 5)], s = 1 / n;
  const t = far ? 1 / 500 : Math.exp(UA(Math.log(0.03), 0));
  const a1 = C(t * (rA() < 0.2 ? -1 : 1), 0), b1 = C(UA(-0.5, 0.5), UA(-0.5, 0.5)), ia = div(C(1, 0), a1), p = C(2 * Math.PI, 0);
  const cut = UA(-Math.PI, Math.PI), lo = cut - 2 * Math.PI * Math.floor(rA() * n) - 2 * Math.PI;
  const lam = UA(0.2, 3), th = UA(0, 2 * Math.PI), J = [lam * Math.cos(th), -lam * Math.sin(th), lam * Math.sin(th), lam * Math.cos(th)];
  let yy = C(UA(-3, 3) * (far ? 1 / t : 1), UA(-2, 2));
  if (byRay) { const kr = Math.floor(rA() * n), ang = s * lo + kr * 2 * Math.PI * s, e = C(Math.cos(ang), Math.sin(ang)); yy = CX.scale(e, UA(0.3, 40)); }
  let u0 = add(mul(a1, yy), b1);
  const d0 = div(C(1, 0), CX.cos(u0));
  const dd = abs(mul(d0, ia)) * lam;
  const half = rA() < 0.4 ? 0 : UA(0.5, 4), grow = rA() < 0.5 ? 0 : UA(0, 2), T = half + 0.5 + grow;
  const pix = khalf ? UA(0.15, 0.4) / (1.4143 * T) / dd : byRay ? Math.exp(UA(Math.log(5e-3), Math.log(8e-2))) / dd * UA(0.5, 2) : Math.exp(UA(Math.log(2e-4), Math.log(5e-3)));
  if (byRay) { const ang = Math.atan2(yy.im, yy.re), nrm = C(-Math.sin(ang), Math.cos(ang)); u0 = add(mul(a1, add(yy, CX.scale(nrm, dd * pix * UA(-4, 4)))), b1); }
  const y0 = mul(sub(u0, b1), ia), dy = mul(p, ia), ms = Math.round(-(y0.re * dy.re + y0.im * dy.im) / (dy.re * dy.re + dy.im * dy.im)) + Math.floor(UA(-20, 20));
  const f = F_OF[k], yg = add(y0, CX.scale(dy, ms + Math.floor(UA(-8, 8))));
  const graze = rA() < 0.3, zg = n > 1 ? powN(yg, n) : yg, Fg = f(rootOn(zg, n, lo)), rr = UA(0.02, 1), ga = UA(0, 2 * Math.PI), gd = rr + UA(0, 3) * Math.max(1e-3, Math.min(5, dd * pix * abs(CX.cos(Fg))));
  const cx = graze && abs(Fg) < 50 ? Fg.re + gd * Math.cos(ga) : UA(-3, 3), cy = graze && abs(Fg) < 50 ? Fg.im + gd * Math.sin(ga) : UA(-2, 2);
  const sh = { kind: 'disc', c: C(cx, cy), r: rr };
  const spec = { j: 2, k, y: [ia.re, ia.im, b1.re, b1.im], pre: [n, abs(b1), 3, 0], q: ia.re - Math.round(ia.re),
    sec: [Math.cos(s * lo), Math.sin(s * lo), Math.cos(s * (lo + 2 * Math.PI)), Math.sin(s * (lo + 2 * Math.PI))], box: [cx - rr, cy - rr, cx + rr, cy + rr], T };
  const a = { u0: [u0.re, u0.im], p: [p.re, p.im], d0: [d0.re, d0.im], J, dwX: [pix, 0], dwY: [0, pix], lo: -1e30, hi: 1e30, hl: 1e30, hh: -1e30, ms, nmax: 64, IX_BEND: 0.25, bk: rA() < 0.6, coarse: rA() < 0.3 };
  return { spec, a, sh, n, lo, s, k, y0, dy, ia, d0, J, pix, T };
}
// (each window member's level in px through the root's own branch, and whether it lies within a footprint of any of the n rays)
function allMembers(cs, raysOnly) {
  const { a, n, lo, s, k, y0, dy, ia, d0, J, pix, sh } = cs, m0 = a.ms - 32, m1 = a.ms + 31, jc = C(J[0], J[2]), f = F_OF[k];
  const X = (u, v) => u.re * v.im - u.im * v.re, dot = (u, v) => u.re * v.re + u.im * v.im, out = [];
  for (let m = m0; m <= m1; m++) {
    const y = add(y0, CX.scale(dy, m)), z = powN(y, n), dz = mul(mul(mul(mul(C(n, 0), powN(y, n - 1)), ia), d0), jc), ey = abs(mul(mul(d0, ia), jc)) * pix;
    let ray = false;
    for (let kr = 0; kr < n; kr++) { const ang = s * lo + kr * 2 * Math.PI * s, e = C(Math.cos(ang), Math.sin(ang)); if ((dot(e, y) >= 0 ? Math.abs(X(e, y)) : abs(y)) < ey) ray = true; }
    if (raysOnly) { out.push({ m, ray }); continue; }
    const Fz = (q) => f(rootOn(q, n, lo)), dX = mul(dz, C(pix, 0)), dY = mul(dz, C(0, pix));
    const F0 = Fz(z), gx = sub(Fz(add(z, dX)), F0), gy = sub(Fz(add(z, dY)), F0);
    const { L, g } = level(sh, F0), gg = Math.hypot(g.re * gx.re + g.im * gx.im, g.re * gy.re + g.im * gy.im);
    // (a member whose point or footprints overflow has no value, as on the GPU, where float32 overflows first: no reach)
    const fin = CX.isFin(F0) && CX.isFin(gx) && CX.isFin(gy), sPx = !fin ? -Infinity : gg > 0 ? L / gg : (L > 0 ? Infinity : -Infinity);
    out.push({ m, reach: sPx >= -cs.T, ray });
  }
  return out;
}
const NA = Math.max(1e5, N);
const runAll = (mf, count = NA) => {
  seedA = 20261221;
  let narrowed = 0, skipped = 0, bad = 0, out = 0, cut = 0, first = null, nearRay = 0, far = 0;
  for (let i = 0; i < count; i++) {
    const cs = caseAll(), r = GLR.stSkipTwin(cs.spec, mf ? Object.assign({}, cs.a, { mf }) : cs.a);
    if (!mf && allMembers(cs, true).some((x) => x.ray)) nearRay++;
    if (!r.skip && !r.range) continue;
    if (r.skip) skipped++; else narrowed++;
    const W = walked(r, cs.a.ms - 32, cs.a.ms + 31, cs.a), mm = allMembers(cs);
    for (const x of mm) {
      if (!W.has(x.m)) cut++;
      if ((x.reach || x.ray) && !W.has(x.m)) { bad++; if (!first) first = { i, m: x.m, reach: x.reach, ray: x.ray, n: cs.n, k: cs.k }; }
    }
    for (const m of W) if (m < cs.a.ms - 32 || m > cs.a.ms + 31) out++;
    if (Math.abs(cs.ia.re) >= 400) far++;
  }
  return { narrowed, skipped, bad, out, cut, first, nearRay, far };
};
const all = runAll(null);
ok(`every copy at once: the twin narrows or skips in a share of the ${NA} cases (${all.narrowed} narrowed, ${all.skipped} skipped; ${all.cut} members cut)`, all.narrowed + all.skipped > NA / 20 && all.narrowed > 0, all);
ok(`every copy at once: every member in reach or within a footprint of a ray is walked, and nothing outside the window (${all.bad} missed, ${all.out} outside; ${all.nearRay} cases by a ray, ${all.far} far)`, all.bad === 0 && all.out === 0 && all.nearRay > 0 && all.far > 0, all.first);
const mfAll = [];
for (const [mf, what] of [['dropRun', 'the run after the principal sector cut whole'], ['K0', 'Q without the reach (K 0)'], ['redOther', 'every member tested as a principal one'], ['guardPrin', 'the edge guard at the principal rays alone']]) {
  const r = runAll(mf, Math.ceil(NA / 5));
  mfAll.push(`${r.bad} (${mf})`);
  ok(`must-fail (every copy at once): with ${what} some case misses a member in reach or by a ray (${r.bad})`, r.bad > 0, r);
}
console.log(`every copy at once: ${NA} cases (${all.nearRay} with a member by a ray, ${all.far} far), ${all.narrowed} narrowed, ${all.skipped} skipped, ${all.cut} members cut, ${all.bad} missed; must-fails ${mfAll.join(', ')}`);
console.log(`${N} cases: ${base.skips} skipped, ${base.bad} bad; must-fails ${mfT.bad} (T 0.5), ${mfG.bad} (no grow), ${mfR.bad} (no band), ${mfS.bad} (no kept reach), ${mfE.bad} (no edges), ${mfL.bad} (line |f'|), ${mfC.bad} (circle about -1)`);
if (fails) { console.log(`${fails} failed`); process.exit(1); }
console.log('the staged exclusion holds on every skipped case');
