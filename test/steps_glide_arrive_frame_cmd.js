// A played glide arrives on the frame its place reaches the plane (#3446): the steps view's glide on the fixed clock (a
// test's SV.clock, CLOCK ms a frame) accumulates its time in floats, and the frame whose time falls just short of the
// glide's length (899.9999999999993 of 900 ms) has the eased place exactly at the plane, ease3(v) rounding to 1. That
// frame must be the arrival: drawn at rest, not as a moving frame at a plane (which draws the glide's surface where the
// glide has none: a flatter relief in other colours, 97k px apart at ×4). The default page (z, exp, Möbius) on the
// Landscape, Everywhere, 1440 x 900, the glide z -> w₁ at the scene's scale (×1, srcView s 52) and zoomed in four times:
// - every frame drawn at the plane's place (x 1) is drawn with the glide ended (no __cmwSteps().anim);
// - the first frame drawn there is the rest frame, within MEAN_MAX of the settled one (held_frames' measure: each
//   pixel's largest channel difference, 0..255, over the pane); at fcab52388 it was a mean of 11.87 at ×4 and 10.02 at ×1.
// The frames are read in the page as drawn (each animation frame's canvasL, kept while the place changes and for the
// first AFTER frames at the plane).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const CLOCK = 1000 / 60;            // ms a frame of the glide's clock (the played glides' rate)
const MEAN_MAX = 0.5;               // the first frame at the plane against the settled rest frame (0..255)
const AFTER = 6;                    // frames kept at the plane
const VIEWS = [['x4', 4], ['x1', 1]];
const WAIT = 120000;                // ms
const DRAWN = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const SHAPES = [{ id: 's1', kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}' }, { id: 's2', kind: 'line', a: [0, 0.8], b: [1, 0.8] }, { id: 's3', kind: 'point', p: [0, 0], label: 'z₀' }];
const STEPS = [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }];
const open = async (f) => {
  const ns = 'svaf' + Date.now();
  const st = { v3: true, v4: true, v5: true, v6: true, alpha: 0.85, shapes: SHAPES, steps: STEPS, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 52 * f } };
  await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  await ev(`__cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
  await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` });
};
// (in the page: each animation frame, canvasL as drawn and the place, kept while the place moves and for AFTER frames at 1)
const RECORD = `(() => { window.__af = { move: null, at: [] }; const cv = document.getElementById('canvasL'), c2 = document.createElement('canvas'); c2.width = cv.width; c2.height = cv.height; const g2 = c2.getContext('2d', { willReadFrequently: true }); let last = null; const tick = () => { const q = __cmwSteps(), x = q.x, R = window.__af; if (R.at.length >= ${AFTER}) return; if (x !== last || R.at.length) { g2.drawImage(cv, 0, 0); const d = new Uint8Array(g2.getImageData(0, 0, c2.width, c2.height).data); if (x < 1) R.move = { x, d }; else R.at.push({ x, d, anim: !!q.anim }); last = x; } requestAnimationFrame(tick); }; requestAnimationFrame(tick); return 1; })()`;
// (in the page: frames against the settled rest frame, canvasL now)
const COMPARE = `(() => { const cv = document.getElementById('canvasL'), c2 = document.createElement('canvas'); c2.width = cv.width; c2.height = cv.height; const g = c2.getContext('2d'); g.drawImage(cv, 0, 0); const rest = g.getImageData(0, 0, c2.width, c2.height).data; const cmp = (a) => { let s = 0, n = 0; for (let i = 0; i < a.length; i += 4) { const d = Math.max(Math.abs(a[i] - rest[i]), Math.abs(a[i + 1] - rest[i + 1]), Math.abs(a[i + 2] - rest[i + 2])); s += d; if (d > 8) n++; } return { mean: +(s / (a.length / 4)).toFixed(3), over8: n }; }; const R = window.__af; const out = { lastMove: R.move ? Object.assign({ x: R.move.x }, cmp(R.move.d)) : null, at: R.at.map((a) => Object.assign({ x: a.x, anim: a.anim }, cmp(a.d))) }; window.__af = null; return out; })()`;
await view(1440, 900, false, false);
for (const [tag, f] of VIEWS) {
  await open(f);
  await ev(RECORD);
  await ev(`__cmwSteps({ clock: ${CLOCK} }), __cmwSteps({ go: 1 }), 1`);
  await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` });
  await settled({ max: WAIT, until: `window.__af.at.length >= ${AFTER}` });
  const r = info[tag] = await ev(COMPARE);
  await ev('__cmwSteps({ clock: 0 }), 1');
  ok(`${tag}: every frame drawn at the plane is drawn with the glide ended`, r.at.length > 0 && r.at.every((a) => !a.anim), r.at);
  ok(`${tag}: the first frame at the plane is within ${MEAN_MAX} of the rest frame`, r.at.length > 0 && r.at[0].mean <= MEAN_MAX, r);
}
return { pass: fails.length === 0, fails, info };
