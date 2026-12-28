// A Repeat chain's glide has no pop where a copy hands off to the next (#4199): the frames of its glide are read held
// on the rail and compared with their neighbours, so a frame whose rule for the member it shows differs from its
// neighbour's shows as a jump of the whole window. The scene is the gallery's Newton's map for z³ − 1
// (test/lib/parked_kit.js) repeated ×3 and ×5, parked on plane 1, Inside regions, with the colour plane at the source
// (T 0) in the Plain style (phase alone, so a jump of the colour is a jump of the member) and drawn bare
// (__cmwSteps({ bare }): the colour layer alone). A frame is placed at x on the rail with __cmwSteps({ x }) and read
// once the canvas holds still (grab); two frames' change is the count of the pixels of the window (the canvas less
// MARGIN of its shorter side on every side: the rulers) more than DIFF_TOL (32) levels apart in a channel (compare()'s
// over).
// - hand-off, at every copy boundary b = k/n (0 < k < n), ×3 and ×5: the change across the boundary, between the frames
//   at b − STEP/2 and b + STEP/2, is at most HANDOFF_K times the larger of the two equal steps beside it (b − 3 STEP/2
//   to b − STEP/2, b + STEP/2 to b + 3 STEP/2); control: each step beside it changes at least MOVE_MIN pixels;
// - the ends, at every boundary from below and from above, and at the glide's ends x = 0 and x = 1: the frames HS off
//   the end (H, H/2, H/4) go to the end's own frame (the frame at b; plane 1's frame at rest; at x = 0 the glide's
//   frame at X0), the change falling linearly as the step halves: each halving keeps at most LIN_K of it;
// - the source: the glide's frame at X0 is plane 0's frame at rest (the source picture), the grid lines and axes that
//   plane 0's frame draws over its colour left out (GRID_PX either side): at most SOURCE_MAX pixels apart.
// - timing (TIMING: reported, not gated; #4199): from plane 0 at rest, one glide pair plane 0 -> 1 -> 0 to warm it,
//   then ROUNDS pairs, a page sampler reading the rail's place (__cmwSvX) at each animation frame. Copy k's frame
//   interval is the median of the intervals between shown frames (frames whose place moved) that end at a place in
//   [k/n, (k+1)/n), the rest frames at 0 and 1 left out: copies 0, 1 and 2 at ×3 and copy 0 at ×5 are each under
//   COPY_MS; the other copies at ×5 are in info. Judged where the glides ran on llvmpipe and ci/perf_busy.js's guard
//   read them quiet (guardWait before the measured pairs, sectionGuard after), else a noCheck with the reading.
//   Control: the glides reach their planes and each timed copy shows a frame.
// Each frame's record of the glide (its ops), every change and the source's reading are in info, and where a wait for
// the parked plane ran out, what was still pending (info.waits).
// HANDOFF_K is the bar of the decision on #4140 (comment 8107714055). LIN_K: a linear fall keeps 1/2 of the change at
// each halving and a frame that does not go to the end's keeps all of it; the bar sits halfway, 0.75. The readings at
// e9a38a1bd (one run, llvmpipe, Vulkan 1.4.318, 2026-12-27) of the ends that go to their own frame keep 0.20 to 0.62 a
// halving; with the first copy drawn by the REPT op (3 runs, the same readings each, 2026-12-27) every end keeps 0.16
// to 0.62, and the change across a boundary is 0.27 to 0.81 of the larger step beside it. SOURCE_MAX: a deterministic
// frame read 0 at ×3 and ×5 in all those runs, so 2L = 0.
// Must-fail: at e9a38a1bd the first copy's frames are drawn by the plain ops AFF RAT3 AFF (the front member by sheet
// key, Inverse.order), up to and with the frame at x = 1/n, and every later frame by one REPT op (the first covering
// member in root order), so the frames jump at x = 1/n: across 1/3 211,978 pixels (×3; the steps beside it 2,421 and
// 195; every one of the window's 311,308 pixels moves) and across 1/5 211,537 (×5; 3,966 and 335), and from above 1/3
// the frames at 0.002, 0.001 and 0.0005 keep 212,678, 212,703 and 212,699 pixels apart from the frame at 1/3 (×5 at
// 1/5: 212,657, 212,686, 212,703). The other boundaries read at most 785 across (×5, 3/5; 1,152 beside it).
// The timing row: copy 0 drawn by the REPT op (one level and the head) is a smoothness trade, landed at its measured
// cost (#4199, rulings 8125027576 and 8125598781; a cheaper copy 0 is #4231). Its paired record: tools/glide_perf.js's
// Newton scene z - (z^3 - 1)/(3z^2) repeated ×3 and ×5 (Inside, 1440 x 900 at dpr 1), each copy's median shown interval
// per run, 6 ABAB pairs of the base 4dfdf72e9 (copy 0 drawn by the plain ops) and the head 3067ca5b4 under the load
// guard, and 6 A/A pairs (base against base); llvmpipe, Vulkan 1.4.318, 27 Dec 2026. Medians of the runs, base -> head
// (median of head - base, pairs slower, A/A SD):
//   ×3 copy 0  56.5 -> 68.2 ms (+13.2, 6 of 6, SD 4.74)   ×5 copy 0  62.1 -> 69.1 ms (+7.5, 6 of 6, SD 9.00)
//   ×3 copy 1  96.5 -> 80.0 ms (-13.6, 0 of 6, SD 7.67)   ×5 copy 1 104.5 -> 83.4 ms (-18.4, 1 of 6, SD 14.94)
//   ×3 copy 2 110.8 -> 89.5 ms (-20.8, 0 of 6, SD 5.55)   ×5 copies 2 to 4: -7.3, +0.9, -0.8 (SD 29.55, 11.15, 7.37)
// The ×3 glide's median over all its frames rises 8.5 ms (6 of 6) with no copy but copy 0 slower: copy 0's frames, the
// fast half of the glide's frames on the base (49%), take longer and so fall to 41% of them while copies 1 and 2 rise
// from 38% to 47%, which lifts the median of all frames; the glide's time is the same (5466 and 5453 ms a run).
// COPY_MS (CONTRIBUTING's frame-like form, the largest + 75 ms, rounded down to 5 ms), from this row's readings in 6
// runs at the head, each judged quiet by the foreign-CPU guard (-0.05 to -0.01 cores; 1-minute loads 2.0 to 3.4),
// llvmpipe, Vulkan 1.4.318, 27 Dec 2026 (the page's frames come at multiples of 16.7 ms here): ×3 copy 0 50 in all 6
// -> 125; ×3 copy 1 66.6, 50, 66.6, 50, 50, 66.5 -> 140; ×3 copy 2 66.6, 66.6, 66.6, 50.1, 50.1, 66.7 -> 140; ×5 copy
// 0 50 in all 6 -> 125. A regression ceiling: copy 0's cost, 13 ms a frame on the glide_perf record, is under the
// form's 75 ms, so no reading of the base turns the row red; the paired record above is what measures it. The row is
// reported only until 6 or more judged gate runs at code identical to the landed head derive its gating bar.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the steps view (ci/suite_views.js). Prints
// {pass, fails, noCheck, info, guard}.
const fails = [], info = {}, noCheck = [];
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const VIEW_W = 1200, VIEW_H = 800;     // px: the page
const SETTLE = 60000;                  // ms: the waits for the page and for the plane
const MARGIN = 0.14;                   // share of the canvas's shorter side left out on every side (the rulers)
const NS = [3, 5];                     // the gallery's repeat counts
const STEP = 0.001;                    // the hand-off's equal steps on the rail
const HS = [0.002, 0.001, 0.0005];     // the steps off an end, halving
const X0 = 1e-6;                       // the glide's frame at the source: H_x within about 1e-6 of the identity, far
                                       // under a pixel
