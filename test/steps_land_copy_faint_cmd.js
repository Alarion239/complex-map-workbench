// The Landscape glide's faint copies (#3263): while every fading copy's alpha is under COPY_FAINT_ALPHA (2/255),
// GLR.drawLandscape draws them without their depth pass and with their box's grid at half its points a side. A blend
// at alpha moves a channel by at most 255 alpha levels, 2 there, whatever the grid or the copy that blends at a pixel.
// √ then log, the Landscape, Everywhere, Im heights, coloured by plane 2, the step glide into plane 2 held at
// x = 1 + u with the carried refinement off (GLR._lw.noCarryRf: a played glide's frame), the pane's words off; at
// s SCALE, a quarter of it and four times it, and on a phone (360 x 640, mobile):
// - u = U_FAINT at s SCALE: the copies are faint (carried.copyFaint, copyDepth 'none'); control: at u = U_FULL (alpha
//   0.010) they are not, and their depth pass draws;
// - at each view, u = 1/4 with the copies' alpha at 0.98 COPY_FAINT_ALPHA (glideFade): the frame is the frame with
//   the copies drawn in full (GLR._lw.copyFaintAlpha 0 and copyCoarseAlpha 0: both passes, the full grid) within
//   FAINT_MAX levels a channel, no pixel over it;
// - at each view, the copies' alpha just under COPY_FAINT_ALPHA and just over it (glideFade, 0.98 and 1.02 of it): the
//   two frames within SWITCH_MAX levels a channel, at most SWITCH_SHARE of the pixels over FAINT_MAX (crossing it,
//   the depth pass comes back with alpha 4 % higher, on the same coarser grid up to COPY_COARSE_ALPHA,
//   steps_land_copy_coarse_cmd: no step a viewer sees);
// - u = U_FAINT at s SCALE, the frame redrawn TIMES times each way, interleaved: the median times faint and in full and
//   their ratio, recorded (info.time) and not judged: a wall-clock ratio on a shared runner is noise near any bound.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { wordsOff } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const SCALE = 300;                    // px per unit: √ then log's window at #3263's measurement
const VIEWS = [[SCALE / 4, 1440, 900, false], [SCALE, 1440, 900, false], [SCALE * 4, 1440, 900, false], [SCALE, 360, 640, true]];
const COPIES_SRC = fs.readFileSync(path.join(DIR, '..', '..', 'src', 'gl', '06-carry-copies.js'), 'utf8');
const A0_M = /const COPY_FAINT_ALPHA = (\d+) \/ (\d+);/.exec(COPIES_SRC);
const A0 = A0_M ? A0_M[1] / A0_M[2] : NaN;  // COPY_FAINT_ALPHA, read from its source
const U_FAINT = 0.01, U_FULL = 0.03;  // the copies' alpha 0.0012 and 0.010 there
const FAINT_MAX = 2;                  // the faint frame's levels from the full draw, at most (255 alpha)
const SWITCH_MAX = 3;                 // the frames either side of COPY_FAINT_ALPHA, at most ⌊2.04⌋ + 1 levels apart
const SWITCH_SHARE = 0.0005;          // an empirical guard: at most this share of their pixels over FAINT_MAX
const TIMES = 5;                      // redraws timed each way
const FAINT = { noCarryRf: true }, FULL = { noCarryRf: true, copyFaintAlpha: 0, copyCoarseAlpha: 0 };
const step = (type, params) => ({ type, params: params || {}, on: true });
const STEPS = [step('root', { n: 2, cut: 180 }), step('log', { cut: 180, k: 0 })];
// √ then log on the Landscape, Everywhere, Im heights, at scale px per unit, parked on plane 2, the view w x h
// (mobile: a phone's)
const open = async (scale, w, h, mobile) => {
  await view(w, h, false, mobile);
  await loadView('steps', 'landcopyfaint' + Date.now(), { shapes: [], steps: STEPS, srcView: { cx: 0, cy: 0, s: scale } });
  await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  await wordsOff();
  await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'land', go: 2, now: true }); 1`);
  await settled({ max: 60000 });
  await ev(`(document.querySelector('#heightSeg button[data-v="im"]') || {}).click?.(), 1`);
  await ev(`__cmwSteps({ go: 2, now: true }); 1`);
  await settled({ max: 60000 });
};
const carried = async () => JSON.parse(await ev('JSON.stringify((({ u, copies, copyAlpha, copyDepth, copyFaint }) => ({ u, copies, copyAlpha, copyDepth, copyFaint }))(__cmwLandCarry() || {}))'));
// the glide held at 1 + u with the Landscape's switches lw and the copies' alpha fade (null: their fade over u), its
// frame kept in the page as tag -> the carried frame's record
const at = async (u, lw, fade, tag) => {
  await ev(`GLR._lw = ${JSON.stringify(lw)}; __cmwSteps({ glideFade: ${JSON.stringify(fade)}, x: ${1 + u} }); 1`);
  await settled({ max: 120000 });
  await ev(`(() => { const c = document.getElementById('canvasL'); window.__faint = window.__faint || {}; window.__faint[${JSON.stringify(tag)}] = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; return 1; })()`);
  return carried();
};
// two kept frames: the pixels apart at all (n), over FAINT_MAX levels (over) and its share (share), and the most
// apart (max)
const diff = (a, b) => ev(`(() => { const A = window.__faint[${JSON.stringify(a)}], B = window.__faint[${JSON.stringify(b)}]; if (!A || !B || A.length !== B.length) return null;
  let n = 0, over = 0, max = 0;
  for (let i = 0; i < A.length; i += 4) { const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])); if (d) n++; if (d > ${FAINT_MAX}) over++; if (d > max) max = d; }
  return { n, over, share: over / (A.length / 4), max }; })()`);
// one redraw's time in ms with the Landscape's switches lw: a request, then the frame after it drawn
const timed = (lw) => ev(`new Promise((res) => { GLR._lw = ${JSON.stringify(lw)}; const t0 = performance.now(); __cmwSteps({ glideFade: null }); requestAnimationFrame(() => requestAnimationFrame(() => res(performance.now() - t0))); })`);
const median = (a) => a.slice().sort((p, q) => p - q)[a.length >> 1];
for (const [scale, w, h, mobile] of VIEWS) {
  const name = `s ${scale}${mobile ? ' phone' : ''}`;
  await open(scale, w, h, mobile);
  const r = info[name] = {};
  if (scale === SCALE && !mobile) {
    r.faint = await at(U_FAINT, FAINT, null, 'cf');
    r.full = await at(U_FULL, FAINT, null, 'cu');
    ok(`${name}, u = ${U_FAINT}: the copies are faint, drawn without their depth pass; control: at u = ${U_FULL} they are not`, r.faint.copyFaint === true && r.faint.copyDepth === 'none' && r.faint.copyAlpha < A0 && r.full.copyFaint === false && r.full.copyDepth === 'landCarryZ', r);
    await at(U_FAINT, FAINT, null, 'ct');
    const tz = [], tf = [];
    await timed(FAINT); await timed(FULL);
    for (let k = 0; k < TIMES; k++) { tz.push(await timed(FAINT)); tf.push(await timed(FULL)); }
    r.time = { faint: median(tz), full: median(tf), ratio: median(tz) / median(tf), faints: tz.map(Math.round), fulls: tf.map(Math.round) };
  }
  r.lo = await at(0.25, FAINT, 0.98 * A0, 'lo');
  r.ref = await at(0.25, FULL, 0.98 * A0, 'ref');
  r.hi = await at(0.25, FAINT, 1.02 * A0, 'hi');
  r.err = await diff('lo', 'ref');
  r.cross = await diff('lo', 'hi');
  ok(`${name}, u = 0.25, alpha 0.98 of 2/255: the faint frame is the full draw within ${FAINT_MAX} levels`, r.lo.copyFaint === true && r.ref.copyFaint === false && !!r.err && r.err.max <= FAINT_MAX, { lo: r.lo, ref: r.ref, err: r.err });
  ok(`${name}: the frames either side of 2/255 within ${SWITCH_MAX} levels, at most ${SWITCH_SHARE} of the pixels over ${FAINT_MAX}`, r.hi.copyFaint === false && !!r.cross && r.cross.max <= SWITCH_MAX && r.cross.share <= SWITCH_SHARE, { hi: r.hi, cross: r.cross });
}
await ev('GLR._lw = {}; __cmwSteps({ glideFade: null }); 1');
return { pass: fails.length === 0, fails, info };
