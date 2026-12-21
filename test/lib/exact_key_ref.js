// The exact sheet-key reference of a pixel (#3842, #3885): the preimages of its point w under a chain of a polynomial
// then a Möbius step, found in float64 (Durand-Kerner), each one's sheet key as the GPU's preKeyS steps it (stepped s,
// tie order), and which sheet is in front: the smallest stepped key, then the tie order. A frame's sheet at the pixel
// (its source readback, or a mesh's interpolated source point) is judged against it. As plain functions (test/
// t_exact_key_ref.js runs them in node) and as the page script SCRIPT, which defines them in a page (window.__xkr).
// An expression for eval that makes them from src: `const { preimages, key, front, nearest, SCRIPT } =
// eval(fs.readFileSync(path.join(ROOT, 'test', 'lib', 'exact_key_ref.js'), 'utf8'))({ glsl: fs.readFileSync(path.join(
// ROOT, 'src', 'gl', '01-state-glsl-2d.js'), 'utf8'), Inverse })`: glsl, the shader source preKeyS's constants are read
// from (KEY_STEPS, KEY_DMAX, KEY_SMAX in its const float declaration: it throws where one is missing); Inverse, src/inverse.js's (node's require), for
// key in node (null: none, as a suite that runs only SCRIPT passes; SCRIPT takes the page's own Inverse).
// preimages runs its own Durand-Kerner, not CX.polyRoots: CX.polyRoots takes no seed, and a row's pixels seeded from
// their neighbour keep their roots in one order.
// - preimages(F, wr, wi, seed): the n roots of P(z) = p, P = F.poly (coefficients, highest degree first, complex
//   [re, im] pairs or reals) and p = M^-1(w), M = F.mobius ({a, b, c, d}, complex [re, im]; null: none, p = w), as a
//   flat [re0, im0, re1, im1, ...]; seed: a previous pixel's roots to start from (a row's neighbour), else a circle
//   of the roots' modulus bound. null where p is not finite (w is M's pole);
// - key(x, y, K): the sheet key of source point x + iy under the key K = {win: {x0, y0, x1, y1} (the key window: its
//   centre c), R, rs, sing: [[x, y, weight], ...], per: [x, y] or null} (__cmwSvKey's shape) as preKeyS steps it: D is
//   Inverse.sheetKey's (src/inverse.js, in float64: the window term log2(1 + |z - c| / R), each point's weight times
//   InvPatterns.keyRamp of log2(rs / |z - p|), |z - p| taken modulo the period), s = KEY_STEPS ln(1 + min(D,
//   KEY_DMAX)) with preKeyS's constants read from src/gl/01-state-glsl-2d.js; -> {s, step: floor(s + 1/2), tie (in
//   [0, 0.999), smaller in front: preKeyS's), err}. err: the largest error, in units of s, that float32 can make in s
//   at that point: |z - c| and each |z - p| to F32_REL relative (the point's two coordinates rounded, a difference and
//   a length, F32_REL = 4 ulps), carried through dD/d|z - c| = 1 / (ln 2 (R + |z - c|)) and dD/d|z - p| = w / (ln 2
//   |z - p|) (the ramp's slope at most 1), then ds/dD = KEY_STEPS / (1 + D), and the two logs' own rounding (one ulp
//   each of D and of s);
// - front(zs, K, opt): the sheet in front among the preimages zs -> {i, second, ambiguous}: i the smallest stepped key,
//   then the smaller tie order; second the next one; ambiguous when float32's error could change which is in front: the
//   two sheets' steps within their err could meet (the steps' ranges overlap), unless they are the one same step with
//   tie orders farther apart than the depth can order them. A stand-in orders one step's sheets by preKeyDepth, (step +
//   tie) / (KEY_SMAX + 1) in the 24-bit depth buffer: tie orders nearer than its level, (KEY_SMAX + 1) 2^-24 (about
//   1/31 of a step), plus float32's ulp of step + tie, are ordered by neither (TIE_DEPTH). opt.resolve: the rotation
//   resolve's frame (GLR.carryResolve), which orders a step's tied sheets by the tie order alone at the depth's full
//   resolution (TIE_RESOLVE, two of its levels). An ambiguous pixel is no frame's error: a suite leaves it out of its
//   counts;
// - nearest(zs, x, y): the preimage nearest source point x + iy -> [index, distance, the next one's distance].
(({ glsl, Inverse }) => {
  const num = (k) => { const m = new RegExp(`const float [^;]*\\b${k} = ([0-9.]+)`).exec(glsl); if (!m) throw new Error(`exact_key_ref: ${k} not found in 01-state-glsl-2d.js`); return +m[1]; };
  const KEY_STEPS = num('KEY_STEPS'), KEY_DMAX = num('KEY_DMAX'), KEY_SMAX = num('KEY_SMAX'), F32_ULP = 2 ** -23, F32_REL = 4 * 2 ** -24;
  const TIE_DEPTH = (KEY_SMAX + 1) * 2 ** -24, TIE_RESOLVE = 2 * 2 ** -24;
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
  // (K as Inverse.sheetKey's prep: win, R, rs, sing as points {re, im, w}, per as {re, im} or null)
  const prepOf = (K) => ({ win: K.win, R: K.R, rs: K.rs, sing: (K.sing || []).map(([re, im, w]) => ({ re, im, w })), per: K.per ? { re: K.per[0], im: K.per[1] } : null });
  function key(x, y, K) {
    const cx0 = (K.win.x0 + K.win.x1) / 2, cy0 = (K.win.y0 + K.win.y1) / 2, dz = Math.hypot(x - cx0, y - cy0);
    const D = Inverse.sheetKey(prepOf(K), { re: x, im: y });
    let dD = dz * F32_REL / (Math.LN2 * (K.R + dz));
    for (const p of K.sing || []) dD += Math.abs(p[2]) * F32_REL / Math.LN2;
    const Dc = Math.min(D, KEY_DMAX), s = Math.log(1 + Dc) * KEY_STEPS;
    const err = KEY_STEPS * (dD + Dc * F32_ULP) / (1 + Dc) + s * F32_ULP;
    const tx = Math.atan((x - cx0) / K.R) / Math.PI + 0.5, ty = Math.atan((y - cy0) / K.R) / Math.PI + 0.5;
    return { s, step: Math.floor(s + 0.5), tie: 0.999 * (1 - (ty + 1e-3 * tx) / 1.001), err };
  }
  function front(zs, K, opt) {
    const ks = [];
    for (let k = 0; k < zs.length / 2; k++) ks.push(key(zs[2 * k], zs[2 * k + 1], K));
    const ord = ks.map((_, i) => i).sort((a, b) => ks[a].step - ks[b].step || ks[a].tie - ks[b].tie);
    const i = ord[0], j = ord[1], a = ks[i], b = ks[j];
    if (j === undefined) return { i, second: -1, ambiguous: false, keys: ks };
    const lo = (q) => Math.floor(q.s - q.err + 0.5), hi = (q) => Math.floor(q.s + q.err + 0.5);
    const meet = lo(b) <= hi(a);
    const oneStep = lo(a) === hi(a) && lo(b) === hi(b) && a.step === b.step;
    // (the tie orders' margin: the depth's level and float32's ulp of step + tie, or the resolve's two levels)
    const eps = opt && opt.resolve ? TIE_RESOLVE : TIE_DEPTH + 2 ** (Math.floor(Math.log2(Math.max(1, a.step + 1))) - 23);
    const ambiguous = meet && !(oneStep && Math.abs(a.tie - b.tie) > eps);
    return { i, second: j, ambiguous, keys: ks };
  }
  function nearest(zs, x, y) {
    let i = -1, d = Infinity, d2 = Infinity;
    for (let k = 0; k < zs.length / 2; k++) { const q = Math.hypot(zs[2 * k] - x, zs[2 * k + 1] - y); if (q < d) { d2 = d; d = q; i = k; } else if (q < d2) d2 = q; }
    return [i, d, d2];
  }
  const SCRIPT = `(() => { const KEY_STEPS = ${KEY_STEPS}, KEY_DMAX = ${KEY_DMAX}, KEY_SMAX = ${KEY_SMAX}, F32_ULP = ${F32_ULP}, F32_REL = ${F32_REL}, TIE_DEPTH = ${TIE_DEPTH}, TIE_RESOLVE = ${TIE_RESOLVE};
  const Inverse = window.Inverse, cx = ${cx}, prepOf = ${prepOf};
  ${preimages}\n${key}\n${front}\n${nearest}
  window.__xkr = { preimages, key, front, nearest }; })();`;
  return { preimages, key, front, nearest, SCRIPT, KEY_STEPS, KEY_DMAX, KEY_SMAX, F32_REL, TIE_DEPTH, TIE_RESOLVE };
})
