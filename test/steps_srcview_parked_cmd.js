// The test hook __cmwSet('srcView', v), wherever the left pane shows V.left (a stage after z at rest: the steps view's
// plane, or the classic view's left stage; leftView), moves V.left too: the two are left as a zoom of the pane leaves
// them once svKeepView has run, the state every way off that plane starts from (#3248). The suites hold a glide's
// frames through __cmwSteps({ x }), which keeps no view, and those frames are drawn with S.srcView: with V.left left
// behind, a plane at rest and a glide frame next to it would be drawn at two scales. The chain z³ − 3z then square root
// on the Landscape, Everywhere, Im heights, the colour plane the last plane, at SCALE px per unit, parked on plane 2:
// - the camera set to SCALE / 4 there, then SCALE: the pane's view (__cmwSteps().win) is the camera's each time;
// - at SCALE / 4, the glide's arrival held at once (u = 1 − NEAR, the frame drawn with S.srcView), then plane 2 parked
//   from it: the two are one picture (within END_FRAC);
// - the camera set back to SCALE on plane 2 parked, read there without leaving it: plane 2 is plane 2 parked at SCALE
//   before any of it, and the arrival held from there is plane 2 parked (each within END_FRAC).
// END_FRAC lies well below what tells the scales apart: the relief is the same at both (Im w₂ over its own plane is
// self-similar), and the white |w₂| = 1 ring is a quarter of the size at SCALE / 4, so plane 2 at SCALE and at SCALE / 4
// differ in about 5.6 % of the pixels, against 0.2 % between two frames of one picture.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views-2 shard (ci/browser_shards.js).
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { grab, compare, wordsOff } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const NEAR = 1e-4;                    // the arrival's place: u = 1 − NEAR
const END_FRAC = 0.01;                // the share of pixels two frames of one picture may differ in (0.0017 and 0.0018 measured)
const SCALE = 300;                    // px per unit: plane 2's window of about ±1.4
const READY = 'typeof __cmwSteps === "function" && !!window.GLR';
const step = (type, params) => ({ type, params: params || {}, on: true });
await view(1440, 900, false, false);
await loadView('steps', 'svparked' + Date.now(), { shapes: [], steps: [step('custom', { expr: 'z^3-3z', cut: 180 }), step('root', { n: 2, cut: 180 })], sheets: false, srcView: { cx: 0, cy: 0, s: SCALE } });
await settled({ max: 30000, until: READY });
await wordsOff();
await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'land', go: 2, now: true }); 1`);
await settled({ max: 60000 });
ok('the Landscape has the Im heights button', await ev(`(() => { const b = document.querySelector('#heightSeg button[data-v="im"]'); if (b) b.click(); return !!b; })()`), null);
await ev(`__cmwSteps({ go: 2, now: true }); 1`);
await settled({ max: 60000 });
const park = async (tag) => {
  await ev('__cmwSteps({ go: 2, now: true }); 1');
  await settled({ max: 60000 });
  ok(`${tag}: plane 2 parked is still`, await grab(tag), null);
};
const arrive = async (tag) => {
  await ev(`__cmwSteps({ x: ${2 - NEAR} }); 1`);
  await settled({ max: 60000 });
  ok(`${tag}: the arrival is still`, await grab(tag), null);
};
// the camera set to s px per unit, parked on plane 2: the pane's view then
const zoom = async (s) => {
  const w = await ev(`(() => { __cmwSet('srcView', { cx: 0, cy: 0, s: ${s} }); return __cmwSteps().win; })()`);
  await settled({ max: 60000 });
  ok(`the camera set to s ${s} on plane 2 parked: the pane shows it (${JSON.stringify(w)})`, Array.isArray(w) && w[0] === 0 && w[1] === 0 && w[2] === s, w);
  return w;
};
await park('p');
info.out = await zoom(SCALE / 4);
await arrive('aq');
await park('pq');
const q = info.quarter = await compare('aq', 'pq');
ok(`s ${SCALE / 4}: the arrival is plane 2 parked at that scale (within ${END_FRAC})`, !!q && q.frac <= END_FRAC, q);
info.back = await zoom(SCALE);
ok(`s ${SCALE} again: plane 2 is still`, await grab('pb'), null);
const pb = info.parked = await compare('pb', 'p');
ok(`s ${SCALE} again: plane 2 parked is plane 2 parked at s ${SCALE} before (within ${END_FRAC})`, !!pb && pb.frac <= END_FRAC, pb);
await arrive('ab');
const ab = info.arrival = await compare('ab', 'pb');
ok(`s ${SCALE} again: the arrival is plane 2 parked (within ${END_FRAC})`, !!ab && ab.frac <= END_FRAC, ab);
return { pass: fails.length === 0, fails, info };
