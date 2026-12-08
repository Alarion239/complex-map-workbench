// A glide's frame drawn by the carried meshes at a cut's tip inside clipWin (#3219), Everywhere, colour from z, the
// strokes, paths and lines off. At a branch point of the frame's map inside clipWin the whole plane's cell and the
// polar ring's cells about it straddle the cut's start: a notch at the tip and shards of the other sheet along the cut's
// first pixels. An apex grid about each, log-polar with a seam clear of the cut on each ring, built for the glide's
// twentieth and moved each frame to the frame's own branch point (svPreApex, svApexFit), draws the disc about it. Each
// case of CASES opens a chain (ROOT: z^2, Joukowski and the square root, its branch points z^4 = -1 standing still;
// ASIN: z^2 and arcsin, whose glide zooms arcsin in, its branch points z^2 = +-1/t moving with t) at the source
// window's scale s and parks the thread at each of its places u at each opacity a; the frame by the carried meshes
// (__cmwForceForward ['__svGlide']) against the exact frame (the inverse pass) at the same u, each read once the
// fix-up and the frame's grids are in:
// - the pixels more than TOL levels apart (largest channel) at most n6, and more than FAR levels apart at most n40, in
//   the box TIP about the canvas's centre (ROOT: the cut's tip; measured on llvmpipe at s 44: 74 and 10 at full
//   opacity, 102 and 7 at 85 %, without the apex grids 283 and 133, 295 and 122) or the whole frame (ASIN: 179 and 67
//   at u 1.7, 1,469 and 75 at u 1.73; without them 1,109 and 744, 2,213 and 666);
// - an apex grid about each of the four branch points (pre.lp.apex 4), each centred on the frame's own (cc) and none
//   left out of a frame for want of one (__svPathStats.apexDrop 0): at ASIN's u 1.73, between the glide's twentieths
//   (SV_RING_Q), the centre is the frame's own, off the twentieth's grid's;
// - at s 22 the discs would reach each other and the pole at 0 at three cells: no two discs overlap;
// - the stray of the grids' cells (#3293's measure): on each cell's three edges (outward, anticlockwise and the diagonal
//   its two triangles share) the image of the points at 1/4, 1/2 and 3/4 of the edge lies at most STRAY device px from
//   the chord of its ends' images, which the frame draws; and the wedge about the cut that the grid's seam columns
//   leave clear (their margins past the cut, so none reaches across it) less than GAP px wide;
// - at 85 %, no pixel of a disc's edge band (its points within 2h inside its radius, h the whole plane's cell, with each
//   one's neighbours) that the frame without the grids has right (within TOL of the exact frame) and the frame with them
//   has wrong, where at full opacity the two agree: there the whole plane's or the ring's triangles that reach into the
//   disc draw the layer and the grid's fragments, copies, drop out, so no point is blended twice (measured 0, and 18 the
//   other way about: band pixels the grids put right at 85 % only);
// - controls: the forced frame is the carried meshes', read with the fix-up in; the exact frame the inverse pass's.
// Each page is opened in the steps view (test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const TOL = 6, FAR = 40, TIP = 80, STRAY = 1, GAP = 0.5;
const ROOT = [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'joukowski', params: {}, on: true }, { type: 'root', params: { n: 2, cut: 180, k: 0 }, on: true }];
const ASIN = [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'arcsin', params: {}, on: true }];
const CASES = [
  { name: 'root', steps: ROOT, s: 44, box: true, at: [{ u: 2.7, a: 1, n6: 160, n40: 50, stray: true }, { u: 2.7, a: 0.85, n6: 160, n40: 50, band: true }, { u: 2.73, a: 1, n6: 160, n40: 50 }] },
  { name: 'root', steps: ROOT, s: 22, box: true, apart: true, at: [{ u: 2.7, a: 1, n6: 160, n40: 50, stray: true }] },
  { name: 'arcsin', steps: ASIN, s: 44, box: false, at: [{ u: 1.7, a: 1, n6: 400, n40: 150 }, { u: 1.73, a: 1, n6: 1800, n40: 150, moved: true }] },
];
await view(1440, 900, false, false);
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const ready = '__cmwSvFixed() && __cmwSteps().ready.ready';
// (parked at u, read once the frame's fix-up and grids are in; from u - 0.1, so each read is a frame of its own)
const park = async (u) => {
  for (const x of [u - 0.1, u]) {
    await ev(`__cmwSteps({ park: ${x} }); 1`);
    const r = await settled({ max: 90000, until: `GLR.pendingLinks === 0 && Math.abs(__cmwSvX() - ${x}) < 1e-9 && ${UNHELD} && !!__cmwSteps().glide && Math.abs(__cmwSteps().glide.u - (${x} - Math.floor(${x}))) < 1e-6 && ${ready}` });
    if (!r.ok || !(await settled({ max: 60000, until: ready })).ok) return false;
  }
  return true;
};
// (the frame's pixels, RGBA, kept in the page by name; the counts apart between two of them in the box TIP about the centre or the whole frame)
const keep = (name) => ev(`(() => { const c = document.getElementById('canvasL'); (window.__apexPx = window.__apexPx || {})[${JSON.stringify(name)}] = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; return 1; })()`);
const apart = (a, b, box, mask = null) => ev(`(() => { const A = __apexPx[${JSON.stringify(a)}], B = __apexPx[${JSON.stringify(b)}], c = document.getElementById('canvasL'), W = c.width, H = c.height, M = ${mask ? `window[${JSON.stringify(mask)}]` : 'null'};
  const x0 = ${box} ? W / 2 - ${TIP / 2} : 0, x1 = ${box} ? W / 2 + ${TIP / 2} : W, y0 = ${box} ? H / 2 - ${TIP / 2} : 0, y1 = ${box} ? H / 2 + ${TIP / 2} : H;
  let n6 = 0, n40 = 0; const at = [];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    if (M && !M[y * W + x]) continue;
    const i = 4 * (y * W + x), d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2]));
    if (d > ${TOL}) { n6++; if (M) at.push(y * W + x); }
    if (d > ${FAR}) n40++;
  }
  if (M) window[${JSON.stringify(mask)} + 'At'] = at;
  return { n6, n40 }; })()`);
