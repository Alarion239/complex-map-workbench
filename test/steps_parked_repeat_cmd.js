// A repeated step's parked plane, Inside regions (#1472): a plane shows the image of the regions under the whole step, so
// under Newton's map for z³ − 1 repeated twenty times (gallery 28) the plane after the step is coloured at w exactly where
// some chain of twenty backward steps from w ends in the region.
// - coverage: at a grid of pixels 20 px apart, the pixel is coloured iff an independent CPU search finds a chain of
//   backward roots of N (2z³ − 3wz² + 1 = 0, Durand–Kerner in float64, depth first, every root visited) from w to a point of
//   the region. A root set is certified (pairwise distinct, small residual, Vieta's sum and product) and each link is
//   certified by evaluating N forward on it (|N(z) − w| ≤ CHAIN_TOL (1 + |w|)); a root set or link that does not certify,
//   or a search that hits its node cap, is `unresolved` and fails the row, never counts as empty. Samples whose answer
//   changes within EDGE_PX of the pixel are the image's edge, are counted, and are at most EDGE_MAX_SHARE of a row. For the example's square [−2, 2]² every pixel is predicted
//   coloured (the square holds the near-pole preimages of every w);
// - a region that bites both ways, [0.6, 1.6] × [−0.5, 0.5] around the root 1 repeated twice (no pole inside, so the image
//   is a bounded set): the reference predicts some pixels coloured and some not, and the plane matches per pixel in both
//   directions, so a drawing that colours everything, or nothing, fails;
// - control: the same reference with one backward root dropped from every step must predict differently from the whole
//   one, else the rows cannot see a missing root; each row records the plane's own path (__cmwSteps().paths).
// - the colour rule (#1472): where several members of w lie in the region, the plane takes the colour of the first one the
//   search meets, in the solver's fixed depth-first root order (InvOps' REPT section). With the colour plane set to the
//   source plane (T 0) a covered pixel shows the phase of that member's z, so its colour is the region's own colour at z
//   (the same square drawn with no step, read at z): COLOUR_SAMPLES pixels, spread over the covered ones of the grid, are
//   compared with it (a member within a pixel of a change of that colour is no sample) at the first covering member of
//   the CPU twin (__cmwRept({ ws }).first: the first leaf that covers in full), at Repeat ×3 and ×5, each within COLOUR_TOL; controls: the same chains searched in the test's own Durand–Kerner
//   root order, and in its reverse, name another member at the samples, and the colour there differs by more than
//   2 COLOUR_TOL at least COLOUR_ORDER_MIN of them, so a plane that took either of those orders fails. A cyclic shift of
//   the children, (1, 2, 0), fails this row at ×3 but not at ×5; the coverage, hatch, tiles, Landscape, bite and cut
//   control rows catch it there.
// - no seam of the root order through 0 (#4029): on the same T 0 planes, along each ray from 0 at 0, 60, …, 300°, from
//   SEAM_START px out at SEAM_STEP px steps to the sample margin, the pixels SEAM_SIDE px each side of the ray: a pair
//   farther than SEAM_RGB apart is a seam pixel, at most SEAM_MAX of them on the six rays. On the rays toward the branch
//   points ω and ω² (and 1), at 0, 120 and 240°, the walk stops at |w| = SEAM_RMAX, short of them: the cuts the map
//   forces start there and run outward, and are not counted. The principal cube root's cut (sg 1 for this step) seams
//   the rays through 0. Newton's step for z³ + 1 (STEP_PLUS, branch points −1, −ω, −ω², so the rays at 60, 180 and 300°
//   stop) is read the same way at ×3 and ×5: it has no seam through 0 with either order, and keeps the principal cut.
//   Control: the rays at 30, 90, …, 330°, which no cut follows, read the same way, within SEAM_CONTROL_MAX (the
//   crossings of the plane's own edges, which any ray meets); each ray holds samples.
// - the forced cuts are clean lines (#4029; on them |A1| = |A2|, where the solver's larger |A| switches): on the gallery's
//   T 0 planes at ×3 and ×5, drawn bare (__cmwSteps({ bare }): the colour layer alone, no grid, outlines or paths), and
//   read from the canvas's lossless PNG:
//   (a) parked: across the rays at 120 and 240° from |w| = CUT_FROM to the margin, a profile every px along the ray,
//       CUT_PROFILE px each side, counts its colour changes (neighbours farther than SEAM_RGB): at most CUT_DOUBLE_MAX
//       profiles change more than once, and no pixel within CUT_SPECK_PX of the ray is a speck (farther than SEAM_RGB
//       from each of its four neighbours, which are within SEAM_RGB of each other: a dot, not a junction). Control:
//       each ray's profiles read the cut (one change) at more than half of them;
//   (b) glide: at each rail position u of CUT_GLIDE_US (a REPT frame with a head, the record's ops) the frames at
//       u − CUT_GLIDE_DU, u and u + CUT_GLIDE_DU: no pixel flickers (its colour at u farther than SEAM_RGB from both
//       neighbours' while those two are within it). A cut that moves monotonically with u, or stays, changes a pixel
//       at most once across the three frames; a tie read differently from frame to frame turns pixels back. The
//       frames are near enough that the plane's edges, the cuts', move under a pixel between them, and no cut jumps:
//       adjacent frames differ at at most CUT_MOVE_MAX of the middle frame's edge pixels (pixels farther than SEAM_RGB
//       from their right or lower neighbour). Control: the frames read in the order u − CUT_GLIDE_DU,
//       u + CUT_GLIDE_DU, u − CUT_GLIDE_DU count a flicker at each u (each pixel that changed).
//       Back at rest, the parked plane is byte-identical to its first drawing.
// A sample is coloured when its pixel lies nearer the same plane drawn Everywhere (scope 'all') than the paper (the plane
// with no region); one within AMBIG_TOL of both (the colour plane's own light rings, near the paper) is ambiguous, not
// scored, counted, and at most FAINT_MAX_SHARE of a row. Every plane is read with the shapes' strokes hidden: the fill
// alone.
// - the renderer's own unresolved pixels: the gallery plane holds none of the grey no-value hatch (#1444's measure), and,
//   as its control, a search starved to STARVED_NODES root solves (__cmwRept({ nodes })) hatches most of it, and so does a
//   non-finite root (NaN, then an infinity) forced into every first node (__cmwRept({ poison })): it reads unresolved,
//   never covered or empty; the gallery's Landscape counts no unresolved pixel in its region mask and draws no hatch,
//   and its starved control counts some, marks each one no-value in the mask (__cmwRept({ land: true })) and draws the
//   hatch on at least LAND_HATCH_MIN of the canvas; each row's info carries the CPU twin's root solves and pruned
//   children at its samples (__cmwRept({ ws }), info only).
// - the tiled draw (landconsult's condition 3 (b)): a REPT draw renders in passes of at most the tile bound, one tile a
//   call, its own submission, and the pane reports its frame pending until the picture is complete: the gallery plane
//   draws in one tile of the first pass and none of the second; with the first pass's budget at FAST_TEST_NODES and the
//   bound at TILE_TEST_SOLVES its second pass takes more than one tile, one a call, none past the bound (a glide frame
//   drawn between, as the glide warm-up can, walks its whole frame in one call and is counted apart; control: one was
//   drawn), and the finished
//   picture is pixel-identical to the same plane drawn with each pass in one tile (the bound at ONE_TILE_SOLVES); with
//   the second pass held the frame stays pending; a redraw of the finished picture walks nothing (a cache hit), and a
//   look setting changed (the region's colour) or a lost context walks again (__cmwRept({ tiles, fast, holdB, lose,
//   tileStats })).
// - the settle: every row that reads the parked plane reads it after a wait for __cmwSteps().ready and the left pane's
//   frame not pending (PARKED_DRAWN, at most PARKED_SETTLE ms, a failure of its own when it runs out); with the second
//   pass held, ready stays false and that wait runs out (its control), so no row can read the pending stand-in.
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const PITCH = 20;          // px between the sampled pixels
const AXIS_OFF = 10;       // px: the grid sits between the axis lines, whose ink is not the plane's colour
const EDGE_PX = 1.5;       // px: a sample whose reference answer changes within this distance is on the image's edge and is not scored
const EDGE_MAX_SHARE = 0.05;   // most samples of a row that may be unscored edge samples
const AMBIG_TOL = 24;      // RGB distance: a pixel whose distances to the Everywhere colour and to the paper differ by less is ambiguous
const FAINT_MAX_SHARE = 0.05;   // most samples of a row that may be ambiguous
// the grey no-value hatch (#1444's measure): the channels within HATCH_SPREAD of each other, between HATCH_LO and HATCH_HI
const HATCH_SPREAD = 3, HATCH_LO = 100, HATCH_HI = 130;
const STARVED_NODES = 5;   // root solves per pixel of the control's starved search (the gallery needs 20)
const STARVED_MIN_SHARE = 0.5;   // least share of the plane's pixels the starved search hatches
// least share of the Landscape's canvas the starved search hatches (the surface covers part of the canvas)
const LAND_HATCH_MIN = 0.05;
const CHAIN_TOL = 1e-6;    // relative error of a certified backward link
const NODE_CAP = 4e5;      // nodes of the backward search before it reads `unresolved`
const CHAIN_N = 20;        // the repeat count of the scene
const REPEAT_LEN = 1;      // steps in the repeated block
const MARGIN = 0.14;       // share of the canvas, as the rulers' margin, left out of the sample
const STEP_EXPR = 'z-(z^3-1)/(3*z^2)';
const COLOUR_NS = [3, 5];  // the colour rows' repeat counts (the gallery example's ×3, raised to ×5)
const COLOUR_SAMPLES = 30; // covered pixels of a colour row
// COLOUR_TOL: RGB distance between the plane's colour at a pixel and the region's colour at the member's z. Form: pixel
// count, "less is better", max(L + 2SD, 2L). The largest distance over the 30 samples reads 5.83 at ×3 and 11 at ×5,
// the same in 10 runs (llvmpipe, Vulkan 1.4.318, 2026-12-25, #4029; a deterministic frame, SD 0), so L = 11 and
// 2L = 22. The ×5 sample at w = (−2.357, 1.5) has its first covering member at z = (0.043, −0.147), near the step's
// pole 0, where the source plane's colour (its modulus shading) changes fastest, and the plane and the region differ
// there in lightness alone, (−7, −6, −6). It is not on a forced cut (arg w 147.5°, 27.5° from the 120° ray) or the
// region's edge (|z| ≪ 2). Must-fail and halfway check (by hand, glsl.js's reptWalk): with the child order reversed,
// (2, 1, 0), all 30 samples are off at ×3 and at ×5, the smallest at 140.2 and 137.0, so the bar is under half the
// mutant's reading; with the order (1, 2, 0), 17 of 30 are off at ×3 (the smallest 152.3) and none at ×5.
const COLOUR_TOL = 22;
// COLOUR_ORDER_MIN: samples (of 30) at which another root order's member has a colour more than 2 COLOUR_TOL from the first
// covering member's. Form: "more is good", min(L − 2SD, L / 2), SD 0: the smallest reading over the Durand–Kerner and the
// reversed order, ×3 and ×5, is L = 22 (same runs: 23, 22, 28, 30), so L / 2 = 11.
const COLOUR_ORDER_MIN = 11;
// the seam rows: px from 0 to the first pair, px between pairs, px from the ray to each pixel of a pair; RGB distance of a
// seam pair; |w| where the walk stops on the forced cuts' rays
const SEAM_START = 12, SEAM_STEP = 3, SEAM_SIDE = 2, SEAM_RGB = 40, SEAM_RMAX = 0.95;
// the cut rows: |w| where the profiles across the gallery's forced cuts start, px each side of the ray a profile reads,
// px from the ray a speck may lie; the glide's rail positions (none a copy's end at ×3 or ×5) and the rail distance to
// the frames read beside each
const CUT_FROM = 1.1, CUT_PROFILE = 4, CUT_SPECK_PX = 2, CUT_RAYS = [120, 240];
const CUT_GLIDE_US = [0.45, 0.55, 0.7, 0.85], CUT_GLIDE_DU = 0.0005;
// CUT_DOUBLE_MAX: profiles (of the two cut rays' 1-px-spaced ones) with more than one colour change. Form: pixel count,
// 2L. Each is where the image of the region's edge meets the cut (a T junction, two changes within the profile): ×3
// reads 2, ×5 reads 1, the same in 6 runs (llvmpipe, Vulkan 1.4.318, 2026-12-25, #4029; a deterministic frame, SD 0),
// so L = 2 and 2L = 4. Must-fail (by hand, glsl.js's REPT node): the larger |A| picked the other way on a checkerboard of
// pixels where |A1| and |A2| are within 5 % reads 174 (×3) and 149 (×5), and 251 and 173 specks (that row's bar: 0).
const CUT_DOUBLE_MAX = 4;
// CUT_MOVE_MAX: pixels changed between adjacent glide frames (the more of the two pairs), as a share of the middle
// frame's edge pixels, the largest over CUT_GLIDE_US. Form: pixel share, 2L. ×3 reads 0.2892, ×5 0.4046 (same runs), so
// 2L = 0.81. Must-fail (by hand, opRept): a glide frame's cut sign flipped at each op built reads 4.70 (×3) and 97.6 (×5),
// with 2 and 34 flickering pixels (that row's bar: 0).
const CUT_MOVE_MAX = 0.81;
const STEP_PLUS = 'z-(z^3+1)/(3*z^2)';   // Newton's step for z³ + 1: its branch points at −1, −ω, −ω²
const SEAM_RAYS = [0, 60, 120, 180, 240, 300], SEAM_CONTROL = [30, 90, 150, 210, 270, 330];
// SEAM_MAX: seam pairs on the six rays at multiples of 60° (the curved edges of the first covering member and of the
// colour plane cross any ray a few times); SEAM_CONTROL_MAX: the same on the control rays at 30 + 60k°. Form: pixel
// count, max(L + 2SD, 2L), rounded up, each from its own rays. The rays at multiples of 60° read 1 (×3) and 1 (×5) for
// the gallery step, 4 and 1 for STEP_PLUS, so L = 4 and 2L = 8; the rays at 30 + 60k° 4, 2, 7 and 2, so L = 7 and
// 2L = 14; the same in 6 runs (llvmpipe, Vulkan 1.4.318, 2026-12-25, #4029; a deterministic frame, SD 0). SEAM_RMAX is
// the largest stop of 0.9, 0.95 and 0.98 at which every reading equals its 0.9 value: at 0.95 they read 1, 1, 4 and 1
// again; at 0.98 the gallery's ×5 reads 2 and STEP_PLUS's ×5 reads 2 (the 240° and 60° rays meet their forced cuts).
// Must-fail: with the principal cube root (#4029's base f4754564a) the gallery's rays at multiples of 60° read 266 at
// ×3 and 388 at ×5 (at SEAM_RMAX 0.9; a farther stop only adds samples), so the bar is under half the smaller reading;
// STEP_PLUS reads 4 and 1 there too (its order is unchanged).
const SEAM_MAX = 8, SEAM_CONTROL_MAX = 14;
const CUT_DEG = 180;       // the formula step's cut direction
const BITE_N = 2;          // the bite scene's repeat count: its image is a bounded set the grid resolves
const BITE = { a: [0.6, -0.5], b: [1.6, 0.5] };
const SQUARE = { a: [-2, -2], b: [2, 2] };   // the gallery example's region
const VIEW_W = 1200, VIEW_H = 800, VIEW_SCALE = 140;   // px: the page, and the scene's px per unit
const NEXT_ID = 50;        // the state's next shape id
const SETTLE_LONG = 60000, SETTLE_SHORT = 30000;   // ms: the waits for the page and for the plane
const LIST_MAX = 8;        // disagreements listed in a failure
// the cubic of one backward step, N(z) = w ⇔ 2z³ − 3wz² + 1 = 0 (CUBIC_A = 3/2 per unit of w, CUBIC_C = 1/2 of the monic form)
const CUBIC_A = 1.5, CUBIC_C = 0.5, ROOTS = 3, TINY = 1e-300;
const DK_ITER = 200, DK_START = [[0.4, 0.9], [-0.9, 0.3], [0.7, -0.6]];
const WEAK_ITER = 3;       // Durand–Kerner passes of the control: too few to certify any root set
const ROOT_SEP = 1e-12;    // smallest relative distance between two certified roots
const ROOT_RES = 1e-9;     // relative residual a certified root may have
const VIETA_TOL = 1e-9;    // relative error of the roots' sum and product
const CONTROL_SAMPLES = 20;   // grid samples the weak-iteration control reads
const TILE_TEST_SOLVES = 2 ** 26;   // root solves of a tile in the tiled rows: 65,536 px at 1,024 solves a pixel, a few tiles of the plane
const ONE_TILE_SOLVES = 2 ** 50;    // ... in the one-tile reference: one tile holds the whole plane
const HELD_TILE_SOLVES = 2 ** 49;   // ... in the held rows: one tile too
const FAST_TEST_NODES = 5;     // the first pass's budget in the tiled rows: the gallery's 20 solves go on in the second pass
const HELD_FRAMES = 20;        // frames watched with the second pass held
const PENDING_FRAMES = 40;     // frames watched for the pane's pending status while tiles remain
const CI_TEST = 1;             // the region's colour index in the cache-miss control (the scene's own: 0)
const ready = () => settled({ max: SETTLE_LONG, until: 'typeof __cmwExample === "function" && typeof __cmwSteps === "function" && !!window.GLR' });
// the parked plane is drawn (test/lib/parked_kit.js's PARKED_DRAWN): waited for at most PARKED_SETTLE ms, a named
// failure when it runs out; the held control waits HELD_SETTLE ms for it, and it must run out
const PARKED_SETTLE = SETTLE_LONG, HELD_SETTLE = 3000;
const { PARKED_DRAWN, loadGallery, parkInside } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'parked_kit.js'), 'utf8'))({ ev, settled, exampleNames });
const settleParked = (max, panes) => settled({ max, panes, until: PARKED_DRAWN });
await view(VIEW_W, VIEW_H, false, false);
const stateFor = (rect, n, extra, expr = STEP_EXPR) => Object.assign({ v3: true, v4: true, v5: true, v6: true, exactImages: true, nextId: NEXT_ID, focus: 0, srcView: { cx: 0, cy: 0, s: VIEW_SCALE },
  shapes: rect === 'paper' ? [] : [{ id: 's1', kind: 'rect', a: rect.a, b: rect.b, ci: 0, visible: true }],
  steps: [{ type: 'custom', params: { expr, cut: CUT_DEG }, on: true, repeat: { n, len: REPEAT_LEN } }] }, extra);
