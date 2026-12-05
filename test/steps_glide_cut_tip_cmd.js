// A glide's frame drawn by the carried meshes beside the log-polar preimage grids at a cut's tip (#3016): the steps z^2,
// Joukowski and the square root (its cut at 180 degrees), the source window at scale SCALE, Everywhere, colour from z,
// the strokes, paths and lines off, Opacity 85 %, the thread parked at each of CASES' u, each read once the fix-up
// (__cmwSvFixed) and the frame's grids (__cmwSteps().ready.ready) are in, and again once the frame their landing
// redraws is in. The grids lie about the square root's branch points on the source plane (z^4 = -1), and the plain
// ring's cells about them, drawn in front of the grids, lay a fan of both sheets across the cut's tip; the ring leaves
// out those whose parts past clipWin a grid holds or that land off the view (svPreLpRing). The frame by the carried
// meshes (__cmwForceForward ['__svGlide']) against the exact frame (the inverse pass) at the same u:
// - the pixels more than TOL levels apart (largest channel) in the frame, at most CASES' frame, and in the box TIP about
//   the cut's tip (fractions of the canvas, rows from the top), at most CASES' tip (on llvmpipe, with the ring's cells
//   drawn: 2,808 and 1,172 at u 2.7, 6,332 and 1,986 at u 2.5; with them left out 1,838 and 249, and 2,026 and 173);
// - the pixels left clear: where the exact frame has colour (some channel at most PAPER) and the carried meshes' frame
//   has paper (every channel past PAPER), at most CLEAR_MAX more than CLEAR_BASE, those with the ring's cells drawn
//   (measured on #3023's head a2b62a1e0), the pixels within a pixel of a grid's sector edge (its rays from c at t0 and
//   t1, pre.lp's es, by the grids' map, pre.lp's map) and the rest apart: the rest at most CLEAR_MAX more (155 and 17;
//   with them left out 156 and 23), so a cell left out that nothing draws fails; the edge's at most EDGE_MAX more (66
//   and 3; with them left out 68 and 52): the image's boundary against paper at the sector edge's image, whose AA pixel
//   the grids' cells sometimes leave uncovered where the exact frame covers it in part; the ring's cells left out
//   covered it at u 2.5 (a diagonal from (325, 261) to (395, 331) on the 848 x 720 canvas, rows from the top). #3105
//   brings that count to 0;
// - the first frame that reads ready and fixed at the forced park (an animation frame from the park on, whose watch
//   runs before the frame the park asks for) is the still frame: it draws the same grids (pre.lp.grids) and no pixel
//   is more than TOL levels apart (#3155: a grid built and its frame not yet drawn is not ready);
// - controls: the exact frame is the inverse pass's and the forced one the carried meshes', read with the fix-up in,
//   drawing log-polar grids (pre.lp.grids, more than 0), with the ring's cells left out for them (pre.lp.ring, more than
//   0), and the sector edges' pixels found (more than 0).
// Each page is opened in the steps view (test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const SCALE = 700, ALPHA = 0.85, TOL = 6, PAPER = 235, TIP = { x0: 390 / 848, x1: 510 / 848, y0: 275 / 720, y1: 445 / 720 };
const CASES = [{ u: 2.7, frame: 2500, tip: 600 }, { u: 2.5, frame: 4000, tip: 600 }];
// (EDGE_MAX: the boundary's AA pixels at the sector edge's image that the exact frame covers in part (some channel at
// most PAPER) and the carried meshes leave paper, a mismatch with the exact frame, which #3105 brings to 0; not a
// tolerance)
const CLEAR_BASE = { 2.7: { rest: 155, edge: 66 }, 2.5: { rest: 17, edge: 3 } }, CLEAR_MAX = 25, EDGE_MAX = 70;
// (a sector edge's ray sampled EDGE_N times over EDGE_OCT octaves in from r2; a step of its image over EDGE_GAP px is a cut)
const EDGE_N = 1920, EDGE_OCT = 30, EDGE_GAP = 40;
await view(1440, 900, false, false);
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const STEPS = [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'joukowski', params: {}, on: true }, { type: 'root', params: { n: 2, cut: 180, k: 0 }, on: true }];
await openSteps(PORT, STEPS, { shapes: [], srcView: { cx: 0, cy: 0, s: SCALE } });
await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', T: 0, bare: true }); 1`);
// (the grids' landing draws the frame again, which asks for its own fix-up: the second wait reads that frame's)
const ready = '__cmwSvFixed() && __cmwSteps().ready.ready';
const parked = (u) => `GLR.pendingLinks === 0 && Math.abs(__cmwSvX() - ${u}) < 1e-9 && ${UNHELD} && !!__cmwSteps().glide && Math.abs(__cmwSteps().glide.u - ${u - 2}) < 1e-6 && ${ready}`;
// (first: an animation frame from the park on reads the first time that the wait below would pass, and keeps the pane's
// pixels then as __heldPx[first] and the grids its frame drew as window.__firstLp[first])
const park = async (u, first = null) => {
  const watch = first ? `(() => { const tag = ${JSON.stringify(first)}; (window.__firstLp || (window.__firstLp = {}))[tag] = null;
    const tick = () => { if (!(${parked(u)})) { requestAnimationFrame(tick); return; }
      const c = document.getElementById('canvasL'), lp = __cmwSteps().pre.lp;
      (window.__heldPx || (window.__heldPx = {}))[tag] = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      window.__firstLp[tag] = lp ? lp.grids : 0; };
    requestAnimationFrame(tick); })();` : '';
  await ev(`${watch} __cmwSet('alpha', ${ALPHA}); __cmwSteps({ park: ${u} }); 1`);
  const r = await settled({ max: 90000, until: parked(u) });
  return r.ok && (await settled({ max: 60000, until: ready })).ok;
};
const rec = '(() => { const q = __cmwSteps(); return { path: q.glide && q.glide.path, grids: q.pre.last, lp: q.pre.lp, fixed: __cmwSvFixed() }; })()';
for (const { u, frame, tip } of CASES) {
  const at = `u ${u}`;
  await ev('__cmwForceForward([]); 1');
  ok(`${at}: parked`, await park(u), null);
  ok(`${at}: the exact frame is still`, await grab(at + ' exact'), null);
  const g0 = await ev(rec);
  await ev(`__cmwForceForward(['__svGlide']); 1`);
  ok(`${at}: parked, the carried meshes forced`, await park(u, at + ' first'), null);
  ok(`${at}: the carried meshes' frame is still`, await grab(at + ' mesh'), null);
  const g1 = await ev(rec);
  // (the first frame that read ready and fixed against the still one: its grids and the pixels more than TOL apart)
  const first = await ev(`(() => { const a = window.__heldPx[${JSON.stringify(at + ' first')}], b = window.__heldPx[${JSON.stringify(at + ' mesh')}];
    if (!a || !b || a.length !== b.length) return null;
    let apart = 0; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > ${TOL}) apart++;
    return { lp: window.__firstLp[${JSON.stringify(at + ' first')}], apart }; })()`);
  // (the pixels within a pixel of the grids' sector edges' images: window.__edgeMask, and their count)
  const edgePx = await ev(`(() => { const c = document.getElementById('canvasL'), W = c.width, H = c.height, m = __cmwCards().main, v = m.view, k = v.s * m.dpr, lp = __cmwSteps().pre.lp, M = new Uint8Array(W * H);
    window.__edgeMask = M;
    if (!lp || !lp.map) return 0;
    const px = (p) => p && [W / 2 + (p[0] - v.cx) * k, H / 2 - (p[1] - v.cy) * k];
    const mark = (x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = Math.round(x) + dx, Y = Math.round(y) + dy; if (X >= 0 && Y >= 0 && X < W && Y < H) M[Y * W + X] = 1; } };
    lp.cs.forEach((cc, i) => { const [t0, t1, r2] = lp.es[i];
      for (const th of [t0, t1]) {
        const pts = [];
        for (let j = 0; j <= ${EDGE_N}; j++) { const r = r2 * Math.pow(2, -${EDGE_OCT} * j / ${EDGE_N}); pts.push([cc[0] + r * Math.cos(th), cc[1] + r * Math.sin(th)]); }
        const ws = __cmwEval('cpuMap', lp.map, pts).map(px);
        for (let j = 1; j < ws.length; j++) { const a = ws[j - 1], b = ws[j]; if (!a || !b) continue; const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])); if (n > ${EDGE_GAP}) continue; for (let t = 0; t <= n; t++) mark(a[0] + (b[0] - a[0]) * t / Math.max(n, 1), a[1] + (b[1] - a[1]) * t / Math.max(n, 1)); }
      } });
    return M.reduce((t, x) => t + x, 0); })()`);
  await ev('__cmwForceForward([]); 1');
  // (the pixels apart in the frame and in the tip's box, and those left clear)
  const n = await ev(`(() => { const a = window.__heldPx[${JSON.stringify(at + ' exact')}], b = window.__heldPx[${JSON.stringify(at + ' mesh')}], c = document.getElementById('canvasL'), W = c.width, H = c.height;
    const bx0 = Math.round(${TIP.x0} * W), bx1 = Math.round(${TIP.x1} * W), by0 = Math.round(${TIP.y0} * H), by1 = Math.round(${TIP.y1} * H);
    let apart = 0, tip = 0, clear = 0, edge = 0; const E = window.__edgeMask;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = 4 * (y * W + x), paperA = a[i] > ${PAPER} && a[i + 1] > ${PAPER} && a[i + 2] > ${PAPER}, paperB = b[i] > ${PAPER} && b[i + 1] > ${PAPER} && b[i + 2] > ${PAPER};
      if (!paperA && paperB) { clear++; if (E[y * W + x]) edge++; }
      if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) <= ${TOL}) continue;
      apart++;
      if (x >= bx0 && x <= bx1 && y >= by0 && y <= by1) tip++;
    }
    return { W, H, apart, tip, clear, edge, rest: clear - edge }; })()`);
  const r = info[at] = { exact: g0, mesh: g1, n, edgePx, first };
  ok(`${at}: the first frame that reads ready and fixed at the park draws the grids the still frame draws (pre.lp.grids)`, !!first && first.lp === (g1.lp && g1.lp.grids), r);
  ok(`${at}: the first frame that reads ready and fixed at the park is the still frame: no pixel more than ${TOL} levels apart`, !!first && first.apart === 0, r);
  ok(`${at}: control: the exact frame is the inverse pass's`, g0.path === 'inverse', r);
  ok(`${at}: control: the forced frame is the carried meshes', read with the fix-up in, drawing log-polar grids (pre.lp.grids > 0) with the ring's cells left out for them (pre.lp.ring > 0)`, g1.path === 'mesh' && g1.fixed === true && g1.grids > 0 && !!g1.lp && g1.lp.grids > 0 && g1.lp.ring > 0, r);
  ok(`${at}: at most ${frame} pixels of the carried meshes' frame more than ${TOL} levels from the exact frame`, n.apart <= frame, r);
  ok(`${at}: in the box about the cut's tip, at most ${tip} pixels more than ${TOL} levels apart`, n.tip <= tip, r);
  ok(`${at}: control: the grids' sector edges' pixels found`, edgePx > 0, r);
  ok(`${at}: off the sector edges, at most ${CLEAR_MAX} more pixels left clear (paper where the exact frame has colour) than with nothing left out (${CLEAR_BASE[u].rest})`, n.rest <= CLEAR_BASE[u].rest + CLEAR_MAX, r);
  ok(`${at}: within a pixel of the grids' sector edges, at most ${EDGE_MAX} more left clear than with nothing left out (${CLEAR_BASE[u].edge}; the boundary's AA pixels #3105 brings to 0)`, n.edge <= CLEAR_BASE[u].edge + EDGE_MAX, r);
}
return { pass: fails.length === 0, fails, info };
