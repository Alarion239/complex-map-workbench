// A glide's first and last frames, Everywhere, against the rest frames beside them (#2845): z² then z + 0.2 z̄
// (glide_perf's poly scene), colour from z (T 0), Opacity 85 % and 100 % (ALPHAS), the paths off. Each point of
// plane w₁ is two points of z, so the rest frames (the inverse pass) composite two sheets everywhere; the glide w₁ →
// w₂ (the carried meshes: z̄ is not rational in z) must too. At each of the scales SCALES (the source view's scale
// 110 times k), the mean over the pane of each pixel's largest channel difference (0..255, held_frames.js's
// compare):
// - the frame held at x = 1 + EPS against the rest frame on w₁, and the one held at 2 - EPS against the rest frame on
//   w₂, each at most MAX_MEAN (a sheet drawn twice where the meshes overlap is about 22 levels off over that part);
// - at opacity 85 % from PIN_FROM on, at most PIN_MAX pinholes in each of the four frames: pixels more than PIN_TOL
//   apart (largest channel) from each of their four neighbours, as a pixel neither the whole plane's mesh nor the ring
//   draws a sheet at shows, or two sheets swapped where they tie (zoomed out, the frame's own outlines and band edges
//   give hundreds, in the rest frames as in the glide's, so the counts there are in info). At opacity 1 the count at
//   ×20 is 11 of the 12 in one of two runs, so the row would flake there, and the share row below covers the swapped
//   sheets;
// - the share of the pixels more than PIN_TOL apart (held_frames.js's compare, its frac) in each of those two
//   comparisons at most FRAC_MAX: a sheet drawn the wrong way round where z and -z tie (the carried meshes' choice of
//   the front sheet against the exact pass's, along a band) is a thin share of the pane the mean does not see (#2853:
//   0.0075 to 0.021 at ×1 and ×4 without the tie's widened test (#2809), at most 0.0008 with it);
// - controls: both frames are the carried meshes' (path 'mesh'), drawn in layers (GLR.carryLayerFrames grows) below
//   full opacity, and not (no layer frame is drawn) at opacity 1, where the meshes draw into the canvas, and from ×4
//   on the steps view's outer ring is among them (__cmwSvRing: the whole plane's mesh covers the plane past the
//   window's edge too, and so does the ring).
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const SCALES = [0.25, 1, 4, 20], RING_FROM = 4, EPS = 0.001, MAX_MEAN = 2, PIN_FROM = 20, PIN_TOL = 32, PIN_MAX = 12, ALPHAS = [0.85, 1], FRAC_MAX = 0.0015;
await view(1440, 900, false, false);
const { grab, compare, UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const still = `GLR.pendingLinks === 0 && !__cmwSteps().moving && ${UNHELD}`;
const rest = async (i) => { await ev(`__cmwSteps({ go: ${i}, now: true }), 1`); return settled({ max: 60000, until: `__cmwSteps().ready.ready && __cmwSvX() === ${i} && ${still}` }); };
const at = async (x) => { await ev(`__cmwSteps({ x: ${x} }), 1`); return settled({ max: 60000, until: `GLR.pendingLinks === 0 && __cmwSvFixed() && Math.abs(__cmwSvX() - ${x}) < 1e-9 && ${UNHELD} && !!__cmwSteps().glide && Math.abs(__cmwSteps().glide.u - ${x - Math.floor(x)}) < 1e-6` }); };
const mean = async (a, b) => { const d = await compare(a, b); return d ? d.mean : null; };
const frac = async (a, b) => { const d = await compare(a, b); return d ? +d.frac.toFixed(4) : null; };
// the kept frame tag's pinholes: pixels more than PIN_TOL apart (largest channel) from each of their four neighbours
const pins = (tag) => ev(`(() => { const A = window.__heldPx[${JSON.stringify(tag)}], c = document.getElementById('canvasL'), W = c.width, H = c.height; let n = 0;
  const d = (i, j) => Math.max(Math.abs(A[i] - A[j]), Math.abs(A[i + 1] - A[j + 1]), Math.abs(A[i + 2] - A[j + 2]));
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = 4 * (y * W + x); if (d(i, i - 4) > ${PIN_TOL} && d(i, i + 4) > ${PIN_TOL} && d(i, i - 4 * W) > ${PIN_TOL} && d(i, i + 4 * W) > ${PIN_TOL}) n++; }
  return n; })()`);
// (the control's fault: the key's tie test without its band, so that two sheets the estimate ties along a band are kept in the
// key's order: the shader's source rewritten before the page's programs compile. Measured: at opacity 1 and ×4 the share of
// the first frame is 0.0027 (the mean 0.69, under MAX_MEAN), against at most 0.0003 here and 0.0008 on seams's machine)
const TIE_TEST = 'bool tied = d <= 1.0 || d <= (gl ? KEY_BAND_WIDE : est ? be : orb ? KEY_BAND_WIDE : uKBandOwn.x);';
const FAULT = `(() => { const P = WebGL2RenderingContext.prototype, f = P.shaderSource; window.__faultHits = 0; P.shaderSource = function (sh, src) { if (src.includes(${JSON.stringify(TIE_TEST)})) { src = src.replace(${JSON.stringify(TIE_TEST)}, 'bool tied = d <= 1.0;'); window.__faultHits++; } return f.call(this, sh, src); }; })()`;
const RUNS = ALPHAS.flatMap((a) => SCALES.map((k) => [a, k, false])).concat([[1, 4, true]]);
for (const [ALPHA, k, fault] of RUNS) {
  const faultId = fault ? (await send('Page.addScriptToEvaluateOnNewDocument', { source: FAULT })).identifier : null;
  const ns = 'svends' + Date.now();
  await seed(ns, {
    v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, alpha: ALPHA,
    shapes: [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.9 }],
    steps: [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'custom', params: { expr: 'z+0.2\\overline{z}', cut: 180 }, on: true }],
    srcView: { cx: 0, cy: 0, s: 110 * k }, sv: { at: 1, T: 0, scope: 'all', surf: 'plane' },
  });
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
  await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR && __cmwSteps().ready.ready' });
  await ev(`__cmwSet('paths', false), __cmwSteps({ T: 0, scope: 'all', surf: 'plane' }), 1`);
  const t = `α ${ALPHA} ×${k}${fault ? ' (control: the tie test without its band)' : ''}`;
  ok(`${t}: at rest on w₁`, (await rest(1)).ok, t);
  ok(`${t}: the rest frame on w₁ is still`, await grab(t + 'r1'), t);
  const layers0 = await ev('GLR.carryLayerFrames()');
  ok(`${t}: held at ${1 + EPS}`, (await at(1 + EPS)).ok, t);
  ok(`${t}: the frame at ${1 + EPS} is still`, await grab(t + 'g1'), t);
  const rec = `(() => { const s = __cmwSteps(); return { path: s.glide && s.glide.path, ring: !!__cmwSvRing() }; })()`, g = await ev(rec);
  ok(`${t}: held at ${2 - EPS}`, (await at(2 - EPS)).ok, t);
  ok(`${t}: the frame at ${2 - EPS} is still`, await grab(t + 'g2'), t);
  const g2 = await ev(rec);
  const layers = (await ev('GLR.carryLayerFrames()')) - layers0;
  ok(`${t}: at rest on w₂`, (await rest(2)).ok, t);
  ok(`${t}: the rest frame on w₂ is still`, await grab(t + 'r2'), t);
  const o = info['a' + ALPHA + 'x' + k + (fault ? 'f' : '')] = { start: await mean(t + 'r1', t + 'g1'), end: await mean(t + 'g2', t + 'r2'), startFrac: await frac(t + 'r1', t + 'g1'), endFrac: await frac(t + 'g2', t + 'r2'), path: [g.path, g2.path], ring: [g.ring, g2.ring], layers, pins: [] };
  for (const f of ['r1', 'g1', 'g2', 'r2']) o.pins.push(await pins(t + f));
  if (fault) {
    const hits = await ev('window.__faultHits');
    await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: faultId });
    info['fault' + k] = { hits, o };
    ok(`${t}: the fault is in the page's programs`, hits > 0, hits);
    ok(`${t}: more than ${FRAC_MAX * 100} % of the pixels of the frame at ${1 + EPS} are more than ${PIN_TOL} levels off the rest frame on w₁`, o.startFrac > FRAC_MAX, o);
    continue;
  }
  ok(`${t}: control: the glide's frames are the carried meshes'`, o.path.every((p) => p === 'mesh'), o);
  ok(`${t}: control: the glide's frames are ${ALPHA < 1 ? 'drawn in layers' : 'not drawn in layers (opacity 1 draws the meshes into the canvas)'}`, ALPHA < 1 ? o.layers > 0 : o.layers === 0, o);
  if (k >= RING_FROM) ok(`${t}: control: the outer ring is drawn`, o.ring.every(Boolean), o);
  ok(`${t}: the frame at ${1 + EPS} is the rest frame on w₁ (mean ≤ ${MAX_MEAN})`, o.start != null && o.start <= MAX_MEAN, o);
  if (k >= PIN_FROM && ALPHA < 1) ok(`${t}: at most ${PIN_MAX} pinholes in each frame, at rest and held (pixels over ${PIN_TOL} from all four neighbours)`, o.pins.every((n) => n <= PIN_MAX), o);
  ok(`${t}: the frame at ${2 - EPS} is the rest frame on w₂ (mean ≤ ${MAX_MEAN})`, o.end != null && o.end <= MAX_MEAN, o);
  ok(`${t}: at most ${FRAC_MAX * 100} % of the pixels of the frame at ${1 + EPS} are more than ${PIN_TOL} levels off the rest frame on w₁, and of the frame at ${2 - EPS} off the rest frame on w₂`, o.startFrac != null && o.endFrac != null && o.startFrac <= FRAC_MAX && o.endFrac <= FRAC_MAX, o);
}
return { pass: fails.length === 0, fails, info };
