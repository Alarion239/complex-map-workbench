// Everywhere, the whole plane's mesh covers clipWin and the outer ring (svRingShape, plain or polar) the plane past it;
// a glide's ring from clipWin's inscribed circle less two of the whole plane's cells: the two overlap all round, so the
// chords of the mesh's edge cells, which the map bends, leave no gap at the points where the inscribed circle touches
// clipWin's edge (#3378). SCENES, each All at once, whose glide the carried meshes draw, frozen at x = X in the Phase style (a point's
// colour its argument's alone), bare (the colour layer alone: SV.bare), at its zooms:
// - [z^5 + z, Cayley] at x1/4, x1 and x4: at x1 the front sheet's top edge cells meet the ring by z = 3.42i, where the
//   map sends a sliver of points 0.02 inside the edge past the cells' chords: without the overlap a sheet about 1000
//   key steps behind shows through there (38 px of crack);
// - Gamma at x1 and x4, which without the overlap cracks the same way (37 and 84 px); at x1/4 a wedge's tip at the
//   pane's centre, where two sheets' edges meet, narrows to a pixel, which the crack test would take for one;
// - [z^5 - 668.2 z, Cayley] at x1, whose critical points 3.4 (1, i, -1, -i) lie on the points where the inscribed
//   circle touches clipWin's edge.
// - no new paper: the frame leaves the pane's background (PAPER) bare at no pixel the same frame drawn with the ring from
//   the inscribed circle itself (the test hook's ringIn 0) covers (on [z^5 - 668.2 z, Cayley] at x1 the polar ring's
//   far cells, whose images float32 cannot place, are dropped, so which ones go depends on where its log-radius grid
//   lies: it is anchored at the inscribed circle, svPolarGPU's, so the cells past it are the same);
// - control: the glide's frame is the carried meshes' (path mesh), at x X;
// - parked, drawn tessellated: Gamma at x4 at rest on its last plane, the whole plane forced forward and parked as a
//   map with a key is (the test hook's restPre 1), its pre-mapped meshes held back (GLR.createPreMesh unset: they never
//   land): the whole plane's tessellated mesh meets a ring that starts SV_RING_IN cells inside the inscribed circle
//   (svRingParked), so no crack farther than TIP_R px from the pane's centre, where a wedge's tip narrows to a pixel or
//   two whatever the ring (10 px there); with the ring from the inscribed circle itself (the test hook's ringIn 0)
//   a 4 px run at the pane's left edge (info: inscribed); control: the frame draws no pre-mapped mesh and
//   its ring is the parked one;
// - the switch: the annulus's own pixels (those the ring from the inscribed circle draws otherwise) once the pre-mapped
//   meshes land (GLR.createPreMesh back; the ring then from the inscribed circle) differ from the tessellated frame's
//   by over DIFF_TOL in a channel in at most ARRIVE_MAX of the pane, the arrival suites' bound;
// - no crack: no run of CRACK_RUN or more pixels (touching, diagonally too) each of which stands apart from both its
//   neighbours CRACK_REACH px away on a row or a column (by more than LEVELS in some channel) while those two are alike
//   (within MATCH): a colour's edge has its two sides apart, a crack a pixel or two wide has the same colour on both
//   and runs along it (a lone pixel of the kind is a notch in a sheet's edge, where two sheets' keys nearly tie: #3250).
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const X = 0.5014, CLK = 8, SLOW = 0.5, LEVELS = 60, MATCH = 12, CRACK_REACH = 2, CRACK_RUN = 4, EDGE = 3;
const ARRIVE_MAX = 0.005, DIFF_TOL = 32, TIP_R = 40, PAPER = [252, 253, 253];
const CAYLEY = { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true };
const P5 = { type: 'poly', params: { co: '1, 0, 0, 0, 1, 0' }, on: true };
const drawn = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
// (two animation frames: the frame after the freeze has been asked for, so drawn is not the one before it)
const rAF2 = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';
await view(1200, 800, false, false);
// the pane's cracks (the rows' reader): {x, path (the glide's), rest (the frame at rest's path), pre (its pre-mapped
// draws), W, H, cracks, lone, at, runs (each crack's length n and centre cx, cy)}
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
const SCENES = [
  ['z^5 + z, Cayley', [P5, CAYLEY], [0.25, 1, 4]],
  ['Gamma', [{ type: 'gamma', params: {}, on: true }], [1, 4]],
  ['z^5 - 668.2 z, Cayley', [{ type: 'poly', params: { co: '1, 0, 0, 0, -668.2, 0' }, on: true }, CAYLEY], [1]],
];
for (const [name, steps, zooms] of SCENES) for (const zoom of zooms) {
  const ns = 'ringoverlap' + Date.now();
  await loadView('steps', ns, { alpha: 1, shapes: [], steps, srcView: { cx: 0, cy: 0, s: 90 * zoom }, homAll: true }, { lang: 'en' });
  await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  await ev(`__cmwSet('alpha', 1), __cmwSet('paths', false), __cmwSet('dc', 'phase'), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }), 1`); await settled({});
  await ev('__cmwSteps({ T: 0 }), 1'); await settled({});
  await settled({ max: 180000, until: `!__cmwSteps().moving && __cmwSvFixed() && ${drawn}` });
  // (the glide to the last plane, slowed near X and frozen at it)
  await ev(`(() => { const L = window.__ring = { done: false };
    const tick = () => { if (L.done) return; const x = __cmwSvX();
      if (x >= ${X}) { __cmwSteps({ clock: 1e-9 }); L.done = true; return; }
      if (x >= ${X} - 0.02) __cmwSteps({ clock: ${SLOW} });
      requestAnimationFrame(tick); };
    __cmwSteps({ clock: ${CLK} }); __cmwSteps({ go: __cmwSteps().planes.length - 1 }); requestAnimationFrame(tick); return 1; })()`);
  await settled({ max: 180000, until: 'window.__ring.done', only: true });
  await ev(rAF2); await settled({ max: 180000, until: drawn });
  const at = `${name}, x${zoom}`, r = info[at] = await ev(CRACKS);
  delete r.runs;
  // (the pixels bare with the ring as it is, then those of the same frame with the ring from the inscribed circle)
  const PAPER_PX = `(() => { const c = document.getElementById('canvasL'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, m = new Uint8Array(d.length / 4);
    for (let i = 0; i < m.length; i++) m[i] = d[4 * i] === ${PAPER[0]} && d[4 * i + 1] === ${PAPER[1]} && d[4 * i + 2] === ${PAPER[2]} ? 1 : 0; return m; })()`;
  await ev(`(window.__ringPaper = ${PAPER_PX}, __cmwSteps({ ringIn: 0 }), 1)`); await ev(rAF2); await settled({ max: 180000, until: drawn }); await ev(rAF2); await settled({ max: 180000, until: drawn });
  r.paper = await ev(`(() => { const a = window.__ringPaper, b = ${PAPER_PX}; let bare = 0, inscribed = 0, opened = 0; for (let i = 0; i < a.length; i++) { bare += a[i]; inscribed += b[i]; if (a[i] && !b[i]) opened++; } return { bare, inscribed, opened }; })()`);
  await ev('__cmwSteps({ ringIn: null }), 1'); await ev(rAF2); await settled({ max: 180000, until: drawn });
  ok(`${at}: control: the frame is the carried meshes' at x ${X}`, r.path === 'mesh' && Math.abs(r.x - X) < 0.01, r);
  ok(`${at}: no crack: no run of ${CRACK_RUN} or more pixels each apart from both neighbours ${CRACK_REACH} px away while they are alike`, r.cracks === 0, r);
  ok(`${at}: no new paper: no pixel bare that the ring from the inscribed circle covers (${r.paper.opened} px; ${r.paper.bare} bare, ${r.paper.inscribed} with that ring)`, r.paper.opened === 0, r.paper);
}
// parked at rest, drawn tessellated, then by the pre-mapped meshes once they land
{
  const ns = 'ringoverlap' + Date.now(), at = 'Gamma, x4, parked, tessellated';
  await loadView('steps', ns, { alpha: 1, shapes: [], steps: [{ type: 'gamma', params: {}, on: true }], srcView: { cx: 0, cy: 0, s: 360 }, homAll: true }, { lang: 'en' });
  await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  await ev(`__cmwSet('alpha', 1), __cmwSet('paths', false), __cmwSet('dc', 'phase'), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }), 1`); await settled({});
  await ev('__cmwSteps({ T: 0 }), 1'); await settled({});
  await ev(`(window.__ringPm = GLR.createPreMesh, GLR.createPreMesh = null, __cmwForceForward(['__svAll']), __cmwSteps({ restPre: 1 }), __cmwSteps({ go: __cmwSteps().planes.length - 1, now: true }), 1)`);
  // (the frame with the ring from ringIn cells inside the inscribed circle (null: SV_RING_IN): its cracks, those
  // farther than TIP_R from the pane's centre (far), and its pixels kept as window.__ringPx[tag])
  const frame = async (tag, ringIn) => {
    await ev(`__cmwSteps({ ringIn: ${ringIn} }), 1`); await ev(rAF2);
    await settled({ max: 180000, until: `!__cmwSteps().moving && !!__cmwSteps().rest && ${drawn}` }); await ev(rAF2); await settled({ max: 180000, until: drawn });
    const r = await ev(CRACKS);
    await ev(`(() => { const c = document.getElementById('canvasL'); window.__ringPx = window.__ringPx || {}; window.__ringPx[${JSON.stringify(tag)}] = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; return 1; })()`);
    r.far = r.runs.filter((q) => Math.hypot(q.cx - r.W / 2, q.cy - r.H / 2) > TIP_R).reduce((n, q) => n + q.n, 0);
    delete r.runs;
    return r;
  };
  const r = info[at] = await frame('ring', null);
  r.ring = await ev('__cmwSvRing()');
  const w = (await ev('__cmwClipWin()')).win, rIn = Math.min(w.x1 - w.x0, w.y1 - w.y0) / 2;
  const inscribed = info[at + ', inscribed'] = await frame('inscribed', 0);
  await ev('__cmwSteps({ ringIn: null }), 1');
  ok(`${at}: control: the frame at rest is the carried meshes', with no pre-mapped mesh, and its ring the parked one (from the inscribed circle)`, r.rest === 'mesh' && r.pre === 0 && !!r.ring && Math.abs(r.ring.r1 - rIn) < 1e-9 * rIn, r);
  ok(`${at}: no crack farther than ${TIP_R} px from the pane's centre (${r.far} px; ${inscribed.far} with the ring from the inscribed circle)`, r.far === 0, { r, inscribed });
  await ev(`(GLR.createPreMesh = window.__ringPm, __cmwSteps({ go: __cmwSteps().planes.length - 1, now: true }), 1)`);
  const landed = await settled({ max: 180000, until: `__cmwSteps().carryPre > 0 && !__cmwSphere().running && !__cmwSphere().jobs.length && ${drawn}` });
  await ev(rAF2); await settled({ max: 180000, until: drawn });
  const sw = info[at + ', switch'] = await ev(`(() => { const P = window.__ringPx, a = P.ring, z = P.inscribed, c = document.getElementById('canvasL'), b = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const dist = (u, v, i) => Math.max(Math.abs(u[i] - v[i]), Math.abs(u[i + 1] - v[i + 1]), Math.abs(u[i + 2] - v[i + 2]));
    let own = 0, apart = 0; for (let i = 0; i < a.length; i += 4) if (dist(a, z, i) > 0) { own++; if (dist(a, b, i) > ${DIFF_TOL}) apart++; }
    return { pre: __cmwSteps().carryPre, own, apart, share: apart / (a.length / 4) }; })()`);
  sw.landed = landed.ok;
  ok(`${at}: the switch: once the pre-mapped meshes land, the annulus's own pixels (${sw.own}) differ from the tessellated frame's in at most ${ARRIVE_MAX * 100} % of the pane (${sw.apart} px)`, landed.ok && sw.pre > 0 && sw.own > 0 && sw.share <= ARRIVE_MAX, sw);
}
return { pass: fails.length === 0, fails, info };
