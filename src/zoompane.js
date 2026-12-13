// @ts-check
'use strict';
// The pane's cap on a polynomial zoom glide's certificate (InvOps.zoomCert, #2820): the certificate's disc |w - p| < Rw is also at
// most the screen pane's reach about p (pane: its box in the frames' coordinates, {x0, x1, y0, y1}) times
// FALL^((t^(1/3) - T^(1/3)) / (2 STEP)) once t is past T, a function of t alone. Rw falls like 1/t, so where it crosses the
// pane's size the front (the disc's share of the pane) falls by about half in a frame, whatever the zoom: the first frames of a
// glide are about x1.4 apart in t (its ease in is cubic, t ~ the time's cube: evenly spaced in t^(1/3)), and an area share loses
// 1 - 1.4^-2 of itself. The cap's share of the pane falls by the factor FALL for each STEP of t^(1/3) (a frame at Normal speed), so by
// 1 - FALL a frame at most, from the whole pane at T (where a glide leaving its plane still draws the plane's picture) to under
// 0.05 of it by t = 0.2, at Normal speed and with p inside the pane (from outside it can fall faster). Any subset of the
// certificate's disc is sound; the certificate (zoomCert) is here too. A closure of its own, as every module of src/ is.
const ZoomPane = (() => {
  const { abs, sub } = CX;
  const T = 0.01, FALL = 0.77, STEP = 0.0294;
  // the distance from p to the pane's farthest corner
  const reach = (p, pane) => Math.max(Math.hypot(pane.x0 - p.re, pane.y0 - p.im), Math.hypot(pane.x1 - p.re, pane.y0 - p.im), Math.hypot(pane.x0 - p.re, pane.y1 - p.im), Math.hypot(pane.x1 - p.re, pane.y1 - p.im));
  const cap = (t) => (t > T ? Math.pow(FALL, (Math.cbrt(t) - Math.cbrt(T)) / (2 * STEP)) : 1);
  // the certificate's radius Rw (about p, at t) under the pane's cap; Rw itself with no pane or none to cap
  const capRw = (Rw, p, t, pane) => (pane && Rw > 0 ? Math.min(Rw, reach(p, pane) * cap(t)) : Rw);
  // InvOps.zoomCert: the region of a polynomial step's zoom path (NatPaths.ratPath's 'ratzoom', about p with λ = f′(p)) where, at t, a
  // point w has one root of H_t = w that continues from the identity, and the others are born at infinity: {p, Rw, Rz},
  // or null. H_t(z) = w is g(e) = T with e = t (z − p), g(e) = f(p + e) − f(p) = λ e N(e) and T = t λ^(1−t) (w − c_t),
  // c_t = (1 − t) p + t f(p). On |e| = rN, |N(e) − 1| <= 1/3 (ratZoomData's rN), so |g| >= m = (2/3) |λ| rN there, and by
  // Rouché |T| < m leaves one root inside |e| < rN: the one that is z = w at t = 0. The others start at infinity
  // (z ≈ p + e_j / t, e_j the other zeros of g). Over every t′ <= t, |T(t′)| <= t max(|λ|, |λ|^(1−t)) (|w − p| + t |f(p) −
  // p|), and the bound m (1 − t′) >= m (1 − t), so the test |w − p| < Rw = m (1 − t) / (t max(|λ|, |λ|^(1−t))) − t |f(p) − p|
  // holds the certificate along the whole way from t = 0: there the root kept, |z − p| < Rz = rN / t, is the continuation.
  // The factor 1 − t shrinks the region to nothing at t = 1, so the arrival is the step's own picture. (A glide leaving a
  // plane then keeps each point's own root until the born roots arrive, a front closing in from outside, #2462)
  // (certOn, a test hook's: false, setCertOn(false) (InvOps's, and Inverse's on the page), leaves every root a member, as
  // a step with no certificate)
  let certOn = true;
  const setCertOn = (on) => { certOn = !!on; };
  function zoomCert(b, t, pane) {
    const d = b.natData;
    if (!(certOn && b.nat && b.nat.kind === 'ratzoom' && b.nat.dq === 0 && d && t > 0 && t < 1 && Number.isFinite(d.rN))) return null;
    const la = abs(d.lam), m = (2 / 3) * la * d.rN;
    const Rw = capRw(m * (1 - t) / (t * Math.max(la, Math.pow(la, 1 - t))) - t * abs(sub(d.fp, d.p)), d.p, t, pane);
    return Rw > 0 && Number.isFinite(Rw) ? { p: d.p, Rw, Rz: d.rN / t } : null;
  }
  return { reach, capRw, zoomCert, setCertOn };
})();
import { CX } from './cx.js';
export { ZoomPane };
