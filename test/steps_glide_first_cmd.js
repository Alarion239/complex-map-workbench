// A glide's first frames off a plane are that plane's picture, a little moved, at every zoom (#2821, #2859): the zoom
// paths are inverted with no offset of order 1/t, which in float32 rounded the points of the first frames (t near 1e-5)
// to cells. The exponential's ((e^{tz} - 1)/t + t) through e^u - 1 (InvOps' EXPM1); cosh's about arsinh 1 and arcosh's
// about √2 (NatPaths.ZOOM) through cosh(arsinh 1 + u) - √2 and arcosh(√2 + u) - arsinh 1 (COSHM, ACOSHM). The scenes:
// - the default example (strip, exp, Möbius), the Plane: Everywhere at the window zoomed ×1/4, ×4, ×20 and ×200 about 0
//   and ×200 about iπ, and Inside regions at ×20;
// - cosh and arcosh, each the one step, no shapes, Everywhere at ×4, ×20 and ×200 about 0.
// For each, the frame at rest on plane z and the glide to the last plane started with the glide clock at 1/60 s a frame
// and held after its first animation frame (the clock then FREEZE: the glide's u stays under U_MAX):
// - the held frame is the inverse pass's (its record's path) at u under U_MAX;
// - its mean channel difference from the frame at rest is at most MEAN_MAX (0..255), and at most FRAC_MAX of its pixels
//   are more than DIFF_TOL apart: the frame is the plane's picture, not cells of it. At ×1/4 only between the strip's ends
//   (the window's middle 0.3 to 0.7 across), where e^z underflows and overflows float32 (|Re z| near 88) and both frames
//   show speckle there, a different one in each. arcosh's only above the real axis (the window's top 0.45), where the
//   frame at rest draws arcosh's cut, z ≤ 1, as a solid line under its hatching and the glide's frame the hatching alone.
//   cosh's and arcosh's at most FRAC_HYP of the pixels apart: their pictures change slowly, so cells differ from the
//   frame at rest by a level or two inside, and show as the plane's lines moved by a cell (arcosh ×4 and ×20).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const MEAN_MAX = 1, FRAC_MAX = 0.005, FRAC_HYP = 0.001, U_MAX = 1e-3;
const FRAME_MS = 1000 / 60, FREEZE = 1e-9;   // the glide's time a frame while it starts, and once held (ms)
const READY = 'typeof __cmwSteps === "function" && !!window.GLR';
const DEF = (s, cy = 0) => ({ shapes: [{ id: 's1', kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}' }, { id: 's2', kind: 'line', a: [0, 0.8], b: [1, 0.8] }], steps: [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }], srcView: { cx: 0, cy, s }, sheets: false });
const ONE = (type, s) => ({ shapes: [], steps: [{ type, params: {}, on: true }], srcView: { cx: 0, cy: 0, s }, sheets: false });
// [name, saved page, scope, the window compared (null: the whole pane), the share of pixels apart allowed]
const MID = { x: [0.3, 0.7], y: [0, 1] }, TOP = { x: [0, 1], y: [0, 0.45] };
const SCENES = [['×1/4', DEF(13), 'all', MID], ['×4', DEF(208), 'all'], ['×20', DEF(1040), 'all'], ['×200', DEF(10400), 'all'], ['×200 about iπ', DEF(10400, Math.PI), 'all'], ['Inside regions, ×20', DEF(1040), 'in']];
for (const type of ['cosh', 'arcosh']) for (const [k, s] of [['×4', 208], ['×20', 1040], ['×200', 10400]]) SCENES.push([`${type} ${k}`, ONE(type, s), 'all', type === 'arcosh' ? TOP : null, FRAC_HYP]);
await view(1440, 900, false, false);
for (const [name, state, scope, win, fracMax = FRAC_MAX] of SCENES) {
  await loadView('steps', 'svfirst' + Date.now(), state);
  await settled({ max: 30000, until: READY });
  await ev(`__cmwSteps({ scope: '${scope}', surf: 'plane', go: 0, now: true }); 1`);
  await settled({ max: 60000, until: '!__cmwSteps().moving && __cmwSteps().ready.ready' });
  ok(`${name}: the frame at rest is still`, await grab(name + 'rest'), null);
  // (started and held in one evaluation: the first animation frame of the glide draws, then the clock all but stops)
  await ev(`(async () => { __cmwSteps({ clock: ${FRAME_MS}, go: ${state.steps.length} }); await new Promise((r) => requestAnimationFrame(() => r())); __cmwSteps({ clock: ${FREEZE} }); return 1; })()`);
  await settled({ max: 60000 });
  ok(`${name}: the held frame is still`, await grab(name + 'first'), null);
  const g = await ev('(g => g && { u: g.u, path: g.path, b: g.b })(__cmwSteps().glide)');
  const cmp = await compare(name + 'first', name + 'rest', win);
  info[name] = { g, cmp };
  ok(`${name}: the held frame is the inverse pass's at u under ${U_MAX}`, !!g && g.path === 'inverse' && g.u > 0 && g.u < U_MAX, g);
  ok(`${name}: the held frame is the plane's picture (mean channel difference at most ${MEAN_MAX}, at most ${fracMax} of its pixels apart)`, !!cmp && cmp.mean <= MEAN_MAX && cmp.frac <= fracMax, cmp);
  await ev('__cmwSteps({ clock: 0, go: 0, now: true }); 1');
  await settled({ max: 60000, until: '!__cmwSteps().moving' });
}
return { pass: fails.length === 0, fails, info };