const rec = '(() => { const q = __cmwSteps(); return { path: q.glide && q.glide.path, lp: q.pre.lp, fixed: __cmwSvFixed(), drop: (window.__svPathStats || {}).apexDrop || 0 }; })()';
// (the grids' cells' stray, device px: the largest, and how many edge points lie past STRAY, by the grids' map)
const strayOf = () => ev(`(() => { const lp = __cmwSteps().pre.lp, m = __cmwCards().main, k = m.view.s * m.dpr;
  let max = 0, over = 0, n = 0;
  for (const A of lp.apexes) {
    const c = A.cc || A.c;
    const at = (i, j) => { const r = A.radii[i], th = A.seams[i] + j * A.dts[i]; return [c[0] + r * Math.cos(th), c[1] + r * Math.sin(th)]; };
    const pts = [], edges = [];
    for (let i = 0; i < A.NR && A.radii[i] < A.rA; i++) for (let j = 0; j < A.NT; j++) {
      const a = at(i, j);
      for (const q of [at(i, j + 1), at(i + 1, j), at(i + 1, j + 1)]) {
        edges.push(pts.length);
        pts.push(a, q);
        for (const f of [0.25, 0.5, 0.75]) pts.push([a[0] + f * (q[0] - a[0]), a[1] + f * (q[1] - a[1])]);
      }
    }
    const W = __cmwEval('cpuMap', lp.map, pts);
    for (const e of edges) {
      const p = W[e], q = W[e + 1];
      if (!p || !q) continue;
      const dx = q[0] - p[0], dy = q[1] - p[1], L2 = dx * dx + dy * dy;
      for (let f = 2; f <= 4; f++) {
        const w = W[e + f];
        if (!w) continue;
        const s = L2 > 0 ? Math.max(0, Math.min(1, ((w[0] - p[0]) * dx + (w[1] - p[1]) * dy) / L2)) : 0, d = Math.hypot(w[0] - p[0] - s * dx, w[1] - p[1] - s * dy) * k;
        n++; max = Math.max(max, d); if (d > ${STRAY}) over++;
      }
    }
  }
  return { max, over, n }; })()`);
// (the pixels of the discs' edge bands, window.__apexBand: each disc's points from rA - 2h to rA, by the grids' map,
// each with its pixel's neighbours; their count)
const bandMask = () => ev(`(() => { const lp = __cmwSteps().pre.lp, m = __cmwCards().main, v = m.view, k = v.s * m.dpr, c = document.getElementById('canvasL'), W = c.width, H = c.height, M = new Uint8Array(W * H);
  window.__apexBand = M;
  for (const A of lp.apexes) {
    const cc = A.cc || A.c, pts = [];
    for (let i = 0; i <= 16; i++) for (let j = 0; j < 720; j++) { const r = A.rA - 2 * A.h * i / 16, th = 2 * Math.PI * j / 720; pts.push([cc[0] + r * Math.cos(th), cc[1] + r * Math.sin(th)]); }
    for (const p of __cmwEval('cpuMap', lp.map, pts)) {
      if (!p) continue;
      const X0 = Math.round(W / 2 + (p[0] - v.cx) * k), Y0 = Math.round(H / 2 - (p[1] - v.cy) * k);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = X0 + dx, Y = Y0 + dy; if (X >= 0 && Y >= 0 && X < W && Y < H) M[Y * W + X] = 1; }
    }
  }
  return M.reduce((t, x) => t + x, 0); })()`);
