// The regions of later planes at rest on a plane that plane 0 reaches only in part (a root's sector, a logarithm's strip),
// Inside regions (#3734): a glide frame Inside draws the principal sheet's image alone, so the layer of a later plane's
// region (its band and tint) lies where plane 0 reaches; at rest that layer is the inverse pass's as the glide into the
// plane draws it at its end (svRestPullLayer), so the rest frame is the one both glides beside it come to. The scenes,
// a disc on plane 2, Inside regions on the Plane, the steps view at rest on plane 1 and the thread held beside it:
// - ∛z then exp, the disc 1 + 0.5i, r 0.4 (the issue's cbexpin): most of log(disc) lies past the sector's ray at 60°;
// - √z then exp, the same disc; ∛z then sin, the disc 0.5 + 0.3i, r 0.4;
// - log z then z², the disc −9.8, r 2: its two square roots near ±3.13i cross the strip's edges, Im w = ±π.
// Rows, at dpr 1 and 3:
// - both sides: the frames at x 0.99, 0.998, 1 (at rest), 1.002 and 1.01, each pair's difference the share of the pixels
//   more than DIFF_TOL apart (held_frames' compare): leaving, rest -> 1.002 differs no more than 1.002 -> 1.01, and
//   arriving, 0.998 -> rest no more than 0.99 -> 0.998, each a glide's step of 4 times the u, so a pop at rest fails
//   (leaving, not on ∛z then sin: LEAVE_OUT); and the same pairs over the pixels more than MARGIN px past the reach
//   alone, where the glide draws no region, each pixel apart when a channel differs by more than OUT_TOL (a pop of the
//   band past the reach is a few hundred pixels, below a glide step's change over the whole pane);
// - the layer at rest is the inverse pass's (__cmwSteps().restLayer.path 'staged': its draw answered 'drawn', the shape
//   records packed with the later planes' regions), and a redraw at rest keeps it, with no switch;
// - truth, at rest: a pixel more than MARGIN px past the reach (the sector's sides, the strip's edges) and within BAND px
//   of the region's boundary (its level in the disc through f's derivative, f(w) the step into plane 2) is no band ink
//   (at most INK_OUT of them), and the band's outer ring, within the reach, is inked (at least INK_IN of its pixels);
// - guards, frames at rest to the byte against the same frame under __cmwSteps({ restStaged: false }) (drawPreimage's
//   layer on every plane): Everywhere on the first scene, and z² then exp Inside (a chain plane 0 reaches whole);
// - cost, ∛z then exp at dpr 1, on llvmpipe or a renderer that gives no name (recorded elsewhere, info.cost), judged
//   where the 1-min load is under LOAD_MAX (ci/perf_busy.js's defaultLoadMax) at the rounds' start (after waiting up to
//   QUIET_MS for it, quietWait) and at every sample to their end (sectionLoad); else the two cost rows are noCheck with
//   their readings. COST_ROUNDS rounds, each timing the two sides in COST_SLICES slices a side of COST_N / COST_SLICES
//   redraws, in the order on, off, off, on (ABBA: restStaged true, false, false, true), a switch and settled() between
//   slices, so that a drift of the machine's speed over a round falls on both sides alike; a round's ratio is the least
//   redraw at rest of its on slices over the least of its off slices. Rows: the rounds' median at most COST_MED, and the
//   largest round at most COST_TAIL (judged on the largest), so that one slow round cannot hide behind the median; both
//   regression ceilings (beside the constants). The bars' derivation from the
//   rounds of at least 6 quiet runs is tools/rest_cost_bars.js's (beside the constants). The order row, on every
//   renderer and load: each round's slices drew the layers on, off, off, on, read from the page after each slice
//   (restLayer.path), which info.cost lists per round with the round's ratio. costJudge's own rows check that each bound
//   goes red alone;
// - work, ∛z then exp and ∛z then sin at dpr 1: a redraw at rest (one frame, after a change of scale) makes exactly
//   WORK's draws of the inverse pass (GLR.drawInverse) and of drawPreimage (GLR.drawPreimage), with the layer the inverse
//   pass's and under restStaged false; and its GL work as ci/glide_ratchet.js counts it (draws, full-screen draws,
//   megapixels, uniform calls), the inverse pass's layer's at most WORK_MORE's more than drawPreimage's (beside it);
// - cold landings on ∛z then exp's plane 1, a page opened there (its saved place) and a jump there from plane 0 before
//   any job ran: no main-thread task (PerformanceObserver's long tasks, buffered from the page's start) of LONG_MS or more
//   falls between the layer's warm draw and its fence (restLayer.warm: its start, own time and time to the fence: a frame
//   of the pane waiting on that draw's GPU work) or holds the first frame that draws it by the inverse pass
//   (restLayer.sw), and the layer switches once (restLayer: first 'preimage', n 1:
//   drawPreimage's until its programs' first draw was made in a frame no pane shows, then the inverse pass's), crossfaded:
//   of the pane's colour change from the frame before the switch to the frame after the fade is over (canvasL read
//   every SW_GRID px in each animation frame), no frame makes more than SW_STEP_MAX, and the fade ran to its end
//   (restLayer.fade); under reduced motion (a third cold landing, a page opened there; read to the frame after the
//   switch) the switch is one frame, with no fade; a new view of the
//   pane mid-fade (a fourth, a page opened there, the source view's scale changed at the fade's fourth frame) ends the
//   fade (restLayer.fade.cut) and the pane keeps the new view's frame: once still, it is the frame a redraw draws, to
//   within DIFF_TOL on at most MIDFADE_OFF of its pixels. Each wait is for a state (the fade ended or cut, a frame drawn
//   after the redraw: restLayer.drawn), bounded by WAIT, and one that runs out fails its row;
// - a jump to plane 1 once the jobs at rest on plane 0 are done (__cmwSteps().invWarm): its first frame at rest draws the
//   layer by the inverse pass (first 'staged', n 0), the plane's job at rest having drawn it (svRestLayerJob).
// Red before the fix (restStaged false): the staged rows, the rows past the reach and INK_OUT on every scene (the band of
// the whole pulled-back region, past the reach). Red without the records packed for the layer: the redraw's. Red with
// the layer drawn cold in the live frame (no warm-up first): the cold landings' single switch (n 0). Red with the plane's
// job at rest not drawing the layer: the jump once warm (n 1). Red with COST_MED under the rounds' median: the median
// row; with COST_TAIL under the largest round and COST_MED left: the tail row alone. Red with the slices in a fixed order
// (CMW_RR_ORDER=fixed: on, on, off, off): the order row. Red with one full-screen pass more in the staged rest frame
// (CMW_RR_WORK=extra): the full-screen work rows; with uniform calls more and no draw more (CMW_RR_WORK=uni): the uniform-call
// row alone. Red without the crossfade (the
// switch in one frame): the two fade rows. Red with the fade left running over a later frame at rest: the mid-fade rows
// (the pane left on the frame before the new view).
// Each page is opened in the steps view (carry_kit's openSteps: test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, noCheck, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {}, noCheck = [];
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); return pass; };
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const MARGIN = 3, BAND = 4, INK_OUT = 4, INK_IN = 20, LONG_MS = 300, OUT_TOL = 24, WAIT = 120000, SW_STEP_MAX = 0.5, SW_GRID = 4, MIDFADE_OFF = 0.005;
// The cost rows (the header's cost): COST_N redraws a side in each of COST_ROUNDS rounds, in COST_SLICES slices a side.
// Their bars come from 9 gate-runner runs on three runners (A-P1P12, B-P3P8, D-P4) at bf6ae0a18, 72 rounds, as ratios
// judged once a run (node tools/rest_cost_bars.js <the runs' results or logs>; the bars reviewer's ruling,
// https://github.com/Alarion239/complex-map-workbench/pull/4157#issuecomment-8092687744):
// - COST_MED: the largest of the runs' medians, 1.11 (1.1095), + 2 x the SD of the 9 medians, 0.039, rounded up: 1.19;
// - COST_TAIL: the largest round, 1.187, + 2 x the SD of the 72 rounds, 0.064, rounded up: 1.32, an attributed raise from
//   1.21 (the bar was set on 18 local rounds; this is the gate runners' spread).
// Each is a regression ceiling: it fails the halfway check against a rest layer 10% slower (1.19 > 1.1095 x 1.05,
// 1.32 > 1.187 x 1.05), so it catches a gross regression only; the work rows (WORK_MORE) catch a costlier layer.
const COST_N = 10, COST_SLICES = 2, COST_ROUNDS = 8, COST_MED = 1.19, COST_TAIL = 1.32;
// (slice i of a round is on, restStaged true, when i mod 4 is 0 or 3: on, off, off, on, ...)
const ABBA = (i) => i % 4 === 0 || i % 4 === 3;
// (the order the rounds run: ABBA; CMW_RR_ORDER=fixed, set by hand to check the order row, runs a side's slices
// together, all on and then all off)
const ORDER = process.env.CMW_RR_ORDER === 'fixed' ? (i) => i < COST_SLICES : ABBA;
const STAGED = `__cmwSteps().restLayer.path === 'staged'`;
// (the rest frame's fade over: ended, or cut by a later frame at rest)
const FADE_OVER = `(() => { const f = __cmwSteps().restLayer.fade; return !!f && (f.end != null || f.cut != null); })()`;
// (no fade of the rest frame running: none, or over)
const FADE_DONE = `(() => { const f = __cmwSteps().restLayer.fade; return !f || f.end != null || f.cut != null; })()`;
// (the scenes whose leaving row is left out: ∛z then sin's glide frames from x 1.002 carry red patches over both sin
// members, about a tenth of the pane changing at every early step, on base too (#3745, whose fix adds the row))
const LEAVE_OUT = ['∛z then sin'];
const S = (type, params = {}) => ({ type, params, on: true });
const root = (n) => S('root', { n, cut: 180, k: 0 });
// [name, steps, the disc on plane 2 [cx, cy, r], f (the step into plane 2), the reach (n: a root's sector; 0: log's
// strip), the camera]
const SCENES = [
  ['∛z then exp', [root(3), S('exp')], [1, 0.5, 0.4], 'exp', 3, { cx: 0, cy: 0, s: 240 }],
  ['√z then exp', [root(2), S('exp')], [1, 0.5, 0.4], 'exp', 2, { cx: 0, cy: 0, s: 240 }],
  ['∛z then sin', [root(3), S('sin')], [0.5, 0.3, 0.4], 'sin', 3, { cx: 0, cy: 0, s: 240 }],
  ['log z then z²', [S('log', { cut: 180, k: 0 }), S('pown', { n: 2 })], [-9.8, 0, 2], 'sq', 0, { cx: 0, cy: 0, s: 80 }],
];
const PLACES = [[0.99, 'a0'], [0.998, 'a1'], [1, 'r'], [1.002, 'l1'], [1.01, 'l0']];
const setDpr = (d) => send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: d, mobile: false });
// (the renderer's name, read from the page's own context, GLR.gl; '' where the extension is absent)
const RENDERER = `(() => { const g = GLR.gl, e = g && g.getExtension('WEBGL_debug_renderer_info');
  return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; })()`;
