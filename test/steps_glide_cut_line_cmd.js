// A cut is drawn in a glide's first frames as the plane at rest draws it, whatever the zoom (#2879). One-step scenes of arcosh
// at ×20, ×200 and ×2000 about 0 (its cut z ≤ 1 is the whole real axis across the pane, its branch point off it), the Plane,
// Everywhere: the frame at rest on plane z and the glide to plane 1 held after its first animation frame, its clock at the
// scene's ms a frame (the largest of 1/60 s and 4 ms at which the plane moves under 0.05 px in that frame: u about 2.5e-5 at
// ×20, 3.5e-7 past the rest's 3e-7 at ×200 and ×2000), then FREEZE. Each frame's cut is read by its ink, the pixels within
// INK_TOL (each channel) of the cut's colour, in rows of the pane's middle row (the real axis) and above it:
// - line: the share of the pane's columns with ink in the rows LINE: at rest at least INK_MIN, and in the held frame as many
//   as at rest to within INK_LOSS. A glide frame draws a cut's banks through cutBank, a quarter of the samples a straight
//   bank takes, and strokeCurves lifts the pen across a step longer than CUT_JUMP of the pane, taking it for a jump; at a high
//   zoom the samples of a straight bank near the pane are hundreds of px apart, so the solid line was left out and its
//   hatches alone drawn (the line's rows then carry their bases, 1 or 2 columns in 7), popping in on arrival and out on
//   departure. A chord near the pane longer than that is halved until it is not;
// - hatches: of the rest frame's columns with ink in the hatches' row TIP, at least TIP_KEPT have ink there in the held frame.
//   The plane at rest strokes its hatches every 7 px from the ray's entry into its box widened 1.2 times (drawCuts), and a
//   glide frame stroked them from the branch point's image: where that is off the box, the strokes jumped along the line by
//   the two places' distance modulo 7 px. A glide frame strokes them from the image of that entry (hatchFrom).
// And a bank that bends is one line at a high zoom: cutBank splits a chord that bends until its pieces are flat, and at such a
// zoom a flat piece is still hundreds of px long; each of them is halved as a long chord is. The banks drawn (__cmwCutCurves)
// have no step crossing the pane longer than strokeCurves' jump span (CUT_JUMP, 0.25, of the pane's longer side), where the
// pen would lift, in:
// - arcosh's glide at ×200 and ×2000 parked at the places ARRIVE near its arrival, where its cut's image turns the corner of
//   the half-strip;
// - √z then 1/(w − 1) at rest on plane 2, centred on the image (−0.5, 0.5) of the solid bank (a circle of radius 0.5) at ×1e5
//   and ×1e6 (CURVE).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const INK_TOL = 40, LINE = [-1, 0, 1], TIP = -4, INK_MIN = 0.95, INK_LOSS = 0.02, TIP_KEPT = 0.9, ARRIVE = [0.88, 0.92, 0.96, 0.99];
const FREEZE = 1e-9, U_MAX = 1e-4;   // the held glide's time a frame (ms); the held frame's u
const READY = 'typeof __cmwSteps === "function" && !!window.GLR';
const ONE = (s) => ({ shapes: [], steps: [{ type: 'arcosh', params: {}, on: true }], srcView: { cx: 0, cy: 0, s }, sheets: false });
// [name, saved page, the glide's time a frame while it starts (ms)]
const SCENES = [['×20', ONE(1040), 1000 / 60], ['×200', ONE(10400), 4], ['×2000', ONE(104000), 4]];
// the columns of the kept frame tag (held_frames.js's __heldPx) with a pixel within INK_TOL of the cut's colour in the rows
// mid + dy for dy in rows (mid: the pane's middle row, the real axis)
const inkCols = (tag, rows) => ev(`(() => {
  const c = document.getElementById('canvasL'), W = c.width, H = c.height, P = window.__heldPx[${JSON.stringify(tag)}];
  if (!P) return null;
  const hex = (getComputedStyle(document.documentElement).getPropertyValue('--cut').trim() || '#CC3311').replace('#', '');
  const k = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)), mid = Math.round(H / 2), cols = [];
  for (let x = 0; x < W; x++) {
    for (const dy of ${JSON.stringify(rows)}) {
      const i = 4 * ((mid + dy) * W + x);
      if (Math.abs(P[i] - k[0]) <= ${INK_TOL} && Math.abs(P[i + 1] - k[1]) <= ${INK_TOL} && Math.abs(P[i + 2] - k[2]) <= ${INK_TOL}) { cols.push(x); break; }
    }
  }
  return { W, cols };
})()`);
await view(1440, 900, false, false);
for (const [name, state, ms] of SCENES) {
  await loadView('steps', 'svcutline' + Date.now(), state);
  await settled({ max: 30000, until: READY });
  await ev(`__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }); 1`);
  await settled({ max: 60000, until: '!__cmwSteps().moving && __cmwSteps().ready.ready' });
  ok(`${name}: the frame at rest is still`, await grab(name + 'rest'), null);
  // (started and held in one evaluation: the first animation frame of the glide draws, then the clock all but stops)
  await ev(`(async () => { __cmwSteps({ clock: ${ms}, go: 1 }); await new Promise((r) => requestAnimationFrame(() => r())); __cmwSteps({ clock: ${FREEZE} }); return 1; })()`);
  await settled({ max: 60000 });
  ok(`${name}: the held frame is still`, await grab(name + 'first'), null);
  const g = await ev('(g => g && { u: g.u, path: g.path })(__cmwSteps().glide)');
  const line = await Promise.all(['rest', 'first'].map((t) => inkCols(name + t, LINE)));
  const tips = await Promise.all(['rest', 'first'].map((t) => inkCols(name + t, [TIP])));
  const share = (o) => o && +(o.cols.length / o.W).toFixed(4);
  const on = new Set(tips[1] ? tips[1].cols : []);
  const r = info[name] = { g, line: { rest: share(line[0]), first: share(line[1]) }, tips: tips[0] && { rest: tips[0].cols.length, kept: +(tips[0].cols.filter((x) => on.has(x)).length / Math.max(1, tips[0].cols.length)).toFixed(4) } };
  ok(`${name}: the held frame is the inverse pass's, at u past the rest's and under ${U_MAX}`, !!g && g.path === 'inverse' && g.u > 3e-7 && g.u < U_MAX, g);
  ok(`${name}: at rest the cut's line spans the pane (at least ${INK_MIN} of the columns)`, r.line.rest != null && r.line.rest >= INK_MIN, r.line);
  ok(`${name}: the held frame draws the cut's line as the rest frame does (its columns to within ${INK_LOSS})`, r.line.rest != null && r.line.first != null && r.line.first >= r.line.rest - INK_LOSS, r.line);
  ok(`${name}: the held frame's hatches are where the rest frame's are (at least ${TIP_KEPT} of their columns)`, !!r.tips && r.tips.rest > 0 && r.tips.kept >= TIP_KEPT, r.tips);
  await ev('__cmwSteps({ clock: 0, go: 0, now: true }); 1');
  await settled({ max: 60000, until: '!__cmwSteps().moving' });
}
// each bank's steps between two drawn points whose segment crosses the pane (by slabs): how many, and the longest; with the
// jump span J
const crossing = () => ev(`(() => {
  const c = document.getElementById('canvasL').getBoundingClientRect(), W = c.width, H = c.height, J = 0.25 * Math.max(W, H);
  const cross = (a, b) => {
    let lo = 0, hi = 1;
    for (const [p0, d, sz] of [[a[0], b[0] - a[0], W], [a[1], b[1] - a[1], H]]) {
      if (d === 0) { if (p0 < 0 || p0 > sz) return false; continue; }
      const t0 = -p0 / d, t1 = (sz - p0) / d; lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1));
    }
    return hi >= lo;
  };
  const banks = __cmwCutCurves().map((cv) => {
    let n = 0, max = 0;
    for (let i = 1; i < cv.s.length; i++) { const a = cv.s[i - 1], b = cv.s[i]; if (a && b && cross(a, b)) { n++; max = Math.max(max, Math.hypot(b[0] - a[0], b[1] - a[1])); } }
    return { solid: cv.solid, crossing: n, longest: Math.round(max) };
  });
  return { J: Math.round(J), banks };
})()`);
const oneLine = (name, r) => {
  const solid = r.banks.find((b) => b.solid);
  ok(`${name}: the solid bank crosses the pane`, !!solid && solid.crossing > 0, r);
  ok(`${name}: no step of a bank across the pane is longer than the jump span (${r.J} px)`, r.banks.every((b) => b.longest <= r.J), r);
};
// (arcosh's glide parked near its arrival, ARRIVE, where its cut's image bends round the corner of the half-strip)
for (const [name, state] of SCENES.slice(1)) {
  await loadView('steps', 'svcutarrive' + Date.now(), state);
  await settled({ max: 30000, until: READY });
  await ev(`__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }); 1`);
  await settled({ max: 60000 });
  for (const x of ARRIVE) {
    await ev(`__cmwSteps({ x: ${x} }); 1`);
    await settled({ max: 30000 });
    const r = info[`${name} at ${x}`] = Object.assign({ u: await ev('(g => g && g.u)(__cmwSteps().glide)') }, await crossing());
    oneLine(`${name}, parked at ${x}`, r);
  }
}
const CURVE = (s) => ({ shapes: [], steps: [{ type: 'root', params: { n: 2, cut: 180 }, on: true }, { type: 'mobius', params: { a: '0', b: '1', c: '1', d: '-1' }, on: true }], srcView: { cx: -0.5, cy: 0.5, s }, sv: { at: 2, T: 1, scope: 'all', surf: 'plane' }, sheets: false });
for (const [name, state] of [['curved ×1e5', CURVE(1e5)], ['curved ×1e6', CURVE(1e6)]]) {
  await loadView('steps', 'svcutcurve' + Date.now(), state);
  await settled({ max: 30000, until: READY });
  await settled({ max: 60000 });
  oneLine(name, info[name] = await crossing());
}
return { pass: fails.length === 0, fails, info };
