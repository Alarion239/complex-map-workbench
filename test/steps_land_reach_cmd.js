// The steps view's carried Landscape reaches the window of the plane it arrives at (#3243): the outer far ring's radius
// and a pole's or branch point's patch's inner radius grow toward it (svLandReach, svLandReachPatch), to the float32
// bound of the values on the way. 1440 x 900, the Landscape, Everywhere, Im heights, the colour plane the last plane,
// lines and paths off, the pane's words off (held_frames.js wordsOff). The arrival is u = 1 − NEAR; "plane b" is plane b
// parked; a stray pixel is one of surface (saturation over SAT) in a frame where plane b parked shows none, which is
// where a cell placed past float32's reach (an overflow turned finite) would stand.
// - A, √ then log at s ZOOM (×¼ of 75: plane 2's box is ±23 in Re w₂ = ln |w₁|, past the far rings' reach of a thousand
//   box sizes, ln 4.6e4 = 10.7, and the log's point's patch from 1e-4 of a cell, ln 1.8e-5 = −10.9), the window's
//   sheets drawn (S.sheetW SHEETS, as the "sheets ±" choice): the step glide 1 → 2 arrives within END_FRAC of plane 2
//   and has at most STRAY_MAX stray pixels. Recorded (info, not checked): the same at the default sheets ±2, where the
//   log's sheets past ±2 are missing; the All-at-once span 0 → 2 (its copies are capped, #3242); and the step glide at
//   s ZOOM / 2 (×⅛), where the box's ±46 lies past the reach's bound (ln 1e18 = 41.4).
// - B, z² then log, the All-at-once span 0 → 2 at s ZOOM / 2 (×⅛): the carry is from plane z, and the outer ring's reach
//   stops before |z|² passes F32_STAGE_MAX (1e18), at |z| under 1e9 (its radius between 1e8 and BOUND_R), short of the
//   box's ±46 (ln |z|² = 41.4 at the bound); at its arrival the outer ring's kept triangles are each within CHORD_PX of
//   the exact surface on the screen (__cmwLandChordPx) and the frame has at most STRAY_MAX stray pixels: nothing is
//   drawn past the bound.
// - D, the span 0 → 2 from plane z at s ZOOM, z² then log and the custom formula z⁴/(z³ + 1) then log (whose inner z⁴
//   passes float32 long before its value, near z, does; the reach reads the formula's inner terms, svLandInner, and stops
//   there: past it a renderer may drop the overflow as NaN, llvmpipe, or place it finite and far off, SwiftShader, 779 px):
//   at the arrival, every far ring's place whose place on the CPU in float64 lies in the box is drawn by the GPU
//   (GLR.landCarryBits, float32: none left out as not finite, gaps 0) and within a device px of it on the screen
//   (__cmwLandPlacePx). The pole patches' places are recorded (about a zero of the span's homotopy at its t, whose place
//   float32's t moves; G's one about the pole at 0 lies on the log's cut, Im w = π, which float32 rounds to its other
//   side), as are the arrival's pixels off plane 2. B, E, F and G's far ring places are held to the same, F's within a
//   device px recorded only. (A span's frame at u = 1/2 is drawn without a carried Landscape here: recorded.)
// - E, z^{-3} + z + 10⁻³⁰ z̄ then log, coloured from plane z (the carry from plane z, the formula at rest on the way), the
//   step glide 1 → 2 at s ZOOM: the GPU forms a negative power as (1/z)^3, never z³, so the formula's terms do not cap
//   the outer ring's reach where z grows: past NEG_R (the window's Re ±23 is |z| up to 1e10), and every far ring's place
//   the GPU drew is within a device px of the CPU's. (The term in z̄ keeps the formula from being read as a rational map,
//   which the GPU would draw by its numerator's Horner sums, z⁴: G.)
// - G, z^{-3} + z then log, the span 0 → 2 from plane z at s ZOOM: a rational map (z⁴ + 1)/z³, whose Horner sums and
//   moving path form z⁴; at the arrival every far ring's place is drawn (none left out, not finite) and within a device px of the CPU's.
// - F, 1/z + 10⁻³⁰ z̄ (a straight-line homotopy, (1 − t) z + t/z) then z⁴/(z³ + 1), the span 0 → 2 from plane z at s
//   ZOOM: mid-span the second step's input is about (1 − t) z, so its z⁴ caps the outer ring's reach under F_R, where at
//   rest (1/z) it would not; its arrival's places are recorded.
// - C, √ then 1/z at s ZOOM: the reciprocal brings the far plane back to 0, in the window, so the outer ring grows to its
//   bound (past GROWN_R, its cells a step of ln(R₁/R)/95 in ln r); a circle of radius r goes to one of 1/r and a ray to a
//   ray, so its cells draw no facet: at u = 1/2 and at the arrival, the outer ring's kept triangles are each within
//   CHORD_PX of the exact surface on the screen, and the arrival has at most STRAY_MAX stray pixels.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views-2 shard (ci/browser_shards.js).
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { grab, compare, wordsOff } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const NEAR = 1e-4;                    // the glide's place near its end: u = 1 − NEAR
const END_FRAC = 0.01;                // the share of pixels the arrival may differ from plane b parked
const SAT = 30;                       // a surface pixel's saturation (max − min channel) is over it; floor and paper are grey
const STRAY_MAX = 500;                // stray pixels a frame may show: the relief's edge, a device px wide (113 to 272 measured); a cell placed wrong covers thousands
const ZOOM = 18.75;                   // px per unit: ×¼ of the scene's 75
const SHEETS = 3;                     // the log's sheets each side of the principal one plane 2's window shows at ZOOM (|Im w₂| ≤ 19 < 7π)
const BOUND_R = 1e10;                 // B: the outer ring's reach stops below this (|z|² of the next plane past 1e18 at 1e9)
const GROWN_R = 1e15;                 // C: the outer ring has grown past this
const NEG_R = 1e8;                    // E: z^{-3} + z then log: the outer ring's reach is past this (the window's Re ±23 is |z| to 1e10)
const F_R = 1e9;                      // F: the outer ring's reach stays under this (z⁴ of (1 − t) z passes 1e18 at |z| about 4e4)
const CHORD_PX = 1;                   // C: the outer ring's kept triangles within this of the exact surface (css px)
const READY = 'typeof __cmwSteps === "function" && !!window.GLR';
const step = (type, params) => ({ type, params: params || {}, on: true });
const ROOT = step('root', { n: 2, cut: 180 }), LOG = step('log', { cut: 180, k: 0 }), SQ = step('pown', { n: 2 }), RECIP = step('recip'), QUART = step('custom', { expr: '\\frac{z^4}{z^3+1}', cut: 180 }), NEGP = step('custom', { expr: 'z^{-3}+z', cut: 180 }), NEGX = step('custom', { expr: 'z^{-3}+z+10^{-30}\\overline{z}', cut: 180 }), LINF = step('custom', { expr: '\\frac{1}{z}+10^{-30}\\overline{z}', cut: 180 });
await view(1440, 900, false, false);
const carried = async () => JSON.parse(await ev('JSON.stringify((({ u, s, copies, far, polar }) => ({ u, s, copies, far, polar }))(__cmwLandCarry() || {}))'));
// the pixels of the kept frame tag that show surface where the kept frame ref shows none
const strays = (tag, ref) => ev(`(() => { const A = window.__heldPx[${JSON.stringify(tag)}], B = window.__heldPx[${JSON.stringify(ref)}]; const sat = (P, i) => Math.max(P[i], P[i + 1], P[i + 2]) - Math.min(P[i], P[i + 1], P[i + 2]) > ${SAT}; let n = 0; for (let i = 0; i < A.length; i += 4) if (sat(A, i) && !sat(B, i)) n++; return n; })()`);
// the chain steps on the Landscape at scale s, Im heights, sheets ± W, parked on plane 2 and kept as tag
const open = async (steps, s, W, tag) => {
  await loadView('steps', 'landreach' + Date.now(), { shapes: [], steps, sheets: false, sheetW: W, srcView: { cx: 0, cy: 0, s } });
  await settled({ max: 30000, until: READY });
  await wordsOff();
  await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
  await settled({ max: 60000 });
  ok(`${tag}: the Landscape has the Im heights button`, await ev(`(() => { const b = document.querySelector('#heightSeg button[data-v="im"]'); if (b) b.click(); return !!b; })()`), null);
  await settled({ max: 60000 });
  await ev('__cmwSteps({ span: null, go: 2, now: true }); 1');
  await settled({ max: 60000 });
  ok(`${tag}: plane 2 parked is still`, await grab(tag), null);
};
// the step glide 1 → 2 (span null) or the span 0 → 2 held at u, kept as tag, with its carry
const hold = async (span, u, tag) => {
  await ev(span ? `__cmwSteps({ order: 'all', span: [0, 2], x: ${2 * u} }); 1` : `__cmwSteps({ span: null, x: ${1 + u} }); 1`);
  await settled({ max: 60000 });
  ok(`${tag}: the frame is still`, await grab(tag), null);
  return carried();
};
// the GPU's places of the far rings and pole patches against the CPU's (__cmwLandPlacePx at a device px): {pts, gaps, off, worst}
// summed over the far rings (the grids the reach grows), and each grid's
const places = async () => {
  const g = JSON.parse(await ev('JSON.stringify(__cmwLandPlacePx(1 / (window.devicePixelRatio || 1)))')) || {}, v = Object.entries(g).filter(([k]) => k.startsWith('far')).map(([, x]) => x);
  return { pts: v.reduce((t, x) => t + x.pts, 0), gaps: v.reduce((t, x) => t + x.gaps, 0), off: v.reduce((t, x) => t + x.off, 0), worst: Math.max(0, ...v.map((x) => x.worst)), grids: g };
};
const arrive = async (span, tag, ref) => {
  const c = await hold(span, 1 - NEAR, tag);
  return { off: (await compare(tag, ref)).frac, strays: await strays(tag, ref), copies: c.copies, s: c.s, reach: c.far && c.far.length > 1 ? c.far[1][3] : null, patches: (c.polar || []).map((q) => [+q[2].toPrecision(3), +q[3].toPrecision(3), q[4] || 96]), places: await places() };
};

