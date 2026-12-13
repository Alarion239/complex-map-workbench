// A trigonometric step's glide starts from its plane's picture at every zoom (#2857): its zoom path (sin(tz)/t, cos about π/2
// through sin, tan(tz)/t, sinh(tz)/t; NatPaths.ZOOM) is inverted through arcsin or arctan of an argument of order t, which the
// inverse walk took as log(1 + small) (ix_asin, ix_atan0) and divided by t: in float32 the first frames' points fell into
// cells of the pane, a band along the real axis and steps along the sectors, growing with the zoom. Now below |w| 0.1 they are
// the odd series (cx_asinP, cx_atanP). One-step scenes of cos z (×20 and ×200 about 0), tan z and sinh z (×200 about 0), the
// Plane, Everywhere: the frame at rest on plane z and the glide to plane 1 held after its first animation frame, its clock at
// CLOCK_MS a frame (u about 3.5e-7, where the picture moves under 0.05 px even at ×200) and then FREEZE:
// - the held frame is the inverse pass's (its record's path) at u under U_MAX;
// - its mean channel difference from the frame at rest is at most MEAN_MAX (0..255), and at most FRAC_MAX of its pixels are
//   more than DIFF_TOL apart (held_frames.js): the frame is the plane's picture, not cells of it.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const MEAN_MAX = 1, FRAC_MAX = 0.005, U_MAX = 2e-6;
const CLOCK_MS = 4, FREEZE = 1e-9;   // the glide's time a frame while it starts, and once held (ms)
const READY = 'typeof __cmwSteps === "function" && !!window.GLR';
const ONE = (tex, s) => ({ shapes: [], steps: [{ type: 'custom', params: { expr: tex, cut: 180 }, on: true }], srcView: { cx: 0, cy: 0, s }, sheets: false });
// [name, saved page]
const SCENES = [['cos z, ×20', ONE('\\cos z', 1040)], ['cos z, ×200', ONE('\\cos z', 10400)], ['tan z, ×200', ONE('\\tan z', 10400)], ['sinh z, ×200', ONE('\\sinh z', 10400)]];
await view(1440, 900, false, false);
for (const [name, state] of SCENES) {
  await loadView('steps', 'svtrigfirst' + Date.now(), state);
  await settled({ max: 30000, until: READY });
  await ev(`__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }); 1`);
  await settled({ max: 60000, until: '!__cmwSteps().moving && __cmwSteps().ready.ready' });
  ok(`${name}: the frame at rest is still`, await grab(name + 'rest'), null);
  // (started and held in one evaluation: the first animation frame of the glide draws, then the clock all but stops)
  await ev(`(async () => { __cmwSteps({ clock: ${CLOCK_MS}, go: 1 }); await new Promise((r) => requestAnimationFrame(() => r())); __cmwSteps({ clock: ${FREEZE} }); return 1; })()`);
  await settled({ max: 60000 });
  ok(`${name}: the held frame is still`, await grab(name + 'first'), null);
  const g = await ev('(g => g && { u: g.u, path: g.path, ops: g.ops })(__cmwSteps().glide)');
  const cmp = await compare(name + 'first', name + 'rest');
  info[name] = { g, cmp };
  ok(`${name}: the held frame is the inverse pass's at u under ${U_MAX}`, !!g && g.path === 'inverse' && g.u > 0 && g.u < U_MAX, g);
  ok(`${name}: the held frame is the plane's picture (mean channel difference at most ${MEAN_MAX}, at most ${FRAC_MAX} of its pixels apart)`, !!cmp && cmp.mean <= MEAN_MAX && cmp.frac <= FRAC_MAX, cmp);
  await ev('__cmwSteps({ clock: 0, go: 0, now: true }); 1');
  await settled({ max: 60000, until: '!__cmwSteps().moving' });
}
return { pass: fails.length === 0, fails, info };
