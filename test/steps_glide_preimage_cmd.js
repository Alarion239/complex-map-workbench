// The steps view's glide frames drawn by the carried meshes where the view's points come from far past clipWin (#2949,
// #2907): √ with its cut at 60°, Everywhere, the colour plane at plane 1, parked at u 0.4 and u 0.15 and zoomed x100 about the
// image of the cut's + lip at |z| = 1. There clipWin settles to the view's own box, a unit from the points the view shows
// (z about e^(i 60°)), which only the whole plane's stretched cells reached, straddling the cut: whole triangles took the other
// branch. The frame drawn by the carried meshes (__cmwForceForward(['__svGlide'])) against the exact pass's: at most
// MAX_OVER of the pixels read (every 4th: x and y even) more than 6 levels apart in a channel. At opacity 1, then 0.85
// (the layers: a sheet the whole plane's mesh and a preimage grid both draw is composited once); then u 0.4 again with
// every grid dropped from GPU memory first (__cmwSteps({ preDrop: true })): its frame makes them again; then with the
// grids bounded at exactly the frame's own (__cmwSteps({ preGpu })): u 0.4, u 0.15, u 0.4, and u 0.4 after quick parks;
// and bounded at one, u 0.4 with the principal sheet alone after both sheets (__cmwSteps({ glideSheets: 1 })); then the
// log, its cut at 180°, a ± pair of sheets drawn in the pane's two halves about the axis, bounded at twice its grids; and
// the log at u 0.4 zoomed x20 about w = -1, whose points lie beside log's branch point at 0 (#2958), where a box's uniform
// cells land tens of pixels across, its cut at 180° and at 60°, at opacity 1 and 0.85, and zoomed out to x1 and x2
// there and about √'s branch point (guards: no log-polar grid drawn), graded there by the pixels left clear; the log
// x20 about -0.4, where below full opacity the band about the sheet key's window keeps whole-plane triangles; sin then
// the log, its grids about copies kπ of the singular points modulo the period; and z^2, Joukowski and √ at x700, its
// grids about √'s branch points pulled back to the source plane, and at x2800, where the view's points lie in discs about
// them too small for the preimage search's samples about clipWin's centre (#3144), as the log's at x80 about -1 do; and Γ,
// whose frame's log-polar grids are bounded together; and z^2, Joukowski and √ at x44, where the polar ring about J(z^2)'s
// pole at 0 and the whole plane's mesh both draw a band of points.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views shard (ci/browser_shards.js)
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const need = (r, what) => { if (r && r.__exc !== undefined) throw new Error(what + ' failed: ' + r.__exc); return r; };
const { MOTION_FIX } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const MAX_OVER = 0.005, ZOOM = 100, S0 = 60;
await view(1200, 800, false, false);
// the one step's scene, Everywhere, the colour plane at plane 1, at rest on plane z
const scene = async (step) => {
  const steps = [].concat(step).map((st) => Object.assign({ on: true }, st));
  await loadView('steps', `gpre${Date.now()}`, { steps, srcView: { cx: 0, cy: 0, s: S0 } });
  const up = await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && __cmwSteps().on && typeof __cmwForceForward === "function"' });
  if (!up.ok) throw new Error('the page hooks are not up: ' + JSON.stringify(up));
  need(await ev("(__cmwSteps({ T: 1 }), __cmwSet('lines', false), __cmwSet('paths', false), __cmwHideStrokes(true), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }), 1)"), 'the scene');
  await settled({ max: 60000, until: '(() => { const s = __cmwSteps(); return !s.moving && s.ready.ready; })()' });
};
// (every 4th pixel of the left pane: x and y even)
const grab = () => ev(`(() => { const c = document.getElementById('canvasL'), W = c.width, H = c.height, d = c.getContext('2d').getImageData(0, 0, W, H).data, out = [];
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) { const i = 4 * (y * W + x); out.push(d[i], d[i + 1], d[i + 2]); }
  return out; })()`);
