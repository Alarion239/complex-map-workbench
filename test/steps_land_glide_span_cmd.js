// The steps view's Landscape glide All at once draws every sheet, as the plane it arrives at does (#2320): the span's
// composed map at u carries plane a's surface, and with it the copies of that surface, one per sheet combo of the
// multivalued steps the span crosses (svGlideSheets, GLR.drawLandscape's carry.copies), each faded in over the glide as a
// step's glide fades them (none leaving plane a, whole from u = 1/2), with the seams (svGlideSeams): its cut on plane z
// is a curve, which no band fits, so each seam keeps only where its pair tears at a cut (carryKeep's uSeamPair, #3234).
// The Landscape, Everywhere, Im heights, Playback All at once over the span from plane z to the last plane, which is the
// colour plane (coloured by its own variable), the pane's words off (held_frames.js wordsOff). SCENES: z³ − 3z then
// square root (one multivalued step), and square root then logarithm (two: copies of both steps' combos).
// At u = NEAR, 1/4, MID, 3/4 and 1 − NEAR, each frame drawn as it is and with the principal combo alone
// (__cmwSteps({ glideSheets: 1 }), the K = 1 control):
// - every frame is a carried frame of the span's map (mode 3) from plane z; between the ends it draws copies, none of
//   them seams, and the control none;
// - departure, u = NEAR: the frame is plane z parked, at most END_FRAC of its pixels more than DIFF_TOL apart
//   (held_frames.js), and the copies' alpha is under ALPHA_NEAR;
// - the copies' alpha never falls as u grows (u = 0.05, 0.1, ..., 0.95, each OFF past it) and is 1 from u = 1/2 on;
// - arrival, u = 1 − NEAR: the frame is the last plane parked, at most END_FRAC apart, and the control at least MISS
//   further from it (the other sheets' part of the relief is missing); and it is bare (no surface) where the parked
//   plane has surface in at most SLIT_MAX pixels: the slit along the cut's image is a hairline; and the seams leave no
//   more of it bare than the frame without them (__cmwSteps({ glideSeams: 0 })), and for square root then logarithm at
//   least SLIT_CLOSE pixels less (its seams, one a step, close 870; seams turning every step's cut close 147);
// - every zoom: the arrival again at the scene's scale times each of ZOOMS, the frame the last plane parked at that
//   scale, at most END_FRAC apart: the glide lands on the plane's sheets at every scale.
// A scene's arrival rows are judged at the scales it lists in gate (1: its own scale, with the slit); at the others its
// numbers are information. Square root then logarithm lands short of plane 2 at its own scale and at ×¼: the copies'
// cap drops the farthest of the two steps' combos (#3242), the copies cover the log's sheets within ±W alone while
// plane 2 draws its whole window (#3243, a step glide's too), and the seams close part of the slits along the cuts'
// images, one seam a step (#3264).
// Both scenes' spans have an inverse plan, so their key is the Plane's span key (plane z's at u = 0). A span with none
// keeps plane b's key from u = 0 (svLandSpanKeyed), which these rows do not reach.
// (A thread held at a whole x is at rest on that plane, span or none (svParked): the places held are off them, MID
// rather than 1/2, and the alpha's u each OFF past k / 20.)
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { grab, compare, wordsOff } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const NEAR = 1e-4;                    // the glide's places near its ends: u and 1 − u
const END_FRAC = 0.01;                // the share of pixels a frame near an end may differ from that end's plane
const MISS = 0.03;                    // how much further from it the control is, at least
const ALPHA_NEAR = 0.01;              // the copies' alpha leaving plane z, at most
const SLIT_MAX = 600;                 // arrival: the pixels bare where the parked plane has surface (the slit; 266 for z³ − 3z then √)
const SLIT_CLOSE = 500;               // arrival: the pixels of the slit the seams close for square root then logarithm, at least
const SAT = 30;                       // a surface pixel's saturation (max − min channel) is over it; floor and paper are grey
const ZOOMS = [0.25, 4];              // the arrival again at these multiples of the scene's scale
const MID = 0.55, OFF = 1e-3;         // the glide's middle place held, and the alpha's places past k / 20 (off a whole x)
const READY = 'typeof __cmwSteps === "function" && !!window.GLR';
const step = (type, params) => ({ type, params: params || {}, on: true });
const ROOT = step('root', { n: 2, cut: 180 }), CUBIC = step('custom', { expr: 'z^3-3z', cut: 180 }), LOG = step('log', { cut: 180, k: 0 });
// (each scene's px per unit: a window of its last plane that the principal sheet leaves part of to the others; the
// logarithm's principal sheet is the strip |Im w| < π, so its window is taller than 2π)
const SCENES = [{ name: 'z³ − 3z then square root', steps: [CUBIC, ROOT], scale: 300, gate: [1, 0.25, 4] }, { name: 'square root then logarithm', steps: [ROOT, LOG], scale: 75, gate: [4], close: SLIT_CLOSE }];
await view(1440, 900, false, false);
const carried = async () => JSON.parse(await ev('JSON.stringify((({ u, s, copies, copyAlpha, map, sheetCopies }) => ({ u, s, copies, copyAlpha, mode: map && map.mode, seams: (sheetCopies || []).filter((c) => c.seam).length, opaque: (sheetCopies || []).filter((c) => c.seam && (c.alpha == null || c.alpha >= 1)).length }))(__cmwLandCarry() || {}))'));
// the pixels bare (saturation SAT or less) in the kept frame tag where the kept frame ref shows surface
const bare = (tag, ref) => ev(`(() => { const A = window.__heldPx[${JSON.stringify(tag)}], B = window.__heldPx[${JSON.stringify(ref)}]; const sat = (P, i) => Math.max(P[i], P[i + 1], P[i + 2]) - Math.min(P[i], P[i + 1], P[i + 2]) > ${SAT}; let n = 0; for (let i = 0; i < A.length; i += 4) if (!sat(A, i) && sat(B, i)) n++; return n; })()`);
// the chain steps on the Landscape, Im heights, at scale px per unit, parked on plane k
const open = async (steps, scale) => {
  await loadView('steps', 'landspan' + Date.now(), { shapes: [], steps, sheets: false, srcView: { cx: 0, cy: 0, s: scale } });
  await settled({ max: 30000, until: READY });
  await wordsOff();
  await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
  await settled({ max: 60000 });
  await ev(`(document.querySelector('#heightSeg button[data-v="im"]') || {}).click?.(), 1`);
  await settled({ max: 60000 });
};
const park = async (k, tag) => {
  await ev(`__cmwSteps({ span: null, go: ${k}, now: true }); 1`);
  await settled({ max: 60000 });
  ok(`${tag}: plane ${k} parked is still`, await grab(tag), null);
};
// the span's glide (All at once, plane z to plane n) held at u with the copies drawn as they are (k 0) or the principal
// combo alone (k 1): its frame held as tag
const at = async (n, u, k, tag) => {
  await ev(`__cmwSteps({ order: 'all', span: [0, ${n}], glideSheets: ${k}, x: ${n * u} }); 1`);
  await settled({ max: 60000 });
  ok(`${tag}: the frame is still`, await grab(tag), null);
  return carried();
};
for (const c of SCENES) {
  const r = info[c.name] = {}, n = c.steps.length;
  await open(c.steps, c.scale);
  await park(n, `${c.name} pb`);
  await park(0, `${c.name} pa`);
  for (const u of [NEAR, 0.25, MID, 0.75, 1 - NEAR]) {
    const all = await at(n, u, 0, `${c.name} u${u}`), one = await at(n, u, 1, `${c.name} k${u}`);
    r[`u ${u}`] = { all, one };
    ok(`${c.name}, u = ${u}: a carried frame of the span's map (mode 3) from plane z`, all.s === 0 && all.mode === 3 && one.mode === 3, r[`u ${u}`]);
    // (at u = NEAR the copies' alpha is under copyAlphaMin: they draw nothing, and the seams draw only the opaque ones, the
    // principal sheet's, one a multivalued step: copies drawn = opaque seams)
    ok(`${c.name}, u = ${u}: the other sheets' copies are drawn with their seams, and with the principal combo alone (K = 1) none`, (u === NEAR ? all.copies === all.opaque && all.opaque > 0 : all.copies > all.seams) && all.seams > 0 && one.copies === 0, r[`u ${u}`]);
  }
  const dep = r.departure = await compare(`${c.name} u${NEAR}`, `${c.name} pa`);
  ok(`${c.name}, u = ${NEAR}: the frame is plane z parked (within ${END_FRAC})`, !!dep && dep.frac <= END_FRAC, dep);
  ok(`${c.name}, u = ${NEAR}: the copies' alpha is under ${ALPHA_NEAR}`, r[`u ${NEAR}`].all.copyAlpha < ALPHA_NEAR, r[`u ${NEAR}`].all);
  const al = r.alpha = [];
  for (let k = 1; k < 20; k++) {
    await ev(`__cmwSteps({ glideSheets: 0, x: ${n * (k / 20 + OFF)} }); 1`);
    await settled({ max: 60000 });
    al.push((await carried()).copyAlpha);
  }
  ok(`${c.name}: the copies' alpha never falls from u = 0.05 to 0.95, and is 1 from u = 0.5 on`, al.every((v, k) => typeof v === 'number' && (k === 0 || v >= al[k - 1]) && (k < 9 || v === 1)), al);
  const arr = r.arrival = { all: await compare(`${c.name} u${1 - NEAR}`, `${c.name} pb`), one: await compare(`${c.name} k${1 - NEAR}`, `${c.name} pb`) };
  if (c.gate.includes(1)) ok(`${c.name}, u = ${1 - NEAR}: the frame is plane ${n} parked (within ${END_FRAC})`, !!arr.all && arr.all.frac <= END_FRAC, arr);
  ok(`${c.name}, u = ${1 - NEAR}: the control is at least ${MISS} further from it`, !!arr.all && !!arr.one && arr.one.frac >= arr.all.frac + MISS, arr);
  const slit = r.slit = await bare(`${c.name} u${1 - NEAR}`, `${c.name} pb`);
  if (c.gate.includes(1)) ok(`${c.name}, u = ${1 - NEAR}: bare where plane ${n} parked has surface in at most ${SLIT_MAX} pixels (the slit along the cut's image)`, slit <= SLIT_MAX, slit);
  await ev(`__cmwSteps({ glideSeams: 0 }); 1`);
  await at(n, 1 - NEAR, 0, `${c.name} s${1 - NEAR}`);
  await ev(`__cmwSteps({ glideSeams: null }); 1`);
  const slit0 = r.slitNoSeams = await bare(`${c.name} s${1 - NEAR}`, `${c.name} pb`);
  ok(`${c.name}, u = ${1 - NEAR}: the seams leave ${c.close ? `at least ${c.close} pixels less` : 'no more'} bare where plane ${n} parked has surface than the frame without them`, slit <= slit0 - (c.close || 0), { slit, slit0 });
  // every zoom: the arrival against the last plane parked at that scale
  for (const z of ZOOMS) {
    const tag = `${c.name} ×${z}`;
    await ev(`__cmwSteps({ span: null }); __cmwSet('srcView', { cx: 0, cy: 0, s: ${c.scale * z} }); 1`);
    await park(n, `${tag} pb`);
    await at(n, 1 - NEAR, 0, `${tag} u${1 - NEAR}`);
    const z1 = r[`arrival ×${z}`] = await compare(`${tag} u${1 - NEAR}`, `${tag} pb`);
    if (c.gate.includes(z)) ok(`${tag}, u = ${1 - NEAR}: the frame is plane ${n} parked (within ${END_FRAC})`, !!z1 && z1.frac <= END_FRAC, z1);
  }
}
return { pass: fails.length === 0, fails, info };
