// The carried colour along a cut (issue #1108): a glide frame drawn by the carried meshes and their strips along the cut's
// lips (__cmwForceForward(['__svGlide'])) is the exact picture of the map at the same u (the inverse pass), the colour layer
// alone. Square root and its sheets, the Logarithm of an annulus, and a square root with its cut turned to 60° (a saved
// state), at u = GLIDE_U.
// - Away from the cut's image, and in the band about it (within CUT_PX), the mesh frame is the exact one at all but FRAC of
//   the pixels within TOL levels (steps_region_centre_cmd.js's measure). The band leaves out the seam, the pixels within
//   SEAM_PX of the cut's image itself (the map's, at most SEAM_MAX of the band): there the exact pass blends the two sides
//   by their cover and the meshes draw the cut hard. The seam is graded apart, below. The same at opacity 1, where the
//   frame draws the meshes into the canvas's samples, not into the layers (carryLayers) as at the examples' opacity;
//   there the mesh frame draws no line the exact one has not (at most BRIGHT_MAX pixels brighter than all about them).
// - The CPU reference (test/lib/sheet_ref.js), in the Phase style with canvasL's strokes and words left out (the grid, the
//   axes and the cuts' marks lie on the values the band carries), on REF_PX of the band's pixels off the seam (half of them
//   where the two frames are more than TOL apart) and REF_SEAM_PX of the seam's: it finds the front point on some sheet at
//   all but REF_NONE of them, on a copy at more than REF_COPY of them; where the principal sheet's point is in front
//   (decision (a): a copy's pixels are graded by the band, the mesh frame against the exact one, #2895) its colour is the
//   exact frame's at all but FRAC (within SEAM_TOL on the seam), holding at least REF_APART of such pixels apart, and the
//   mesh frame is its colour off the seam at all but FRAC of REF_MESH_MIN pixels or more.
// - The seam: where the principal sheet's point is among a seam pixel's samples' fronts, the mesh frame is the exact
//   blend, within SEAM_TOL of the mean of the reference's samples of the pixel (each side by its cover, #2916), where the
//   exact frame is that mean too, at all but FRAC of REF_SEAM_MIN pixels or more; not one side's colour across the
//   pixel, nor the colour under the meshes.
// - At opacity 1 (the strips blended into the frame itself), the blend after each run of strips is the frame's
//   premultiplied over again (Square root and its sheets).
//   At opacity 1 the reference's seam rows, and its band row on the square root, allow REF_A1_PX pixels each.
// - Below opacity 1 (the carried layers, LAYER_ALPHAS besides the examples' own 0.85) the frame and its band are graded as at the
//   examples' opacity (the seam's reference reads the same frame at each: the farthest layer composites opaque).
// Controls, each of which must fail: the mesh frame against the exact picture at WRONG_U; the fill's fragment stage reading
// the source point READ_SHIFT_PX pixels off (the shader rewritten before the chain's programs compile; the examples only);
// the reference on the principal sheet alone (no point at more than CONTROL_NONE of its pixels), at WRONG_U, and reading
// each point next to the source cut on the cut's other lip (each more than CONTROL_MIN_FRAC over TOL); the seam grade of
// the mesh frame without its strips (__cmwSteps({ strip: 0 })), more than FRAC of the seam not one side's colour.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
// (TOL levels of 255 per channel and FRAC of the pixels, as steps_region_centre_cmd.js; measured away from the cut: at most
// 0.01 % over TOL (a few pixels up to 202 levels on the logarithm); the band, the seam left out: square root 0.02 %,
// logarithm 0 %, the cut turned to 60° 0.01 %. A control must put more than CONTROL_FACTOR times FRAC over TOL: measured,
// the wrong u 96 to 99.9 %, the read 3 px off 8.3 % and 13 % of the band)
const TOL = 6, FRAC = 0.002, CONTROL_FACTOR = 10, CONTROL_MIN_FRAC = CONTROL_FACTOR * FRAC;
// (u of the glide frame, the wrong u of the comparator control; CUT_PX the half-width of the band around the cut's image that
// is left out; WHITE a channel above which a pixel is paper, left out when both frames have paper there; MIN_PIXELS the least
// count compared; the cut's image: LIP_SAMPLES points of each lip of the source cut, |z| from 10^LIP_LOG[0] to 10^LIP_LOG[1],
// mapped on every sheet the frame draws. GLIDE_U is no simple fraction: at u = 1/2 the logarithm's copies k and k + 2 lie
// alike, the frame tells them apart by its draw order alone, and the square root's cut images lie on the pixels' diagonals)
const GLIDE_U = 0.4, WRONG_U = 0.75, CUT_PX = 10, WHITE = 250, MIN_PIXELS = 5000, LIP_SAMPLES = 4000, LIP_LOG = [-6, 4];
// (the seam: the pixels within SEAM_PX of the cut's image, as MASK marks them (to about SEAM_PX + 1/2 px), which the
// band rows leave out and the seam's own row grades. The cut is a discontinuity of the colour: the exact pass blends a
// pixel across it by each side's cover (sheet_ref.js's samples), the carried meshes and their strips draw it as a hard
// edge, so there the band's measure does not apply. The seam is the map's (the CPU twin's image of the lips), not where
// the frames differ, and is at most SEAM_MAX of the band (measured 14 % on all three), so a seam grown wide fails the
// row. SEAM_JOIN_PX: MASK's longest segment followed outright)
const SEAM_PX = 1, SEAM_MAX = 0.2, SEAM_JOIN_PX = 40;
// (on the seam the CPU reference blends the two sides by 8 x 8 samples of the pixel, a box filter, and the exact pass by its
// own cover: graded against the exact frame within SEAM_TOL there, TOL elsewhere; measured at most 7 levels apart)
const SEAM_TOL = 2 * TOL;
// (READ_SHIFT_PX: the induced fault's shift of the read, in pixels along x)
const READ_SHIFT_PX = 3;
// (the reference's pixels and bounds: measured, none at 0 % on all three (1000 to 1200 pixels, 49 to 74 of them covered,
// sampled across the pixel), the front on a copy at 26 to 36 %. Graded, the pixels whose front is the principal sheet's:
// 614, 711 and 654, none over TOL (at most 3 levels); the mesh frame none over TOL off the seam (377, 427 and 403 pixels).
// The seam, 295, 321 and 310 pixels graded: the mesh frame none not one side's colour (at most 2 levels off one); without
// the strips 8.8 %, 1.6 % and 8.7 %. The principal sheet alone finds
// none at 39 %, 29 % and 35 %, the wrong u puts 95 %, 52 % and 47 % over TOL, the other lip 47 %, 11 % and 34 %)
const REF_PX = 1200, REF_NONE = 0.01, REF_COPY = 0.2, REF_MIN_N = 300, REF_APART = 0.8, CONTROL_NONE = 0.2, REF_SEAM_PX = 400, REF_SEAM_MIN = 200, REF_MESH_MIN = 200;
// (the reference reads plane b's Phase colour at REF_PHASE_R of the frame's smaller half-side from its 0, at each value's
// argument: the colour is arg w's alone, within 4 levels along a ray from 20 to 300 px, rvA measured)
const REF_PHASE_R = 0.6;
// (at opacity 1 the meshes draw into the canvas's samples, and a pixel past a triangle's edge moves its centroid read
// to the centre (CARRY_CENTRE_FS): measured off the seam 1 of 378 pixels on the square root; on the seam none of 295,
// 307 and 309 off the blend. A pixel count, not FRAC, which allows none of about 300; without the strips the seam has 44, 9 and
// 33 pixels off the blend (15 %, 2.9 % and 11 %), the controls' count, and with the read 3 px off (sa += 3 dFdx(vP))
// the square root's band 107 pixels and its seam 5. The band on the square root alone, the seam's REF_SEAM_PX pixels
// alone on the others: the reference takes about 24 s for a scene's band and seam and 9 s for a seam, and the band rows
// against the exact frame grade the read on all three)
const REF_A1_PX = 2;
// (the layered path below full opacity: the meshes draw into the carried layers (carryLayers), which the frame lays over the
// colour at the opacity; the examples' own opacity is 0.85. LAYER_ALPHAS: two more, one on each side of it; measured the
// same as the examples' opacity: the frame and the band 0 to 0.01 % over TOL)
const LAYER_ALPHAS = [0.5, 0.8];
// (a pixel of the mesh frame brighter than every pixel about it in the exact frame (its 3 x 3), by more than BRIGHT_SUM
// levels summed over the channels: a line the exact picture has not, as the colouring's footprints washed out along a
// lip draw. At opacity 1, measured 11, 15 and 0 such pixels; with the lip's yield to the strips left out, so that the
// pixels by the lip are the meshes' own, 36 and 21 (footprints from dw / w, where a quad's w lies on two sheets: 438
// and 269))
const BRIGHT_SUM = 48, BRIGHT_MAX = 150;
// (each chain: cut, its source cut's angle in degrees, where the reference leaves out a point on it and its control
// flips one beside it; sing, its branch points in plane z, where the reference seeds and holds Newton's steps; state, a
// saved state the scene opens instead of an example)
const CUTS = [
  { example: 'Square root and its sheets', cut: 180, sing: [[0, 0]] },
  { example: 'Logarithm of an annulus', cut: 180, sing: [[0, 0]] },
  // (a cut that is not horizontal: the strips' difference along the cut's ray, both lips; a saved state, not an example)
  { example: 'Square root, its cut turned to 60°', state: { steps: [{ type: 'root', params: { n: 2, cut: 60 }, on: true }] }, cut: 60, sing: [[0, 0]] },
];
// (the example names: the CDP kit's exampleNames(); the frames kept once still: grab, test/lib/held_frames.js)
const { grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const PD = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'pixel_diff.js'), 'utf8')), REF = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'sheet_ref.js'), 'utf8'));
const names = exampleNames();
// (the frame kept once the redraw the change asked for has run, the programs are linked (a chain's carried programs link
// in up to a minute or two on a software renderer), the steps view's fix-up of the shapes' meshes is in (__cmwSvFixed())
// and it is still: a mesh frame read before the fix-up lands is the frame without it, which a glide draws in motion, and
// at opacity 1 its seam is not the blend there, #3108)
const keep = async (what, tag) => {
  await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
  const s = await settled({ max: 120000, until: '__cmwSvFixed()' });
  ok(`${what}, with the fix-up in`, await ev('__cmwSvFixed()') === true, s);
  return ok(what, await grab(tag), null);
};
// the exact frame at exactU, then the mesh frame at meshU, compared: {n, max, over, paths}. fault: the induced fault is in the
// page's shaders from the start
// (page code, after a glide frame at GLIDE_U: the band's mask, mask[y * W + x] = 1 within CUT_PX of the cut's image, and
// the seam's, seam[y * W + x] = 1 within SEAM_PX of it, with cv, rc, k, W and H; mark sets the pixels within n px, in x
// and in y, of a point's nearest pixel: those within n px of the image, and some up to about n + 1/2 px off it. The
// image: each lip of the source cut (the ray at c.cut, a hair to either side) mapped by the glide's CPU twin on each
// sheet the frame draws, the chain as it is and its copies, while __cmwEval answers for one; the seam follows it along
// the segments between a lip's consecutive points, every half pixel. A segment over SEAM_JOIN_PX is a stretch of the
// image when the image of its lip midpoint (the geometric mean of its ends' |z|) lies within a quarter of its length of
// the segment's midpoint, and is followed through that point; else the image is torn there and only its ends are marked)
const MASK = (c) => `const cv = document.getElementById('canvasL'), rc = cv.getBoundingClientRect(), k = cv.width / rc.width, W = cv.width, H = cv.height;
    const mask = new Uint8Array(W * H), seam = new Uint8Array(W * H), lips = [], th = ${c.cut} * Math.PI / 180, hi = __cmwSteps().glide.b;
    const lipAt = (e, r) => [r * Math.cos(th + e), r * Math.sin(th + e)];
    for (const e of [1e-9, -1e-9]) for (let q = 0; q < ${LIP_SAMPLES}; q++) lips.push(lipAt(e, Math.pow(10, ${LIP_LOG[0]} + ${LIP_LOG[1] - LIP_LOG[0]} * q / ${LIP_SAMPLES})));
    const dev = (w) => { const p = __cmwW2S('L', w[0], w[1]); return [(p[0] - rc.left) * k, (p[1] - rc.top) * k]; };
    const mark = (A, x, y, n) => { x = Math.round(x); y = Math.round(y); for (let dy = -n; dy <= n; dy++) for (let dx = -n; dx <= n; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H) A[Y * W + X] = 1; } };
    const trace = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let t = 0; t <= L; t += 0.5) mark(seam, a[0] + (b[0] - a[0]) * t / L, a[1] + (b[1] - a[1]) * t / L, ${SEAM_PX}); };
    for (let sh = 0; sh < 8; sh++) {
      const spec = Object.assign({ mode: 1, base: 0, hi, t: ${GLIDE_U} }, sh ? { sheet: sh } : {}), ws = __cmwEval('cpuMap', spec, lips);
      if (!ws) break;
      const P = ws.map((w) => (w ? dev(w) : null)), long = [];
      P.forEach((p, q) => {
        if (!p) return;
        mark(mask, p[0], p[1], ${CUT_PX});
        const nx = q + 1 < P.length && (q + 1) % ${LIP_SAMPLES} !== 0 ? P[q + 1] : null;
        if (!nx) { mark(seam, p[0], p[1], ${SEAM_PX}); return; }
        if (Math.hypot(nx[0] - p[0], nx[1] - p[1]) > ${SEAM_JOIN_PX}) long.push(q); else trace(p, nx);
      });
      // (the long segments' lip midpoints, mapped in one call)
      const mids = long.map((q) => { const e = q < ${LIP_SAMPLES} ? 1e-9 : -1e-9, a = lips[q], b = lips[q + 1]; return lipAt(e, Math.sqrt(Math.hypot(a[0], a[1]) * Math.hypot(b[0], b[1]))); });
      const wm = mids.length ? __cmwEval('cpuMap', spec, mids) || [] : [];
      long.forEach((q, j) => {
        const a = P[q], b = P[q + 1], m = wm[j] ? dev(wm[j]) : null, L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (m && Math.hypot(m[0] - (a[0] + b[0]) / 2, m[1] - (a[1] + b[1]) / 2) <= L / 4) { trace(a, m); trace(m, b); } else { mark(seam, a[0], a[1], ${SEAM_PX}); mark(seam, b[0], b[1], ${SEAM_PX}); }
      });
    }`;
