'use strict';
// The staged exclusion's proof, checked case by case (#3685; src/gl/02-glsl-inverse-staged.js). The CPU twin of the walk
// (Inverse.enumerate) does not model a staged shape, so this row checks GLR.stSkipTwin, the float64 twin of ixStSkip,
// against the members themselves: N seeded random cases (the family's line, its walk state, the root's sector, the shape,
// the reach T), and in every case the twin skips, each walked member of the copy's own sector is out of reach, its level in
// px below -T, and none lies within a footprint of the sector's edge rays. A member's level is the GPU's, in float64:
// z = y^n (the prefix's inverse), F = f(root(z)) with the root on its branch, its footprints' forward differences gx, gy,
// and s = L / |J^T grad L| with L the shape's signed distance at F. The must-fail rows: with the reach's grow and band terms
// left out (T at 0.5), or with the sector's edges not walked, some skipped case has a member in reach.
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
  const k = [1, 1, 2, 3][Math.floor(rnd() * 4)];
  const sector = rnd() < 0.75, n = sector ? [2, 3, 3, 4, 5][Math.floor(rnd() * 5)] : 1;
  const t = Math.exp(U(Math.log(0.03), 0));
  const a1 = C(t * (rnd() < 0.2 ? -1 : 1), 0), b1 = C(U(-0.5, 0.5), U(-0.5, 0.5)), ia = div(C(1, 0), a1);
  const p = k === 2 ? C(0, 2 * Math.PI) : C(2 * Math.PI, 0);
  const u0 = C(U(-3, 3), U(-2.5, 2.5)), d0 = div(C(1, 0), k === 2 ? C(1 + U(-0.8, 2), U(-1, 1)) : CX.cos(u0));
  const lam = U(0.2, 3), th = U(0, 2 * Math.PI), J = [lam * Math.cos(th), -lam * Math.sin(th), lam * Math.sin(th), lam * Math.cos(th)];
  const pix = Math.exp(U(Math.log(2e-4), Math.log(5e-3)));
  const cut = sector ? U(-Math.PI, Math.PI) : 0, lo = cut - 2 * Math.PI * Math.floor(rnd() * n) - 2 * Math.PI, s = 1 / n, hi = lo + 2 * Math.PI;
  // (30 % of the cases graze: the shape's nearest point a few footprints past the reach from one walked member's point)
  const y0g = mul(sub(u0, b1), ia), dyg = mul(p, ia), msg = Math.round(-(y0g.re * dyg.re + y0g.im * dyg.im) / (dyg.re * dyg.re + dyg.im * dyg.im));
  const yg = add(y0g, CX.scale(dyg, msg + Math.floor(U(-6, 6)))), Fg = F_OF[k](yg), fpg = abs(mul(mul(d0, ia), C(lam, 0))) * pix * abs(k === 2 ? CX.exp(yg) : CX.cos(yg));
  const graze = rnd() < 0.3, gr = U(0.02, 1), gd = gr + fpg * U(0, 12), ga = U(0, 2 * Math.PI);
  const cx = graze ? Fg.re + gd * Math.cos(ga) : U(-3, 3), cy = graze ? Fg.im + gd * Math.sin(ga) : U(-2, 2), sh = graze ? { kind: 'disc', c: C(cx, cy), r: gr } : rnd() < 0.7 ? { kind: 'disc', c: C(cx, cy), r: U(0.02, 1.2) } : (() => { const r1 = U(0.05, 1.5); return { kind: 'annulus', c: C(cx, cy), r1, r2: r1 + U(0.02, 1) }; })();
  const rmax = sh.kind === 'disc' ? sh.r : sh.r2;
  const grow = rnd() < 0.5 ? 0 : U(0, 2), half = rnd() < 0.4 ? 0 : U(0.5, 4), T = half + 0.5 + grow;
  const spec = { j: 2, k, y: [ia.re, ia.im, b1.re, b1.im], pre: [n, 0, sector ? 1 : 0, 0],
    sec: sector ? [Math.cos(s * lo), Math.sin(s * lo), Math.cos(s * hi), Math.sin(s * hi)] : [0, 0, 0, 0], box: [cx - rmax, cy - rmax, cx + rmax, cy + rmax], T };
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
    const r = GLR.stSkipTwin(spec, cs.a);
    if (!r.skip) continue;
    skips++;
    const mm = members(cs);
    if (mm.worst >= -cs.T || (cs.n > 1 && mm.edge < 1)) { bad++; if (!first) first = { i, worst: mm.worst, T: cs.T, edge: mm.edge, k: cs.k, n: cs.n }; }
  }
  return { skips, bad, first };
};
const base = run({});
ok(`the twin skips in a share of the cases (${base.skips} of ${N})`, base.skips > N / 20, base);
ok(`every skipped case: each walked member of the copy's own sector below -T px, none within a footprint of an edge ray (${base.bad} bad)`, base.bad === 0, base.first);
// the must-fail rows: the reach's terms left out, the sector's edges not walked
const mfT = run({ spec: (s) => ({ T: 0.5 }) });
ok(`must-fail: with T at 0.5 (no grow, no band) some skipped case has a member in reach (${mfT.bad})`, mfT.bad > 0, mfT);
const mfE = run({ spec: (s) => ({ pre: [s.pre[0], s.pre[1], 0, 0] }) });
ok(`must-fail: with the sector's edges not walked some skipped case has a member by an edge ray (${mfE.bad})`, mfE.bad > 0, mfE);
console.log(`${N} cases: ${base.skips} skipped, ${base.bad} bad; must-fails ${mfT.bad} (T 0.5), ${mfE.bad} (no edges)`);
if (fails) { console.log(`${fails} failed`); process.exit(1); }
console.log('the staged exclusion holds on every skipped case');
