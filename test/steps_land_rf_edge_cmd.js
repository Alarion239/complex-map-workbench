// The still carried frame's refinement along a seamed pole patch's edges. The dipole of steps_land_sing (Möbius
// (z - 0.1i)/(z + 0.1i), then √; colour from z, Everywhere, sheets off), held at u = 0.5 of the glide w₁ → w₂: the carry
// has a patch about the Möbius step's pole -0.1i whose rings start at the power's cut (its seam, svPatchSeam), so the
// patch's first and last columns are the cut's two banks. A refined vertex on either column takes its normal one-sided,
// as the base grid's normals do there (LAND_CARRY_NRM_VS): a sample past the column lies past the cut, on the other bank.
// Read from the refined vertex records (GLR.landRfEdge: the refined vertices on a grid's first and last column at its base
// points, against the base normal there):
// - the frame's refinement is built (__cmwLandRf: nothing pending), and each seamed patch (the one about -0.1i, and the
//   branch point 0.1i's) has refined vertices on its edges;
// - none of them is more than EDGE_DEG from the base normal at its point.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js lists it in.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const STEPS = [{ type: 'mobius', params: { a: '1', b: '-0.1i', c: '1', d: '0.1i' }, on: true }, { type: 'root', params: { n: 2 }, on: true }];
const SING = [0, -0.1];
// (EDGE_DEG: a one-sided normal at the refined spacing against the base's one-sided one at the grid's spacing, apart by
// the surface's curvature over a cell: at most 1.6 degrees on this patch, 2.0 on the branch point's, on lavapipe. A
// central difference with its sample past the seam, on the other bank, is up to 5.5 degrees off here. RF_WAIT: the
// refinement's still wait, its levels read back and its groups built, on lavapipe)
const EDGE_DEG = 3.5, RF_WAIT = 30000;
await view(1440, 900, false, false);
const ns = 'landrfedge' + Date.now();
await loadView('steps', ns, { shapes: [], steps: STEPS, sheets: false, height: 'im' });
await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
await ev(`__cmwSteps({ scope: 'all', surf: 'land', T: 0, go: 1, now: true }); 1`);
await settled({ max: 60000 });
await ev('__cmwSteps({ x: 1.5 }); 1');
await settled({ max: 60000 });
// (the seamed patches' slots: the carry's patches in order, landPP's slots; the one about -0.1i, and the branch point's)
const seamed = info.seamed = await evJson(`JSON.stringify((() => { const c = __cmwLandCarry() || {}; return (c.polar || []).slice(0, c.patches || 0).map((p, i) => (p.seam ? { i, at: [p[0], p[1]] } : null)).filter(Boolean); })())`);
const sing = seamed.find((q) => Math.hypot(q.at[0] - SING[0], q.at[1] - SING[1]) < 1e-6);
ok('a seamed patch about the singular point -0.1i, and another', !!sing && seamed.length >= 2, seamed);
// (settled waits for the refinement too: the pane is busy while it builds, frameRefining)
await settled({ max: RF_WAIT, until: '!__cmwLandRf().pending' });
info.rf = await evJson('JSON.stringify(__cmwLandRf())');
ok('the held frame\'s refinement is built, its seamed patches refined', !info.rf.pending && seamed.every((q) => !!info.rf.grids[`pole${q.i}`]), info.rf);
const edge = info.edge = await evJson('JSON.stringify(GLR.landRfEdge())');
for (const q of seamed) {
  const e = edge[`pole${q.i}`];
  ok(`the seamed patch at ${q.at.map((x) => x.toFixed(3))}: refined vertices on its first and last columns`, !!e && e.n > 0, edge);
  ok(`the seamed patch at ${q.at.map((x) => x.toFixed(3))}: no refined vertex on its seam more than ${EDGE_DEG} degrees from the base normal there`, !!e && e.max <= EDGE_DEG, edge);
}
return { pass: fails.length === 0, fails, info };