// the steps view opened on scene c: example ex, after the page code pre (run before the chain's programs compile); or c's
// saved state (its programs compile as the page starts, before pre), with the colour plane T = 1
const open = async (c, ex, tag, pre) => {
  if (c.state) await loadView('steps', `${tag}${Date.now()}`, c.state);
  else await go(`http://localhost:${PORT}/test.html?view=steps&ns=${tag}${Date.now()}`);
  await settled({ max: 30000, until: 'typeof __cmwExample === "function" && typeof __cmwSteps === "function"' });
  if (pre) await ev(pre);
  if (c.state) await ev('__cmwSteps({ T: 1 }); 1');
  else await ev(`__cmwExample(${ex}); 1`);
  await settled({ max: 20000 });
};
// (page code, before the chain's programs compile: keeps the fragment stages of the carried programs that read at the
// centroid (dcolorK's) in __carrySrc; with noYield the lip's yield to the strips (LIP_YIELD_AT) left out of every
// program, counted in __yieldOff)
const YIELD_DISCARD = 'abs(lac) < uLipYield.w * lpz) discard;';
const srcWatch = (noYield) => `(() => { const P = WebGL2RenderingContext.prototype, f = P.shaderSource, keep = window.__carrySrc = []; window.__yieldOff = 0; P.shaderSource = function (s, src) { if (${noYield} && src.includes(${JSON.stringify(YIELD_DISCARD)})) { src = src.replace(${JSON.stringify(YIELD_DISCARD)}, 'false) discard;'); window.__yieldOff++; } if (src.includes('dcolorK(')) keep.push(src); return f.call(this, s, src); }; return 1; })()`;
const measure = async (c, ex, { exactU = GLIDE_U, meshU = GLIDE_U, fault = false, alpha = null, noYield = false } = {}) => {
  await open(c, ex, 'regcut', alpha === 1 ? srcWatch(noYield) : fault ? `(() => { const P = WebGL2RenderingContext.prototype, f = P.shaderSource; P.shaderSource = function (s, src) { return f.call(this, s, src.replace('vec2 sa = vP;', 'vec2 sa = vP + ${READ_SHIFT_PX}.0 * dFdx(vP);')); }; return 1; })()` : '');
  await ev(`${alpha != null ? "__cmwSet('alpha', " + alpha + "); " : ''}__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }); __cmwSteps({ scope: 'all', surf: 'plane', park: ${exactU} }); 1`);
  await keep(`${c.example}: the exact frame is drawn`, 'exact');
  const exact = await ev('__cmwSteps().glide.path');
  await ev(`__cmwForceForward(['__svGlide']); __cmwSteps({ park: ${meshU} }); 1`);
  await keep(`${c.example}: the mesh frame is drawn`, 'mesh');
  const mesh = await ev('__cmwSteps().glide.path');
  const r = await ev(`(() => {
    ${MASK(c)}
    const M = window.__heldPx.mesh, E = window.__heldPx.exact;
    let n = 0, over = 0, max = 0, bn = 0, bover = 0, bmax = 0, sn = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = 4 * (y * W + x);
      if (E[i] > ${WHITE} && E[i + 1] > ${WHITE} && E[i + 2] > ${WHITE} && M[i] > ${WHITE} && M[i + 1] > ${WHITE} && M[i + 2] > ${WHITE}) continue;
      const d = Math.max(Math.abs(E[i] - M[i]), Math.abs(E[i + 1] - M[i + 1]), Math.abs(E[i + 2] - M[i + 2]));
      if (mask[y * W + x]) { if (seam[y * W + x]) { sn++; continue; } bn++; bmax = Math.max(bmax, d); if (d > ${TOL}) bover++; continue; }
      n++; max = Math.max(max, d); if (d > ${TOL}) over++;
    }
    const sum = (A, x, y) => { const i = 4 * (y * W + x); return A[i] + A[i + 1] + A[i + 2]; };
    let bright = 0;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      let e = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) e = Math.max(e, sum(E, x + dx, y + dy));
      if (sum(M, x, y) > e + ${BRIGHT_SUM}) bright++;
    }
    const src = window.__carrySrc || [], at = (t, k) => t.indexOf(k), order = src.filter((t) => at(t, 'sa += vPk - vP;') >= 0 && at(t, 'uLipYield.z') > at(t, 'sa += vPk - vP;')).length;
    return { n, max, over: +(over / n).toFixed(4), bright, order: [order, src.length], yieldOff: window.__yieldOff || 0, band: { n: bn, max: bmax, over: +(bover / bn).toFixed(4), seam: +(sn / Math.max(1, bn + sn)).toFixed(4) } };
  })()`);
  r.paths = [exact, mesh];
  return r;
};
// the CPU reference over the band: plane b parked, then the exact frame, the mesh frame and the mesh frame without its
// strips (mesh0) at GLIDE_U, in the Phase style with canvasL's strokes and words left out; REF_PX of the band's pixels off
// the seam (half where the frames are more than TOL apart) and REF_SEAM_PX of the seam's worked out (o: __sheetRef's own
// options over these) and graded: { n, none, graded, over and max (against the exact frame), meshOver (against the mesh
// frame, off the seam: of meshN pixels), copy (the share whose front is on a copy), flipped, apart (the share of the apart
// pixels graded), seam: { px (the seam's pixels), n (those graded: the principal sheet among their fronts), over (the mesh
// frame's share not one side's colour), over0 (mesh0's), max } }
const reference = async (c, ex, runs, { alpha = null, seamOnly = false } = {}) => {
  await open(c, ex, 'regref', `(() => { const p = CanvasRenderingContext2D.prototype; for (const k of ['stroke', 'strokeRect', 'fillText', 'strokeText']) { const g = p[k]; p[k] = function (...a) { if (this.canvas.id !== 'canvasL') return g.apply(this, a); }; } ${PD.SCRIPT} ${REF.SCRIPT} return 1; })()`);
  await ev(`${alpha != null ? "__cmwSet('alpha', " + alpha + "); " : ''}__cmwSet('lines', false); __cmwSet('paths', false); __cmwSet('dc', 'phase'); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }); __cmwSteps({ scope: 'all', surf: 'plane', park: 1 }); 1`);
  await keep(`${c.example}: plane b's parked frame is drawn`, 'base');
  await ev(`__cmwSteps({ park: ${GLIDE_U} }); 1`);
  await keep(`${c.example}: the exact frame is drawn (the reference's)`, 'exact');
  await ev(`__cmwForceForward(['__svGlide']); __cmwSteps({ park: ${GLIDE_U} }); 1`);
  await keep(`${c.example}: the mesh frame is drawn (the reference's)`, 'mesh');
  await ev('__cmwSteps({ strip: 0 }); 1');
  await keep(`${c.example}: the mesh frame without its strips is drawn (the reference's)`, 'mesh0');
  await ev('__cmwSteps({ strip: 1 }); 1');
  return ev(`(() => {
    ${MASK(c)}
    const M = window.__heldPx.mesh, M0 = window.__heldPx.mesh0, E = window.__heldPx.exact, apart = [], near = [], onSeam = [];
    for (let y = 4; y < H - 4; y++) for (let x = 4; x < W - 4; x++) {
      if (!mask[y * W + x]) continue;
      const i = 4 * (y * W + x);
      if (E[i] > ${WHITE} && E[i + 1] > ${WHITE} && E[i + 2] > ${WHITE} && M[i] > ${WHITE} && M[i + 1] > ${WHITE} && M[i + 2] > ${WHITE}) continue;
      if (seam[y * W + x]) { onSeam.push([x, y]); continue; }
      (Math.max(Math.abs(E[i] - M[i]), Math.abs(E[i + 1] - M[i + 1]), Math.abs(E[i + 2] - M[i + 2])) > ${TOL} ? apart : near).push([x, y]);
    }
    const pick = (L, m) => (L.length <= m ? L : Array.from({ length: m }, (_, k) => L[Math.floor(k * L.length / m)]));
    const pa = ${seamOnly ? '[]' : `pick(apart, ${REF_PX / 2})`}, pn = ${seamOnly ? '[]' : `pick(near, ${REF_PX / 2})`}, ps = pick(onSeam, ${REF_SEAM_PX}), s0 = pa.length + pn.length, px = pa.concat(pn, ps);
    const g = __heldAt.exact.g, memo = new Map();   // (the runs share the roots they solve for alike: sheet_ref.js, o.memo)
    return ${JSON.stringify(runs)}.map((o) => {
      const r = __sheetRef(Object.assign({ frame: 'exact', base: 'base', memo, px, cut: ${c.cut}, sing: ${JSON.stringify(c.sing)}, phase: ${REF_PHASE_R}, spec: { mode: 1, base: 0, hi: g.b, t: g.u } }, o, o.t != null ? { spec: { mode: 1, base: 0, hi: g.b, t: o.t } } : {}));
      let graded = 0, over = 0, max = 0, meshOver = 0, meshN = 0, gApart = 0, apart0 = 0;
      // (graded: the pixels whose front point is the chain's as it is, the principal sheet's; a copy's, or a blend of both
      // across the cut, are graded mesh against exact, measure's band, #2895)
      r.sheet.forEach((sh, p) => { if (sh === 0 && p < pa.length) apart0++; });
      const off = (col, F, i) => Math.max(...[0, 1, 2].map((ch) => Math.abs(col[ch] - F[i + ch])));
      r.col.forEach((col, p) => { if (!col || r.sheet[p] !== 0) return; const i = 4 * (px[p][1] * W + px[p][0]), d = off(col, E, i), onSeam = seam[px[p][1] * W + px[p][0]]; graded++; if (p < pa.length) gApart++; max = Math.max(max, d); if (d > (onSeam ? ${SEAM_TOL} : ${TOL})) over++; if (!onSeam) { meshN++; if (off(col, M, i) > ${TOL}) meshOver++; } });
      const share = (m) => +(m / Math.max(1, graded)).toFixed(4);
      // (the seam's pixels with the principal sheet's points among their samples' fronts (decision (a): where only copies
      // are, the reference follows the meshes' order of copies, not the exact pass's, #2895) and a front at every sample:
      // the mesh frame and the one without its strips against the mean of the pixel's samples, each side by its cover,
      // where the exact frame is that mean too (unverified: where it is not, the copies' order, #2895))
      let seamN = 0, seamOver = 0, seamOver0 = 0, seamMax = 0, seamOverE = 0, seamMaxE = 0;
      for (let p = s0; p < px.length; p++) {
        const col = r.col[p];
        if (!col || !r.sides[p] || !r.on[p].includes(0)) continue;
        const i = 4 * (px[p][1] * W + px[p][0]), d = off(col, M, i), dE = off(col, E, i);
        seamMaxE = Math.max(seamMaxE, dE);
        if (dE > ${SEAM_TOL}) { seamOverE++; continue; }
        seamN++; seamMax = Math.max(seamMax, d);
        if (d > ${SEAM_TOL}) seamOver++; if (off(col, M0, i) > ${SEAM_TOL}) seamOver0++;
      }
      return { n: r.n, sheets: r.sheets, none: +(r.none / r.n).toFixed(4), copy: +(Object.keys(r.front).filter((sh) => +sh > 0).reduce((t, sh) => t + r.front[sh], 0) / r.n).toFixed(4), flipped: r.flipped, cover: r.cover, alike: r.alike, off: r.off, line: r.line, graded, apart: +(gApart / Math.max(1, apart0)).toFixed(4), apart0, over: share(over), max: Math.round(max), meshOver: +(meshOver / Math.max(1, meshN)).toFixed(4), meshN, band: [apart.length, near.length], seam: { px: onSeam.length, n: seamN, over: +(seamOver / Math.max(1, seamN)).toFixed(4), max: Math.round(seamMax), over0: +(seamOver0 / Math.max(1, seamN)).toFixed(4), unverified: seamOverE, maxE: Math.round(seamMaxE) } };
    });
  })()`, 600000);
};
for (const c of CUTS) {
  const ex = c.state ? -1 : names.indexOf(c.example);
  ok(`${c.example}: the example is found`, !!c.state || ex >= 0, names.length);
  if (!c.state && ex < 0) continue;
  const r = await measure(c, ex);
  info[c.example] = r;
  ok(`${c.example}: the two frames are the inverse pass's and the carried mesh's`, r.paths[0] === 'inverse' && r.paths[1] === 'mesh', r);
  ok(`${c.example}: the carried mesh's frame is the exact picture, at most ${FRAC * 100} % of the pixels more than ${TOL} levels off`, r.n > MIN_PIXELS && r.over <= FRAC, r);
  ok(`${c.example}: the band of ${CUT_PX} px around the cut's image, its seam (${SEAM_PX} px, at most ${SEAM_MAX * 100} % of the band) left out: the carried mesh's frame is the exact picture, at most ${FRAC * 100} % of its pixels more than ${TOL} levels off`, r.band.n > 0 && r.band.seam <= SEAM_MAX && r.band.over <= FRAC, r.band);
  const r1 = await measure(c, ex, { alpha: 1 });
  info[`${c.example} (opacity 1)`] = r1;
  ok(`${c.example} at opacity 1: the carried mesh's frame is the exact picture, at most ${FRAC * 100} % of the pixels more than ${TOL} levels off`, r1.paths[1] === 'mesh' && r1.n > MIN_PIXELS && r1.over <= FRAC, r1);
  ok(`${c.example} at opacity 1: the band of ${CUT_PX} px around the cut's image, its seam left out: the carried mesh's frame is the exact picture, at most ${FRAC * 100} % of its pixels more than ${TOL} levels off`, r1.band.seam <= SEAM_MAX && r1.band.over <= FRAC, r1);
  // (the lip's yield to the strips (LIP_YIELD_AT) reads sa after the centre read: a pixel whose centre is inside its triangle
  // yields by its centre, as the strips' cover; a saved state's programs compile before the watch)
  if (!c.state) ok(`${c.example} at opacity 1: every carried program that reads at the centroid moves sa to the centre (sa += vPk - vP) before the lip's yield reads it`, r1.order[1] > 0 && r1.order[0] === r1.order[1], r1.order);
  ok(`${c.example} at opacity 1: at most ${BRIGHT_MAX} pixels of the mesh frame brighter than every pixel about them in the exact frame, by more than ${BRIGHT_SUM} levels`, r1.bright <= BRIGHT_MAX, r1);
  // (and with the lip's yield left out, so that the pixels by the lip are the meshes' own: the footprints' guard)
  if (!c.state) {
    const rY = await measure(c, ex, { alpha: 1, noYield: true });
    info[`${c.example} (opacity 1, the lip's yield left out)`] = { over: rY.over, bright: rY.bright, yieldOff: rY.yieldOff };
    ok(`${c.example} at opacity 1, the lip's yield to the strips left out: at most ${BRIGHT_MAX} pixels of the mesh frame brighter than every pixel about them in the exact frame, by more than ${BRIGHT_SUM} levels`, rY.yieldOff > 0 && rY.bright <= BRIGHT_MAX, rY);
  }
  const wrongU = await measure(c, ex, { exactU: WRONG_U });
  info[`${c.example} (control: the exact picture at u = ${WRONG_U})`] = wrongU;
  ok(`${c.example} (control): the mesh frame against the exact picture at u = ${WRONG_U}: more than ${CONTROL_MIN_FRAC * 100} % of the pixels over ${TOL} levels`, wrongU.over > CONTROL_MIN_FRAC, wrongU);
  // (the read's fault is in the shaders from the start: a saved state's programs compile before it could be, so its scene
  // has no such control)
  if (!c.state) {
    const faulty = await measure(c, ex, { fault: true });
    info[`${c.example} (control: the read ${READ_SHIFT_PX} px off)`] = faulty;
    ok(`${c.example} (control): with the fill's read ${READ_SHIFT_PX} px off, more than ${CONTROL_MIN_FRAC * 100} % of the pixels over ${TOL} levels`, faulty.over > CONTROL_MIN_FRAC, faulty);
  }
  const [ref, alone, wrong, lip] = await reference(c, ex, [{}, { sheets: 1 }, { t: WRONG_U }, { flip: true }]);
  info[`${c.example} (the CPU reference)`] = { ref, alone, wrong, lip };
  ok(`${c.example}: the CPU reference finds the front point on some sheet at all but ${REF_NONE * 100} % of the band's pixels, on a copy at more than ${REF_COPY * 100} %`, ref.sheets > 1 && ref.none <= REF_NONE && ref.copy > REF_COPY, ref);
  ok(`${c.example}: the CPU reference's colour is the exact frame's on the band, at most ${FRAC * 100} % of the pixels graded more than ${TOL} levels off, with at least ${REF_APART * 100} % of the pixels where the two frames are apart graded`, ref.graded >= REF_MIN_N && ref.over <= FRAC && (ref.apart0 === 0 || ref.apart >= REF_APART), ref);
  ok(`${c.example}: the band of ${CUT_PX} px around the cut's image, its seam left out: the carried mesh's frame is the CPU reference's, at most ${FRAC * 100} % of the pixels graded more than ${TOL} levels off`, ref.meshN >= REF_MESH_MIN && ref.meshOver <= FRAC, ref);
  ok(`${c.example}: the seam (${SEAM_PX} px about the cut's image): the carried mesh's frame is the exact blend there, within ${SEAM_TOL} levels of the mean of the CPU reference's samples of the pixel (each side by its cover), at all but ${FRAC * 100} % of the seam's pixels graded`, ref.seam.n >= REF_SEAM_MIN && ref.seam.over <= FRAC, ref.seam);
  ok(`${c.example} (control): without the strips (__cmwSteps({ strip: 0 })) the seam fails that grade, more than ${FRAC * 100} % of its pixels graded off the blend`, ref.seam.over0 > FRAC, ref.seam);
  // (at opacity 1 the reference's seam on all three, REF_SEAM_PX pixels; its band on the square root alone: REF_A1_PX's)
  const whole = c === CUTS[0], [ref1] = await reference(c, ex, [{}], { alpha: 1, seamOnly: !whole });
  info[`${c.example} (the CPU reference, opacity 1)`] = ref1;
  if (whole) ok(`${c.example} at opacity 1: the band, its seam left out: the carried mesh's frame is the CPU reference's, at most ${REF_A1_PX} of the pixels graded more than ${TOL} levels off`, ref1.meshN >= REF_MESH_MIN && Math.round(ref1.meshOver * ref1.meshN) <= REF_A1_PX, ref1);
  ok(`${c.example} at opacity 1: the seam: the carried mesh's frame is the exact blend there, at all but ${REF_A1_PX} of the seam's pixels graded`, ref1.seam.n >= REF_SEAM_MIN && Math.round(ref1.seam.over * ref1.seam.n) <= REF_A1_PX, ref1.seam);
  ok(`${c.example} at opacity 1 (control): without the strips the seam fails that grade, more than ${REF_A1_PX} of its pixels graded off the blend`, Math.round(ref1.seam.over0 * ref1.seam.n) > REF_A1_PX, ref1.seam);
  // (the layered path at the opacities below 1: the frame and its band graded as at the examples' opacity; the seam is not
  // graded again, as the farthest layer composites opaque and the seam row above reads the same frame at every opacity)
  for (const a of LAYER_ALPHAS) {
    const rl = await measure(c, ex, { alpha: a }), layers = await ev('GLR.carryLayerState().n'), alpha = await ev('__cmwKeys().alpha');
    info[`${c.example} (opacity ${a})`] = Object.assign({ layers, alpha }, rl);
    ok(`${c.example} at opacity ${a}: the opacity is ${a} and the meshes draw into the carried layers`, alpha === a && layers > 0, { alpha, layers });
    ok(`${c.example} at opacity ${a}: the carried mesh's frame is the exact picture, at most ${FRAC * 100} % of the pixels more than ${TOL} levels off`, rl.paths[1] === 'mesh' && rl.n > MIN_PIXELS && rl.over <= FRAC, rl);
    ok(`${c.example} at opacity ${a}: the band of ${CUT_PX} px around the cut's image, its seam left out: the carried mesh's frame is the exact picture, at most ${FRAC * 100} % of its pixels more than ${TOL} levels off`, rl.band.n > 0 && rl.band.seam <= SEAM_MAX && rl.band.over <= FRAC, rl.band);
  }
  ok(`${c.example} (control): the CPU reference on the principal sheet alone finds no point at more than ${CONTROL_NONE * 100} % of the band's pixels`, alone.none > CONTROL_NONE, alone);
  ok(`${c.example} (control): the CPU reference at u = ${WRONG_U} puts more than ${CONTROL_MIN_FRAC * 100} % of the band's pixels graded over ${TOL} levels`, wrong.over > CONTROL_MIN_FRAC, wrong);
  ok(`${c.example} (control): the CPU reference that reads each point next to the cut on its other lip puts more than ${CONTROL_MIN_FRAC * 100} % of the band's pixels graded over ${TOL} levels`, lip.flipped > 0 && lip.over > CONTROL_MIN_FRAC, lip);
}
// The logarithm zoomed: LOG_ZOOM times about w = LOG_AT on the cut's image, where the points the view shows lie past
// clipWin (the preimage grids hold them, #2949) and a copy's strip on a lip that borders only copies would show the copy
// in front wherever the principal sheet leaves a hole: each frame read once its grids are built and the fix-up landed;
// the strips make at most FRAC of the frame more than TOL further from the exact frame than the frame without them, and
// no more of it over TOL in all (measured 0 and 1 893 against 4 765 of 563 072). The control, drawn without the
// preimage grids (__cmwSteps({ preGrids: false })): there only the whole plane's coarse cells reach those points and
// leave holes in the principal sheet (#2907's), the copies behind shown; with the fix-up's midpoint test alone
// (__cmwSteps({ fixPx: 0 }), the cells left coarse as the control needs: the view's tolerance refines them), the strips
// on every lip of every sheet (__cmwSteps({ strip: 2 })) make more than CONTROL_MIN_FRAC of the frame more than TOL
// further off than the frame without strips (bands along the copies' lips); with the page's own fix-up, the strips on
// the principal's lips alone make no more than FRAC
const LOG_ZOOM = 20, LOG_AT = [-1, 0];
// the view zoomed z times about the point at of plane L, by wheel turns there (whose deltaY zooms by exp(-0.0016 deltaY),
// 14-interaction.js's wheel), once clipWin is settled; returns the scale it started from
const zoomAbout = async (at, z) => {
  const s0 = (await evJson('JSON.stringify(__cmwSteps().win)'))[2];
  for (let k = 0; k < 8; k++) {
    const left = z * s0 / (await evJson('JSON.stringify(__cmwSteps().win)'))[2];
    if (left < 1.01) break;
    const p = await evJson(`JSON.stringify(__cmwW2S('L', ${at[0]}, ${at[1]}))`);
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p[0], y: p[1] });
    await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: p[0], y: p[1], deltaX: 0, deltaY: -Math.log(Math.min(left, 4)) / 0.0016 });
    await settled({ max: 20000 });
  }
  await settled({ max: 30000, until: '!__cmwClipWin().pending' });
  return s0;
};
{
  const c = CUTS.find((x) => x.example === 'Logarithm of an annulus'), ex = names.indexOf(c.example);
  await open(c, ex, 'regzoom');
  await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }); __cmwSteps({ scope: 'all', surf: 'plane', park: ${GLIDE_U} }); 1`);
  await settled({ max: 120000 });
  const s0 = await zoomAbout(LOG_AT, LOG_ZOOM);
  // (a frame read once its preimage grids are built and the tiling's fix-up landed)
  const ready = () => settled({ max: 120000, until: '__cmwSteps().ready.ready && __cmwSvFixed()' });
  await ev(`__cmwForceForward([]); __cmwSteps({ park: ${GLIDE_U} }); 1`);
  await ready();
  await keep(`${c.example} ×${LOG_ZOOM}: the exact frame is drawn`, 'zexact');
  await ev(`__cmwForceForward(['__svGlide']); __cmwSteps({ park: ${GLIDE_U} }); 1`);
  await ready();
  await keep(`${c.example} ×${LOG_ZOOM}: the mesh frame is drawn`, 'zmesh');
  const fineStrips = await evJson('JSON.stringify(__cmwStripFrame())');
  for (const [tag, strip] of [['zmesh0', 0], ['zmeshAll', 2]]) {
    await ev(`__cmwSteps({ strip: ${strip} }); 1`);
    await ready();
    await keep(`${c.example} ×${LOG_ZOOM}: the mesh frame (strip: ${strip}) is drawn`, tag);
  }
  // (the frames without the preimage grids: the page's own, then the control's with the fix-up's midpoint test alone
  // (__cmwSteps({ fixPx: 0 })), whose coarse cells the strips on every lip make worse, as the control needs; the page's
  // settings back whatever happens)
  let coarseStrips = null;
  try {
    await ev('__cmwSteps({ preGrids: false }); 1');
    for (const [tag, strip, px] of [['zcoarse0', 0, null], ['zcoarse', 1, null], ['zcoarseAll', 2, null], ['zcoarseMid0', 0, 0], ['zcoarseMidAll', 2, 0]]) {
      await ev(`__cmwSteps({ strip: ${strip}, fixPx: ${px} }); 1`);
      await ready();
      await keep(`${c.example} ×${LOG_ZOOM}: the mesh frame without the preimage grids (strip: ${strip}, fixPx: ${px}) is drawn`, tag);
      if (tag === 'zcoarse') coarseStrips = await evJson('JSON.stringify(__cmwStripFrame())');
    }
  } finally { await ev('__cmwSteps({ preGrids: true, strip: 1, fixPx: null }); 1'); }
  const z = await evJson(`JSON.stringify((() => {
    const H = window.__heldPx, E = H.zexact, off = (A, i) => Math.max(Math.abs(E[i] - A[i]), Math.abs(E[i + 1] - A[i + 1]), Math.abs(E[i + 2] - A[i + 2]));
    const worse = (A, N) => { let n = 0; for (let i = 0; i < E.length; i += 4) if (off(A, i) > off(N, i) + ${TOL}) n++; return n; };
    const over = (A) => { let n = 0; for (let i = 0; i < E.length; i += 4) if (off(A, i) > ${TOL}) n++; return n; };
    const n = E.length / 4;
    return { n, win: __cmwSteps().win, path: __cmwSteps().glide.path, worse: +(worse(H.zmesh, H.zmesh0) / n).toFixed(5), worseAll: +(worse(H.zmeshAll, H.zmesh0) / n).toFixed(5), over: over(H.zmesh), over0: over(H.zmesh0), overAll: over(H.zmeshAll),
      coarseWorse: +(worse(H.zcoarse, H.zcoarse0) / n).toFixed(5), coarseWorseAll: +(worse(H.zcoarseAll, H.zcoarse0) / n).toFixed(5), coarseOver0: over(H.zcoarse0),
      midWorseAll: +(worse(H.zcoarseMidAll, H.zcoarseMid0) / n).toFixed(5), midOver0: over(H.zcoarseMid0) };
  })())`);
  info[`${c.example} ×${LOG_ZOOM}`] = z;
  ok(`${c.example} ×${LOG_ZOOM} about w = ${LOG_AT[0]}: the strips make at most ${FRAC * 100} % of the mesh frame more than ${TOL} levels further from the exact frame than the frame without them, and no more of it over ${TOL} levels in all`, z.path === 'mesh' && z.win[2] >= LOG_ZOOM * s0 * 0.99 && z.worse <= FRAC && z.over <= z.over0, z);
  ok(`${c.example} ×${LOG_ZOOM} without the preimage grids: the strips on the principal's lips make at most ${FRAC * 100} % of the frame more than ${TOL} levels further from the exact frame than the frame without strips`, z.coarseWorse <= FRAC, z);
  // (the copies' strips along the lips that border copies are drawn in the frame that is not coarse and left out of the coarse one: the strips'
  // gate, svStripFine, is the frame's fix-up in and no preimage grid asked of the idle job)
  info[`${c.example} ×${LOG_ZOOM} (the copies' lips, fine and coarse)`] = { fineStrips, coarseStrips };
  ok(`${c.example} ×${LOG_ZOOM}: the copies' strips along the lips that border copies are drawn in the frame with its preimage grids and left out of the frame without them`, !!fineStrips && !!coarseStrips && fineStrips.fine === true && fineStrips.copyLips > 0 && coarseStrips.fine === false && coarseStrips.copyLips === 0, { fineStrips, coarseStrips });
  ok(`${c.example} ×${LOG_ZOOM} (control): without the preimage grids, with the fix-up's midpoint test alone, strips on every lip of every sheet (__cmwSteps({ strip: 2 })) make more than ${CONTROL_MIN_FRAC * 100} % of it`, z.midWorseAll > CONTROL_MIN_FRAC, z);
}
// The logarithm at opacity 1, RING_ZOOM times about w = 0, where the base triangles are small on screen and their edges
// cross the rings' edges often: within RING_R px of w = 0, at most RING_MAX pixels of the mesh frame more than TOL off
// the exact frame. A pixel past an edge, a base triangle's too, moves its centroid read to the centre
// (CARRY_CENTRE_FS). Measured 0 of 11 287 pixels; with the read kept at the centroid past every base triangle's edge, 76
const RING_ZOOM = 4, RING_R = 60, RING_MAX = 10;
{
  const c = CUTS.find((x) => x.example === 'Logarithm of an annulus'), ex = names.indexOf(c.example);
  await open(c, ex, 'regring');
  await ev(`__cmwSet('alpha', 1); __cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }); __cmwSteps({ scope: 'all', surf: 'plane', park: ${GLIDE_U} }); 1`);
  await settled({ max: 120000 });
  await zoomAbout([0, 0], RING_ZOOM);
  await ev(`__cmwForceForward([]); __cmwSteps({ park: ${GLIDE_U} }); 1`);
  await keep(`${c.example} ×${RING_ZOOM} at opacity 1: the exact frame is drawn`, 'rexact');
  const exactPath = await ev('__cmwSteps().glide.path');
  await ev(`__cmwForceForward(['__svGlide']); __cmwSteps({ park: ${GLIDE_U} }); 1`);
  await keep(`${c.example} ×${RING_ZOOM} at opacity 1: the mesh frame is drawn`, 'rmesh');
  const g = await evJson(`JSON.stringify((() => {
    const cv = document.getElementById('canvasL'), rc = cv.getBoundingClientRect(), k = cv.width / rc.width, W = cv.width, H = cv.height;
    const E = __heldPx.rexact, M = __heldPx.rmesh, p = __cmwW2S('L', 0, 0), cx = (p[0] - rc.left) * k, cy = (p[1] - rc.top) * k, R = ${RING_R} * k;
    let n = 0, over = 0;
    for (let y = Math.max(0, Math.floor(cy - R)); y < Math.min(H, Math.ceil(cy + R)); y++) for (let x = Math.max(0, Math.floor(cx - R)); x < Math.min(W, Math.ceil(cx + R)); x++) {
      if (Math.hypot(x - cx, y - cy) > R) continue;
      const i = 4 * (y * W + x); n++;
      if (Math.max(Math.abs(E[i] - M[i]), Math.abs(E[i + 1] - M[i + 1]), Math.abs(E[i + 2] - M[i + 2])) > ${TOL}) over++;
    }
    return { n, over, path: __cmwSteps().glide.path, win: __cmwSteps().win };
  })())`);
  g.exactPath = exactPath;
  info[`${c.example} ×${RING_ZOOM} about w = 0, opacity 1`] = g;
  ok(`${c.example} ×${RING_ZOOM} about w = 0 at opacity 1: within ${RING_R} px of w = 0, at most ${RING_MAX} pixels of the mesh frame more than ${TOL} levels off the exact frame`, g.exactPath === 'inverse' && g.path === 'mesh' && g.n > 0 && g.over <= RING_MAX, g);
}
// At opacity 1 the strips blend into the frame itself (__cmwSet('alpha', 1): no layers), by their cover, and leave the
// blend as they found it, the frame's premultiplied over (ONE, ONE_MINUS_SRC_ALPHA), for the draws after them (#2916).
// The frame's calls are watched on GLR.gl: at the first draw or blendFunc of another program after a strip's draws, the
// blend is that over (read before the call, whether blending is on or not).
{
  const c = CUTS[0], ex = names.indexOf(c.example);
  await open(c, ex, 'regblend');
  await ev(`__cmwSet('alpha', 1); __cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }); __cmwSteps({ scope: 'all', surf: 'plane', park: ${GLIDE_U} }); 1`);
  await settled({ max: 120000 });
  await ev(`(() => {
    const gl = GLR.gl, isStrip = new WeakMap(), w = window.__blendWatch = { strips: 0, aa: 0, after: 0, left: [] };
    let since = false;
    const strip = () => { const p = gl.getParameter(gl.CURRENT_PROGRAM); if (!p) return false; if (!isStrip.has(p)) isStrip.set(p, gl.getUniformLocation(p, 'uStripSide') !== null); return isStrip.get(p); };
    const next = () => {
      if (!since) return;
      since = false; w.after++;
      const b = [gl.BLEND_SRC_RGB, gl.BLEND_DST_RGB, gl.BLEND_SRC_ALPHA, gl.BLEND_DST_ALPHA].map((e) => gl.getParameter(e));
      if (b[0] !== gl.ONE || b[1] !== gl.ONE_MINUS_SRC_ALPHA || b[2] !== gl.ONE || b[3] !== gl.ONE_MINUS_SRC_ALPHA) w.left.push(b);
    };
    const drawn = () => { if (!strip()) return next(); w.strips++; if (gl.isEnabled(gl.BLEND)) w.aa++; since = true; };
    for (const f of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) { const g = gl[f]; if (g) gl[f] = function (...a) { drawn(); return g.apply(this, a); }; }
    for (const f of ['blendFunc', 'blendFuncSeparate']) { const g = gl[f]; gl[f] = function (...a) { if (!strip()) next(); return g.apply(this, a); }; }
    return 1;
  })()`);
  await ev(`__cmwForceForward(['__svGlide']); __cmwSteps({ park: ${GLIDE_U} }); 1`);
  await keep(`${c.example} at opacity 1: the mesh frame is drawn`, 'ablend');
  const g = await evJson(`JSON.stringify(Object.assign({ path: __cmwSteps().glide.path }, window.__blendWatch))`);
  info[`${c.example} at opacity 1 (the blend after the strips)`] = g;
  ok(`${c.example} at opacity 1: the carried meshes' frame draws strips blended by their cover, and after each run of them the blend is the frame's premultiplied over (ONE, ONE_MINUS_SRC_ALPHA)`, g.path === 'mesh' && g.aa > 0 && g.after > 0 && g.left.length === 0, g);
}
// The meshes' yield to the strips (LIP_YIELD_AT) is read at the pixel's centre, where the strips read their cover (#2984): in the
// centroid programs (sa the covered samples' centroid, vPk the centre's) its distance and its step a pixel come from vPk, in the
// centre programs from sa; its lip from the triangle's side (vLipS, the vertex stage's) in the region programs, and from sa in
// regionPK, whose vertex stage has no triangle
const YIELD_AT = { regionKP: 'vPk', regionKSP: 'vPk', regionKSclipP: 'vPk', regionKCP: 'vPk', regionKNP: 'sa', regionPK: 'sa' };
const YIELD_LIP = { regionKP: 'vLipS', regionKSP: 'vLipS', regionKSclipP: 'vLipS', regionKCP: 'vLipS', regionKNP: 'vLipS', regionPK: 'sa' };
const yieldAt = await evJson(`JSON.stringify(Object.fromEntries(Object.keys(${JSON.stringify(YIELD_AT)}).map((n) => { const fs = (GLR._src.programSources(n) || [])[1] || ''; const m = /vec2 lzx = dFdx\\((\\w+)\\)[^]*?float lal = dot\\((\\w+), [^]*?lac = uLipYield\\.x \\* (\\w+)\\.y[^]*?lsd = (?:uLipYield\\.x \\* (\\w+)\\.y|(vLipS))/.exec(fs); return [n, m ? m.slice(1, 4).concat(m[4] || m[5]).join(' ') : null]; })))`);
info['the meshes\' yield reads (step, along, across, lip)'] = yieldAt;
ok('the carried meshes\' yield to the strips reads its distance and its step a pixel at the pixel\'s centre, as the strips read their cover (vPk in the centroid programs, sa in the others), and its lip from the triangle\'s side (sa where the program has no triangle)', Object.entries(YIELD_AT).every(([n, p]) => yieldAt[n] === `${p} ${p} ${p} ${YIELD_LIP[n]}`), yieldAt);
// The square root then 1.2 z at opacity 1, colour from plane 1 (the root's w), the thread parked at BRANCH_X on the glide into
// plane 2, at the source scales BRANCH_SCALES (#3059): by the branch point, within BRANCH_R px of its image (w = 0), the carried
// meshes' frame with the tiling's fix-up is no further off the exact frame than the frame without it, which is what a glide
// draws in motion (__cmwSteps({ fix: false })): at most BRANCH_MARGIN more pixels more than BRANCH_TOL levels off, and at most
// BRANCH_MARGIN_HI more more than BRANCH_TOL_HI. Each frame is read once the programs are linked and the fix-up in, still
// (__cmwSteps().ready.ready, and __cmwSvFixed() for the frame with the fix-up). A piece of the fix-up still failing its test at
// the last depth is kept as a coarse piece where no strips cover the cut's lips (svStripOn false), as the cell was; were it
// left out, its triangle skipped, the area would show paper by the image of w = 0 and along the cut's. Measured, with the
// fix-up and without it: over 40 levels 17 and 16 pixels at scale 80, 52 and 61 at 120; over 80 levels 0 and 0, and 0 and 1;
// BRANCH_MARGIN and BRANCH_MARGIN_HI allow 5 and 2 pixels over the frame without it. The two frames are checked drawn with the
// fix-up on and off (__cmwSteps().fix) and not the same frame
const BRANCH_X = 1.4, BRANCH_R = 80, BRANCH_TOL = 40, BRANCH_TOL_HI = 80, BRANCH_MARGIN = 5, BRANCH_MARGIN_HI = 2, BRANCH_SCALES = [80, 120];
// the pixels within R css px of the screen point of w = at in plane L, and those of them more than tol levels apart (largest
// channel) in the held frames e and m: { n, over, path (the glide's now), fix (whether the page draws the fix-up) }
const offNear = (e, m, at, R, tol) => evJson(`JSON.stringify((() => {
    const cv = document.getElementById('canvasL'), rc = cv.getBoundingClientRect(), k = cv.width / rc.width, W = cv.width, H = cv.height;
    const E = __heldPx[${JSON.stringify(e)}], M = __heldPx[${JSON.stringify(m)}], p = __cmwW2S('L', ${at[0]}, ${at[1]}), cx = (p[0] - rc.left) * k, cy = (p[1] - rc.top) * k, R = ${R} * k;
    let n = 0, over = 0;
    for (let y = Math.max(0, Math.floor(cy - R)); y < Math.min(H, Math.ceil(cy + R)); y++) for (let x = Math.max(0, Math.floor(cx - R)); x < Math.min(W, Math.ceil(cx + R)); x++) {
      if (Math.hypot(x - cx, y - cy) > R) continue;
      const i = 4 * (y * W + x); n++;
      if (Math.max(Math.abs(E[i] - M[i]), Math.abs(E[i + 1] - M[i + 1]), Math.abs(E[i + 2] - M[i + 2])) > ${tol}) over++;
    }
    return { n, over, path: __cmwSteps().glide.path, fix: __cmwSteps().fix };
  })())`);
