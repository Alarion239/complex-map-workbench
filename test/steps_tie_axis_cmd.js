// The sheet order's tie band at a key crossing and at a symmetric tie (Inverse.ORDER_D, the pass's IX_ORDER_D).
// - the crossing: step 3's glide of Joukowski, then the Cayley map, then z^5 - 2z + 1, step at a time, parked in CASES,
//   Everywhere, on the plane, colour from z, alpha 1. About the real axis two sheets' roots mirror each other in Im z
//   (z and its conjugate's partner); where their keys differ by less than the band, the tie rule (the larger Im z)
//   overrides the key and swaps the rows next to the axis. Each column left of the pane's centre whose colours 7 rows
//   above and below the axis stand apart (by AXIS_SEP), with a jump between two neighbouring rows of the 13 about the
//   axis (by JUMP: a column whose colour only shades from one side's to the other's, a grid line on a side's row, holds
//   no sheet change), is read over the 11 rows about it: a row on the wrong side's colour (before the column's first
//   crossing, or after it), and every crossing past the first, counts, and a column whose rows next to the axis are on
//   the other side's colour is swapped.
//   A case with no cap: no swapped column and no row counted. The glide's fading poles of F_2 are out of its key from
//   u 0.25 (#3267, #3942's share), so at u 0.778 and 0.8 the two keys do not cross within the band: every case here has
//   no cap, a guard that those poles stay out of the key (rvC 7908927791).
//   A case with a cap (#3980: a crossing within the band without fading poles): its rows next to the axis swap as the
//   float64 order swaps them. In EX_COLS of the swapped columns, spread over them, the float64 order (Inverse.order of
//   the roots the glide's H gives each row's point, sides told by the front root nearest to that of the rows 7 above
//   and 7 below, the frame's own) puts the same side in front as the frame in all 11 rows, the widest swap among them;
//   at least one column swaps, so that sample is never empty. And the swaps are bounded: each swapped column swaps one
//   block mirrored about the axis (the picture is symmetric about it), k rows each side (k counted to 6, the window's
//   edge; a column of another shape is put in the float64 sample too); at most the cap's share of the columns read
//   swap, and at most its count of columns swap more than 2 rows each side (what was measured, with a margin).
// - the symmetric ties: z^2 and z^3 about 0 at rest on plane 1, colour from z (carry_kit's openSteps): the sheets' keys
//   are equal, so the tie rule decides the front at every pixel. The frame is smooth (carry_kit's rough(): at most
//   SMOOTH_MAX of its points rough) and has at most SPECKS_MAX specks (carry_kit's specks()).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const { DRAWN, openSteps, toPlane, rough, specks } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
// the crossing's frames: the glide's place (u of step 3), the view's scale (px a unit), and its swaps: null for none, or
// a cap, float64's with at most the share of the columns read swapped and the count of them swapping more than 2 rows
// each side. Read on llvmpipe: no column swapped and no row counted in any of the five, 396 to 414 columns read
const CASES = [
  [2.778, 90, null], [2.778, 180, null], [2.778, 360, null],
  [2.8, 90, null], [2.8, 180, null],
];
const EX_COLS = 8;                 // the swapped columns compared with the float64 order
const AXIS_SEP = 60;               // the least largest channel difference of a column's two sides
const JUMP = 40;                   // the least largest channel difference of two neighbouring rows where the sheet changes
const MIN_COLS = 100;              // the columns each scale must read
const SMOOTH_MAX = 0.1, SPECKS_MAX = 4;
const GLIDE_WAIT = 120000;         // ms
await view(1200, 800, false, false);
// the crossing
const CAYLEY = { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true };
const P5 = { type: 'poly', params: { co: '1, 0, 0, 0, -2, 1' }, on: true };
const steps = [{ type: 'joukowski', params: {}, on: true }, CAYLEY, P5];
await loadView('steps', 'tieaxis' + Date.now(), { alpha: 1, shapes: [], steps, srcView: { cx: 0, cy: 0, s: CASES[0][1] } }, { lang: 'en' });
await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
await adopted();
await ev(`__cmwSet('alpha', 1), __cmwSet('paths', false), 1`);
await ev(`__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true })`); await settled({});
await ev('__cmwSteps({ T: 0 })'); await settled({});
const count = () => ev(`(() => {
  const c = document.getElementById('canvasL'), W = c.width, y0 = Math.round(c.height / 2);
  const d = c.getContext('2d').getImageData(0, 0, W, c.height).data;
  const px = (x, y) => { const i = 4 * (y * W + x); return [d[i], d[i + 1], d[i + 2]]; };
  const dist = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
  let wrong = 0, cols = 0, skipped = 0; const ex = [];
  for (let x = 4; x < W / 2 - 4; x++) {
    const A = px(x, y0 - 7), B = px(x, y0 + 7);
    if (dist(A, B) < ${AXIS_SEP}) continue;
    // (a column whose colour only shades from one side's to the other's, a grid line on a side's row, has no sheet change)
    let jump = 0;
    for (let y = y0 - 6; y < y0 + 6; y++) jump = Math.max(jump, dist(px(x, y), px(x, y + 1)));
    if (jump < ${JUMP}) { skipped++; continue; }
    cols++;
    let s = ''; for (let y = y0 - 5; y <= y0 + 5; y++) { const p = px(x, y); s += dist(p, A) <= dist(p, B) ? 'A' : 'B'; }
    const first = s.indexOf('B'), flips = (s.match(/AB|BA/g) || []).length;
    let w = 0; for (let j = 0; j < s.length; j++) if ((j < first && s[j] !== 'A') || (j >= first && s[j] !== 'B')) w++;
    w += Math.max(0, flips - 1);
    // (k: the rows swapped each side, for a block mirrored about the axis: rows y0 - 1 - j and y0 + j are mirror images; 0
    // for any other shape)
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
info.crossing = {};
for (const [x, s, cap] of CASES) {
  const at = `u ${(x - 2).toFixed(3)}, scale ${s}`;
  await ev(`__cmwSet('srcView', { cx: 0, cy: 0, s: ${s} }), 1`); await settled({});
  await ev(`__cmwSteps({ span: null, order: 'step', park: ${x} }), 1`);
  await settled({ max: GLIDE_WAIT, until: DRAWN });
  const r = info.crossing[at] = await count();
  ok(`${at}: the columns about the axis are read (at least ${MIN_COLS})`, r.cols >= MIN_COLS, r);
  if (!cap) {
    ok(`${at}: no row about the axis is on the other side's sheet (the tie rule does not override the key at the crossing)`, r.wrong === 0, r);
    // (no swapped column, so the float64 rows have none to check: judged here, never skipped)
    ok(`${at}: no column swaps (no swapped column for the float64 order to check)`, r.swapped === 0 && !(r.ex && r.ex.length), r);
    continue;
  }
  ok(`${at}: at least one column swaps (the float64 order's sample is not empty)`, r.swapped >= 1 && r.ex.length >= 1, r);
  const tally = { cols: r.cols, skipped: r.skipped, swapped: r.swapped, odd: r.odd, oddCols: r.oddCols, wide: r.wide, maxK: r.maxK };
  ok(`${at}: every swapped column swaps one block mirrored about the axis`, r.odd === 0, tally);
  ok(`${at}: at most ${cap.share * 100} % of the columns read swap`, r.swapped <= cap.share * r.cols, tally);
  ok(`${at}: at most ${cap.wide} columns swap more than 2 rows each side`, r.wide <= cap.wide, tally);
  // (the float64 front at a pixel: the glide's H solved by Newton from a 24 x 24 grid of seeds over [-0.6, 0.6]^2, steps
  // capped at a fifth of |z| + 0.05, roots kept where H gives w back within 1e-10, ordered by Inverse.order on g.key)
  r.f64 = await ev(`((ex, y0) => {
    const g = __cmwSteps().glide, H = g.H, v = g.view, dpr = document.getElementById('canvasL').width / g.w;
    const C = (re, im) => ({ re, im }), ab = (a) => Math.hypot(a.re, a.im), sub = (a, b) => C(a.re - b.re, a.im - b.im);
    const div = (a, b) => { const q = b.re * b.re + b.im * b.im; return C((a.re * b.re + a.im * b.im) / q, (a.im * b.re - a.re * b.im) / q); };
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
      return Inverse.order(roots)[0].z;
    };
    return ex.map((e) => {
      const a = front(e.x, y0 - 7), b = front(e.x, y0 + 7), side = (z) => (ab(sub(z, a)) <= ab(sub(z, b)) ? 'A' : 'B');
      let f64 = '';
      for (let y = y0 - 5; y <= y0 + 5; y++) f64 += side(front(e.x, y));
      return { x: e.x, frame: e.s, f64 };
    });
  })(${JSON.stringify(r.ex)}, ${r.y0})`, 900000);
  const same = r.f64.length > 0 && r.f64.every((q) => q.frame === q.f64);
  ok(`${at}: in the swapped columns the float64 order puts the same sheets in front as the frame, row by row`, same, r.f64);
}
info.glide = await ev('(() => { const g = __cmwSteps().glide; return g && { path: g.path, b: g.b }; })()');
ok('the crossing\'s frames are drawn by the inverse pass', !!info.glide && info.glide.path === 'inverse', info.glide);
// the symmetric ties
for (const n of [2, 3]) {
  await openSteps(PORT, [{ type: 'pown', params: { n }, on: true }]);
  await toPlane(1);
  const r = info['z' + n] = Object.assign(await rough(), await specks());
  ok(`z^${n} about 0: the page reads the grid`, r.n >= 0.9 * r.of, r);
  ok(`z^${n} about 0: the frame is smooth (at most ${SMOOTH_MAX * 100} % of the points rough)`, r.share <= SMOOTH_MAX, r);
  ok(`z^${n} about 0: at most ${SPECKS_MAX} specks (the tied front does not flip pixel by pixel)`, r.specks <= SPECKS_MAX, r);
}
return { pass: fails.length === 0, fails, info };
