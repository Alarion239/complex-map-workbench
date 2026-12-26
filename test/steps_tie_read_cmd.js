// The carried meshes' resolve of ties reads a partner's key and source point at two places: pass 1 draws into a target of one
// sample (the pixel's centre), pass 2 into the frame's, whose covered samples' centroid lies off it by up to a pixel (#3499).
// The tolerance the resolve holds the rotation partners and the identity to (the source point's error, vKDz, and the key's, vKErr,
// both from the vertex stage's dz) allowed for the triangle's interpolation error alone, so on z^3 then Cayley (the pole's
// neighbourhood, |z| 0.8 to 1, where the key varies fast) partners fell out of it and the order of the sheets went by the keys'
// noise: stray wedges of a rotation partner's sheet in the frame. The scene is on the path a user reaches: the exact (inverse)
// pass's programs held linking (GLR.holdInverse, a slow link), so the page draws the first carried frame, tessellated, with no
// pre-mapped mesh (carryPre 0): held back and the whole plane forced forward (as steps_ring_overlap_cmd.js does), so that the
// frame does not depend on when the idle job's meshes land, and read once the carried meshes' fix-up has landed. For each view,
// the pane's pixels there are read, then those of the exact frame (the hooks and the hold let go):
// - control: the first frame is the carried meshes' (rest.path 'mesh'), tessellated (carryPre 0), and the exact one the inverse
//   pass's (rest.path 'inverse');
// - no crack (steps_ring_overlap's measure: a run of CRACK_RUN pixels or more each apart from both neighbours CRACK_REACH px away
//   while those are alike);
// - the frame is the exact frame's: no run of RUN_MIN pixels or more more than LEVELS apart in some channel, outside a band of
//   SEAM_HALF px (CSS) either side of the real axis (the image row of Im w = 0, where the two frames place the tie order's cut 1 to 3 px
//   apart: #3687); the pixels apart inside the band are printed, and none in the three boxes where the wedges were (WEDGES, pane px);
// at desk x4 (848 x 620 pane, s 360) and again at a device pixel ratio of 2 (the band and the boxes in device pixels), the phone x4 (a 360 x 640 touch view, s 360) and desk x1 (s 90, which was clean and stays).
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const LEVELS = 60, MATCH = 12, CRACK_REACH = 2, CRACK_RUN = 4, EDGE = 3, SEAM_HALF = 6, RUN_MIN = 4;
const WEDGES = [[276, 407, 308, 475], [281, 152, 305, 193], [410, 245, 429, 263]];
const CAYLEY = { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true };
const P3 = { type: 'pown', params: { n: 3 }, on: true };
const drawn = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const rAF2 = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';
const STATE = (s) => ({ v3: true, v4: true, v5: true, v6: true, shapes: [], steps: [P3, CAYLEY], nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s }, alpha: 1 });
// the pane's cracks (the rows' reader): {rest (the frame at rest's path), pre (its pre-mapped draws), W, H, cracks, lone}
const CRACKS = `(() => {
  const q = __cmwSteps(), g = q.glide, c = document.getElementById('canvasL'), W = c.width, H = c.height, d = c.getContext('2d').getImageData(0, 0, W, H).data;
  const px = (x, y) => 4 * (y * W + x), dist = (i, j) => Math.max(Math.abs(d[i] - d[j]), Math.abs(d[i + 1] - d[j + 1]), Math.abs(d[i + 2] - d[j + 2]));
  const odd = new Uint8Array(W * H);
  for (let y = ${EDGE}; y < H - ${EDGE}; y++) for (let x = ${EDGE}; x < W - ${EDGE}; x++) {
    const p = px(x, y);
    for (const [a, b] of [[px(x - ${CRACK_REACH}, y), px(x + ${CRACK_REACH}, y)], [px(x, y - ${CRACK_REACH}), px(x, y + ${CRACK_REACH})]]) {
      if (dist(a, b) <= ${MATCH} && dist(p, a) > ${LEVELS} && dist(p, b) > ${LEVELS}) { odd[y * W + x] = 1; break; }
    }
  }
  // (the runs: 8-connected components of those pixels; cracks, the pixels of runs CRACK_RUN long or more)
  let lone = 0, cracks = 0; const at = [], runs = [], seen = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    if (!odd[i] || seen[i]) continue;
    const run = [i]; seen[i] = 1;
    for (let k = 0; k < run.length; k++) {
      const x = run[k] % W, y = (run[k] - x) / W;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const j = (y + dy) * W + x + dx; if (odd[j] && !seen[j]) { seen[j] = 1; run.push(j); } }
    }
    if (run.length < ${CRACK_RUN}) { lone += run.length; continue; }
    cracks += run.length;
    runs.push({ n: run.length, cx: run.reduce((t, j) => t + j % W, 0) / run.length, cy: run.reduce((t, j) => t + Math.floor(j / W), 0) / run.length });
    if (at.length < 6) at.push({ from: [run[0] % W, Math.floor(run[0] / W)], n: run.length });
  }
  return { x: q.x, path: g && g.path, rest: q.rest && q.rest.path, pre: q.carryPre, W, H, cracks, lone, at, runs };
})()`;
// the pane's pixels, kept in window.__tie[tag]
const grab = (tag) => ev(`(() => { const c = document.getElementById('canvasL'); window.__tie = window.__tie || {}; window.__tie[${JSON.stringify(tag)}] = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; window.__tieW = c.width; window.__tieH = c.height; return 1; })()`);
// the pixels of 'carried' more than LEVELS from 'exact': those inside the seam's band (inside), and outside it: the runs of
// RUN_MIN pixels or more (touching, diagonally too: big, and in the wedges' boxes: wedges) and the lone ones (lone: a notch where two
// sheets' keys nearly tie, #3250, which steps_ring_overlap_cmd.js does not count either)
const APART = (dpr) => `(() => { const A = window.__tie.carried, B = window.__tie.exact, W = window.__tieW, H = window.__tieH, mid = H / 2; let inside = 0, big = 0, lone = 0, wedges = 0; const runs = [], m = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = 4 * (y * W + x); if (Math.max(Math.abs(A[p] - B[p]), Math.abs(A[p + 1] - B[p + 1]), Math.abs(A[p + 2] - B[p + 2])) <= ${LEVELS}) continue;
    if (Math.abs(y + 0.5 - mid) <= ${SEAM_HALF * dpr}) inside++; else m[y * W + x] = 1; }
  const seen = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) { if (!m[i] || seen[i]) continue; const run = [i]; seen[i] = 1;
    for (let k = 0; k < run.length; k++) { const x = run[k] % W, y = (run[k] - x) / W; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const j = (y + dy) * W + x + dx; if (x + dx >= 0 && x + dx < W && j >= 0 && j < W * H && m[j] && !seen[j]) { seen[j] = 1; run.push(j); } } }
    if (run.length < ${RUN_MIN}) { lone += run.length; continue; }
    big += run.length; if (runs.length < 6) runs.push({ n: run.length, at: [run[0] % W, Math.floor(run[0] / W)] });
    for (const j of run) { const x = j % W, y = (j - x) / W; if (${JSON.stringify(WEDGES.map((b) => b.map((v) => v * dpr)))}.some(([x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1)) wedges++; } }
  return { W, H, inside, big, lone, wedges, runs }; })()`;