// (a frame kept once the programs are linked, the fix-up in where fixed, and it is still. The fix-up's being in is job state, which
// svFixDone() also reports when none is asked yet: the frame read is the one drawn with it in once the strip frame's last draw
// found it in (__cmwStripFrame().fixedAtDraw), and until then the last drawn frame may be the one without it)
const READY_MS = 120000;
const keepReady = async (what, tag, fixed) => {
  const until = `__cmwSteps().ready.ready${fixed ? ' && __cmwSvFixed() && __cmwStripFrame().fixedAtDraw' : ''}`;
  await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');   // (the redraw the change asked for has run)
  const w = await settled({ max: READY_MS, until: `${until} && GLR.pendingLinks === 0 && !GLR.frameStatus().pending` });
  ok(`${what}: the page is ready within ${READY_MS / 1000} s`, w.ok, w.ok ? undefined : { w, strip: await ev('JSON.stringify(__cmwStripFrame())') });
  return ok(what, await grab(tag), null);
};
for (const scale of BRANCH_SCALES) {
  const c = { example: `Square root then 1.2 z, scale ${scale}`, state: { steps: [{ type: 'root', params: { n: 2, cut: 180 }, on: true }, { type: 'mul', params: { c: '1.2' }, on: true }], srcView: { cx: 0, cy: 0, s: scale } } };
  await open(c, -1, 'regbranch');
  await ev(`__cmwSet('alpha', 1); __cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }); __cmwSteps({ scope: 'all', surf: 'plane', park: ${BRANCH_X} }); 1`);
  await keepReady(`${c.example}: the exact frame is drawn`, 'bexact', false);
  const exactPath = await ev('__cmwSteps().glide.path');
  await ev(`__cmwForceForward(['__svGlide']); __cmwSteps({ park: ${BRANCH_X} }); 1`);
  await keepReady(`${c.example}: the mesh frame with the fix-up is drawn`, 'bfix', true);
  const withFix = await offNear('bexact', 'bfix', [0, 0], BRANCH_R, BRANCH_TOL), withFixHi = await offNear('bexact', 'bfix', [0, 0], BRANCH_R, BRANCH_TOL_HI);
  await ev('__cmwSteps({ fix: false }); 1');
  await keepReady(`${c.example}: the mesh frame without the fix-up is drawn`, 'bplain', false);
  const plain = await offNear('bexact', 'bplain', [0, 0], BRANCH_R, BRANCH_TOL), plainHi = await offNear('bexact', 'bplain', [0, 0], BRANCH_R, BRANCH_TOL_HI);
  const differ = await offNear('bfix', 'bplain', [0, 0], BRANCH_R, 0);
  const g = { exactPath, withFix: [withFix.over, withFixHi.over, withFix.path, withFix.fix], plain: [plain.over, plainHi.over, plain.path, plain.fix], differ: differ.over, n: plain.n };
  info[`${c.example} by the branch point, opacity 1`] = g;
  // (the two frames are drawn with the fix-up on and off, and they are not the same frame)
  const sound = exactPath === 'inverse' && withFix.path === 'mesh' && plain.path === 'mesh' && plain.n > 0 && withFix.fix === true && plain.fix === false && differ.over > 0;
  ok(`${c.example} at opacity 1, on the glide into plane 2: within ${BRANCH_R} px of the branch point's image, the mesh frame with the fix-up has at most ${BRANCH_MARGIN} more pixels more than ${BRANCH_TOL} levels off the exact frame than the frame without it`, sound && withFix.over <= plain.over + BRANCH_MARGIN, g);
  ok(`${c.example} at opacity 1, on the glide into plane 2: within ${BRANCH_R} px of the branch point's image, the mesh frame with the fix-up has at most ${BRANCH_MARGIN_HI} more pixels more than ${BRANCH_TOL_HI} levels off the exact frame than the frame without it`, sound && withFixHi.over <= plainHi.over + BRANCH_MARGIN_HI, g);
}
return { pass: fails.length === 0, fails, info };
