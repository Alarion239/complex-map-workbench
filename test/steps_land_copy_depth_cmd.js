// The Landscape glide's fading copies take their depth pass from a depth-only program (#3254). While a copy's alpha
// is between copyAlphaMin and 1, GLR.drawLandscape draws every fading copy's depth, then each one's colour blended
// with LEQUAL; the depth pass draws with landCarryZ (LAND_CARRY_VS with LAND_CARRY_DEPTH_FS: the carried surface's
// depth and discards, carryDepth, with no colour), whose link drops the varyings the colour reads. √ then log, the
// view at s SCALE (a quarter of it, it and four times it), the Landscape, Everywhere, Im heights, coloured by plane 2,
// the step glide into plane 2 held at x = 1 + u with the carried refinement off (GLR._lw.noCarryRf: a played glide's
// frame), the pane's words off:
// - u = 1/4 at s SCALE: the frame has fading copies and its depth pass drew with landCarryZ (control:
//   carried.copyDepth);
// - at each scale, u = 0.03 and 1/4: the frame is the frame with the depth pass drawn with landCarry
//   (GLR._lw.copyDepthFull): at most EXACT_SHARE of its pixels apart at all and none more than DIFF_TOL apart;
// - u = 1/4 at s SCALE, where the copies show (the frame apart from the same frame without them, glideFade 0, by over
//   COPY_SHOWS in a channel): no speck, a pixel more than SPECK_TOL from the landCarry frame whose eight neighbours are
//   within it (a colour fragment a ulp behind its depth pass's fails LEQUAL and leaves the paper or the principal
//   surface showing through at one pixel);
// - u = 1/4 at s SCALE, the frame redrawn TIMES times each way, interleaved: the median times with landCarryZ and
//   with landCarry and their ratio, recorded (info.time) and not judged: a wall-clock ratio on a shared runner is
//   noise near any bound;
// - u = U_FAINT (the copies' alpha under copyAlphaMin, 1 / (510 n) of n copies): no fading copy is drawn (no depth
//   pass: copyDepth null), and the frame is the frame with the copies at alpha 0 (glideFade 0) within a level a
//   channel; control: at u = 0.03 (alpha 0.010) they are drawn;
// - u = 1/4 at s SCALE, the copies' alpha set just above copyAlphaMin and just below it (glideFade, FLOOR_STEP either
//   side): the two frames within a level a channel. Crossing the floor, the copies switch on or off at once; their
//   blend moves a channel by under half a level, and nothing drawn after them is hidden by their depth (the plate's
//   marks and outlines, drawn before them when the camera is above the plate);
// - u = 1/4 at s SCALE with the unit level on (the plane h(|F| = 1), drawn after the relief), the copies' alpha set to
//   LEVEL_ALPHA (glideFade; their depth pass runs): where the level shows (the frames with and without it, no copies,
//   more than LEVEL_SHOWS apart), it shows through the copies as through their alpha, its part of each channel moved
//   by at most LEVEL_TOL, the most a copy at that alpha moves a channel (a copy's depth, drawn before it, would hide it at any alpha: #3302);
// - u = U_FIRST, a frame just past the glide's start, its copies at alpha 1.2e-7 (a glide's first moved frame has
//   them at about 5e-11, #3262): no fading copy is drawn, so neither of their passes runs.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { grab, wordsOff } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const SCALE = 75;                     // px per unit: √ then log's window, #3254's measurement
const SCALES = [SCALE / 4, SCALE, SCALE * 4];
const PLACES = [0.03, 0.25];          // the glide's places held (copies' alpha 0.010 and 1/2)
const U_FAINT = 0.002;                // the copies' alpha about 4.8e-5 there, under copyAlphaMin (2.2e-4 of 9 copies)
const FLOOR_STEP = 0.02;              // the floor-crossing row's alphas: copyAlphaMin times 1 ± this
const U_FIRST = 1e-4;                 // a frame just past the glide's start (closer, the step glide draws the plane itself)
const EXACT_SHARE = 0.002;            // the share of pixels the two depth programs' frames may differ in at all (0 measured)
const DIFF_TOL = 32;                  // and the most any of them may be apart (0..255 a channel)
const COPY_SHOWS = 48;                // a copy shows where the frames with and without it differ by more
const SPECK_TOL = 32;                 // a speck: a pixel more than this from the landCarry frame, its eight neighbours within it
const TIMES = 5;                      // redraws timed each way
const LEVEL_ALPHA = 8 / 255;          // the copies' alpha in the unit level's row (over copyAlphaMin and COPY_FAINT_ALPHA: both passes)
const LEVEL_SHOWS = 4;                // the unit level shows where it moves a channel by more than this (0..255)
const LEVEL_TOL = Math.ceil(255 * LEVEL_ALPHA); // the most a copy at that alpha moves a channel under it (0..255)
const NO_CARRY_RF = { noCarryRf: true }, FULL = { noCarryRf: true, copyDepthFull: true };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const step = (type, params) => ({ type, params: params || {}, on: true });
const STEPS = [step('root', { n: 2, cut: 180 }), step('log', { cut: 180, k: 0 })];
await view(1440, 900, false, false);
// √ then log on the Landscape, Everywhere, Im heights, at scale px per unit, parked on plane 2
const open = async (scale) => {
  await loadView('steps', 'landcopydepth' + Date.now(), { shapes: [], steps: STEPS, srcView: { cx: 0, cy: 0, s: scale } });
  await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  await wordsOff();
  await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'land', go: 2, now: true }); 1`);
  await settled({ max: 60000 });
  await ev(`(document.querySelector('#heightSeg button[data-v="im"]') || {}).click?.(), 1`);
  await ev(`__cmwSteps({ go: 2, now: true }); 1`);
  await settled({ max: 60000 });
};
const carried = async () => JSON.parse(await ev('JSON.stringify((({ u, s, copies, copyAlpha, copyDepth }) => ({ u, s, copies, copyAlpha, copyDepth }))(__cmwLandCarry() || {}))'));
// the glide held at 1 + u with the Landscape's switches lw and the copies' alpha fade (null: their fade over u), its
// frame kept as tag -> the carried frame's record
const at = async (u, lw, fade, tag) => {
  await ev(`GLR._lw = ${JSON.stringify(lw)}; __cmwSteps({ glideFade: ${JSON.stringify(fade)}, x: ${1 + u} }); 1`);
  await settled({ max: 120000 });
  ok(`${tag}: the frame is still`, await grab(tag), null);
  return carried();
};
// two kept frames: the pixels apart at all (n), the share of them (share) and the most apart (max)
const diff = (a, b) => ev(`(() => { const A = window.__heldPx[${JSON.stringify(a)}], B = window.__heldPx[${JSON.stringify(b)}]; if (!A || !B || A.length !== B.length) return null;
  let n = 0, max = 0;
  for (let i = 0; i < A.length; i += 4) { const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])); if (d) n++; if (d > max) max = d; }
  return { n, share: n / (A.length / 4), max }; })()`);
// the specks of kept frame f against kept frame ref where kept frames f and none differ by over COPY_SHOWS (the copies'
// footprint): n, and the footprint's size
const specks = (f, ref, none) => ev(`(() => { const F = window.__heldPx[${JSON.stringify(f)}], R = window.__heldPx[${JSON.stringify(ref)}], Z = window.__heldPx[${JSON.stringify(none)}];
  const W = document.getElementById('canvasL').width, H = F.length / 4 / W;
  const d = (P, Q, i) => Math.max(Math.abs(P[i] - Q[i]), Math.abs(P[i + 1] - Q[i + 1]), Math.abs(P[i + 2] - Q[i + 2]));
  let n = 0, foot = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = 4 * (y * W + x);
    if (d(F, Z, i) <= ${COPY_SHOWS}) continue;
    foot++;
    if (d(F, R, i) <= ${SPECK_TOL}) continue;
    let near = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && d(F, R, i + 4 * (dy * W + dx)) <= ${SPECK_TOL}) near++;
    if (near === 8) n++;
  }
  return { n, foot }; })()`);
// the unit level's part of each pixel with the copies (a: level and copies, c: copies alone) against with none (b: level
// alone, d: neither), where it shows (b and d more than LEVEL_SHOWS apart): shows, those pixels; under, those the copies
// also cover (c and d apart); off, those where its part of a channel moved by more than LEVEL_TOL (at, the first four
// of them: a, b, c and d's channels); max, the most it moved
const levelThrough = (a, b, c, d) => ev(`(() => { const [A, B, C, D] = ${JSON.stringify([a, b, c, d])}.map((k) => window.__heldPx[k]);
  if (!A || !B || !C || !D) return null;
  let shows = 0, under = 0, off = 0, max = 0; const at = [];
  for (let i = 0; i < A.length; i += 4) {
    let lvl = 0, m = 0, cov = false;
    for (let ch = 0; ch < 3; ch++) {
      lvl = Math.max(lvl, Math.abs(B[i + ch] - D[i + ch]));
      m = Math.max(m, Math.abs((A[i + ch] - C[i + ch]) - (B[i + ch] - D[i + ch])));
      cov = cov || C[i + ch] !== D[i + ch];
    }
    if (lvl <= ${LEVEL_SHOWS}) continue;
    shows++; if (cov) under++;
    if (m > max) max = m;
    if (m > ${LEVEL_TOL} && off++ < 4) at.push([A, B, C, D].map((F) => Array.from(F.subarray(i, i + 3))));
  }
  return { shows, under, off, max, at }; })()`);
// one redraw's time in ms with the Landscape's switches lw: a request, then the frame after it drawn
const timed = (lw) => ev(`new Promise((res) => { GLR._lw = ${JSON.stringify(lw)}; const t0 = performance.now(); __cmwSteps({ glideFade: null }); requestAnimationFrame(() => requestAnimationFrame(() => res(performance.now() - t0))); })`);
const median = (a) => a.slice().sort((p, q) => p - q)[a.length >> 1];
for (const scale of SCALES) {
  await open(scale);
  const r = info[`s ${scale}`] = {};
  for (const u of PLACES) {
    const z = r[`u ${u}`] = { z: await at(u, NO_CARRY_RF, null, `z${scale}_${u}`), full: await at(u, FULL, null, `f${scale}_${u}`) };
    z.diff = await diff(`z${scale}_${u}`, `f${scale}_${u}`);
    ok(`s ${scale}, u = ${u}: the frame with the depth pass drawn by landCarryZ is the frame with it drawn by landCarry (at most ${EXACT_SHARE} apart, none over ${DIFF_TOL})`, !!z.diff && z.diff.share <= EXACT_SHARE && z.diff.max <= DIFF_TOL, z);
  }
  if (scale !== SCALE) continue;
  const q = r['u 0.25'];
  ok(`s ${scale}, u = 0.25: the frame has fading copies and its depth pass drew with landCarryZ (control), with landCarry under the switch`, q.z.copies > 0 && q.z.copyAlpha > 0 && q.z.copyAlpha < 1 && q.z.copyDepth === 'landCarryZ' && q.full.copyDepth === 'landCarry', q);
  r.none = await at(0.25, NO_CARRY_RF, 0, `n${scale}`);
  const sp = r.specks = await specks(`z${scale}_0.25`, `f${scale}_0.25`, `n${scale}`);
  ok(`s ${scale}, u = 0.25: where the copies show, no speck (a pixel over ${SPECK_TOL} from the landCarry frame, its eight neighbours within it)`, sp.foot > 1000 && sp.n === 0, sp);
  await at(0.25, NO_CARRY_RF, null, `t${scale}`);
  const tz = [], tf = [];
  await timed(NO_CARRY_RF); await timed(FULL);
  for (let k = 0; k < TIMES; k++) { tz.push(await timed(NO_CARRY_RF)); tf.push(await timed(FULL)); }
  r.time = { z: median(tz), full: median(tf), ratio: median(tz) / median(tf), zs: tz.map(Math.round), fulls: tf.map(Math.round) };
  // ---- the copies under copyAlphaMin are left out ----
  const faint = r.faint = await at(U_FAINT, NO_CARRY_RF, null, `a${scale}`);
  r.faintNone = await at(U_FAINT, NO_CARRY_RF, 0, `b${scale}`);
  r.faintDiff = await diff(`a${scale}`, `b${scale}`);
  ok(`s ${scale}, u = ${U_FAINT}: the copies' alpha is under 1 / (510 n), no fading copy is drawn, and the frame is the frame without them within a level`, faint.copyAlpha > 0 && faint.copyAlpha < 1 / (510 * q.z.copies) && faint.copyDepth === null && !!r.faintDiff && r.faintDiff.max <= 1, { faint, diff: r.faintDiff });
  const floor = 1 / (510 * q.z.copies);
  r.above = await at(0.25, NO_CARRY_RF, floor * (1 + FLOOR_STEP), `fa${scale}`);
  r.below = await at(0.25, NO_CARRY_RF, floor * (1 - FLOOR_STEP), `fb${scale}`);
  r.cross = await diff(`fa${scale}`, `fb${scale}`);
  ok(`s ${scale}, u = 0.25: the copies just above copyAlphaMin and just below it draw frames within a level (no jump at the floor)`, r.above.copyDepth !== null && r.below.copyDepth === null && !!r.cross && r.cross.max <= 1, { above: r.above, below: r.below, diff: r.cross });
  // ---- the unit level shows through the copies ----
  await ev(`__cmwSet('unitLevel', true); 1`);
  await at(0.25, NO_CARRY_RF, LEVEL_ALPHA, `la${scale}`); await at(0.25, NO_CARRY_RF, 0, `lb${scale}`);
  await ev(`__cmwSet('unitLevel', false); 1`);
  await at(0.25, NO_CARRY_RF, LEVEL_ALPHA, `lc${scale}`); await at(0.25, NO_CARRY_RF, 0, `ld${scale}`);
  const lv = r.level = await levelThrough(`la${scale}`, `lb${scale}`, `lc${scale}`, `ld${scale}`);
  ok(`s ${scale}, u = 0.25, copies at alpha ${LEVEL_ALPHA.toFixed(4)}: the unit level shows through them (its part of every channel it shows in moved by at most ${LEVEL_TOL}, as by a copy at that alpha)`, !!lv && lv.shows > 1000 && lv.under > 100 && lv.off === 0, lv);
  const first = r.first = await at(U_FIRST, NO_CARRY_RF, null, `p${scale}`);
  ok(`s ${scale}, u = ${U_FIRST}: a frame just past the glide's start draws no fading copy`, first.copyAlpha > 0 && first.copyDepth === null, first);
  ok(`s ${scale}, u = 0.03: the copies (alpha about 0.010) are drawn (control)`, r['u 0.03'].z.copyDepth !== null && r['u 0.03'].z.copyAlpha >= 1 / (510 * q.z.copies), r['u 0.03'].z);
}
await ev('GLR._lw = {}; __cmwSteps({ glideFade: null }); 1');
return { pass: fails.length === 0, fails, info };
