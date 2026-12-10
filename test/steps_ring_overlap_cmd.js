// Everywhere, the whole plane's mesh covers clipWin and the outer ring (svRingShape, plain or polar) the plane past it,
// from clipWin's inscribed circle less two of the whole plane's cells: the two overlap all round, so the chords of the
// mesh's edge cells, which the map bends, leave no gap at the points where the inscribed circle touches clipWin's edge
// (#3378). SCENES, each All at once, whose glide the carried meshes draw, frozen at x = X in the Phase style (a point's
// colour its argument's alone), bare (the colour layer alone: SV.bare), at its zooms:
// - [z^5 + z, Cayley] at x1/4, x1 and x4: at x1 the front sheet's top edge cells meet the ring by z = 3.42i, where the
//   map sends a sliver of points 0.02 inside the edge past the cells' chords: without the overlap a sheet about 1000
//   key steps behind shows through there (38 px of crack);
// - Gamma at x1 and x4, which without the overlap cracks the same way (37 and 84 px); at x1/4 a wedge's tip at the
//   pane's centre, where two sheets' edges meet, narrows to a pixel, which the crack test would take for one;
// - [z^5 - 668.2 z, Cayley] at x1, whose critical points 3.4 (1, i, -1, -i) lie on the points where the inscribed
//   circle touches clipWin's edge.
// - control: the glide's frame is the carried meshes' (path mesh), at x X;
// - no crack: no run of CRACK_RUN or more pixels (touching, diagonally too) each of which stands apart from both its
//   neighbours CRACK_REACH px away on a row or a column (by more than LEVELS in some channel) while those two are alike
//   (within MATCH): a colour's edge has its two sides apart, a crack a pixel or two wide has the same colour on both
//   and runs along it (a lone pixel of the kind is a notch in a sheet's edge, where two sheets' keys nearly tie: #3250).
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const X = 0.5014, CLK = 8, SLOW = 0.5, LEVELS = 60, MATCH = 12, CRACK_REACH = 2, CRACK_RUN = 4, EDGE = 3;
const CAYLEY = { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true };
const P5 = { type: 'poly', params: { co: '1, 0, 0, 0, 1, 0' }, on: true };
const drawn = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
// (two animation frames: the frame after the freeze has been asked for, so drawn is not the one before it)
const rAF2 = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';
await view(1200, 800, false, false);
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
  const at = `${name}, x${zoom}`, r = info[at] = await ev(`(() => {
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
    let lone = 0, cracks = 0; const at = [], seen = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) {
      if (!odd[i] || seen[i]) continue;
      const run = [i]; seen[i] = 1;
      for (let k = 0; k < run.length; k++) {
        const x = run[k] % W, y = (run[k] - x) / W;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const j = (y + dy) * W + x + dx; if (odd[j] && !seen[j]) { seen[j] = 1; run.push(j); } }
      }
      if (run.length < ${CRACK_RUN}) { lone += run.length; continue; }
      cracks += run.length;
      if (at.length < 6) at.push({ from: [run[0] % W, Math.floor(run[0] / W)], n: run.length });
    }
    return { x: q.x, path: g && g.path, W, H, cracks, lone, at };
  })()`);
  ok(`${at}: control: the frame is the carried meshes' at x ${X}`, r.path === 'mesh' && Math.abs(r.x - X) < 0.01, r);
  ok(`${at}: no crack: no run of ${CRACK_RUN} or more pixels each apart from both neighbours ${CRACK_REACH} px away while they are alike`, r.cracks === 0, r);
}
return { pass: fails.length === 0, fails, info };
