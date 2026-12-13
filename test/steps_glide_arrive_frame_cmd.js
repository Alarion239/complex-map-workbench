// A played glide arrives on the frame its place reaches the plane (#3446): the steps view's glide on the fixed clock
// (a test's SV.clock, CLOCK ms a frame) accumulates its time in floats, and the frame whose time falls just short of
// the glide's length (899.9999999999993 of 900 ms) has the eased place exactly at the plane, ease3(v) rounding to 1.
// That frame must be the arrival: drawn at rest, not as a moving frame at a plane (which draws the glide's surface
// where the glide has none, about 10 levels off rest on average). Two scenes, on the Landscape, Everywhere,
// 1440 x 900:
// - the default page (z, exp, Möbius), the glide z -> w₁ at the scene's scale (×1, srcView s 52) and zoomed in four
//   times: a moving frame at the plane is a flatter relief in other colours;
// - √ then log, the step glide 1 -> 2 at s 300, Im heights, lines, paths and strokes off (#3414's played copies
//   glide): a moving frame at x 2 lacks the copies the rest frame draws.
// In each:
// - every frame drawn at the plane's place (x 1, or x 2) is drawn with the glide ended (no __cmwSteps().anim);
// - the first frame drawn there is the rest frame, within MEAN_MAX of the settled one (held_frames.js's compare: the
//   mean over the pane of each pixel's largest channel difference, 0..255).
// The frames are read in the page as drawn (each animation frame's canvasL, kept as held_frames.js's __heldPx while the
// place changes and for the first AFTER frames at the plane).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const { grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const CLOCK = 1000 / 60;            // ms a frame of the glide's clock (the played glides' rate)
const MEAN_MAX = 0.5;               // the first frame at the plane against the settled rest frame (0..255)
const AFTER = 6;                    // frames kept at the plane
const WAIT = 120000;                // ms
const DRAWN = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const SHAPES = [{ id: 's1', kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}' }, { id: 's2', kind: 'line', a: [0, 0.8], b: [1, 0.8] }, { id: 's3', kind: 'point', p: [0, 0], label: 'z₀' }];
const STEPS = [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }];
const DEFAULT = { shapes: SHAPES, steps: STEPS, alpha: 0.85, from: 0, to: 1 };
const COPIES = { shapes: [], steps: [{ type: 'root', params: { n: 2 }, on: true }, { type: 'log', params: {}, on: true }], from: 1, to: 2, im: true, bare: true };
// [tag, scene, srcView s]
const VIEWS = [['x4', DEFAULT, 52 * 4], ['x1', DEFAULT, 52], ['copies', COPIES, 300]];
const open = async (sc, s) => {
  const ns = 'svaf' + Date.now();
  const st = { v5: true, v6: true, shapes: sc.shapes, steps: sc.steps, srcView: { cx: 0, cy: 0, s } };
  if (sc.alpha) st.alpha = sc.alpha;
  await loadView('steps', ns, st, { lang: 'en' });
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  if (sc.bare) await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); 1`);
  await ev(`__cmwSteps({ scope: 'all', surf: 'land', go: ${sc.from}, now: true }); 1`);
  await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` });
  if (sc.im) {
    await ev(`(document.querySelector('#heightSeg button[data-v="im"]') || {}).click?.(), __cmwSteps({ go: ${sc.from}, now: true }), 1`);
    await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` });
  }
};
// (in the page: each animation frame, canvasL as drawn and the place, kept while the place moves (__heldPx.move) and
// for AFTER frames at the plane to (__heldPx.at0 ...), with each one's place and glide state in __af)
const RECORD = (to) => `(() => { window.__af = { move: null, at: [] }; const K = window.__heldPx || (window.__heldPx = {}); const cv = document.getElementById('canvasL'), c2 = document.createElement('canvas'); c2.width = cv.width; c2.height = cv.height; const g2 = c2.getContext('2d', { willReadFrequently: true }); let last = null; const tick = () => { const q = __cmwSteps(), x = q.x, R = window.__af; if (R.at.length >= ${AFTER}) return; if (x !== last || R.at.length) { g2.drawImage(cv, 0, 0); const d = new Uint8Array(g2.getImageData(0, 0, c2.width, c2.height).data); if (x < ${to}) { K.move = d; R.move = { x }; } else { K['at' + R.at.length] = d; R.at.push({ x, anim: !!q.anim }); } last = x; } requestAnimationFrame(tick); }; requestAnimationFrame(tick); return 1; })()`;
await view(1440, 900, false, false);
for (const [tag, sc, s] of VIEWS) {
  await open(sc, s);
  await ev(RECORD(sc.to));
  await ev(`__cmwSteps({ clock: ${CLOCK} }), __cmwSteps({ go: ${sc.to} }), 1`);
  await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` });
  await settled({ max: WAIT, until: `window.__af.at.length >= ${AFTER}` });
  ok(`${tag}: the rest frame is still`, await grab('rest'), null);
  const R = await ev('window.__af'), r = info[tag] = { lastMove: R.move && Object.assign(R.move, await compare('move', 'rest')), at: [] };
  for (let k = 0; k < R.at.length; k++) r.at.push(Object.assign(R.at[k], await compare('at' + k, 'rest')));
  await ev('__cmwSteps({ clock: 0 }), 1');
  ok(`${tag}: every frame drawn at the plane is drawn with the glide ended`, r.at.length > 0 && r.at.every((a) => !a.anim), r.at);
  ok(`${tag}: the first frame at the plane is within ${MEAN_MAX} of the rest frame`, r.at.length > 0 && r.at[0].mean <= MEAN_MAX, r);
}
return { pass: fails.length === 0, fails, info };
