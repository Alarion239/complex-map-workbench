// A glide frame near arrival already looks like the frame at rest (svNoValueA): where no point of the glide arrives, the departure
// plane's no-value colour (plane a's NaN hatch) fades out over the glide's last stretch instead of vanishing at once at rest. The
// Douady–Hubbard map (N 24, Everywhere, the Plane, the steps view's look), whose glide from plane z to w₁ never reaches the unit
// disc, at its default window, zoomed in two times and zoomed out two times; and the default example (strip, exp, Möbius), whose
// points reach the whole pane, log z then z² and 1/z then z² (each glides on its second step, from a plane with a no-value point),
// as scenes that must not change. For each: the frame at rest on the arrival plane, a frame frozen
// mid-glide and one frozen just before arrival (the fixed glide clock: x past END):
// - control: mid-glide the frame differs from the frame at rest at least at CTRL_MIN of its pixels (the hatch shows; the DH map);
// - just before arrival it differs from the frame at rest at most at END_MAX of its pixels (more than DIFF_TOL apart in a channel):
//   no region of the pane changes at once on arrival;
// - kept: the glide to the frame just before arrival draws the plots under its carried colour at most once and draws them back from
//   the kept layers in its other frames, the fade's stretch included (svPlotsUse; the DH map, whose plots show), but for the frames
//   of the rim's handover (svRimOut: the DH map's |w| = 1 line coming back under the colour), which draw them anew, RIM_MAX at most.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const MID = 0.6, END = 0.999, CTRL_MIN = 0.02, END_MAX = 0.005, RIM_MAX = 8;
const GLIDE_MS = 8, FREEZE = 1e-9;   // the glide's time a frame while it runs, and once frozen (ms)
const READY = 'typeof __cmwSteps === "function" && typeof __cmwTime === "function" && !!window.GLR';
const DH = (s) => ({ shapes: [], steps: [{ type: 'dh', params: { N: 24 }, on: true }], sheets: false, srcView: { cx: 0, cy: 0, s } });
const DEF = { shapes: [{ id: 's1', kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}' }, { id: 's2', kind: 'line', a: [0, 0.8], b: [1, 0.8] }], steps: [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }], srcView: { cx: 0, cy: 0, s: 52 }, sheets: false };
// [name, saved page, the arrival plane, whether the hatch shows mid-glide]
// (two chains whose second plane has a no-value point: log z, and a pole, 1/z; each glides on its second step, z²)
const LOG = { shapes: [], steps: [{ type: 'custom', params: { expr: '\\log z', cut: 180 }, on: true }, { type: 'pown', params: { n: 2 }, on: true }], sheets: false, srcView: { cx: 0, cy: 0, s: 110 } };
const POLE = { shapes: [], steps: [{ type: 'custom', params: { expr: '\\frac{1}{z}', cut: 180 }, on: true }, { type: 'pown', params: { n: 2 }, on: true }], sheets: false, srcView: { cx: 0, cy: 0, s: 110 } };
const SCENES = [['DH', DH(110), 1, true], ['DH zoomed in', DH(220), 1, true], ['DH zoomed out', DH(55), 1, true], ['default example', DEF, 2, false], ['log z, then z²', LOG, 2, false], ['1/z, then z²', POLE, 2, false]];
await view(1440, 900, false, false);
for (const [name, state, b, hatch] of SCENES) {
  await loadView('steps', 'svarrive' + Date.now(), state);
  await settled({ max: 30000, until: READY });
  await ev(`__cmwSet('morphPaths', false); __cmwSteps({ scope: 'all', surf: 'plane', go: ${b}, now: true }); 1`);
  await settled({ max: 60000, until: '!__cmwSteps().moving' });
  await ev('__cmwTime(1), 1');
  await settled({ max: 60000 });
  ok(`${name}: the frame at rest is still`, await grab(name + 'rest'), null);
  const r = info[name] = {};
  for (const [k, x] of [['mid', b - 1 + MID], ['end', b - 1 + END]]) {
    await ev(`__cmwSteps({ clock: 0, go: ${b - 1}, now: true }); 1`);
    await settled({ max: 60000, until: '!__cmwSteps().moving' });
    const p0 = await ev('__cmwSteps().plots');
    await ev(`__cmwSteps({ clock: ${GLIDE_MS} }); __cmwSteps({ go: ${b} }); 1`);
    await settled({ max: 120000, until: `__cmwSteps().x >= ${x}`, only: true });
    await ev(`__cmwSteps({ clock: ${FREEZE} }); 1`);
    await settled({ max: 60000 });
    ok(`${name}: the frame frozen at x ≈ ${x} is still`, await grab(name + k), null);
    const p1 = await ev('__cmwSteps().plots');
    r[k] = { cmp: await compare(name + k, name + 'rest'), glide: await ev('(g => g && { u: g.u, path: g.path })(__cmwSteps().glide)'), plots: { drawn: p1.drawn - p0.drawn, rim: p1.rim - p0.rim, kept: p1.kept - p0.kept } };
  }
  await ev(`__cmwSteps({ clock: 0, go: ${b}, now: true }); 1`);
  await settled({ max: 60000, until: '!__cmwSteps().moving' });
  if (hatch) ok(`${name}: control: mid-glide the frame differs from the frame at rest at ${CTRL_MIN} of its pixels or more (the hatch shows)`, !!r.mid.cmp && r.mid.cmp.frac >= CTRL_MIN, r.mid);
  if (hatch) ok(`${name}: kept: the glide to the frame just before arrival draws the plots at most once and draws them back from the kept layers in its other frames, but for at most ${RIM_MAX} of the rim's handover`, r.end.plots.drawn - r.end.plots.rim <= 1 && r.end.plots.rim <= RIM_MAX && r.end.plots.kept >= 2, r.end);
  ok(`${name}: just before arrival the frame differs from the frame at rest at ${END_MAX} of its pixels or fewer (no region changes at once on arrival)`, !!r.end.cmp && r.end.cmp.frac <= END_MAX, r.end);
}
return { pass: fails.length === 0, fails, info };
