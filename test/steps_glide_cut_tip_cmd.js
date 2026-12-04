// A glide's frame drawn by the carried meshes beside the preimage grids at a cut's tip (#3016): the steps z^2,
// Joukowski and the square root (its cut at 180 degrees), the source window at scale SCALE, Everywhere, colour from z,
// the strokes, paths and lines off, Opacity 85 %, the thread parked at each of CASES' u, each read once the fix-up
// (__cmwSvFixed) and the frame's grids (__cmwSteps().ready.ready) are in, and again once the frame their landing
// redraws is in. The whole plane's mesh and the plain ring stretch their cells past clipWin across the root's branch
// point, and drawn in front of the grids there they lay a fan of both sheets across the cut's tip; they leave out the
// cells whose parts past clipWin a grid holds (svPreAll, svPreRing). The frame by the carried meshes
// (__cmwForceForward ['__svGlide']) against the exact frame (the inverse pass) at the same u:
// - the pixels more than TOL levels apart (largest channel) in the frame, at most CASES' frame, and in the box TIP
//   about the cut's tip (fractions of the canvas), at most CASES' tip where it is given (on llvmpipe, with the cells
//   the grids hold drawn in front: 5,045 and 1,571 at u 2.7, 9,394 at u 2.5; with them left out 3,496 and 773, and
//   6,427: 1,554 and 2,968 pixels apart brought to the exact frame, 5 and 1 taken from it);
// - the pixels left clear: where the exact frame has colour (some channel at most PAPER) and the carried meshes' frame
//   has paper (every channel past PAPER), at most CLEAR_MAX more than CLEAR_BASE, those with nothing left out (447 and
//   541; with the cells left out 518 and 576, each of the 106 more already apart from the exact frame with nothing left
//   out: the fan's colour by the tip, now paper), so a cell left out that no grid draws fails;
// - controls: the exact frame is the inverse pass's and the forced one the carried meshes', read with the fix-up in,
//   taking the frame's grids (pre.last, more than 0), with the whole plane's cells left out for them
//   (pre.cover.all, more than 0).
// Each page is opened in the steps view (test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const SCALE = 700, ALPHA = 0.85, TOL = 6, PAPER = 235, TIP = { x0: 390 / 848, x1: 510 / 848, y0: 275 / 720, y1: 360 / 720 };
const CASES = [{ u: 2.7, frame: 4200, tip: 1100 }, { u: 2.5, frame: 8000 }];
const CLEAR_BASE = { 2.7: 447, 2.5: 541 }, CLEAR_MAX = 100;
await view(1440, 900, false, false);
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const STEPS = [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'joukowski', params: {}, on: true }, { type: 'root', params: { n: 2, cut: 180, k: 0 }, on: true }];
await openSteps(PORT, STEPS, { shapes: [], srcView: { cx: 0, cy: 0, s: SCALE } });
await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', T: 0, bare: true }); 1`);
// (the grids' landing draws the frame again, which asks for its own fix-up: the second wait reads that frame's)
const ready = '__cmwSvFixed() && __cmwSteps().ready.ready';
const park = async (u) => {
  await ev(`__cmwSet('alpha', ${ALPHA}); __cmwSteps({ park: ${u} }); 1`);
  const r = await settled({ max: 90000, until: `GLR.pendingLinks === 0 && Math.abs(__cmwSvX() - ${u}) < 1e-9 && ${UNHELD} && !!__cmwSteps().glide && Math.abs(__cmwSteps().glide.u - ${u - 2}) < 1e-6 && ${ready}` });
  return r.ok && (await settled({ max: 60000, until: ready })).ok;
};
const rec = '(() => { const q = __cmwSteps(); return { path: q.glide && q.glide.path, grids: q.pre.last, cover: q.pre.cover, fixed: __cmwSvFixed() }; })()';
for (const { u, frame, tip } of CASES) {
  const at = `u ${u}`;
  await ev('__cmwForceForward([]); 1');
  ok(`${at}: parked`, await park(u), null);
  ok(`${at}: the exact frame is still`, await grab(at + ' exact'), null);
  const g0 = await ev(rec);
  await ev(`__cmwForceForward(['__svGlide']); 1`);
  ok(`${at}: parked, the carried meshes forced`, await park(u), null);
  ok(`${at}: the carried meshes' frame is still`, await grab(at + ' mesh'), null);
  const g1 = await ev(rec);
  await ev('__cmwForceForward([]); 1');
  // (the pixels apart in the frame and in the tip's box, and those left clear)
  const n = await ev(`(() => { const a = window.__heldPx[${JSON.stringify(at + ' exact')}], b = window.__heldPx[${JSON.stringify(at + ' mesh')}], c = document.getElementById('canvasL'), W = c.width, H = c.height;
    const bx0 = Math.round(${TIP.x0} * W), bx1 = Math.round(${TIP.x1} * W), by0 = Math.round(${TIP.y0} * H), by1 = Math.round(${TIP.y1} * H);
    let apart = 0, tip = 0, clear = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = 4 * (y * W + x), yt = H - 1 - y, paperA = a[i] > ${PAPER} && a[i + 1] > ${PAPER} && a[i + 2] > ${PAPER}, paperB = b[i] > ${PAPER} && b[i + 1] > ${PAPER} && b[i + 2] > ${PAPER};
      if (!paperA && paperB) clear++;
      if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) <= ${TOL}) continue;
      apart++;
      if (x >= bx0 && x <= bx1 && yt >= by0 && yt <= by1) tip++;
    }
    return { W, H, apart, tip, clear }; })()`);
  const r = info[at] = { exact: g0, mesh: g1, n };
  ok(`${at}: control: the exact frame is the inverse pass's`, g0.path === 'inverse', r);
  ok(`${at}: control: the forced frame is the carried meshes', read with the fix-up in, with the frame's grids (pre.last > 0) and the whole plane's cells left out for them (pre.cover.all > 0)`, g1.path === 'mesh' && g1.fixed === true && g1.grids > 0 && !!g1.cover && g1.cover.all > 0, r);
  ok(`${at}: at most ${frame} pixels of the carried meshes' frame more than ${TOL} levels from the exact frame`, n.apart <= frame, r);
  if (tip != null) ok(`${at}: in the box about the cut's tip, at most ${tip} pixels more than ${TOL} levels apart`, n.tip <= tip, r);
  ok(`${at}: at most ${CLEAR_MAX} more pixels left clear (paper where the exact frame has colour) than with nothing left out (${CLEAR_BASE[u]})`, n.clear <= CLEAR_BASE[u] + CLEAR_MAX, r);
}
return { pass: fails.length === 0, fails, info };