// (in the page: the longest requestAnimationFrame callback since __rrLong was last set to 0, in ms)
const TIMER = `(() => {
  if (window.__rrTimer) return 1;
  const raf = window.requestAnimationFrame;
  window.__rrTimer = 1; window.__rrLong = 0;
  window.requestAnimationFrame = function (f) {
    return raf.call(window, function (ts) { const a = performance.now(); try { f(ts); } finally { window.__rrLong = Math.max(window.__rrLong, performance.now() - a); } });
  };
  return 1;
})()`;
// (sv: a saved place of the steps view, the page opened there; colour from z, as openSteps' click on a plane past 0 leaves
// that plane the colour plane)
const open = async (sc, scope, sv) => {
  const [, steps, d, , , view] = sc;
  await openSteps(PORT, steps, Object.assign({ shapes: [{ id: 's2', kind: 'disc', c: [d[0], d[1]], r: d[2], stage: 2 }], srcView: view }, sv ? { sv } : {}));
  await ev(`__cmwSteps({ scope: '${scope}', T: 0, restStaged: true }); 1`);
};
// (a redraw at rest after a camera change: the source view's scale one step off the scene's camera, and back on every
// other call, one frame at rest drawn with its layer (a pan draws a moving frame first); a redraw with nothing changed
// draws the frame kept at rest, no layer) -> the rest frames' layers drawn meanwhile (restLayer.drawn)
let panK = 0;
const redraw = async (sc) => {
  const v = sc[5], s = v.s + (panK++ % 2 ? 0 : 1), d0 = await ev('__cmwSteps().restLayer.drawn');
  await ev(`window.__rrT = performance.now(); __cmwSet('srcView', { cx: ${v.cx}, cy: ${v.cy}, s: ${s} }); 1`);
  await settled({ max: WAIT, until: `${DRAWN} && performance.now() - window.__rrT > 1500` });
  return (await ev('__cmwSteps().restLayer.drawn')) - d0;
};
// (in the page: the inverse pass's and drawPreimage's draws counted from now, __rrWork)
const COUNT = `(() => {
  if (!window.__rrWrap) {
    window.__rrWrap = 1;
    const di = GLR.drawInverse, dp = GLR.drawPreimage;
    GLR.drawInverse = function (...a) { window.__rrWork.inv++; return di.apply(this, a); };
    GLR.drawPreimage = function (...a) { window.__rrWork.pre++; return dp.apply(this, a); };
  }
  window.__rrWork = { inv: 0, pre: 0 };
  return 1;
})()`;
// (scene -> { staged, preimage }: one rest frame's [inverse pass draws, drawPreimage draws]; the regions' mask is one
// drawPreimage of either, the layer one drawPreimage or two draws of the inverse pass, its band's mask and its band)
const WORK = { '∛z then exp': { staged: [3, 1], preimage: [1, 2] }, '∛z then sin': { staged: [3, 1], preimage: [1, 2] } };
// The work rows: one redraw at rest's GL work, counted as ci/glide_ratchet.js counts a glide frame's, by
// tools/glide_kit.js's WORK (installed before the page's scripts, as the app keeps its own references to the GL calls
// it makes, in a page of the scene opened for these rows alone, so the cost rounds run without its wrappers), summed
// over the redraw's frames: draws, full-screen draws (full), the megapixels the draws' viewports cover (mpx) and
// uniform calls (uni). The staged rest frame's excess over drawPreimage's (restStaged false), per scene, is at most
// WORK_MORE's: a ratchet at the counts measured on llvmpipe (Vulkan 1.4.318; the staged frame 8 draws, 7 of them
// full-screen, 3.7132 Mpx, 49 uniform calls; drawPreimage's 7, 7, 3.6803, 14), exact on every run (the counts were identical on all 4 runs
// measured and on both scenes; the work is counted, not timed), lowered when the staged layer does less; it catches a rest layer made costlier that the cost rows, regression
// ceilings, cannot (#4093; the bars reviewer's ruling:
// https://github.com/Alarion239/complex-map-workbench/pull/4157#issuecomment-8092687744).
const GL_WORK = process.mainModule.require(path.join(DIR, '..', '..', 'tools', 'glide_kit.js')).WORK;
const WORK_KEYS = ['draws', 'full', 'mpx', 'uni'];
const WORK_MORE = { '∛z then exp': { draws: 1, full: 0, mpx: 0.0329, uni: 35 }, '∛z then sin': { draws: 1, full: 0, mpx: 0.0329, uni: 35 } };
// (in the page: WORK recording every animation frame from now; and its frames' sums, recording ended)
const GW_START = '__gw.start(() => true)';
const GW_STOP = `(() => { const s = { draws: 0, full: 0, px: 0, uni: 0 }; for (const x of __gw.stop()) for (const k in s) s[k] += x[k]; return { draws: s.draws, full: s.full, mpx: +(s.px / 1e6).toFixed(4), uni: s.uni }; })()`;
// (CMW_RR_WORK=extra, set by hand to check the work rows: the staged rest frame draws one full-screen pass more, a draw
// over the whole drawing buffer with colour writes off after its first inverse-pass draw, window.__rrSide 'on' marking
// the staged side's redraw)
// (CMW_RR_WORK=uni: the same, with ten uniform calls, to no location, in place of the draw)
const EXTRA = /^(extra|uni)$/.test(process.env.CMW_RR_WORK || '') ? `(() => {
  if (window.__rrExtra) return 1;
  window.__rrExtra = 1;
  const di = GLR.drawInverse;
  GLR.drawInverse = function (...a) {
    const r = di.apply(this, a);
    if (window.__rrSide === 'on' && !window.__rrExtraDone) {
      window.__rrExtraDone = 1;
      const g = GLR.gl;
      if (${process.env.CMW_RR_WORK === 'uni'}) { for (let i = 0; i < 10; i++) g.uniform1f(null, 0); return r; }
      const v = g.getParameter(g.VIEWPORT), m = g.getParameter(g.COLOR_WRITEMASK);
      g.viewport(0, 0, g.drawingBufferWidth, g.drawingBufferHeight); g.colorMask(false, false, false, false);
      g.drawArrays(g.TRIANGLES, 0, 3);
      g.colorMask(...m); g.viewport(v[0], v[1], v[2], v[3]);
    }
    return r;
  };
  return 1;
})()` : '1';
// one redraw at rest's work, once the jobs at rest are done (no warm draw among it), on: the side (restStaged) ->
// [inverse pass draws, drawPreimage draws, the rest frames drawn, the GL work (GW_STOP's)]
const work = async (sc, on) => {
  await settled({ max: 300000, until: `__cmwSteps().invWarm && ${DRAWN}` });
  await ev(COUNT);
  await ev(EXTRA);
  await ev(`window.__rrSide = '${on ? 'on' : 'off'}'; window.__rrExtraDone = 0; 1`);
  await ev(GW_START);
  const n = await redraw(sc);
  const gl = await ev(GW_STOP);
  const w = await ev('window.__rrWork');
  return [w.inv, w.pre, n, gl];
};
// (in the page: the long tasks since the page began (buffered), { d: duration, t: start } each)
const LONG = `(() => { window.__rrLongT = []; try { if (window.__rrObs) window.__rrObs.disconnect(); window.__rrObs = new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__rrLongT.push({ d: Math.round(e.duration), t: Math.round(e.startTime) }); }); window.__rrObs.observe({ type: 'longtask', buffered: true }); } catch (e) { window.__rrLongT = null; } return 1; })()`;
// (in the page: from the layer's warm draw on, canvasL's pixels in each animation frame, read every SW_GRID px, to the
// frame after the fade is over (ended or cut; reduced: the frame after the first by the inverse pass, under reduced motion,
// where there is no fade): each frame's colour step from the frame before (the sum of its channels' differences) and the
// whole switch's, from the frame before the first step to the last: window.__rrSw, done once that frame is read)
const SWITCH = (reduced) => `(() => {
  const c = document.getElementById('canvasL'), g = c.getContext('2d'), sw = window.__rrSw = { steps: [], total: 0, done: false };
  let first = null, prev = null, last = false;
  const read = () => { const d = g.getImageData(0, 0, c.width, c.height).data, v = []; for (let y = 0; y < c.height; y += ${SW_GRID}) for (let x = 0; x < c.width; x += ${SW_GRID}) { const i = 4 * (y * c.width + x); v.push(d[i], d[i + 1], d[i + 2]); } return v; };
  const diff = (p, q) => { let s = 0; for (let i = 0; i < p.length; i++) s += Math.abs(p[i] - q[i]); return s; };
  const tick = () => {
    const L = __cmwSteps().restLayer;
    if (L.warm) {
      const v = read();
      if (!first) first = v; else { const s = diff(v, prev); if (s) sw.steps.push(s); }
      prev = v;
      if (last) { sw.total = diff(v, first); sw.done = true; return; }
      const f = L.fade;
      last = !!L.sw && (${reduced} || (!!f && (f.end != null || f.cut != null)));
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return 1;
})()`;
// a cold landing's rows: from its first frame at rest on plane 1 to the switch's fade over; reduced: under reduced
// motion, where the switch is one frame
const landing = async (at, reduced = false) => {
  await settled({ max: WAIT, until: `__cmwSteps().restLayer.a === 1 && !__cmwSteps().moving && ${DRAWN}` });
  await ev(LONG);
  await ev(SWITCH(reduced));
  const first = await ev('Object.assign({}, __cmwSteps().restLayer)');
  await grab('sw0');
  const sw = await settled({ max: WAIT, until: `${STAGED} && ${DRAWN}` });
  // (the fade over: ended, or cut by a later frame; under reduced motion there is none)
  const over = await settled({ max: WAIT, until: reduced ? DRAWN : `${FADE_OVER} && ${DRAWN}` });
  const end = await ev('({ layer: Object.assign({}, __cmwSteps().restLayer), long: window.__rrLongT })');
  await grab('sw1');
  const r = info[at] = { first, switched: sw.ok, over: over.ok, end, place: await ev('(({ stage, x, scope }) => ({ stage, x, scope }))(__cmwSteps())') };
  // (what the switch changes: drawPreimage's layer before it against the inverse pass's after, and when, ms from the page's
  // start: the first frame at rest, the warm draw, the first frame by the inverse pass)
  r.switchDiff = await compare('sw0', 'sw1');
  r.times = { first: first.at, warm: end.layer.warm && end.layer.warm[0], sw: end.layer.sw };
  await settled({ max: WAIT, until: 'window.__rrSw.done' });
  const S = await ev('window.__rrSw'), top = S.steps.length ? Math.max(...S.steps) : 0;
  r.switch = { frames: S.steps.length, top: S.total ? +(top / S.total).toFixed(3) : null, total: S.total, fade: end.layer.fade };
  if (reduced) ok(`${at}: the switch is one frame under reduced motion`, over.ok && S.done && S.total > 0 && S.steps.length === 1 && !end.layer.fade, r.switch);
  else ok(`${at}: the switch fades: no frame makes more than ${SW_STEP_MAX} of its colour change`, over.ok && S.done && S.total > 0 && top <= SW_STEP_MAX * S.total && !!end.layer.fade && end.layer.fade.end != null, r.switch);
  ok(`${at}: the first frame at rest draws drawPreimage's layer, then the inverse pass's, one switch`, end.layer.first === 'preimage' && sw.ok && end.layer.path === 'staged' && end.layer.n === 1, r);
  // (a long task from the warm draw, the layer's programs' first draw, to its fence (a frame of the pane that waits on that
  // draw's GPU work), or that holds the first frame that drew the layer by the inverse pass)
  const L = end.layer, w = L.warm, on = (x, a, b) => x.t <= b && a <= x.t + x.d;
  const held = Array.isArray(end.long) && w ? end.long.filter((x) => x.d >= LONG_MS && (on(x, w[0], w[0] + w[2]) || on(x, L.sw, L.sw))) : null;
  r.held = held;
  ok(`${at}: no main-thread task of ${LONG_MS} ms or more from the layer's warm draw to its fence, or in its first frame by the inverse pass`, !!held && held.length === 0 && w[1] < LONG_MS, r);
};
// (the thread at x: mid-glide approached from x + 1e-4, or at rest, there once the layer is the inverse pass's (staged);
// the frame drawn and still)
const place = async (x, staged) => {
  if (x !== 1) { await ev(`__cmwSteps({ x: ${x + 1e-4} }); 1`); await settled({ max: WAIT, until: DRAWN }); }
  await ev(`__cmwSteps({ x: ${x} }); 1`);
  await settled({ max: WAIT, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${staged ? `${STAGED} && ` : ''}${DRAWN}` });
};
// (the kept frame tag at rest on plane 1, against the reach and the region: { out, outInk, ring, ringInk })
const truth = (tag, sc) => ev(`(() => {
  const D = ${JSON.stringify(sc[2])}, f = ${JSON.stringify(sc[3])}, n = ${sc[4]};
  const h = window.__heldAt[${JSON.stringify(tag)}], v = h.v, d = window.__heldPx[${JSON.stringify(tag)}];
  const c = document.getElementById('canvasL'), W = c.width, cw = c.clientWidth, ch = c.clientHeight, dpr = W / cw;
  const R = { out: 0, outInk: 0, ring: 0, ringInk: 0, ex: [] };
  for (let qy = 4 * dpr; qy < (ch - 4) * dpr; qy++) for (let qx = 4 * dpr; qx < (cw - 4) * dpr; qx++) {
    const x = v.cx + (qx / dpr - cw / 2) / v.s, y = v.cy - (qy / dpr - ch / 2) / v.s;
    // (f(w) and |f'(w)|)
    let fr, fi, df;
    if (f === 'exp') { const m = Math.exp(x); fr = m * Math.cos(y); fi = m * Math.sin(y); df = m; }
    else if (f === 'sin') { fr = Math.sin(x) * Math.cosh(y); fi = Math.cos(x) * Math.sinh(y); df = Math.hypot(Math.cos(x) * Math.cosh(y), Math.sin(x) * Math.sinh(y)); }
    else { fr = x * x - y * y; fi = 2 * x * y; df = 2 * Math.hypot(x, y); }
    // (px: the level in the disc and the distance within the reach, each positive inside)
    const lvl = (D[2] - Math.hypot(fr - D[0], fi - D[1])) / Math.max(1e-300, df) * v.s;
    const reach = (n ? Math.hypot(x, y) * Math.sin(Math.max(-Math.PI / 2, Math.min(Math.PI / 2, Math.PI / n - Math.abs(Math.atan2(y, x))))) : Math.PI - Math.abs(y)) * v.s;
    const i = 4 * (qy * W + qx), ink = d[i] < 170 && d[i + 2] - d[i] > 40;
    if (reach < -${MARGIN} && Math.abs(lvl) < ${BAND}) { R.out++; if (ink) { R.outInk++; if (R.ex.length < 3) R.ex.push([qx / dpr, qy / dpr]); } }
    if (reach > ${MARGIN} && lvl < 0 && lvl > -1.5) { R.ring++; if (ink) R.ringInk++; }
  }
  return R;
})()`, 600000);
// (the kept frames a and b of scene sc: the pixels more than MARGIN px past the reach, and of those, the ones more than
// OUT_TOL apart in some channel)
const outDiff = (a, b, sc) => ev(`(() => {
  const n = ${sc[4]}, h = window.__heldAt[${JSON.stringify(a)}], v = h.v, A = window.__heldPx[${JSON.stringify(a)}], B = window.__heldPx[${JSON.stringify(b)}];
  const c = document.getElementById('canvasL'), W = c.width, cw = c.clientWidth, ch = c.clientHeight, dpr = W / cw;
  let px = 0, apart = 0;
  for (let qy = 4 * dpr; qy < (ch - 4) * dpr; qy++) for (let qx = 4 * dpr; qx < (cw - 4) * dpr; qx++) {
    const x = v.cx + (qx / dpr - cw / 2) / v.s, y = v.cy - (qy / dpr - ch / 2) / v.s;
    const reach = (n ? Math.hypot(x, y) * Math.sin(Math.max(-Math.PI / 2, Math.min(Math.PI / 2, Math.PI / n - Math.abs(Math.atan2(y, x))))) : Math.PI - Math.abs(y)) * v.s;
    if (reach >= -${MARGIN}) continue;
    px++;
    const i = 4 * (qy * W + qx);
    if (Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > ${OUT_TOL}) apart++;
  }
  return { px, apart };
})()`, 600000);
// (rounds' ratios -> their median, largest, and whether each is within its bound)
const costJudge = (rs) => {
  const v = rs.slice().sort((a, b) => a - b), m = v.length, med = m % 2 ? v[(m - 1) / 2] : (v[m / 2 - 1] + v[m / 2]) / 2;
  return { med: +med.toFixed(3), max: v[m - 1], medOk: med <= COST_MED, tailOk: v[m - 1] <= COST_TAIL };
};
{
  // (COST_ROUNDS rounds: k of them at a, the rest at b)
  const rs = (k, a, b) => Array.from({ length: COST_ROUNDS }, (_, i) => (i < k ? a : b));
  const hi = costJudge(rs(COST_ROUNDS / 2 - 1, 1, COST_MED + 0.01)), tail = costJudge(rs(COST_ROUNDS - 1, 1, COST_TAIL + 0.01));
  const fine = costJudge(rs(COST_ROUNDS / 2 - 1, 1, COST_MED).slice(0, -1).concat([COST_TAIL]));
  ok(`cost judge: a median over ${COST_MED} of ${COST_ROUNDS} rounds is red, with every round within ${COST_TAIL}`, !hi.medOk && hi.tailOk, hi);
  ok(`cost judge: one round of ${COST_ROUNDS} over ${COST_TAIL} is red, with the median within ${COST_MED}`, tail.medOk && !tail.tailOk, tail);
  ok(`cost judge: ${COST_ROUNDS} rounds within both bounds, the median and the largest on them, are green`, fine.medOk && fine.tailOk && fine.med === COST_MED && fine.max === COST_TAIL, fine);
}
// (the 1-min load under which the cost rows are judged, and the wait for it: ci/perf_busy.js's)
const os = process.mainModule.require('os'), BUSY = process.mainModule.require(path.join(DIR, '..', '..', 'ci', 'perf_busy.js'));
const LOAD_MAX = BUSY.defaultLoadMax(os.cpus().length), QUIET_MS = 60000;
const quietLoad = async () => +(await BUSY.quietWait({ limit: LOAD_MAX, maxWaitMs: QUIET_MS, pollMs: 1000, sleep, log: () => {} })).after.toFixed(2);
// (restStaged on or off, and the rest frame drawn with that side's layer, its switch's fade over)
const side = async (on) => {
  await ev(`__cmwSteps({ restStaged: ${on} }); 1`);
  await settled({ max: WAIT, until: `__cmwSteps().restLayer.path === '${on ? 'staged' : 'preimage'}' && ${FADE_DONE} && ${DRAWN}` });
};
// (n redraws at rest after a camera change, ms: each one's longest frame callback)
const cost = async (sc, n) => {
  const ms = [];
  for (let i = 0; i < n; i++) {
    await ev('window.__rrLong = 0; 1');
    await redraw(sc);
    ms.push(+(await ev('window.__rrLong')).toFixed(1));
  }
  return ms;
};
for (const dpr of [1, 3]) {
  await setDpr(dpr);
  for (const sc of SCENES) {
    const at = `${sc[0]}, dpr ${dpr}`;
    await open(sc, 'in');
    if (info.renderer === undefined) info.renderer = String(await ev(RENDERER));
    for (const [x, tag] of PLACES) { await place(x, x === 1); await grab(tag); }
    await place(1, true);
    const lay = info[`${at}: the layer at rest`] = await ev('Object.assign({}, __cmwSteps().restLayer)');
    ok(`${at}: at rest the layer is the inverse pass's`, lay.path === 'staged' && lay.a === 1, lay);
    await redraw(sc);
    const lay2 = info[`${at}: the layer at rest, redrawn`] = await ev('Object.assign({}, __cmwSteps().restLayer)');
    ok(`${at}: a redraw at rest keeps the inverse pass's layer, with no switch`, lay2.path === 'staged' && lay2.n === lay.n, lay2);
    const dl = await compare('r', 'l1'), dg = await compare('l1', 'l0'), da = await compare('a1', 'r'), dh = await compare('a0', 'a1');
    info[`${at}: leaving`] = { rest: dl.frac, glide: dg.frac };
    info[`${at}: arriving`] = { rest: da.frac, glide: dh.frac };
    if (!LEAVE_OUT.includes(sc[0])) ok(`${at}: leaving plane 1, the rest frame to x 1.002 differs no more than x 1.002 to 1.01`, dl.frac <= dg.frac, info[`${at}: leaving`]);
    const ol = await outDiff('r', 'l1', sc), og = await outDiff('l1', 'l0', sc), oa = await outDiff('a1', 'r', sc), oh = await outDiff('a0', 'a1', sc);
    info[`${at}: past the reach`] = { leaving: [ol.apart, og.apart], arriving: [oa.apart, oh.apart], px: ol.px };
    if (!LEAVE_OUT.includes(sc[0])) ok(`${at}: leaving plane 1, past the reach, the rest frame to x 1.002 differs no more than x 1.002 to 1.01`, ol.apart <= og.apart, info[`${at}: past the reach`]);
    ok(`${at}: arriving on plane 1, past the reach, x 0.998 to the rest frame differs no more than x 0.99 to 0.998`, oa.apart <= oh.apart, info[`${at}: past the reach`]);
    ok(`${at}: arriving on plane 1, x 0.998 to the rest frame differs no more than x 0.99 to 0.998`, da.frac <= dh.frac, info[`${at}: arriving`]);
    const t = info[`${at}: at rest`] = await truth('r', sc);
    ok(`${at}: at rest, no band ink more than ${MARGIN} px past the reach`, t.out > 100 && t.outInk <= INK_OUT, t);
    ok(`${at}: at rest, the band's outer ring within the reach is inked`, t.ringInk >= INK_IN, t);
    if (dpr === 1 && sc === SCENES[0]) {
      // cost: the rest frame's redraw against drawPreimage's
      await ev(TIMER);
      const rounds = info.cost = [], load0 = await quietLoad();
      for (let k = 0; k < COST_ROUNDS; k++) {
        // (each slice: its side as the page drew it (restLayer.path after the slice) and its redraws' ms)
        const slices = [];
        for (let i = 0; i < 2 * COST_SLICES; i++) {
          await side(ORDER(i));
          const ms = await cost(sc, COST_N / COST_SLICES);
          slices.push({ side: (await ev('__cmwSteps().restLayer.path')) === 'staged' ? 'on' : 'off', ms });
        }
        const least = (s) => Math.min(...slices.filter((x) => x.side === s).flatMap((x) => x.ms));
        rounds.push({ r: +(least('on') / least('off')).toFixed(3), sides: slices.map((x) => x.side), ms: slices.map((x) => x.ms) });
      }
      await side(true);
      const load1 = +BUSY.sectionLoad().toFixed(2), j = info.costJudge = Object.assign(costJudge(rounds.map((x) => x.r)), { load: [load0, load1, LOAD_MAX] });
      const abba = Array.from({ length: 2 * COST_SLICES }, (_, i) => (ABBA(i) ? 'on' : 'off')).join();
      ok(`${at}: each cost round's slices drew the layers ${abba}`, rounds.length === COST_ROUNDS && rounds.every((x) => x.sides.join() === abba), rounds.map((x) => x.sides.join()));
      const medRow = `${at}: the rounds' median least redraw at rest takes at most ${COST_MED} of drawPreimage's`;
      const tailRow = `${at}: each round's least redraw at rest takes at most ${COST_TAIL} of drawPreimage's`;
      const why = info.renderer && !/llvmpipe/i.test(info.renderer) ? `the bars are llvmpipe's, the pane draws with ${info.renderer}`
        : load0 < LOAD_MAX && load1 < LOAD_MAX ? '' : `load ${load0} to ${load1} not under ${LOAD_MAX}, not judged`;
      j.judged = !why;
      if (why) { noCheck.push(`${medRow}: ${j.med} (${why})`); noCheck.push(`${tailRow}: ${j.max} (${why})`); }
      else {
        ok(medRow, j.medOk, { j, rounds });
        ok(tailRow, j.tailOk, { j, rounds });
      }
    }
    if (dpr === 1 && WORK[sc[0]]) {
      // work: a redraw's draws and GL work, the layer the inverse pass's and drawPreimage's, in the scene opened again
      // with WORK installed before its scripts, at rest on plane 1
      const gw = await send('Page.addScriptToEvaluateOnNewDocument', { source: GL_WORK });
      await open(sc, 'in');
      await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: gw.identifier });
      await place(1, true);
      const on = await work(sc, true);
      await ev(`__cmwSteps({ restStaged: false }); 1`);
      const off = await work(sc, false);
      await ev(`__cmwSteps({ restStaged: true }); 1`);
      await settled({ max: WAIT, until: `${STAGED} && ${DRAWN}` });
      const want = WORK[sc[0]], got = info[`${at}: work`] = { staged: on, preimage: off };
      ok(`${at}: a redraw at rest (one frame) makes ${want.staged[0]} inverse-pass draws and ${want.staged[1]} drawPreimage draws (${want.preimage[0]} and ${want.preimage[1]} under restStaged false)`, on[2] === 1 && off[2] === 1 && on.slice(0, 2).join() === want.staged.join() && off.slice(0, 2).join() === want.preimage.join(), { got, want });
      const more = info[`${at}: work more`] = Object.fromEntries(WORK_KEYS.map((k) => [k, +(on[3][k] - off[3][k]).toFixed(4)])), bar = WORK_MORE[sc[0]];
      for (const k of WORK_KEYS) ok(`${at}: a redraw at rest by the inverse pass's layer does at most ${bar[k]} ${k} more than drawPreimage's`, on[2] === 1 && off[2] === 1 && Number.isFinite(more[k]) && more[k] <= bar[k], { more, bar, staged: on[3], preimage: off[3] });
    }
  }
  // guards: drawPreimage's layer where the rest frame keeps it
  for (const [name, sc, scope] of [['Everywhere, ∛z then exp', SCENES[0], 'all'], ['z² then exp, Inside', ['z² then exp', [S('pown', { n: 2 }), S('exp')], [1, 0.5, 0.4], 'exp', 0, { cx: 0, cy: 0, s: 240 }], 'in']]) {
    await open(sc, scope);
    await place(1); await grab('g1');
    await ev(`__cmwSteps({ restStaged: false }); 1`);
    await place(1.002); await place(1); await grab('g0');
    const same = info[`${name}, dpr ${dpr}: against restStaged false`] = await compare('g1', 'g0');
    ok(`${name}, dpr ${dpr}: the rest frame is drawPreimage's, to the byte`, !!same && same.max === 0, same);
  }
}
// cold landings, dpr 1: a page opened on plane 1, and a jump there from plane 0 before the jobs ran
await setDpr(1);
await open(SCENES[0], 'in', { at: 1, scope: 'in' });
await landing('∛z then exp, a page opened on plane 1');
await open(SCENES[0], 'in');
await ev(`__cmwSteps({ go: 1, now: true }); 1`);
await landing('∛z then exp, a jump to plane 1 before the jobs ran');
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
await open(SCENES[0], 'in', { at: 1, scope: 'in' });
await landing('∛z then exp, reduced motion, a page opened on plane 1', true);
await send('Emulation.setEmulatedMedia', { features: [] });
// a new view mid-fade: the source view's scale changed at the fade's fourth frame, in that animation frame
await open(SCENES[0], 'in', { at: 1, scope: 'in' });
await settled({ max: WAIT, until: `__cmwSteps().restLayer.a === 1 && !__cmwSteps().moving && ${DRAWN}` });
const MID = SCENES[0][5];
const mid = info['∛z then exp, a new view mid-fade'] = { hit: await ev(`new Promise((res) => { const t0 = performance.now(); const k = () => { const f = __cmwSteps().restLayer.fade; if (f && f.old.length >= 4 && f.end == null) { __cmwSet('srcView', { cx: ${MID.cx}, cy: ${MID.cy}, s: ${MID.s + 10} }); res(true); } else if (performance.now() - t0 > ${WAIT}) res(false); else requestAnimationFrame(k); }; k(); })`) };
mid.over = (await settled({ max: WAIT, until: `!__cmwSteps().moving && ${FADE_OVER} && ${DRAWN}` })).ok;
mid.fade = await ev('__cmwSteps().restLayer.fade');
await grab('m0');
// (a redraw at rest: a frame drawn after it, restLayer.drawn past the count before)
const drawn0 = await ev('__cmwSteps().restLayer.drawn');
await ev('__cmwHideStrokes(false); 1');
mid.again = (await settled({ max: WAIT, until: `__cmwSteps().restLayer.drawn > ${drawn0} && ${DRAWN}` })).ok;
await grab('m1');
mid.redrawn = await compare('m0', 'm1');
ok('∛z then exp, a new view mid-fade: it ends the fade', mid.hit && mid.over && !!mid.fade && mid.fade.cut != null, mid);
ok(`∛z then exp, a new view mid-fade: the pane keeps the new view's frame (a redraw's, but for at most ${MIDFADE_OFF} of its pixels)`, mid.again && !!mid.redrawn && mid.redrawn.apartShare <= MIDFADE_OFF, mid);
// a jump once the jobs at rest on plane 0 are done
await open(SCENES[0], 'in');
const warm = await settled({ max: 300000, until: `__cmwSteps().invWarm && ${DRAWN}` });
await ev(`__cmwSteps({ go: 1, now: true }); 1`);
await settled({ max: WAIT, until: `__cmwSteps().restLayer.a === 1 && !__cmwSteps().moving && ${DRAWN}` });
const jump = info['∛z then exp, a jump to plane 1 once warm'] = { warm: warm.ok, layer: await ev('Object.assign({}, __cmwSteps().restLayer)') };
ok('∛z then exp, a jump to plane 1 once the jobs are done: its first frame at rest draws the inverse pass\'s layer', warm.ok && jump.layer.first === 'staged' && jump.layer.n === 0, jump);
return { pass: fails.length === 0, fails, noCheck, info };