const parked = async (u, path, x = u, fix = true) => {
  need(await ev(`(__cmwSteps({ park: ${x} }), 1)`), 'the park');
  // (parked mid-glide the thread counts as moving: the frame's record and the settled window instead)
  await settled({ max: 120000, until: `(() => { const g = __cmwSteps().glide; return !__cmwClipWin().pending && !!g && g.path === ${JSON.stringify(path)} && Math.abs(g.u - ${u}) < 1e-6; })()` });
  // (the preimage grids made and built by the idle job, and on a parked frame the tiling's fix-up landed; twice: a frame
  // asks for its meshes' fix-up as it draws them, so until the frame after a grid is built the fix-up asked for is the
  // one without it)
  for (let i = 0; i < 2; i++) {
    await settled({ max: 120000, until: fix ? '__cmwSteps().ready.ready && __cmwSvFixed()' : '__cmwSteps().ready.ready' });
    await settled({ max: 30000 });
  }
  return need(await ev('__cmwSteps().glide.path'), 'the path');
};
// the frame parked at u at opacity alpha, the view zoomed x zoom about w: the exact pass's frame, then the carried meshes'
// (o.lp: a frame that draws a log-polar grid; o.clear: graded also by the pixels the carried meshes' frame leaves clear
// where the exact one inks (at most MAX_OVER of the pixels read), against the frame at opacity 0. Each row records the
// log-polar grids the carried meshes' frame drew and the whole plane's triangles it left out for them,
// __cmwSteps().pre.lp; o.from: the plane the glide leaves, 0 unless given)
const pair = async (name, u, w, zoom, alpha, graded = true, o = {}) => {
  const x = (o.from || 0) + u;
  need(await ev(`(__cmwForceForward([]), __cmwSet('alpha', ${alpha}), __cmwSteps({ go: 0, now: true }), __cmwSet('srcView', ${JSON.stringify({ cx: w[0], cy: w[1], s: S0 * zoom })}), 1)`), 'the view');
  await settled({ max: 60000, until: '!__cmwClipWin().pending' });
  const exactPath = await parked(u, 'inverse', x), exact = await grab();
  need(await ev("(__cmwForceForward(['__svGlide']), 1)"), 'the carried meshes');
  const meshPath = await parked(u, 'mesh', x), mesh = await grab(), lp = await ev('__cmwSteps().pre.lp');
  // (the same frame as a glide in motion draws it: no tiling fix-up)
  need(await ev(`(__cmwSteps({ fix: ${MOTION_FIX} }), 1)`), 'the frame in motion');
  const motionPath = await parked(u, 'mesh', x, MOTION_FIX), motion = await grab();
  need(await ev('(__cmwSteps({ fix: true }), __cmwForceForward([]), 1)'), 'the exact pass back');
  const far = (p, q, i) => Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])) > 6;
  let over = 0, clear = null;
  let overM = 0;
  for (let i = 0; i < exact.length; i += 3) { if (far(exact, mesh, i)) over++; if (far(exact, motion, i)) overM++; }
  if (o.clear) {
    need(await ev("(__cmwSet('alpha', 0), 1)"), 'opacity 0');
    await parked(u, 'inverse', x);
    const blank = await grab();
    need(await ev(`(__cmwSet('alpha', ${alpha}), 1)`), 'the opacity back');
    clear = 0;
    for (let i = 0; i < exact.length; i += 3) if (far(exact, blank, i) && !far(mesh, blank, i)) clear++;
  }
  const n = exact.length / 3, r = info[name] = { w, exactPath, meshPath, motionPath, over, overM, shareM: +(overM / n).toFixed(5), clear, n, share: +(over / n).toFixed(5), lp, clip: await ev('__cmwClipWin().win') };
  ok(`${name}: the exact frame, then the carried meshes' frame`, exactPath === 'inverse' && meshPath === 'mesh', r);
  if (o.lp) ok(`${name}: the carried meshes' frame draws a log-polar grid`, !!lp && lp.grids >= 1, r);
  if (o.clear) ok(`${name}: the carried meshes' frame leaves clear, where the exact one inks, at most ${MAX_OVER} of the pane's pixels read`, clear <= MAX_OVER * n, r);
  if (graded) ok(`${name}: the carried meshes' frame within 6 levels of the exact one but for at most ${MAX_OVER} of its pixels`, over <= MAX_OVER * n, r);
  ok(`${name}: the same frame in motion drawn by the carried meshes`, motionPath === 'mesh', r);
  if (graded) ok(`${name}: in motion, within 6 levels of the exact one but for at most ${MAX_OVER} of its pixels`, overM <= MAX_OVER * n, r);
};
await scene({ type: 'root', params: { n: 2, cut: 60 } });
for (const alpha of [1, 0.85]) {
  for (const u of [0.4, 0.15]) {
    // (the + lip's image at u: z = e^(i (60° + 1e-9)) under the glide's map)
    const th = Math.PI / 3 + 1e-9;
    const w = need(await ev(`__cmwEval('cpuMap', { mode: 1, base: 0, hi: 1, t: ${u} }, [[${Math.cos(th)}, ${Math.sin(th)}]])[0]`), 'the lip');
    await pair(`√, u ${u}, x${ZOOM} on the cut's lip, opacity ${alpha}`, u, w, ZOOM, alpha);
  }
}
// (every grid dropped from GPU memory, as the grids' bound drops those drawn longest ago, then u 0.4's frame drawn
// again, its boxes kept: its grids made again)
{
  const th = Math.PI / 3 + 1e-9;
  const w = need(await ev(`__cmwEval('cpuMap', { mode: 1, base: 0, hi: 1, t: 0.4 }, [[${Math.cos(th)}, ${Math.sin(th)}]])[0]`), 'the lip');
  need(await ev('(__cmwSteps({ preDrop: true }), 1)'), 'the grids dropped');
  await pair(`√, u 0.4, x${ZOOM} on the cut's lip, its grids dropped from GPU memory first`, 0.4, w, ZOOM, 1);
  // (the grids bounded at exactly those u 0.4's frame takes: u 0.4, then u 0.15, whose grids drop u 0.4's, then u 0.4
  // again, its grids made again; then quick parks across u 0.2 to 0.6, as a scrub or a play leaves the frames' wants
  // behind, and u 0.4 once more)
  const n4 = info.preTaken = need(await ev('__cmwSteps().pre.last'), 'the grids u 0.4 takes');
  ok('u 0.4 takes at least one preimage grid', n4 >= 1, n4);
  need(await ev(`(__cmwSteps({ preGpu: ${n4} }), 1)`), 'the bound');
  const lip = async (u) => need(await ev(`__cmwEval('cpuMap', { mode: 1, base: 0, hi: 1, t: ${u} }, [[${Math.cos(th)}, ${Math.sin(th)}]])[0]`), 'the lip');
  await pair(`√, u 0.4, x${ZOOM} on the cut's lip, the grids bounded at the frame's own`, 0.4, w, ZOOM, 1);
  await pair(`√, u 0.15, x${ZOOM} on the cut's lip, the grids bounded at u 0.4's`, 0.15, await lip(0.15), ZOOM, 1);
  await pair(`√, u 0.4, x${ZOOM} on the cut's lip, the bound as it was, after u 0.15`, 0.4, w, ZOOM, 1);
  for (const u of [0.2, 0.3, 0.5, 0.6]) { need(await ev(`(__cmwSteps({ park: ${u} }), 1)`), 'a quick park'); await settled({ max: 400 }); }
  await pair(`√, u 0.4, x${ZOOM} on the cut's lip, the bound as it was, after quick parks across 0.2 to 0.6`, 0.4, w, ZOOM, 1);
  // (the grids bounded at one: u 0.4 with both sheets, then the principal sheet alone, which draws fewer grids: its
  // own made, whichever sheet's the room went to before)
  need(await ev('(__cmwSteps({ preDrop: true, preGpu: 1 }), 1)'), 'the bound at one');
  await pair(`√, u 0.4, x${ZOOM} on the cut's lip, the grids bounded at one, both sheets`, 0.4, w, ZOOM, 1, false);
  need(await ev('(__cmwSteps({ glideSheets: 1 }), 1)'), 'the principal sheet alone');
  await pair(`√, u 0.4, x${ZOOM} on the cut's lip, the grids bounded at one, the principal sheet alone`, 0.4, w, ZOOM, 1);
  need(await ev('(__cmwSteps({ glideSheets: 0, preGpu: null }), 1)'), 'the bound and sheets back');
}
// (a ± pair of sheets with the real axis in the pane: the log with its cut at 180°, sheets k and −k, about the + lip's
// image at u 0.4. Each copy is drawn once in each half of the pane (svTieHalves) and takes the same grids in both,
// counted once: bounded at twice the grids the frame takes, the carried meshes' frame is the unbounded one's, below the
// axis as above it)
await scene({ type: 'log', params: { cut: 180, k: 0 } });
{
  const th = Math.PI + 1e-9, u = 0.4, LOG_S = globalThis.__LOG_S || 360;
  const w = need(await ev(`__cmwEval('cpuMap', { mode: 1, base: 0, hi: 1, t: ${u} }, [[${Math.cos(th)}, ${Math.sin(th)}]])[0]`), 'the lip');
  need(await ev(`(__cmwForceForward(['__svGlide']), __cmwSet('alpha', 1), __cmwSteps({ go: 0, now: true }), __cmwSet('srcView', ${JSON.stringify({ cx: w[0], cy: w[1] / 2, s: LOG_S })}), 1)`), 'the view');
  await settled({ max: 60000, until: '!__cmwClipWin().pending' });
  const path0 = await parked(u, 'mesh'), free = await grab();
  const tie = info.tieLog = need(await ev('__cmwSteps().glide.tie'), 'the halves');
  ok('log, u 0.4: a ± pair of sheets, the axis in the pane', !!tie && tie.pairs >= 1 && tie.row != null, tie);
  const n = info.preTakenLog = need(await ev('__cmwSteps().pre.last'), 'the grids log u 0.4 takes');
  need(await ev(`(__cmwSteps({ go: 0, now: true, preGpu: ${2 * n} }), 1)`), 'the bound');
  const path1 = await parked(u, 'mesh'), bound = await grab();
  need(await ev('(__cmwSteps({ preGpu: null }), __cmwForceForward([]), 1)'), 'the bound and the exact pass back');
  let over = 0;
  for (let i = 0; i < free.length; i += 3) if (Math.max(Math.abs(free[i] - bound[i]), Math.abs(free[i + 1] - bound[i + 1]), Math.abs(free[i + 2] - bound[i + 2])) > 6) over++;
  const r = info['log, u 0.4, the axis in the pane, bounded at twice the frame\'s grids'] = { w, path0, path1, n, over, of: free.length / 3 };
  ok(`log, u 0.4, between the cut's lip and the axis: the carried meshes' frame bounded at twice its grids is the unbounded one's`, path0 === 'mesh' && path1 === 'mesh' && over === 0, r);
}
await pair('log, u 0.4, x20 about -1', 0.4, [-1, 0], 20, 1, true, { lp: true, clear: true });
await pair('log, u 0.4, x20 about -1, opacity 0.85', 0.4, [-1, 0], 20, 0.85, true, { lp: true, clear: true });
// (x80 about -1, where the points the view shows lie in a disc about log's branch point at 0 that falls between the
// preimage search's samples about clipWin's centre, which then found only a wedge of them: #3144)
await pair('log, u 0.4, x80 about -1', 0.4, [-1, 0], 80, 1, true, { lp: true, clear: true });
// (guards, zoomed out about it, x1 and x2: there no log-polar grid is drawn and no triangle left out for one, and the
// carried meshes' frame leaves no pixel clear that the exact one inks)
for (const zoom of [1, 2]) await pair(`log, u 0.4, x${zoom} about -1`, 0.4, [-1, 0], zoom, 1, false, { clear: true });
// (its cut at 60°, which crosses the disc about the branch point that the view shows: no cell across it)
await scene({ type: 'log', params: { cut: 60, k: 0 } });
await pair('log, cut 60°, u 0.4, x20 about -1', 0.4, [-1, 0], 20, 1, true, { lp: true, clear: true });
// (the band about the sheet key's window below full opacity, svLpBand: the log, its cut at 180°, x20 about -0.4, where
// whole-plane triangles the grid holds reach that band; at opacity 0.85 the whole plane's mesh keeps those, fewer left
// out than at 1, and its frame leaves no pixel clear that the exact one inks. The left-out count is the band's red
// (with the band off, 882 at both); the clear grade is not, since with the band off this scene still leaves 0 clear)
await scene({ type: 'log', params: { cut: 180, k: 0 } });
for (const alpha of [1, 0.85]) await pair(`log, u 0.4, x20 about -0.4, opacity ${alpha}`, 0.4, [-0.4, 0], 20, alpha, true, { lp: true, clear: true });
{
  const at1 = info['log, u 0.4, x20 about -0.4, opacity 1'].lp, at85 = info['log, u 0.4, x20 about -0.4, opacity 0.85'].lp;
  ok('log, u 0.4, x20 about -0.4: at opacity 0.85 the whole plane\'s mesh keeps the triangles that reach the key\'s band (fewer left out than at 1)',
    !!at1 && !!at85 && at85.left < at1.left, { at1, at85 });
}
// (a grid about a copy of a singular point modulo the map's period: sin then the log, the glide into the log at u 0.4,
// x20 about the picture of 10⁻³ (beside 0's), whose points come from beside each kπ; the grids about the map's own
// singular points lie at 0 and ±π, each grid's centre is a copy kπ, one of them past those (|k| ≥ 2; without the
// copies, 0 and ±π alone))
await scene([{ type: 'sin', params: {} }, { type: 'log', params: { cut: 180, k: 0 } }]);
{
  const w = need(await ev("__cmwEval('cpuMap', { mode: 1, base: 0, hi: 2, t: 0.4 }, [[1e-3, 0]])[0]"), 'the picture of 1e-3');
  const name = 'sin then log, u 0.4, x20 about the picture of 1e-3';
  await pair(name, 0.4, w, 20, 1, true, { lp: true, clear: true, from: 1 });
  const kOf = ([x, y]) => { const k = Math.round(x / Math.PI); return { k, off: Math.hypot(x - k * Math.PI, y) }; };
  const ks = ((info[name].lp || {}).cs || []).map(kOf);
  ok(`${name}: each log-polar grid is about a copy kπ of a singular point, one past 0 and ±π`,
    ks.length >= 1 && ks.every((q) => q.off < 1e-6) && ks.some((q) => Math.abs(q.k) >= 2), ks);
}
// (guards, √ zoomed out about the picture of its branch point at 0, x1 and x2: no log-polar grid drawn there either,
// and no pixel left clear)
await scene({ type: 'root', params: { n: 2, cut: 60 } });
{
  const w = need(await ev("__cmwEval('cpuMap', { mode: 1, base: 0, hi: 1, t: 0.4 }, [[1e-9, 0]])[0]"), 'the branch point');
  for (const zoom of [1, 2]) await pair(`√, u 0.4, x${zoom} about the branch point's picture`, 0.4, w, zoom, 1, false, { clear: true });
}
// (Γ alone at its glide scene's view (tools/glide_perf.js's gamma: x1.5 about -0.5), parked at u 0.2, where the frame takes
// log-polar grids about the singular points of Γ's inverse, each box beside many of them: the frame's grids together at
// most LP_TOTAL cells, one grid's room for each of a frame's SV_PRE_MAX boxes. Γ has no inverse plan, so its exact pass
// draws the carried meshes too and there is no exact frame to grade against: the row is graded on the cells)
await scene({ type: 'gamma', params: {} });
{
  const name = 'Γ, u 0.2, x1.5 about -0.5', LP_TOTAL = 65536;
  need(await ev(`(__cmwSet('alpha', 1), __cmwSteps({ go: 0, now: true }), __cmwSet('srcView', ${JSON.stringify({ cx: -0.5, cy: 0, s: S0 * 1.5 })}), 1)`), 'the view');
  await settled({ max: 60000, until: '!__cmwClipWin().pending' });
  const path = await parked(0.2, 'mesh'), lp = need(await ev('__cmwSteps().pre.lp'), 'the grids') || {};
  const r = info[name] = { path, grids: lp.grids, cells: lp.cells };
  ok(`${name}: the carried meshes' frame draws log-polar grids`, path === 'mesh' && lp.grids >= 1, r);
  ok(`${name}: the frame's log-polar grids hold at most ${LP_TOTAL} cells together`, lp.cells <= LP_TOTAL, r);
}
// (z^2, Joukowski and the square root, its cut at 180 degrees, x700 about 0, opacity 0.85, parked at 2.7 then 2.5: the
// square root's branch points pulled back to the source plane, z^4 = -1, one beside each of the boxes the view takes;
// each grid's centre is one of them, not the square root's own branch point 0 in its input plane. Each park's tip box
// (TIP, the cut's tip), the carried meshes' frame against the exact one, at most TIP_MAX of it more than 6 levels apart
// (measured: 862 and 1,138; with the grids about 0, 1,053 and 1,200; the uniform grids, 1,213 and 1,439): at u 2.7 a
// bound between the grids about the source-plane points and those about 0, at u 2.5, where those two are too near to
// grade, one below the uniform grids'; and the frame recorded)
{
  const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
  const { grab, UNHELD, asInMotion } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
  const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
  const TIP = { x0: 390, x1: 510, y0: 275, y1: 360 }, TIP_MAX = { 2.7: 950, 2.5: 1420 }, DEEP_MAX = 6000, ARC_MAX = 6000;
  const CUT = { x0: 500, x1: 595, y0: 352, y1: 367 }, CUT_MAX = 50, ready = '__cmwSvFixed() && __cmwSteps().ready.ready';
  await view(1440, 900, false, false);
  await openSteps(PORT, [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'joukowski', params: {}, on: true }, { type: 'root', params: { n: 2, cut: 180, k: 0 }, on: true }], { shapes: [], srcView: { cx: 0, cy: 0, s: 700 } });
  await ev("__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', T: 0, bare: true }); __cmwSet('alpha', 0.85); 1");
  const park = async (u) => {
    await ev(`__cmwSteps({ park: ${u} }); 1`);
    await settled({ max: 90000, until: `GLR.pendingLinks === 0 && Math.abs(__cmwSvX() - ${u}) < 1e-9 && ${UNHELD} && !!__cmwSteps().glide && Math.abs(__cmwSteps().glide.u - ${u - 2}) < 1e-6 && ${ready}` });
    await settled({ max: 60000, until: ready });
  };
  for (const u of [2.7, 2.5]) {
    await ev('__cmwForceForward([]); 1'); await park(u); await grab('e' + u);
    await ev("__cmwForceForward(['__svGlide']); 1"); await park(u); await grab('m' + u);
    const r = await ev(`(() => { const W = document.getElementById('canvasL').width, E = window.__heldPx['e${u}'], M = window.__heldPx['m${u}'], B = ${JSON.stringify(TIP)}; let tip = 0, all = 0;
      for (let i = 0; i < E.length; i += 4) { if (Math.max(Math.abs(E[i] - M[i]), Math.abs(E[i + 1] - M[i + 1]), Math.abs(E[i + 2] - M[i + 2])) <= 6) continue; all++; const p = i / 4, x = p % W, y = (p - x) / W; if (x >= B.x0 && x <= B.x1 && y >= B.y0 && y <= B.y1) tip++; }
      return { tip, all, path: __cmwSteps().glide.path, lp: __cmwSteps().pre.lp }; })()`);
    info[`z^2, Joukowski, sqrt, x700, u ${u}`] = r;
    const off = (r.lp && r.lp.cs || []).map(([x, y]) => { const a = x * x - y * y, b = 2 * x * y; return Math.hypot(a * a - b * b + 1, 2 * a * b); });
    ok(`z^2, Joukowski, sqrt, x700, u ${u}: the carried meshes' frame draws log-polar grids, each about a branch point of the square root pulled back to the source plane (z^4 = -1)`, r.path === 'mesh' && off.length >= 1 && off.every((d) => d < 1e-6), { off, r });
    ok(`z^2, Joukowski, sqrt, x700, u ${u}: at most ${TIP_MAX[u]} of the tip box's pixels more than 6 levels apart`, r.tip <= TIP_MAX[u], r);
  }
  // (x700, u 2.7, along the cut right of its tip (CUT), where the plain ring's cells beside a whole-turn grid cross the
  // cut past the grid's reach: the ring leaves them to the grid (svPreLpRing), so the box is the grid's and the whole
  // plane's, at most CUT_MAX of its pixels more than 6 levels apart (measured: 0 of 1,536). Control: the exact frame
  // shows the branch's jump across the box, its top row and its bottom row more than 32 levels apart in at least 90 % of
  // its columns, so the box lies across the cut)
  const cut = info['z^2, Joukowski, sqrt, x700, u 2.7, the cut'] = await ev(`(() => { const W = document.getElementById('canvasL').width, E = window.__heldPx['e2.7'], M = window.__heldPx['m2.7'], B = ${JSON.stringify(CUT)}; let n = 0, jump = 0;
    const far = (P, i, Q, j) => Math.max(Math.abs(P[i] - Q[j]), Math.abs(P[i + 1] - Q[j + 1]), Math.abs(P[i + 2] - Q[j + 2]));
    for (let y = B.y0; y <= B.y1; y++) for (let x = B.x0; x <= B.x1; x++) { const i = 4 * (y * W + x); if (far(E, i, M, i) > 6) n++; }
    for (let x = B.x0; x <= B.x1; x++) if (far(E, 4 * (B.y0 * W + x), E, 4 * (B.y1 * W + x)) > 32) jump++;
    return { n, of: (B.x1 - B.x0 + 1) * (B.y1 - B.y0 + 1), jump, cols: B.x1 - B.x0 + 1 }; })()`);
  ok('z^2, Joukowski, sqrt, x700, u 2.7: control: the exact frame shows the cut across the cut box', cut.jump >= 0.9 * cut.cols, cut);
  ok(`z^2, Joukowski, sqrt, x700, u 2.7: at most ${CUT_MAX} of the cut box's pixels more than 6 levels apart`, cut.n <= CUT_MAX, cut);
  // (x2800, at u 2.7: the points the view shows lie in discs a few hundredths across about z^4 = -1, between the preimage
  // search's samples about clipWin's centre, and the carried meshes' frame drew next to none of them (#3144): its log-polar
  // grids about the four points, and the whole frame against the exact one, at most DEEP_MAX of its pixels more than 6
  // levels apart (measured: 3,042 of 610,560, along the wedge's edges and the cut; 371,669 before the grids)
  await ev("__cmwSet('srcView', { cx: 0, cy: 0, s: 2800 }); 1");
  await settled({ max: 60000, until: '!__cmwClipWin().pending' });
  await ev('__cmwForceForward([]); 1'); await park(2.7); await grab('e2800');
  await ev("__cmwForceForward(['__svGlide']); 1"); await park(2.7); await grab('m2800');
  // (the same frame as a glide in motion draws it (asInMotion), read the same way: tags 'm2800 held' and 'm2800 moving')
  await asInMotion((t) => grab(t), { tag: 'm2800', wait: '__cmwSteps().ready.ready' });
  const deepOf = (m) => ev(`(() => { const E = window.__heldPx.e2800, M = window.__heldPx[${JSON.stringify(m)}]; let over = 0;
    for (let i = 0; i < E.length; i += 4) if (Math.max(Math.abs(E[i] - M[i]), Math.abs(E[i + 1] - M[i + 1]), Math.abs(E[i + 2] - M[i + 2])) > 6) over++;
    return { over, n: E.length / 4, path: __cmwSteps().glide.path, lp: __cmwSteps().pre.lp }; })()`);
  const deep = info['z^2, Joukowski, sqrt, x2800, u 2.7'] = await deepOf('m2800'), deepM = info['z^2, Joukowski, sqrt, x2800, u 2.7, in motion'] = await deepOf('m2800 moving');
  ok('z^2, Joukowski, sqrt, x2800, u 2.7: the carried meshes\' frame draws a log-polar grid about each of z^4 = -1', deep.path === 'mesh' && !!deep.lp && deep.lp.grids === 4, deep);
  ok(`z^2, Joukowski, sqrt, x2800, u 2.7: the carried meshes' frame within 6 levels of the exact one but for at most ${DEEP_MAX} of its pixels`, deep.over <= DEEP_MAX, deep);
  ok(`z^2, Joukowski, sqrt, x2800, u 2.7: in motion, the carried meshes' frame within 6 levels of the exact one but for at most ${DEEP_MAX} of its pixels`, deepM.path === 'mesh' && deepM.over <= DEEP_MAX, deepM);
  // (x175, at u 2.7: beside J(z^2)'s double pole at 0 the exact frame shows the copy the sheet key puts in front, the near
  // one, out to an arc about the cut's tip; the pole tracks find that pole as copies 2e-7 to 5e-7 apart, and a key that
  // held each would count its term that many times over and put the far copy in front past the arc: the key's singular
  // points none within KEY_SAME (1 + |p|) of another (Inverse.keyClasses), and the whole frame against the exact one, at
  // most ARC_MAX of its pixels more than 6 levels apart (measured: 1,759 to 1,762))
  // (a scene of its own at x175: zoomed out from x2800 the same page compares frames of different windows)
  await openSteps(PORT, [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'joukowski', params: {}, on: true }, { type: 'root', params: { n: 2, cut: 180, k: 0 }, on: true }], { shapes: [], srcView: { cx: 0, cy: 0, s: 175 } });
  await ev("__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', T: 0, bare: true }); __cmwSet('alpha', 0.85); 1");
  await ev('__cmwForceForward([]); 1'); await park(2.7); await grab('e175');
  await ev("__cmwForceForward(['__svGlide']); 1"); await park(2.7); await grab('m175');
  const KEY_SAME = await ev('Inverse.KEY_SAME');
  await asInMotion((t) => grab(t), { tag: 'm175', wait: '__cmwSteps().ready.ready' });
  const arcOf = (m) => ev(`(() => { const E = window.__heldPx.e175, M = window.__heldPx[${JSON.stringify(m)}]; let over = 0;
    for (let i = 0; i < E.length; i += 4) if (Math.max(Math.abs(E[i] - M[i]), Math.abs(E[i + 1] - M[i + 1]), Math.abs(E[i + 2] - M[i + 2])) > 6) over++;
    const k = __cmwSvKey(3, 0.7).sing, near = [];
    for (let i = 0; i < k.length; i++) for (let j = 0; j < i; j++) if (Math.hypot(k[i][0] - k[j][0], k[i][1] - k[j][1]) <= Inverse.KEY_SAME * (1 + Math.hypot(k[i][0], k[i][1]))) near.push([i, j]);
    return { over, n: E.length / 4, path: __cmwSteps().glide.path, sing: k, near }; })()`);
  const arc = info['z^2, Joukowski, sqrt, x175, u 2.7'] = await arcOf('m175'), arcM = info['z^2, Joukowski, sqrt, x175, u 2.7, in motion'] = await arcOf('m175 moving');
  ok(`z^2, Joukowski, sqrt, x175, u 2.7: the frame's sheet key holds no two singular points within ${KEY_SAME} (1 + |p|) of each other`, arc.near.length === 0, arc);
  ok(`z^2, Joukowski, sqrt, x175, u 2.7: the carried meshes' frame within 6 levels of the exact one but for at most ${ARC_MAX} of its pixels`, arc.path === 'mesh' && arc.over <= ARC_MAX, arc);
  ok(`z^2, Joukowski, sqrt, x175, u 2.7: in motion, the carried meshes' frame within 6 levels of the exact one but for at most ${ARC_MAX} of its pixels`, arcM.path === 'mesh' && arcM.over <= ARC_MAX, arcM);
  await ev('__cmwForceForward([]); 1');
}
// (z^2, Joukowski and the square root, its cut at 180 degrees, x44 about 0, opacity 0.85, parked at 2.7: the frame's
// ring is the polar ring about J(z^2)'s double pole at 0, and it and the whole plane's mesh both draw the points of the
// band where their shares meet, about clipWin's edge and about the disc the ring keeps beside the pole. Below full
// opacity the carried meshes draw each sheet once a layer: a point drawn by both is no second layer of its sheet, which
// would dim the sheets behind it. The carried meshes' frame against the exact one: in the block right of x 720, where
// the band about clipWin's edge lands, at most BLOCK_MAX of its pixels more than 24 levels apart (measured: 0), and in
// the annulus 50 to 120 px about the cut's tip, where the band about the disc lands, at most RING_MAX more than 6 apart
// (measured: 165, 40 of them lighter and 125 darker, recorded); the whole frame and the tip's 30 px recorded. Then
// panned to 0.3 (PAN), clipWin off the map's centre: along clipWin's edge the shares still meet inside the band both
// meshes draw (svPolarOwn), so no strip along it is left to neither mesh: at most PAPER_MAX of the carried meshes'
// frame's pixels paper where the exact one's are not (measured: 37, along the wedge's edges by the tip; a strip along a
// box edge would be its height, 720), and at most PAN_MAX more than 24 levels apart (measured: 798 to 802))
{
  const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
  const { grab, UNHELD, asInMotion } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
  const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
  const BLOCK = 720, BLOCK_MAX = 200, RING = [50, 120], RING_MAX = 600, PAN = 0.3, PAPER_MAX = 200, PAN_MAX = 2000, ready = '__cmwSvFixed() && __cmwSteps().ready.ready';
  await view(1440, 900, false, false);
  await openSteps(PORT, [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'joukowski', params: {}, on: true }, { type: 'root', params: { n: 2, cut: 180, k: 0 }, on: true }], { shapes: [], srcView: { cx: 0, cy: 0, s: 44 } });
  await ev("__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', T: 0, bare: true }); __cmwSet('alpha', 0.85); 1");
  const park = async (u) => {
    await ev(`__cmwSteps({ park: ${u} }); 1`);
    await settled({ max: 90000, until: `GLR.pendingLinks === 0 && Math.abs(__cmwSvX() - ${u}) < 1e-9 && ${UNHELD} && !!__cmwSteps().glide && Math.abs(__cmwSteps().glide.u - ${u - 2}) < 1e-6 && ${ready}` });
    await settled({ max: 60000, until: ready });
  };
  await ev('__cmwForceForward([]); 1'); await park(2.7); await grab('e44');
  await ev("__cmwForceForward(['__svGlide']); 1"); await park(2.7); await grab('m44');
  await asInMotion((t) => grab(t), { tag: 'm44', wait: '__cmwSteps().ready.ready' });
  const ringOf = (m) => ev(`(() => { const c = document.getElementById('canvasL'), W = c.width, H = c.height, E = window.__heldPx.e44, M = window.__heldPx[${JSON.stringify(m)}];
    let block = 0, ring = 0, ringLight = 0, tip = 0, over = 0;
    for (let i = 0; i < E.length; i += 4) {
      const d = Math.max(Math.abs(E[i] - M[i]), Math.abs(E[i + 1] - M[i + 1]), Math.abs(E[i + 2] - M[i + 2])), p = i / 4, x = p % W, y = (p - x) / W, rr = Math.hypot(x - W / 2, y - H / 2);
      if (d > 24 && x >= ${BLOCK}) block++;
      if (d <= 6) continue;
      over++;
      if (rr >= ${RING[0]} && rr < ${RING[1]}) { ring++; if (M[i] + M[i + 1] + M[i + 2] > E[i] + E[i + 1] + E[i + 2]) ringLight++; }
      if (rr < 30) tip++;
    }
    return { block, ring, ringLight, ringDark: ring - ringLight, tip, over, n: E.length / 4, path: __cmwSteps().glide.path, polar: __cmwSvRing() }; })()`);
  const r = info['z^2, Joukowski, sqrt, x44, u 2.7'] = await ringOf('m44'), rM = info['z^2, Joukowski, sqrt, x44, u 2.7, in motion'] = await ringOf('m44 moving');
  ok('z^2, Joukowski, sqrt, x44, u 2.7: the carried meshes\' frame draws the polar ring about 0', r.path === 'mesh' && !!r.polar && !!r.polar.c && Math.hypot(r.polar.c[0], r.polar.c[1]) < 1e-9, r);
  ok(`z^2, Joukowski, sqrt, x44, u 2.7: right of x ${BLOCK}, at most ${BLOCK_MAX} of the carried meshes' frame's pixels more than 24 levels from the exact one's`, r.path === 'mesh' && r.block <= BLOCK_MAX, r);
  ok(`z^2, Joukowski, sqrt, x44, u 2.7: ${RING[0]} to ${RING[1]} px about the cut's tip, at most ${RING_MAX} of the carried meshes' frame's pixels more than 6 levels from the exact one's`, r.path === 'mesh' && r.ring <= RING_MAX, r);
  ok(`z^2, Joukowski, sqrt, x44, u 2.7: in motion, right of x ${BLOCK}, at most ${BLOCK_MAX} of the carried meshes' frame's pixels more than 24 levels from the exact one's`, rM.path === 'mesh' && rM.block <= BLOCK_MAX, rM);
  ok(`z^2, Joukowski, sqrt, x44, u 2.7: in motion, ${RING[0]} to ${RING[1]} px about the cut's tip, at most ${RING_MAX} of the carried meshes' frame's pixels more than 6 levels from the exact one's`, rM.path === 'mesh' && rM.ring <= RING_MAX, rM);
  await openSteps(PORT, [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'joukowski', params: {}, on: true }, { type: 'root', params: { n: 2, cut: 180, k: 0 }, on: true }], { shapes: [], srcView: { cx: PAN, cy: 0, s: 44 } });
  await ev("__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', T: 0, bare: true }); __cmwSet('alpha', 0.85); 1");
  await ev('__cmwForceForward([]); 1'); await park(2.7); await grab('e44p');
  await ev("__cmwForceForward(['__svGlide']); 1"); await park(2.7); await grab('m44p');
  await asInMotion((t) => grab(t), { tag: 'm44p', wait: '__cmwSteps().ready.ready' });
  const panOf = (m) => ev(`(() => { const E = window.__heldPx.e44p, M = window.__heldPx[${JSON.stringify(m)}]; let paper = 0, over = 0;
    for (let i = 0; i < E.length; i += 4) {
      if (Math.max(Math.abs(E[i] - M[i]), Math.abs(E[i + 1] - M[i + 1]), Math.abs(E[i + 2] - M[i + 2])) > 24) over++;
      if (Math.min(M[i], M[i + 1], M[i + 2]) > 245 && Math.min(E[i], E[i + 1], E[i + 2]) < 230) paper++;
    }
    return { paper, over, n: E.length / 4, path: __cmwSteps().glide.path, polar: __cmwSvRing(), clip: __cmwClipWin().win }; })()`);
  const q = info[`z^2, Joukowski, sqrt, x44 about ${PAN}, u 2.7`] = await panOf('m44p'), qM = info[`z^2, Joukowski, sqrt, x44 about ${PAN}, u 2.7, in motion`] = await panOf('m44p moving');
  ok(`z^2, Joukowski, sqrt, x44 about ${PAN}, u 2.7: at most ${PAPER_MAX} of the carried meshes' frame's pixels paper where the exact one's are not`, q.path === 'mesh' && !!q.polar && !!q.polar.c && q.paper <= PAPER_MAX, q);
  ok(`z^2, Joukowski, sqrt, x44 about ${PAN}, u 2.7: at most ${PAN_MAX} of the carried meshes' frame's pixels more than 24 levels from the exact one's`, q.path === 'mesh' && q.over <= PAN_MAX, q);
  ok(`z^2, Joukowski, sqrt, x44 about ${PAN}, u 2.7: in motion, at most ${PAPER_MAX} of the carried meshes' frame's pixels paper where the exact one's are not`, qM.path === 'mesh' && !!qM.polar && !!qM.polar.c && qM.paper <= PAPER_MAX, qM);
  ok(`z^2, Joukowski, sqrt, x44 about ${PAN}, u 2.7: in motion, at most ${PAN_MAX} of the carried meshes' frame's pixels more than 24 levels from the exact one's`, qM.path === 'mesh' && qM.over <= PAN_MAX, qM);
  await ev('__cmwForceForward([]); 1');
}
return { pass: fails.length === 0, fails, info };