// extra: state keys over the scene's (the colour rows' hidden grid lines, and no step for the region's own colour)
const open = async (rect, n, extra, expr) => {
  const ns = 'sp' + Date.now();
  await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
  if (rect) await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(stateFor(rect, n, extra, expr)))}); 1`);
  await go(`http://localhost:${PORT}/test.html?view=steps&ns=${ns}&lang=en`);
  await ready();
  // (the plane's fill read alone: a region's outline, drawn under a REPT plan while its carried boundary stays resolved
  // (steps_rept_outline_cmd.js), lies over the fill's edge with its casing, and is not what these rows read)
  await ev('__cmwHideStrokes(true), 1');
  if (!rect) { await loadGallery(SETTLE_LONG); await ready(); }
  if (extra && extra.steps) { await settled({ max: SETTLE_LONG, panes: true }); return; }
  await parkInside(SETTLE_LONG);
  const st = await settleParked(PARKED_SETTLE);
  ok(`the parked plane (${rect === 'paper' ? 'no region' : rect ? 'a rect' : 'the gallery'}, ×${n}) is drawn within ${PARKED_SETTLE} ms: ready, no REPT tile pending`, st.ok, st.busy);
};
const sample = (ws) => ev(`(() => {
  const cs = [...document.querySelectorAll('#plotL canvas')].sort((p, q) => q.width * q.height - p.width * p.height), c = cs[0], x = c.getContext('2d'), r = c.getBoundingClientRect();
  const m = Math.round(Math.min(c.width, c.height) * ${MARGIN}), out = [];
  for (const [re, im] of ${JSON.stringify(ws)}) {
    const p = __cmwW2S('L', re, im); if (!p) { out.push(null); continue; }
    const px = Math.round((p[0] - r.left) * c.width / r.width), py = Math.round((p[1] - r.top) * c.height / r.height);
    if (px < m || py < m || px >= c.width - m || py >= c.height - m) { out.push(null); continue; }
    const d = x.getImageData(px, py, 1, 1).data; out.push([d[0], d[1], d[2]]);
  }
  return out;
})()`);
// the paper at plane points ws: the same chain and view with no region (every pixel the paper and its grid), cached per window
const papers = new Map();
const paperAt = async (win, reps, ws) => {
  const key = JSON.stringify([win, reps]);
  if (!papers.has(key)) {
    await open('paper', reps);
    const W = await ev('__cmwSteps().win');
    papers.set(key, JSON.stringify(W) === JSON.stringify(win) ? await sample(ws) : ws.map(() => null));
  }
  return papers.get(key);
};
const grid = (win) => {
  const [cx, cy, s] = win, W = VIEW_W / 2, H = VIEW_H / 2, ws = [];
  for (let j = -Math.floor(H / PITCH); j <= Math.floor(H / PITCH); j++) for (let i = -Math.floor(W / PITCH); i <= Math.floor(W / PITCH); i++) ws.push([cx + (i * PITCH + AXIS_OFF) / s, cy - (j * PITCH + AXIS_OFF) / s]);
  return ws;
};
// the roots of 2z³ − 3wz² + 1 = 0 by Durand–Kerner, certified: pairwise distinct, each with a small residual, and the sum and
// product of Vieta; null when any of that fails (the search then reads `unresolved`, it never skips a root)
const roots3 = (wr, wi, iters = DK_ITER) => {
  const a = [-CUBIC_A * wr, -CUBIC_A * wi], p = (zr, zi) => { const z2r = zr * zr - zi * zi, z2i = 2 * zr * zi, z3r = z2r * zr - z2i * zi, z3i = z2r * zi + z2i * zr; return [z3r + (a[0] * z2r - a[1] * z2i) + CUBIC_C, z3i + (a[0] * z2i + a[1] * z2r)]; };
  let z = DK_START.map((q) => q.slice());
  for (let it = 0; it < iters; it++) z = z.map((zi, i) => {
    const f = p(zi[0], zi[1]); let dr = 1, di = 0;
    z.forEach((zj, j) => { if (j === i) return; const er = zi[0] - zj[0], ei = zi[1] - zj[1]; [dr, di] = [dr * er - di * ei, dr * ei + di * er]; });
    const q = dr * dr + di * di || TINY; return [zi[0] - (f[0] * dr + f[1] * di) / q, zi[1] - (f[1] * dr - f[0] * di) / q];
  });
  const mod = (q) => Math.hypot(q[0], q[1]), big = Math.max(...z.map(mod));
  if (z.some((q) => !Number.isFinite(q[0]) || !Number.isFinite(q[1]))) return null;
  for (let i = 0; i < ROOTS; i++) {
    const r = p(z[i][0], z[i][1]);
    if (mod(r) > ROOT_RES * (2 * mod(z[i]) ** 3 + 3 * Math.hypot(wr, wi) * mod(z[i]) ** 2 + 1)) return null;
    for (let j = i + 1; j < ROOTS; j++) if (Math.hypot(z[i][0] - z[j][0], z[i][1] - z[j][1]) <= ROOT_SEP * (1 + big)) return null;
  }
  const sr = z[0][0] + z[1][0] + z[2][0], si = z[0][1] + z[1][1] + z[2][1];
  const m01 = [z[0][0] * z[1][0] - z[0][1] * z[1][1], z[0][0] * z[1][1] + z[0][1] * z[1][0]], pr = m01[0] * z[2][0] - m01[1] * z[2][1], pi = m01[0] * z[2][1] + m01[1] * z[2][0];
  if (Math.hypot(sr - CUBIC_A * wr, si - CUBIC_A * wi) > VIETA_TOL * (1 + CUBIC_A * Math.hypot(wr, wi) + ROOTS * big)) return null;
  if (Math.hypot(pr + CUBIC_C, pi) > VIETA_TOL * (1 + CUBIC_C + big ** ROOTS)) return null;
  return z;
};
const Nfwd = (z) => { const z2r = z[0] * z[0] - z[1] * z[1], z2i = 2 * z[0] * z[1], z3r = z2r * z[0] - z2i * z[1], z3i = z2r * z[1] + z2i * z[0], dr = 3 * z2r, di = 3 * z2i, q = dr * dr + di * di; return [z[0] - ((z3r - 1) * dr + z3i * di) / q, z[1] - (z3i * dr - (z3r - 1) * di) / q]; };
const inRect = (z, R) => z[0] >= R.a[0] && z[0] <= R.b[0] && z[1] >= R.a[1] && z[1] <= R.b[1];
// -> 1 (a certified chain into R), 0 (the search is exhausted: every root of every step visited), -1 (unresolved: the node cap, or a
// root set that does not certify); drop: the root index left out of every step; iters: Durand–Kerner passes
// rev: each step's roots taken in the reverse order; the search reports the first member in R (its z) it meets
const search = (w, R, drop, n, iters = DK_ITER, rev = false) => {
  let nodes = 0, bad = false, hit = null;
  const go = (v, depth) => {
    if (depth === 0) { if (inRect(v, R)) { hit = v; return true; } return false; }
    if (++nodes > NODE_CAP) { bad = true; return false; }
    const all = roots3(v[0], v[1], iters);
    if (!all) { bad = true; return false; }
    const order = rev ? [2, 1, 0] : [0, 1, 2];
    for (const i of order) {
      const z = all[i];
      if (i === drop) continue;
      const f = Nfwd(z);
      if (!(Math.hypot(f[0] - v[0], f[1] - v[1]) <= CHAIN_TOL * (1 + Math.hypot(v[0], v[1])))) { bad = true; return false; }
      if (go(z, depth - 1)) return true;
      if (bad) return false;
    }
    return false;
  };
  const r = go(w, n);
  return { r: r ? 1 : bad ? -1 : 0, z: hit };
};
const chain = (w, R, drop, n, iters = DK_ITER) => search(w, R, drop, n, iters).r;
const row = async (label, rect, dropRoot, reps = CHAIN_N) => {
  await open(rect, reps);
  const B = await ev('(() => { const s = __cmwSteps(); return { win: s.win, paths: s.paths, scope: s.scope }; })()');
  if (!B || !B.win) { ok(label + ': plane window', false, JSON.stringify(B)); return null; }
  const R = rect || SQUARE, ws = grid(B.win), pin = await sample(ws);
  const twin = await ev(`__cmwRept ? __cmwRept({ ws: ${JSON.stringify(ws)} }) : null`);
  await ev(`__cmwSteps({ scope: 'all' }); 1`); await settled({ max: SETTLE_LONG, panes: true });
  const pall = await sample(ws), pap = await paperAt(B.win, reps, ws);
  // coloured: nearer the Everywhere colour than the paper; null: off the canvas, or ambiguous (FAINT)
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  let faint = 0;
  const got = pin.map((c, k) => {
    if (!c || !pall[k] || !pap[k]) return null;
    const da = dist(c, pall[k]), dp = dist(c, pap[k]);
    if (Math.abs(da - dp) < AMBIG_TOL) { faint++; return null; }
    return da < dp ? 1 : 0;
  });
  let n = 0, agree = 0, pred1 = 0, got1 = 0, unres = 0, edge = 0; const bad = [];
  ws.forEach((w, k) => {
    if (got[k] == null) return;
    const p = chain(w, R, dropRoot, reps), e = EDGE_PX / B.win[2];
    if (p < 0) { unres++; return; }
    if ([[e, 0], [-e, 0], [0, e], [0, -e]].some(([dx, dy]) => chain([w[0] + dx, w[1] + dy], R, dropRoot, reps) !== p)) { edge++; return; }
    n++; pred1 += p; got1 += got[k];
    if (p === got[k]) agree++; else if (bad.length < LIST_MAX) bad.push({ w: w.map((v) => +v.toFixed(3)), predicted: p, plane: got[k] });
  });
  info[label] = { samples: n, agree, predictedColoured: pred1, planeColoured: got1, unresolved: unres, edge, faint, twin, paths: B.paths, disagreements: bad };
  return { n, agree, pred1, got1, unres, edge, faint, ws, win: B.win, paths: B.paths };
};
const main = await row('gallery square', null);
if (main) {
  ok('gallery square: no unresolved reference sample', main.unres === 0, main.unres);
  ok('gallery square: edge samples are few', main.edge <= EDGE_MAX_SHARE * (main.n + main.edge + main.unres), `${main.edge} edge of ${main.n + main.edge + main.unres}`);
  // (rows over the scored samples hold only when there are some)
  ok('gallery square: the reference predicts every sample coloured', main.n > 0 && main.pred1 === main.n, `${main.pred1}/${main.n}`);
  ok('gallery square: the plane colours what a chain of backward roots reaches', main.n > 0 && main.agree === main.n, `${main.agree}/${main.n} agree, plane colours ${main.got1}`);
  ok('gallery square: ambiguous samples are few', main.faint <= FAINT_MAX_SHARE * (main.n + main.edge + main.unres + main.faint), `${main.faint} ambiguous`);
}
// the renderer's own unresolved pixels: the grey no-value hatch over the plane canvas (#1444's measure)
// what the left pane says of its picture: the note's box, the LED's class and tip, and the description a screen reader reads
const HATCHED_NOTE = 'Where the plane is hatched, the exact image could not be found.';
// (the note is the description's first part, the plane's cuts after it: hatchSaid(said) reads whether the description says it)
const hatchSaid = (said) => (said || '').startsWith(HATCHED_NOTE);
const HATCH_SAID = "(document.getElementById('overlayLSay') || { textContent: '' }).textContent.startsWith(" + JSON.stringify(HATCHED_NOTE) + ')';   // a page condition: the pane has said it (the hatch's answer comes a frame after its draw)
const paneSaid = () => ev(`(() => { const led = document.getElementById('leftLed'), say = document.getElementById('overlayLSay'); return { note: __cmwNoteBox('L'), led: led && led.className, tip: led && led.getAttribute('data-tip'), said: say ? say.textContent : '' }; })()`);
const hatchCount = () => ev(`(() => {
  const cs = [...document.querySelectorAll('#plotL canvas')].sort((p, q) => q.width * q.height - p.width * p.height), c = cs[0], d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let h = 0;
  for (let i = 0; i < d.length; i += 4) if (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) <= ${HATCH_SPREAD} && d[i] >= ${HATCH_LO} && d[i] <= ${HATCH_HI}) h++;
  return { hatch: h, pixels: d.length / 4 };
})()`);
{
  await open(null, CHAIN_N);
  // (a fresh page's first open: the tile account since the page loaded, the gallery's parked plane walked once, under one
  // key of the accumulation cache)
  const first = await ev('typeof __cmwRept === "function" ? __cmwRept({ tileStats: true }) : null');
  info.firstOpen = first;
  ok('a fresh page\'s first open walks the parked plane once: one tile of the first pass, one accumulation entry kept', !!first && first.tilesA === 1 && first.kept === 1, first);
  const h0 = await hatchCount();
  ok('gallery square: the plane draws no unresolved hatch', h0.hatch === 0, h0);
  const s0 = await paneSaid();
  ok('gallery square: no note on the pane, the LED up to date, nothing said of a hatch', !s0.note && !/\berr\b/.test(s0.led || '') && s0.tip !== HATCHED_NOTE && !hatchSaid(s0.said), s0);
  const hooked = await ev('typeof __cmwRept === "function"');
  if (hooked) { await ev(`__cmwRept({ nodes: ${STARVED_NODES} }); 1`); await settled({ max: SETTLE_LONG, panes: true, until: HATCH_SAID }); }
  const h1 = await hatchCount(), s1 = await paneSaid();
  if (hooked) { await ev('__cmwRept({ nodes: 0 }); 1'); await settled({ max: SETTLE_LONG, panes: true }); }
  const s2 = await paneSaid();
  ok('control: the starved plane says it is hatched: a note on the pane, the LED red with the sentence as its tip, and the sentence as the pane\'s description', hooked && !!s1.note && /\berr\b/.test(s1.led || '') && s1.tip === HATCHED_NOTE && hatchSaid(s1.said), s1);
  ok('control: the note goes with the hatch (the search restored, nothing is hatched or said)', hooked && !s2.note && !/\berr\b/.test(s2.led || '') && !hatchSaid(s2.said), s2);
  info['starved search'] = Object.assign({ nodes: STARVED_NODES, hooked }, h1);
  ok(`control: a search starved to ${STARVED_NODES} root solves hatches at least ${STARVED_MIN_SHARE * 100} % of the plane`, hooked && h1.hatch >= STARVED_MIN_SHARE * h1.pixels, h1);
  for (const poison of ['nan', 'inf']) {
    if (hooked) { await ev(`__cmwRept({ poison: '${poison}' }); 1`); await settled({ max: SETTLE_LONG, panes: true }); }
    const hp = await hatchCount();
    if (hooked) { await ev('__cmwRept({ poison: null }); 1'); await settled({ max: SETTLE_LONG, panes: true }); }
    info[`${poison} root`] = hp;
    ok(`control: a ${poison === 'nan' ? 'NaN' : 'infinite'} root in every first node reads unresolved (the hatch on at least ${STARVED_MIN_SHARE * 100} % of the plane)`, hooked && hp.hatch >= STARVED_MIN_SHARE * hp.pixels, hp);
  }
  // the tiled draw: the gallery in one tile; then the second pass in one tile and in tiles of TILE_TEST_SOLVES, with the
  // pane's pending status while they draw, the two pictures pixel-identical; the second pass held; a cache hit; a miss
  if (hooked) {
    // (the picture read as the canvas's lossless PNG: getImageData's readback of the same unchanged canvas can come back
    // different between two reads, as Chrome moves a canvas the page reads often off the GPU)
    const picture = () => ev(`(() => {
      const cs = [...document.querySelectorAll('#plotL canvas')].sort((p, q) => q.width * q.height - p.width * p.height), c = cs[0], d = c.toDataURL('image/png');
      let h = 2166136261;
      for (let i = 0; i < d.length; i++) h = Math.imul(h ^ d.charCodeAt(i), 16777619);
      return { hash: h >>> 0, pixels: c.width * c.height };
    })()`);
    const frames = (n) => ev(`new Promise((r) => { let k = ${n}; const f = () => (--k > 0 ? requestAnimationFrame(f) : r(1)); requestAnimationFrame(f); })`);
    const pendingNow = () => ev(`(() => { const s = __cmwPaneStatus('L'); return !!(s && s.pending); })()`);
    const pendingSeen = async () => { for (let i = 0; i < PENDING_FRAMES; i++) { await frames(2); if (await pendingNow()) return true; } return false; };
    const redraw = async (o) => { await ev(`__cmwRept(${JSON.stringify(o)}); 1`); await frames(2); await settled({ max: SETTLE_LONG, panes: true }); return ev('__cmwRept({ tileStats: true })'); };
    // (the gallery as drawn: a fresh walk, the bound one past its own so the signature is new)
    await ev('__cmwRept({ tileStats: true })');
    const gal = await redraw({ tiles: ONE_TILE_SOLVES });
    ok('the gallery plane draws in one tile of the first pass and none of the second', gal.tilesA === 1 && gal.tilesB === 0 && gal.composites >= 1, gal);
    const one = await redraw({ fast: FAST_TEST_NODES }), p1 = await picture();
    ok(`with the first pass at ${FAST_TEST_NODES} solves the second pass draws, in one tile a call`, one.tilesB >= 1 && one.maxTilesPerCall === 1, one);
    await ev(`__cmwRept({ tiles: ${TILE_TEST_SOLVES} }); 1`);
    const pend = await pendingSeen();
    await settled({ max: SETTLE_LONG, panes: true });
    // (a glide frame drawn inside the row's window, as the glide warm-up at rest can draw one: it walks its whole frame
    // in one call, counted apart in glides and glideTiles, so the plane's tiles a call and root solves a tile read the
    // plane's own calls; then the plane parked again, its picture from the cache)
    await ev('__cmwSteps({ x: 0.5 }); 1'); await frames(2); await settled({ max: SETTLE_LONG, panes: true });
    await ev('__cmwSteps({ go: 1, now: true }); 1'); await settled({ max: SETTLE_LONG, until: '!__cmwSteps().anim && !__cmwSteps().play' }); await settled({ max: SETTLE_LONG, panes: true });
    const tiled = await ev('__cmwRept({ tileStats: true })'), p2 = await picture();
    ok('control: a glide frame was drawn inside the tiled row\'s window (its walks counted apart, glides)', tiled.glides > 0, tiled);
    ok(`in tiles of ${TILE_TEST_SOLVES} root solves: more than one tile, one a call, none past the bound`, tiled.tilesB > 1 && tiled.maxTilesPerCall === 1 && tiled.maxTileSolves <= TILE_TEST_SOLVES, tiled);
    ok('while tiles remain, the pane reports its frame as pending', pend === true, pend);
    ok('the tiled picture is pixel-identical to the one-tile picture', p1.hash === p2.hash && p1.pixels === p2.pixels, [p1, p2]);
    // the second pass held: the continue pixels are never shown, the frame stays pending; released, the same picture
    // (a bound of its own: the signature is new, so the plane is walked again. Once the plane is drawn, the tile account
    // is read, which empties it, in the same script as the hold, so no frame comes between: a redraw of the finished
    // plane before the hold is a composite of its cached picture, and would count as the held draw's)
    await settled({ max: SETTLE_LONG, panes: true });
    await ev(`(() => { __cmwRept({ tileStats: true }); __cmwRept({ holdB: true, tiles: ${HELD_TILE_SOLVES} }); return 1; })()`);
    let heldPending = 0;
    for (let i = 0; i < HELD_FRAMES; i++) { await frames(2); if (await pendingNow()) heldPending++; }
    // (the parked settle's own condition, without the kit's pane check: it must not pass on the stand-in)
    const heldReady = await ev('__cmwSteps().ready'), heldSettle = await settleParked(HELD_SETTLE, false);
    const held = await ev('__cmwRept({ tileStats: true })');
    ok('with the second pass held __cmwSteps().ready stays false (a REPT part not done)', !!heldReady && heldReady.ready === false && !!heldReady.parts.rept, heldReady);
    ok(`control: with the second pass held the parked settle runs out after ${HELD_SETTLE} ms (it does not pass on the stand-in)`, heldSettle.ok === false, heldSettle);
    ok('with the second pass held the frame stays pending and no picture is drawn', heldPending >= HELD_FRAMES - 1 && held.composites === 0 && held.tilesB === 0, { heldPending, held });
    const rel = await redraw({ holdB: false }), p3 = await picture();
    ok('released, it draws the same picture', rel.tilesB >= 1 && p3.hash === p1.hash, [rel, p3, p1]);
    // (a first redraw finishes any other REPT draw the release left partway, a step card's say; the second changes nothing)
    await redraw({ nodes: 0 });
    const hit = await redraw({ nodes: 0 });
    ok('a redraw of the finished picture walks nothing (a cache hit)', hit.searches === 0 && hit.composites >= 1, hit);
    const look = await redraw({ fast: 0, tiles: 0 });
    await ev(`__cmwRept({ ci: ${CI_TEST} }); 1`); await frames(2); await settled({ max: SETTLE_LONG, panes: true });
    const miss = await ev('__cmwRept({ tileStats: true })');
    await ev('__cmwRept({ ci: 0 }); 1'); await frames(2); await settled({ max: SETTLE_LONG, panes: true });
    ok('control: a changed look setting (the region\'s colour) walks again', miss.searches > 0, { look, miss });
    await ev('__cmwRept({ tileStats: true })');
    const lost = await ev('__cmwRept({ lose: true })');
    // (the restored context links every program again, and the plane is a stand-in until they land: the tile account
    // is summed until a walk and its composite came, at most PARKED_SETTLE ms)
    const after = { searches: 0, composites: 0 }, lostT0 = Date.now();
    while (Date.now() - lostT0 < PARKED_SETTLE && !(after.searches > 0 && after.composites > 0)) {
      await frames(4);
      const s = await ev('__cmwRept({ tileStats: true })');
      after.searches += s.searches; after.composites += s.composites;
    }
    ok('control: after a lost context the plane walks again', lost === true && after.searches > 0, { lost, after });
    info['tiled draw'] = { gal, one, tiled, pendingSeen: pend, held, rel, hit, miss, after, pictures: [p1, p2, p3] };
  } else ok('the tiled draw: the REPT hooks (__cmwRept) exist', false, 'no hook');
  // the Landscape's region mask (svLandMask): its unresolved pixels counted and marked no-value in the mask, and the
  // surface draws the grey no-value hatch over them (#1444's measure), as a flat plane does; none for the gallery
  await ev(`__cmwSteps({ surf: 'land' }); 1`); await settled({ max: SETTLE_LONG, panes: true });
  const l0 = hooked ? await ev('__cmwRept({ land: true })') : null, lh0 = await hatchCount();
  ok('gallery square, Landscape: the region mask counts no unresolved pixel', !!l0 && l0.unresolved === 0, l0);
  ok('gallery square, Landscape: the surface draws no unresolved hatch', lh0.hatch === 0, lh0);
  const ls0 = await paneSaid();
  ok('gallery square, Landscape: no note on the pane, the LED up to date, nothing said of a hatch', !ls0.note && !/\berr\b/.test(ls0.led || '') && ls0.tip !== HATCHED_NOTE && !hatchSaid(ls0.said), ls0);
  if (hooked) { await ev(`__cmwRept({ nodes: ${STARVED_NODES} }); 1`); await settled({ max: SETTLE_LONG, panes: true }); }
  const l1 = hooked ? await ev('__cmwRept({ land: true })') : null, lh1 = await hatchCount(), ls1 = await paneSaid();
  if (hooked) { await ev('__cmwRept({ nodes: 0 }); 1'); await settled({ max: SETTLE_LONG, panes: true }); }
  const ls2 = await paneSaid();
  ok('starved search, Landscape: it says the plane is hatched as the plane does: a note on the pane, the LED red with the sentence as its tip, and the sentence as the pane\'s description', hooked && !!ls1.note && /\berr\b/.test(ls1.led || '') && ls1.tip === HATCHED_NOTE && ls1.said === HATCHED_NOTE, ls1);
  ok('starved search, Landscape: the note goes with the hatch (the search restored)', hooked && !ls2.note && !/\berr\b/.test(ls2.led || '') && ls2.said !== HATCHED_NOTE, ls2);
  info['landscape mask'] = { whole: l0, starved: l1, hatch: { whole: lh0, starved: lh1 } };
  ok(`control: the Landscape's mask under a search starved to ${STARVED_NODES} root solves counts unresolved pixels`, !!l1 && l1.unresolved > 0, l1);
  ok('starved search, Landscape: the mask marks each unresolved pixel no-value', !!l1 && l1.marked === l1.unresolved, l1);
  ok(`starved search, Landscape: the surface draws the no-value hatch on at least ${LAND_HATCH_MIN * 100} % of the plane`, hooked && lh1.hatch >= LAND_HATCH_MIN * lh1.pixels, lh1);
  await ev(`__cmwSteps({ surf: 'plane' }); 1`); await settled({ max: SETTLE_LONG, panes: true });
}
const bite = await row('bite region', BITE, -1, BITE_N);
if (bite) {
  ok('bite region: no unresolved reference sample', bite.unres === 0, bite.unres);
  ok('bite region: edge samples are few', bite.edge <= EDGE_MAX_SHARE * (bite.n + bite.edge + bite.unres), `${bite.edge} edge of ${bite.n + bite.edge + bite.unres}`);
  ok('bite region: the reference predicts both coloured and empty pixels', bite.pred1 > 0 && bite.pred1 < bite.n, `${bite.pred1}/${bite.n}`);
  ok('bite region: the plane matches the reference per pixel, both ways', bite.agree === bite.n, `${bite.agree}/${bite.n} agree ` + JSON.stringify(info["bite region"].disagreements));
  ok('bite region: ambiguous samples are few', bite.faint <= FAINT_MAX_SHARE * (bite.n + bite.edge + bite.unres + bite.faint), `${bite.faint} ambiguous`);
}
// control: the reference with one backward root dropped must disagree with the exact plane (the row sees a missing root)
const dropped = await row('bite region, root 0 dropped', BITE, 0, BITE_N);
if (dropped && bite) ok('control: a dropped root changes the reference', dropped.agree < bite.agree || dropped.pred1 !== bite.pred1, JSON.stringify({ dropped: dropped.agree, whole: bite.agree }));
// control: with too few Durand–Kerner passes no root set certifies, and the reference reads unresolved (never a wrong answer)
if (bite) {
  const weak = bite.ws.slice(0, CONTROL_SAMPLES).map((w) => chain(w, BITE, -1, BITE_N, WEAK_ITER));
  ok('control: ' + WEAK_ITER + ' Durand–Kerner passes read unresolved', weak.every((v) => v === -1), JSON.stringify(weak));
}
// the colour rule: the first covering member of the CPU twin names the colour (the plane read with the colour plane at the source)
// the first member in R in the test's own root order (rev: reversed), its z, or null (unresolved, or none): the coverage rows' certified search
const firstZ = (w, R, n, rev) => {
  const f = search(w, R, -1, n, DK_ITER, rev);
  return f.r === 1 ? f.z : null;
};
// the seam pairs along each ray from 0 (deg), on the parked plane at window win: { rays: { a: { s, n } }, control };
// the rays at lim + 120k° (those toward the branch points) stop at |w| = SEAM_RMAX
const seams = (win, lim) => ev(`(() => {
  const cs = [...document.querySelectorAll('#plotL canvas')].sort((p, q) => q.width * q.height - p.width * p.height), c = cs[0], x = c.getContext('2d'), r = c.getBoundingClientRect();
  const k = c.width / r.width, o = __cmwW2S('L', 0, 0), ox = (o[0] - r.left) * k, oy = (o[1] - r.top) * k, unit = ${win[2]} * k;
  const m = Math.round(Math.min(c.width, c.height) * ${MARGIN}), d = x.getImageData(0, 0, c.width, c.height).data;
  const at = (X, Y) => { const i = 4 * (Math.round(Y) * c.width + Math.round(X)); return [d[i], d[i + 1], d[i + 2]]; };
  const far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > ${SEAM_RGB};
  const inside = (X, Y) => X >= m && Y >= m && X < c.width - m && Y < c.height - m;
  const walk = (a, from, to, f) => {
    const t = a * Math.PI / 180, dx = Math.cos(t), dy = -Math.sin(t);
    for (let R = from; R <= to; R += ${SEAM_STEP} * k) { const X = ox + R * dx, Y = oy + R * dy; if (!inside(X, Y)) break; f(X, Y, -dy, dx); }
  };
  const lim = (a) => (a - ${lim} + 360) % 120 === 0;
  const pairs = (a) => {
    let s = 0, n = 0;
    walk(a, ${SEAM_START} * k, lim(a) ? ${SEAM_RMAX} * unit : Infinity, (X, Y, nx, ny) => { n++; if (far(at(X - ${SEAM_SIDE} * k * nx, Y - ${SEAM_SIDE} * k * ny), at(X + ${SEAM_SIDE} * k * nx, Y + ${SEAM_SIDE} * k * ny))) s++; });
    return { s, n };
  };
  const all = (as) => Object.fromEntries(as.map((a) => [a, pairs(a)]));
  return { rays: all(${JSON.stringify(SEAM_RAYS)}), control: all(${JSON.stringify(SEAM_CONTROL)}) };
})()`);
// the seam rows of one plane (tag), lim as seams' (the branch points' direction)
const seamRows = async (tag, win, lim) => {
  const seam = await seams(win, lim);
  const seamSum = (o) => Object.values(o).reduce((t, r) => t + r.s, 0), seamOn = seamSum(seam.rays);
  info[`${tag}, seams`] = seam;
  ok(`${tag}: at most ${SEAM_MAX} seam pairs on the rays through 0 at multiples of 60°`, seamOn <= SEAM_MAX, { seams: seamOn, rays: seam.rays });
  ok(`control: ${tag}: the rays at 30 + 60k° read at most ${SEAM_CONTROL_MAX} seam pairs, and each ray holds samples`,
    seamSum(seam.control) <= SEAM_CONTROL_MAX && Object.values(seam.rays).concat(Object.values(seam.control)).every((r) => r.n > 0), seam);
};
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
for (const reps of COLOUR_NS) {
  const tag = `colour, ×${reps}`;
  await open(SQUARE, reps, { lines: false });
  await ev('__cmwSteps({ T: 0 }); 1'); await settleParked(PARKED_SETTLE);
  const win = await ev('__cmwSteps().win'), paint = await ev('__cmwSteps().paint');
  ok(`${tag}: the plane is coloured from the source plane (a pushforward of its colour)`, paint === 'push', paint);
  await seamRows(tag, win, 0);
  const ws = grid(win), twin = await ev(`__cmwRept({ ws: ${JSON.stringify(ws)} })`), pin = await sample(ws);
  const first = twin && twin[0] ? twin[0].first : [];
  const dk = ws.map((w) => firstZ(w, SQUARE, reps, false)), rv = ws.map((w) => firstZ(w, SQUARE, reps, true));
  // the region's own colour: the same square with no step, drawn at the same window
  await open(SQUARE, reps, { lines: false, steps: [] });
  const win2 = await ev('__cmwSteps().win');
  const at = async (zs) => (JSON.stringify(win2) === JSON.stringify(win) ? sample(zs.map((z) => z || [0, 0])) : zs.map(() => null));
  const cF = await at(first), cD = await at(dk), cR = await at(rv);
  // (the region's colour changes across its own modulus bands and wedges: a member's z within a pixel of one is read off the
  // pixel grid, and its colour is not the plane's. Only a member whose neighbours a pixel away on each side have the same
  // colour is a sample)
  const nb = [];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) nb.push(await at(first.map((z) => z && [z[0] + dx / win[2], z[1] + dy / win[2]])));
  const flat = (k) => nb.every((c) => c[k] && dist3(c[k], cF[k]) <= COLOUR_TOL);
  const cand = ws.map((_, k) => k).filter((k) => first[k] && pin[k] && cF[k] && flat(k));
  const pick = Array.from({ length: Math.min(COLOUR_SAMPLES, cand.length) }, (_, i) => cand[Math.floor(i * cand.length / COLOUR_SAMPLES)]);
  const off = [], other = [];
  let nOff = 0;
  for (const k of pick) {
    const d = dist3(pin[k], cF[k]);
    if (!(d <= COLOUR_TOL)) nOff++;
    if (!(d <= COLOUR_TOL) && off.length < LIST_MAX) off.push({ w: ws[k].map((v) => +v.toFixed(3)), z: first[k].map((v) => +v.toFixed(3)), plane: pin[k], region: cF[k], dist: +d.toFixed(1) });
    for (const [name, c] of [['dk', cD], ['rev', cR]]) if (c[k] && dist3(c[k], cF[k]) > 2 * COLOUR_TOL) other.push(name);
  }
  const far = (name) => other.filter((x) => x === name).length;
  const maxDist = Math.max(...pick.map((k) => dist3(pin[k], cF[k])));
  info[tag] = { win, win2, grid: ws.length, covered: cand.length, coveredAll: first.filter(Boolean).length, samples: pick.length,
    offColour: nOff, maxDist, dists: pick.map((k) => +dist3(pin[k], cF[k]).toFixed(2)).sort((a, b) => a - b), orderFar: { dk: far('dk'), rev: far('rev') }, off };
  ok(`${tag}: ${COLOUR_SAMPLES} covered pixels are sampled`, pick.length === COLOUR_SAMPLES, { covered: cand.length, grid: ws.length, win, win2 });
  ok(`${tag}: each pixel has the colour of the region at the twin's first covering member, within ${COLOUR_TOL}`, pick.length > 0 && nOff === 0, { off: nOff, listed: off });
  ok(`control: ${tag}: the Durand–Kerner root order names another member's colour at ${COLOUR_ORDER_MIN} samples or more`, far('dk') >= COLOUR_ORDER_MIN, far('dk'));
  ok(`control: ${tag}: so does the reverse root order`, far('rev') >= COLOUR_ORDER_MIN, far('rev'));
}
// Newton's step for z³ + 1, whose A lies on the principal cube root's good side: no seam through 0 either
for (const reps of COLOUR_NS) {
  await open(SQUARE, reps, { lines: false }, STEP_PLUS);
  await ev('__cmwSteps({ T: 0 }); 1'); await settleParked(PARKED_SETTLE);
  await seamRows(`Newton z³ + 1, ×${reps}`, await ev('__cmwSteps().win'), 60);
}
// the cut rows (a) and (b): the left canvas's pixels kept in the page under key (read through its lossless PNG)
const grab = (key) => ev(`(async () => {
  const cs = [...document.querySelectorAll('#plotL canvas')].sort((p, q) => q.width * q.height - p.width * p.height), c = cs[0], r = c.getBoundingClientRect();
  const im = new Image(); im.src = c.toDataURL('image/png'); await im.decode();
  const o = new OffscreenCanvas(c.width, c.height), x = o.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
  window.__cutPx = window.__cutPx || {};
  window.__cutPx[${JSON.stringify(key)}] = { d: x.getImageData(0, 0, c.width, c.height).data, W: c.width, H: c.height, k: c.width / r.width, r: [r.left, r.top] };
  return 1;
})()`);
const dropGrabs = () => ev('delete window.__cutPx; 1');
// (a) on the frame under key at window win: { [ray]: { n, one, more, specks } }
const cutProfiles = (key, win) => ev(`(() => {
  const F = window.__cutPx[${JSON.stringify(key)}], { d, W, H, k } = F, o = __cmwW2S('L', 0, 0), ox = (o[0] - F.r[0]) * k, oy = (o[1] - F.r[1]) * k, unit = ${win[2]} * k;
  const m = Math.round(Math.min(W, H) * ${MARGIN}), e = ${CUT_PROFILE} + 1;
  const at = (X, Y) => { const i = 4 * (Math.round(Y) * W + Math.round(X)); return [d[i], d[i + 1], d[i + 2]]; };
  const far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > ${SEAM_RGB};
  const inside = (X, Y) => X >= m + e && Y >= m + e && X < W - m - e && Y < H - m - e;
  const out = {};
  for (const a of ${JSON.stringify(CUT_RAYS)}) {
    const t = a * Math.PI / 180, dx = Math.cos(t), dy = -Math.sin(t), nx = -dy, ny = dx, seen = new Set();
    let n = 0, one = 0, more = 0, specks = 0;
    for (let R = ${CUT_FROM} * unit; ; R += 1) {
      const X = ox + R * dx, Y = oy + R * dy;
      if (!inside(X, Y)) break;
      let ch = 0;
      for (let j = -${CUT_PROFILE}; j < ${CUT_PROFILE}; j++) if (far(at(X + j * nx, Y + j * ny), at(X + (j + 1) * nx, Y + (j + 1) * ny))) ch++;
      n++; if (ch === 1) one++; if (ch > 1) more++;
      for (let j = -${CUT_SPECK_PX}; j <= ${CUT_SPECK_PX}; j++) {
        const PX = Math.round(X + j * nx), PY = Math.round(Y + j * ny), id = PX + ',' + PY;
        if (seen.has(id) || Math.abs((PX - ox) * nx + (PY - oy) * ny) > ${CUT_SPECK_PX}) continue;
        seen.add(id);
        const p = at(PX, PY), nb = [at(PX - 1, PY), at(PX + 1, PY), at(PX, PY - 1), at(PX, PY + 1)];
        if (nb.every((q) => far(p, q)) && nb.every((q) => !far(q, nb[0]))) specks++;
      }
    }
    out[a] = { n, one, more, specks };
  }
  return out;
})()`);
// (b) the three frames under keys k0, k1, k2: { flicker, ch01, ch12, ch02, edges (of k1), diff01 (pixels not byte-equal) }
const flickers = (k0, k1, k2) => ev(`(() => {
  const P = window.__cutPx, A = P[${JSON.stringify(k0)}], B = P[${JSON.stringify(k1)}], Cf = P[${JSON.stringify(k2)}], { W, H } = A;
  const m = Math.round(Math.min(W, H) * ${MARGIN});
  const px = (F, X, Y) => { const i = 4 * (Y * W + X); return [F.d[i], F.d[i + 1], F.d[i + 2]]; };
  const far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > ${SEAM_RGB};
  let flicker = 0, ch01 = 0, ch12 = 0, ch02 = 0, edges = 0, diff01 = 0;
  for (let Y = m; Y < H - m; Y++) for (let X = m; X < W - m; X++) {
    const a = px(A, X, Y), b = px(B, X, Y), c = px(Cf, X, Y), f01 = far(a, b), f12 = far(b, c), f02 = far(a, c);
    ch01 += f01; ch12 += f12; ch02 += f02; diff01 += a[0] !== b[0] || a[1] !== b[1] || a[2] !== b[2];
    if (far(b, px(B, X + 1, Y)) || far(b, px(B, X, Y + 1))) edges++;
    if (f01 && f12 && !f02) flicker++;
  }
  return { flicker, ch01, ch12, ch02, edges, diff01 };
})()`);
// the left pane at rail position x, drawn: its glide record's u reaches x and the pane's frame is not pending
const glideAt = async (x) => {
  await ev(`__cmwSteps({ x: ${x} }); 1`);
  const r = await settled({ max: SETTLE_LONG, until: `(() => { const g = __cmwSteps().glide; return !!g && Math.abs(g.u - ${x}) < 1e-6; })()` });
  await settled({ max: SETTLE_LONG, panes: true, until: "!(__cmwPaneStatus('L') || { pending: true }).pending" });
  return { came: r.ok, rec: await ev('(() => { const g = __cmwSteps().glide; return g && { path: g.path, ops: g.ops || null }; })()') };
};
for (const reps of COLOUR_NS) {
  const tag = `cut, ×${reps}`;
  await open(SQUARE, reps, { lines: false });
  await ev('__cmwSteps({ T: 0, bare: true }); 1'); await settleParked(PARKED_SETTLE);
  const win = await ev('__cmwSteps().win');
  await grab('rest');
  const prof = await cutProfiles('rest', win), I = info[tag] = { win, parked: prof, glide: {} };
  const doubles = CUT_RAYS.reduce((t, a) => t + prof[a].more, 0), specks = CUT_RAYS.reduce((t, a) => t + prof[a].specks, 0);
  ok(`${tag}, parked: at most ${CUT_DOUBLE_MAX} profiles across the forced cuts change colour more than once`, doubles <= CUT_DOUBLE_MAX, { doubles, prof });
  ok(`${tag}, parked: no speck within ${CUT_SPECK_PX} px of the forced cuts`, specks === 0, { specks, prof });
  ok(`control: ${tag}, parked: each forced cut reads one colour change at more than half its profiles`, CUT_RAYS.every((a) => prof[a].one > prof[a].n / 2), prof);
  const recs = [];
  for (const u of CUT_GLIDE_US) {
    const keys = [];
    for (const x of [u - CUT_GLIDE_DU, u, u + CUT_GLIDE_DU].map((v) => +v.toFixed(6))) { recs.push(await glideAt(x)); await grab('g' + x); keys.push('g' + x); }
    const f = await flickers(...keys), back = await flickers(keys[0], keys[2], keys[0]);
    I.glide[u] = Object.assign({}, f, { move: +(Math.max(f.ch01, f.ch12) / f.edges).toFixed(4), back: back.flicker });
  }
  const gl = Object.values(I.glide), flick = gl.reduce((t, g) => t + g.flicker, 0), move = Math.max(...gl.map((g) => g.move));
  ok(`${tag}, glide: each frame is drawn as one REPT op`, recs.every((r) => r.came && r.rec && r.rec.path === 'inverse' && JSON.stringify(r.rec.ops) === '["REPT"]'), recs);
  ok(`${tag}, glide: no pixel flickers across the frames at u − ${CUT_GLIDE_DU}, u, u + ${CUT_GLIDE_DU}`, flick === 0, I.glide);
  ok(`${tag}, glide: adjacent frames differ at at most ${CUT_MOVE_MAX} of the frame's edge pixels (the edges move under a pixel)`, move <= CUT_MOVE_MAX, I.glide);
  ok(`control: ${tag}, glide: the frames read there and back count a flicker at each u`, gl.every((g) => g.back > 0), I.glide);
  await ev('__cmwSteps({ go: 1, now: true }); 1'); await settled({ max: SETTLE_LONG, until: '!__cmwSteps().moving' });
  const again = await settleParked(PARKED_SETTLE);
  await grab('rest2');
  const same = await flickers('rest', 'rest2', 'rest');
  ok(`${tag}: back at rest, the parked plane is redrawn byte-identical`, again.ok && same.diff01 === 0, { again: again.ok, same });
  await dropGrabs();
}
return { pass: fails.length === 0, fails, info };
