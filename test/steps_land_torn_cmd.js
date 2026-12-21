// The carried Landscape's pole patches reach every pole the carried mesh tears at (svLandNearest, svLandTorn, #3151): the nearest
// SV_LAND_KEPT poles have a patch (svLandPatches), and past them a pole has one where the box's cells next to it tear by the mesh's own
// rule (a step over the carry's lim, or a jump of J times its neighbours', LAND_CARRY_NRM's jumpOf), GLR.CARRY_POLES patches at most.
// Read as a picture: the carried frame, held, with the pole search ended, in the pixels of the canvas whose colour differs by over APART
// levels in a channel from a reference frame. Two references, each judging the scenes it can:
// - the same frame with a patch about every pole found, the same grid (__cmwLandCells' all): exactly the answer with no cap, so a pole the
//   cap leaves without a patch that the picture shows is a difference. It judges the default page at x1/4 (its poles, 2 pi apart, in a
//   box of cells 4.2 by 3.5), where a finer grid does not resolve a cap error from its own coarseness (the 4 times finer grid differs from
//   the page's frame by 7,966 pixels at dpr 1, 17,753 at dpr 2, and from the 8 times finer one by 2 and 36), and the ring scenes below;
// - the grid 4 times finer (the patches' reach is 8 cells of the grid, so a finer grid has the patches closer in too), where it resolves:
//   the ring scenes, a map with twelve poles about one circle (a / (z^12 - 5^12), whose residue at a pole is a / (12 5^11), RES times the
//   cell's size there, so that a torn cell's image lies in the block), at x1.
// The bar of each row is derived (rvC's ruling on #3957): L, the page's reading, over six runs of the scene (a fresh page each), SD 0 in all
// of them at dpr 1 and at dpr 2 once the search is ended (the frame is drawn before the idle slices end it, and the readings in a frame
// before that differed by up to 6,569 pixels); the bar is max(L + 2 SD, 2 L). And it is at most half of the reading of each must-fail,
// which is the nearest SV_LAND_KEPT poles alone (the old logic's choice, and the mutant that patches no torn pole: __cmwLandCells' 'none'):
//   reference all-poles, dAll: the default page L 0 (dpr 1 and 2), must-fail 8,425 | 31,756; RES 0.5: L 0, must-fail 67,415 | 271,813;
//     RES 0.8: L 0, must-fail 48,030 | 201,059; so the bar is 0 and a must-fail reads over twice it;
//   reference 4 times finer grid, d14: RES 0.5: L 5,317 | 19,383, bar 10,634 | 38,766, old logic 50,142 at dpr 1; RES 0.8: L 7,395 | 15,816,
//   bar 14,790 | 31,632, old logic 51,197 at dpr 1 (BAR14 below; the rows read the nearest-4 frame's d14 as well, d14None, which must be at
//   least twice the bar, 9 times at dpr 1).
// Rows: the page draws a patch about each pole that the grid tears at (carried.patches past the nearest SV_LAND_KEPT, CARRY_POLES at most);
// its frame is within the bar of the references; the nearest-4 frame is not. The control, a map whose poles' cells do not tear (RES 0.02):
// the nearest SV_LAND_KEPT patches alone, none past them (the frame with every pole patched differs from it, as a patch about a pole whose
// cells do not tear draws the surface there its own way).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const APART = 40, KEPT = 4, POLES = 12, BAR_ALL = 0, BAR14 = { 1: { 0.5: 10634, 0.8: 14790 }, 2: { 0.5: 38766, 0.8: 31632 } };
const rAF2 = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';
await view(1440, 900, false, false);
const park = async (at, x, scale) => {
  await ev(`__cmwSteps({ scope: 'all', surf: 'land', T: 0, go: ${at}, now: true, clock: 0 }); 1`);
  await settled({ max: 60000 });
  if (x) { await ev(`__cmwSteps({ x: ${x} }); 1`); await settled({ max: 60000 }); }
  if (scale !== 1) { await ev(`(() => { const v = __cmwFigureState().srcView; __cmwSet('srcView', { cx: v.cx, cy: v.cy, s: v.s * ${scale} }); return 1; })()`); await settled({ max: 60000 }); }
  await ev(rAF2);
};
const page = async (tag, steps) => {
  const ns = 'landtorn' + tag + Date.now();
  if (steps) await loadView('steps', ns, { shapes: [], steps, sheets: false, height: 'im' });
  await go(`http://localhost:${PORT}/test.html?${steps ? `ns=${ns}&` : ''}view=steps${steps ? '' : `&ns=${ns}`}`);
  await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
};
const grab = (k) => ev(`(() => { const cv = document.getElementById('canvasL'); window.__tk = window.__tk || {}; window.__tk[${JSON.stringify(k)}] = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; return 1; })()`);
const diff = (a, b) => evJson(`JSON.stringify((() => { const A = window.__tk[${JSON.stringify(a)}], B = window.__tk[${JSON.stringify(b)}]; let n = 0; for (let i = 0; i < A.length; i += 4) if (Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > ${APART}) n++; return n; })())`);
// (a frame drawn, the pole search ended: its idle slices run to their end, so that the patches are the whole search's whatever the machine's speed)
const frame = async () => { await settled({ max: 120000, until: '!__cmwLandPoleState().pending' }); await ev(rAF2); await ev(rAF2); };
// the page's frame and the grid's 4 and 8 times finer ones of the scene parked now: { patches, d14, d48 }
const measure = async () => {
  const o = { patches: (await evJson('JSON.stringify(__cmwLandCarry())')).patches };
  for (const k of [1, 4, 8]) {
    await ev(`__cmwLandCells(${k}), 1`); await frame();
    await grab(k);
  }
  o.d14 = await diff(1, 4); o.d48 = await diff(4, 8);
  await ev('__cmwLandCells(1, true), 1'); await frame();
  await grab('all');
  o.all = (await evJson('JSON.stringify(__cmwLandCarry())')).patches;
  o.dAll = await diff(1, 'all');
  await ev(`__cmwLandCells(1, 'none'), 1`); await frame();
  await grab('none');
  o.none = (await evJson('JSON.stringify(__cmwLandCarry())')).patches;
  o.dNone = await diff('none', 'all'); o.d14None = await diff('none', 4);
  await ev('__cmwLandCells(1), 1');
  return o;
};
const DPR = Math.round(await ev('window.devicePixelRatio'));
for (const RES of [0.5, 0.8, 0.02]) {
  await page('ring' + RES, [{ type: 'custom', params: { expr: `\\frac{${Math.round(RES * 12 * 5 ** 11)}}{z^{12}-244140625}` }, on: true }]);
  await park(1, 0, 1);
  const o = info['ring ' + RES] = await measure(), tag = `twelve poles, residue ${RES}, dpr ${DPR}`;
  if (RES > 0.1) {
    const bar = BAR14[DPR] && BAR14[DPR][RES];
    ok(`${tag}: a patch about each of the ${POLES} poles, no more than the carry holds`, o.patches === POLES, o);
    ok(`${tag}: the frame is within ${bar} pixels of the 4 times finer grid's (${o.d14} apart), the nearest ${KEPT} poles' frame is not (${o.d14None})`, bar !== undefined && o.d14 <= bar && o.d14None >= 2 * bar, o);
    ok(`${tag}: and within ${BAR_ALL} pixels of the frame with a patch about every pole found (${o.dAll} apart), the nearest ${KEPT} poles' frame is not (${o.dNone})`, o.dAll <= BAR_ALL && o.dNone > 2 * BAR_ALL, o);
  } else ok(`${tag} (the control, no cell tears): the nearest ${KEPT} poles' patches alone`, o.patches === KEPT, o);
}
await page('default', null);
await park(0, 1.3, 0.25);
const d = info.default = await measure();
ok(`default page at x1/4, dpr ${DPR}: patches past the nearest ${KEPT}, at most ${POLES} (its cells are huge, 4.2 by 3.5: the poles in the box tear)`, d.patches > KEPT && d.patches <= POLES, d);
ok(`default page at x1/4, dpr ${DPR}: the frame is within ${BAR_ALL} pixels of the frame with a patch about every pole found (${d.dAll} apart), the nearest ${KEPT} poles' frame is not (${d.dNone})`, d.dAll <= BAR_ALL && d.dNone > 2 * BAR_ALL, d);
return { pass: fails.length === 0, fails, info };
