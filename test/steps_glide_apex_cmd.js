// A glide's frame drawn by the carried meshes at a cut's tip inside clipWin (#3219): the steps z^2, Joukowski and the
// square root (its cut at 180 degrees), Everywhere, colour from z, the strokes, paths and lines off. The square root's
// branch points pulled back, z^4 = -1, lie inside clipWin, and at the tip of the cut's image the whole plane's cell and
// the polar ring's cells about each straddle the cut's start: a notch at the tip and shards of the other sheet along the
// cut's first pixels. An apex grid about each, log-polar with a seam on the cut on each ring and centred on the frame's
// own branch point (svPreApex, svApexFit), draws the disc about it. For each of CASES (the source window's scale s, the
// thread parked at u, the opacity a), the frame by the carried meshes (__cmwForceForward ['__svGlide']) against the exact
// frame (the inverse pass) at the same u, each read once the fix-up and the frame's grids are in:
// - in the box TIP about the cut's tip (80 x 80 px about the canvas's centre), the pixels more than TOL levels apart
//   (largest channel) at most CASES' tip, and more than FAR levels apart at most CASES' far (measured on llvmpipe at s 44:
//   101 and 22 at full opacity, 102 and 25 at 85 %; without the apex grids 283 and 133, 295 and 122);
// - u 2.73 lies between the glide's twentieths (SV_RING_Q), whose grids the idle job builds: the frame's grids are
//   centred on its own branch points (pre.lp.apexes' cc);
// - at s 22 the discs would reach each other and the pole at 0 at three cells: each disc's radius is at most half the
//   distance to the frame's nearest other singular point, so no two discs overlap;
// - the stray of the grids' cells (#3293's measure, the outline's ruling there): on each cell's three edges (outward,
//   anticlockwise and the diagonal its two triangles share) the image of the points at 1/4, 1/2 and 3/4 of the edge lies
//   at most STRAY device px from the chord of its ends' images, which the frame draws, and the wedge about the cut that the
//   grid's seam columns leave clear (their margins past the cut, so none reaches across it) less than GAP px wide;
// - controls: the forced frame is the carried meshes', read with the fix-up in, drawing an apex grid about each of the
//   four branch points (pre.lp.apex 4), and the exact frame the inverse pass's.
// Each page is opened in the steps view (test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const TOL = 6, FAR = 40, TIP = 80, STRAY = 1, GAP = 0.5;
const CASES = [{ s: 44, u: 2.7, a: 1, tip: 160, far: 50, stray: true }, { s: 44, u: 2.7, a: 0.85, tip: 160, far: 50 }, { s: 44, u: 2.73, a: 1, tip: 160, far: 50 }, { s: 22, u: 2.7, a: 1, tip: 160, far: 50, apart: true, stray: true }];
await view(1440, 900, false, false);
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const STEPS = [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'joukowski', params: {}, on: true }, { type: 'root', params: { n: 2, cut: 180, k: 0 }, on: true }];
const ready = '__cmwSvFixed() && __cmwSteps().ready.ready';
// (parked at u, read once the frame's fix-up and grids are in; from u - 0.1, so each read is a frame of its own)
const park = async (u) => {
  for (const x of [u - 0.1, u]) {
    await ev(`__cmwSteps({ park: ${x} }); 1`);
    const r = await settled({ max: 90000, until: `GLR.pendingLinks === 0 && Math.abs(__cmwSvX() - ${x}) < 1e-9 && ${UNHELD} && !!__cmwSteps().glide && Math.abs(__cmwSteps().glide.u - ${x - 2}) < 1e-6 && ${ready}` });
    if (!r.ok || !(await settled({ max: 60000, until: ready })).ok) return false;
  }
  return true;
};
const tip = () => ev(`(() => { const c = document.getElementById('canvasL'), W = c.width, H = c.height; return Array.from(c.getContext('2d').getImageData(W / 2 - ${TIP / 2}, H / 2 - ${TIP / 2}, ${TIP}, ${TIP}).data); })()`);
const rec = '(() => { const q = __cmwSteps(); return { path: q.glide && q.glide.path, lp: q.pre.lp, fixed: __cmwSvFixed() }; })()';
// (the grids' cells' stray, device px: the largest, and how many edge points lie past STRAY, by the grids' map)
const strayOf = () => ev(`(() => { const lp = __cmwSteps().pre.lp, m = __cmwCards().main, k = m.view.s * m.dpr;
  let max = 0, over = 0, n = 0; const where = [];
  for (const A of lp.apexes) {
    const c = A.cc || A.c, dl = Math.log(A.r2 / A.r1) / A.NR;
    const at = (i, j) => { const r = A.r1 * Math.exp(i * dl), th = A.seams[i] + j * A.dts[i]; return [c[0] + r * Math.cos(th), c[1] + r * Math.sin(th)]; };
    const pts = [], edges = [];
    for (let i = 0; i < A.NR && A.r1 * Math.exp(i * dl) < A.rA; i++) for (let j = 0; j < A.NT; j++) {
      const a = at(i, j);
      for (const q of [at(i, j + 1), at(i + 1, j), at(i + 1, j + 1)]) {
        const e = pts.length;
        pts.push(a, q);
        for (const f of [0.25, 0.5, 0.75]) pts.push([a[0] + f * (q[0] - a[0]), a[1] + f * (q[1] - a[1])]);
        edges.push([e, i, j]);
      }
    }
    const W = __cmwEval('cpuMap', lp.map, pts);
    for (const [e, ei, ej] of edges) {
      const p = W[e], q = W[e + 1];
      if (!p || !q) continue;
      const dx = q[0] - p[0], dy = q[1] - p[1], L2 = dx * dx + dy * dy;
      for (let f = 2; f <= 4; f++) {
        const w = W[e + f];
        if (!w) continue;
        const s = L2 > 0 ? Math.max(0, Math.min(1, ((w[0] - p[0]) * dx + (w[1] - p[1]) * dy) / L2)) : 0, d = Math.hypot(w[0] - p[0] - s * dx, w[1] - p[1] - s * dy) * k;
        n++; max = Math.max(max, d); if (d > ${STRAY}) { over++; if (where.length < 40) where.push([ei, ej, A.NT, Math.round(d)]); }
      }
    }
  }
  return { max, over, n, where }; })()`);