for (const C of CASES) {
  await openSteps(PORT, C.steps, { shapes: [], srcView: { cx: 0, cy: 0, s: C.s } });
  await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', T: 0, bare: true }); window.__svPathStats = {}; 1`);
  for (const P of C.at) {
    const at = `${C.name} s ${C.s}, u ${P.u}, opacity ${P.a}`, tag = `${C.name}${C.s}u${P.u}a${P.a}`;
    await ev(`__cmwSet('alpha', ${P.a}); __cmwForceForward([]); 1`);
    ok(`${at}: the exact frame is parked`, await park(P.u), null);
    const g0 = await ev(rec);
    await keep(tag + 'E');
    await ev("__cmwForceForward(['__svGlide']); 1");
    ok(`${at}: the carried meshes' frame is parked`, await park(P.u), null);
    const g1 = await ev(rec);
    await keep(tag + 'M');
    const n = await apart(tag + 'E', tag + 'M', C.box);
    const aps = (g1.lp && g1.lp.apexes) || [];
    info[at] = Object.assign({}, n, { path: [g0.path, g1.path], fixed: g1.fixed, apex: g1.lp && g1.lp.apex, drop: g1.drop, grids: aps.map((A) => ({ c: A.c, cc: A.cc, rA: A.rA, NR: A.NR, NT: A.NT, gap: A.gap, drift: A.drift })) });
    ok(`${at}: control: the exact frame is the inverse pass's`, g0.path === 'inverse', g0.path);
    ok(`${at}: control: the forced frame is the carried meshes', with the fix-up in`, g1.path === 'mesh' && g1.fixed === true, info[at]);
    ok(`${at}: an apex grid about each of the four branch points (pre.lp.apex 4), each centred on the frame's own, none left out (apexDrop 0)`, !!g1.lp && g1.lp.apex === 4 && aps.every((A) => !!A.cc) && g1.drop === 0, info[at]);
    ok(`${at}: at most ${P.n6} pixels more than ${TOL} levels from the exact frame (${C.box ? 'the cut\'s tip' : 'the frame'})`, n.n6 <= P.n6, n);
    ok(`${at}: at most ${P.n40} pixels more than ${FAR} levels from the exact frame (${C.box ? 'the cut\'s tip' : 'the frame'})`, n.n40 <= P.n40, n);
    ok(`${at}: the wedge about each grid's cut that no cell draws is under ${GAP} px wide`, aps.length > 0 && aps.every((A) => A.gap < GAP), info[at].grids);
    if (P.moved) ok(`${at}: between twentieths each grid is moved to the frame's own branch point, off its twentieth's`, aps.length > 0 && aps.every((A) => Math.hypot(A.cc[0] - A.c[0], A.cc[1] - A.c[1]) > 1e-6), info[at].grids);
    if (C.apart) ok(`${at}: no two apex discs overlap`, aps.every((A, i) => aps.every((B, j) => j <= i || Math.hypot(A.cc[0] - B.cc[0], A.cc[1] - B.cc[1]) >= A.rA + B.rA - 1e-9)), info[at].grids);
    if (P.stray) {
      const st = await strayOf();
      info[at].stray = st;
      ok(`${at}: the apex grids' cells stray at most ${STRAY} device px from their chords (#3293's measure)`, st.n > 0 && st.over === 0, st);
    }
    if (P.band) {
      // (the same place without the apex grids, at full opacity and at this one: a band pixel where the two agree at full
      // opacity, and at this one the frame without the grids is the exact frame's but the frame with them is not, is one
      // the grid's fragments blend into over the layer the whole plane's or the ring's cells draw; fixed: the pixels the
      // other way about, where the grid's copy stands in for those cells' sheet across the cut)
      const px = await bandMask(), full = `${C.name}${C.s}u${P.u}a1M`;
      for (const a of [1, P.a]) { await ev(`__cmwSteps({ preGrids: false }); __cmwSet('alpha', ${a}); 1`); ok(`${at}: the frame without apex grids is parked (opacity ${a})`, await park(P.u), null); await keep(`${tag}N${a}`); }
      await ev(`__cmwSteps({ preGrids: true }); __cmwSet('alpha', ${P.a}); 1`);
      const twice = await ev(`(() => { const M = window.__apexBand, P = __apexPx, A = P[${JSON.stringify(tag + 'M')}], N = P[${JSON.stringify(tag + 'N' + P.a)}], E = P[${JSON.stringify(tag + 'E')}], A1 = P[${JSON.stringify(full)}], N1 = P[${JSON.stringify(tag + 'N1')}];
        const d = (X, Y, i) => Math.max(Math.abs(X[i] - Y[i]), Math.abs(X[i + 1] - Y[i + 1]), Math.abs(X[i + 2] - Y[i + 2]));
        let n = 0, fixed = 0; for (let p = 0; p < M.length; p++) { if (!M[p]) continue; const i = 4 * p; if (d(A1, N1, i) > ${TOL}) continue; if (d(A, E, i) > ${TOL} && d(N, E, i) <= ${TOL}) n++; if (d(A, E, i) <= ${TOL} && d(N, E, i) > ${TOL}) fixed++; } return { n, fixed }; })()`);
      info[at].band = { px, twice };
      ok(`${at}: no pixel of the discs' edge bands blended by both the apex grid and the whole plane's or the ring's cells`, px > 0 && twice.n === 0, info[at].band);
    }
  }
}
await ev("__cmwForceForward([]); __cmwSet('alpha', 1); 1");
return { pass: fails.length === 0, fails, info };
