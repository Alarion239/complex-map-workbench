'use strict';
// The damp homotopy of a formula part with branch cuts (#3898, #4105; the panel's choice on #4192), and the pieces of
// its no-fold check (notes/damp/nofold.js):
//   H_s(w) = w + β (f(w) − w),  β = s g(a) / (1 − s + s g(a)),  a = √(1 + |w|²/ρ²),  ρ = 1,
// with g(a) = a for damp (DAMP_FALL); fallPow(p) is the fall-off g(a) = a^p.
//   const K = require('./kit');
//   K.blend(fall?, rho?)(s, w, f(w)) -> H_s(w), for s in (0, 1)
//   K.jacobian(fall?, rho?)(s, w, f(w), f'(w)) -> H_s's real 2 x 2 Jacobian at w; K.shape(J) its normalised det
//   K.offCuts(f, df)(w) -> whether w is away from f's cuts (the margin is in the comment above offCuts)
//   K.chi(a, b): chordal distance; K.seasong(): example 15's part; K.whole(expr): a formula as one step
//   K.paneWindow(view, zoom?), K.polarMesh(nr, na, lo?, hi?), K.fillQuad(...): the pane and the source mesh
// The app's modules run in a vm context (test/lib/gl_vm.js): K.ctx.Funcs, K.ctx.CX, K.ctx.Expr.
const fs = require('fs'), path = require('path');
const ctx = require('../../test/lib/gl_vm').loadGL();
const { CX, Funcs, Expr } = ctx;
const C = CX.C;

const RHO = 1;
const fallPow = (p) => ({ g: (a) => a ** p, dg: (a) => p * a ** (p - 1) });
const DAMP_FALL = fallPow(1);
const fin = (v) => Number.isFinite(v.re) && Number.isFinite(v.im);
const abs2 = (v) => v.re * v.re + v.im * v.im;
// H_s(w) from w and v = f(w), for s in (0, 1): (1 − β) w + β v, with 1 − β = (1 − s) / (1 − s + s g) kept apart from β
// (far out, 1 − β is below β's rounding)
function blend(fall = DAMP_FALL, rho = RHO) {
  return (s, w, v) => {
    const g = fall.g(Math.sqrt(1 + abs2(w) / (rho * rho))), den = 1 - s + s * g, b = s * g / den, c = (1 - s) / den;
    return C(c * w.re + b * v.re, c * w.im + b * v.im);
  };
}
// H_s's real 2 x 2 Jacobian at w, from v = f(w) and d = f'(w): [j11, j12, j21, j22] = (1 − β) I + β [d] + (v − w) ⊗ ∇β,
// with [d] the matrix of multiplying by d and ∇β = ∂β/∂a · w / (ρ² a), ∂β/∂a = s (1 − s) g'(a) / (1 − s + s g)²
function jacobian(fall = DAMP_FALL, rho = RHO) {
  return (s, w, v, d) => {
    const a = Math.sqrt(1 + abs2(w) / (rho * rho)), g = fall.g(a), den = 1 - s + s * g, b = s * g / den, c = (1 - s) / den;
    const ba = s * (1 - s) * fall.dg(a) / (den * den), gx = ba * w.re / (rho * rho * a), gy = ba * w.im / (rho * rho * a);
    const ex = v.re - w.re, ey = v.im - w.im;
    return [c + b * d.re + ex * gx, -b * d.im + ex * gy, b * d.im + ey * gx, c + b * d.re + ey * gy];
  };
}
// the Jacobian's shape, 2 det J / |J|² (Frobenius): 1 where H_s is conformal, 0 where it is singular, below 0 at a fold
const shape = (J) => 2 * (J[0] * J[3] - J[1] * J[2]) / (J[0] * J[0] + J[1] * J[1] + J[2] * J[2] + J[3] * J[3]);
// w is away from f's cuts when f is within OFF_TOL · |f'| δ of its tangent at w on 8 points of the circle |e| = δ,
// δ = OFF_MARGIN (1 + |w|) (the 10⁻³ relative to 1 + |w| of offCuts in src/natpaths.js): a cut that crosses the circle
// makes f jump by the difference of two branches, and near a branch point the tangent fails at that scale too
const OFF_MARGIN = 1e-3, OFF_TOL = 0.25;
function offCuts(f, df) {
  return (w, v = f(w), d = df(w)) => {
    const dl = OFF_MARGIN * (1 + Math.sqrt(abs2(w))), m = OFF_TOL * Math.sqrt(abs2(d)) * dl;
    for (let k = 0; k < 8; k++) {
      const e = C(dl * Math.cos(k * Math.PI / 4), dl * Math.sin(k * Math.PI / 4)), u = f(C(w.re + e.re, w.im + e.im));
      if (!(Math.hypot(u.re - v.re - d.re * e.re + d.im * e.im, u.im - v.im - d.re * e.im - d.im * e.re) <= m)) return false;
    }
    return true;
  };
}

