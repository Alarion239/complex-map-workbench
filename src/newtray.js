// @ts-check
'use strict';
// The ray-seeded NEWT op's own (InvOps.opNewt with a seed op flagged ray: the Douady-Hubbard map's and the Böttcher
// coordinate's, a step one-to-one onto the outside of a disk |f| > rim and tangent to the identity at infinity, whose
// homotopy is the straight line H_t = (1 - t) u + t f(u)): the external ray that lands a seed (NEWT_RAY,
// newtRayStages), and each member's level against the rim of H_t's range, H_t of the domain's edge (rimOf, rimLevel,
// and the GLSL of the same, rimFns and rimApply). InvOps takes these names at the top of its closure, and GLChain
// reads the GLSL through Inverse. A closure of its own, as every module of src/ is.
const NewtRay = (() => {
  const { C, sub, div, abs, scale } = CX;
  // The external ray's landing of a seed that is only near a root (a seed op flagged ray): from |w| = R, where the
  // identity is the root's first guess (R: the radius at which inverse.js verifies the step is tangent to the
  // identity), the target w_s keeps the argument of w and its potential G = log|w_s| falls from log R to log|w| in the
  // geometric stages G_s = log R 2^(-s/SUB), NEWT Newton steps each (a stage that still moves the root by more than
  // TOL (1 + |u|) after them fails the member), HALVINGS halvings at most (a |w| that needs more, below
  // exp(log R 2^-HALVINGS), fails the member: newtRayStages answers -1, and so does the program). TOL is a tracking
  // test only (the final accuracy is the hit test): at the step tolerance 1e-5 the band 1 < |w| < 1.1 of the
  // Douady-Hubbard map and the Böttcher coordinate is off the parked plane on 8 % and 26 % of its pixels, since NEWT
  // steps per stage do not reach it near the set; at 1e-2 on none. SUB = 0: no stages, the seed is landed on w itself
  const NEWT_RAY = { R: 32, SUB: 4, HALVINGS: 12, NEWT: 3, TOL: 1e-2 };
  const newtRayStages = (w) => {
    const g0 = Math.log(NEWT_RAY.R), gw = Math.log(abs(w));
    if (!(gw > 0)) return -1;
    if (gw >= g0 || NEWT_RAY.SUB <= 0) return 0;
    const n = Math.ceil(NEWT_RAY.SUB * Math.log2(g0 / gw));
    return n > NEWT_RAY.SUB * NEWT_RAY.HALVINGS ? -1 : n;
  };
  // the rim's radius of a NEWT op's seed ops (inverse.js's ray seed carries it: max(1, the Böttcher coordinate's
  // e^{G_c(0)})), or 0 when none is flagged ray
  const rimOf = (back) => (back && back.some((q) => q.ray) ? Math.max(...back.filter((q) => q.ray).map((q) => q.rim || 1)) : 0);
  // A member u over w at t has the level G / |grad_w G| against the rim, G = log(|f(u)| / rim): w's distance to the
  // rim to first order, f and f' read off H_t(u) = w and H_t' = hd, and grad_w G's direction, conj(f' / (f H_t')),
  // as opNewt's {lvl, lg} (none at t = 0, where H_0 is the identity). So a pixel by the rim is covered in part, as by
  // the edge of any other op's range, not wholly or not at all. f = (w - (1 - t) u) / t cancels in float32 (the GPU's)
  // by up to RIM_EPS (|w| + |u|) / t, four of float32's units: where |G| |f| is within that, G's sign is not known, and
  // the member has no level (the CPU tests the same bound, so the two agree), since ixApply drops a member whose level is
  // below -IX_RAMP and a noisy level would drop true members by the rim (a glide's first frames, zoomed in)
  const RIM_EPS = 4.8e-7;
  function rimLevel(t, rim, u, w, hd) {
    if (!(t > 0)) return {};
    const f = scale(sub(w, scale(u, 1 - t)), 1 / t), q = div(div(scale(sub(hd, C(1 - t, 0)), 1 / t), f), hd);
    const G = Math.log(abs(f) / rim), gq = abs(q);
    if (!(Math.abs(G) * t * abs(f) >= RIM_EPS * (abs(w) + abs(u)))) return {};
    return gq > 0 && Number.isFinite(G) ? { lvl: G / gq, lg: C(q.re / gq, -q.im / gq) } : {};
  }
  // the GLSL of rimLevel for the NEWT op of prefix P whose uInv cells start at c (the rim in uInv[c].z):
  // ${P}_rim(w, u, d, t, lv, lg), level 1e38 and IX_NOLG for none; and rimApply, the end of ${P}_one_b that applies
  // member u with it (d: H_t'(u), ${P}_d)
  const rimFns = (P, c) => `void ${P}_rim(vec2 w, vec2 u, vec2 d, float t, out float lv, out vec2 lg) {
  lv = 1e38; lg = IX_NOLG;
  if (!(t > 0.0)) return;
  vec2 f = (w - (1.0 - t) * u) / t, q = cdiv(cdiv((d - vec2(1.0 - t, 0.0)) / t, f), d);
  float G = log(cx_abs(f) / uInv[${c}].z), gq = cx_abs(q);
  if (!(gq > 0.0) || !(abs(G) < 1e30) || !(abs(G) * t * cx_abs(f) >= ${RIM_EPS.toExponential(1)} * (cx_abs(w) + cx_abs(u)))) return;
  lv = G / gq; lg = vec2(q.x, -q.y) / gq;
}
`;
  const rimApply = (P) => `  vec2 d = ${P}_d(u, t);
  float lv; vec2 lg;
  ${P}_rim(w, u, d, t, lv, lg);
  return ixApply(L, u, cinv(d), false, lv, lg, false, vec2(0.0), vec2(0.0));`;
  return { NEWT_RAY, newtRayStages, RIM_EPS, rimOf, rimLevel, rimFns, rimApply };
})();
import { CX } from './cx.js';
export { NewtRay };
