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
//   the end (H, H/2, H/4) go to the end's own frame (the frame at b; plane 1's frame at rest; at x = 0 the glide's frame
//   at X0), the change falling linearly as the step halves: each halving keeps at most LIN_K of it;
// - the source: the glide's frame at X0 is plane 0's frame at rest (the source picture), the grid lines and axes that
//   plane 0's frame draws over its colour left out (GRID_PX either side): at most SOURCE_MAX pixels apart.
// Each frame's record of the glide (its ops), every change and the source's reading are in info.
// HANDOFF_K is the bar of the decision on #4140 (comment 8107714055). LIN_K: a linear fall keeps 1/2 of the change at
// each halving and a frame that does not go to the end's keeps all of it; the bar sits halfway, 0.75. The readings at
// e9a38a1bd (one run, llvmpipe, Vulkan 1.4.318, 2026-12-27) of the ends that go to their own frame keep 0.20 to 0.62 a
// halving; with the first copy drawn by the REPT op (3 runs, the same readings each, 2026-12-27) every end keeps 0.16 to
// 0.62, and the change across a boundary is 0.27 to 0.81 of the larger step beside it. SOURCE_MAX: a deterministic
// frame read 0 at ×3 and ×5 in all those runs, so 2L = 0.
// Must-fail: at e9a38a1bd the first copy's frames are drawn by the plain ops AFF RAT3 AFF (the front member by sheet
// key, Inverse.order), up to and with the frame at x = 1/n, and every later frame by one REPT op (the first covering
// member in root order), so the frames jump at x = 1/n: across 1/3 211,978 pixels (×3; the steps beside it 2,421 and
// 195; every one of the window's 311,308 pixels moves) and across 1/5 211,537 (×5; 3,966 and 335), and from above 1/3
// the frames at 0.002, 0.001 and 0.0005 keep 212,678, 212,703 and 212,699 pixels apart from the frame at 1/3 (×5 at
// 1/5: 212,657, 212,686, 212,703). The other boundaries read at most 785 across (×5, 3/5; 1,152 beside it).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the steps view (ci/suite_views.js). Prints
// {pass, fails, info}.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const VIEW_W = 1200, VIEW_H = 800;     // px: the page
const SETTLE = 60000;                  // ms: the waits for the page and for the plane
const MARGIN = 0.14;                   // share of the canvas's shorter side left out on every side (the rulers)
const NS = [3, 5];                     // the gallery's repeat counts
const STEP = 0.001;                    // the hand-off's equal steps on the rail
const HS = [0.002, 0.001, 0.0005];     // the steps off an end, halving
const X0 = 1e-6;                       // the glide's frame at the source: H_x within about 1e-6 of the identity, far under a pixel
const GRID_PX = 3;                     // CSS px either side of a grid line of plane 0's frame at rest left out of its row
const HANDOFF_K = 2;
const LIN_K = 0.75;
const SOURCE_MAX = 0;
const MOVE_MIN = 1;
const { PARKED_DRAWN, loadGallery, parkInside } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'parked_kit.js'), 'utf8'))({ ev, settled, exampleNames });
const { grab, compare, UNHELD, DIFF_TOL } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const ready = () => settled({ max: SETTLE, until: 'typeof __cmwExample === "function" && typeof __cmwSteps === "function" && !!window.GLR' });
const PANE_DRAWN = "!(__cmwPaneStatus('L') || { pending: true }).pending";
// the window the rows read, as fractions of the pane
const winOf = async () => {
  const [W, H] = await ev("(() => { const c = document.getElementById('canvasL'); return [c.width, c.height]; })()");
  const m = Math.round(Math.min(W, H) * MARGIN);
  return { x: [m / W, 1 - m / W], y: [m / H, 1 - m / H] };
};
const r6 = (x) => +x.toFixed(6);
// the frame at x on the rail kept as tag, once its glide record is at x and the canvas holds still -> its ops
const frameAt = async (tag, x) => {
  await ev(`__cmwSteps({ x: ${x} }); 1`);
  const st = await settled({ max: SETTLE, until: `(() => { const g = __cmwSteps().glide; return GLR.pendingLinks === 0 && !!g && Math.abs(g.u - ${x}) < 1e-9 && ${PANE_DRAWN} && ${UNHELD}; })()` });
  const still = st.ok && await grab(tag);
  const ops = await ev('(() => { const g = __cmwSteps().glide; return g ? g.ops : null; })()');
  return { x: r6(x), ok: !!still, ops };
};
// the rectangles (device px) within GRID_PX of the grid lines and axes that plane 0's frame at rest draws over its
// colour (Axes.niceStep(110 / scale) apart), in the camera of the glide frame kept as tag
const gridSkip = (tag) => ev(`(() => {
  const g = window.__heldAt[${JSON.stringify(tag)}].g, v = g.view, c = document.getElementById('canvasL'), d = c.width / g.w, st = Axes.niceStep(110 / v.s), r = ${GRID_PX} * d, out = [];
  for (let k = Math.ceil((v.cx - g.w / 2 / v.s) / st); k * st <= v.cx + g.w / 2 / v.s; k++) { const X = (g.w / 2 + (k * st - v.cx) * v.s) * d; out.push([X - r, 0, X + r, c.height]); }
  for (let k = Math.ceil((v.cy - g.h / 2 / v.s) / st); k * st <= v.cy + g.h / 2 / v.s; k++) { const Y = (g.h / 2 - (k * st - v.cy) * v.s) * d; out.push([0, Y - r, c.width, Y + r]); }
  return out;
})()`);
// the frame of plane p at rest kept as tag
const planeAt = async (tag, p) => {
  await ev(`__cmwSteps({ go: ${p}, now: true }); 1`); await settled({ max: SETTLE, until: '!__cmwSteps().anim && !__cmwSteps().play' });
  const st = await settled({ max: SETTLE, until: PARKED_DRAWN });
  return { plane: p, ok: !!(st.ok && await grab(tag)) };
};
for (const n of NS) {
  const tag = `×${n}`;
  await view(VIEW_W, VIEW_H, false, false);
  await go(`http://localhost:${PORT}/test.html?view=steps&ns=rho${Date.now()}&lang=en`);
  await ready();
  await loadGallery(SETTLE);
  await ev(`__cmwRepeat(1, ${n}); 1`); await settled({ max: SETTLE, panes: false });
  await parkInside(SETTLE);
  await ev("__cmwSet('dc', 'phase'), __cmwSteps({ T: 0, bare: true }), 1");
  const st = await settled({ max: SETTLE, until: PARKED_DRAWN });
  ok(`${tag}: the parked plane is drawn`, st.ok, st.busy);
  const win = await winOf(), I = info[tag] = { frames: {}, handoff: {}, ends: {} };
  const ends = [{ name: 'x 0', at: X0, x: (h) => h }, { name: 'x 1', at: 1, x: (h) => 1 - h }];
  const xs = new Set([X0]);
  for (let k = 1; k < n; k++) {
    const b = k / n;
    xs.add(b);
    for (const d of [STEP / 2, 3 * STEP / 2]) { xs.add(b - d); xs.add(b + d); }
    for (const h of HS) { xs.add(b - h); xs.add(b + h); }
    ends.push({ name: `${k}/${n} from below`, at: b, x: (h) => b - h }, { name: `${k}/${n} from above`, at: b, x: (h) => b + h });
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
  ok(`${tag}, x ${X0}: the glide's frame is plane 0's picture, its grid lines left out (at most ${SOURCE_MAX} pixels apart)`, !!src && src.over <= SOURCE_MAX, I.source);
  const change = async (a, b) => {
    const q = await compare(key(a), key(b), win, null, { tol: DIFF_TOL });
    return q ? q.over : null;
  };
  for (let k = 1; k < n; k++) {
    const b = k / n;
    const below = await change(b - 3 * STEP / 2, b - STEP / 2), across = await change(b - STEP / 2, b + STEP / 2), above = await change(b + STEP / 2, b + 3 * STEP / 2);
    const H = I.handoff[`${k}/${n}`] = { below, across, above };
    ok(`${tag}, hand-off at ${k}/${n}: the change across it is at most ${HANDOFF_K} times the larger step beside it`, across != null && below != null && above != null && across <= HANDOFF_K * Math.max(below, above), H);
    ok(`control: ${tag}, hand-off at ${k}/${n}: each step beside it changes at least ${MOVE_MIN} pixels`, below != null && above != null && Math.min(below, above) >= MOVE_MIN, H);
  }
  for (const e of ends) {
    const c = [];
    for (const h of HS) c.push(await change(e.x(h), e.at));
    const E = I.ends[e.name] = { h: HS, change: c };
    const lin = c.every((v) => v != null) && c.slice(1).every((v, i) => v <= LIN_K * c[i]);
    ok(`${tag}, ${e.name}: the frames go to the end's own as the step halves (each halving keeps at most ${LIN_K} of the change)`, lin, E);
  }
}
return { pass: fails.length === 0, fails, info };
