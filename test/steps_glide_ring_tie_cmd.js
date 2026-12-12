// A glide's frame drawn by the carried meshes below full opacity where the steps view's plain outer ring and the whole
// plane's mesh share the source points and the frame's sheets tie (#2929): the steps z^2, Joukowski and the square root
// (its cut at 180 degrees), Everywhere, colour from z, the strokes, paths and lines off, Opacity 85 % (layers), the
// thread parked at u on the glide into the root, read once the tiling's fix-up (__cmwSvFixed) and the frame's
// preimage grids (__cmwSteps().ready.ready) are in. The root's cut, through the ring's share, leaves sheets there that
// the whole plane's copy alone draws; the layers' resolve of ties tests each partner against the front point a mesh
// draws there. The frame by the carried meshes (__cmwForceForward ['__svGlide']) against the exact frame (the inverse
// pass) at the same u, for each of CASES (the source window's scale s, u):
// - off the cut's images, at most max pixels more than TOL apart (largest channel). Off: more than OFF px (in each
//   axis) from every edge of the exact frame, a pixel more than EDGE levels from its right or lower neighbour; these
//   are the cut's images, where both frames draw the cut and the meshes' own placement of it is most of the difference.
//   The sheets the ring's share leaves out lie off them, on arcs about the pane's centre (on llvmpipe, apart off the
//   cut with them: 845, 390 and 955 at x500 u 2.3 and 2.5 and x700 u 2.7; without: 450, 203 and 178). At x700 the frame
//   draws its preimage grids, whose streaks in the empty wedge by the cut's tip are drawn with those sheets and without
//   them alike (#3031);
// - controls: the exact frame is the inverse pass's and the forced one the carried meshes', drawn in layers
//   (GLR.carryLayerFrames grows) with the plain outer ring among them (__cmwSvRing's m a number: the polar ring's is
//   its id) and through the resolve of the root's two sheets (GLR.carryResolveOrd 2), with preimage grids (pre.last,
//   the grids the frame took) at x700 and none at x500; the exact frame has edges (the share of the pane near them is
//   recorded).
// Each page is opened in the steps view (test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const CASES = [{ s: 500, u: 2.3, max: 620, grids: false }, { s: 500, u: 2.5, max: 280, grids: false }, { s: 700, u: 2.7, max: 410, grids: true }];
// (the frame as it is held, with the tiling's fix-up, and as a glide in motion draws it: held_frames' MOTION_FIX, no fix-up)
const ALPHA = 0.85, TOL = 6, EDGE = 12, OFF = 16;
await view(1440, 900, false, false);
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, UNHELD, MOTION_FIX } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const MODES = [['held', true], ['in motion', MOTION_FIX]];
const STEPS = [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'joukowski', params: {}, on: true }, { type: 'root', params: { n: 2, cut: 180, k: 0 }, on: true }];
const rec = '(() => { const q = __cmwSteps(), r = __cmwSvRing(); return { path: q.glide && q.glide.path, ring: r ? r.m : null, grids: q.pre.last }; })()';
let open = null;
for (const { s, u, max, grids } of CASES) {
  if (open !== s) {
    await openSteps(PORT, STEPS, { shapes: [], srcView: { cx: 0, cy: 0, s } });
    await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', T: 0, bare: true }); 1`);
    open = s;
  }
  // (the grids' landing draws the frame again, which asks for its own fix-up: the second wait reads that frame's)
  const at = `x${s} u ${u}`, ready = (fix) => `${fix ? '__cmwSvFixed() && ' : ''}__cmwSteps().ready.ready`, park = async (fix = true) => {
    await ev(`__cmwSet('alpha', ${ALPHA}); __cmwSteps({ park: ${u} }); 1`);
    const r = await settled({ max: 90000, until: `GLR.pendingLinks === 0 && Math.abs(__cmwSvX() - ${u}) < 1e-9 && ${UNHELD} && !!__cmwSteps().glide && Math.abs(__cmwSteps().glide.u - ${u - 2}) < 1e-6 && ${ready(fix)}` });
    return r.ok && (await settled({ max: 60000, until: ready(fix) })).ok;
  };
  await ev(`__cmwSteps({ fix: true }); __cmwForceForward([]); 1`);
  ok(`${at}: parked`, await park(), null);
  ok(`${at}: the exact frame is still`, await grab(at + ' exact'), null);
  const g0 = await ev(rec);
  for (const [how, fix] of MODES) {
    const mat = `${at} ${how}`, layers0 = await ev('GLR.carryLayerFrames()');
    await ev(`__cmwSteps({ fix: ${fix} }); __cmwForceForward(['__svGlide']); 1`);
    ok(`${mat}: parked, the carried meshes forced`, await park(fix), null);
    ok(`${mat}: the carried meshes' frame is still`, await grab(mat + ' mesh'), null);
    const g1 = await ev(rec), layers = (await ev('GLR.carryLayerFrames()')) - layers0, ord = await ev('GLR.carryResolveOrd()');
    // (the pixels more than TOL apart, largest channel, in all and off the exact frame's edges: a box of OFF px about the
    // pixel holds no edge pixel, counted from the edges' summed-area table)
    const apart = await ev(`(() => { const a = window.__heldPx[${JSON.stringify(at + ' exact')}], b = window.__heldPx[${JSON.stringify(mat + ' mesh')}], c = document.getElementById('canvasL'), W = c.width, H = c.height;
      const d = (p, q, i, j) => Math.max(Math.abs(p[i] - q[j]), Math.abs(p[i + 1] - q[j + 1]), Math.abs(p[i + 2] - q[j + 2])), S = new Int32Array((W + 1) * (H + 1));
      let edges = 0, n = 0, off = 0, near = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = 4 * (y * W + x), e = (x + 1 < W && d(a, a, i, i + 4) > ${EDGE}) || (y + 1 < H && d(a, a, i, i + 4 * W) > ${EDGE}) ? 1 : 0; edges += e; S[(y + 1) * (W + 1) + x + 1] = e + S[y * (W + 1) + x + 1] + S[(y + 1) * (W + 1) + x] - S[y * (W + 1) + x]; }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const x0 = Math.max(0, x - ${OFF}), x1 = Math.min(W, x + ${OFF} + 1), y0 = Math.max(0, y - ${OFF}), y1 = Math.min(H, y + ${OFF} + 1);
        const isNear = S[y1 * (W + 1) + x1] - S[y0 * (W + 1) + x1] - S[y1 * (W + 1) + x0] + S[y0 * (W + 1) + x0] > 0;
        near += isNear;
        if (d(a, b, 4 * (y * W + x), 4 * (y * W + x)) <= ${TOL}) continue;
        n++;
        if (!isNear) off++;
      }
      return { edges, n, off, nearShare: +(near / (W * H)).toFixed(4) }; })()`);
    const r = info[mat] = { exact: g0, mesh: g1, layers, ord, apart };
    await ev(`__cmwForceForward([]); 1`);
    ok(`${mat}: control: the exact frame is the inverse pass's`, g0.path === 'inverse', r);
    ok(`${mat}: control: the forced frame is the carried meshes'`, g1.path === 'mesh', r);
    ok(`${mat}: control: the carried meshes' frame is drawn in layers`, layers > 0, r);
    ok(`${mat}: control: the plain outer ring is among the carried meshes`, typeof g1.ring === 'number', r);
    ok(`${mat}: control: the frame resolves the root's two sheets' ties`, ord === 2, r);
    ok(`${mat}: control: the frame draws ${grids ? 'its preimage grids' : 'no preimage grids'} (pre.last ${grids ? '> 0' : '0'})`, grids ? g1.grids > 0 : g1.grids === 0, r);
    ok(`${mat}: control: the exact frame has edges`, apart.edges > 0, r);
    ok(`${mat}: off the cut's images, at most ${max} pixels of the carried meshes' frame are more than ${TOL} levels from the exact frame`, apart.off <= max, r);
  }
}
return { pass: fails.length === 0, fails, info };
