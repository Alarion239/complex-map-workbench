// The carried meshes' sheet order where two sheets' keys nearly tie (#3250): [z^5 + z, Cayley] All at once, whose glide
// the carried meshes draw (its span path refuses: a Newton step before the span's last), frozen at x = X (t about 0.25)
// at x1/4, x1 and x4, in the Phase style (a point's colour its argument's alone, whatever the frame's footprints), bare
// (no grid or outlines over the colour: SV.bare). Where two of a pixel's points lie at nearly the same distance from
// the key's centre (z^5 + z is nearly symmetric under z -> iz), their keys differ by little along a long curve, and the
// frame must show the nearer one up to that curve, not along its triangles' edges. The frame is drawn as a moving one
// (the hook's fix: 'motion'), from the glide's twentieth's fix-up, which the page waits for at rest (the twentieth its
// rounding of X gives, __cmwSvFixQ(X).at, made before the frame is read; how long that and all KEYS took, info). It is
// taken twice: as drawn, and with the fix-ups off (fix: false), the control that the scene shows the fault at x1/4 and x1;
// at x1 a third time, with the polar ring far behind (below). The reference is a CPU twin in double precision
// (__cmwSteps().glideMap, the frame's map). Along every ROW_STEP-th row of the pane it has the pixel's NROOTS points:
// seeded once at the pane's centre (SEED radii from 0.01 to 100, log-spaced, by SEED angles, Newton's method), then
// continued down the first column and along each row with the step halved until each point moves less than a third of
// their least distance apart. At CHECK pixels a row a seeding of 2 SEED x 2 SEED finds no other point. The points are
// ordered by the key, KEY_STEPS ln(1 + log2(1 + |z - c| / R)) in the page's own steps (KEY_STEPS = 1 / Inverse.ORDER_D, the
// meshes' key, __cmwSvKey). A pixel is an either pixel
// where the front two keys are within KEY_Q steps (the depth's quantisation and its float32 error) plus the key gap's
// change over RES_PX + SAMPLE_PX px (the interpolation's residual, and the multisampled frame's samples, up to half a pixel
// from its centre, whose resolve may take the other side's colour): there either point is right. The frame's colour at a pixel tells
// which point it shows (the colour of each argument, read off plane z at rest on a ring about 0; a pixel within MATCH
// of none is not read, and one whose point's colour is within LEVELS of the front's tells nothing):
// - control: the glide's frame is the carried meshes', at x X; the twin finds NROOTS points at every pixel and the
//   check's seeding no more; at least MIN_CROSS places along the rows where the front point changes to one LEVELS apart
//   in colour;
// - every pixel read shows the twin's front point, or either front point where the pixel is an either pixel, but for at
//   most the page's cap of them (16 at x1, 8 at x4, none on the fold's page), each within PAST_PX px past the band: the
//   polar ring interpolates the key across its log-polar cells, which moves the order boundary by a fraction of a pixel.
//   At x1/4 the row reads the pixels whose front point the polar ring alone draws (outside the box the whole plane's mesh
//   keeps, __cmwSvRing().kept); the others, where the glide's twentieths' fix-ups leave the boundary off (#3645), info
//   counts (residual). A pixel that shows a point TIE_GAP key steps (2^-6 of ln(1 + D)) or more behind the front one is
//   no near-tie's (the interpolated source point is off by at most a few hundred steps): the front sheet's mesh has a
//   hole there, which info lists (holes) and this row leaves out;
// - the boundary is smooth: at every such place, a quadratic is fitted to the frame's change from one point to the
//   other (sampled every RAG_STEP px out to RAG_REACH px along the key gap's gradient, at each px for RAG_HALF px
//   either way along the boundary), and no pixel within that stretch whose centre lies farther than RAG_PX from the fit
//   shows the point of the fit's other side (an aliased boundary's staircase puts none farther than the fit's own
//   error). Places within RAG_EDGE px of the pane's edge, or where the two points are within NEAR of each other (by a
//   branch point), are left out;
// - with the fix-ups off, wrong pixels at x1/4 and x1, and a ragged boundary at x1: the rows above see the fault.
// - at x1, with the polar ring sent FAR_BEHIND key steps behind the whole plane's mesh (the hook's polarBehind), wrong
//   pixels: where the ring alone draws a point a few steps in front of the whole plane's, the row above sees an offset
//   that hides it.
// A fold: on the x1 page a critical value of the frame's map in view (F'(z) = 0, Newton's method from a SEED x SEED grid),
// and a page of its own at x4 centred on it, where two of the pixel's points meet, their sheets' triangles adjacent in the
// source: control, the fold is in view (two points within FOLD_SEP of each other at a pixel read, the
// pane's centre row read too), and
// every pixel read shows the front point, as above.
// Where the refined cells (the fix-up's pieces) and the cut's fill (regionKSCpt: its points' w is their centre's sheet's)
// meet: Square root and its sheets, z^5 + z put first, Everywhere, parked half-way through the cut's glide (the carried
// meshes draw it, the fill from its point pass), bare. The frame with the fix-ups and without:
// - control: the carried meshes draw it, the fill from its point pass in both frames (GLR.fillPointsStats);
// - no pixel shows the plane's own colour (within MATCH) with the fix-ups that does not without them (no gap opens
//   between the two kinds of triangle), and the two frames differ in at most SEAM_MAX of the pane's pixels.
// The arrival's flicker: [z^5 + z, Cayley] at x1, glided from plane 0 to its last on the fixed clock (1000 / 60 ms a
// frame), every frame from x FLIP_FROM to rest, bare:
// - control: the twentieths the frames from x FLIP_FROM draw made at rest first, at least FLIP_MIN_FRAMES frames, and the
//   map's critical values in view found (at rest, as for the fold);
// - at most FLIP_MAX pixels go A -> B -> A over three frames (more than FLIP_LEVELS each way, back within FLIP_BACK) farther
//   than FLIP_BRANCH_PX px from a critical value: a near tie's pixels keep their order as the frame comes to rest. By a
//   critical value two sheets meet and their keys tie over a widening patch; info lists those pixels (byBranch).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints
// {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
// (zoom, the view's centre, and the rows the frame with the fix-ups off fails there: the wrong pixels', the boundary's;
// findFold: the page a critical value in view is found on, which a page of its own at x4 is centred on, fold; cap: the
// wrong pixels the page may have, each within PAST_PX of the band, ringOnly: of the polar ring's share alone; far: the
// control with the ring sent FAR_BEHIND steps behind)
const ZOOMS = [[0.25, 0, 0, { wrong: true, cap: 16, ringOnly: true }], [1, 0, 0, { wrong: true, rag: true, findFold: true, far: true, cap: 16 }], [4, -0.45, 1.75, { cap: 8 }]];
const X = 0.5014, CLK = 8, SLOW = 0.5, LEVELS = 60, MATCH = 12, NROOTS = 5, SEED = 24, CHECK = 4, ROW_STEP = 8, MIN_CROSS = 8;
const KEY_Q = 1, RES_PX = 0.5, SAMPLE_PX = 0.5, PAST_PX = 1, TIE_GAP = 2048, SEAM_MAX = 0.002, RAG_PX = 1, RAG_STEP = 0.5, RAG_HALF = 8, RAG_REACH = 12, RAG_EDGE = 20, RAG_MIN = 9, NEAR = 0.05, FOLD_SEP = 0.2;
const KEYS = 21, FAR_BEHIND = 532, TWENTIETH_MS = 600000;
const FLIP_FROM = 1.94, FLIP_LEVELS = 40, FLIP_BACK = 20, FLIP_BRANCH_PX = 48, FLIP_MAX = 2, FLIP_MIN_FRAMES = 10;
const CAYLEY = { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true };
const P5 = { type: 'poly', params: { co: '1, 0, 0, 0, 1, 0' }, on: true };
const drawn = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
// (after a change made in the page at t0: a frame of the left pane drawn after it (its status' time, performance.now's,
// past t0) and done; drawn alone would pass on the frame before the change)
const stamp = () => ev("(() => { const g = __cmwPaneStatus('L'); return g ? g.t : 0; })()");
const redrawn = (t0) => `((() => { const g = __cmwPaneStatus('L'); return !!g && g.t > ${t0}; })() && ${drawn})`;
// (the twentieths: made by the idle job at rest, one after another. Each of xs: the twentieth an All at once glide's frame
// at x draws, by the page's own rounding (__cmwSvFixQ(x).at, svFixQFor's), waited for until it is made; a timer in the page
// notes how long that took and how long all KEYS took, which the waits do not, for info (twentieths))
const twentieths = async (xs) => {
  await ev(`(() => { const R = window.__fq = { t0: performance.now(), at: null, all: null }, xs = ${JSON.stringify(xs)};
    const tick = () => { const t = performance.now() - R.t0;
      if (R.at === null && xs.every((x) => { const a = __cmwSvFixQ(x).at; return !!a && a.done; })) R.at = Math.round(t);
      if (R.all === null && __cmwSvFixQ().keys >= ${KEYS}) R.all = Math.round(t);
      if (R.all === null) setTimeout(tick, 250); };
    tick(); return 1; })()`);
  await settled({ max: TWENTIETH_MS, until: `${JSON.stringify(xs)}.every((x) => { const a = __cmwSvFixQ(x).at; return !!a && a.done; })` });
  return ev(`(${JSON.stringify(xs)}).map((x) => __cmwSvFixQ(x).at)`);
};
const twentiethTimes = () => ev('(() => { const R = window.__fq; return { atMs: R.at, allMs: R.all, keys: __cmwSvFixQ().keys }; })()');
await view(1200, 800, false, false);
let argT = null;
for (const [zoom, wx, wy, bites] of ZOOMS) {
  const ns = 'sheettie' + Date.now();
  const st = { v3: true, v4: true, v5: true, v6: true, alpha: 1, shapes: [], steps: [P5, CAYLEY], nextId: 50, focus: 0, srcView: { cx: wx, cy: wy, s: 90 * zoom }, homAll: true };
  await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  await ev(`__cmwSet('alpha', 1), __cmwSet('paths', false), __cmwSet('dc', 'phase'), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }), 1`); await settled({});
  await ev('__cmwSteps({ T: 0 }), 1'); await settled({});
  await settled({ max: 180000, until: `!__cmwSteps().moving && __cmwSvFixed() && ${drawn}` });
  // (the twentieth the frozen frame draws, made at rest first)
  const tw = await twentieths([X]);
  // (the colour of each argument: plane z at rest, the median of the pixels on radii 0.4 to 0.6 of the pane's half height
  // about 0, read on the first page, whose view is centred there; the Phase style's colour is the argument's alone)
  if (!argT) argT = await ev(`(() => { const c = document.getElementById('canvasL'), W = c.width, H = c.height, d = c.getContext('2d').getImageData(0, 0, W, H).data;
    const v = __cmwSteps().win, s = v[2] * (W / c.clientWidth), ox = W / 2 - v[0] * s, oy = H / 2 + v[1] * s, R0 = 0.4 * H / 2, R1 = 0.6 * H / 2, T = [];
    for (let k = 0; k < 720; k++) { const a = (k + 0.5) / 720 * 2 * Math.PI, ch = [[], [], []];
      for (let r = R0; r <= R1; r += 1) { const px = Math.round(ox + r * Math.cos(a)), py = Math.round(oy - r * Math.sin(a)); if (px < 0 || py < 0 || px >= W || py >= H) continue; const i = 4 * (py * W + px); for (let q = 0; q < 3; q++) ch[q].push(d[i + q]); }
      T.push(ch.map((x) => { x.sort((p, q) => p - q); return x[x.length >> 1]; })); }
    return T; })()`);
  await ev(`(() => { const T = ${JSON.stringify(argT)}; window.__argCol = (z) => { let a = Math.atan2(z[1], z[0]); if (a < 0) a += 2 * Math.PI; return T[Math.min(719, Math.floor(a / (2 * Math.PI) * 720))]; }; return 1; })()`);
  await ev(`(() => { const L = window.__tie = { done: false, at: null };
    const tick = () => { if (L.done) return; const x = __cmwSvX();
      if (x >= ${X}) { __cmwSteps({ clock: 1e-9 }); L.done = true; L.at = x; L.t = performance.now(); return; }
      if (x >= ${X} - 0.02) __cmwSteps({ clock: ${SLOW} });
      requestAnimationFrame(tick); };
    __cmwSteps({ clock: ${CLK} }); __cmwSteps({ go: __cmwSteps().planes.length - 1 }); requestAnimationFrame(tick); return 1; })()`);
  await settled({ max: 180000, until: 'window.__tie.done', only: true });
  await settled({ max: 180000, until: redrawn(await ev('window.__tie.t')) });
  const rec = await ev('(() => { const g = __cmwSteps().glide; return { x: __cmwSteps().x, path: g && g.path, b: g && g.b }; })()');
  // (on the x1 page: a critical value of the frame's map in view, nearest the pane's centre, for the fold's page:
  // F'(z) = 0 by Newton's method from a SEED x SEED grid, F' and F'' by central differences)
  if (bites.findFold) {
    const fw = await ev(`(() => { const F = __cmwSteps().glideMap, v = __cmwSteps().win, c = document.getElementById('canvasL'), hw = c.clientWidth / 2 / v[2], hh = c.clientHeight / 2 / v[2];
      const div = (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
      const d1 = (z, e = 1e-5) => { const p = F(z[0] + e, z[1]), m = F(z[0] - e, z[1]); return [(p[0] - m[0]) / (2 * e), (p[1] - m[1]) / (2 * e)]; };
      const d2 = (z, e = 1e-3) => { const p = d1([z[0] + e, z[1]]), m = d1([z[0] - e, z[1]]); return [(p[0] - m[0]) / (2 * e), (p[1] - m[1]) / (2 * e)]; };
      let best = null;
      for (let i = 0; i < ${SEED}; i++) for (let j = 0; j < ${SEED}; j++) { let z = [-3 + 6 * (i + 0.5) / ${SEED}, -3 + 6 * (j + 0.5) / ${SEED}];
        for (let k = 0; k < 40 && z.every(Number.isFinite); k++) { const s2 = div(d1(z), d2(z)); z = [z[0] - s2[0], z[1] - s2[1]]; }
        const g = d1(z); if (!z.every(Number.isFinite) || Math.hypot(g[0], g[1]) > 1e-6) continue;
        const w = F(z[0], z[1]), off = Math.max(Math.abs(w[0] - v[0]) / hw, Math.abs(w[1] - v[1]) / hh);
        if (off < 0.6 && (!best || off < best.off)) best = { w, z, off }; }
      return best; })()`);
    info.foldAt = fw;
    if (fw) ZOOMS.push([4, fw.w[0], fw.w[1], { fold: true }]);
  }
  // (the frame as drawn, once its fix-up is made, then with the fix-ups off: the glide stays frozen, each drawn again)
  const grab = `(() => { const c = document.getElementById('canvasL'); window.__imgs.push(c.getContext('2d').getImageData(0, 0, c.width, c.height).data); return window.__imgs.length; })()`;
  // (fix 'motion': the frame drawn as a moving one, from the nearest twentieth's fix-up)
  let t0 = await stamp(); await ev(`__cmwSteps({ fix: 'motion' }), 1`); await settled({ max: 180000, until: `__cmwSvFixed() && ${redrawn(t0)}` });
  await ev('window.__imgs = [], 1'); await ev(grab);
  t0 = await stamp(); await ev('__cmwSteps({ fix: false }), 1'); await settled({ max: 180000, until: redrawn(t0) }); await ev(grab);
  // (far: the frame as drawn with the polar ring sent FAR_BEHIND key steps behind the whole plane's mesh: 532 / 2^17, about
  // 0.004 of ln(1 + D), far past the ring's interpolation error, so where the ring alone draws a sheet nearer than that to
  // the whole plane's, the whole plane's sheet is shown)
  if (bites.far) {
    t0 = await stamp(); await ev(`__cmwSteps({ fix: 'motion', polarBehind: ${FAR_BEHIND} }), 1`); await settled({ max: 180000, until: `__cmwSvFixed() && ${redrawn(t0)}` }); await ev(grab);
    await ev('__cmwSteps({ polarBehind: null }), 1');
  }
  await ev('__cmwSteps({ fix: true }), 1');
  // the twin, in the page (double precision), a row a page call: the points, the front two, and each frame's reading
  await ev(`(() => {
    const c = document.getElementById('canvasL'), W = c.width, H = c.height, imgs = window.__imgs;
    const v = __cmwSteps().win, s = v[2] * (W / c.clientWidth), F = __cmwSteps().glideMap, key = __cmwSvKey(${rec.b || 2});
    const cx = 0.5 * (key.win.x0 + key.win.x1), cy = 0.5 * (key.win.y0 + key.win.y1), R = key.R;
    const STEPS = 1 / Inverse.ORDER_D, KEY = (z) => STEPS * Math.log(1 + Math.min(63, Math.log2(1 + Math.hypot(z[0] - cx, z[1] - cy) / R)));
    const wOf = (px, py) => [v[0] + (px + 0.5 - W / 2) / s, v[1] - (py + 0.5 - H / 2) / s];
    const newton = (z, w) => { let x = z[0], y = z[1];
      for (let i = 0; i < 120; i++) { const f = F(x, y), e = 1e-7 * (1 + Math.hypot(x, y)), fx = F(x + e, y), gx = F(x - e, y);
        const dr = (fx[0] - gx[0]) / (2 * e), di = (fx[1] - gx[1]) / (2 * e), er = f[0] - w[0], ei = f[1] - w[1], dd = dr * dr + di * di;
        if (!(dd > 0)) return null; let sr = (er * dr + ei * di) / dd, si = (ei * dr - er * di) / dd;
        const n = Math.hypot(sr, si), cap = 0.5 * (1 + Math.hypot(x, y)); if (n > cap) { sr *= cap / n; si *= cap / n; } x -= sr; y -= si;
        if (!(Math.hypot(x, y) < 1e4)) return null; if (Math.hypot(sr, si) < 1e-13 * (1 + Math.hypot(x, y))) break; }
      const f = F(x, y); return Math.hypot(f[0] - w[0], f[1] - w[1]) < 1e-9 * (1 + Math.hypot(w[0], w[1])) ? [x, y] : null; };
    const dedupe = (L) => { const out = []; for (const z of L) if (z && out.every((q) => Math.hypot(q[0] - z[0], q[1] - z[1]) > 1e-6 * (1 + Math.hypot(z[0], z[1])))) out.push(z); return out; };
    const seeded = (w, n) => { const L = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const r = Math.pow(10, -2 + 4 * (i + 0.5) / n), a = 2 * Math.PI * (j + 0.5 * (i & 1)) / n; L.push(newton([r * Math.cos(a), r * Math.sin(a)], w)); } return dedupe(L); };
    // (the key's gradient at the pixel of point z, in steps a px of the pane, x right and y down: KEY'(r) times the gradient
    // of r = |z - c| over w, conj(u) / F'(z) with u = (z - c) / r)
    const dF = (z) => { const e = 1e-6 * (1 + Math.hypot(z[0], z[1])), p = F(z[0] + e, z[1]), m = F(z[0] - e, z[1]); return [(p[0] - m[0]) / (2 * e), (p[1] - m[1]) / (2 * e)]; };
    const KG = (z) => { const dx = z[0] - cx, dy = z[1] - cy, r = Math.hypot(dx, dy), D = Math.log2(1 + r / R), d = dF(z), dd = d[0] * d[0] + d[1] * d[1];
      if (!(r > 0) || D >= 63 || !(dd > 0)) return [0, 0];
      const k = STEPS / (1 + D) / ((R + r) * Math.LN2), ur = dx / r, ui = -dy / r;
      return [k * (ur * d[0] + ui * d[1]) / dd / s, k * (ui * d[0] - ur * d[1]) / dd / s]; };
    const col = (im, px, py) => { const i = 4 * (py * W + px); return [im[i], im[i + 1], im[i + 2]]; };
    const dist = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
    const reading = () => ({ read: 0, wrong: 0, past: 0, ring: 0, ringPast: 0, either: 0, unmatched: 0, alike: 0, holes: 0, rag: 0, ragN: 0, wrongAt: [], holeAt: [], ragAt: [] });
    // (kept: the box the whole plane's mesh keeps under a polar ring, outside which the ring alone draws; null without one)
    const ring = __cmwSvRing(), kept = ring && ring.polar ? ring.kept : null;
    const tags = ['on', 'off', 'far'].slice(0, imgs.length), out = { rows: 0, short: 0, extra: 0, cross: 0, eitherPx: 0, minSep: Infinity };
    for (const t of tags) out[t] = reading();
    // (continuation: the points at the step's end from those at its start, halving the step until each moves less than a
    // third of the points' least distance apart and all stay distinct)
    const sep = (L) => { let m = Infinity; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) m = Math.min(m, Math.hypot(L[i][0] - L[j][0], L[i][1] - L[j][1])); return m; };
    const track = (Z, w0, w1, depth = 0) => {
      const N = Z.map((z) => newton(z, w1)), m = sep(Z);
      if (N.every(Boolean) && dedupe(N).length === Z.length && N.every((q, i) => Math.hypot(q[0] - Z[i][0], q[1] - Z[i][1]) < m / 3)) return N;
      if (depth >= 16) return null;
      const wm = [0.5 * (w0[0] + w1[0]), 0.5 * (w0[1] + w1[1])], M = track(Z, w0, wm, depth + 1);
      return M && track(M, wm, w1, depth + 1); };
    // (the boundary between points a and b about (x0, y0), along the key gap's gradient g in frame im: the change of the
    // frame from a's colour to b's, sampled every RAG_STEP px out to RAG_REACH px across at each px along, fitted with a
    // quadratic -> the largest distance of a change from the fit, or null with fewer than RAG_MIN places along)
    const ragged = (im, x0, y0, g, ca, cb) => {
      const gl = Math.hypot(g[0], g[1]); if (!(gl > 0)) return null;
      const n = [g[0] / gl, g[1] / gl], t = [-n[1], n[0]], T = [], A = [], seen = new Map();
      for (let u = -${RAG_HALF}; u <= ${RAG_HALF}; u++) {
        let last = null, lastV = 0; const ch = [];
        for (let v2 = -${RAG_REACH}; v2 <= ${RAG_REACH}; v2 += ${RAG_STEP}) {
          const px = Math.floor(x0 + u * t[0] + v2 * n[0]), py = Math.floor(y0 + u * t[1] + v2 * n[1]);
          if (px < 0 || py < 0 || px >= W || py >= H) continue;
          const pc = col(im, px, py), da = dist(pc, ca), db = dist(pc, cb), k = da <= 2 * ${MATCH} && da < db ? 0 : db <= 2 * ${MATCH} && db < da ? 1 : null;
          if (k === null) continue;
          // (the pixel's centre in the place's own frame: along u, across v)
          const ex = px + 0.5 - x0, ey = py + 0.5 - y0;
          seen.set(px + ',' + py, [ex * t[0] + ey * t[1], ex * n[0] + ey * n[1], k]);
          if (last !== null && k !== last) ch.push(0.5 * (lastV + v2));
          last = k; lastV = v2; }
        if (ch.length) { T.push(u); A.push(ch); } }
      if (T.length < ${RAG_MIN}) return null;
      // (least squares: v = p0 + p1 u + p2 u^2 to each place's mean change)
      const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], b = [0, 0, 0];
      T.forEach((u, i) => { const m = A[i].reduce((p, q) => p + q, 0) / A[i].length, f = [1, u, u * u]; for (let r = 0; r < 3; r++) { b[r] += f[r] * m; for (let q = 0; q < 3; q++) M[r][q] += f[r] * f[q]; } });
      const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
      const d0 = det(M); if (!(Math.abs(d0) > 0)) return null;
      const P = [0, 1, 2].map((k) => det(M.map((row, r) => row.map((x, q) => (q === k ? b[r] : x)))) / d0);
      // (which point lies on the fit's positive side, by the pixels' majority; then the largest distance from the fit of a
      // pixel's centre on the other point's side: an aliased boundary's staircase puts none farther than the fit's own error)
      const fit = (u) => P[0] + P[1] * u + P[2] * u * u, all = [...seen.values()];
      const pos = all.filter(([u, v2, k]) => (v2 > fit(u)) === (k === 1)).length >= all.length / 2;
      let worst = 0; for (const [u, v2, k] of all) if (Math.abs(u) <= ${RAG_HALF} && (v2 > fit(u)) !== (pos ? k === 1 : k === 0)) worst = Math.max(worst, Math.abs(v2 - fit(u)));
      return worst; };
    let Z0 = seeded(wOf(W >> 1, H >> 1), 2 * ${SEED}), w0 = wOf(W >> 1, H >> 1);
    if (Z0.length !== ${NROOTS}) out.short++;
    const row = (py) => {
      if (Z0.length !== ${NROOTS}) return false;
      out.rows++;
      const ws = wOf(0, py), S0 = track(Z0, w0, ws);
      if (!S0) { out.short++; Z0 = []; return false; }
      Z0 = S0; w0 = ws;
      let Z = S0;
      const rows = [Z];
      for (let px = 1; px < W; px++) {
        const N = track(Z, wOf(px - 1, py), wOf(px, py));
        if (!N) { out.short++; break; }
        rows.push(N); Z = N;
        if (px % Math.floor(W / ${CHECK}) === 0 && seeded(wOf(px, py), 2 * ${SEED}).some((q) => N.every((z) => Math.hypot(q[0] - z[0], q[1] - z[1]) > 1e-6 * (1 + Math.hypot(z[0], z[1]))))) out.extra++;
      }
      if (rows.length !== W) return true;
      // (each pixel's front two points by the key, whether it is an either pixel, and the points' colours)
      const two = rows.map((L) => { const o = L.map((z, i) => i).sort((i, j) => KEY(L[i]) - KEY(L[j])); return [o[0], o[1]]; });
      const either = rows.map((L, q) => { const [f, g] = two[q], ga = KG(L[f]), gb = KG(L[g]); return KEY(L[g]) - KEY(L[f]) < ${KEY_Q} + (${RES_PX} + ${SAMPLE_PX}) * Math.hypot(gb[0] - ga[0], gb[1] - ga[1]); });
      const cols = rows.map((L) => L.map((z) => window.__argCol(z)));
      out.eitherPx += either.filter(Boolean).length;
      for (const L of rows) out.minSep = Math.min(out.minSep, sep(L));
      tags.forEach((tag, k) => {
        const im = imgs[k], o = out[tag];
        for (let q = 0; q < W; q++) {
          const pc = col(im, q, py), ds = cols[q].map((cc) => dist(pc, cc)); let bi = 0; ds.forEach((d, i) => { if (d < ds[bi]) bi = i; });
          const [f, g] = two[q];
          if (ds[bi] > ${MATCH}) { o.unmatched++; continue; }
          o.read++;
          if (bi === f) continue;
          if (dist(cols[q][bi], cols[q][f]) <= ${LEVELS}) { o.alike++; continue; }
          if (bi === g && either[q]) { o.either++; continue; }
          // (a point TIE_GAP steps or more behind the front one, 2^-6 of ln(1 + D), is no near-tie's: the front sheet has a hole there)
          if (KEY(rows[q][bi]) - KEY(rows[q][f]) >= ${TIE_GAP}) { o.holes++; if (o.holeAt.length < 8) o.holeAt.push([q, py, +(KEY(rows[q][bi]) - KEY(rows[q][f])).toFixed(1)]); continue; }
          // (how far in px past the either band the pixel lies: its key gap less the band, over the gap's change a px; and
          // whether the front point is in the polar ring's share alone, outside the box the whole plane's mesh keeps)
          const ga = KG(rows[q][f]), gb = KG(rows[q][g]), gr = Math.hypot(gb[0] - ga[0], gb[1] - ga[1]), gap = KEY(rows[q][bi]) - KEY(rows[q][f]), zf = rows[q][f];
          const past = gr > 0 ? (gap - ${KEY_Q} - (${RES_PX} + ${SAMPLE_PX}) * gr) / gr : Infinity, own = !!kept && (zf[0] < kept.x0 || zf[0] > kept.x1 || zf[1] < kept.y0 || zf[1] > kept.y1);
          o.wrong++; o.past = Math.max(o.past, past); if (own) { o.ring++; o.ringPast = Math.max(o.ringPast, past); }
          // (wrongAt: the pixel, the key gap to the point shown, whether it is the second, the gap's change a px, how far past
          // the band, whether in the ring's share, the front point's |z - c| and the front point)
          if (o.wrongAt.length < 16) o.wrongAt.push([q, py, +gap.toFixed(1), bi === g, +gr.toFixed(2), +past.toFixed(2), own, +Math.hypot(zf[0] - cx, zf[1] - cy).toFixed(3), zf.map((u) => +u.toFixed(3))]);
        }
      });
      // (the places along the row where the front point changes to one LEVELS apart in colour: the boundary's raggedness about each)
      for (let px = 0; px + 1 < W; px++) {
        const a = two[px][0], b = two[px + 1][0];
        if (a === b) continue;
        const ca = cols[px][a], cb = cols[px][b];
        if (dist(ca, cb) <= ${LEVELS}) continue;
        out.cross++;
        // (the exact place: the two keys equal, by bisection between the two pixels)
        let lo = px, hi = px + 1, za = rows[px][a], zb = rows[px][b];
        for (let it = 0; it < 30; it++) { const m = 0.5 * (lo + hi), w = [v[0] + (m + 0.5 - W / 2) / s, v[1] - (py + 0.5 - H / 2) / s], A2 = newton(za, w), B2 = newton(zb, w); if (!A2 || !B2) break; za = A2; zb = B2; if (KEY(A2) < KEY(B2)) lo = m; else hi = m; }
        const xs = 0.5 * (lo + hi) + 0.5, ys = py + 0.5;
        if (xs < ${RAG_EDGE} || ys < ${RAG_EDGE} || xs > W - ${RAG_EDGE} || ys > H - ${RAG_EDGE} || Math.hypot(za[0] - zb[0], za[1] - zb[1]) < ${NEAR} * (1 + Math.hypot(za[0], za[1]))) continue;
        const ga = KG(za), gb = KG(zb), g = [gb[0] - ga[0], gb[1] - ga[1]];
        tags.forEach((tag, k) => { const r = ragged(imgs[k], xs, ys, g, ca, cb), o = out[tag]; if (r === null) return; o.ragN++; if (r > o.rag) o.rag = r; if (r > ${RAG_PX} && o.ragAt.length < 8) o.ragAt.push([+xs.toFixed(1), py, +r.toFixed(2)]); });
      }
      return true;
    };
    window.__twin = { H, row, end: () => out };
    return 1; })()`);
  const TH = await ev('window.__twin.H');
  // (the fold's page reads the pane's centre row too, where its critical value lies)
  const PYS = [];
  for (let py = ROW_STEP >> 1; py < TH; py += ROW_STEP) PYS.push(py);
  if (bites.fold) { PYS.push(TH >> 1); PYS.sort((a, b) => a - b); }
  for (const py of PYS) if (!(await ev(`window.__twin.row(${py})`))) break;
  const k = await ev('window.__twin.end()');
  const tag = `x${zoom}${bites.fold ? ' fold' : ''}`, r = info[tag] = Object.assign({ rec, twentieths: Object.assign({ at: tw }, await twentiethTimes()) }, k);
  ok(`${tag}: control: the twentieth the frame draws (${tw.map((a) => a && a.role).join(', ')}) is made before its pixels are read`, tw.every((a) => a && a.done), r.twentieths);
  ok(`${tag}: control: the frame is the carried meshes' at x ${X}; the twin finds ${NROOTS} points at every pixel and the check no more; at least ${MIN_CROSS} places where the front point changes`, rec.path === 'mesh' && Math.abs(rec.x - X) < 0.002 && k.short === 0 && k.extra === 0 && (bites.fold || k.cross >= MIN_CROSS), r);
  const cap = bites.cap || 0, n = bites.ringOnly ? k.on.ring : k.on.wrong, past = bites.ringOnly ? k.on.ringPast : k.on.past;
  // (the twentieths' residual outside the ring's share, #3645: info, not this row's)
  if (bites.ringOnly) r.residual = k.on.wrong - k.on.ring;
  ok(`${tag}: every pixel read${bites.ringOnly ? ' in the polar ring\'s share' : ''} shows the twin's front point, or either front point within the key's band, but for at most ${cap}, each within ${PAST_PX} px past the band`, n <= cap && (n === 0 || past <= PAST_PX), r);
  if (!bites.fold) ok(`${tag}: the boundary is smooth: within ${RAG_PX} px of a quadratic over ${2 * RAG_HALF + 1} px along it, at every place`, k.on.ragN > 0 && k.on.rag <= RAG_PX, r);
  if (bites.wrong) ok(`${tag}: control: with the fix-ups off the frame has wrong pixels (the row above sees the fault)`, k.off.wrong > 0, r);
  if (bites.rag) ok(`${tag}: control: with the fix-ups off the boundary is ragged (the row above sees the fault)`, k.off.rag > RAG_PX, r);
  if (bites.far) ok(`${tag}: control: with the polar ring ${FAR_BEHIND} key steps behind, more than ${cap} wrong pixels, and one more than ${PAST_PX} px past the band (the wrong pixels' row sees the ring's offset)`, k.far.wrong > cap && k.far.past > PAST_PX, r);
  if (bites.fold) ok(`${tag}: control: the fold is in view (two of a pixel's points within ${FOLD_SEP} of each other)`, k.minSep < FOLD_SEP, r);
}
// the seam between the corrected programs and the cut's fill
{
  const ex = exampleNames().indexOf('Square root and its sheets');
  await go(`http://localhost:${PORT}/test.html?view=steps&lang=en&ns=sheettieseam${Date.now()}`);
  await settled({ max: 60000, until: 'typeof __cmwExample === "function" && typeof __cmwSteps === "function" && !!window.GLR' });
  await ev(`__cmwExample(${ex}), 1`); await adopted(); await settled({ max: 20000 });
  await ev(`__cmwAddStep('custom', { expr: 'z^5+z' }, 0), __cmwSet('alpha', 1), __cmwSet('paths', false), 1`); await settled({ max: 20000 });
  await ev(`__cmwSteps({ scope: 'all', surf: 'plane', go: 1, now: true, bare: true }), 1`); await settled({ max: 20000 });
  await ev(`__cmwSteps({ park: 1.5 }), 1`);
  await settled({ max: 60000, until: '__cmwSvFixed() && !__cmwSphere().running && !__cmwSphere().jobs.length' });
  await settled({ max: 30000, until: 'GLR.chainProgs().includes("regionKSCptm")' });
  await ev('__cmwHideStrokes(false), 1'); await settled({ max: 60000, until: drawn });
  const path = await ev('(() => { const g = __cmwSteps().glide; return g && g.path; })()');
  const grab = `(() => { const c = document.getElementById('canvasL'); window.__imgs.push(c.getContext('2d').getImageData(0, 0, c.width, c.height).data); return window.__imgs.length; })()`;
  const fill0 = await ev('GLR.fillPointsStats().frames.points');
  await ev('window.__imgs = [], 1'); await ev(grab);
  const t0 = await stamp(); await ev('__cmwSteps({ fix: false }), 1'); await settled({ max: 60000, until: redrawn(t0) }); await ev('__cmwHideStrokes(false), 1'); await settled({ max: 60000, until: drawn }); await ev(grab);
  await ev('__cmwSteps({ fix: true }), 1');
  const k = await ev(`(() => { const [A, B] = window.__imgs, n = A.length / 4, p = GLR.hexRGB(__cmwLook(__cmwShapes().shapes[0].id).plane);
    const D = (I, i, q) => Math.max(Math.abs(I[i] - q[0]), Math.abs(I[i + 1] - q[1]), Math.abs(I[i + 2] - q[2]));
    const P = p.map((x) => Math.round(255 * x)); let bareA = 0, bareB = 0, newBare = 0, differ = 0;
    for (let i = 0; i < A.length; i += 4) { const a = D(A, i, P) <= ${MATCH}, b = D(B, i, P) <= ${MATCH}; if (a) bareA++; if (b) bareB++; if (a && !b) newBare++; if (D(A, i, [B[i], B[i + 1], B[i + 2]]) > ${LEVELS}) differ++; }
    return { n, plane: P, bareOn: bareA, bareOff: bareB, newBare, differ, share: +(differ / n).toFixed(5) }; })()`);
  const fill = (await ev('GLR.fillPointsStats().frames.points')) - fill0, r = info.seam = Object.assign({ path, fill }, k);
  ok('seam: control: the carried meshes draw the frame parked in the cut\'s glide, its fill from its point pass in both frames', path === 'mesh' && fill >= 2, r);
  ok(`seam: no gap opens where the refined cells meet the cut's fill, and the frames with and without the fix-ups differ in at most ${SEAM_MAX * 100} % of the pane`, k.newBare === 0 && k.share <= SEAM_MAX, r);
}
// the arrival's flicker: [z^5 + z, Cayley] at x1 glided from plane 0 to 2 on the fixed clock, every frame from x FLIP_FROM to rest
{
  const ns = 'sheettieflip' + Date.now();
  const st = { v3: true, v4: true, v5: true, v6: true, alpha: 1, shapes: [], steps: [P5, CAYLEY], nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 90 }, homAll: true };
  await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  await ev(`__cmwSet('alpha', 1), __cmwSet('paths', false), __cmwSet('dc', 'phase'), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }), 1`); await settled({});
  await ev('__cmwSteps({ T: 0 }), 1'); await settled({});
  await settled({ max: 180000, until: `!__cmwSteps().moving && __cmwSvFixed() && ${drawn}` });
  // (the twentieths the arrival's frames from x FLIP_FROM draw, made at rest first)
  const tw = await twentieths([FLIP_FROM, 1.99]);
  await ev(`(() => { const c = document.getElementById('canvasL'), g = c.getContext('2d'), R = window.__fr = { frames: [], done: false }, last = __cmwSteps().planes.length - 1;
    const tick = () => { const x = __cmwSteps().x; if (x >= ${FLIP_FROM}) R.frames.push(g.getImageData(0, 0, c.width, c.height).data);
      if (!__cmwSteps().moving && x >= last) { R.done = true; return; } requestAnimationFrame(tick); };
    __cmwSteps({ clock: 1000 / 60 }); __cmwSteps({ go: last }); requestAnimationFrame(tick); return 1; })()`);
  await settled({ max: 300000, until: 'window.__fr.done', only: true });
  // (the map's critical values in view at rest, in the pane's px: F'(z) = 0 by Newton's method from a SEED x SEED grid; then
  // the pixels that go A -> B -> A over three frames, more than FLIP_LEVELS each way and back within FLIP_BACK)
  const k = await ev(`(() => { const F = __cmwSteps().glideMap, v = __cmwSteps().win, c = document.getElementById('canvasL'), W = c.width, s = v[2] * W / c.clientWidth;
    const div = (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
    const d1 = (z, e = 1e-5) => { const p = F(z[0] + e, z[1]), m = F(z[0] - e, z[1]); return [(p[0] - m[0]) / (2 * e), (p[1] - m[1]) / (2 * e)]; };
    const d2 = (z, e = 1e-3) => { const p = d1([z[0] + e, z[1]]), m = d1([z[0] - e, z[1]]); return [(p[0] - m[0]) / (2 * e), (p[1] - m[1]) / (2 * e)]; };
    const crit = [];
    for (let i = 0; i < ${SEED}; i++) for (let j = 0; j < ${SEED}; j++) { let z = [-3 + 6 * (i + 0.5) / ${SEED}, -3 + 6 * (j + 0.5) / ${SEED}];
      for (let q = 0; q < 40 && z.every(Number.isFinite); q++) { const t = div(d1(z), d2(z)); z = [z[0] - t[0], z[1] - t[1]]; }
      const g = d1(z); if (!z.every(Number.isFinite) || Math.hypot(g[0], g[1]) > 1e-6) continue;
      const w = F(z[0], z[1]), px = [W / 2 + (w[0] - v[0]) * s, c.height / 2 - (w[1] - v[1]) * s];
      if (px[0] >= 0 && px[1] >= 0 && px[0] < W && px[1] < c.height && !crit.some((q) => Math.hypot(q[0] - px[0], q[1] - px[1]) < 1)) crit.push(px); }
    const Fr = window.__fr.frames, D = (A, B, i) => Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2]));
    const out = [], inside = [], at = [];
    for (let f = 0; f + 2 < Fr.length; f++) { let o = 0, n = 0; const A = Fr[f], B = Fr[f + 1], C = Fr[f + 2];
      for (let i = 0; i < A.length; i += 4) if (D(A, B, i) > ${FLIP_LEVELS} && D(B, C, i) > ${FLIP_LEVELS} && D(A, C, i) <= ${FLIP_BACK}) {
        const x = (i / 4) % W + 0.5, y = Math.floor(i / 4 / W) + 0.5;
        if (crit.some((q) => Math.hypot(q[0] - x, q[1] - y) < ${FLIP_BRANCH_PX})) n++; else { o++; if (at.length < 8) at.push([x, y, f]); } }
      out.push(o); inside.push(n); }
    return { frames: Fr.length, crit: crit.map((q) => q.map((u) => +u.toFixed(1))), flips: out, total: out.reduce((a, b) => a + b, 0), byBranch: inside, byBranchTotal: inside.reduce((a, b) => a + b, 0), at }; })()`);
  const r = info.flip = Object.assign(k, { twentieths: Object.assign({ at: tw }, await twentiethTimes()) });
  ok(`flicker: control: the twentieths the arrival's frames draw (${tw.map((a) => a && a.role).join(', ')}) are made before the glide`, tw.every((a) => a && a.done), r.twentieths);
  ok(`flicker: control: the arrival's frames from x ${FLIP_FROM} recorded (at least ${FLIP_MIN_FRAMES}), and the map's critical values in view found`, k.frames >= FLIP_MIN_FRAMES && k.crit.length > 0, r);
  ok(`flicker: over the arrival at x1, at most ${FLIP_MAX} pixels farther than ${FLIP_BRANCH_PX} px from a critical value go A -> B -> A`, k.total <= FLIP_MAX, r);
}
ok('fold: a critical value of the frame\'s map lies in the x1 view (the fold\'s page is centred on it)', !!info.foldAt, info.foldAt);
return { pass: fails.length === 0, fails, info };
