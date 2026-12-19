// The exact sheet-key reference of a pixel (#3842, #3885): the preimages of its point w under a chain of a polynomial
// then a Möbius step, found in float64 (Durand-Kerner), each one's sheet key as the GPU's preKeyS steps it (stepped s,
// tie order), and which sheet is in front: the smallest stepped key, then the tie order. A frame's sheet at the pixel
// (its source readback, or a mesh's interpolated source point) is judged against it. As plain functions (test/
// t_exact_key_ref.js runs them in node) and as the page script SCRIPT, which defines them in a page (window.__xkr).
// An expression for eval, as pixel_diff.js is: `const { preimages, key, front, nearest, SCRIPT } = eval(fs.readFileSync(
// path.join(DIR, '..', 'lib', 'exact_key_ref.js'), 'utf8'))`.
// - preimages(F, wr, wi, seed): the n roots of P(z) = p, P = F.poly (coefficients, highest degree first, complex
//   [re, im] pairs or reals) and p = M^-1(w), M = F.mobius ({a, b, c, d}, complex [re, im]; null: none, p = w), as a
//   flat [re0, im0, re1, im1, ...]; seed: a previous pixel's roots to start from (a row's neighbour), else a circle
//   of the roots' modulus bound. null where p is not finite (w is M's pole);
// - key(x, y, K): the sheet key of source point x + iy under the key K = {c: [x, y] (the key window's centre), R, rs,
//   sing: [[x, y, weight], ...], per: [x, y] or null} (__cmwSvKey's: c the centre of its win, R, rs, sing, per), as
//   preKeyS forms it in float32 on the GPU: D = log2(1 + |z - c| / R) + the sum of each singular point's weight times
//   keyRamp(log2(rs / |z - p|)) (|z - p| taken modulo the period), s = KEY_STEPS ln(1 + min(D, KEY_DMAX)); -> {s,
//   step: floor(s + 1/2), tie (in [0, 0.999), smaller in front), err}. err: the largest error, in units of s, that
//   float32 can make in s at that point: |z - c| and each |z - p| to F32_REL relative (the point's two coordinates
//   rounded, a difference and a length, F32_REL = 4 ulps), carried through dD/d|z - c| = 1 / (ln 2 (R + |z - c|)) and
//   dD/d|z - p| = w / (ln 2 |z - p|) (the ramp's slope at most 1), then ds/dD = KEY_STEPS / (1 + D), and the two logs'
//   own rounding (one ulp each of D and of s);
// - front(zs, K): the sheet in front among the preimages zs -> {i, second, ambiguous}: i the smallest stepped key,
//   then the smaller tie order; second the next one; ambiguous when float32's error could change which is in front:
//   the two sheets' steps within their err could meet (the steps' ranges overlap, and are not the one same step with
//   tie orders more than TIE_EPS apart). An ambiguous pixel is no frame's error: a suite leaves it out of its counts;
// - nearest(zs, x, y): the preimage nearest source point x + iy -> [index, distance, the next one's distance].
(() => {
  const KEY_STEPS = 131072, KEY_DMAX = 63, KEY_RAMP_H = 0.125, F32_ULP = 2 ** -23, F32_REL = 4 * 2 ** -24, TIE_EPS = 1e-6;
  const cx = (v) => (Array.isArray(v) ? v : [v, 0]);
  function preimages(F, wr, wi, seed) {
    let pr = wr, pi = wi;
    if (F.mobius) {
      // p = (d w - b) / (a - c w)
      const [ar, ai] = cx(F.mobius.a), [br, bi] = cx(F.mobius.b), [cr, ci] = cx(F.mobius.c), [dr, di] = cx(F.mobius.d);
      const nr = dr * wr - di * wi - br, ni = dr * wi + di * wr - bi, er = ar - (cr * wr - ci * wi), ei = ai - (cr * wi + ci * wr);
      const q = er * er + ei * ei;
      if (!(q > 0)) return null;
      pr = (nr * er + ni * ei) / q; pi = (ni * er - nr * ei) / q;
    }
    if (!Number.isFinite(pr) || !Number.isFinite(pi)) return null;
    // the monic polynomial P(z) - p
    const co = F.poly.map(cx), n = co.length - 1, [lr, li] = co[0], lq = lr * lr + li * li;
    const m = co.map(([r, i]) => [(r * lr + i * li) / lq, (i * lr - r * li) / lq]);
    { const qr = (pr * lr + pi * li) / lq, qi = (pi * lr - pr * li) / lq; m[n] = [m[n][0] - qr, m[n][1] - qi]; }
    let r = seed && seed.length === 2 * n ? seed.slice() : null;
    if (!r) {
      let b = 0; for (let k = 1; k <= n; k++) b = Math.max(b, Math.hypot(m[k][0], m[k][1]) ** (1 / k));
      r = []; for (let k = 0; k < n; k++) { const a = 0.4 + 2 * Math.PI * k / n; r.push(2 * b * Math.cos(a), 2 * b * Math.sin(a)); }
    }
    for (let it = 0; it < 200; it++) {
      let moved = 0;
      for (let k = 0; k < n; k++) {
        const x = r[2 * k], y = r[2 * k + 1];
        let fr = 1, fi = 0;   // Horner
        for (let j = 1; j <= n; j++) { const t = fr * x - fi * y + m[j][0]; fi = fr * y + fi * x + m[j][1]; fr = t; }
        let dr = 1, di = 0;
        for (let j = 0; j < n; j++) if (j !== k) { const ar = x - r[2 * j], ai = y - r[2 * j + 1], t = dr * ar - di * ai; di = dr * ai + di * ar; dr = t; }
        const den = dr * dr + di * di;
        if (!(den > 0)) continue;
        const qr = (fr * dr + fi * di) / den, qi = (fi * dr - fr * di) / den;
        r[2 * k] = x - qr; r[2 * k + 1] = y - qi;
        moved = Math.max(moved, Math.hypot(qr, qi) / (1 + Math.hypot(x, y)));
      }
      if (moved < 1e-15) break;
    }
    return r;
  }
  const keyRamp = (t) => (t >= KEY_RAMP_H ? t : t <= -KEY_RAMP_H ? 0 : (t + KEY_RAMP_H) * (t + KEY_RAMP_H) / (4 * KEY_RAMP_H));
  function key(x, y, K) {
    const c = K.c, dz = Math.hypot(x - c[0], y - c[1]);
    let D = Math.log2(1 + dz / K.R), dD = dz * F32_REL / (Math.LN2 * (K.R + dz));
    const per = K.per, tt = per ? per[0] * per[0] + per[1] * per[1] : 0;
    for (const [px, py, w] of K.sing || []) {
      let ex = x - px, ey = y - py;
      if (tt > 0) { const k = Math.floor((ex * per[0] + ey * per[1]) / tt + 0.5); ex -= k * per[0]; ey -= k * per[1]; }
      const d = Math.max(Math.hypot(ex, ey), 1e-30);
      D += w * keyRamp(Math.log2(K.rs / d));
      dD += Math.abs(w) * F32_REL / Math.LN2;
    }
    const Dc = Math.min(D, KEY_DMAX), s = Math.log(1 + Dc) * KEY_STEPS;
    const err = KEY_STEPS * (dD + Dc * F32_ULP) / (1 + Dc) + s * F32_ULP;
    const tx = Math.atan((x - c[0]) / K.R) / Math.PI + 0.5, ty = Math.atan((y - c[1]) / K.R) / Math.PI + 0.5;
    return { s, step: Math.floor(s + 0.5), tie: 0.999 * (1 - (ty + 1e-3 * tx) / 1.001), err };
  }
  function front(zs, K) {
    const ks = [];
    for (let k = 0; k < zs.length / 2; k++) ks.push(key(zs[2 * k], zs[2 * k + 1], K));
    const ord = ks.map((_, i) => i).sort((a, b) => ks[a].step - ks[b].step || ks[a].tie - ks[b].tie);
    const i = ord[0], j = ord[1], a = ks[i], b = ks[j];
    if (j === undefined) return { i, second: -1, ambiguous: false, keys: ks };
    const lo = (q) => Math.floor(q.s - q.err + 0.5), hi = (q) => Math.floor(q.s + q.err + 0.5);
    const meet = lo(b) <= hi(a);
    const oneStep = lo(a) === hi(a) && lo(b) === hi(b) && a.step === b.step;
    const ambiguous = meet && !(oneStep && Math.abs(a.tie - b.tie) > TIE_EPS);
    return { i, second: j, ambiguous, keys: ks };
  }
  function nearest(zs, x, y) {
    let i = -1, d = Infinity, d2 = Infinity;
    for (let k = 0; k < zs.length / 2; k++) { const q = Math.hypot(zs[2 * k] - x, zs[2 * k + 1] - y); if (q < d) { d2 = d; d = q; i = k; } else if (q < d2) d2 = q; }
    return [i, d, d2];
  }
  const SCRIPT = `(() => { const KEY_STEPS = ${KEY_STEPS}, KEY_DMAX = ${KEY_DMAX}, KEY_RAMP_H = ${KEY_RAMP_H}, F32_ULP = 2 ** -23, F32_REL = 4 * 2 ** -24, TIE_EPS = ${TIE_EPS};
  const cx = ${cx};
  const keyRamp = ${keyRamp};
  ${preimages}\n${key}\n${front}\n${nearest}
  window.__xkr = { preimages, key, front, nearest }; })();`;
  return { preimages, key, front, nearest, keyRamp, SCRIPT, KEY_STEPS, F32_REL };
})()
