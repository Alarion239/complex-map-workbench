// The carried Landscape's pole search finds the poles of a map with many of them (svLandPoles, #3151): the poles of the carry's map
// from plane s that lie in its carried box src or within a patch's reach of it, which svLandPatches draws a patch about. The
// search is read on its own, as svLandPatches runs it on the last frame's carry (__cmwLandPoles: { src, cells, before: svPolesIn
// over src alone, found: svLandPoles }), on four scenes:
// - the default page (exp, then the Möbius step (z - 1) / (z + 1)), Landscape, colour plane 0 (T = 0), held at x = 1.3 (the map
//   from plane 0, a glide's homotopy at t = 0.3), the source plane zoomed out to x1/4 (srcView scale 13): the map's poles,
//   1.4271 + (2k + 1) pi i (k = -5 ... 4), lie 2 pi apart in a box 66.6 by 56.8, ten of them in it, on a grid of cells 4.2 by 3.5.
//   Newton's method from the starts the grid gives (its maxima, dips and largest ratios) ends on a few of them: before, the
//   search finds 5 of the 10;
// - a map with twelve poles about one circle, 5^11 / (z^12 - 5^12), at x1 (the poles' mutual distance 2.6, the grid's cell 1);
// - a map with seven poles, none of them alike: 300000 over a product of seven different factors z - p, p at 3, -4, 5i, -6i, 6 + 4i,
//   -6 - 3i and 5 - 5i;
// - a pole that comes in as the glide moves: 1 / z glided from plane 0, the carry's map has its pole at -i cot(pi x / 2) for the glide's
//   place x (0 < x < 1), which comes up from below the carried box and into it. Frames held mid-glide (held_frames' hold: the
//   thread held at x, a glide's own frames, which the planner searches on each, svLandPoles' cap on starts, ENTER_STARTS, the whole grid, in force) from x = ENTER_X0 in
//   steps of ENTER_DX: a patch is drawn about the pole within ENTER_FRAMES frames of its coming within a patch's reach of the box (the
//   grown box of __cmwLandPoles' cells), and on the first frame of it, when it is still outside the box itself (without svPolesAll's box
//   the patch waits for the pole to be in it).
// Rows, each of the first three scenes: every one of its poles in the box src is found, within 0.01 (1 + |p|); what the box alone finds is found as
// well (no pole is lost); every pole found is a pole of the scene (none is made up: within 0.01 (1 + |p|) of one of them);
// and the search takes at most MS_MAX ms (measured 0.8, 2.3 and 7.1 ms on the first three scenes, llvmpipe; it runs on each
// frame of a glide). The fourth scene's rows are its own: the patch about the entering pole, and the cap (below).
// The first row's control: before (the box alone) finds fewer of the first scene's poles than found does.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { hold, grab, compare, wordsOff, UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const rAF2 = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';
const MS_MAX = 100, ENTER_STARTS = 225, TOL = 0.01, ENTER_X0 = 0.08, ENTER_DX = 0.005, ENTER_STEPS = 8, ENTER_FRAMES = 5, LAND_STARTS = 60, CHAIN = 8;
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
const SEVEN = [{ type: 'custom', params: { expr: '\\frac{300000}{(z-3)(z+4)(z-5i)(z+6i)(z-6-4i)(z+6+3i)(z-5+5i)}' }, on: true }];
await scene('seven', [[3, 0], [-4, 0], [0, 5], [0, -6], [6, 4], [-6, -3], [5, -5]], SEVEN, 1, 0, 1);
// the pole that comes in (1 / z from plane 0): its place -i cot(pi x / 2); the grown box is the carried box and the patch's reach (8 cells of the mesh).
// Frames held mid-glide (hold: a glide's own frames, the extra search taking ENTER_STARTS starts of the grid, no time bound) from x = ENTER_X0 in steps of ENTER_DX
await page('enter', [{ type: 'custom', params: { expr: '\\frac{1}{z}' }, on: true }]);
await park(0, 0, 1);
await ev(`__cmwSteps({ landPoleMs: 1e9, landPoleStarts: ${ENTER_STARTS} }), 1`);
const R1 = (await evJson('JSON.stringify(__cmwLandPoleState())')).r1;
const frames = [];
let last = null;
for (let k = 0; k <= ENTER_STEPS; k++) {
  const x = ENTER_X0 + k * ENTER_DX;
  await hold(x);
  const c = await evJson(`JSON.stringify((({ patches, polar, src, cells }) => ({ patches, polar: (polar || []).map((p) => [p[0], p[1]]), src, cells }))(__cmwLandCarry() || {}))`);
  const pole = [0, -1 / Math.tan(Math.PI * x / 2)], reach = R1 * Math.max(c.src.x1 - c.src.x0, c.src.y1 - c.src.y0) / (c.cells - 1);
  frames.push({ x, pole, has: c.polar.some((p) => near(p, pole)), inBox: pole[1] >= c.src.y0, inReach: pole[1] >= c.src.y0 - reach });
  last = c;
}
info.enter = frames;
const arrive = frames.findIndex((f) => f.inReach), tail = frames.slice(arrive + ENTER_FRAMES - 1), read = frames.map((f) => [f.x, f.inReach, f.inBox, f.has]);
ok('enter: the held frames begin with the pole out of reach and have it come in', arrive > 0 && frames.some((f) => f.inBox), read);
ok(`enter: a patch about the pole within ${ENTER_FRAMES} frames of its coming within reach, and on every frame after`, arrive > 0 && tail.length > 0 && tail.every((f) => f.has), read);
ok('enter: the patch is there on the first frame the pole is within reach, outside the carried box itself', arrive > 0 && !frames[arrive].inBox && frames[arrive].has, frames[arrive]);
// the cap: the pole at the first frame it is in reach (x = ENTER_X0 + arrive ENTER_DX), at the far edge of the box, 7.65 of svPolesAll's grid cells
// (16 over the grown box) from its centre: the starts nearest it are among the last of the order, nearest the centre first. A frame's extra search
// capped at LAND_STARTS starts of the 225 does not reach them from the centre each time; frames that take up where the last stopped do, within
// ENTER_FRAMES of them (the calls below are such frames: from = the last call's next), and a call from the centre again (no rotation) never does
await ev(`__svScrubUp(), 1`); await settled({ max: 60000 });
await hold(ENTER_X0 + arrive * ENTER_DX);
const cap = { turned: [], fixed: [] };
for (const [tag, turn] of [['turned', true], ['fixed', false]]) {
  let from = 0;
  for (let k = 0; k < ENTER_FRAMES + 1; k++) {
    const r = await evJson(`JSON.stringify(__cmwLandPoles(1e9, ${LAND_STARTS}, ${from}))`);
    cap[tag].push({ found: r.found.poles.some((p) => near(p, frames[arrive].pole)), whole: r.found.whole, from, next: r.found.next, starts: r.found.starts, all: r.all });
    if (turn) from = r.found.next;
  }
}
info.cap = cap;
ok(`cap: the search cut short at ${LAND_STARTS} starts is not whole, and from the centre does not find the far pole`, !cap.turned[0].whole && !cap.turned[0].found && cap.fixed.every((f) => !f.whole), cap);
ok(`cap: the far pole is found within ${ENTER_FRAMES} frames that take up where the last stopped`, cap.turned.slice(0, ENTER_FRAMES).some((f) => f.found), cap);
ok('cap: a start cut short is the next frame\'s first (next is the start last begun), not skipped', !cap.turned[0].whole && cap.turned[0].next === (cap.turned[0].from + cap.turned[0].starts - 1) % cap.turned[0].all, cap);
ok('cap: and not by frames that start from the centre each time (the control)', cap.fixed.every((f) => !f.found), cap);
// a frame whose time is gone at once (ms -1: the time is over at the first check) still searches the call's first start, so the next
// call's start is a later one: calls chained on each other's next (the starts' order, from the centre) advance by at least one each
const chain = [];
for (let k = 0, from = 0; k < CHAIN; k++) {
  const r = await evJson(`JSON.stringify(__cmwLandPoles(-1, null, ${from}))`);
  chain.push({ from, next: r.found.next, all: r.all, whole: r.found.whole });
  from = r.found.next;
}
info.chain = chain;
ok(`cap: a search with no time left still advances: ${CHAIN} chained calls each end at a start after the one they began at`, chain.every((c) => c.all > 1 && !c.whole && (c.next - c.from + c.all) % c.all >= 1), chain);
await ev('window.__svScrubUp(), 1');
// the idle slices: a landing frame's search is cut (2 ms and the first start, or SLICE_STARTS starts) and the rest goes on while the page is
// idle. __cmwLandDrop runs the searches and the slices in one task, so the idle job cannot run between them. On seven (the pole [0, -6] is
// the 4th nearest the centre: svPolesIn does not find it, nor do the first starts, which are nearest the centre), the poles the slices
// end with are the whole search's; on a map with no pole and a costly value (a sum of 100 terms) the landing frame's share of the search is at most SHARE_MS
// (one frame at 60 Hz, 16.7 ms. Measured with a timer around the landing's svLandPoles search, E.took, on llvmpipe 1.4.318, one run each:
// 2.2 ms on this map, cut after 9 starts; 7.4 ms and 15.3 ms (the landing and the warm-up frame) on a sum of 2000 terms)
// and the slices end it; and a search for a new key drops the slices of the one before. A real landing's search is ended by the page's own
// idle job
const CARRY_POLES = 12, SV_PATCHES = 4, REPEAT_X = 0.5, SLICE_STARTS = 8, SHARE_MS = 16.7, DROP_DX = 0.01, MISSED = [0, -6];
const NOPOLE = [{ type: 'custom', params: { expr: '\\sum_{n=1}^{100} \\frac{\\sin\\left(\\frac{z}{n}\\right)}{n}' }, on: true }];
const same = (a, b) => a.every((p) => b.some((q) => near(p, q))) && b.every((p) => a.some((q) => near(q, p)));
const drop = async (tag, steps, starts) => {
  await page(tag, steps);
  await park(1, 0, 1);
  const d = await evJson(`JSON.stringify(__cmwLandDrop(${starts}, ${DROP_DX}))`), whole = await evJson('JSON.stringify(__cmwLandPoles())');
  return info['slices ' + tag] = Object.assign({ found: whole && whole.found.poles, all: whole && whole.all }, d);
};
const sv = await drop('seven', SEVEN, SLICE_STARTS);
ok(`slices: seven: the landing frame's search is cut at ${SLICE_STARTS} starts, with slices pending, and has not found [0, -6]`, sv.landing.first === SLICE_STARTS && sv.landing.pending && !sv.landing.whole && !sv.landing.pool.some((p) => near(p, MISSED)), sv);
ok('slices: seven: the slices end it, with the whole search\'s poles', sv.drained.whole && !sv.drained.pending && same(sv.drained.pool, sv.found), sv);
ok('slices: a search for a new key drops the slices of the one before: nothing pending after the next, whole, one', sv.capped.pending && !sv.newer.pending && sv.newer.whole, sv);
ok('slices: and running them afterwards adds nothing to the newer key\'s poles', sv.end.whole && !sv.end.pending && same(sv.end.pool, sv.newer.pool), sv);
const np = await drop('nopole', NOPOLE, 0);
ok(`slices: no pole: the landing frame's search takes at most ${SHARE_MS} ms, is cut short of the ${np.all} starts, and the slices end it`, np.landing.took <= SHARE_MS && np.landing.first < np.all && np.landing.pending && np.drained.whole && np.drained.pool.length === 0, np);
// (the page's own idle job, with the warm-up frame that follows a landing, which keeps no search of its own: after a real landing, the
// displayed key's search ends by itself with the whole search's poles, and the pole a slice found is drawn on a next frame)
const real = async (tag, steps, starts) => {
  await page(tag, steps);
  await ev(`__cmwSteps({ landPoleStarts: ${starts} }), 1`);
  await park(1, 0, 1);
  const r = info['slices real ' + tag] = { end: (await settled({ max: 120000, until: '!__cmwLandPoleState().pending' })).ok };
  await ev(rAF2);
  r.state = await evJson('JSON.stringify(__cmwLandPoleState())');
  r.found = (await evJson('JSON.stringify(__cmwLandPoles())')).found.poles;
  r.drawn = (await evJson('JSON.stringify((__cmwLandCarry() || {}).polar || [])')).map((p) => [p[0], p[1]]);
  return r;
};
const rs = await real('seven', SEVEN, SLICE_STARTS);
ok('slices: seven, a real landing: the displayed key\'s search ends by itself, with the whole search\'s poles', rs.end && rs.state.whole && !rs.state.pending && same(rs.state.pool, rs.found), rs);
ok('slices: seven, a real landing: the pole a slice found, [0, -6], is drawn', rs.drawn.some((p) => near(p, MISSED)), rs);
ok('slices: a find asks a frame (the slices of the cut search asked for one)', sv.drained.asks >= 1, sv);
const rn = await real('nopole', NOPOLE, 0);
ok('slices: no pole, a real landing: the displayed key\'s search ends by itself, and finds none', rn.end && rn.state.whole && !rn.state.pending && same(rn.state.pool, rn.found) && rn.state.pool.length === 0, rn);
// a key searched once is searched once: a frame at the same key follows the poles, in a glide (the frames of a held glide) and at rest (a
// camera turn) alike, and the slices of a cut search go on with no search again (the memo's searches count stays the landing's)
const searches = async () => (await evJson('JSON.stringify(__cmwLandPoleState())')).searches;
await page('repeat', SEVEN);
await ev(`__cmwSteps({ landPoleStarts: ${SLICE_STARTS} }), 1`);
await park(0, 0, 1);
await hold(REPEAT_X);
const glide = info['repeat glide'] = { before: await searches(), asks0: (await evJson('JSON.stringify(__cmwRenderQueued())')).asks };
await ev('__cmwLandSeams(true), 1');
await ev(rAF2); await ev(rAF2);
glide.after = await searches();
glide.queued = await evJson('JSON.stringify(__cmwRenderQueued())');
ok('repeat: (control) the redraw asked for a frame, and it was drawn', glide.queued.asks > glide.asks0 && !glide.queued.dirtyL, glide);
ok('repeat: a frame at the key of a cut-short search in a glide makes no second search', glide.after === glide.before, glide);
await page('rest', SEVEN);
await ev(`__cmwSteps({ landPoleStarts: ${SLICE_STARTS} }), 1`);
await park(1, 0, 1);
const seq = [await searches()], asks0 = (await evJson('JSON.stringify(__cmwRenderQueued())')).asks;
await ev('__cmwLandSeams(true), 1');
await ev(rAF2);
seq.push(await searches());
const rest = info['repeat rest'] = { asks0, end: (await settled({ max: 120000, until: '!__cmwLandPoleState().pending' })).ok, seq };
seq.push(await searches());
await ev('__cmwLandSeams(true), 1');
await ev(rAF2);
seq.push(await searches());
await settled({ max: 60000 });
rest.queued = await evJson('JSON.stringify(__cmwRenderQueued())');
ok('repeat: (control) the redraws asked for frames, and they were drawn', rest.queued.asks > asks0 && !rest.queued.dirtyL, rest);
rest.state = await evJson('JSON.stringify(__cmwLandPoleState())');
rest.found = (await evJson('JSON.stringify(__cmwLandPoles())')).found.poles;
ok('repeat: a cut-short landing, then redraws at its key (a camera turn): the slices end the whole set, and none of them searches again', rest.end && rest.state.whole && same(rest.state.pool, rest.found) && seq.every((n) => n === seq[0]), rest);
// a multiple pole is one pole: Newton's method ends anywhere in its stop region, so the finds of different starts differ by 1e-5 and more,
// and the nearest SV_LAND_KEPT poles are patches about distinct poles. Newton's method for z^3 - 1 (the gallery's example: a custom step with
// a Repeat) has, at plane 1, the double pole at 0 and a simple one at -0.794 (the root of 2 z^3 + 1) among its poles, which the
// patches are about once each; N(N(z)) for N the Newton map, one step, has double poles at 0 and at the roots of 2 z^3 + 1 (-0.794 and
// 0.397 +- 0.687 i: the search finds the first two), and a patch about each of those once; two poles 2.2 apart (two cells of svPolesAll's grid) stay two
const NEWTON = [{ type: 'custom', params: { expr: 'z-\\frac{z^3-1}{3z^2}', cut: 180 }, repeat: { n: 3, len: 1 }, on: true }];
const NEWTON2 = [{ type: 'custom', params: { expr: '\\frac{2\\left(\\frac{2z^3+1}{3z^2}\\right)^3+1}{3\\left(\\frac{2z^3+1}{3z^2}\\right)^2}', cut: 180 }, on: true }];
const ROOTS = [[0, 0], [-Math.cbrt(0.5), 0], [Math.cbrt(0.5) / 2, Math.sqrt(3) * Math.cbrt(0.5) / 2], [Math.cbrt(0.5) / 2, -Math.sqrt(3) * Math.cbrt(0.5) / 2]];
const TWIN = [{ type: 'custom', params: { expr: '\\frac{1}{(z+1.1)(z-1.1)}' }, on: true }], TWIN_POLES = [[-1.1, 0], [1.1, 0]], TWIN_TOL = 1e-4;
// the gallery's example 24 as a person opens it (1200 x 800, the default page, then the example): Newton's method for z^3 - 1 at plane 1, whose
// carried box is 6.36 by 4.16 about 0. svPolesIn's own grid finds the roots of 2 z^3 + 1 here, and the double pole at 0 is found again and again
// (finds within 4e-5 of it, from either search); the patches are about the four poles nearest the centre, each once
const example = async () => {
  await view(1200, 800, false, false);
  await page('example', null);
  await ev('__cmwExample(24), 1');
  await settled({ max: 120000, until: '__cmwSteps().ready.ready && GLR.pendingLinks === 0' });
  await park(1, 0, 1);
  const r = info['distinct example'] = { end: (await settled({ max: 120000, until: '!__cmwLandPoleState().pending' })).ok };
  await ev(rAF2);
  r.src = (await evJson('JSON.stringify(__cmwLandPoles())')).src;
  r.pool = (await evJson('JSON.stringify(__cmwLandPoleState())')).pool;
  r.drawn = (await evJson('JSON.stringify((__cmwLandCarry() || {}).polar || [])')).map((p) => [p[0], p[1]]);
  return r;
};
const landed = async (tag, steps) => {
  await page(tag, steps);
  await park(1, 0, 1);
  const r = info['distinct ' + tag] = { end: (await settled({ max: 120000, until: '!__cmwLandPoleState().pending' })).ok };
  await ev(rAF2);
  r.found = (await evJson('JSON.stringify(__cmwLandPoles())')).found.poles;
  r.pool = (await evJson('JSON.stringify(__cmwLandPoleState())')).pool;
  r.drawn = (await evJson('JSON.stringify((__cmwLandCarry() || {}).polar || [])')).map((p) => [p[0], p[1]]);
  return r;
};
// which of two poles is nearer the point c, as svLandCloser says it for a sort: by distance (two 1e-9 (1 + d) apart or less are equal), then by
// the angle about c in [0, 2 pi), then by im, then by re
const closer = (u, v, c) => {
  const du = Math.hypot(u[0] - c[0], u[1] - c[1]), dv = Math.hypot(v[0] - c[0], v[1] - c[1]);
  if (Math.abs(du - dv) > 1e-9 * (1 + Math.max(du, dv))) return du - dv;
  const angle = (p) => { const t = Math.atan2(p[1] - c[1], p[0] - c[0]); return t < 0 ? t + 2 * Math.PI : t; };
  return angle(u) - angle(v) || u[1] - v[1] || u[0] - v[0];
};
// the n poles of a list nearest the point c, one for each (a pole within 1e-3 (1 + |p|) of one taken is its copy)
const nearest = (list, c, n = SV_PATCHES) => {
  const took = [];
  for (const p of list.slice().sort((u, v) => closer(u, v, c))) {
    if (took.length < n && took.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-3 * (1 + Math.hypot(p[0], p[1])))) took.push(p);
  }
  return took;
};
const apart = (list, tol) => list.every((p, i) => list.every((q, j) => i >= j || Math.hypot(p[0] - q[0], p[1] - q[1]) > tol * (1 + Math.hypot(p[0], p[1]))));
const nw = await landed('newton', NEWTON), n2 = await landed('newton2', NEWTON2);
ok('distinct: Newton z^3 - 1 (the example): the double pole at 0 and the simple one at -0.794 are found, once each (no two finds within 1e-3)', nw.end && [ROOTS[0], ROOTS[1]].every((p) => nw.pool.some((q) => near(q, p))) && apart(nw.pool, 1e-3), nw);
ok('distinct: and the four patches drawn are about four poles, none two within 1e-3', apart(nw.drawn.slice(0, SV_PATCHES), 1e-3), nw);
ok('distinct: N(N(z)): the double poles at 0 and -0.794 are found', n2.end && [ROOTS[0], ROOTS[1]].every((p) => n2.pool.some((q) => near(q, p))), n2);
ok('distinct: and the patches drawn are about them once each: the pole at 0 and the one at -0.794 have one, no two are within 1e-3', [ROOTS[0], ROOTS[1]].every((p) => n2.drawn.slice(0, SV_PATCHES).some((q) => near(q, p))) && apart(n2.drawn.slice(0, SV_PATCHES), 1e-3), n2);
const tw = await landed('twin', TWIN);
ok('distinct: two poles 2 cells apart stay two: both found, kept, and a patch about each', tw.end && TWIN_POLES.every((p) => tw.pool.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < TWIN_TOL * (1 + Math.abs(p[0]))) && tw.drawn.slice(0, SV_PATCHES).some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < TWIN_TOL * (1 + Math.abs(p[0])))) && apart(tw.pool, 1e-3), tw);
const TWIN_NEAR = [{ type: 'custom', params: { expr: '\\frac{1}{(z-1)(z-1.05)}' }, on: true }], NEAR_POLES = [[1, 0], [1.05, 0]];
const tn = await landed('twin near', TWIN_NEAR);
ok('distinct: two poles 0.05 apart stay two as well: both found, one for each', tn.end && NEAR_POLES.every((p) => tn.pool.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < TWIN_TOL * (1 + p[0]))) && apart(tn.pool, 1e-3), tn);
// the following of the last frame's poles in a glide (svLandPoles' prev) adds no copy of a pole the search has: the last frame's find of the double
// pole, 3.3e-5 off it, is followed to the stop region of the 0 that svPolesIn found, and is that pole (svPoleOne), not one more
const COPY = [3.3e-5, 0], GLIDE_XS = [0.2, 0.4, 0.6, 0.8], SWEEP_X0 = 0.9, SWEEP_DX = 0.01, SWEEP_N = 10, SWEEP_STARTS = 40, SWEEP_MATCH = 0.15, ARRIVE_X = 0.999, ARRIVE_FRAC = 0.004, ZOOM_AT_REST = 0.9;
const ex = await example();
const centre = [(ex.src.x0 + ex.src.x1) / 2, (ex.src.y0 + ex.src.y1) / 2], want = nearest(ex.pool, centre);
const fol = await evJson(`JSON.stringify(__cmwLandPoles(1e9, 0, 0, ${JSON.stringify([COPY, ...want])}))`);
const added = fol.found.poles.filter((p) => !fol.before.poles.some((q) => q[0] === p[0] && q[1] === p[1]));
ok('distinct: the following of the last frame\'s poles (one a find of the double pole 3.3e-5 off it) adds no copy of a pole the search has, nor two of one another', added.every((p) => fol.before.poles.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-3 * (1 + Math.hypot(q[0], q[1])))) && apart(added, 1e-3), { added, before: fol.before.poles });
// the frames of a glide into plane 1 (held frames, svLandPoles following the last frame's poles on each): the patches of each are about
// distinct poles, the double pole once (a guard: the selection merges copies, so the following's own copy shows in the row above)
await park(0, 0, 1);
const frames24 = [];
for (const x of GLIDE_XS) {
  await hold(x);
  frames24.push({ x, drawn: (await evJson('JSON.stringify((__cmwLandCarry() || {}).polar || [])')).slice(0, SV_PATCHES).map((p) => [p[0], p[1]]) });
}
info['distinct glide'] = frames24;
ok('distinct: on each frame of a glide into plane 1 of example 24 the patches are about distinct poles, none two within 1e-3', frames24.every((f) => f.drawn.length > 0 && apart(f.drawn, 1e-3)), frames24);
// no pop in motion: a sweep of held glide frames into plane 1 of example 24 (x from SWEEP_X0 in steps of SWEEP_DX), the extra search capped by
// starts (SWEEP_STARTS: each frame's search is cut short and takes up where the last stopped) and not by time, so the frames do not depend on the
// machine's speed. A pole with a patch on one frame that lies in the next frame's grown box (where its patch is drawn) has a patch there too: a
// search reaching an inner pole does not take the patch off the sheet it covers. The poles move by less than SWEEP_MATCH between the frames
await ev(`__cmwSteps({ landPoleStarts: ${SWEEP_STARTS} }), 1`);
await park(0, 0, 1);
// the slots of the patches (svLandNearest), on given poles: a pole the last frame had a patch about keeps its slot against nearer finds while it
// lies in the grown box, and the new finds take the slots of the poles that left it
const SLOT_BOX = { x0: -4, x1: 4, y0: -1, y1: 4 }, SLOT_C = [0, 0];
const slots = async (poles) => (await evJson(`JSON.stringify(__cmwLandNearest(${JSON.stringify(poles)}, ${JSON.stringify(SLOT_C)}, ${JSON.stringify(SLOT_BOX)}))`)).map((p) => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100]);
const IN = [[3, 0, 1], [-3, 0, 1], [0, 3, 1], [2, 2, 1]], NEW = [0.5, 0.5, 0];
const kept = await slots([...IN, NEW]), left = await slots([[3, 0, 1], [-3, 0, 1], [0, 3, 1], [0, -3, 1], NEW]);
const has = (list, p) => list.some((q) => q[0] === p[0] && q[1] === p[1]);
ok('slots: the poles the last frame had patches about keep them against a nearer find while they lie in the grown box', IN.every((p) => has(kept, p)) && kept.length === SV_PATCHES && !has(kept, [NEW[0], NEW[1]]), { kept });
ok('slots: a pole that has left the box gives its slot to the nearer find, and the ones in it keep theirs', has(left, [0.5, 0.5]) && !has(left, [0, -3]) && [[3, 0], [-3, 0], [0, 3]].every((p) => has(left, p)), { left });
// a fresh key at rest takes the same slots whatever order the finds came in: six poles at one distance from the centre (one a Newton iterate's
// last bits nearer), four slots: the four of least angle about it
const TIE = [[5, 0], [0, -5 + 1e-12], [3, 4], [-5, 0], [4, 3], [0, 5]], TIE_SLOTS = [[5, 0], [4, 3], [3, 4], [0, 5]];
const tieA = await slots(TIE), tieB = await slots(TIE.slice().reverse());
ok('slots: poles at one distance from the centre take the same four slots in whatever order they were found: those of least angle', [tieA, tieB].every((t) => t.length === SV_PATCHES && TIE_SLOTS.every((p) => has(t, p))), { tieA, tieB });
const sweep = [];
for (let k = 0; k < SWEEP_N; k++) {
  const x = SWEEP_X0 + k * SWEEP_DX;
  await hold(x);
  const c = await evJson(`JSON.stringify((({ polar, src, cells }) => ({ polar: (polar || []).slice(0, ${CARRY_POLES}).map((p) => [p[0], p[1]]), src, cells }))(__cmwLandCarry() || {}))`);
  sweep.push(Object.assign({ x }, c));
}
const lost = [];
for (let k = 0; k + 1 < sweep.length; k++) {
  const a = sweep[k], b = sweep[k + 1], reach = (R1 * Math.max(b.src.x1 - b.src.x0, b.src.y1 - b.src.y0)) / (b.cells - 1);
  for (const p of a.polar) {
    const inBox = p[0] >= b.src.x0 - reach && p[0] <= b.src.x1 + reach && p[1] >= b.src.y0 - reach && p[1] <= b.src.y1 + reach;
    if (inBox && !b.polar.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) <= SWEEP_MATCH)) lost.push({ from: a.x, to: b.x, pole: p });
  }
}
await ev('__cmwSteps({ landPoleStarts: 0 }), 1');
await wordsOff();
await hold(ARRIVE_X);
const g1 = JSON.parse(await ev('JSON.stringify((({ polar }) => ({ polar: (polar || []).slice(0, 4).map((p) => [p[0], p[1]]) }))(__cmwLandCarry() || {}))'));
await grab('glide');
info['motion sweep'] = { sweep, lost };
ok('motion: a pole with a patch that lies in the next frame\'s grown box still has one there, on every frame of a sweep to x = 1', sweep.length === SWEEP_N && sweep.every((f) => f.polar.length >= SV_PATCHES && f.polar.length <= CARRY_POLES) && lost.length === 0, { lost, sweep });
// the arrival: the first rest frame after the glide keeps the patches the glide's last frame had, those whose poles lie in its grown box
// (a rest frame that chooses the nearest poles again swaps them, and the thin layers about them rearrange in one frame), and the frame
// differs from the glide's last by no more than the one place's step (ARRIVE_FRAC, the share of the pane's pixels more than DIFF_TOL apart).
// The arrival frame is read with the choice at rest held off (landRepick: false): the search at rest that chooses the poles again and
// fades the new frame in is steps_land_repick's (#3899)
await ev('__cmwSteps({ landRepick: false }), 1');
await ev('window.__svScrubUp(), 1');
await ev('__cmwSteps({ go: 1, now: true }), 1');
await settled({ max: 120000, until: `!__cmwSteps().moving && __cmwSvX() === 1 && ${UNHELD}` });
await ev(rAF2);
await grab('rest');
const rest1 = (await evJson('JSON.stringify((({ polar, src, cells }) => ({ polar: (polar || []).slice(0, 4).map((p) => [p[0], p[1]]), src, cells }))(__cmwLandCarry() || {}))'));
const arrive24 = await compare('glide', 'rest');
const lostAtRest = g1.polar.filter((p) => p[0] >= rest1.src.x0 - R1 * (rest1.src.x1 - rest1.src.x0) / (rest1.cells - 1) && p[0] <= rest1.src.x1 + R1 * (rest1.src.x1 - rest1.src.x0) / (rest1.cells - 1) && p[1] >= rest1.src.y0 - R1 * (rest1.src.x1 - rest1.src.x0) / (rest1.cells - 1) && p[1] <= rest1.src.y1 + R1 * (rest1.src.x1 - rest1.src.x0) / (rest1.cells - 1) && !rest1.polar.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) <= SWEEP_MATCH));
info['arrival'] = { glide: g1.polar, rest: rest1.polar, lostAtRest, pixels: arrive24 };
ok('arrival: the first rest frame keeps the patches of the glide\'s last frame while their poles lie in its grown box', rest1.polar.length === SV_PATCHES && lostAtRest.length === 0, info['arrival']);
ok(`arrival: and the frame differs from the glide's by no more than ${ARRIVE_FRAC} of the pane's pixels, the one place's step (a rest frame that swaps the patches: 0.0073)`, arrive24.frac <= ARRIVE_FRAC, info['arrival']);
// the arrival keeps the glide's slots; a new key at rest (the camera zoomed) chooses the nearest poles again
await ev('__cmwSteps({ landRepick: true }), 1');
const v0 = await evJson('JSON.stringify(__cmwFigureState().srcView)');
await ev(`__cmwSet('srcView', { cx: ${v0.cx}, cy: ${v0.cy}, s: ${v0.s * ZOOM_AT_REST} }), 1`);
await settled({ max: 120000, until: '!__cmwLandPoleState().pending' });
await ev(rAF2);
const z1 = await evJson('JSON.stringify((({ polar, src }) => ({ polar: (polar || []).slice(0, 4).map((p) => [p[0], p[1]]), src }))(__cmwLandCarry() || {}))'), pool1 = (await evJson('JSON.stringify(__cmwLandPoleState())')).pool;
const want1 = nearest(pool1, [(z1.src.x0 + z1.src.x1) / 2, (z1.src.y0 + z1.src.y1) / 2]);
info['arrival zoom'] = { polar: z1.polar, want: want1 };
ok('arrival: a new key at rest, the camera zoomed, chooses the nearest poles again', want1.length === SV_PATCHES && want1.every((p) => z1.polar.some((q) => near(q, p))), info['arrival zoom']);
ok('distinct: Newton z^3 - 1, example 24: the double pole at 0 and the roots of 2 z^3 + 1 (-0.794, 0.397 +- 0.687 i) are found', ex.end && ROOTS.every((p) => ex.pool.some((q) => near(q, p))), ex);
ok('distinct: and its four patches are about the four poles nearest the centre, one each (a find within 1e-3 of another is its copy)', want.length === SV_PATCHES && want.every((p) => ex.drawn.slice(0, SV_PATCHES).some((q) => near(q, p))) && apart(ex.drawn.slice(0, SV_PATCHES), 1e-3), Object.assign({ want }, ex));
return { pass: fails.length === 0, fails, info };
