// A glide's frame drawn by the carried meshes below full opacity where the steps view's plain outer ring and the whole
// plane's mesh share the source points and the frame's sheets tie (#2929): the steps z^2, Joukowski and the square root
// (its cut at 180 degrees), the source window at scale SCALE, Everywhere, colour from z, the strokes, paths and lines
// off, Opacity 85 % (layers), the thread parked at each u of US on the glide into the root, with the tiling's fix-up in
// (__cmwSvFixed). The root's cut, through the ring's share, leaves sheets there that the whole plane's copy alone draws;
// the layers' resolve of ties tests each partner against the front point a mesh draws there. The frame by the carried
// meshes (__cmwForceForward ['__svGlide']) against the exact frame (the inverse pass) at the same u:
// - at most APART_MAX[u] pixels more than TOL apart (largest channel). Most of them lie along the cut's images, where
//   both frames draw the cut; the sheets the ring's share leaves out lie on arcs about the pane's centre, about 860 of
//   them at u = 2.3 and 480 at 2.5 (on llvmpipe: 7652 and 5201 apart with them, 6790 and 4723 without);
// - controls: the exact frame is the inverse pass's and the forced one the carried meshes', drawn in layers
//   (GLR.carryLayerFrames grows) with the plain outer ring among them (__cmwSvRing's m a number: the polar ring's is its id) and through the
//   resolve of the root's two sheets (GLR.carryResolveOrd 2).
// Each page is opened in the steps view (test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const SCALE = 500, US = [2.3, 2.5], APART_MAX = { 2.3: 7200, 2.5: 4950 }, ALPHA = 0.85, TOL = 6;
await view(1440, 900, false, false);
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const STEPS = [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'joukowski', params: {}, on: true }, { type: 'root', params: { n: 2, cut: 180, k: 0 }, on: true }];
await openSteps(PORT, STEPS, { shapes: [], srcView: { cx: 0, cy: 0, s: SCALE } });
await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', T: 0, bare: true }); 1`);
const rec = '(() => { const q = __cmwSteps(), r = __cmwSvRing(); return { path: q.glide && q.glide.path, ring: r ? r.m : null }; })()';
for (const u of US) {
  const at = `u ${u}`, park = async () => {
    await ev(`__cmwSet('alpha', ${ALPHA}); __cmwSteps({ park: ${u} }); 1`);
    return settled({ max: 90000, until: `GLR.pendingLinks === 0 && Math.abs(__cmwSvX() - ${u}) < 1e-9 && ${UNHELD} && !!__cmwSteps().glide && Math.abs(__cmwSteps().glide.u - ${u - 2}) < 1e-6 && __cmwSvFixed()` });
  };
  await ev(`__cmwForceForward([]); 1`);
  ok(`${at}: parked`, (await park()).ok, null);
  ok(`${at}: the exact frame is still`, await grab(at + ' exact'), null);
  const g0 = await ev(rec), layers0 = await ev('GLR.carryLayerFrames()');
  await ev(`__cmwForceForward(['__svGlide']); 1`);
  ok(`${at}: parked, the carried meshes forced`, (await park()).ok, null);
  ok(`${at}: the carried meshes' frame is still`, await grab(at + ' mesh'), null);
  const g1 = await ev(rec), layers = (await ev('GLR.carryLayerFrames()')) - layers0, ord = await ev('GLR.carryResolveOrd()');
  // (the pixels more than TOL apart, largest channel)
  const apart = await ev(`(() => { const a = window.__heldPx[${JSON.stringify(at + ' exact')}], b = window.__heldPx[${JSON.stringify(at + ' mesh')}]; let n = 0;
    for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > ${TOL}) n++;
    return n; })()`);
  const r = info[at] = { exact: g0, mesh: g1, layers, ord, apart };
  await ev(`__cmwForceForward([]); 1`);
  ok(`${at}: control: the exact frame is the inverse pass's`, g0.path === 'inverse', r);
  ok(`${at}: control: the forced frame is the carried meshes'`, g1.path === 'mesh', r);
  ok(`${at}: control: the carried meshes' frame is drawn in layers`, layers > 0, r);
  ok(`${at}: control: the plain outer ring is among the carried meshes`, typeof g1.ring === 'number', r);
  ok(`${at}: control: the frame resolves the root's two sheets' ties`, ord === 2, r);
  ok(`${at}: at most ${APART_MAX[u]} pixels of the carried meshes' frame are more than ${TOL} levels from the exact frame`, apart <= APART_MAX[u], r);
}
return { pass: fails.length === 0, fails, info };
