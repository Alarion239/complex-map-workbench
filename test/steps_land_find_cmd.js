// The carried Landscape's pole search finds the poles of a map with many of them (svLandPoles, #3151): the poles of the carry's map
// from plane s that lie in its carried box src or within a patch's reach of it, which svLandPatches draws a patch about. The
// search is read on its own, as svLandPatches runs it on the last frame's carry (__cmwLandPoles: { src, cells, before: svPolesIn
// over src alone, found: svLandPoles }), on three scenes:
// - the default page (exp, then the Möbius step (z - 1) / (z + 1)), Landscape, colour plane 0 (T = 0), held at x = 1.3 (the map
//   from plane 0, a glide's homotopy at t = 0.3), the source plane zoomed out to x1/4 (srcView scale 13): the map's poles,
//   1.4271 + (2k + 1) pi i (k = -5 ... 4), lie 2 pi apart in a box 66.6 by 56.8, ten of them in it, on a grid of cells 4.2 by 3.5.
//   Newton's method from the starts the grid gives (its maxima, dips and largest ratios) ends on a few of them: before, the
//   search finds 5 of the 10;
// - a map with twelve poles about one circle, 5^11 / (z^12 - 5^12), at x1 (the poles' mutual distance 2.6, the grid's cell 1);
// - a map with seven poles, none of them alike: 300000 over a product of seven different factors z - p, p at 3, -4, 5i, -6i, 6 + 4i,
//   -6 - 3i and 5 - 5i.
// Rows, each scene: every one of its poles in the box src is found, within 0.01 (1 + |p|); what the box alone finds is found as
// well (no pole is lost); every pole found is a pole of the scene (none is made up: within 0.01 (1 + |p|) of one of them);
// and the search takes at most MS_MAX ms (it runs once per carry, not per frame).
// The first row's control: before (the box alone) finds fewer of the first scene's poles than found does.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const rAF2 = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';
const MS_MAX = 100, TOL = 0.01;
await view(1440, 900, false, false);
const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= TOL * (1 + Math.hypot(b[0], b[1]));
const park = async (at, x, scale) => {
  await ev(`__cmwSteps({ scope: 'all', surf: 'land', T: 0, go: ${at}, now: true, clock: 0 }); 1`);
  await settled({ max: 60000 });
  if (x) { await ev(`__cmwSteps({ x: ${x} }); 1`); await settled({ max: 60000 }); }
  if (scale !== 1) { await ev(`(() => { const v = __cmwFigureState().srcView; __cmwSet('srcView', { cx: v.cx, cy: v.cy, s: v.s * ${scale} }); return 1; })()`); await settled({ max: 60000 }); }
  await ev(rAF2);
};
const page = async (tag, steps) => {
  const ns = 'landfind' + tag + Date.now();
  if (steps) await loadView('steps', ns, { shapes: [], steps, sheets: false, height: 'im' });
  await go(`http://localhost:${PORT}/test.html?${steps ? `ns=${ns}&` : ''}view=steps${steps ? '' : `&ns=${ns}`}`);
  await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
};
const scene = async (tag, truth, steps, at, x, scale) => {
  await page(tag, steps);
  await park(at, x, scale);
  const r = info[tag] = await evJson('JSON.stringify(__cmwLandPoles())');
  if (!ok(`${tag}: the carry's pole search read`, !!r && !!r.found, r)) return null;
  const inBox = truth.filter((p) => p[0] >= r.src.x0 && p[0] <= r.src.x1 && p[1] >= r.src.y0 && p[1] <= r.src.y1);
  const missed = inBox.filter((p) => !r.found.poles.some((q) => near(q, p)));
  const lost = r.before.poles.filter((q) => !r.found.poles.some((p) => near(p, q)));
  const made = r.found.poles.filter((q) => !truth.some((p) => near(q, p)));
  r.inBox = inBox.length; r.missed = missed; r.beforeMissed = inBox.filter((p) => !r.before.poles.some((q) => near(q, p))).length;
  ok(`${tag}: every pole of the ${inBox.length} in the box is found`, inBox.length > 0 && missed.length === 0, { found: r.found.poles.length, missed, inBox: inBox.length });
  ok(`${tag}: what the box alone finds is found as well`, lost.length === 0, { lost });
  ok(`${tag}: every pole found is a pole of the scene`, made.length === 0, { made });
  ok(`${tag}: the search takes at most ${MS_MAX} ms`, r.found.ms <= MS_MAX, { ms: r.found.ms, before: r.before.ms });
  return r;
};
const first = await scene('default', Array.from({ length: 10 }, (_, i) => [1.4271, (2 * (i - 5) + 1) * Math.PI]), null, 0, 1.3, 0.25);
if (first) ok('default: the box alone finds fewer of its poles than the search does (the control)', first.beforeMissed > 0, { beforeMissed: first.beforeMissed, inBox: first.inBox });
await scene('ring', Array.from({ length: 12 }, (_, k) => [5 * Math.cos(k * Math.PI / 6), 5 * Math.sin(k * Math.PI / 6)]),
  [{ type: 'custom', params: { expr: '\\frac{48828125}{z^{12}-244140625}' }, on: true }], 1, 0, 1);
await scene('seven', [[3, 0], [-4, 0], [0, 5], [0, -6], [6, 4], [-6, -3], [5, -5]],
  [{ type: 'custom', params: { expr: '\\frac{300000}{(z-3)(z+4)(z-5i)(z+6i)(z-6-4i)(z+6+3i)(z-5+5i)}' }, on: true }], 1, 0, 1);
return { pass: fails.length === 0, fails, info };
