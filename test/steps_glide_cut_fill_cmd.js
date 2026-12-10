// A glide's frame drawn by the carried meshes across the cut of the step it glides, in a chain whose other step has a
// clipped cut (#3018): the steps z^2, Joukowski and the square root (its cut at 180 degrees), the source window at scale
// SCALE, Everywhere, colour from z, the strokes, paths and lines off, the thread parked at each u of US on the glide into
// the root, at each opacity of ALPHAS, with the tiling's fix-up in (__cmwSvFixed, #3015). Joukowski's path has a cut
// clipped by its side value, the root's a cut the sheets continue: the fill's triangles torn across the root's cut are
// drawn with the fill's mask, which keeps each fragment the map sends there, so the edges of the no-value wedge, the
// images of the root's cut, are where the exact frame draws them. The frame by the carried meshes (__cmwForceForward
// ['__svGlide']) against the exact frame (the inverse pass) at the same u and opacity:
// - at most APART_MAX[alpha][u] pixels more than TOL levels apart (largest channel) more than OFF px from every edge of
//   the exact frame (a pixel more than EDGE levels from its right or lower neighbour) and more than R_TIP px from the
//   wedge's tip, the image of the root's branch point (w = 0, the pane's centre). On llvmpipe, at u = 2.3 and 2.5: 193
//   and 5 at opacity 1, 333 and 188 at 0.85, 661 and 573 at 0.5; with the fill drawn by the clipped program, the
//   triangles whole on their centre's sheet across the root's cut, 716 and 157, 804 and 323, 1164 and 787. Within R_TIP of
//   the tip, and a few px past it below opacity 1, a triangle of the map cache's pass straddles the branch point (#3016);
//   below opacity 1 most of the rest are the layers' seams, in the frame's own colour;
// - controls: the exact frame is the inverse pass's and the forced one the carried meshes', read with the fix-up in;
//   the fill drew from its point pass (GLR.fillPointsStats' points frames grow); the exact frame has the wedge's edges.
// Each page is opened in the steps view (test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
// (the frame as it is held, with the tiling's fix-up, and as a glide in motion draws it: held_frames' MOTION_FIX, no fix-up)
const SCALE = 500, US = [2.3, 2.5], ALPHAS = [1, 0.85, 0.5], TOL = 6, EDGE = 12, OFF = 3, R_TIP = 80;
const APART_MAX = { 1: { 2.3: 400, 2.5: 60 }, 0.85: { 2.3: 550, 2.5: 260 }, 0.5: { 2.3: 900, 2.5: 680 } };
await view(1440, 900, false, false);
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, UNHELD, MOTION_FIX } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const MODES = [['held', true], ['in motion', MOTION_FIX]];
const STEPS = [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'joukowski', params: {}, on: true }, { type: 'root', params: { n: 2, cut: 180, k: 0 }, on: true }];
await openSteps(PORT, STEPS, { shapes: [], srcView: { cx: 0, cy: 0, s: SCALE } });
await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', T: 0, bare: true }); 1`);
const rec = '(() => { const q = __cmwSteps(); return { path: q.glide && q.glide.path, fixed: __cmwSvFixed() }; })()';
for (const A of ALPHAS) for (const u of US) {
  const at = `opacity ${A}, u ${u}`, max = APART_MAX[A][u], park = async (fix = true) => {
    await ev(`__cmwSet('alpha', ${A}); __cmwSteps({ park: ${u} }); 1`);
    return settled({ max: 90000, until: `GLR.pendingLinks === 0 && Math.abs(__cmwSvX() - ${u}) < 1e-9 && ${UNHELD} && !!__cmwSteps().glide && Math.abs(__cmwSteps().glide.u - ${u - 2}) < 1e-6 && ${fix ? '__cmwSvFixed()' : 'true'}` });
  };
  await ev(`__cmwSteps({ fix: true }); __cmwForceForward([]); 1`);
  ok(`${at}: parked`, (await park()).ok, null);
  ok(`${at}: the exact frame is still`, await grab(at + ' exact'), null);
  const g0 = await ev(rec);
  for (const [how, fix] of MODES) {
    const mat = `${at} ${how}`, pts0 = await ev('GLR.fillPointsStats().frames.points');
    await ev(`__cmwSteps({ fix: ${fix} }); __cmwForceForward(['__svGlide']); 1`);
    ok(`${mat}: parked, the carried meshes forced`, (await park(fix)).ok, null);
    ok(`${mat}: the carried meshes' frame is still`, await grab(mat + ' mesh'), null);
    const g1 = await ev(rec), pts = (await ev('GLR.fillPointsStats().frames.points')) - pts0;
    // (the pixels more than TOL apart off the exact frame's edges, a box of OFF px about the pixel holding no edge pixel
    // (the edges' summed-area table), and outside R_TIP of the pane's centre)
    const apart = await ev(`(() => { const a = window.__heldPx[${JSON.stringify(at + ' exact')}], b = window.__heldPx[${JSON.stringify(mat + ' mesh')}], c = document.getElementById('canvasL'), W = c.width, H = c.height, r = ${R_TIP} * (window.devicePixelRatio || 1), o = Math.round(${OFF} * (window.devicePixelRatio || 1));
      const d = (p, q, i, j) => Math.max(Math.abs(p[i] - q[j]), Math.abs(p[i + 1] - q[j + 1]), Math.abs(p[i + 2] - q[j + 2])), S = new Int32Array((W + 1) * (H + 1));
      let edges = 0, n = 0, off = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = 4 * (y * W + x), e = (x + 1 < W && d(a, a, i, i + 4) > ${EDGE}) || (y + 1 < H && d(a, a, i, i + 4 * W) > ${EDGE}) ? 1 : 0; edges += e; S[(y + 1) * (W + 1) + x + 1] = e + S[y * (W + 1) + x + 1] + S[(y + 1) * (W + 1) + x] - S[y * (W + 1) + x]; }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (d(a, b, 4 * (y * W + x), 4 * (y * W + x)) <= ${TOL}) continue;
        n++;
        if ((x - W / 2) ** 2 + (y - H / 2) ** 2 <= r * r) continue;
        const x0 = Math.max(0, x - o), x1 = Math.min(W, x + o + 1), y0 = Math.max(0, y - o), y1 = Math.min(H, y + o + 1);
        if (S[y1 * (W + 1) + x1] - S[y0 * (W + 1) + x1] - S[y1 * (W + 1) + x0] + S[y0 * (W + 1) + x0] === 0) off++;
      }
      return { edges, n, off }; })()`);
    const r = info[mat] = { exact: g0, mesh: g1, fill: pts, apart };
    await ev(`__cmwForceForward([]); 1`);
    ok(`${mat}: control: the exact frame is the inverse pass's`, g0.path === 'inverse', r);
    ok(fix ? `${mat}: control: the forced frame is the carried meshes', read with the tiling's fix-up in` : `${mat}: control: the forced frame is the carried meshes', read with no fix-up (fix: false)`, g1.path === 'mesh' && (fix ? g1.fixed === true : (await ev('__cmwSteps().fix')) === false), r);
    ok(`${mat}: control: the fill drew from its point pass`, pts > 0, r);
    ok(`${mat}: control: the exact frame has the wedge's edges`, apart.edges > 0, r);
    ok(`${mat}: off the exact frame's edges and the wedge's tip, at most ${max} pixels of the carried meshes' frame are more than ${TOL} levels from the exact frame`, apart.off <= max, r);
  }
}
return { pass: fails.length === 0, fails, info };
