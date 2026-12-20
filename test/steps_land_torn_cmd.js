// The carried Landscape's pole patches reach every pole the carried mesh tears at (svLandNearest, svLandTorn, #3151): the nearest
// SV_LAND_KEPT poles have a patch (svLandPatches), and past them a pole has one where the box's cells next to it tear by the mesh's own
// rule (a step over the carry's lim, or a jump of J times its neighbours', LAND_CARRY_NRM's jumpOf), GLR.CARRY_POLES patches at most.
// Read as a picture: the carried frame, held, drawn with the carried grid at 1, 4 and 8 times its cells a side (__cmwLandCells; the
// patches' reach is 8 of the grid's cells, so a finer grid has the patches closer in too), the pixels of the canvas whose colour differs
// by over APART levels in a channel counted between the page's frame and the 4 times finer one (d14), and between the 4 and 8 times finer
// ones (d48, the place noise of a finer grid). Rows, at x1 on a map with twelve poles about one circle (a number a / (z^12 - 5^12), whose
// residue at a pole is a / (12 5^11), RES times the cell's size there, so that a torn cell's image lies in the block) and the default page at
// x1/4 (its poles, 2 pi apart, in a box of cells 4.2 by 3.5):
// - the page draws a patch about every pole the finder found that the grid tears at (carried.patches > the nearest SV_LAND_KEPT), at most
//   CARRY_POLES, and d14 is at most 2 d48 + SLACK;
// - the picture is also within SLACK pixels of the frame with a patch about every pole found, the same grid (__cmwLandCells' all: d all), which
//   isolates the patches from the grid's own coarseness (the default page's d14 is mostly that);
// - the control, a map whose poles' cells do not tear (RES 0.02): the nearest SV_LAND_KEPT patches alone, none past them (the frame
//   with every pole patched differs from it, as a patch about a pole whose cells do not tear draws the surface there its own way).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const APART = 40, SLACK = 300, KEPT = 4, POLES = 12;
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
// the page's frame and the grid's 4 and 8 times finer ones of the scene parked now: { patches, d14, d48 }
const measure = async () => {
  const o = { patches: (await evJson('JSON.stringify(__cmwLandCarry())')).patches };
  for (const k of [1, 4, 8]) {
    await ev(`__cmwLandCells(${k}), 1`); await settled({ max: 120000 }); await ev(rAF2); await ev(rAF2);
    await grab(k);
  }
  o.d14 = await diff(1, 4); o.d48 = await diff(4, 8); o.bound = 2 * o.d48 + SLACK;
  await ev('__cmwLandCells(1, true), 1'); await settled({ max: 120000 }); await ev(rAF2); await ev(rAF2);
  await grab('all');
  o.all = (await evJson('JSON.stringify(__cmwLandCarry())')).patches;
  o.dAll = await diff(1, 'all');
  await ev('__cmwLandCells(1), 1');
  return o;
};
for (const RES of [0.5, 0.8, 0.02]) {
  await page('ring' + RES, [{ type: 'custom', params: { expr: `\\frac{${Math.round(RES * 12 * 5 ** 11)}}{z^{12}-244140625}` }, on: true }]);
  await park(1, 0, 1);
  const o = info['ring ' + RES] = await measure(), tag = `twelve poles, residue ${RES}`;
  if (RES > 0.1) ok(`${tag}: a patch about each of the ${POLES} poles, no more than the carry holds`, o.patches === POLES, o);
  else ok(`${tag} (the control, no cell tears): the nearest ${KEPT} poles' patches alone`, o.patches === KEPT, o);
  if (RES > 0.1) {
    ok(`${tag}: the frame is within ${SLACK} + twice the finer grids' difference of the 4 times finer grid's (${o.d14} pixels apart, ${o.bound})`, o.d14 <= o.bound, o);
    ok(`${tag}: and within ${SLACK} pixels of the frame with a patch about every pole found (${o.dAll} apart)`, o.dAll <= SLACK, o);
  }
}
await page('default', null);
await park(0, 1.3, 0.25);
const d = info.default = await measure();
ok(`default page at x1/4: patches past the nearest ${KEPT}, at most ${POLES} (its cells are huge, 4.2 by 3.5: the poles in the box tear)`, d.patches > KEPT && d.patches <= POLES, d);
ok(`default page at x1/4: the frame is within ${SLACK} pixels of the frame with a patch about every pole found (${d.dAll} apart; its mesh's own coarseness, d14, is not a bound: cells 4.2 by 3.5)`, d.dAll <= SLACK, d);
return { pass: fails.length === 0, fails, info };