// chordal distance on the Riemann sphere, normalised to at most 1 (∞ is any non-finite value)
function chi(a, b) {
  const fa = fin(a), fb = fin(b);
  if (!fa && !fb) return 0;
  if (!fa) return 1 / Math.sqrt(1 + abs2(b));
  if (!fb) return 1 / Math.sqrt(1 + abs2(a));
  return Math.sqrt(abs2(C(a.re - b.re, a.im - b.im)) / ((1 + abs2(a)) * (1 + abs2(b))));
}

const build = (type, params) => Funcs.build({ type, params: Object.assign(Funcs.defaults(type), params), on: true });
// f and f' of a built step or part, on its cut θ (degrees)
const withDerivative = (b, cut) => ({ f: b.f, df: Expr.compile(Expr.diff(b.ast, { theta: cut * Math.PI / 180 }), { theta: cut * Math.PI / 180 }) });
// example 15 (In the Hall of the Mountain King, src/seasong.js): the formula part with cuts that its second step starts
// with (rec.built[0], the part its last glide's first sub-step draws)
function seasong() {
  const text = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'seasong.js'), 'utf8');
  const step = JSON.parse(/^const SEASONG = (\{.*\});$/m.exec(text)[1]).steps[1];
  return withDerivative(build(step.type, step.params).rec.built[0], step.params.cut);
}
// a whole formula (LaTeX) as one custom step, cut at 180°
const whole = (expr) => withDerivative(build('custom', { expr, cut: 180 }), 180);

// example 15's glide pane on the desk (1200 x 800, dpr 1), read from __cmwSteps().glide (notes/spike4192/report.md §1):
// 872 x 564 css px at 230.357 px a unit, centred at −0.10419i
const EX15_PANE = { w: 872, h: 564, scale: 230.357, cx: 0, cy: -0.10419 };
// the plane window a pane shows: { x0, x1, y0, y1 }
function paneWindow(view) {
  const hw = view.w / (2 * view.scale), hh = view.h / (2 * view.scale);
  return { x0: view.cx - hw, x1: view.cx + hw, y0: view.cy - hh, y1: view.cy + hh };
}
const inWindow = (v, W) => v.re >= W.x0 && v.re <= W.x1 && v.im >= W.y0 && v.im <= W.y1;
// A polar mesh of the source plane: radii 10^lo .. 10^hi (nr + 1 rings, log spaced), na angles a ring, alternate rings
// turned half a step. { pts, nr, na, quad(i, j) -> the indices of the quad between rings i, i + 1 at angles j, j + 1 }
function polarMesh(nr, na, lo = -3, hi = 12) {
  const pts = [];
  for (let i = 0; i <= nr; i++) {
    const r = Math.pow(10, lo + (hi - lo) * i / nr);
    for (let j = 0; j < na; j++) { const t = 2 * Math.PI * (j + 0.5 * (i % 2)) / na; pts.push(C(r * Math.cos(t), r * Math.sin(t))); }
  }
  const at = (i, j) => i * na + (j % na);
  return { pts, nr, na, quad: (i, j) => [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)] };
}
// Calls put(k) for each cell k of an nx x ny grid of window W whose centre lies in the image p (4 points) of a mesh
// quad, split in two triangles. A quad with a non-finite vertex, or whose image is wider than maxd plane units, is left
// out: it straddles a cut or a pole.
function fillQuad(p, W, nx, ny, maxd, put) {
  if (!p.every(fin)) return;
  let d = 0;
  for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) d = Math.max(d, Math.hypot(p[a].re - p[b].re, p[a].im - p[b].im));
  if (d > maxd) return;
  for (const [A, B, Q] of [[p[0], p[1], p[2]], [p[0], p[2], p[3]]]) {
    const ar = (B.re - A.re) * (Q.im - A.im) - (B.im - A.im) * (Q.re - A.re);
    if (ar === 0) continue;
    const i0 = Math.max(0, Math.floor((Math.min(A.re, B.re, Q.re) - W.x0) / (W.x1 - W.x0) * nx)), i1 = Math.min(nx - 1, Math.floor((Math.max(A.re, B.re, Q.re) - W.x0) / (W.x1 - W.x0) * nx));
    const j0 = Math.max(0, Math.floor((Math.min(A.im, B.im, Q.im) - W.y0) / (W.y1 - W.y0) * ny)), j1 = Math.min(ny - 1, Math.floor((Math.max(A.im, B.im, Q.im) - W.y0) / (W.y1 - W.y0) * ny));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const x = W.x0 + (i + 0.5) * (W.x1 - W.x0) / nx, y = W.y0 + (j + 0.5) * (W.y1 - W.y0) / ny;
        const la = ((B.re - x) * (Q.im - y) - (B.im - y) * (Q.re - x)) / ar, lb = ((Q.re - x) * (A.im - y) - (Q.im - y) * (A.re - x)) / ar;
        if (la >= 0 && lb >= 0 && la + lb <= 1) put(j * nx + i);
      }
    }
  }
}

module.exports = { ctx, C, RHO, DAMP_FALL, fallPow, blend, jacobian, shape, offCuts, chi, seasong, whole, EX15_PANE, paneWindow, inWindow, polarMesh, fillQuad };
