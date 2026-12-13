// A glide's frame drawn by the carried meshes with its preimage grids (svPreFor) and the tiling's fix-up in (#3031):
// the steps z^2, Joukowski and the square root (its cut at 180 degrees), the source window at scale SCALE, Everywhere,
// colour from z, the strokes, paths and lines off, Opacity 85 %, the thread parked at U_FIRST and then at U, each read
// once the fix-up (__cmwSvFixed) and the frame's grids (__cmwSteps().ready.ready) are in, and again once the frame
// their landing redraws is in. A grid's fix-up refines its cells the map bends, and those past its box are as
// stretched as the cells themselves: drawn, they lay the other sheet's colour across the empty wedge by the cut's tip,
// where no point maps. The frame by the carried meshes (__cmwForceForward ['__svGlide']) against the exact frame (the
// inverse pass) at U, drawn with its grids and without them (__cmwSteps({ preGrids: false })):
// - where the exact frame is paper (each channel past PAPER), the frame with its grids has at most PAPER_SLACK more
//   pixels more than TOL levels apart (largest channel) than the frame without them: on llvmpipe 10363 against 6279
//   with the grids' pieces past their boxes drawn, 6279 against 6279 without them (the cut's own fringe);
// - controls: the exact frame is the inverse pass's and the forced ones the carried meshes', each read with the
//   fix-up in, the one with grids taking them (pre.last, the grids the frame took, more than 0) and the one without none.
// Each page is opened in the steps view (test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const SCALE = 700, U_FIRST = 2.7, U = 2.5, PAPER_SLACK = 300, PAPER = 235, TOL = 6, ALPHA = 0.85;
await view(1440, 900, false, false);
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const STEPS = [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'joukowski', params: {}, on: true }, { type: 'root', params: { n: 2, cut: 180, k: 0 }, on: true }];
await openSteps(PORT, STEPS, { shapes: [], srcView: { cx: 0, cy: 0, s: SCALE } });
await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', T: 0, bare: true }); __cmwSet('alpha', ${ALPHA}); 1`);
// (the grids' landing draws the frame again, which asks for its own fix-up: the second wait reads that frame's)
const ready = '__cmwSvFixed() && __cmwSteps().ready.ready';
const park = async (u) => {
  await ev(`__cmwSteps({ park: ${u} }); 1`);
  const r = await settled({ max: 90000, until: `GLR.pendingLinks === 0 && Math.abs(__cmwSvX() - ${u}) < 1e-9 && ${UNHELD} && !!__cmwSteps().glide && Math.abs(__cmwSteps().glide.u - ${u - 2}) < 1e-6 && ${ready}` });
  return r.ok && (await settled({ max: 60000, until: ready })).ok;
};
const parks = async () => (await park(U_FIRST)) && (await park(U));
const rec = '(() => { const q = __cmwSteps(); return { path: q.glide && q.glide.path, grids: q.pre.last, fixed: __cmwSvFixed() }; })()';
await ev(`__cmwForceForward([]); 1`);
ok(`parked at ${U_FIRST}, then at ${U}`, await parks(), null);
ok('the exact frame is still', await grab('exact'), null);
const g0 = await ev(rec);
await ev(`__cmwForceForward(['__svGlide']); __cmwSteps({ preGrids: false }); 1`);
ok(`no grids: parked at ${U_FIRST}, then at ${U}, the carried meshes forced`, await parks(), null);
ok('no grids: the carried meshes\' frame is still', await grab('nogrids'), null);
const g2 = await ev(rec);
await ev(`__cmwSteps({ preGrids: true }); 1`);
ok(`with grids: parked at ${U_FIRST}, then at ${U}`, await parks(), null);
ok('with grids: the carried meshes\' frame is still', await grab('mesh'), null);
const g1 = await ev(rec);
await ev(`__cmwForceForward([]); 1`);
// (the pixels where the exact frame is paper, and those of them more than TOL apart in each carried frame)
const paper = await ev(`(() => { const a = window.__heldPx.exact, d = (b, i) => Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > ${TOL};
  let n = 0, grids = 0, none = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (a[i] <= ${PAPER} || a[i + 1] <= ${PAPER} || a[i + 2] <= ${PAPER}) continue;
    n++;
    if (d(window.__heldPx.mesh, i)) grids++;
    if (d(window.__heldPx.nogrids, i)) none++;
  }
  return { n, grids, none }; })()`);
Object.assign(info, { exact: g0, mesh: g1, nogrids: g2, paper });
ok('control: the exact frame is the inverse pass\'s', g0.path === 'inverse', info);
ok('control: the forced frames are the carried meshes\', read with the fix-up in', g1.path === 'mesh' && g2.path === 'mesh' && g1.fixed === true && g2.fixed === true, info);
ok('control: the frame with grids takes them (pre.last > 0), the one without none (pre.last 0)', g1.grids > 0 && g2.grids === 0, info);
ok('control: the exact frame has paper (the empty wedge)', paper.n > 0, info);
ok(`where the exact frame is paper, the frame with its grids has at most ${PAPER_SLACK} pixels more than ${TOL} levels apart than the frame without them`, paper.grids <= paper.none + PAPER_SLACK, info);
return { pass: fails.length === 0, fails, info };
