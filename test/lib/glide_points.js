// The exact points of a glide frame of z^(1/n) (branch k 0) then sin or exp, and a kept frame graded against them:
// steps_glide_sector_alone_cmd.js's and steps_glide_far_rounding_cmd.js's truth. An expression for eval in a suite, which
// supplies ev, fs and DIR: `const { grade } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'glide_points.js'), 'utf8'))`.
// The glide through f at t = x - 1: w = sin(t q) / t on q = z^(1/n), its points q = (a + 2 pi k) / t and (pi - a + 2 pi k) / t,
// a = arcsin(t w); w = (e^(t q) - 1) / t + t, its points q = (L + 2 pi i k) / t, L = log(t (w - t) + 1). A point counts with
// |k| <= o.K_MAX and q in the root's principal sector, |arg q| < pi / n. The truth is exact, and a sample pixel (every o.STEP
// px, w at the centre of the device pixel read) counts when its points decide it by more than o.MARGIN px: each point's
// distance from the sector's sides and, Inside, its level in the disc, both through the pixel's footprint (|dw/dq| =
// |cos t q| for sin, |e^(t q)| for exp).
// - grade(tag, sc, inside, ridge, o): the kept frame tag (held_frames' grab) of scene sc ([name, n, f ('sin' or 'exp'), the
//   disc on plane 2 { c, r }]) at the glide's record's place, inside: the disc's points, else every point's -> { path, u,
//   N (the decided pixels), inN, outN, miss (in, the paper: o.PAPER or lighter in every channel), extra (out, not the
//   paper), gaps, ex (up to 3 missed pixels), exX (up to 3 extra pixels) }; ridge: the column at Re w = 0's gaps, a pixel
//   lighter than both its neighbours o.RIDGE_DX px away by more than o.RIDGE levels (o.RIDGE and o.RIDGE_DX then needed);
//   o.vs: another kept frame (of the same size), and then also diff (the sample pixels where the two differ in a channel)
//   and offEdge (those of them decided by more than o.MARGIN px, not by a boundary's or a side's pixels, that this frame
//   has wrong: missed or extra), with exD (up to 3)
(() => {
  const grade = (tag, sc, inside, ridge = false, o) => ev(`(() => {
  const C = (re, im) => ({ re, im }), add = (a, b) => C(a.re + b.re, a.im + b.im), ab = (z) => Math.hypot(z.re, z.im);
  const mul = (a, b) => C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
  const sqrt = (z) => {
    const m = ab(z), r = Math.sqrt((m + z.re) / 2), i = Math.sqrt(Math.max(0, (m - z.re) / 2));
    return C(r, z.im < 0 ? -i : i);
  };
  const log = (z) => C(Math.log(ab(z)), Math.atan2(z.im, z.re));
  const exp = (z) => C(Math.exp(z.re) * Math.cos(z.im), Math.exp(z.re) * Math.sin(z.im));
  // (arcsin z = -i log(i z + sqrt(1 - z^2)))
  const asin = (z) => {
    const l = log(add(mul(C(0, 1), z), sqrt(C(1 - z.re * z.re + z.im * z.im, -2 * z.re * z.im))));
    return C(l.im, -l.re);
  };
  const sin = (z) => C(Math.sin(z.re) * Math.cosh(z.im), Math.cos(z.re) * Math.sinh(z.im));
  const cos = (z) => C(Math.cos(z.re) * Math.cosh(z.im), -Math.sin(z.re) * Math.sinh(z.im));
  const n = ${sc[1]}, isSin = ${sc[2] === 'sin'}, D = ${JSON.stringify(sc[3])};
  const rec = __cmwSteps().glide, v = rec.view, t = rec.u, c = document.getElementById('canvasL'), W = c.width, dpr = W / rec.w;
  const d = window.__heldPx[${JSON.stringify(tag)}], P = ${o.PAPER}, mg = ${o.MARGIN} / v.s;
  const at = (px, py) => 4 * (Math.round(py * dpr) * W + Math.round(px * dpr));
  const paper = (px, py) => { const i = at(px, py); return d[i] > P && d[i + 1] > P && d[i + 2] > P; };
  const light = (px, py) => { const i = at(px, py); return Math.min(d[i], d[i + 1], d[i + 2]); };
  // (the points over w)
  const points = (w) => {
    const out = [];
    if (isSin) {
      const a = asin(C(t * w.re, t * w.im));
      for (let k = -${o.K_MAX}; k <= ${o.K_MAX}; k++) {
        for (const b of [a, C(Math.PI - a.re, -a.im)]) out.push(C((b.re + 2 * Math.PI * k) / t, b.im / t));
      }
    } else {
      const L = log(C(t * (w.re - t) + 1, t * w.im));
      for (let k = -${o.K_MAX}; k <= ${o.K_MAX}; k++) out.push(C(L.re / t, (L.im + 2 * Math.PI * k) / t));
    }
    return out;
  };
  let N = 0, inN = 0, outN = 0, miss = 0, extra = 0, gaps = 0, diff = 0, offEdge = 0; const ex = [], exX = [], exD = [];
  const e2 = ${o.vs ? `window.__heldPx[${JSON.stringify(o.vs)}]` : 'null'};
  for (let py = 4; py < rec.h - 4; py += ${o.STEP}) for (let px = 4; px < rec.w - 4; px += ${o.STEP}) {
    // (w at the centre of the device pixel read)
    const sx = (Math.round(px * dpr) + 0.5) / dpr, sy = (Math.round(py * dpr) + 0.5) / dpr;
    const w = C(v.cx + (sx - rec.w / 2) / v.s, v.cy - (sy - rec.h / 2) / v.s);
    let state = 'out';
    for (const q of points(w)) {
      // (in w's units: the point's distance from the sector's sides, and Inside its level in the disc, f(q) on plane 2)
      const tq = C(t * q.re, t * q.im), dw = isSin ? ab(cos(tq)) : ab(exp(tq));
      const m = Math.PI / n - Math.abs(Math.atan2(q.im, q.re));
      let e = ab(q) * Math.sin(Math.max(-Math.PI / 2, Math.min(Math.PI / 2, m))) * dw;
      if (${inside}) {
        const f = isSin ? sin(q) : exp(q), df = isSin ? ab(cos(q)) : ab(exp(q));
        e = Math.min(e, (D.r - Math.hypot(f.re - D.c[0], f.im - D.c[1])) * dw / Math.max(1e-300, df));
      }
      if (e > mg) { state = 'in'; break; }
      if (e > -mg) state = 'edge';
    }
    N++;
    if (e2) {
      const i = at(px, py);
      const wrong = state === 'in' ? paper(px, py) : state === 'out' && !paper(px, py);
      if (d[i] !== e2[i] || d[i + 1] !== e2[i + 1] || d[i + 2] !== e2[i + 2]) { diff++; if (wrong) { offEdge++; if (exD.length < 3) exD.push([px, py, state]); } }
    }
    if (state === 'in') { inN++; if (paper(px, py)) { miss++; if (ex.length < 3) ex.push([px, py]); } }
    else if (state === 'out') { outN++; if (!paper(px, py)) { extra++; if (exX.length < 3) exX.push([px, py]); } }
  }
  if (${ridge}) {
    const x0 = Math.round(rec.w / 2 - v.cx * v.s);
    for (let py = 4; py < rec.h - 4; py++) {
      const m = light(x0, py), l = light(x0 - ${o.RIDGE_DX}, py), r = light(x0 + ${o.RIDGE_DX}, py);
      if (m > l + ${o.RIDGE} && m > r + ${o.RIDGE}) gaps++;
    }
  }
  return { path: rec.path, u: t, N, inN, outN, miss, extra, gaps, ex, exX, diff, offEdge, exD };
})()`, 600000);
  return { grade };
})()
