// A glide's frame drawn by the carried meshes at a cut's tip inside clipWin (#3219): the steps z^2, Joukowski and the
// square root (its cut at 180 degrees), the source window at scale 44, Everywhere, colour from z, the strokes, paths and
// lines off, the thread parked at u 2.7. The square root's branch points pulled back, z^4 = -1, lie inside clipWin, and
// at the tip of the cut's image the whole plane's cell and the polar ring's cells about each straddle the cut's start:
// a notch at the tip and shards of the other sheet along the cut's first pixels (283 and 133 pixels in TIP at full
// opacity). An apex grid about each, log-polar with its seam on the cut (svPreApex), draws the disc about it. At each
// opacity of ALPHAS, the frame by the carried meshes (__cmwForceForward ['__svGlide']) against the exact frame (the inverse
// pass) at the same u, each read once the fix-up and the frame's grids are in:
// - in the box TIP about the cut's tip (80 x 80 px about the canvas's centre), the pixels more than TOL levels apart
//   (largest channel) at most TIP_MAX, and more than FAR levels apart at most FAR_MAX (measured on llvmpipe: 128 and 35
//   at full opacity, 130 and 32 at 85 %; without the apex grids 283 and 133, 295 and 122);
// - controls: the forced frame is the carried meshes', read with the fix-up in, drawing an apex grid about each of the
//   four branch points (pre.lp.apex 4), and the exact frame the inverse pass's.
// Each page is opened in the steps view (test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const SCALE = 44, U = 2.7, ALPHAS = [1, 0.85], TOL = 6, FAR = 40, TIP_MAX = 200, FAR_MAX = 70, TIP = 80;
await view(1440, 900, false, false);
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const STEPS = [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'joukowski', params: {}, on: true }, { type: 'root', params: { n: 2, cut: 180, k: 0 }, on: true }];
await openSteps(PORT, STEPS, { shapes: [], srcView: { cx: 0, cy: 0, s: SCALE } });
await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', T: 0, bare: true }); 1`);
const ready = '__cmwSvFixed() && __cmwSteps().ready.ready';
// (parked at u, read once the frame's fix-up and grids are in; from u - 0.1, so each read is a frame of its own)
const park = async (u) => {
  for (const x of [u - 0.1, u]) {
    await ev(`__cmwSteps({ park: ${x} }); 1`);
    const r = await settled({ max: 90000, until: `GLR.pendingLinks === 0 && Math.abs(__cmwSvX() - ${x}) < 1e-9 && ${UNHELD} && !!__cmwSteps().glide && Math.abs(__cmwSteps().glide.u - ${x - 2}) < 1e-6 && ${ready}` });
    if (!r.ok || !(await settled({ max: 60000, until: ready })).ok) return false;
  }
  return true;
};
const tip = () => ev(`(() => { const c = document.getElementById('canvasL'), W = c.width, H = c.height; return Array.from(c.getContext('2d').getImageData(W / 2 - ${TIP / 2}, H / 2 - ${TIP / 2}, ${TIP}, ${TIP}).data); })()`);
const rec = '(() => { const q = __cmwSteps(); return { path: q.glide && q.glide.path, lp: q.pre.lp, fixed: __cmwSvFixed() }; })()';
for (const a of ALPHAS) {
  const at = `opacity ${a}`;
  await ev(`__cmwSet('alpha', ${a}); __cmwForceForward([]); 1`);
  ok(`${at}: the exact frame is parked`, await park(U), null);
  const g0 = await ev(rec), E = await tip();
  await ev("__cmwForceForward(['__svGlide']); 1");
  ok(`${at}: the carried meshes' frame is parked`, await park(U), null);
  const g1 = await ev(rec), M = await tip();
  let n6 = 0, n40 = 0;
  for (let i = 0; i < E.length; i += 4) {
    const d = Math.max(Math.abs(E[i] - M[i]), Math.abs(E[i + 1] - M[i + 1]), Math.abs(E[i + 2] - M[i + 2]));
    if (d > TOL) n6++;
    if (d > FAR) n40++;
  }
  info[at] = { n6, n40, g0: { path: g0.path }, g1: { path: g1.path, fixed: g1.fixed, apex: g1.lp && g1.lp.apex, grids: g1.lp && g1.lp.grids } };
  ok(`${at}: control: the exact frame is the inverse pass's`, g0.path === 'inverse', g0.path);
  ok(`${at}: control: the forced frame is the carried meshes', with the fix-up in and an apex grid about each branch point (pre.lp.apex 4)`, g1.path === 'mesh' && g1.fixed === true && !!g1.lp && g1.lp.apex === 4, info[at].g1);
  ok(`${at}: at the cut's tip at most ${TIP_MAX} pixels more than ${TOL} levels from the exact frame`, n6 <= TIP_MAX, n6);
  ok(`${at}: at the cut's tip at most ${FAR_MAX} pixels more than ${FAR} levels from the exact frame`, n40 <= FAR_MAX, n40);
}
await ev("__cmwForceForward([]); __cmwSet('alpha', 1); 1");
return { pass: fails.length === 0, fails, info };
