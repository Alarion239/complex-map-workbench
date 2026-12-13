// A glide's frame drawn by the carried meshes below full opacity, along a cut past the window's edge (#2917): the
// example 'Square root and its sheets', Everywhere, colour from z, the strokes, paths and lines off, Opacity 85 %
// (layers), the thread parked at u = 0.4 with the tiling's fix-up in (__cmwSvFixed, #3015: a frame read before it
// lands is the meshes' without it). Past clipWin's edge the steps view's outer ring takes its share of the source
// points (uKBandOwn.y), and along the cut's image there its cells, coarser than the whole plane's mesh's beside the real
// axis, leave the front sheet out over about one of them. The frame by the carried meshes (__cmwForceForward
// ['__svGlide']) against the exact frame (the inverse pass) at the same u:
// - beyond R_FAR px from the pane's centre, at most FAR_MAX pixels more than TOL apart (largest channel): the one-pixel
//   line along the cut's two images is about 640 of them, a band about 10 px wide along one image about 3500;
// - controls: the exact frame is the inverse pass's and the forced one the carried meshes', drawn in layers
//   (GLR.carryLayerFrames grows), with the outer ring among them (__cmwSvRing, not the polar one), and read with the
//   tiling's fix-up in; the count beyond R_FAR is read (the cut's own line is in it, so it is not 0).
// Each page is opened in the steps view (test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
// (the frame as it is held, with the tiling's fix-up, and as a glide in motion draws it: held_frames' MOTION_FIX, no fix-up)
const U = 0.4, ALPHA = 0.85, TOL = 6, R_FAR = 300, FAR_MAX = 1200;
await view(1440, 900, false, false);
const { grab, UNHELD, MOTION_FIX } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const MODES = [['held', true], ['in motion', MOTION_FIX]];
const ex = exampleNames().indexOf('Square root and its sheets');
ok('the example is found', ex >= 0, ex);
await go(`http://localhost:${PORT}/test.html?view=steps&ns=svringcut${Date.now()}`);
await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && typeof __cmwExample === "function" && !!window.GLR' });
await ev(`__cmwExample(${ex}); 1`);
await settled({ max: 60000, until: '__cmwSteps().ready.ready' });
await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }); 1`);
const park = async (fix = true) => {
  await ev(`__cmwSet('alpha', ${ALPHA}); __cmwSteps({ park: ${U} }); 1`);
  return settled({ max: 60000, until: `GLR.pendingLinks === 0 && Math.abs(__cmwSvX() - ${U}) < 1e-9 && ${UNHELD} && !!__cmwSteps().glide && Math.abs(__cmwSteps().glide.u - ${U}) < 1e-6 && ${fix ? '__cmwSvFixed()' : 'true'}` });
};
const rec = '(() => { const q = __cmwSteps(), r = __cmwSvRing(); return { path: q.glide && q.glide.path, ring: r && typeof r.m === "number" ? r.m : null, fixed: __cmwSvFixed() }; })()';
ok(`parked at ${U}`, (await park()).ok, null);
ok('the exact frame is still', await grab('exact'), null);
const g0 = await ev(rec);
for (const [how, fix] of MODES) {
  const layers0 = await ev('GLR.carryLayerFrames()');
  await ev(`__cmwSteps({ fix: ${fix} }); __cmwForceForward(['__svGlide']); 1`);
  ok(`${how}: parked at ${U}, the carried meshes forced`, (await park(fix)).ok, null);
  ok(`${how}: the carried meshes' frame is still`, await grab('mesh ' + how), null);
  const g1 = await ev(rec);
  const layers = (await ev('GLR.carryLayerFrames()')) - layers0;
  // (the pixels more than TOL apart, largest channel, in all and beyond R_FAR px from the pane's centre)
  const apart = await ev(`(() => { const a = window.__heldPx.exact, b = window.__heldPx[${JSON.stringify('mesh ' + how)}], c = document.getElementById('canvasL'), W = c.width, H = c.height; let n = 0, far = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = 4 * (y * W + x); if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > ${TOL}) { n++; if (Math.hypot(x - W / 2, y - H / 2) > ${R_FAR}) far++; } }
    return { n, far, W, H }; })()`);
  info[how] = { exact: g0, mesh: g1, layers, apart };
  const r = info[how];
  ok(`${how}: control: the exact frame is the inverse pass's`, g0.path === 'inverse', r);
  ok(`${how}: control: the forced frame is the carried meshes'`, g1.path === 'mesh', r);
  ok(`${how}: control: the carried meshes' frame is drawn in layers`, layers > 0, r);
  ok(`${how}: control: the outer ring is among the carried meshes`, g1.ring != null, r);
  ok(fix ? `${how}: control: the carried meshes' frame is read with the tiling's fix-up in (__cmwSvFixed)` : `${how}: control: the carried meshes' frame is read with no fix-up (fix: false)`, fix ? g1.fixed === true : (await ev('__cmwSteps().fix')) === false, r);
  ok(`${how}: control: the pixels apart beyond ${R_FAR} px are read (the cut's own line is among them)`, apart.far > 0, r);
  ok(`${how}: beyond ${R_FAR} px from the centre, at most ${FAR_MAX} pixels of the carried meshes' frame are more than ${TOL} levels from the exact frame`, apart.far <= FAR_MAX, r);
}
return { pass: fails.length === 0, fails, info };
