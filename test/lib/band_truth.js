// The band (a shape's line) of a glide frame of z^(1/n) (branch o.copy, cut o.cut degrees) then sin or exp, graded against
// the float64 members (#3745): steps_glide_far_rounding_cmd.js's and steps_glide_sector_band_cmd.js's truth for the band. An
// expression for eval in a suite, which supplies ev, fs and DIR:
// `const B = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'band_truth.js'), 'utf8'))`.
// The members, by the same formulas as glide_points.js's (computed here per member, with the level, the side distance and
// the floor that glide_points.js does not keep): w = sin(t q) / t, q = (a + 2 pi k) / t and (pi - a + 2 pi k) / t, a =
// arcsin(t w); w = (e^(t q) - 1) / t + t, q = (L + 2 pi i k) / t, L = log(t (w - t) + 1); |k| <= o.K_MAX; the copy's sector,
// arg q in ((cut - 360 + 360 copy) / n, (cut + 360 copy) / n] degrees. At a device pixel's centre each member q has, in
// device px, its level l (the disc's boundary through f(q): (r - |f(q) - c|) |dw/dq| / |f'(q)|, positive inside, |dw/dq| =
// |cos t q| for sin, |e^(t q)| for exp) and its side distance s (|q| sin(pi / n - |arg q - the sector's middle|), clamped to
// a quarter turn, times |dw/dq|, positive in the sector). The band is D, the sum over the channels of the difference between
// the frame with the disc's colour white and with it black (the line takes the disc's colour, the casing and the colour
// beneath do not), on where D > o.D_ON. The truth is the union's boundary (#3733): a member's curve where another member
// in its sector (s > 1) holds the pixel deeper than the band's reach R (the shader's ixReach: half the wider of the line
// and its casing, __cmwStroke's, plus 0.5, in device px) plus o.TOL is interior, drawn without a band; where every member
// within its sector by more than -1 px is less than R - o.TOL deep it is expected; between them, don't-care. Along rows
// and columns every o.STEP device px:
// - (i) the band's centre, at the expected curves: where a member's l changes sign between two pixels (|l| changing by under 1.5 px a pixel, so
//   one member's continuous curve; |dl| at least 0.7, the line more across the scan than along it) the crossing x*,
//   members whose crossings lie within 0.1 px of each other one curve (a glide at t = 1/N puts every k's on one). A curve
//   in the sector by more than o.WIN + 1 px, with no other curve within 2 o.WIN px on the scan: the run of band pixels
//   nearest x* within o.WIN px, its centre the D-weighted mean, off x* by err = |centre - x*| |dl| across the line. Allowed:
//   o.TOL (the pixel's footprint, 1 device px) plus the float32 floor at the member: 4 ulps of the reduced member's terms,
//   2 pi twice and its part across the period (Im q for sin, Re q for exp), times |dw/dq|, in device px. With no run
//   within o.WIN px the curve is missed;
// - (ii) the band's end at a side, at each pixel of the scans and at every pixel within o.STEP px of a grid point (every
//   o.STEP px) with a member within 2 o.STEP px of its curve and of a side: a pixel on a member's curve (|l| <= 0.5 px) in
//   the sector by more than 1 px, expected, is band (D > o.D_ON), else a gap, unless a member on a curve there lies within 1 px of a
//   side (a band's end: onEnd, and endGap those not band, recorded); a band pixel whose every member within o.WIN px (|l|
//   <= o.WIN) is past the side by more than 1 px, with at least one such, is past it; ends, the pixels on a curve within
//   1 px of a side. An interior pixel on a curve in the sector is no band: one that is, inBand. bendDeep: the interior
//   pixels on a curve whose deepest member is more than 2 R deep and bends there, its second difference over the
//   pixel's footprint more than BEND (the shader's IX_BEND) of its first, |f''| |dq| / |f'| (bendMax, the largest).
// grade(tagW, tagK, sc, o): the kept frames tagW (white) and tagK (black) of scene sc ([name, n, f ('sin' or 'exp'), the
// disc on plane 2 { c, r }]) at the glide's record's place, o.cut and o.copy the root's -> { path, u, curves, err (the
// largest err over its allowance), off, miss, ex (up to 4 of them), reach (R), curvesIn (the interior curves of (i)), on
// (the expected pixels on a curve in the sector), onIn (the interior ones), inBand, bendDeep, bendMax, dontCare, gap,
// onPast (the pixels near members past the side only), past, exG (up to 8 gaps and pasts, a gap with the least |s| of its curve's
// members), ends, onEnd, endGap, exE (up to 4 end gaps), at (the places, [x, y] device px, up to 400 of each: off and miss at
// the scan's pixel by the crossing, gap, past, endGap and inBand) }
(() => {
  const grade = (tagW, tagK, sc, o) => ev(`(() => {
  const C = (re, im) => ({ re, im }), add = (a, b) => C(a.re + b.re, a.im + b.im), ab = (z) => Math.hypot(z.re, z.im);
  const mul = (a, b) => C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
  const sqrt = (z) => {
    const m = ab(z), r = Math.sqrt((m + z.re) / 2), i = Math.sqrt(Math.max(0, (m - z.re) / 2));
    return C(r, z.im < 0 ? -i : i);
  };
  const log = (z) => C(Math.log(ab(z)), Math.atan2(z.im, z.re));
  const exp = (z) => C(Math.exp(z.re) * Math.cos(z.im), Math.exp(z.re) * Math.sin(z.im));
  const asin = (z) => {
    const l = log(add(mul(C(0, 1), z), sqrt(C(1 - z.re * z.re + z.im * z.im, -2 * z.re * z.im))));
    return C(l.im, -l.re);
  };
  const sin = (z) => C(Math.sin(z.re) * Math.cosh(z.im), Math.cos(z.re) * Math.sinh(z.im));
  const cos = (z) => C(Math.cos(z.re) * Math.cosh(z.im), -Math.sin(z.re) * Math.sinh(z.im));
  const ulp = (x) => { const a = Math.abs(x); return a ? Math.pow(2, Math.floor(Math.log2(a)) - 23) : 0; };
  const n = ${sc[1]}, isSin = ${sc[2] === 'sin'}, Dc = ${JSON.stringify(sc[3])}, P2 = 2 * Math.PI;
  const mid = (${o.cut ?? 180} * Math.PI / 180 - P2 + P2 * ${o.copy ?? 0}) / n + Math.PI / n;
  const rec = __cmwSteps().glide, v = rec.view, t = rec.u, cv = document.getElementById('canvasL'), W = cv.width, H = cv.height;
  const dpr = W / rec.w, sd = v.s * dpr, A = window.__heldPx[${JSON.stringify(tagW)}], B = window.__heldPx[${JSON.stringify(tagK)}];
  const WIN = ${o.WIN}, TOL = ${o.TOL}, DON = ${o.D_ON}, STEP = ${o.STEP}, EDGE = WIN + 2;
  const Dat = (x, y) => { const j = 4 * (y * W + x); return Math.abs(A[j] - B[j]) + Math.abs(A[j + 1] - B[j + 1]) + Math.abs(A[j + 2] - B[j + 2]); };
  const fl0 = 4 * 2 * ulp(P2), BEND = 0.25;
  const sk = window.__cmwStroke && __cmwStroke('s2', { plane: 2 }), R = sk ? 0.5 * Math.max(sk.width, sk.casing || 0) * dpr + 0.5 : NaN;
  // (the class of the members ms of one or more pixels: 0 expected, 2 interior (a member in its sector deeper than R + TOL),
  // 1 don't-care)
  const cls = (...mss) => {
    let deep = -1e300, loose = -1e300;
    for (const ms of mss) for (const m of ms) {
      if (!Number.isFinite(m.l) || !Number.isFinite(m.s)) continue;
      if (m.s > 1) deep = Math.max(deep, m.l);
      if (m.s > -1) loose = Math.max(loose, m.l);
    }
    return loose < R - TOL ? 0 : deep > R + TOL ? 2 : 1;
  };
  // (each member's l, s and floor at the device pixel (x, y)'s centre, in device px)
  const members = (x, y) => {
    const w = C(v.cx + ((x + 0.5) / dpr - rec.w / 2) / v.s, v.cy - ((y + 0.5) / dpr - rec.h / 2) / v.s), out = [];
    const put = (q) => {
      const tq = C(t * q.re, t * q.im), dw = isSin ? ab(cos(tq)) : ab(exp(tq));
      const f = isSin ? sin(q) : exp(q), df = isSin ? ab(cos(q)) : ab(exp(q));
      let d = Math.atan2(q.im, q.re) - mid; d -= P2 * Math.round(d / P2);
      const m = Math.PI / n - Math.abs(d);
      out.push({ l: (Dc.r - Math.hypot(f.re - Dc.c[0], f.im - Dc.c[1])) * dw / Math.max(1e-300, df) * sd,
        s: ab(q) * Math.sin(Math.max(-Math.PI / 2, Math.min(Math.PI / 2, m))) * dw * sd,
        fl: (fl0 + 4 * ulp(isSin ? q.im : q.re)) * dw * sd,
        b: (isSin ? ab(sin(q)) / Math.max(1e-300, df) : 1) / Math.max(1e-300, dw * sd) });
    };
    if (isSin) {
      const a = asin(C(t * w.re, t * w.im));
      for (let k = -${o.K_MAX}; k <= ${o.K_MAX}; k++) for (const b of [a, C(Math.PI - a.re, -a.im)]) put(C((b.re + P2 * k) / t, b.im / t));
    } else {
      const L = log(C(t * (w.re - t) + 1, t * w.im));
      for (let k = -${o.K_MAX}; k <= ${o.K_MAX}; k++) put(C(L.re / t, (L.im + P2 * k) / t));
    }
    return out;
  };
  const g = { path: rec.path, u: t, reach: R, bendDeep: 0, bendMax: 0, curves: 0, curvesIn: 0, err: 0, off: 0, miss: 0, ex: [], on: 0, onIn: 0, inBand: 0, dontCare: 0, gap: 0, onPast: 0, past: 0, ends: 0, onEnd: 0, endGap: 0, exG: [], exE: [], at: { off: [], miss: [], gap: [], past: [], endGap: [], inBand: [] } };
  const place = (k, x, y) => { if (g.at[k].length < 400) g.at[k].push([x, y]); };
  // (ii) at a pixel, once: on a curve in the sector by more than 1 px, expected and not band (a gap), interior and band
  // (inBand); band with every member near it past the side by more than 1 px (past); ends, the pixels on a curve within 1 px
  // of a side
  const seen = new Uint8Array(W * H);
  const pixII = (x, y, ms, d) => {
    if (seen[y * W + x]) return;
    seen[y * W + x] = 1;
    let onIn = false, nearIn = false, nearPast = false, end = false, sMin = 1e300;
    for (const m of ms) {
      if (!Number.isFinite(m.l) || !Number.isFinite(m.s)) continue;
      if (Math.abs(m.l) <= 0.5 && m.s > 1) onIn = true;
      if (Math.abs(m.l) <= 0.5 && Math.abs(m.s) <= 1) end = true;
      if (Math.abs(m.l) <= 0.5) sMin = Math.min(sMin, Math.abs(m.s));
      if (Math.abs(m.l) <= WIN) { if (m.s >= -1) nearIn = true; else nearPast = true; }
    }
    const c = onIn ? cls(ms) : 0;
    if (onIn && c === 1) g.dontCare++;
    if (onIn && c === 2) {
      g.onIn++;
      if (d > DON) { g.inBand++; place('inBand', x, y); }
      // (the deepest member in its sector, bending past BEND over a pixel's footprint and more than 2 R deep: a real bend)
      let dm = null;
      for (const m of ms) if (Number.isFinite(m.l) && m.s > 1 && (!dm || m.l > dm.l)) dm = m;
      if (dm && dm.l > 2 * R && dm.b > BEND) { g.bendDeep++; g.bendMax = Math.max(g.bendMax, +dm.b.toFixed(3)); }
    }
    if (onIn && !end && c === 0) { g.on++; if (d <= DON) { g.gap++; place('gap', x, y); if (g.exG.length < 4) g.exG.push(['gap', x, y, d, +sMin.toFixed(2)]); } }
    if (onIn && end && c === 0) { g.onEnd++; if (d <= DON) { g.endGap++; place('endGap', x, y); if (g.exE.length < 4) g.exE.push([x, y, d]); } }
    if (nearPast && !nearIn) { g.onPast++; if (d > DON) { g.past++; place('past', x, y); if (g.exG.length < 8) g.exG.push(['past', x, y, d]); } }
    if (end) g.ends++;
  };
  // (one scan: pixel (x0 + i dx, y0 + i dy) for i < len)
  const scan = (x0, y0, dx, dy, len) => {
    const M = [], D = [];
    for (let i = 0; i < len; i++) {
      const x = x0 + i * dx, y = y0 + i * dy, ms = members(x, y), d = Dat(x, y);
      M.push(ms); D.push(d);
      if (i >= EDGE && i < len - EDGE) pixII(x, y, ms, d);
    }
    // (i) the crossings, then the curves
    const cr = [];
    for (let i = 0; i + 1 < len; i++) for (let k = 0; k < M[i].length; k++) {
      const a = M[i][k], b = M[i + 1][k];
      if (!Number.isFinite(a.l) || !Number.isFinite(b.l) || (a.l > 0) === (b.l > 0) || Math.abs(a.l - b.l) >= 1.5) continue;
      const f = a.l / (a.l - b.l);
      cr.push({ x: i + 0.5 + f, dl: Math.abs(a.l - b.l), s: a.s + f * (b.s - a.s), fl: Math.max(a.fl, b.fl) });
    }
    cr.sort((p, q) => p.x - q.x);
    const cu = [];
    for (const c of cr) {
      const last = cu[cu.length - 1];
      if (last && c.x - last.x1 < 0.1) { last.x1 = c.x; last.s = Math.max(last.s, c.s); last.fl = Math.max(last.fl, c.fl); last.dl = Math.min(last.dl, c.dl); last.xs.push(c.x); }
      else cu.push({ x0: c.x, x1: c.x, s: c.s, fl: c.fl, dl: c.dl, xs: [c.x] });
    }
    for (let j = 0; j < cu.length; j++) {
      const c = cu[j], x = c.xs.reduce((p, q) => p + q, 0) / c.xs.length;
      if (c.dl < 0.7 || c.s <= WIN + 1 || x < EDGE || x > len - EDGE) continue;
      if ((j > 0 && x - cu[j - 1].x1 < 2 * WIN) || (j + 1 < cu.length && cu[j + 1].x0 - x < 2 * WIN)) continue;
      // (an interior or a don't-care curve is not graded here; the run of band pixels nearest x within WIN px, its
      // D-weighted centre)
      const p0 = Math.floor(x), k = cls(M[p0], M[Math.min(len - 1, p0 + 1)]);
      if (k === 2) g.curvesIn++;
      if (k !== 0) continue;
      g.curves++;
      let at = -1;
      for (let r = 0; r <= WIN && at < 0; r++) { if (D[p0 + r] > DON) at = p0 + r; else if (D[p0 - r] > DON) at = p0 - r; }
      const px = x0 + p0 * dx, py = y0 + p0 * dy;
      if (at < 0) { g.miss++; place('miss', px, py); if (g.ex.length < 4) g.ex.push(['miss', px, py]); continue; }
      let a = at, b = at;
      while (a - 1 >= 0 && D[a - 1] > DON) a--;
      while (b + 1 < len && D[b + 1] > DON) b++;
      let sw = 0, sx = 0;
      for (let i = a; i <= b; i++) { sw += D[i]; sx += D[i] * (i + 0.5); }
      const err = Math.abs(sx / sw - x) * c.dl, allow = TOL + c.fl;
      g.err = Math.max(g.err, err / allow);
      if (err > allow) { g.off++; place('off', px, py); if (g.ex.length < 4) g.ex.push(['off', px, py, +err.toFixed(2), +allow.toFixed(3), b - a + 1]); }
    }
  };
  for (let y = EDGE; y < H - EDGE; y += STEP) scan(0, y, 1, 0, W);
  for (let x = EDGE; x < W - EDGE; x += STEP) scan(x, 0, 0, 1, H);
  // ((ii) at every pixel within STEP px of a grid point with a member within 2 STEP px of a side and of its curve: where
  // a curve meets a side)
  for (let cy = EDGE; cy < H - EDGE; cy += STEP) for (let cx = EDGE; cx < W - EDGE; cx += STEP) {
    if (!members(cx, cy).some((m) => Math.abs(m.l) <= 2 * STEP && Math.abs(m.s) <= 2 * STEP)) continue;
    for (let y = Math.max(EDGE, cy - STEP); y < Math.min(H - EDGE, cy + STEP); y++) for (let x = Math.max(EDGE, cx - STEP); x < Math.min(W - EDGE, cx + STEP); x++) {
      if (!seen[y * W + x]) pixII(x, y, members(x, y), Dat(x, y));
    }
  }
  g.err = +g.err.toFixed(3);
  return g;
})()`, 600000);
  return { grade };
})()
