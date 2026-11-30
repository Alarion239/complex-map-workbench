// The steps view's carried Landscape past its box: the far patch's height is smooth about the height map's poles. The
// default page (z, exp, Möbius), Everywhere, T = w₂ (the height reads the map into T, here F, the whole chain), the glide
// z → w₁ held at u = 0.25 and 0.5. Plane z outside the carried box is carried into the block by the far patch
// (svLandFar), whose cells are coarse; the height h(F) of that region has a log
// spike at each pole of exp's Möbius image (z = ±3πi, ±5πi, ...), which a coarse cell facets. Each pole in the far
// patch's inner ring gets a pole patch of its own (svLandPatches, svLandHeightPoles). Read on the CPU from the last
// frame's carry (__cmwLandFarErr: for each cell of a far patch outside the pole patches' discs whose centre's image is in
// the block, the four corners' mean of ln(1 + |h|) against its value at the cell's centre):
// - the carried frame draws a pole patch about 3πi and -3πi;
// - at the glide's ends (u = 0.002 and 0.998: the parked plane's heights) the same bound holds for the cells in the block;
// - inside each pole patch, at the patch's own resolution, no cell's chord is off by more than 0.25 either (the far ring's cells
//   are not passing for being moved into a disc);
// - in the inner ring no cell's chord is off by more than 0.25 (0.25 is the height of a quarter of a spike's unit), outside the patches;
// - with the pole patches' discs counted too, cells are off by more than that: the check reads something;
// - the carried frame covers its block (no point bare, __cmwLandCover).
// The outer ring (past four times the box's inscribed circle) is read and not checked there: it reaches out to infinity, where
// every pole is a spike the patches cannot all reach. With T = w₁ (the height is exp's, no pole), held at u = 0.25 and 0.5,
// the glide map (e^{uz} − 1)/u + u and the height have the period 2πi/u, and the outer ring's cells that the glide
// brings into the block lie on its copies of the box (|Im z| up to 16,000, several periods a cell):
// - the outer ring draws no cell whose chord is off by more than 0.1: the ones in the strip of its copies are left out to
//   the box and the inner ring (LAND_CARRY_VS uDup);
// - among the cells it leaves out, some are off by more than that: the check reads something;
// - the column of cells its draw leaves out (LAND_CARRY_VS uGap) is the one its places (CARRY_ZIN) put across the
//   strip, and its normals (LAND_CARRY_NRM_VS) take one-sided there: the draws of a ring with its copies' strip, its
//   places', normals' and surface's, read one uGap for each ring's points a side N as the GL holds it (GLR._gapWatch),
//   a column of the ring (0 to N - 3);
// - the carried frame still covers its block.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views shard (ci/browser_shards.js)
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { hold } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const TOL = 0.25;
// (the inner ring's points a side: its cell counts below are those of a 256-point ring, scaled by the area of its cells)
const FAR_N = 128;
await view(1440, 900, false, false);
await go(`http://localhost:${PORT}/test.html?view=steps&ns=landfar${Date.now()}`);
await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
await ev(`__cmwSteps({ scope: 'all', surf: 'land', T: 2, go: 0, now: true }); 1`);
await settled({ max: 60000 });
for (const u of [0.002, 0.25, 0.5, 0.998]) {
  await ev(`__cmwSteps({ go: 0, now: true }); 1`);
  await settled({ max: 60000 });
  await hold(u);
  const tag = `held at u = ${u}`;
  const c = info[u] = {
    carried: await evJson('JSON.stringify((({ u, s, polar }) => ({ u, s, polar }))(__cmwLandCarry() || {}))'),
    err: await evJson(`JSON.stringify(__cmwLandFarErr(${TOL}))`, 120000),
    whole: await evJson(`JSON.stringify(__cmwLandFarErr(${TOL}, false))`, 120000),
    poles: await evJson(`JSON.stringify(__cmwLandFarErr(${TOL}, true, 'polar'))`, 120000),
    covered: await evJson('JSON.stringify(__cmwLandCover(480, 400, true))', 120000),
  };
  const at = (y) => (c.carried.polar || []).some(([px, py]) => Math.abs(px) < 1e-6 && Math.abs(py - y) < 1e-6);
  // (at the glide's ends the frame is the parked plane's own heights: the same bound over the cells whose images are in the
  // block, which are few, since the map there is nearly the identity and takes the far ring away from it; the pole patches'
  // cells are not in the block, so the checks that read them are the glide's)
  const end = u < 0.01 || u > 0.99;
  ok(`${tag}: a carried frame from plane z`, c.carried.s === 0 && Math.abs(c.carried.u - u) < 0.004, c.carried);
  ok(`${tag}: the far patch's inner ring has cells, none off by more than ${TOL}${end ? '' : ' outside the pole patches'}`, !!c.err && c.err[0].cells > (end ? 1000 : 10000) * (FAR_N / 256) ** 2 && c.err[0].bad === 0, c.err && c.err[0]);
  if (!end) {
    ok(`${tag}: a pole patch about 3πi and -3πi`, at(3 * Math.PI) && at(-3 * Math.PI), c.carried);
    ok(`${tag}: counting the pole patches' discs too, cells are off by more than ${TOL}`, !!c.whole && c.whole[0].bad > 0, c.whole && c.whole[0]);
    ok(`${tag}: inside each pole patch, at its own resolution, no cell off by more than ${TOL}`, !!c.poles && c.poles.length >= 6 && c.poles.every((q) => q.cells > 100 && q.bad === 0), c.poles);
  }
  ok(`${tag}: the carried frame covers its block`, !!c.covered && c.covered.bare === 0, c.covered);
  await ev('window.__svScrubUp(), 1');
  await settled({ max: 60000 });
}
const OUTER_TOL = 0.1;
await ev(`__cmwSteps({ T: 1, go: 0, now: true }); 1`);
await settled({ max: 60000 });
for (const u of [0.25, 0.5]) {
  await ev(`__cmwSteps({ go: 0, now: true }); 1`);
  await settled({ max: 60000 });
  await hold(u);
  const tag = `T = w₁, held at u = ${u}`;
  const c = info[`T1 ${u}`] = {
    err: await evJson(`JSON.stringify(__cmwLandFarErr(${OUTER_TOL}))`, 120000),
    covered: await evJson('JSON.stringify(__cmwLandCover(480, 400, true))', 120000),
  };
  const o = c.err && c.err[1];
  ok(`${tag}: the far patch's outer ring draws no cell off by more than ${OUTER_TOL}`, !!o && o.cells > 0 && o.bad === 0, o);
  ok(`${tag}: among the outer ring's cells left to its copies, some are off by more than ${OUTER_TOL}`, !!o && o.copiesBad > 0, o);
  // (the frame redrawn with the uGap read-back on: the draws of a ring with its copies' strip)
  await ev('(GLR._gapWatch(true), __cmwLandSeams(true), 1)');
  await settled({ max: 120000 });
  const g = await evJson('JSON.stringify(GLR._gapLog || [])');
  await ev('(GLR._gapWatch(false), GLR._gapLog = null, 1)');
  // (each ring's points a side N: its draws, the gaps they read; a ring drawn at another N has a gap of its own)
  const byN = {};
  for (const r of g) (byN[r.N] || (byN[r.N] = { names: new Set(), gaps: new Set() })).names.add(r.name), byN[r.N].gaps.add(r.gap);
  c.gap = { draws: g.length, byN: Object.fromEntries(Object.entries(byN).map(([n, v]) => [n, { names: [...v.names], gaps: [...v.gaps] }])) };
  ok(`${tag}: the outer ring's draw leaves out the column its places put across its copies' strip (one uGap in its places', normals' and surface's draws of each N, a column of the ring)`, g.length > 0 && Object.values(byN).every((v) => v.names.size === 3 && v.gaps.size === 1) && g.every((r) => r.gap >= 0 && r.gap <= r.N - 3), c.gap);
  ok(`${tag}: the carried frame covers its block`, !!c.covered && c.covered.bare === 0, c.covered);
  await ev('window.__svScrubUp(), 1');
  await settled({ max: 60000 });
}
return { pass: fails.length === 0, fails, info };