const GRID_PX = 3;                     // CSS px either side of a grid line of plane 0's frame at rest left out of its
                                       // row
const HANDOFF_K = 2;
const LIN_K = 0.75;
const SOURCE_MAX = 0;
const MOVE_MIN = 1;
const ROUNDS = 3;                      // the timing row's measured glide pairs, plane 0 -> 1 -> 0
const COPY_MS = { 3: [125, 140, 140], 5: [125] };  // ms per timed copy, from copy 0
const BUSY = process.mainModule.require(path.join(DIR, '..', '..', 'ci', 'perf_busy.js')), QUIET_MS = 60000;
const DRAWN_BY_EV = `(() => {
  try {
    const g = GLR.gl, x = g && g.getExtension('WEBGL_debug_renderer_info');
    return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : null;
  } catch (e) { return null; }
})()`;
const kit = (file) => eval(fs.readFileSync(path.join(DIR, '..', 'lib', file), 'utf8'));
const { loadGallery, parkInside, waitDrawn } = kit('parked_kit.js')({ ev, settled, exampleNames });
const { grab, compare, UNHELD, DIFF_TOL } = kit('held_frames.js');
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const READY = 'typeof __cmwExample === "function" && typeof __cmwSteps === "function" && !!window.GLR';
const ready = () => settled({ max: SETTLE, until: READY });
const PANE_DRAWN = "!(__cmwPaneStatus('L') || { pending: true }).pending";
// the parked plane drawn (parked_kit's waitDrawn): settled()'s answer, and where the wait ran out, what was still
// pending, kept in info.waits under at
const drawn = async (at) => {
  const r = await waitDrawn(SETTLE);
  if (!r.ok) (info.waits = info.waits || []).push({ at, pending: r.pending });
  return r;
};
// the window the rows read, as fractions of the pane
const winOf = async () => {
  const [W, H] = await ev("(() => { const c = document.getElementById('canvasL'); return [c.width, c.height]; })()");
  const m = Math.round(Math.min(W, H) * MARGIN);
  return { x: [m / W, 1 - m / W], y: [m / H, 1 - m / H] };
};
const r6 = (x) => +x.toFixed(6);
const r1 = (x) => (x == null ? null : +x.toFixed(1));
const median = (v) => {
  const a = [...v].sort((p, q) => p - q);
  return a.length ? (a[(a.length - 1) >> 1] + a[a.length >> 1]) / 2 : null;
};
// one glide to plane `to` at its own pace -> { ok, iv }: the intervals between shown frames (from the first frame whose
// place moved, so the press's wait is not one), each with the place its later frame shows
const SAMPLER = `window.__c0 = { on: true, s: [] };
(function tick(t) {
  if (!window.__c0.on) return;
  window.__c0.s.push([t, __cmwSvX()]);
  requestAnimationFrame(tick);
})(performance.now());
1`;
const glideTo = async (to) => {
  await ev(SAMPLER);
  await ev(`__cmwSteps({ go: ${to} }); 1`);
  const st = await settled({ max: SETTLE, until: `!__cmwSteps().moving && __cmwSvX() === ${to}` });
  const s = await ev('(window.__c0.on = false, window.__c0.s)');
  const vis = [];
  for (let i = 1; i < s.length; i++) if (s[i][1] !== s[i - 1][1]) vis.push(s[i]);
  const iv = [];
  for (let i = 1; i < vis.length; i++) iv.push([vis[i][0] - vis[i - 1][0], vis[i][1]]);
  return { ok: st.ok, iv };
};
// the frame at x on the rail kept as tag, once its glide record is at x and the canvas holds still -> its ops
const frameAt = async (tag, x) => {
  await ev(`__cmwSteps({ x: ${x} }); 1`);
  const at = `(() => {
    const g = __cmwSteps().glide;
    return GLR.pendingLinks === 0 && !!g && Math.abs(g.u - ${x}) < 1e-9 && ${PANE_DRAWN} && ${UNHELD};
  })()`;
  const st = await settled({ max: SETTLE, until: at });
  const still = st.ok && await grab(tag);
  const ops = await ev('(() => { const g = __cmwSteps().glide; return g ? g.ops : null; })()');
  return { x: r6(x), ok: !!still, ops };
};
// the rectangles (device px) within GRID_PX of the grid lines and axes that plane 0's frame at rest draws over its
// colour (Axes.niceStep(110 / scale) apart), in the camera of the glide frame kept as tag
const gridSkip = (tag) => ev(`(() => {
  const g = window.__heldAt[${JSON.stringify(tag)}].g, v = g.view, c = document.getElementById('canvasL');
  const d = c.width / g.w, st = Axes.niceStep(110 / v.s), r = ${GRID_PX} * d, out = [];
  for (let k = Math.ceil((v.cx - g.w / 2 / v.s) / st); k * st <= v.cx + g.w / 2 / v.s; k++) {
    const X = (g.w / 2 + (k * st - v.cx) * v.s) * d;
    out.push([X - r, 0, X + r, c.height]);
  }
  for (let k = Math.ceil((v.cy - g.h / 2 / v.s) / st); k * st <= v.cy + g.h / 2 / v.s; k++) {
    const Y = (g.h / 2 - (k * st - v.cy) * v.s) * d;
    out.push([0, Y - r, c.width, Y + r]);
  }
  return out;
})()`);
// the frame of plane p at rest kept as tag
const planeAt = async (tag, p) => {
  await ev(`__cmwSteps({ go: ${p}, now: true }); 1`);
  await settled({ max: SETTLE, until: '!__cmwSteps().anim && !__cmwSteps().play' });
  const st = await drawn(`${tag}: plane ${p} at rest`);
  return { plane: p, ok: !!(st.ok && await grab(tag)) };
};
for (const n of NS) {
  const tag = `×${n}`;
  await view(VIEW_W, VIEW_H, false, false);
  await go(`http://localhost:${PORT}/test.html?view=steps&ns=rho${Date.now()}&lang=en`);
  await ready();
  await loadGallery(SETTLE);
  await ev(`__cmwRepeat(1, ${n}); 1`);
  await settled({ max: SETTLE, panes: false });
  await parkInside(SETTLE);
  await ev("__cmwSet('dc', 'phase'), __cmwSteps({ T: 0, bare: true }), 1");
  const st = await drawn(`${tag}: parked`);
  ok(`${tag}: the parked plane is drawn`, st.ok, { busy: st.busy, pending: st.pending });
  const win = await winOf(), I = info[tag] = { frames: {}, handoff: {}, ends: {} };
  const ends = [{ name: 'x 0', at: X0, x: (h) => h }, { name: 'x 1', at: 1, x: (h) => 1 - h }];
  const xs = new Set([X0]);
  for (let k = 1; k < n; k++) {
    const b = k / n;
    xs.add(b);
    for (const d of [STEP / 2, 3 * STEP / 2]) { xs.add(b - d); xs.add(b + d); }
    for (const h of HS) { xs.add(b - h); xs.add(b + h); }
    ends.push({ name: `${k}/${n} from below`, at: b, x: (h) => b - h });
    ends.push({ name: `${k}/${n} from above`, at: b, x: (h) => b + h });
  }
  for (const h of HS) { xs.add(h); xs.add(1 - h); }
  const key = (x) => `f${n}:${r6(x)}`;
  for (const x of [...xs].sort((a, b) => a - b)) {
    const f = I.frames[r6(x)] = await frameAt(key(x), x);
    ok(`${tag}, x ${r6(x)}: the frame is drawn and held still`, f.ok, f);
  }
  await ev('window.__svScrubUp && window.__svScrubUp(), 1');
  const p1 = await planeAt(key(1), 1), p0 = await planeAt(key(0), 0);
  ok(`${tag}: plane 1 at rest and plane 0 are drawn and held still`, p1.ok && p0.ok, { p1, p0 });
  const skip = await gridSkip(key(X0)), src = await compare(key(X0), key(0), win, skip, { tol: DIFF_TOL });
  I.source = src && { over: src.over, px: src.px, max: src.max };
  ok(`${tag}, x ${X0}: the glide's frame is plane 0's picture, its grid lines left out `
    + `(at most ${SOURCE_MAX} pixels apart)`, !!src && src.over <= SOURCE_MAX, I.source);
  const change = async (a, b) => {
    const q = await compare(key(a), key(b), win, null, { tol: DIFF_TOL });
    return q ? q.over : null;
  };
  for (let k = 1; k < n; k++) {
    const b = k / n;
    const below = await change(b - 3 * STEP / 2, b - STEP / 2);
    const across = await change(b - STEP / 2, b + STEP / 2);
    const above = await change(b + STEP / 2, b + 3 * STEP / 2);
    const H = I.handoff[`${k}/${n}`] = { below, across, above };
    const all = across != null && below != null && above != null;
    ok(`${tag}, hand-off at ${k}/${n}: the change across it is at most ${HANDOFF_K} times the larger step beside it`,
      all && across <= HANDOFF_K * Math.max(below, above), H);
    ok(`control: ${tag}, hand-off at ${k}/${n}: each step beside it changes at least ${MOVE_MIN} pixels`,
      below != null && above != null && Math.min(below, above) >= MOVE_MIN, H);
  }
  for (const e of ends) {
    const c = [];
    for (const h of HS) c.push(await change(e.x(h), e.at));
    const E = I.ends[e.name] = { h: HS, change: c };
    const lin = c.every((v) => v != null) && c.slice(1).every((v, i) => v <= LIN_K * c[i]);
    ok(`${tag}, ${e.name}: the frames go to the end's own as the step halves `
      + `(each halving keeps at most ${LIN_K} of the change)`, lin, E);
  }
  // the timing row, from plane 0 at rest (planeAt above)
  const drawnBy = await ev(DRAWN_BY_EV), timed = !drawnBy || /llvmpipe/i.test(drawnBy);
  const warm = [await glideTo(1), await glideTo(0)];
  const wait = (await BUSY.guardWait({ maxWaitMs: QUIET_MS, pollMs: 1000, sleep })).after;
  const runs = [];
  for (let r = 0; r < ROUNDS; r++) runs.push(await glideTo(1), await glideTo(0));
  const g = BUSY.sectionGuard({ timed });
  const iv = runs.flatMap((q) => q.iv), copies = [];
  for (let k = 0; k < n; k++) {
    const v = iv.filter(([, x]) => x > 0 && x < 1 && Math.min(Math.floor(x * n), n - 1) === k).map(([d]) => d);
    copies.push({ n: v.length, median: r1(median(v)) });
  }
  const guard = { wait: +wait.toFixed(2), section: g.note };
  const T = I.timing = { copies, all: r1(median(iv.map(([d]) => d))), bar: COPY_MS[n], drawnBy, guard };
  const shown = warm.concat(runs).every((q) => q.ok) && COPY_MS[n].every((b, k) => copies[k].n > 0);
  ok(`${tag}: the glides of the timing row reach their planes and each timed copy shows a frame`, shown, T);
  COPY_MS[n].forEach((bar, k) => {
    const row = `timing: ${tag}, copy ${k}'s median frame interval over ${ROUNDS} glide pairs is under ${bar} ms`;
    if (timed && g.quiet) ok(row, copies[k].median != null && copies[k].median < bar, T);
    else noCheck.push(`${row}: ${copies[k].median} ms (${timed ? g.why : `drawn by ${drawnBy}`})`);
  });
}
return { pass: fails.length === 0, fails, noCheck, info, guard: BUSY.guardTally() };
