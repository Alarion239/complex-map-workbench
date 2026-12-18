'use strict';
// The staged exclusion's proof, checked case by case (#3685; src/gl/02-glsl-inverse-staged.js). The CPU twin of the walk
// (Inverse.enumerate) does not model a staged shape, so this row checks GLR.stSkipTwin, the float64 twin of ixStSkip,
// against the members themselves: N seeded random cases (the family's line, its walk state, the root's sector, the shape,
// the reach T), and in every case the twin skips, each walked member of the copy's own sector is out of reach, its level in
// px below -T, and none lies within a footprint of the sector's edge rays. A member's level is the GPU's, in float64:
// z = y^n (the prefix's inverse), F = f(root(z)) with the root on its branch, its footprints' forward differences gx, gy,
// and s = L / |J^T grad L| with L the shape's signed distance at F. The must-fail rows: with the reach's grow and band terms
// left out (T at 0.5, and each alone), with the sector's edges not walked, with |f'| taken on the line instead of over its tube, or with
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
const run = (twk) => {
  seed = 20261216;
  let skips = 0, bad = 0, first = null;
  for (let i = 0; i < N; i++) {
    const cs = makeCase();
    const spec = Object.assign({}, cs.spec, twk.spec ? twk.spec(cs.spec) : {});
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
const mfE = run({ spec: (s) => ({ pre: [s.pre[0], s.pre[1], 0, 0] }) });
const mfL = run({ mf: 'lineFp' });
ok(`must-fail: with |f'| on the line, not over its tube, some skipped case has a member in reach (${mfL.bad})`, mfL.bad > 0, mfL);
const mfC = run({ mf: 'circM1' });
ok(`must-fail: with exp's circle about -1 (the family op's EXPM1, not the step's exp) some skipped case has a member in reach (${mfC.bad})`, mfC.bad > 0, mfC);
ok(`must-fail: with the sector's edges not walked some skipped case has a member by an edge ray (${mfE.bad})`, mfE.bad > 0, mfE);
console.log(`${N} cases: ${base.skips} skipped, ${base.bad} bad; must-fails ${mfT.bad} (T 0.5), ${mfG.bad} (no grow), ${mfR.bad} (no band), ${mfE.bad} (no edges), ${mfL.bad} (line |f'|), ${mfC.bad} (circle about -1)`);
if (fails) { console.log(`${fails} failed`); process.exit(1); }
console.log('the staged exclusion holds on every skipped case');
