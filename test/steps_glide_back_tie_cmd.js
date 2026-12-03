// A glide's frame drawn by the carried meshes at half opacity, where a pixel's sheets fall in two groups that each tie
// (#3027): the steps z^2, Joukowski and the square root (its cut at 180 degrees), the source window at scale SCALE,
// Everywhere, colour from z, the strokes, paths and lines off, Opacity 50 % (layers), the thread parked at each u of US
// on the glide into the root, with the tiling's fix-up in (__cmwSvFixed). A pixel of the glide's plane has four
// preimages, z, -z, 1/z and -1/z: the pair inside the unit circle is the front group, which the layers' resolve of ties
// orders, and the pair outside it is a second group behind, whose keys are equal too (the map is even, the key's
// window centred on 0). The layers peel that group in its stepped key's order and then its tie order, as the inverse
// pass orders it, so each of its two sheets is a layer; the ring's copies in its band of the front pair's sheets are
// dropped after their own layers. The frame by the carried meshes (__cmwForceForward ['__svGlide']) against the exact
// frame (the inverse pass) at the same u:
// - the layers of the meshes' frame, each read back as GLR.carryLayers draws it: the fourth (the second sheet of the
//   pair behind) covers at least COVER of what the first covers, and each one past it at most PAST_MAX pixels. On
//   llvmpipe at u = 2.3: 522734 for the first, 518105 for the fourth, then 340 and 329; with one sheet of the pair
//   behind dropped, 66560 for the fourth (the copies' arcs alone); with the front pair's copies left behind every
//   sheet, 64832 and 64532 past it, arcs along the band;
// - at most APART_MAX[u] pixels more than TOL apart (largest channel) in all. On llvmpipe: 8361 and 6699 at u = 2.3
//   and 2.5, most of them along the fold about the no-value wedge's tip, where the meshes' triangles meet the edge of
//   the glide's image, as at full opacity (7199 and 5358 there); with one sheet of the pair behind dropped, 522031 and
//   436240; with the copies' arcs, 12368 and 10040;
// - controls: the exact frame is the inverse pass's and the forced one the carried meshes', drawn in layers
//   (GLR.carryLayerFrames grows) through the resolve of the root's two sheets (GLR.carryResolveOrd 2).
// Each page is opened in the steps view (test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const SCALE = 500, US = [2.3, 2.5], APART_MAX = { 2.3: 16000, 2.5: 14000 }, ALPHA = 0.5, TOL = 6, COVER = 0.95, PAST_MAX = 5000;
await view(1440, 900, false, false);
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const STEPS = [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'joukowski', params: {}, on: true }, { type: 'root', params: { n: 2, cut: 180, k: 0 }, on: true }];
await openSteps(PORT, STEPS, { shapes: [], srcView: { cx: 0, cy: 0, s: SCALE } });
await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', T: 0, bare: true }); 1`);
const rec = '(() => { const q = __cmwSteps(); return { path: q.glide && q.glide.path, layerN: q.layerN }; })()';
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
  // (the next layered frame's draws, each counted as it is drawn: its pixels of nonzero alpha in its target. The first is
  // the resolve's pass 1, which writes no alpha, then the layers. The renderer's canvas is not in the page: its context
  // is the one the prototype's draws are called on)
  await ev(`(() => { window.__backLay = []; const P = WebGL2RenderingContext.prototype;
    if (!P.__backTie) { P.__backTie = true; const f = P.drawArrays; P.drawArrays = function (...a) { window.__backGl = this; return f.apply(this, a); }; }
    const L = GLR.carryLayers;
    GLR.carryLayers = function (alpha, draw, ...rest) {
      GLR.carryLayers = L;
      return L.call(this, alpha, () => { const r = draw(), g = window.__backGl; if (g) { const vp = g.getParameter(g.VIEWPORT), b = new Uint8Array(vp[2] * vp[3] * 4); g.readPixels(0, 0, vp[2], vp[3], g.RGBA, g.UNSIGNED_BYTE, b); let n = 0; for (let i = 3; i < b.length; i += 4) if (b[i]) n++; window.__backLay.push(n); } return r; }, ...rest);
    }; return 1; })()`);
  await ev(`__cmwSteps({ park: ${u} }); 1`);
  await settled({ max: 30000, until: 'window.__backLay.length > 0' });
  const drawn = await ev('window.__backLay'), cover = drawn.slice(1);
  const apart = await ev(`(() => { const a = window.__heldPx[${JSON.stringify(at + ' exact')}], b = window.__heldPx[${JSON.stringify(at + ' mesh')}];
    let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > ${TOL}) n++;
    return { n, of: a.length / 4 }; })()`);
  const r = info[at] = { exact: g0, mesh: g1, layers, ord, drawn, apart };
  await ev(`__cmwForceForward([]); 1`);
  ok(`${at}: control: the exact frame is the inverse pass's`, g0.path === 'inverse', r);
  ok(`${at}: control: the forced frame is the carried meshes'`, g1.path === 'mesh', r);
  ok(`${at}: control: the carried meshes' frame is drawn in layers`, layers > 0, r);
  ok(`${at}: control: the frame resolves the root's two sheets' ties`, ord === 2, r);
  ok(`${at}: control: the resolve's pass and the layers were read back, the pass with no alpha`, drawn.length >= 5 && drawn[0] === 0, r);
  ok(`${at}: the fourth layer, the second sheet of the pair behind, covers at least ${COVER} of what the first covers`, cover.length >= 4 && cover[3] >= COVER * cover[0], r);
  ok(`${at}: each layer past the fourth covers at most ${PAST_MAX} pixels`, cover.slice(4).every((n) => n <= PAST_MAX), r);
  ok(`${at}: at most ${APART_MAX[u]} pixels of the carried meshes' frame are more than ${TOL} levels from the exact frame`, apart.n <= APART_MAX[u], r);
}
return { pass: fails.length === 0, fails, info };
