// The Landscape glide's band at the cut (#3427, 06-carry-band.js): √ then log on the Landscape, Everywhere, Im heights, the
// glide from plane 1 to plane 2, whose copies tear along log's cut, the ray from 0 at 180 degrees. Each surface draws its
// cells about the cut on the band's tiles (BAND_N points a side), the box leaves its cells under them out, and the seams
// reach BAND_SEAM of the tiles' cells either side of the ray, with only the far rings' columns the ray crosses (seamCols).
// Rows, at the views ×¼ (s 75) and ×1 (s 300), 1440 × 900, the glide held at x 1.25, 1.5 and 1.9 unrefined
// (GLR._lw.noCarryRf, as played):
// - the band covers the cut: none of the box's cells outside the cells it leaves out has an edge the jump rule tears
//   (LAND_CARRY_NRM_VS's bits, GLR.landCarryBits) or one more than CARRY_JUMP_J times its neighbours' along its line, at any
//   scale; control: without the band (GLR._lw.noBand) the box's cells at the cut have such edges;
// - nothing more shows through than with the seams as wide as before the band (GLR._lw.noBand: SEAM_CELLS): with the
//   copies opaque (glideFade 1), the relief's coverage (__cmwLandRelief) has no hole where that frame is covered, more
//   than KEEP_PX px from its uncovered pixels: a hole is a pixel under half covered that lies within HOLE_R px of covered
//   ones on both sides along a row or a column and is more than HOLE_OPEN px from the open background (uncovered pixels
//   HOLE_R px clear of the relief that reach the frame's edge). Both frames have a few such pixels where two sheets' edges
//   meet at a narrow angle, a notch of the background no seam closes (info: the band's own count), and the wide seams'
//   steps along the cut (#3427) stood over such notches, which their edges now follow; at the three places, at the most oblique camera (pitch PITCH_LOW) at
//   x 1.5, and at every frame of the played glide's x sequence (the fixed glide clock, CLOCK_MS a frame); control:
//   without the seams (glideSeams 0) the cut shows through at ×¼, x 1.9 (at ×1 its slit is under a pixel); info: the
//   box's cells at the cut with the seams at the band's width (GLR._lw.bandOff);
// - the band against a finer one (GLR._lw.bandN 2 BAND_N - 1), its convergence control a finer one still (4 BAND_N - 3):
//   the pixels over STEP_LEVELS apart at most 2 noise + 300 (#3115's bound, noise: the finer pair's); info: without the
//   band;
// - no speckle where the band lies over the box's ring of cells: against the box leaving the band's whole rectangle out
//   (GLR._lw.bandFull, nothing under the band), no isolated pixel inside the relief (all its eight neighbours within
//   STEP_LEVELS, none of them the background) more than STEP_LEVELS apart. (The relief's silhouette is left out: there
//   the frame without the ring has gaps along the band's end at the box's edge, which the ring closes);
// - info: the arrival, the last moving frame of the played glide against the rest frame (#2985's measurement before the
//   band: 1,965 px over STEP_LEVELS at ×¼, 1,101 at ×1), with the band and without it.
// In two parts (PART, ci/browser_suites.js): quarter (×¼) and one (×1); all of it without one.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { wordsOff } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const GL_SRC = fs.readFileSync(path.join(DIR, '..', '..', 'src', 'gl', '03-glsl-carry.js'), 'utf8');
const BAND_SRC = fs.readFileSync(path.join(DIR, '..', '..', 'src', 'gl', '06-carry-band.js'), 'utf8');
const JUMP_J = +/CARRY_JUMP_J = (\d+)/.exec(GL_SRC)[1];   // the jump rule's factor, read from its source
const BAND_N = +/BAND_N = (\d+)/.exec(BAND_SRC)[1];        // the band's points a side, read from its source
const XS = [1.25, 1.5, 1.9];
const VIEWS = [[75, 'x¼', 'quarter'], [300, 'x1', 'one']].filter((v) => typeof PART === 'undefined' || v[2] === PART);
const HOLE_R = 3, HOLE_OPEN = 12, KEEP_PX = 2, PITCH_LOW = 8 * Math.PI / 180, CLOCK_MS = 20, STEP_LEVELS = 8, BG_MIN = 200, BG_SPREAD = 12;
const HELD = { noCarryRf: true };
const step = (type, params) => ({ type, params: params || {}, on: true });
const STEPS = [step('root', { n: 2, cut: 180 }), step('log', { cut: 180, k: 0 })];
// √ then log on the Landscape, Everywhere, Im heights, at scale px per unit, parked on plane 1
const open = async (scale) => {
  await view(1440, 900, false, false);
  await loadView('steps', 'cutband' + Date.now(), { shapes: [], steps: STEPS, srcView: { cx: 0, cy: 0, s: scale } });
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
const band = async () => JSON.parse(await ev('JSON.stringify(((c) => (c ? { u: c.u, copies: c.copies, band: c.band || null } : null))(__cmwLandCarry()))'));
// the box's torn cells outside the band's (the last carried frame's): cells with an edge the jump rule flags (bits) or one
// over JUMP_J times the larger of its neighbours' steps along its line (stretched), and those inside, for the control
const torn = () => ev(`(() => { const g = GLR.landCarryBits(0, 0), c = __cmwLandCarry(); if (!g || !g.box || !c) return null;
  const { n, P, bits } = g.box, M = n - 1, sk = (c.band && c.band.skip) || [0, 0, 0, 0], J = ${JUMP_J};
  const at = (i, j) => (i >= 0 && j >= 0 && i < n && j < n ? j * n + i : -1);
  const len = (a, b) => (a < 0 || b < 0 || !isFinite(P[2 * a]) || !isFinite(P[2 * b]) ? -1 : Math.hypot(P[2 * b] - P[2 * a], P[2 * b + 1] - P[2 * a + 1]));
  const stretched = (i, j, di, dj) => { const s = len(at(i, j), at(i + di, j + dj)), m = Math.max(len(at(i - di, j - dj), at(i, j)), len(at(i + di, j + dj), at(i + 2 * di, j + 2 * dj))); return s > 0 && m > 0 && s > J * m; };
  let bitsOut = 0, strOut = 0, bitsIn = 0;
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const inside = i >= sk[0] && i < sk[2] && j >= sk[1] && j < sk[3];
    const b = (bits[at(i, j)] & 7) | (bits[at(i + 1, j)] & 2) | (bits[at(i, j + 1)] & 1);
    const s = stretched(i, j, 1, 0) || stretched(i, j, 0, 1) || stretched(i, j + 1, 1, 0) || stretched(i + 1, j, 0, 1);
    if (inside) { if (b) bitsIn++; } else { if (b) bitsOut++; if (s) strOut++; }
  }
  return { n, skip: sk, bitsOut, strOut, bitsIn }; })()`);
// the relief's holes (the coverage render, __cmwLandRelief): pixels under half covered with covered ones within HOLE_R px on
// both sides along a row or a column, more than HOLE_OPEN px from the open background (uncovered pixels with nothing
// covered within HOLE_R px, those reaching the frame's edge), kept as window.__cbH[tag]: {n, at: the first, covered}
const holes = (tag) => ev(`(() => { const r = __cmwLandRelief(); if (!r) return null; const c = window.__cmwLandRelief.cov, W = r.w, H = r.h, R = ${HOLE_R};
  const gap = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) gap[i] = c[i] < 128 ? 1 : 0;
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
  const hole = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = y * W + x;
    if (!gap[p] || !far[p]) continue;
    if ((side(x, y, 1, 0) && side(x, y, -1, 0)) || (side(x, y, 0, 1) && side(x, y, 0, -1))) { n++; hole[p] = 1; if (!at) at = [x, y]; }
  }
  window.__cbH = window.__cbH || {}; window.__cbH[${JSON.stringify(tag)}] = { hole, gap };
  return { n, at, covered: r.n }; })()`);
// the holes of kept coverage a where kept coverage b is covered, KEEP_PX px from any of its uncovered pixels: {n, at: the first}
const extra = (a, b) => ev(`(() => { const A = window.__cbH[${JSON.stringify(a)}], B = window.__cbH[${JSON.stringify(b)}]; if (!A || !B || A.hole.length !== B.gap.length) return null;
  const W = document.getElementById('canvasL').width, H = A.hole.length / W, K = ${KEEP_PX}; let n = 0, at = null;
  const nearGap = (x, y) => { for (let dy = -K; dy <= K; dy++) for (let dx = -K; dx <= K; dx++) { const u = x + dx, v = y + dy; if (u >= 0 && v >= 0 && u < W && v < H && B.gap[v * W + u]) return true; } return false; };
  for (let p = 0; p < A.hole.length; p++) if (A.hole[p] && !nearGap(p % W, Math.floor(p / W))) { n++; if (!at) at = [p % W, Math.floor(p / W)]; }
  return { n, at }; })()`);
// the pane's canvas kept as window.__cb[tag]
const keep = (tag) => ev(`(() => { const c = document.getElementById('canvasL'); window.__cb = window.__cb || {}; window.__cb[${JSON.stringify(tag)}] = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; return 1; })()`);
// two kept frames: pixels over STEP_LEVELS apart (n), and those isolated (all eight neighbours within STEP_LEVELS) with no
// pixel of the background (light and grey: every channel at least BG_MIN, within BG_SPREAD of each other; the pane's
// backdrop is a gradient) among them in either frame (iso: a speck inside the relief, not a pixel of its silhouette)
const apart = (a, b) => ev(`(() => { const A = window.__cb[${JSON.stringify(a)}], B = window.__cb[${JSON.stringify(b)}]; if (!A || !B || A.length !== B.length) return null;
  const W = document.getElementById('canvasL').width, H = A.length / 4 / W, T = ${STEP_LEVELS};
  const d = (p) => Math.max(Math.abs(A[4 * p] - B[4 * p]), Math.abs(A[4 * p + 1] - B[4 * p + 1]), Math.abs(A[4 * p + 2] - B[4 * p + 2]));
  const bg = (F, p) => { const r = F[4 * p], g = F[4 * p + 1], b = F[4 * p + 2]; return Math.min(r, g, b) >= ${BG_MIN} && Math.max(r, g, b) - Math.min(r, g, b) <= ${BG_SPREAD}; };
  let n = 0, iso = 0, isoAt = null;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const p = y * W + x;
    if (d(p) <= T) continue;
    n++;
    let alone = true;
    for (let dy = -1; dy <= 1 && alone; dy++) for (let dx = -1; dx <= 1; dx++) { const q = p + dy * W + dx; if (bg(A, q) || bg(B, q) || ((dx || dy) && d(q) > T)) { alone = false; break; } }
    if (alone) { iso++; if (!isoAt) isoAt = [x, y]; }
  }
  return { n, iso, isoAt }; })()`);
// the played glide 1 -> 2 on the fixed clock: each frame's x, and the last moving frame and the first at rest kept
const play = () => ev(`new Promise((res) => { const c = document.getElementById('canvasL'), xs = []; let rest = 0, nf = 0, last = null;
  const tick = () => { const s = __cmwSteps(); nf++;
    if (s.moving) { xs.push(s.x); last = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; } else rest++;
    if (rest > 3 || nf > 4000) { window.__cb = window.__cb || {}; window.__cb.moving = last; res({ frames: nf, xs }); return; }
    requestAnimationFrame(tick); };
  __cmwSteps({ clock: ${CLOCK_MS} }); __cmwSteps({ go: 2 }); requestAnimationFrame(tick); })`, 300000);
for (const [scale, tag] of VIEWS) {
  await open(scale);
  const r = info[tag] = {};
  for (const x of XS) {
    const p = r[`x ${x}`] = {};
    // the band's cells, against the box's own without it
    await hold(x, HELD);
    p.band = await band();
    p.torn = await torn();
    await hold(x, Object.assign({ noBand: true }, HELD));
    p.tornNoBand = await torn();
    ok(`${tag}, x ${x}: no box cell outside the band's has a torn or stretched edge (control: without the band, the box's cells at the cut do)`, !!p.band.band && !!p.torn && p.torn.bitsOut === 0 && p.torn.strOut === 0 && !!p.tornNoBand && p.tornNoBand.bitsOut + p.tornNoBand.strOut > 0, { band: p.band, torn: p.torn, tornNoBand: p.tornNoBand });
    // the band against finer ones: its steps and its speckle
    await hold(x, HELD); await keep('n');
    await hold(x, Object.assign({ bandN: 2 * BAND_N - 1 }, HELD)); await keep('n2');
    await hold(x, Object.assign({ bandN: 4 * BAND_N - 3 }, HELD)); await keep('n4');
    await hold(x, Object.assign({ noBand: true }, HELD)); await keep('nb');
    await hold(x, Object.assign({ bandFull: true }, HELD)); await keep('full');
    p.steps = await apart('n', 'n2'); p.noise = await apart('n2', 'n4'); p.stepsNoBand = await apart('nb', 'n2');
    ok(`${tag}, x ${x}: the band within 2 noise + 300 px of a finer one's (noise: a finer pair's)`, !!p.steps && !!p.noise && p.steps.n <= 2 * p.noise.n + 300, { steps: p.steps, noise: p.noise, stepsNoBand: p.stepsNoBand });
    p.speckle = await apart('n', 'full');
    ok(`${tag}, x ${x}: no speckle over the box's ring of cells under the band (against the box leaving the whole rectangle out)`, !!p.speckle && p.speckle.iso === 0, p.speckle);
    // nothing shows through, the copies opaque
    await ev('__cmwSteps({ glideFade: 1 }); 1');
    await hold(x, HELD);
    p.holes = await holes('b');
    await hold(x, Object.assign({ noBand: true }, HELD));
    p.holesWide = await holes('w');
    p.extra = await extra('b', 'w');
    await hold(x, Object.assign({ bandOff: true }, HELD));
    await holes('off');
    p.extraBandOff = await extra('off', 'w');
    const ctl = x === 1.9 && scale === 75;
    if (ctl) {
      await ev('__cmwSteps({ glideSeams: 0 }); 1');
      await hold(x, HELD);
      await holes('ns');
      p.extraNoSeams = await extra('ns', 'w');
      await ev('__cmwSteps({ glideSeams: null }); 1');
    }
    ok(`${tag}, x ${x}, the copies opaque: no hole the seams as wide as before have not${ctl ? ' (control: without the seams, the cut shows through)' : ''}`, !!p.extra && p.extra.n === 0 && (!ctl || (!!p.extraNoSeams && p.extraNoSeams.n > 0)), { holes: p.holes, holesWide: p.holesWide, extra: p.extra, extraBandOff: p.extraBandOff, extraNoSeams: p.extraNoSeams || null });
    if (x === 1.5) {
      const cam0 = await ev(`__cmwCam('L')`);
      await ev(`__cmwCam('L', { pitch: ${PITCH_LOW} }); 1`);
      await hold(x, HELD);
      p.holesLow = await holes('b');
      await hold(x, Object.assign({ noBand: true }, HELD));
      await holes('w');
      p.extraLow = await extra('b', 'w');
      await ev(`__cmwCam('L', { pitch: ${cam0.pitch} }); 1`);
      ok(`${tag}, x ${x}, the copies opaque, the camera at pitch ${Math.round(PITCH_LOW * 180 / Math.PI)} degrees: no hole the seams as wide as before have not`, !!p.extraLow && p.extraLow.n === 0, { holes: p.holesLow, extra: p.extraLow });
    }
    await ev('__cmwSteps({ glideFade: null }); 1');
  }
  // the played glide: its x sequence, each frame held with the copies opaque, no hole; the arrival
  for (const [k, lw] of [['arrive', {}], ['arriveNoBand', { noBand: true }]]) {
    await ev(`GLR._lw = ${JSON.stringify(lw)}; __cmwSteps({ go: 1, now: true }); 1`); await settled({ max: 60000 });
    const pl = await play();
    if (k === 'arrive') r.played = pl;
    await ev('__cmwSteps({ clock: 0 }); 1'); await settled({ max: 120000 }); await settled({ max: 60000 });
    await keep('rest');
    r[k] = await apart('moving', 'rest');
  }
  await ev(`GLR._lw = {}; __cmwSteps({ go: 1, now: true }); 1`); await settled({ max: 60000 });
  await ev('__cmwSteps({ glideFade: 1 }); 1');
  const bad = [];
  for (const x of r.played.xs) {
    await hold(x, HELD);
    const h = await holes('b');
    if (h && h.n === 0) continue;
    await hold(x, Object.assign({ noBand: true }, HELD));
    await holes('w');
    const e = await extra('b', 'w');
    if (!e || e.n > 0) bad.push({ x, h, e });
  }
  await ev('__cmwSteps({ glideFade: null }); 1');
  ok(`${tag}: every frame of the played glide (${r.played.xs.length}), the copies opaque: no hole the seams as wide as before have not`, r.played.xs.length > 0 && bad.length === 0, bad.slice(0, 6));
  r.playedBad = bad.length;
}
await ev('GLR._lw = {}; __cmwSteps({ clock: 0 }); 1');
return { pass: fails.length === 0, fails, info };
