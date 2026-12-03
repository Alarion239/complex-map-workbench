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
// cells land tens of pixels across, its cut at 180° and at 60°.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views shard (ci/browser_shards.js)
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const need = (r, what) => { if (r && r.__exc !== undefined) throw new Error(what + ' failed: ' + r.__exc); return r; };
const MAX_OVER = 0.005, ZOOM = 100, S0 = 60;
await view(1200, 800, false, false);
// the one step's scene, Everywhere, the colour plane at plane 1, at rest on plane z
const scene = async (step) => {
  await loadView('steps', `gpre${Date.now()}`, { steps: [Object.assign({ on: true }, step)], srcView: { cx: 0, cy: 0, s: S0 } });
  const up = await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && __cmwSteps().on && typeof __cmwForceForward === "function"' });
  if (!up.ok) throw new Error('the page hooks are not up: ' + JSON.stringify(up));
  need(await ev("(__cmwSteps({ T: 1 }), __cmwSet('lines', false), __cmwSet('paths', false), __cmwHideStrokes(true), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }), 1)"), 'the scene');
  await settled({ max: 60000, until: '(() => { const s = __cmwSteps(); return !s.moving && s.ready.ready; })()' });
};
// (every 4th pixel of the left pane: x and y even)
const grab = () => ev(`(() => { const c = document.getElementById('canvasL'), W = c.width, H = c.height, d = c.getContext('2d').getImageData(0, 0, W, H).data, out = [];
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) { const i = 4 * (y * W + x); out.push(d[i], d[i + 1], d[i + 2]); }
  return out; })()`);
const parked = async (u, path) => {
  need(await ev(`(__cmwSteps({ park: ${u} }), 1)`), 'the park');
  // (parked mid-glide the thread counts as moving: the frame's record and the settled window instead)
  await settled({ max: 120000, until: `(() => { const g = __cmwSteps().glide; return !__cmwClipWin().pending && !!g && g.path === ${JSON.stringify(path)} && Math.abs(g.u - ${u}) < 1e-6; })()` });
  // (the preimage grids made and built by the idle job, and on a parked frame the tiling's fix-up landed; twice: a frame
  // asks for its meshes' fix-up as it draws them, so until the frame after a grid is built the fix-up asked for is the
  // one without it)
  for (let i = 0; i < 2; i++) {
    await settled({ max: 120000, until: '__cmwSteps().ready.ready && __cmwSvFixed()' });
    await settled({ max: 30000 });
  }
  return need(await ev('__cmwSteps().glide.path'), 'the path');
};
// the frame parked at u at opacity alpha, the view zoomed x zoom about w: the exact pass's frame, then the carried meshes'
const pair = async (name, u, w, zoom, alpha, graded = true) => {
  need(await ev(`(__cmwForceForward([]), __cmwSet('alpha', ${alpha}), __cmwSteps({ go: 0, now: true }), __cmwSet('srcView', ${JSON.stringify({ cx: w[0], cy: w[1], s: S0 * zoom })}), 1)`), 'the view');
  await settled({ max: 60000, until: '!__cmwClipWin().pending' });
  const exactPath = await parked(u, 'inverse'), exact = await grab();
  need(await ev("(__cmwForceForward(['__svGlide']), 1)"), 'the carried meshes');
  const meshPath = await parked(u, 'mesh'), mesh = await grab();
  need(await ev('(__cmwForceForward([]), 1)'), 'the exact pass back');
  let over = 0;
  for (let i = 0; i < exact.length; i += 3) if (Math.max(Math.abs(exact[i] - mesh[i]), Math.abs(exact[i + 1] - mesh[i + 1]), Math.abs(exact[i + 2] - mesh[i + 2])) > 6) over++;
  const n = exact.length / 3, r = info[name] = { w, exactPath, meshPath, over, n, share: +(over / n).toFixed(5), clip: await ev('__cmwClipWin().win') };
  ok(`${name}: the exact frame, then the carried meshes' frame`, exactPath === 'inverse' && meshPath === 'mesh', r);
  if (graded) ok(`${name}: the carried meshes' frame within 6 levels of the exact one but for at most ${MAX_OVER} of its pixels`, over <= MAX_OVER * n, r);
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
await pair('log, u 0.4, x20 about -1', 0.4, [-1, 0], 20, 1);
// (its cut at 60°, which crosses the disc about the branch point that the view shows: no cell across it)
await scene({ type: 'log', params: { cut: 60, k: 0 } });
await pair('log, cut 60°, u 0.4, x20 about -1', 0.4, [-1, 0], 20, 1);
return { pass: fails.length === 0, fails, info };
