// A glide's first and last frames below full opacity, Everywhere, against the rest frames beside them (#2845): z² then
// z + 0.2 z̄ (glide_perf's poly scene), colour from z (T 0), Opacity 85 %, the paths off. Each point of plane w₁ is two
// points of z, and the rest frame there (the inverse pass) composites both sheets everywhere. The glide w₁ → w₂ is drawn
// by the carried meshes (z̄ is not rational in z), which draw the whole plane's front layer alone, except over the glide's
// first and last stretch beside a plane at rest that the exact pass draws in layers: there they draw the layers too,
// fading out of that rest frame's. The rest frame on w₂ is the carried meshes' own, the front layer alone. At each of
// the scales SCALES (the source view's scale 110 times k), each pixel's largest channel difference (0..255):
// - the frame held at x = 1 + EPS against the rest frame on w₁, and the one held at 2 - EPS against the rest frame on
//   w₂: the mean over the pane at most MAX_MEAN (held_frames.js's compare; a sheet drawn twice where the meshes overlap
//   is about 22 levels off over that part);
// - at ×1 and ×4 (POP_SCALES), the frames held at 1 + U_POP and 2 - U_POP against the same rest frames: at most POP_MAX
//   of the pixels more than POP_TOL apart. U_POP is about a Play's first step (0.0185 of u at the normal speed, 900 ms a
//   plane, at 60 frames a second). A frame there that drew the front layer alone loses the sheet behind it in one
//   frame: about 64 % of the pane at ×4;
// - from PIN_FROM on, at most PIN_MAX pinholes in each of the four frames at EPS: pixels more than PIN_TOL apart (largest
//   channel) from each of their four neighbours, as a pixel neither the whole plane's mesh nor the ring draws a sheet at
//   shows, or two sheets swapped where they tie (zoomed out, the frame's own outlines and band edges give hundreds, in
//   the rest frames as in the glide's, so the counts there are in info);
// - controls: the glide's frames are the carried meshes' (path 'mesh'); the rest frame on w₁ is the inverse pass's and
//   the one on w₂ the carried meshes'; the hold at 1 + EPS draws a layered frame (GLR.carryLayerFrames grows) and the
//   one at 2 - EPS none, as its rest frame draws none; from ×4 on the steps view's outer ring is among the meshes
//   (__cmwSvRing: the whole plane's mesh covers the plane past the window's edge too, and so does the ring).
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const SCALES = [0.25, 1, 4, 20], RING_FROM = 4, EPS = 0.001, MAX_MEAN = 2, PIN_FROM = 20, PIN_TOL = 32, PIN_MAX = 12, ALPHA = 0.85;
const POP_SCALES = [1, 4], U_POP = 0.01, POP_TOL = 24, POP_MAX = 0.03;
await view(1440, 900, false, false);
const { grab, compare, UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const still = `GLR.pendingLinks === 0 && !__cmwSteps().moving && ${UNHELD}`;
const rest = async (i) => { await ev(`__cmwSteps({ go: ${i}, now: true }), 1`); return settled({ max: 60000, until: `__cmwSteps().ready.ready && __cmwSvX() === ${i} && ${still}` }); };
const at = async (x) => { await ev(`__cmwSteps({ x: ${x} }), 1`); return settled({ max: 60000, until: `GLR.pendingLinks === 0 && Math.abs(__cmwSvX() - ${x}) < 1e-9 && ${UNHELD} && !!__cmwSteps().glide && Math.abs(__cmwSteps().glide.u - ${x - Math.floor(x)}) < 1e-6` }); };
const mean = async (a, b) => { const d = await compare(a, b); return d ? d.mean : null; };
// the share of the pixels of kept frames a and b more than POP_TOL apart (largest channel)
const apart = (a, b) => ev(`(() => { const A = window.__heldPx[${JSON.stringify(a)}], B = window.__heldPx[${JSON.stringify(b)}]; if (!A || !B || A.length !== B.length) return null; let n = 0;
  for (let i = 0; i < A.length; i += 4) if (Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > ${POP_TOL}) n++;
  return +(4 * n / A.length).toFixed(4); })()`);
// the kept frame tag's pinholes: pixels more than PIN_TOL apart (largest channel) from each of their four neighbours
const pins = (tag) => ev(`(() => { const A = window.__heldPx[${JSON.stringify(tag)}], c = document.getElementById('canvasL'), W = c.width, H = c.height; let n = 0;
  const d = (i, j) => Math.max(Math.abs(A[i] - A[j]), Math.abs(A[i + 1] - A[j + 1]), Math.abs(A[i + 2] - A[j + 2]));
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = 4 * (y * W + x); if (d(i, i - 4) > ${PIN_TOL} && d(i, i + 4) > ${PIN_TOL} && d(i, i - 4 * W) > ${PIN_TOL} && d(i, i + 4 * W) > ${PIN_TOL}) n++; }
  return n; })()`);
const rec = `(() => { const s = __cmwSteps(); return { path: s.glide && s.glide.path, ring: !!__cmwSvRing() }; })()`;
// the frame held at x, kept as tag: { ok, path, ring, layers (the layered frames drawn while it was held) }
const held = async (x, tag) => {
  const l0 = await ev('GLR.carryLayerFrames()');
  const w = (await at(x)).ok && await grab(tag);
  return Object.assign({ ok: w, layers: (await ev('GLR.carryLayerFrames()')) - l0 }, await ev(rec));
};
for (const k of SCALES) {
  const ns = 'svends' + Date.now();
  await seed(ns, {
    v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, alpha: ALPHA,
    shapes: [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.9 }],
    steps: [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'custom', params: { expr: 'z+0.2\\overline{z}', cut: 180 }, on: true }],
    srcView: { cx: 0, cy: 0, s: 110 * k }, sv: { at: 1, T: 0, scope: 'all', surf: 'plane' },
  });
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
  await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR && __cmwSteps().ready.ready' });
  await ev(`__cmwSet('morphPaths', false), __cmwSteps({ T: 0, scope: 'all', surf: 'plane' }), 1`);
  const t = `×${k}`, pop = POP_SCALES.includes(k);
  ok(`×${k}: at rest on w₁`, (await rest(1)).ok, t);
  ok(`×${k}: the rest frame on w₁ is still`, await grab(t + 'r1'), t);
  const rest1 = await ev('__cmwSteps().rest');
  const g = await held(1 + EPS, t + 'g1');
  ok(`×${k}: the frame at ${1 + EPS} is held and still`, g.ok, t);
  const p1 = pop ? await held(1 + U_POP, t + 'p1') : null, p2 = pop ? await held(2 - U_POP, t + 'p2') : null;
  const g2 = await held(2 - EPS, t + 'g2');
  ok(`×${k}: the frame at ${2 - EPS} is held and still`, g2.ok, t);
  ok(`×${k}: at rest on w₂`, (await rest(2)).ok, t);
  ok(`×${k}: the rest frame on w₂ is still`, await grab(t + 'r2'), t);
  const rest2 = await ev('__cmwSteps().rest');
  const o = info['x' + k] = { start: await mean(t + 'r1', t + 'g1'), end: await mean(t + 'g2', t + 'r2'), path: [g.path, g2.path], ring: [g.ring, g2.ring], layers: [g.layers, g2.layers], rest: [rest1 && rest1.path, rest2 && rest2.path], pins: [] };
  if (pop) o.pop = { at: [1 + U_POP, 2 - U_POP], ok: [p1.ok, p2.ok], path: [p1.path, p2.path], layers: [p1.layers, p2.layers], apart: [await apart(t + 'r1', t + 'p1'), await apart(t + 'p2', t + 'r2')] };
  for (const f of ['r1', 'g1', 'g2', 'r2']) o.pins.push(await pins(t + f));
  ok(`×${k}: control: the glide's frames are the carried meshes'`, o.path.every((p) => p === 'mesh'), o);
  ok(`×${k}: control: the rest frame on w₁ is the inverse pass's and the one on w₂ the carried meshes'`, o.rest[0] === 'inverse' && o.rest[1] === 'mesh', o);
  ok(`×${k}: control: the frame at ${1 + EPS} is drawn in layers, the one at ${2 - EPS} in the front layer alone`, o.layers[0] > 0 && o.layers[1] === 0, o);
  if (k >= RING_FROM) ok(`×${k}: control: the outer ring is drawn`, o.ring.every(Boolean), o);
  ok(`×${k}: the frame at ${1 + EPS} is the rest frame on w₁ (mean ≤ ${MAX_MEAN})`, o.start != null && o.start <= MAX_MEAN, o);
  if (k >= PIN_FROM) ok(`×${k}: at most ${PIN_MAX} pinholes in each frame, at rest and held (pixels over ${PIN_TOL} from all four neighbours)`, o.pins.every((n) => n <= PIN_MAX), o);
  ok(`×${k}: the frame at ${2 - EPS} is the rest frame on w₂ (mean ≤ ${MAX_MEAN})`, o.end != null && o.end <= MAX_MEAN, o);
  if (pop) {
    ok(`×${k}: the frames at ${1 + U_POP} and ${2 - U_POP} are held, still and the carried meshes'`, o.pop.ok.every(Boolean) && o.pop.path.every((p) => p === 'mesh'), o.pop);
    ok(`×${k}: no pop leaving w₁: at most ${100 * POP_MAX} % of the frame at ${1 + U_POP} is more than ${POP_TOL} levels from the rest frame on w₁`, o.pop.apart[0] != null && o.pop.apart[0] <= POP_MAX, o.pop);
    ok(`×${k}: no pop reaching w₂: at most ${100 * POP_MAX} % of the frame at ${2 - U_POP} is more than ${POP_TOL} levels from the rest frame on w₂`, o.pop.apart[1] != null && o.pop.apart[1] <= POP_MAX, o.pop);
  }
}
return { pass: fails.length === 0, fails, info };