let openS = null;
for (const C of CASES) {
  const at = `s ${C.s}, u ${C.u}, opacity ${C.a}`;
  if (openS !== C.s) {
    await openSteps(PORT, STEPS, { shapes: [], srcView: { cx: 0, cy: 0, s: C.s } });
    await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', T: 0, bare: true }); 1`);
    openS = C.s;
  }
  await ev(`__cmwSet('alpha', ${C.a}); __cmwForceForward([]); 1`);
  ok(`${at}: the exact frame is parked`, await park(C.u), null);
  const g0 = await ev(rec), E = await tip();
  await ev("__cmwForceForward(['__svGlide']); 1");
  ok(`${at}: the carried meshes' frame is parked`, await park(C.u), null);
  const g1 = await ev(rec), M = await tip();
  let n6 = 0, n40 = 0;
  for (let i = 0; i < E.length; i += 4) {
    const d = Math.max(Math.abs(E[i] - M[i]), Math.abs(E[i + 1] - M[i + 1]), Math.abs(E[i + 2] - M[i + 2]));
    if (d > TOL) n6++;
    if (d > FAR) n40++;
  }
  const aps = (g1.lp && g1.lp.apexes) || [];
  info[at] = { n6, n40, path: [g0.path, g1.path], fixed: g1.fixed, apex: g1.lp && g1.lp.apex, grids: aps.map((A) => ({ c: A.c, cc: A.cc, rA: A.rA, NR: A.NR, NT: A.NT, gap: A.gap })) };
  ok(`${at}: control: the exact frame is the inverse pass's`, g0.path === 'inverse', g0.path);
  ok(`${at}: control: the forced frame is the carried meshes', with the fix-up in and an apex grid about each branch point (pre.lp.apex 4), each centred on the frame's own`, g1.path === 'mesh' && g1.fixed === true && !!g1.lp && g1.lp.apex === 4 && aps.every((A) => !!A.cc), info[at]);
  ok(`${at}: at the cut's tip at most ${C.tip} pixels more than ${TOL} levels from the exact frame`, n6 <= C.tip, n6);
  ok(`${at}: at the cut's tip at most ${C.far} pixels more than ${FAR} levels from the exact frame`, n40 <= C.far, n40);
  if (C.apart) ok(`${at}: no two apex discs overlap`, aps.every((A, i) => aps.every((B, j) => j <= i || Math.hypot(A.cc[0] - B.cc[0], A.cc[1] - B.cc[1]) >= A.rA + B.rA - 1e-9)), info[at].grids);
  if (C.stray) {
    const st = await strayOf();
    info[at].stray = st;
    ok(`${at}: the apex grids' cells stray at most ${STRAY} device px from their chords (#3293's measure)`, st.n > 0 && st.over === 0, st);
    ok(`${at}: the wedge about each grid's cut that no cell draws is under ${GAP} px wide (pre.lp.apexes' gap)`, aps.length > 0 && aps.every((A) => A.gap < GAP), info[at].grids);
  }
}
await ev("__cmwForceForward([]); __cmwSet('alpha', 1); 1");
return { pass: fails.length === 0, fails, info };