// A: √ then log
{
  const r = info.A = {};
  await open([ROOT, LOG], ZOOM, SHEETS, 'A p2');
  const a = r.step = await arrive(false, 'A step', 'A p2');
  ok(`A: √ then log at s ${ZOOM}, sheets ±${SHEETS}: the step glide arrives within ${END_FRAC} of plane 2 parked`, a.off <= END_FRAC, a);
  ok(`A: its arrival has at most ${STRAY_MAX} stray pixels`, a.strays <= STRAY_MAX, a);
  r.span = await arrive(true, 'A span', 'A p2');
  await ev('__cmwSteps({ span: null, order: \'step\' }); 1');
  await open([ROOT, LOG], ZOOM, 2, 'A2 p2');
  r.stepSheets2 = await arrive(false, 'A2 step', 'A2 p2');
  await open([ROOT, LOG], ZOOM / 2, SHEETS, 'A8 p2');
  r.stepEighth = await arrive(false, 'A8 step', 'A8 p2');
}
// B: z² then log, the span from plane z, at ×⅛
{
  const r = info.B = {};
  await open([SQ, LOG], ZOOM / 2, 2, 'B p2');
  const a = r.arrival = await arrive(true, 'B span', 'B p2');
  const ch = JSON.parse(await ev(`JSON.stringify(__cmwLandChordPx({ tol: ${CHORD_PX} }))`)), far = ch && (ch.far1 || null);
  r.far = far && { tris: far.tris, off: far.off, worst: far.worst, at: far.at };
  await ev('__cmwSteps({ span: null, order: \'step\' }); 1');
  ok(`B: z² then log, the span from plane z at s ${ZOOM / 2}: the outer ring's reach stops at the float32 bound of |z|² (between 1e8 and ${BOUND_R})`, a.s === 0 && a.reach > 1e8 && a.reach < BOUND_R, r);
  ok(`B: at its arrival, the outer ring's kept triangles are each within ${CHORD_PX} css px of the exact surface`, !!far && far.tris > 0 && far.off === 0, r);
  ok(`B: its arrival has at most ${STRAY_MAX} stray pixels`, a.strays <= STRAY_MAX, r);
  ok(`B: at the bound, every far ring's place is drawn (none left out, not finite) and within a device px of the CPU's`, a.places.pts > 0 && a.places.off === 0 && a.places.gaps === 0, a.places);
}
// D: the span from plane z, z² then log and z⁴/(z³ + 1) then log, at ×¼
for (const [name, steps] of [['z² then log', [SQ, LOG]], ['z⁴/(z³ + 1) then log', [QUART, LOG]]]) {
  const r = info['D ' + name] = {};
  await open(steps, ZOOM, 2, `D ${name} p2`);
  const mid = await hold(true, 0.5, `D ${name} mid`);
  r.mid = { reach: mid.far && mid.far.length > 1 ? mid.far[1][3] : null, places: await places() };
  r.arrival = await arrive(true, `D ${name} span`, `D ${name} p2`);
  await ev('__cmwSteps({ span: null, order: \'step\' }); 1');
  ok(`D: ${name}, the span from plane z at s ${ZOOM}, at its arrival: every far ring's place is drawn (none left out, not finite) and within a device px of the CPU's`, r.arrival.places.pts > 0 && r.arrival.places.off === 0 && r.arrival.places.gaps === 0, r.arrival);
}
// E: z^{-3} + z + 10⁻³⁰ z̄ then log (not a rational map, so the GPU draws the formula itself, its z^{-3} as (1/z)^3),
// coloured from plane z (T 0: the carry is from plane z, the formula at rest on the way), the step glide 1 → 2, at ×¼
{
  const r = info.E = {};
  await open([NEGX, LOG], ZOOM, 2, 'E p2');
  await ev('__cmwSteps({ T: 0 }); 1');
  await settled({ max: 60000 });
  ok('E p2: plane 2 coloured from plane z is still', await grab('E p2'), null);
  r.arrival = await arrive(false, 'E step', 'E p2');
  ok(`E: z^{-3} + z + 10⁻³⁰ z̄ then log from plane z, the step glide at s ${ZOOM}: the outer ring's reach is past ${NEG_R} (the formula's 1/z, which the GPU forms, does not cap it)`, r.arrival.s === 0 && r.arrival.reach > NEG_R, r.arrival);
  ok('E: at its arrival, every far ring\'s place is drawn (none left out, not finite) and within a device px of the CPU\'s', r.arrival.places.pts > 0 && r.arrival.places.off === 0 && r.arrival.places.gaps === 0, r.arrival.places);
}
// G: z^{-3} + z then log, the span from plane z, at ×¼: a rational map, (z⁴ + 1)/z³, which the GPU draws as one (its
// Horner sums form z⁴) and, as it moves, by its path
{
  const r = info.G = {};
  await open([NEGP, LOG], ZOOM, 2, 'G p2');
  r.arrival = await arrive(true, 'G span', 'G p2');
  await ev('__cmwSteps({ span: null, order: \'step\' }); 1');
  ok(`G: z^{-3} + z then log, the span from plane z at s ${ZOOM}, at its arrival: every far ring's place is drawn (none left out, not finite) and within a device px of the CPU's`, r.arrival.places.pts > 0 && r.arrival.places.off === 0 && r.arrival.places.gaps === 0, r.arrival.places);
}
// F: a straight-line step (1/z + 10⁻³⁰ z̄) then z⁴/(z³ + 1), the span from plane z, at ×¼
{
  const r = info.F = {};
  await open([LINF, QUART], ZOOM, 2, 'F p2');
  r.arrival = await arrive(true, 'F span', 'F p2');
  await ev('__cmwSteps({ span: null, order: \'step\' }); 1');
  ok(`F: 1/z + 10⁻³⁰ z̄ then z⁴/(z³ + 1), the span from plane z at s ${ZOOM}: the outer ring's reach stays under ${F_R} (z⁴ of the first step's value mid-span, about (1 − t) z)`, r.arrival.s === 0 && r.arrival.reach < F_R, r.arrival);
  ok('F: at its arrival, every far ring\'s place is drawn (none left out, not finite)', r.arrival.places.pts > 0 && r.arrival.places.gaps === 0, r.arrival.places);
  // (how far its places are off is recorded: at the arrival its first step is (1 − t) z + t/z, and float32's t moves
  // (1 − t) z by a few thousandths of a unit at the ring's radius, as the pole patches' places in D)
}
// C: √ then 1/z
{
  const r = info.C = {};
  await open([ROOT, RECIP], ZOOM, 2, 'C p2');
  for (const [k, u] of [['mid', 0.5], ['arrival', 1 - NEAR]]) {
    const c = await hold(false, u, `C ${k}`);
    const ch = JSON.parse(await ev(`JSON.stringify(__cmwLandChordPx({ tol: ${CHORD_PX} }))`));
    const far = ch && (ch.far1 || null);
    r[k] = { reach: c.far && c.far.length > 1 ? c.far[1][3] : null, far: far && { tris: far.tris, off: far.off, worst: far.worst, at: far.at }, strays: await strays(`C ${k}`, 'C p2') };
    ok(`C: √ then 1/z at u = ${u}: the outer ring has grown (past ${GROWN_R})`, r[k].reach > GROWN_R, r[k]);
    ok(`C: at u = ${u}, the outer ring's kept triangles are each within ${CHORD_PX} css px of the exact surface`, !!far && far.tris > 0 && far.off === 0, r[k]);
  }
  ok(`C: its arrival has at most ${STRAY_MAX} stray pixels`, r.arrival.strays <= STRAY_MAX, r.arrival);
}
return { pass: fails.length === 0, fails, info };
