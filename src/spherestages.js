'use strict';
// The Riemann sphere for SphereMesh (src/sphere.js): its robust lift, the chord between two lifted points, and F as a
// chain of steps evaluated stage by stage on the sphere, each step's limit at infinity from the catalog or a probe.
const SphereStages = (() => {
  const { C } = CX;
  const TAU = 2 * Math.PI;
  const FIN = 0, INF = 1, UNDEF = 2;                                 // an image's status: finite, infinity, no limit
  // robust stereographic lift of x + iy onto the unit sphere (0 -> south pole, infinity -> north pole); internal
  // metric only (the published globe positions use the app's conjugate lift, liftConj)
  function lift(x, y, out) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) { out[0] = 0; out[1] = 0; out[2] = 1; return out; }
    const m = Math.max(Math.abs(x), Math.abs(y));
    if (m <= 1) {
      const q = x * x + y * y, d = 1 + q;
      out[0] = 2 * x / d; out[1] = 2 * y / d; out[2] = (q - 1) / d;
    } else {
      const xs = x / m, ys = y / m, qs = xs * xs + ys * ys;
      const ux = xs / (m * qs), uy = -ys / (m * qs), qu = ux * ux + uy * uy, d = 1 + qu;
      out[0] = 2 * ux / d; out[1] = -2 * uy / d; out[2] = (1 - qu) / d;
    }
    return out;
  }
  const chord3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

  // ---------- stage-wise evaluation on the Riemann sphere (lead graft, SPEC 8.4) ----------
  // The limit of every step at infinity: {k: FIN, w} | {k: INF} | {k: UNDEF}. Catalog table; custom formulas and
  // anything unknown: a numeric probe.
  function atInfOf(b) {
    const id = b.def && b.def.id, v = b.vals || {};
    const fin = (w) => ({ k: FIN, w }), inf = { k: INF }, und = { k: UNDEF };
    switch (id) {
      case 'mul': case 'add': case 'affine': case 'conj': case 'joukowski': case 'root': case 'log': return inf;
      case 'recip': return fin(C(0, 0));
      case 'mobius': case 'blaschke': {
        const f = b.f(C(1e154, 1e154)), g = b.f(C(-1e154, 3e153));
        if (CX.isFin(f) && CX.isFin(g) && CX.abs(CX.sub(f, g)) < 1e-9 * (1 + CX.abs(f))) return fin(f);
        return inf;
      }
      case 'pown': return v.n > 0 ? inf : v.n < 0 ? fin(C(0, 0)) : fin(C(1, 0));
      case 'powa': { const a = v.alpha; return !a ? und : a.re > 0 ? inf : a.re < 0 ? fin(C(0, 0)) : und; }
      case 'exp': case 'sin': case 'cos': case 'tan': case 'sinh': case 'cosh': case 'tanh': case 'arctan': case 'artanh': return und;
      case 'arcsin': case 'arccos': case 'arsinh': case 'arcosh': return inf;
      case 'zp': {
        // a ∏(z − ζ)/∏(z − p): ∞ when there are more zeros, a when as many, 0 when fewer (a constant: its value)
        const zp = b.zp;
        if (!zp || (b.props && b.props.constant)) break;
        const nz = zp.zeros.length, np = zp.poles.length;
        return nz > np ? inf : nz === np ? fin(zp.a) : fin(C(0, 0));
      }
    }
    return probeStep(b.f, null);
  }
  // the limit of a single map f at the point u of its input plane (u = null: at infinity), from two rings (radii
  // 1e-6 and 1e-9 relative to |u|; absolute 1e-3 * eps at u = 0)
  function probeStep(f, u) {
    const rings = [];
    for (const eps of [1e-6, 1e-9]) {
      const ring = [];
      for (let k = 0; k < 6; k++) {
        const t = (k + 0.37) * TAU / 6, c = Math.cos(t), s = Math.sin(t);
        let x;
        if (u === null) { const r = 1 / eps; x = C(r * c, r * s); }
        else { const au = Math.hypot(u.re, u.im), r = (au > 1e-300 ? au : 1e-3) * eps; x = C(u.re + r * c, u.im + r * s); }
        let w; try { w = f(x); } catch (e) { w = C(NaN, NaN); }
        if (!w || Number.isNaN(w.re) || Number.isNaN(w.im)) return { k: UNDEF };
        ring.push(lift(w.re, w.im, [0, 0, 0]));
      }
      rings.push(ring);
    }
    const spread = (r) => {
      let mx = 0, my = 0, mz = 0;
      for (const p of r) { mx += p[0]; my += p[1]; mz += p[2]; }
      const n = Math.hypot(mx, my, mz) || 1, m = [mx / n, my / n, mz / n];
      let s = 0; for (const p of r) s = Math.max(s, chord3(p, m));
      return { s, m };
    };
    const a = spread(rings[0]), b = spread(rings[1]);
    if (!(b.s < 1e-5 && b.s <= a.s * 1.01 + 1e-12)) return { k: UNDEF };
    const m = b.m;
    if (m[2] > 1 - 1e-9) return { k: INF };
    const d = 1 - m[2];
    return { k: FIN, w: C(m[0] / d, m[1] / d) };
  }
  // F as a chain of steps evaluated stage by stage on the sphere: an overflowing step hands infinity to the next one
  // (its limit at infinity); a step that is not finite at a finite input is classified by a probe of that step alone
  const INFV = C(Infinity, Infinity), UNDEFV = C(NaN, NaN);
  function stagewise(steps) {
    const atInf = steps.map(atInfOf);
    const ev = (z, zInf, nSteps) => {
      let w = z, isInf = !!zInf;
      const n = nSteps == null ? steps.length : nSteps;
      for (let k = 0; k < n; k++) {
        if (isInf) {
          const L = atInf[k];
          if (L.k === UNDEF) return UNDEFV;
          if (L.k === FIN) { w = L.w; isInf = false; }
          continue;
        }
        let v; try { v = steps[k].f(w); } catch (e) { v = UNDEFV; }
        if (v && Number.isFinite(v.re) && Number.isFinite(v.im) && Math.abs(v.re) < 1e300 && Math.abs(v.im) < 1e300) { w = v; continue; }
        ev.stepProbes++;
        const L = probeStep(steps[k].f, w);
        if (L.k === UNDEF) return UNDEFV;
        if (L.k === INF) isInf = true; else w = L.w;
      }
      return isInf ? INFV : w;
    };
    ev.stepProbes = 0;
    ev.atInf = atInf;
    return ev;
  }
  return { lift, chord3, atInfOf, probeStep, stagewise, FIN, INF, UNDEF };
})();
import { CX } from './cx.js';
export { SphereStages, SphereStages as 'module.exports' };
