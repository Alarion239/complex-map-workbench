// @ts-check
'use strict';
// The Repeat chains' (REPT, InvOps.opRept) root sets and enclosures: the closed-form cubic's root order and the step's
// cut sign (reptSolve, reptCutSign), the float32 certificate of a node's roots (reptCert, reptNode), and the forward
// enclosures of a region and a disc through the copies (reptEnclose, reptDisc, with the escape radius reptEscR).
// InvOps takes these names in its section 1b, and keeps the op itself (opRept, reptForm, reptHead). A closure of its
// own, as every module of src/ is.
const InvRept = (() => {
  const { C, add, sub, mul, div, neg, abs, scale, isFin, isZero } = CX;
  const ONE = C(1, 0), ZERO = C(0, 0);
  // The members of w are the chains of backward roots: the REPT_DEG roots z of p_v(z) = P(z) - v Q(z) at v = w, then at
  // v = each of them, n levels deep; the leaves are the members. They are listed depth first, in the solver's root order
  // at every level, on a fixed stack of n <= REPEAT_COPIES_MAX levels, and a pixel solves at most REPEAT_NODES_MAX root
  // sets (a node is one solve). Every root set is certified in the GPU's arithmetic (float32, unit roundoff REPT_U), and
  // the CPU (Inverse.enumerate) applies the same rule in float64, so both certify the same nodes:
  // - each computed root z_i lies within rho_i = 3 (|p(z_i)| + e) / (|p'(z_i)| - e') of a root of the TRUE p_v (v the exact
  //   chain point, within dv of the computed one): p'/p = sum_k 1 / (z - r_k) puts a root within n |p / p'| of any z, and
  //   e, e' bound the error of forming p's coefficients (dv included) and of evaluating p and p' (reptCert);
  // - the three discs D(z_i, rho_i) are pairwise disjoint, so they hold three distinct roots: all of them;
  // - Vieta's sum and product hold within the discs' and the coefficients' slack;
  // - anything else (a non-finite root, |p'| <= e', overlapping discs) fails the node, and the pixel reads unresolved.
  // rho_i is then the next level's dv: a computed chain point is within dv of a true chain's, level by level, and a leaf
  // decides coverage only where the region's edge is more than dv away (Inverse.enumerate's leaf, GLSL invLeaf).
  // The colour rule of a Repeat chain: a pixel takes the colour of the first member that covers in full, in that depth-first
  // root order (the search ends there; Inverse.enumerate's reptRec and the GLSL walker's reptWalk both do). It is not the
  // front member (the smallest D) that a chain without Repeat shows: the front cannot be certified at 10 or 20 copies
  // (every pixel of the gallery square exceeds a 10^4-node budget, and tighter bounds on D do not help). Which pixels are
  // covered does not depend on the rule; where the root order switches the first covering member, the colour can jump there.
  // The root order (reptSolve): Cardano's root C0 = sg cbrt(sg A) (cbrt the principal cube root), then C0 om and C0 om^2
  // (om = e^(2 pi i / 3)), A the larger-modulus of -q/2 +- sqrt(q^2/4 + p^3/27) on the scaled depressed cubic. The order is
  // continuous in v except where A crosses the cube root's cut (arg A = pi for sg = 1, arg A = 0 for sg = -1) and where
  // |A1| = |A2| (the larger one switches). sg is the step's own (reptCutSign, from P and Q alone, the same for a glide
  // frame's head): -1 when A at the step's branch points (the finite critical values of P/Q) lies on average left of the
  // imaginary axis, so the cut lies away from them. Only a cut that starts at a branch point and runs outward is forced
  // (going round two branch points permutes the roots in a 3-cycle); with the region's edge it is the only place the
  // colour may jump. Newton's step for z^3 - 1 (the gallery) has A = -(1 + u)^2 / 8, u = sqrt(1 - v^3), Re u >= 0: with
  // sg = -1 its order jumps on the rays from 1, om and om^2 outward alone, its first root on those from om and om^2 (on the
  // ray from 1 the second and third swap; sg = 1 would add the six rays through 0 at multiples of 60 deg, #4029);
  // Newton's step for z^3 + 1 keeps sg = 1. Where A at the branch points lies near the imaginary axis (Newton's step for
  // z^3 - i, z^3 / (z + 2)) neither sign keeps every seam on a forced cut. The page marks the first root's forced cuts
  // where they are straight rays that the step maps into themselves (reptCuts).
  // The forward image of a bounded region, enclosed rigorously level by level (reptEnclose), prunes a branch whose point
  // cannot be reached: a pixel outside the n-th enclosure is empty without a solve.
  const REPT_DEG = 3;                // the step's degree (the solver is the closed-form cubic)
  const REPEAT_COPIES_MAX = 20;      // copies, the GPU stack's depth
  const REPEAT_NODES_MAX = 1024;     // root solves per pixel before it reads unresolved: at least 50 x the most the suite's
                                     // scenes need (the CPU twin over every pixel at dpr 1 and 2: the gallery square 20,
                                     // the bite box at Repeat x 2 3, at x 20 1)
  // root solves in one GPU submission of a REPT draw at most (GLR's reptDraw tiles a pane by it, counting every pixel
  // at its whole budget): 5.0 s on llvmpipe (4 cores, about 2.7e7 solves a second, measured where every pixel spends
  // the whole budget: z^3 x 20 on a disc tangent to |z| = 1 from inside); within 100 ms on a GPU of 1.3e9 a second
  const REPT_TILE_SOLVES = 2 ** 27;
  // the node budget of a REPT draw's first pass over the whole pane (GLR's reptDraw): a pixel whose search ends within
  // it is final, one that does not goes on in the tiled second pass at REPEAT_NODES_MAX. 32 is at least 1.5 x the most
  // the suite's scenes and the gallery need (20, the CPU twin over every pixel at dpr 1 and 2), so they draw in one pass
  const REPT_FAST_NODES = 32;
  const REPT_U = 2 ** -24;           // float32's unit roundoff
  // REPT_GAMMA: |fl(p(z)) - p(z)| <= REPT_GAMMA REPT_U sum_k |a_k| |z|^k for Horner's rule of degree 3 in complex float32.
  // Each of the 3 steps is a complex product (relative error <= 2 sqrt 2 u for correctly rounded + and x, 4 sqrt 2 u
  // when the GPU's + and x are only within 1 ulp) and a complex sum (<= 2 u, 1-ulp ops); the bound is sum over steps
  // of (4 sqrt 2 + 2) u ~ 7.7 u times the partial sums' sizes, <= 3 x 7.7 u + O(u^2) = 23.1 u: 32 leaves headroom for
  // the second-order terms and for |z|^k computed in float
  const REPT_GAMMA = 32;
  // REPT_FORM: the roundings of forming a_k = P_k - v Q_k in float32: P_k and Q_k rounded to float32 (1 each), the
  // product v Q_k (2 sqrt 2 with 1-ulp ops, < 3) and the difference (1): |fl(a_k) - a_k| <= REPT_FORM u (|P_k| + |v| |Q_k|)
  const REPT_FORM = 6;
  const REPT_ROUND = 16;             // ulps of slack on the certificate's own float steps (rho, the distances, the sums)
  const REPT_FIN = 1e30;             // a certificate's value (coefficient, root, radius) is finite below this magnitude
  const REPT_VIETA = 64;             // ulps of the roots' sum and product beyond the discs' slack
  const REPT_POL = 2;                // Newton steps polishing each closed-form root
  // reptCutSign's: a critical point is a pole where |Q| <= REPT_CUT_POLE |P|, a triple root where s <= REPT_CUT_TRIPLE
  // (1 + |b/3|) (a double root of P'Q - PQ' splits by about sqrt(EPS)), and the mean's sign counts past REPT_CUT_TIE
  const REPT_CUT_POLE = 1e-9, REPT_CUT_TRIPLE = 1e-6, REPT_CUT_TIE = 1e-6;
  const REPT_AA_TOL = 0.25;          // px: a leaf whose chain error is wider than this, within it of the region's edge, is unresolved
  const REPT_AA_REACH = 1;           // px of the w plane, times |dv/dw|, added to a prune's margin: the anti-aliasing ramp's half
                                     // pixel with the same again for its second-order part (partial cover at the image's edge)
  const ENCL_EPS = 1e-12;            // relative outward padding of every disc operation (float64 rounds each by <= 2^-52)
  const ENCL_POLE_F = 2;             // a disc D(c, r) is inverted only when |c| > ENCL_POLE_F r (else it meets a pole)
  const ENCL_GRID = 8;               // cells per side of the region's box at the start
  const ENCL_CELLS_MAX = 4096;       // cells pushed through the steps, the cut ones included
  const REPT_ESC_GROW = 2;           // the escape set's growth per step: |R(z)| > REPT_ESC_GROW |z| on |z| >= REPT_ESC_R
  const REPT_ESC_BISECT = 60;        // bisection steps of the escape radius (float64 halves its bracket to the last bit)
  const ENCL_R_MAX = 1e15;           // an enclosure wider than this is the whole plane (float32 bounds stay finite)
  const RAD_UP = 1 + 2 ** -48;       // a radius bound's rounding up per float64 operation, a few ulps (reptEncloseNew's disc)
  const OMEGA = [ONE, C(-0.5, Math.sqrt(3) / 2), C(-0.5, -Math.sqrt(3) / 2)];
  // P, Q high-first, padded to REPT_DEG + 1 coefficients
  const padTo = (co, n) => [...Array(Math.max(0, n - co.length)).fill(ZERO), ...co];
  // Horner: p(z), p'(z) of high-first a (length 4)
  function reptEval(a, z) {
    let p = a[0], d = ZERO;
    for (let k = 1; k < a.length; k++) { d = add(mul(d, z), p); p = add(mul(p, z), a[k]); }
    return [p, d];
  }
  // the coefficients of p_v = P - v Q (high-first)
  const reptCoef = (P, Q, v) => P.map((pk, k) => sub(pk, mul(v, Q[k])));
  // Cardano's steps on the cubic a (high-first, a[0] != 0): the depressed cubic t^3 + p t + q, scaled by s = max(|p|^(1/2),
  // |q|^(1/3)) (no overflow of q^2, p^3), and A of the larger modulus: {b3, s, ps, A}, A absent where s is 0 or not finite
  function reptCard(a) {
    const b = div(a[1], a[0]), c = div(a[2], a[0]), d = div(a[3], a[0]), b3 = scale(b, 1 / 3);
    const p = sub(c, mul(b, b3)), q = add(sub(scale(mul(mul(b, b), b), 2 / 27), mul(b3, c)), d);
    const s = Math.max(Math.sqrt(abs(p)), Math.cbrt(abs(q)));
    if (!(s > 0) || !Number.isFinite(s)) return { b3, s };
    const ps = scale(p, 1 / (s * s)), h = scale(q, -0.5 / (s * s * s)), sq = CX.sqrt(add(mul(h, h), scale(mul(mul(ps, ps), ps), 1 / 27)));
    const A1 = add(h, sq), A2 = sub(h, sq);
    return { b3, s, ps, A: abs(A1) >= abs(A2) ? A1 : A2 };
  }
  // the roots of the cubic a in the solver's order (the section's head): Cardano's root sg cbrt(sg A), sg the step's cut
  // sign, its turns by the cube roots of unity, then REPT_POL Newton steps on a; glsl.js's REPT does the same steps
  function reptSolve(a, sg = 1) {
    const { b3, s, ps, A } = reptCard(a), m = sg * Math.cbrt(abs(A || ZERO)), th = A ? Math.atan2(sg * A.im, sg * A.re) / 3 : 0;
    return OMEGA.map((om) => {
      const Ck = mul(C(m * Math.cos(th), m * Math.sin(th)), om), t = !A || isZero(Ck) ? ZERO : sub(Ck, div(ps, scale(Ck, 3)));
      let z = A ? sub(scale(t, s), b3) : neg(b3);
      for (let it = 0; it < REPT_POL; it++) {
        const [pz, dz] = reptEval(a, z), n = isZero(dz) ? null : sub(z, div(pz, dz));
        if (!n || !isFin(n)) break;
        z = n;
      }
      return z;
    });
  }
  // the finite critical values of P/Q (the step's branch points): the critical points are the roots of P'Q - PQ' (W,
  // high-first: P_i Q_j adds (j - i) P_i Q_j at index i + j), a pole (|Q| at most REPT_CUT_POLE |P|) left out; each value v
  // once per critical point
  function reptCrit(P, Q) {
    const W = Array.from({ length: 6 }, () => ZERO), out = [];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (i !== j) W[i + j] = add(W[i + j], scale(mul(P[i], Q[j]), j - i));
    for (const z of CX.polyRoots(W)) {
      const [pz] = reptEval(P, z), [qz] = reptEval(Q, z);
      if (isFin(z) && abs(qz) > REPT_CUT_POLE * abs(pz)) out.push(div(pz, qz));
    }
    return out;
  }
  // the step's cut sign (reptSolve's sg; see the section's head): A at each branch point (reptCrit), a triple root (s at
  // most REPT_CUT_TRIPLE (1 + |b/3|): A is only rounding there) left out
  function reptCutSign(P, Q) {
    let m = 0;
    for (const v of reptCrit(P, Q)) {
      const k = reptCard(reptCoef(P, Q, v));
      if (k.A && k.s > REPT_CUT_TRIPLE * (1 + abs(k.b3))) m += k.A.re / abs(k.A);
    }
    return m < -REPT_CUT_TIE ? -1 : 1;
  }
  // The forced cuts of R = P/Q under the root order of sign sg (see the section's head): the rays {p + r e^(i ang), r > 0}
  // out from the branch points p (reptCrit) across which the order's first root jumps, [{p, ang}]; [] where they are not
  // exact. On a circle of radius rho about each branch point (rho = REPT_RAY_RHO L, L the branch points' largest modulus
  // or 1, and within a quarter of the gap to the next one) the first root's jumps are found between REPT_RAY_SAMPLES
  // samples and bisected to an angle; the ray at that angle is kept when the first root jumps across it, between points
  // REPT_RAY_TOL (r + L) either side, at REPT_RAY_RADII + 1 radii from rho to REPT_RAY_REACH L, spaced geometrically, so the
  // ray is straight to that reach. The set is exact when every jump of the first root on 2 REPT_RAY_RADII + 1 circles
  // about 0 (radii L REPT_RAY_REACH^(-1 .. 1), geometrically) lies on a kept ray, and R maps each ray into the kept rays at
  // the same radii (each copy's jumps then lie on them too: a member's chain point crosses a ray only where its image
  // does). A jump is a sample pair whose first roots differ by more than half the first root's distance to the nearest
  // other root, and a bisection keeps only a pair that stays one down to the last halving. Cached by P, Q and sg
  const REPT_RAY_RHO = 1e-3, REPT_RAY_SAMPLES = 360, REPT_RAY_BISECT = 52, REPT_RAY_RADII = 12, REPT_RAY_REACH = 1e3;
  const REPT_RAY_TOL = 1e-7, RAY_CACHE = 8, rayCache = new Map();
  function reptRays(P, Q, sg) {
    const key = JSON.stringify([P, Q, sg]);
    if (!rayCache.has(key)) {
      rayCache.set(key, reptRaysNew(P, Q, sg));
      if (rayCache.size > RAY_CACHE) rayCache.delete(rayCache.keys().next().value);
    }
    return rayCache.get(key);
  }
  function reptRaysNew(P, Q, sg) {
    const bs = [];
    for (const v of reptCrit(P, Q)) if (isFin(v) && !bs.some((b) => abs(sub(b, v)) <= REPT_CUT_TIE * (1 + abs(v)))) bs.push(v);
    const L = Math.max(1, ...bs.map(abs)), at = (c, r, t) => add(c, C(r * Math.cos(t), r * Math.sin(t)));
    const jump = (v, w) => {
      const a = reptSolve(reptCoef(P, Q, v), sg), b = reptSolve(reptCoef(P, Q, w), sg);
      return !a.every(isFin) || !b.every(isFin) || abs(sub(a[0], b[0])) > Math.min(abs(sub(a[0], a[1])), abs(sub(a[0], a[2]))) / 2;
    };
    // (the angles of the jumps on the circle about c of radius r)
    const circle = (c, r) => {
      const out = [];
      for (let k = 0; k < REPT_RAY_SAMPLES; k++) {
        let t0 = 2 * Math.PI * k / REPT_RAY_SAMPLES, t1 = 2 * Math.PI * (k + 1) / REPT_RAY_SAMPLES, real = jump(at(c, r, t0), at(c, r, t1));
        for (let i = 0; i < REPT_RAY_BISECT && real; i++) {
          const tm = (t0 + t1) / 2;
          if (jump(at(c, r, t0), at(c, r, tm))) t1 = tm; else if (jump(at(c, r, tm), at(c, r, t1))) t0 = tm; else real = false;
        }
        if (real) out.push((t0 + t1) / 2);
      }
      return out;
    };
    const rays = [];
    for (const p of bs) {
      const rho = Math.min(REPT_RAY_RHO * L, ...bs.filter((b) => b !== p).map((b) => abs(sub(b, p)) / 4));
      for (const ang of circle(p, rho)) {
        const n = C(-Math.sin(ang), Math.cos(ang));
        let ok = true;
        for (let i = 0; i <= REPT_RAY_RADII && ok; i++) {
          const r = rho * Math.pow(REPT_RAY_REACH * L / rho, i / REPT_RAY_RADII), c = at(p, r, ang), e = scale(n, REPT_RAY_TOL * (r + L));
          ok = jump(sub(c, e), add(c, e));
        }
        if (ok) rays.push({ p, ang });
      }
    }
    const on = (w) => isFin(w) && rays.some(({ p, ang }) => {
      const d = sub(w, p), along = d.re * Math.cos(ang) + d.im * Math.sin(ang), tol = 10 * REPT_RAY_TOL * (abs(w) + L);
      return along >= -tol && Math.abs(d.im * Math.cos(ang) - d.re * Math.sin(ang)) <= tol;
    });
    for (let i = -REPT_RAY_RADII; i <= REPT_RAY_RADII; i++) {
      const r = L * Math.pow(REPT_RAY_REACH, i / REPT_RAY_RADII);
      if (!circle(ZERO, r).every((t) => on(at(ZERO, r, t)))) return [];
      if (!rays.every(({ p, ang }) => on(div(reptEval(P, at(p, r, ang))[0], reptEval(Q, at(p, r, ang))[0])))) return [];
    }
    return rays;
  }
  // The forced cuts of a REPT op's picture (p, the op's {P, Q, n, sg, head}), each a ray {p, ang} of the picture's own
  // plane and the map F that carries it there (null: none): the step's rays (reptRays); under a head (a glide frame's
  // gliding copy, h = a R(y) + b, its at {a, b}), the head's own rays, a R's moved by v = a s + b (the head's root
  // order at v is R's at (v - b) / a: InvOps.reptHead), and with a copy after the head (n > 1) R's rays carried by the
  // head (that copy's chain point crossing them). [] where the step's rays are not exact, or a head has no at
  function reptCuts({ P, Q, n, sg, head }) {
    const rays = reptRays(P, Q, sg);
    if (!head) return rays.map((c) => Object.assign({ F: null }, c));
    if (!head.at || !rays.length) return [];
    const { a, b } = head.at, F = (z) => div(reptEval(head.P, z)[0], reptEval(head.Q, z)[0]);
    const own = rays.map((c) => ({ p: add(mul(a, c.p), b), ang: c.ang + Math.atan2(a.im, a.re), F: null }));
    return own.concat(n > 1 ? rays.map((c) => Object.assign({ F }, c)) : []);
  }
  // the certificate of a root set z of p_v (a: its coefficients as computed from P, Q and v; dv: the chain error of v):
  // the radii rho (each z_i within rho_i of its own root of the true p_v), or null. See the section's head.
  function reptCert(P, Q, v, dv, a, z) {
    const U = REPT_U, n = REPT_DEG, av = abs(v), fin = (x) => isFin(x) && Math.max(Math.abs(x.re), Math.abs(x.im)) < REPT_FIN;
    if (z.length !== n || !z.every(fin) || !a.every(fin) || isZero(a[0])) return null;
    // w_k: the slack of coefficient a_k (high-first: a_k multiplies z^(n - k)), forming and evaluation
    const wk = a.map((x, k) => REPT_GAMMA * U * abs(x) + abs(Q[k]) * dv + REPT_FORM * U * (abs(P[k]) + av * abs(Q[k])));
    const rho = [], G = [];
    for (const x of z) {
      const m = abs(x);
      let e = 0, e1 = 0;
      for (let k = 0; k <= n; k++) { const pw = n - k; e += wk[k] * m ** pw; if (pw > 0) e1 += pw * wk[k] * m ** (pw - 1); }
      const [pz, dz] = reptEval(a, x);
      const den = abs(dz) - e1;
      if (!(den > 0 && den < REPT_FIN)) return null;
      const r = 3 * (abs(pz) + e) / den * (1 + REPT_ROUND * U), g = den / (abs(pz) + e) * (1 - REPT_ROUND * U);
      if (!(r >= 0 && r < REPT_FIN && g >= 0 && g < REPT_FIN)) return null;
      rho.push(r); G.push(g);
    }
    const dz = (i, j) => abs(sub(z[i], z[j])) * (1 - REPT_ROUND * U);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (!(dz(i, j) > rho[i] + rho[j])) return null;
    // the radii refined, each disc holding exactly one root r_i (the discs are disjoint): 1 / (z_i - r_i) = p'/p(z_i) - sum_(k != i) 1 / (z_i - r_k),
    // where |p'/p(z_i)| >= G_i (the true p's |p'| >= |p'(z_i)| - e', |p| <= |p(z_i)| + e) and |z_i - r_k| >= |z_i - z_k| - rho_k > 0
    // (the discs are disjoint), so 1 / |z_i - r_i| >= G_i - sum_(k != i) 1 / (|z_i - z_k| - rho_k); when that is not positive
    // the crude radius stays. Without it the radius is n |p/p'| and the chain error would grow n-fold at every level
    const crude = rho.slice();
    const ref = z.map((_, i) => {
      let S = 0;
      for (let k = 0; k < n; k++) if (k !== i) S += 1 / (dz(i, k) - rho[k]);
      const g = G[i] - S * (1 + REPT_ROUND * U);
      return g > 0 && g < REPT_FIN ? Math.min(rho[i], 1 / g * (1 + REPT_ROUND * U)) : rho[i];
    });
    for (let i = 0; i < n; i++) rho[i] = ref[i];
    /** @type {any} */ (rho).crude = crude;
    // Vieta: z1 + z2 + z3 = -a1/a0, z1 z2 z3 = -a3/a0 (high-first), within the discs and the coefficients' slack
    const a0 = abs(a[0]), zm = z.map(abs), b = div(a[1], a[0]), d = div(a[3], a[0]);
    const sum = add(add(z[0], z[1]), z[2]), prod = mul(mul(z[0], z[1]), z[2]);
    const sumTol = rho[0] + rho[1] + rho[2] + (wk[1] + abs(b) * wk[0]) / a0 + REPT_VIETA * U * (zm[0] + zm[1] + zm[2] + abs(b));
    const pm = zm[0] * zm[1] * zm[2];
    const prodTol = (zm[0] + rho[0]) * (zm[1] + rho[1]) * (zm[2] + rho[2]) - pm + (wk[3] + abs(d) * wk[0]) / a0 + REPT_VIETA * U * (pm + abs(d));
    if (!(sumTol < REPT_FIN && prodTol < REPT_FIN) || !(abs(add(sum, b)) <= sumTol) || !(abs(add(prod, d)) <= prodTol)) return null;
    return rho;
  }
  // one node: the certified roots of p_v with their radii and du/dv = 1 / R'(u) = Q^2 / (P'Q - PQ'), or null
  function reptNode(P, Q, v, dv, sg) {
    const a = reptCoef(P, Q, v), z = reptSolve(a, sg), rho = reptCert(P, Q, v, dv, a, z);
    if (!rho) return null;
    return { z, rho, d: z.map((u) => { const [pu, dp] = reptEval(P, u), [qu, dq] = reptEval(Q, u); return div(mul(qu, qu), sub(mul(dp, qu), mul(pu, dq))); }) };
  }
  // ---- the forward enclosure E_r of N^r(B), B the region's box (r = 0 .. n), by disc arithmetic ----
  // A disc is [re, im, r] (centre, radius). Every operation pads its radius outward by ENCL_EPS times the size of the
  // numbers it rounds: one float64 operation errs by at most 2^-52 of its operands' sizes (a complex product by
  // 2 sqrt 2 of |a| |b|, a sum by |a| + |b|), so 1e-12 covers each with a factor over 1000 to spare, and the radius
  // itself is rounded up by (1 + ENCL_EPS).
  const ENCL_UP = 1 + ENCL_EPS;
  const mag = (x, y) => Math.sqrt(x * x + y * y);
  // o[i..i+2] = A B, A = (ar, ai, aR), B = (br, bi, bR)
  function dMul(o, i, ar, ai, aR, br, bi, bR) {
    const ma = mag(ar, ai), mb = mag(br, bi);
    o[i] = ar * br - ai * bi; o[i + 1] = ar * bi + ai * br; o[i + 2] = (ma * bR + mb * aR + aR * bR + ENCL_EPS * ma * mb) * ENCL_UP;
  }
  // o[i..i+2] = A + B (sg 1) or A - B (sg -1)
  function dAdd(o, i, ar, ai, aR, br, bi, bR, sg) {
    o[i] = ar + sg * br; o[i + 1] = ai + sg * bi; o[i + 2] = (aR + bR + ENCL_EPS * (mag(ar, ai) + mag(br, bi))) * ENCL_UP;
  }
  // o[i..i+2] = 1 / D(c, r), exact (a Moebius image of a disc avoiding 0): centre conj(c) / (|c|^2 - r^2), radius
  // r / (|c|^2 - r^2); false when |c| <= ENCL_POLE_F r (the disc meets 0, or comes too close for the subtraction to stay
  // accurate)
  function dInv(o, i, cr, ci, r) {
    const m = mag(cr, ci);
    if (!(m > ENCL_POLE_F * r) || !(m > 0)) return false;
    const den = m * m - r * r, xr = cr / den, xi = -ci / den;
    o[i] = xr; o[i + 1] = xi; o[i + 2] = (r / den + ENCL_EPS * mag(xr, xi)) * ENCL_UP;
    return true;
  }
  // Horner on the disc D(c, r): p(D) into o[i..i+2], p'(D) into o[i+3..i+5]; a: high-first (re, im) pairs
  function dHorner(o, i, a, cr, ci, r) {
    let pr = a[0], pi = a[1], pR = 0, dr = 0, di = 0, dR = 0;
    for (let k = 2; k < a.length; k += 2) {
      dMul(o, i, dr, di, dR, cr, ci, r);
      dAdd(o, i, o[i], o[i + 1], o[i + 2], pr, pi, pR, 1);
      dr = o[i]; di = o[i + 1]; dR = o[i + 2];
      dMul(o, i, pr, pi, pR, cr, ci, r);
      dAdd(o, i, o[i], o[i + 1], o[i + 2], a[k], a[k + 1], 0, 1);
      pr = o[i]; pi = o[i + 1]; pR = o[i + 2];
    }
    o[i] = pr; o[i + 1] = pi; o[i + 2] = pR; o[i + 3] = dr; o[i + 4] = di; o[i + 5] = dR;
  }
  // R(D) into o[0..2] by the mean-value form: R(D) is within D(R(c), r (|m| + s)) for R'(D) = (P'Q - PQ') / Q^2 within
  // D(m, s) (R' analytic on the convex D: R(z) - R(c) = (z - c) times an average of R' on the segment, which a disc
  // contains); false when D meets a pole. o: scratch of 24
  function dStep(o, Pa, Qa, cr, ci, r) {
    // R(c): P(c) at 6, Q(c) at 12, 1 / Q(c) at 18, R(c) at 21
    dHorner(o, 6, Pa, cr, ci, 0); dHorner(o, 12, Qa, cr, ci, 0);
    if (!dInv(o, 18, o[12], o[13], o[14])) return false;
    dMul(o, 21, o[6], o[7], o[8], o[18], o[19], o[20]);
    const Rr = o[21], Ri = o[22], RR = o[23];
    // R'(D): P(D), P'(D) at 6..11, Q(D), Q'(D) at 12..17
    dHorner(o, 6, Pa, cr, ci, r); dHorner(o, 12, Qa, cr, ci, r);
    if (!dInv(o, 18, o[12], o[13], o[14])) return false;
    dMul(o, 21, o[18], o[19], o[20], o[18], o[19], o[20]);                   // 1 / Q^2
    dMul(o, 0, o[9], o[10], o[11], o[12], o[13], o[14]);                     // P' Q
    dMul(o, 3, o[6], o[7], o[8], o[15], o[16], o[17]);                       // P Q'
    dAdd(o, 0, o[0], o[1], o[2], o[3], o[4], o[5], -1);
    dMul(o, 0, o[0], o[1], o[2], o[21], o[22], o[23]);
    const ms = mag(o[0], o[1]) + o[2];
    o[0] = Rr; o[1] = Ri; o[2] = (RR + r * ms + ENCL_EPS * mag(Rr, Ri)) * ENCL_UP;
    return true;
  }
  // D(c, rho) through the n steps -> {c, r} enclosing its image, or null (a pole in reach); Inverse.opDisc's REPT case.
  // head ({P, Q}, the op's head, or null): the last of the n steps is the head's map
  function reptDisc(P, Q, n, c, rho, head = null) {
    const flat = (co) => Float64Array.from(co.flatMap((x) => [x.re, x.im])), o = new Float64Array(24);
    const Pa = flat(P), Qa = flat(Q), Ha = head ? flat(head.P) : Pa, Hq = head ? flat(head.Q) : Qa;
    let cr = c.re, ci = c.im, cR = rho;
    for (let r = 0; r < n; r++) {
      const last = r === n - 1;
      if (!dStep(o, last ? Ha : Pa, last ? Hq : Qa, cr, ci, cR) || !(mag(o[0], o[1]) + o[2] < ENCL_R_MAX)) return null;
      cr = o[0]; ci = o[1]; cR = o[2];
    }
    return { c: C(cr, ci), r: cR };
  }
  // ---- the escape radius REPT_ESC_R of R = P/Q, deg P = n >= deg Q + 2 ----
  // f(r) = |p_n| r^n - sum_{k<n} |p_k| r^k - REPT_ESC_GROW r sum_k |q_k| r^k. |P(z)| >= |p_n| |z|^n - sum_{k<n} |p_k| |z|^k
  // and |Q(z)| <= sum_k |q_k| |z|^k, so f(|z|) > 0 gives |P(z)| > REPT_ESC_GROW |z| |Q(z)|: |R(z)| > REPT_ESC_GROW |z|
  // (a zero of Q there is a pole, no finite point). f's coefficients change sign once (the leading one is positive; the
  // others are <= 0, as deg Q + 1 < n), so by Descartes' rule f has exactly one positive root, and f(R) > 0 gives f > 0 on
  // [R, inf): {|z| >= s} maps into {|z| >= REPT_ESC_GROW s} for every s >= R. reptEscF evaluates f with every term
  // rounded against it (ENCL_EPS: the positive term rounded down, the negative ones up); R is found by doubling from 1,
  // then by REPT_ESC_BISECT bisections, and kept only where that evaluation is positive. null when deg P < deg Q + 2
  // (Newton's step: no escape set) or when no R below ENCL_R_MAX passes
  function reptEscF(P, Q, r) {
    const n = P.length - 1;
    let lead = 0, negs = 0;
    for (let k = 0; k <= n; k++) {
      const rk = r ** (n - k), pk = abs(P[k]) * rk, qk = abs(Q[k]) * rk * r;
      if (k === 0) lead = pk; else negs += pk;
      negs += REPT_ESC_GROW * qk;
    }
    return lead * (1 - ENCL_EPS) - negs * (1 + ENCL_EPS);
  }
  function reptEscR(P, Q) {
    const n = P.length - 1, dq = Q.length - 1 - Q.findIndex((q) => !isZero(q));
    if (isZero(P[0]) || (dq <= n && dq > n - 2)) return null;
    let hi = 1;
    while (!(reptEscF(P, Q, hi) > 0)) { hi *= 2; if (!(hi < ENCL_R_MAX)) return null; }
    let lo = hi === 1 ? 0 : hi / 2;
    for (let i = 0; i < REPT_ESC_BISECT; i++) { const m = (lo + hi) / 2; if (reptEscF(P, Q, m) > 0) hi = m; else lo = m; }
    return hi;
  }
  // Inverse's prepare: [E_0 .. E_n] for the region's box b {x0, x1, y0, y1}, each {x0, x1, y0, y1, esc, rad} or null
  // (the whole plane): the points of the box (empty when x0 > x1) and, when esc > 0, of {|z| >= esc}; when rad > 0, only
  // those of them within |z| <= rad (a disc region under a monomial step: disc). The box is cut into
  // ENCL_GRID x ENCL_GRID cells, each pushed through the n steps as its circumscribed disc; a cell whose disc meets a
  // pole (or outgrows ENCL_R_MAX) at some level is cut in four and pushed again, while the cells pushed stay within
  // ENCL_CELLS_MAX. A cell that cannot be cut makes every level from its failure on the whole plane. A cell whose disc
  // D(c, rho) lies in {|z| >= s}, s = (|c| - rho) rounded down and s >= escR (reptEscR), is pushed no further: at every
  // later level r' it lies in {|z| >= s REPT_ESC_GROW^(r' - r)} (each step rounded down, at most ENCL_R_MAX). E_r's box
  // holds every disc pushed to level r and its esc is the least escape bound at r (each cell's discs and escape sets
  // enclose its points' images, and the cells cover b).
  // (cached by P, Q, n, the box, escR and the disc, ENCL_CACHE of them: the enclosure does not depend on the view, and a pan or zoom
  // prepares the shape again)
  const ENCL_CACHE = 8, enclCache = new Map();
  function reptEnclose(P, Q, n, b, escR = null, disc = null) {
    const key = JSON.stringify([P, Q, n, b.x0, b.x1, b.y0, b.y1, escR, disc]);
    const hit = enclCache.get(key);
    if (hit) { enclCache.delete(key); enclCache.set(key, hit); return hit.map((e) => e && Object.assign({}, e)); }
    const E = reptEncloseNew(P, Q, n, b, escR, disc);
    enclCache.set(key, E.map((e) => e && Object.assign({}, e)));
    if (enclCache.size > ENCL_CACHE) enclCache.delete(enclCache.keys().next().value);
    return E;
  }
  // a monomial step k z^d (P's leading term alone over a constant Q): {k: |k| = |p_d / q_0|, d}, else null
  function reptMono(P, Q) {
    const qi0 = Q.findIndex((q) => !isZero(q));
    if (!(P.slice(1).every(isZero) && qi0 === Q.length - 1)) return null;
    return { k: abs(div(P[0], Q[qi0])), d: P.length - 1 };
  }
  function reptEncloseNew(P, Q, n, b, escR, disc) {
    const E = [Object.assign({ esc: 0 }, b)];
    for (let r = 1; r <= n; r++) E.push({ x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, esc: 0 });
    // the escape bounds of a cell in {|z| >= s} at level r0, at r0 and every later level
    const escape = (s, r0) => {
      for (let r = r0; r <= n; r++, s *= REPT_ESC_GROW * (1 - ENCL_EPS)) {
        if (r === 0) continue;
        const sr = Math.min(s, ENCL_R_MAX);
        E[r].esc = E[r].esc > 0 ? Math.min(E[r].esc, sr) : sr;
      }
    };
    if (![b.x0, b.x1, b.y0, b.y1].every(Number.isFinite)) return E.map(() => null);
    let open = n + 1;                         // levels from here on are the whole plane
    const Pa = Float64Array.from(P.flatMap((c) => [c.re, c.im])), Qa = Float64Array.from(Q.flatMap((c) => [c.re, c.im])), o = new Float64Array(24);
    const mn = reptMono(P, Q), mono = !!mn, monoD = mono ? mn.d : 0, monoK = mono ? mn.k * RAD_UP * RAD_UP : 0;
    const size = Math.abs(b.x0) + Math.abs(b.x1) + Math.abs(b.y0) + Math.abs(b.y1);
    const hx = (b.x1 - b.x0) / ENCL_GRID, hy = (b.y1 - b.y0) / ENCL_GRID, queue = [];
    for (let i = 0; i < ENCL_GRID; i++) for (let j = 0; j < ENCL_GRID; j++) queue.push([b.x0 + i * hx, b.y0 + j * hy, hx, hy]);
    let pushed = 0;
    for (let qi = 0; qi < queue.length; qi++) {
      const [x, y, w, h] = queue[qi];
      pushed++;
      let cr = x + w / 2, ci = y + h / 2, cR = (Math.hypot(w, h) / 2 + ENCL_EPS * size) * ENCL_UP, fail = 0;
      const discs = [];
      let esc = -1;
      for (let r = 0; r < open; r++) {
        const s = (mag(cr, ci) - cR) * (1 - ENCL_EPS);
        if (escR != null && s >= escR) { esc = r; escape(s, r); if (r > 0) discs.length -= 4; break; }
        if (r + 1 >= open) break;
        if (!dStep(o, Pa, Qa, cr, ci, cR) || !(mag(o[0], o[1]) + o[2] < ENCL_R_MAX)) { fail = r + 1; break; }
        cr = o[0]; ci = o[1]; cR = o[2];
        discs.push(cr - cR, cr + cR, ci - cR, ci + cR);
      }
      if (esc >= 0) fail = 0;
      if (fail && pushed + queue.length - qi - 1 + 4 <= ENCL_CELLS_MAX) {
        const w2 = w / 2, h2 = h / 2;
        queue.push([x, y, w2, h2], [x + w2, y, w2, h2], [x, y + h2, w2, h2], [x + w2, y + h2, w2, h2]);
        continue;
      }
      if (fail) open = Math.min(open, fail);
      for (let k = 0; 4 * k < discs.length; k++) {
        const e = E[k + 1];
        e.x0 = Math.min(e.x0, discs[4 * k]); e.x1 = Math.max(e.x1, discs[4 * k + 1]);
        e.y0 = Math.min(e.y0, discs[4 * k + 2]); e.y1 = Math.max(e.y1, discs[4 * k + 3]);
      }
    }
    // (a monomial step k z^d and a disc region D(c, rho): its image after r steps lies in |z| <= R_r, R_0 = |c| + rho
    // and R_{r+1} = |k| R_r^d, each rounded up: E_r's rad, its box clipped to [-R_r, R_r]^2, and a level the box's cells
    // could not reach is that square alone)
    if (mono && disc && disc.r >= 0) {
      // (each float64 product, sum and square root rounded up by RAD_UP, several ulps: R_r's error stays near d^r ulps,
      // where ENCL_UP's would reach 0.01 at 20 copies)
      let R = (mag(disc.c[0], disc.c[1]) * RAD_UP + disc.r) * RAD_UP, upto = 0;
      for (let r = 1; r <= n; r++) {
        let p = monoK;
        for (let k = 0; k < monoD; k++) p = p * R * RAD_UP;
        R = p;
        if (!(R < ENCL_R_MAX)) break;
        // (past the cells' failure the level is the disc's bound alone, with no escape bound)
        if (r >= open) E[r] = { x0: -R, x1: R, y0: -R, y1: R, esc: 0, rad: R };
        else { const e = E[r]; e.x0 = Math.max(e.x0, -R); e.x1 = Math.min(e.x1, R); e.y0 = Math.max(e.y0, -R); e.y1 = Math.min(e.y1, R); e.rad = R; }
        upto = r + 1;
      }
      if (upto > open) open = upto;
    }
    return E.map((e, r) => (r >= open ? null : e));
  }
  return { REPT_DEG, REPEAT_COPIES_MAX, REPEAT_NODES_MAX, REPT_TILE_SOLVES, REPT_FAST_NODES, REPT_U, REPT_GAMMA,
    REPT_FORM, REPT_ROUND, REPT_FIN, REPT_VIETA, REPT_POL, REPT_AA_TOL, REPT_AA_REACH, REPT_ESC_GROW, padTo, reptEval,
    reptSolve, reptCutSign, reptCuts, reptCert, reptNode, reptDisc, reptEscF, reptEscR, reptEnclose, reptMono };
})();
import { CX } from './cx.js';
export { InvRept };