for (const [tag, w, h, touch, s, dpr] of [['desk x4', 1200, 800, false, 360, 1], ['desk x4, dpr 2', 1200, 800, false, 360, 2], ['phone x4', 360, 640, true, 360, 1], ['desk x1', 1200, 800, false, 90, 1]]) {
  await view(w, h, false, touch);
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: !!touch });
  const ns = 'tieread' + Date.now();
  await go(`http://localhost:${PORT}/gl-helpers.html`);
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(STATE(s)))}); 1`);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
  await settled({ only: true, max: 60000, until: `typeof __cmwSteps === 'function' && !!window.GLR && !!document.querySelector('.sv-rail')` });
  // (the frame as the stand-in path draws it first, independent of timing: the exact pass's programs held linking, the pre-mapped
  // meshes held back (they land seconds later on a slow machine) and the whole plane forced forward, parked as at rest, the hooks
  // test/steps_ring_overlap_cmd.js uses; then to the last plane, read once the carried meshes' fix-up has landed (__cmwSvFixed):
  // the idle job's refined pieces redraw the frame at rest within about a second of its first draw, so without the wait the frame
  // read would be the one before them or the one after them by the machine's speed (#3958))
  await ev(`(window.__pm = GLR.createPreMesh, GLR.holdInverse(true), GLR.createPreMesh = null, __cmwForceForward(['__svAll']), __cmwSteps({ restPre: 1 }), 1)`);
  await ev(`__cmwSet('alpha', 1), __cmwSet('paths', false), __cmwSet('dc', 'phase'), __cmwSteps({ scope: 'all', surf: 'plane', T: 0, gate: false, bare: true }), 1`);
  await settled({ max: 60000, panes: false, until: `!__cmwSteps().moving && ${drawn}` });
  await ev(`__cmwSteps({ go: __cmwSteps().planes.length - 1, now: true }), 1`);
  await settled({ max: 60000, panes: false, until: `!__cmwSteps().moving && !!__cmwSteps().rest && __cmwSteps().rest.path === 'mesh' && __cmwSvFixed() && ${drawn}` });
  await ev(rAF2); await settled({ max: 60000, panes: false, until: drawn });
  const c = info[tag] = await ev(CRACKS); delete c.runs;
  await grab('carried');
  // (the exact frame: the hooks and the hold let go, the thread sent back and forward again)
  await ev(`(GLR.createPreMesh = window.__pm, __cmwForceForward([]), __cmwSteps({ restPre: 0 }), GLR.holdInverse(false), __cmwSteps({ go: 0, now: true }), 1)`);
  await settled({ max: 60000, panes: false, until: `!__cmwSteps().moving && ${drawn}` });
  await ev(`__cmwSteps({ go: __cmwSteps().planes.length - 1, now: true }), 1`);
  await settled({ max: 180000, panes: false, until: `!__cmwSteps().moving && !!__cmwSteps().rest && __cmwSteps().rest.path === 'inverse' && ${drawn}` });
  await ev(rAF2); await settled({ max: 60000, panes: false, until: drawn });
  const exact = (await ev('__cmwSteps().rest')).path;
  await grab('exact');
  const a = info[tag + ', apart'] = await ev(APART(dpr));
  ok(`${tag}: control: the first frame is the carried meshes', tessellated (no pre-mapped mesh), and the exact frame the inverse pass's`, c.rest === 'mesh' && c.pre === 0 && exact === 'inverse', { rest: c.rest, pre: c.pre, exact });
  ok(`${tag}: no crack (${c.cracks} px)`, c.cracks === 0, c);
  ok(`${tag}: the frame is the exact frame's: no run of ${RUN_MIN} or more pixels more than ${LEVELS} levels apart outside ${SEAM_HALF * dpr} px either side of the real axis (${a.big} px in runs, ${a.lone} lone; ${a.inside} inside the band, not judged)`, a.big === 0 && a.wedges === 0, a);
}
return { pass: fails.length === 0, fails, info };
