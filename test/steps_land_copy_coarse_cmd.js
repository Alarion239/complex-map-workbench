// The Landscape glide's coarse copies (#3381): while every fading copy's alpha is under COPY_COARSE_ALPHA (32/255), and
// some is at COPY_FAINT_ALPHA (2/255) or over it (under it they are faint: steps_land_copy_faint_cmd), GLR.drawLandscape
// draws both their passes, depth and colour, with their box's grid at half its points a side. The depth pass still
// finds the nearest copy and the stencil blends it once, so a pixel moves against the full grid's only where the
// coarser grid moves which copy covers it, or whether one does, there by one blend: at most 255 alpha levels and one.
// √ then log, the Landscape, Everywhere, Im heights, coloured by plane 2, the step glide into plane 2 held at
// x = 1 + u with the carried refinement off (GLR._lw.noCarryRf: a played glide's frame), the pane's words off; at
// s SCALE, a quarter of it and four times it, and on a phone (360 x 640, mobile):
// - u = 1/4 at s SCALE, the copies' alpha at A_MID (glideFade): they are coarse and not faint, their depth pass draws
//   (landCarryZ), and both their passes drew each copy on the same grid (carried.copyN), half the full grid's points a
//   side where it is not a seam's band (SEAM_N on both); control: with GLR._lw.copyCoarseAlpha 0, the full grid;
// - at each view, u = 1/4 with the copies' alpha at 0.98 COPY_COARSE_ALPHA, the copies drawn flat (GLR._lw.copyFlat:
//   each one's id where it is the nearest copy, none of their colour), coarse against the full grid: the pixels whose
//   copy differs lie in bands at most EDGE_PX CSS px wide, no square of them a pixel wider a side (the copies'
//   silhouettes, the curves where two cross in depth and the edges from a branch point within 2 px of the full grid's:
//   #3381's guard);
// - at each view, the same alpha drawn as it shows, coarse against the full grid: no channel more than
//   ⌈255 COPY_COARSE_ALPHA⌉ + 1 apart; and the copies' alpha just under COPY_COARSE_ALPHA and just over it (glideFade,
//   0.98 and 1.02 of it): the two frames within it too (crossing it, the full grid comes back). Both leave out the
//   pixels two draws of the full grid at that alpha differ in (llvmpipe's frames are not the same from draw to draw),
//   at most NOISE_SHARE of the frame's, so the rows compare nearly every pixel;
// - u = 1/4 at s SCALE, alpha A_MID, the frame redrawn TIMES times each way, interleaved: the median times coarse and
//   on the full grid and their ratio, recorded (info.time) and not judged: a wall-clock ratio on a shared runner is
//   noise near any bound.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { wordsOff } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const SCALE = 300;                    // px per unit: √ then log's window at #3263's measurement
const VIEWS = [[SCALE / 4, 1440, 900, false], [SCALE, 1440, 900, false], [SCALE * 4, 1440, 900, false], [SCALE, 360, 640, true]];
const COPIES_SRC = fs.readFileSync(path.join(DIR, '..', '..', 'src', 'gl', '06-carry-copies.js'), 'utf8');
const A_M = /const COPY_COARSE_ALPHA = (\d+) \/ (\d+);/.exec(COPIES_SRC);
const AC = A_M ? A_M[1] / A_M[2] : NaN;  // COPY_COARSE_ALPHA, read from its source
const A_MID = 16 / 255;               // an alpha between COPY_FAINT_ALPHA and COPY_COARSE_ALPHA
const FLAT_SHOWN = 1000;             // the flat frame's pixels a copy shows in, at least (the hook drew them)
const EDGE_PX = 2;                    // the widest band of pixels whose copy the coarse grid changes (an edge moved by at most this many CSS px)
const STEP_MAX = Math.ceil(255 * AC) + 1;  // one blend at COPY_COARSE_ALPHA and one for rounding
const TIMES = 5;                      // redraws timed each way
const COARSE = { noCarryRf: true }, FULL = { noCarryRf: true, copyCoarseAlpha: 0 };
const FLAT = { noCarryRf: true, copyFlat: true }, FLAT_FULL = { noCarryRf: true, copyCoarseAlpha: 0, copyFlat: true };
const step = (type, params) => ({ type, params: params || {}, on: true });
const STEPS = [step('root', { n: 2, cut: 180 }), step('log', { cut: 180, k: 0 })];
// √ then log on the Landscape, Everywhere, Im heights, at scale px per unit, parked on plane 2, the view w x h
// (mobile: a phone's)
const open = async (scale, w, h, mobile) => {
  await view(w, h, false, mobile);
  await loadView('steps', 'landcopycoarse' + Date.now(), { shapes: [], steps: STEPS, srcView: { cx: 0, cy: 0, s: scale } });
  await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  await wordsOff();
  await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'land', go: 2, now: true }); 1`);
  await settled({ max: 60000 });
  await ev(`(document.querySelector('#heightSeg button[data-v="im"]') || {}).click?.(), 1`);
  await ev(`__cmwSteps({ go: 2, now: true }); 1`);
  await settled({ max: 60000 });
};
const carried = async () => JSON.parse(await ev('JSON.stringify((({ u, copies, copyAlpha, copyDepth, copyFaint, copyCoarse, copyN }) => ({ u, copies, copyAlpha, copyDepth, copyFaint, copyCoarse, copyN }))(__cmwLandCarry() || {}))'));
// the glide held at 1 + u with the Landscape's switches lw and the copies' alpha fade (null: their fade over u), its
// frame kept in the page as tag -> the carried frame's record
const at = async (u, lw, fade, tag) => {
  await ev(`GLR._lw = ${JSON.stringify(lw)}; __cmwSteps({ glideFade: ${JSON.stringify(fade)}, x: ${1 + u} }); 1`);
  await settled({ max: 120000 });
  await ev(`(() => { const c = document.getElementById('canvasL'); window.__coarse = window.__coarse || {}; window.__coarse[${JSON.stringify(tag)}] = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; return 1; })()`);
  return carried();
};
// two kept flat frames: the pixels where a copy shows in the first (shown: some channel zeroed), the pixels whose copy
// differs, the channels the copies zeroed there (over), the squares of them K
// canvas pixels a side, K one more than EDGE_PX at the page's dpr (wide: a band wider than EDGE_PX, the first four
// squares' corners at)
const cover = (a, b) => ev(`(() => { const A = window.__coarse[${JSON.stringify(a)}], B = window.__coarse[${JSON.stringify(b)}]; if (!A || !B || A.length !== B.length) return null;
  const c = document.getElementById('canvasL'), W = c.width, H = c.height, m = new Uint8Array(W * H);
  const dpr = window.devicePixelRatio || 1, K = Math.floor(${EDGE_PX} * dpr) + 1;
  const id = (F, i) => (F[i] === 0 ? 1 : 0) | (F[i + 1] === 0 ? 2 : 0) | (F[i + 2] === 0 ? 4 : 0);
  let shown = 0, over = 0, wide = 0; const at = [];
  for (let p = 0; p < W * H; p++) { if (id(A, 4 * p)) shown++; if (id(A, 4 * p) !== id(B, 4 * p)) { m[p] = 1; over++; } }
  for (let y = 0; y + K <= H; y++) for (let x = 0; x + K <= W; x++) {
    if (!m[y * W + x]) continue;
    let all = true;
    for (let dy = 0; dy < K && all; dy++) for (let dx = 0; dx < K; dx++) if (!m[(y + dy) * W + x + dx]) { all = false; break; }
    if (all && wide++ < 4) at.push([x, y]);
  }
  return { shown, over, wide, at, dpr, K }; })()`);
// two kept frames, leaving out the pixels kept frames n1 and n2 differ in (noise: those, and share, their share of the
// frame's): the most apart a channel (max) and its place
const NOISE_SHARE = 0.01;
const apart = (a, b, n1, n2) => ev(`(() => { const [A, B, N1, N2] = ${JSON.stringify([a, b, n1, n2])}.map((k) => window.__coarse[k]); if (!A || !B || !N1 || !N2 || A.length !== B.length) return null;
  const W = document.getElementById('canvasL').width, d = (P, Q, i) => Math.max(Math.abs(P[i] - Q[i]), Math.abs(P[i + 1] - Q[i + 1]), Math.abs(P[i + 2] - Q[i + 2]));
  let max = 0, at = null, noise = 0;
  for (let i = 0; i < A.length; i += 4) { if (d(N1, N2, i)) { noise++; continue; } const m = d(A, B, i); if (m > max) { max = m; at = [(i / 4) % W, Math.floor(i / 4 / W)]; } }
  return { max, at, noise, share: noise / (A.length / 4) }; })()`);
// both passes on the same grid, copy by copy; and the coarse grid's against the full grid's g (half its points a side,
// or a seam band's own on both)
const sameN = (a, b) => !!a && !!b && a.length > 0 && a.length === b.length && a.every((n, k) => n === b[k]);
const halfOf = (n, g) => sameN(n.depth, n.colour) && n.colour.length === g.length && n.colour.some((k, j) => k !== g[j]) && n.colour.every((k, j) => k === g[j] || k === ((g[j] - 1) >> 1) + 1);
// one redraw's time in ms with the Landscape's switches lw: a request, then the frame after it drawn
const timed = (lw) => ev(`new Promise((res) => { GLR._lw = ${JSON.stringify(lw)}; const t0 = performance.now(); __cmwSteps({ glideFade: ${A_MID} }); requestAnimationFrame(() => requestAnimationFrame(() => res(performance.now() - t0))); })`);
const median = (a) => a.slice().sort((p, q) => p - q)[a.length >> 1];
for (const [scale, w, h, mobile] of VIEWS) {
  const name = `s ${scale}${mobile ? ' phone' : ''}`;
  await open(scale, w, h, mobile);
  const r = info[name] = {};
  if (scale === SCALE && !mobile) {
    r.mid = await at(0.25, COARSE, A_MID, 'mc');
    r.midFull = await at(0.25, FULL, A_MID, 'mf');
    const n = r.mid.copyN, g = r.midFull.copyN;
    ok(`${name}, u = 0.25, alpha ${A_MID.toFixed(4)}: the copies are coarse, not faint, their depth pass draws, and both passes drew each copy on the same grid, half the full grid's; control: copyCoarseAlpha 0 draws the full grid`, r.mid.copyCoarse === true && r.mid.copyFaint === false && r.mid.copyDepth === 'landCarryZ' && !!n && !!g && r.midFull.copyCoarse === false && sameN(g.depth, g.colour) && halfOf(n, g.colour), { mid: r.mid, full: r.midFull });
    const tc = [], tf = [];
    await timed(COARSE); await timed(FULL);
    for (let k = 0; k < TIMES; k++) { tc.push(await timed(COARSE)); tf.push(await timed(FULL)); }
    r.time = { coarse: median(tc), full: median(tf), ratio: median(tc) / median(tf), coarses: tc.map(Math.round), fulls: tf.map(Math.round) };
  }
  r.flat = await at(0.25, FLAT, 0.98 * AC, 'flat');
  r.flatRef = await at(0.25, FLAT_FULL, 0.98 * AC, 'flatRef');
  r.cover = await cover('flat', 'flatRef');
  ok(`${name}, u = 0.25, alpha 0.98 of 32/255, the copies flat: the coarse grid moves the copies' edges by at most ${EDGE_PX} CSS px (no band wider of pixels whose copy differs; control: the copies show in over ${FLAT_SHOWN} pixels)`, r.flat.copyCoarse === true && r.flatRef.copyCoarse === false && !!r.cover && r.cover.shown > FLAT_SHOWN && r.cover.wide === 0, { flat: r.flat, flatRef: r.flatRef, cover: r.cover });
  r.lo = await at(0.25, COARSE, 0.98 * AC, 'lo');
  r.ref = await at(0.25, FULL, 0.98 * AC, 'ref');
  r.ref2 = await at(0.25, FULL, 0.98 * AC, 'ref2');
  r.hi = await at(0.25, COARSE, 1.02 * AC, 'hi');
  r.err = await apart('lo', 'ref', 'ref', 'ref2');
  r.cross = await apart('lo', 'hi', 'ref', 'ref2');
  ok(`${name}, u = 0.25, alpha 0.98 of 32/255: the coarse frame within ${STEP_MAX} levels of the full grid's, at most ${NOISE_SHARE} of the pixels left out as noise`, r.lo.copyCoarse === true && r.ref.copyCoarse === false && !!r.err && r.err.max <= STEP_MAX && r.err.share <= NOISE_SHARE, { lo: r.lo, ref: r.ref, err: r.err });
  ok(`${name}: the frames either side of 32/255 within ${STEP_MAX} levels, at most ${NOISE_SHARE} of the pixels left out as noise`, r.hi.copyCoarse === false && !!r.cross && r.cross.max <= STEP_MAX && r.cross.share <= NOISE_SHARE, { hi: r.hi, cross: r.cross });
}
await ev('GLR._lw = {}; __cmwSteps({ glideFade: null }); 1');
return { pass: fails.length === 0, fails, info };
