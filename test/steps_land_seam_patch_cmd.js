// The Landscape glide's seams draw the seamed patches about the cut (#3471, 06-carry-copies.js SEAM_PATCH_COLS): √ then
// log on the Landscape, Everywhere, Im heights, the glide from plane 1 to plane 2, whose sheets tear along log's cut,
// the ray from 0 at 180 degrees, out of log's branch point at 0. Each sheet's branch point patch ends at the cut on its
// own side, and where two sheets' edges meet at a narrow angle they leave a notch of the background, which the seams'
// patches, continuous across the cut, close. Rows, at the views ×¼ (s 75) and ×1 (s 300), 1440 × 900, the copies opaque
// (glideFade 1), the glide held unrefined (GLR._lw.noCarryRf, as played), on the relief's coverage (__cmwLandRelief): a
// hole is a pixel under half covered that lies within HOLE_R px of covered ones on both sides along a row or a column
// and is more than HOLE_OPEN px from the open background (uncovered pixels HOLE_R px clear of the relief that reach the
// frame's edge):
// - at x 1.25, 1.5 and 1.9, and at every frame of the played glide's x sequence (the fixed glide clock, CLOCK_MS a
//   frame), no hole, but at ×¼ within NOTCH_DX of x 1.649, at most NOTCH_MAX: there a wedge of the background stands
//   between the upper sheet and the steep wall about the branch point, seen edge on (none from straight above), which
//   the seams do not reach (#3574); control: without the seams' patches (GLR._lw.noSeamPatch) x 1.649 has
//   more than NOTCH_MAX;
// - the seams' patches change the frame, with no step or edge where they meet the sheets (their surface is the
//   sheets' own, continued across the cut), at ×¼, x 1.649 and x 1.5 (where they close a notch over a farther sheet):
//   against the frame without them, some pixels are more than STEP_LEVELS apart in a channel, and each of those is
//   within CONT_TOL in every channel of a pixel of the frame's surface they leave as it was, within CONT_R px.
// In two parts (PART, ci/browser_suites.js): quarter (×¼) and one (×1); all of it without one. ×1 has no notch, with
// or without the seams' patches: its part holds the hole row there, that the patches open none where the copies'
// patches are finer on the screen.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { wordsOff } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const XS = [1.25, 1.5, 1.9];
const VIEWS = [[75, 'x¼', 'quarter'], [300, 'x1', 'one']].filter((v) => typeof PART === 'undefined' || v[2] === PART);
const HOLE_R = 3, HOLE_OPEN = 12, CLOCK_MS = 20;
// (the notch: 18 px of holes at x 1.649 and the played 1.6488, ×¼, dpr 1, on llvmpipe; 41 without the seams' patches)
const NOTCH_X = 1.649, NOTCH_DX = 0.01, NOTCH_MAX = 20;
const STEP_LEVELS = 8, CONT_R = 6, CONT_TOL = 60;
const HELD = { noCarryRf: true };
const step = (type, params) => ({ type, params: params || {}, on: true });
const STEPS = [step('root', { n: 2, cut: 180 }), step('log', { cut: 180, k: 0 })];
// √ then log on the Landscape, Everywhere, Im heights, at scale px per unit, parked on plane 1
const open = async (scale) => {
  await view(1440, 900, false, false);
  await loadView('steps', 'seampatch' + Date.now(), { shapes: [], steps: STEPS, srcView: { cx: 0, cy: 0, s: scale } });
  await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  await wordsOff();
  await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'land', go: 2, now: true }); 1`);
  await settled({ max: 60000 });
  await ev(`(document.querySelector('#heightSeg button[data-v="im"]') || {}).click?.(), 1`);
  await ev(`__cmwSteps({ go: 1, now: true }); 1`);
  await settled({ max: 60000 });
};
// the glide held at x with the Landscape's switches lw, drawn and settled
const hold = async (x, lw) => {
  await ev(`GLR._lw = ${JSON.stringify(lw)}; __cmwSteps({ x: ${x} }); 1`);
  await settled({ max: 120000 }); await settled({ max: 60000 });
};
// the pane's canvas kept as window.__sp[tag] (the colour frame, before the coverage render draws over it)
const keep = (tag) => ev(`(() => { const c = document.getElementById('canvasL'); window.__sp = window.__sp || {}; window.__sp[${JSON.stringify(tag)}] = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; return 1; })()`);
// the relief's holes (the coverage render, __cmwLandRelief): pixels under half covered with covered ones within HOLE_R
// px on both sides along a row or a column, more than HOLE_OPEN px from the open background (uncovered pixels with
// nothing covered within HOLE_R px, those reaching the frame's edge); the coverage kept as window.__spC[tag]: {n, at:
// the first}
const holes = (tag) => ev(`(() => { const r = __cmwLandRelief(); if (!r) return null; const c = window.__cmwLandRelief.cov, W = r.w, H = r.h, R = ${HOLE_R};
  const gap = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) gap[i] = c[i] < 128 ? 1 : 0;
  window.__spC = window.__spC || {}; window.__spC[${JSON.stringify(tag)}] = gap;
  // (near: a covered pixel within R, a square's max filter, by rows then columns)
  const row = new Uint8Array(W * H), near = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (let k = -R; k <= R && !v; k++) { const q = x + k; if (q >= 0 && q < W && !gap[y * W + q]) v = 1; } row[y * W + x] = v; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (let k = -R; k <= R && !v; k++) { const q = y + k; if (q >= 0 && q < H && row[q * W + x]) v = 1; } near[y * W + x] = v; }
  // (the open background: uncovered pixels clear of the relief, flooded from the frame's edge)
  const open = new Uint8Array(W * H), st = [];
  for (let x = 0; x < W; x++) st.push(x, (H - 1) * W + x); for (let y = 0; y < H; y++) st.push(y * W, y * W + W - 1);
  while (st.length) { const p = st.pop(); if (open[p] || !gap[p] || near[p]) continue; open[p] = 1; const x = p % W, y = (p - x) / W; if (x > 0) st.push(p - 1); if (x < W - 1) st.push(p + 1); if (y > 0) st.push(p - W); if (y < H - 1) st.push(p + W); }
  // (pixels within HOLE_OPEN of it)
  const D = ${HOLE_OPEN}, orow = new Uint8Array(W * H), far = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (let k = -D; k <= D && !v; k++) { const q = x + k; if (q >= 0 && q < W && open[y * W + q]) v = 1; } orow[y * W + x] = v; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (let k = -D; k <= D && !v; k++) { const q = y + k; if (q >= 0 && q < H && orow[q * W + x]) v = 1; } far[y * W + x] = v ? 0 : 1; }
  const cov = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !gap[y * W + x];
  const side = (x, y, dx, dy) => { for (let k = 1; k <= R; k++) if (cov(x + k * dx, y + k * dy)) return true; return false; };
  let n = 0, at = null;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!gap[y * W + x] || !far[y * W + x]) continue;
    if ((side(x, y, 1, 0) && side(x, y, -1, 0)) || (side(x, y, 0, 1) && side(x, y, 0, -1))) { n++; if (!at) at = [x, y]; }
  }
  return { n, at, covered: r.n }; })()`);
// the kept frame a against the control c (colour frames and coverages): the pixels over STEP_LEVELS apart in a channel
// (changed; filled: those c leaves uncovered), and for each, the least of its greatest channel differences from a's
// covered pixels that are not changed, within CONT_R px (cont: the most of those, contAt where; far: changed pixels
// with none within CONT_R)
const against = (a, c) => ev(`(() => { const A = window.__sp[${JSON.stringify(a)}], C = window.__sp[${JSON.stringify(c)}], GA = window.__spC[${JSON.stringify(a)}], GC = window.__spC[${JSON.stringify(c)}];
  if (!A || !C || !GA || !GC || A.length !== C.length || GA.length !== GC.length) return null;
  const W = document.getElementById('canvasL').width, H = GC.length / W, T = ${STEP_LEVELS}, K = ${CONT_R};
  const d = (P, i, Q, j) => Math.max(Math.abs(P[4 * i] - Q[4 * j]), Math.abs(P[4 * i + 1] - Q[4 * j + 1]), Math.abs(P[4 * i + 2] - Q[4 * j + 2]));
  const D = new Uint8Array(GC.length); for (let p = 0; p < D.length; p++) D[p] = d(A, p, C, p) > T ? 1 : 0;
  let changed = 0, filled = 0, cont = 0, contAt = null, far = 0;
  for (let p = 0; p < D.length; p++) {
    if (!D[p]) continue;
    changed++; if (GC[p] && !GA[p]) filled++;
    const x = p % W, y = (p - x) / W;
    let best = 1e9;
    for (let dy = -K; dy <= K; dy++) for (let dx = -K; dx <= K; dx++) { const u = x + dx, v = y + dy, q = v * W + u; if (u >= 0 && v >= 0 && u < W && v < H && !D[q] && !GA[q]) best = Math.min(best, d(A, p, A, q)); }
    if (best === 1e9) { far++; continue; }
    if (best > cont) { cont = best; contAt = [x, y]; }
  }
  return { changed, filled, cont, contAt, far }; })()`);
// the played glide 1 -> 2 on the fixed clock: each frame's x
const play = () => ev(`new Promise((res) => { const xs = []; let rest = 0, nf = 0;
  const tick = () => { const s = __cmwSteps(); nf++;
    if (s.moving) xs.push(s.x); else rest++;
    if (rest > 3 || nf > 4000) { res({ frames: nf, xs }); return; }
    requestAnimationFrame(tick); };
  __cmwSteps({ clock: ${CLOCK_MS} }); __cmwSteps({ go: 2 }); requestAnimationFrame(tick); })`, 300000);
const notch = (x, scale) => scale === 75 && Math.abs(x - NOTCH_X) <= NOTCH_DX;
for (const [scale, tag] of VIEWS) {
  await open(scale);
  const r = info[tag] = {};
  const pl = await play();
  await ev('__cmwSteps({ clock: null, glideFade: 1 }); 1');
  // every place and played frame: no hole, but the notch's, at most NOTCH_MAX
  const xs = XS.concat(pl.xs, scale === 75 ? [NOTCH_X] : []), seen = r.holes = [];
  for (const x of xs) {
    await hold(x, HELD);
    const h = await holes('h');
    seen.push([+x.toFixed(4), h ? h.n : null, h && h.at]);
  }
  const bad = seen.filter(([x, n]) => n == null || n > (notch(x, scale) ? NOTCH_MAX : 0));
  ok(`${tag}: no hole at x ${XS.join(', ')} and the ${pl.xs.length} played frames (within ${NOTCH_DX} of x ${NOTCH_X}, at ×¼, at most ${NOTCH_MAX})`, pl.xs.length > 20 && bad.length === 0, { frames: pl.xs.length, bad });
  if (scale === 75) {
    for (const x of [NOTCH_X, 1.5]) {
      const p = r[`x ${x}`] = {};
      await hold(x, HELD); await keep('a'); p.holes = await holes('a');
      await hold(x, Object.assign({ noSeamPatch: true }, HELD)); await keep('c'); p.control = await holes('c');
      p.against = await against('a', 'c');
      if (x === NOTCH_X) ok(`${tag}, x ${x}: the notch at most ${NOTCH_MAX} px of holes (control: without the seams' patches, more)`, !!p.holes && !!p.control && p.holes.n <= NOTCH_MAX && p.control.n > NOTCH_MAX, p);
      ok(`${tag}, x ${x}: the seams' patches change some pixels, each within ${CONT_TOL} in every channel of the frame's surface they leave as it was, within ${CONT_R} px`, !!p.against && p.against.changed > 0 && p.against.far === 0 && p.against.cont <= CONT_TOL, p.against);
    }
  }
  await ev('__cmwSteps({ glideFade: null }); GLR._lw = {}; 1');
}
return { pass: fails.length === 0, fails, info };
