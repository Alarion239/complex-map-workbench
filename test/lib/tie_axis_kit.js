// The sheet order's tie band about the real axis, read on the left pane's pixels (steps_tie_cross_cmd.js): what a suite
// that parks a glide over a real map uses. An expression for eval in a suite, which supplies ev:
// `const { count, f64 } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'tie_axis_kit.js'), 'utf8'))`.
// - count(): each column left of the pane's centre whose colours 7 rows above and below the axis row (the canvas's
//   middle row, the view centred on the axis, the pane's colour layer alone, __cmwSteps({ bare: true }), so the grid's
//   axis line does not cover the rows next to it) stand apart (by AXIS_SEP), with a jump between two neighbouring rows
//   of the 13 about the axis (by JUMP: a column whose colour only shades from one side's to the other's holds no sheet
//   change), read over the 11 rows about it as a string of A (the colour above) and B (below): a row on the wrong
//   side's colour (before the column's first crossing, or after it), and every crossing past the first, counts (wrong).
//   A column with any is swapped, k its rows swapped each side for a block mirrored about the axis (rows y0 - 1 - j and
//   y0 + j are mirror images; k counted to 6, the window's edge; 0, odd, for any other shape). Answers { y0, cols,
//   skipped, wrong, swapped, odd, oddCols, wide (columns with k > 2), maxK, ex }, ex EX_COLS of the swapped columns
//   spread over them, with the widest and every odd one;
// - f64(ex, y0, band0): the float64 front in each column of ex over the same 11 rows, as A or B (the side whose front
//   root, at the rows 7 above and 7 below, is nearer): the glide's H solved by Newton from a 24 x 24 grid of seeds over
//   [-0.6, 0.6]^2, steps capped at a fifth of |z| + 0.05, roots kept where H gives w back within 1e-10, ordered by
//   Inverse.order on the glide's key (band0: by the key alone, equal keys by the tie rule). Answers
//   [{ x, frame, f64 }].
(() => {
  const AXIS_SEP = 60;             // the least largest channel difference of a column's two sides
  const JUMP = 40;                 // the least largest channel difference of two neighbouring rows where the sheet changes
  const EX_COLS = 8;               // the swapped columns compared with the float64 order
  const count = () => ev(`(() => {
    const c = document.getElementById('canvasL'), W = c.width, y0 = Math.round(c.height / 2);
    const d = c.getContext('2d').getImageData(0, 0, W, c.height).data;
    const px = (x, y) => { const i = 4 * (y * W + x); return [d[i], d[i + 1], d[i + 2]]; };
    const dist = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
    let wrong = 0, cols = 0, skipped = 0; const ex = [];
    for (let x = 4; x < W / 2 - 4; x++) {
      const A = px(x, y0 - 7), B = px(x, y0 + 7);
      if (dist(A, B) < ${AXIS_SEP}) continue;
      // (a column whose colour only shades from one side's to the other's, a grid line on a side's row, has no
      // sheet change)
      let jump = 0;
      for (let y = y0 - 6; y < y0 + 6; y++) jump = Math.max(jump, dist(px(x, y), px(x, y + 1)));
      if (jump < ${JUMP}) { skipped++; continue; }
      cols++;
      let s = ''; for (let y = y0 - 5; y <= y0 + 5; y++) { const p = px(x, y); s += dist(p, A) <= dist(p, B) ? 'A' : 'B'; }
      const first = s.indexOf('B'), flips = (s.match(/AB|BA/g) || []).length;
      let w = 0; for (let j = 0; j < s.length; j++) if ((j < first && s[j] !== 'A') || (j >= first && s[j] !== 'B')) w++;
      w += Math.max(0, flips - 1);
      // (k: the rows swapped each side, for a block mirrored about the axis: rows y0 - 1 - j and y0 + j are mirror
      // images; 0 for any other shape)
      let k = 0;
      for (let n = 1; n <= 6 && !k; n++) {
        const m = Math.min(n, 5), blk = 'A'.repeat(5 - m) + 'B'.repeat(m) + 'A'.repeat(m) + 'B'.repeat(5 - m) + (n === 6 ? 'A' : 'B');
        if (s === blk) k = n;
      }
      if (w) ex.push({ x, s, k });
      wrong += w;
    }
    const step = Math.max(1, Math.ceil(ex.length / ${EX_COLS}));
    const widest = ex.reduce((a, e) => (!a || e.k > a.k ? e : a), null);
    const pick = ex.filter((e, i) => i % step === 0);
    if (widest && !pick.includes(widest)) pick.push(widest);
    for (const e of ex) if (!e.k && !pick.includes(e)) pick.push(e);
    const odd = ex.filter((e) => !e.k).length, wide = ex.filter((e) => e.k > 2).length;
    const oddCols = ex.filter((e) => !e.k).map((e) => [e.x, e.s]);
    return { y0, cols, skipped, wrong, swapped: ex.length, odd, oddCols, wide, maxK: widest ? widest.k : 0, ex: pick };
  })()`);
  const f64 = (ex, y0, band0 = false) => ev(`((ex, y0, band0) => {
      const g = __cmwSteps().glide, H = g.H, v = g.view, dpr = document.getElementById('canvasL').width / g.w;
      const C = (re, im) => ({ re, im }), ab = (a) => Math.hypot(a.re, a.im), sub = (a, b) => C(a.re - b.re, a.im - b.im);
      const div = (a, b) => {
        const q = b.re * b.re + b.im * b.im;
        return C((a.re * b.re + a.im * b.im) / q, (a.im * b.re - a.re * b.im) / q);
      };
      const s2w = (x, y) => C(v.cx + (x / dpr - g.w / 2) / v.s, v.cy - (y / dpr - g.h / 2) / v.s);
      const solve = (z, w) => {
        for (let it = 0; it < 80; it++) {
          const f = H(z), h = 1e-8 * (1 + ab(z)), f2 = H(C(z.re + h, z.im));
          let st = div(sub(f, w), C((f2.re - f.re) / h, (f2.im - f.im) / h));
          const sl = ab(st), mx = 0.2 * (0.05 + ab(z));
          if (sl > mx) st = C(st.re * mx / sl, st.im * mx / sl);
          z = sub(z, st);
          if (!isFinite(z.re)) return null;
          if (sl < 1e-14 * (1 + ab(z))) break;
        }
        return z;
      };
      const seeds = [];
      for (let i = 0; i < 24; i++) for (let j = 0; j < 24; j++) seeds.push(C(-0.6 + 1.2 * (i + 0.5) / 24, -0.6 + 1.2 * (j + 0.5) / 24));
      const front = (x, y) => {
        const w = s2w(x + 0.5, y + 0.5), roots = [];
        for (const s0 of seeds) {
          const z = solve(s0, w);
          if (!z || !(ab(sub(H(z), w)) <= 1e-10 * (1 + ab(w))) || roots.some((q) => ab(sub(q.z, z)) <= 1e-8)) continue;
          roots.push({ z, D: g.key(z) });
        }
        // (band0: the key alone, a tie only where two keys are equal, then the tie rule)
        const before = (a, b) => b.D < a.D || (b.D === a.D && (b.z.im > a.z.im || (b.z.im === a.z.im && b.z.re > a.z.re)));
        if (band0) return roots.reduce((a, b) => (before(a, b) ? b : a)).z;
        return Inverse.order(roots)[0].z;
      };
      return ex.map((e) => {
        const a = front(e.x, y0 - 7), b = front(e.x, y0 + 7), side = (z) => (ab(sub(z, a)) <= ab(sub(z, b)) ? 'A' : 'B');
        let f64 = '';
        for (let y = y0 - 5; y <= y0 + 5; y++) f64 += side(front(e.x, y));
        return { x: e.x, frame: e.s, f64 };
      });
    })(${JSON.stringify(ex)}, ${y0}, ${!!band0})`, 900000);
  return { count, f64 };
})()
