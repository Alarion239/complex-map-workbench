// A glide's first frames off a plane are that plane's picture, a little moved, at every zoom (#2821): the exponential's
// zoom path ((e^{tz} - 1)/t + t) is inverted through e^u - 1 (InvOps' EXPM1), with no offset of order 1/t, which in float32
// rounded the points of the first frames (t near 1e-5) to cells. The default example (strip, exp, Möbius), the Plane:
// Everywhere at the window zoomed ×1/4, ×4, ×20 and ×200 about 0 and ×200 about iπ, and Inside regions at ×20. For each,
// the frame at rest on plane z and the glide to the last plane started with the glide clock at 1/60 s a frame and held
// after its first animation frame (the clock then FREEZE: the glide's u stays under U_MAX):
// - the held frame is the inverse pass's (its record's path) at u under U_MAX;
// - its mean channel difference from the frame at rest is at most MEAN_MAX (0..255), and at most FRAC_MAX of its pixels
//   are more than DIFF_TOL apart: the frame is the plane's picture, not cells of it. At ×1/4 only between the strip's ends
//   (the window's middle 0.3 to 0.7 across), where e^z underflows and overflows float32 (|Re z| near 88) and both frames
//   show speckle there, a different one in each.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const MEAN_MAX = 1, FRAC_MAX = 0.005, U_MAX = 1e-3;
const FRAME_MS = 1000 / 60, FREEZE = 1e-9;   // the glide's time a frame while it starts, and once held (ms)
const READY = 'typeof __cmwSteps === "function" && !!window.GLR';
const DEF = (s, cy = 0) => ({ shapes: [{ id: 's1', kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}' }, { id: 's2', kind: 'line', a: [0, 0.8], b: [1, 0.8] }], steps: [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }], srcView: { cx: 0, cy, s }, sheets: false });
// [name, saved page, scope, the window compared (null: the whole pane)]
const MID = { x: [0.3, 0.7], y: [0, 1] };
const SCENES = [['×1/4', DEF(13), 'all', MID], ['×4', DEF(208), 'all'], ['×20', DEF(1040), 'all'], ['×200', DEF(10400), 'all'], ['×200 about iπ', DEF(10400, Math.PI), 'all'], ['Inside regions, ×20', DEF(1040), 'in']];
await view(1440, 900, false, false);
for (const [name, state, scope, win] of SCENES) {
  await loadView('steps', 'svfirst' + Date.now(), state);
  await settled({ max: 30000, until: READY });
  await ev(`__cmwSteps({ scope: '${scope}', surf: 'plane', go: 0, now: true }); 1`);
  await settled({ max: 60000, until: '!__cmwSteps().moving && __cmwSteps().ready.ready' });
  ok(`${name}: the frame at rest is still`, await grab(name + 'rest'), null);
  // (started and held in one evaluation: the first animation frame of the glide draws, then the clock all but stops)
  await ev(`(async () => { __cmwSteps({ clock: ${FRAME_MS}, go: 2 }); await new Promise((r) => requestAnimationFrame(() => r())); __cmwSteps({ clock: ${FREEZE} }); return 1; })()`);
  await settled({ max: 60000 });
  ok(`${name}: the held frame is still`, await grab(name + 'first'), null);
  const g = await ev('(g => g && { u: g.u, path: g.path, b: g.b })(__cmwSteps().glide)');
  const cmp = await compare(name + 'first', name + 'rest', win);
  info[name] = { g, cmp };
  ok(`${name}: the held frame is the inverse pass's at u under ${U_MAX}`, !!g && g.path === 'inverse' && g.u > 0 && g.u < U_MAX, g);
  ok(`${name}: the held frame is the plane's picture (mean channel difference at most ${MEAN_MAX}, at most ${FRAC_MAX} of its pixels apart)`, !!cmp && cmp.mean <= MEAN_MAX && cmp.frac <= FRAC_MAX, cmp);
  await ev('__cmwSteps({ clock: 0, go: 0, now: true }); 1');
  await settled({ max: 60000, until: '!__cmwSteps().moving' });
}
return { pass: fails.length === 0, fails, info };
