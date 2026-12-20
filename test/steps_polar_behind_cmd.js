// The steps view's polar ring in the depth order of the frame (#3885): desk s360, [z^5 + z, then Cayley] at rest on its last
// plane w2 with the colour of plane z (T 0), bare, at dpr 1 and 2. The carried draws' source readback (GLR._srcRead: each
// pixel's source point and the draw that won it) is judged against the exact sheet-key reference (test/lib/exact_key_ref.js:
// the float64 preimages, the stepped key, the front sheet), per ring of distance from w = 1 in CSS px:
// - past 160 px (the whole plane's mesh and the polar ring about z's far field share the pixels there), the pixels whose drawn
//   sheet is not the front one, every 4th pixel each way (1/16), at most the share rule's bar (BAR.far). The polar ring is
//   drawn SV_POLAR_BEHIND behind (19-steps-view.js), so a whole-plane sheet within that offset behind the ring's front sheet
//   is drawn in front of it: an offset of 2^-10 of the depth (about 532 of the key's steps) is red on this row;
// - within 160 px every pixel, at most today's counts (TODAY, a ratchet: the ring's own cells there, its coarse placement
//   near infinity, the rest of #3885);
// - the band, where both meshes draw the same points (the drawn source point inside the box the whole plane's mesh keeps and
//   in a cell the drawn polar ring keeps, svPolarOwnSkip's rule): the w residual |H(sa) - w| in device px, its 99th
//   percentile, at most BAR.res, and the band's isolated pixels (drawn by the other mesh than each of their 4 neighbours,
//   by the readback's draw index: speckle), at most BAR.iso. Both bars are the share rule's from the frame at 2^-10, where
//   the whole plane's finer cells win the whole band. An offset of 2^-13 is red on the residual, one of 2^-16 on both.
// The judged rows run on llvmpipe or a renderer name that cannot be read; elsewhere the readings are returned in noCheck.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, noCheck, info}.
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const ROOT = path.join(DIR, '..', '..');
const XKR = eval(fs.readFileSync(path.join(ROOT, 'test', 'lib', 'exact_key_ref.js'), 'utf8'))({ glsl: fs.readFileSync(path.join(ROOT, 'src', 'gl', '01-state-glsl-2d.js'), 'utf8'), Inverse: process.mainModule.require(path.join(ROOT, 'src', 'inverse.js')) });
// (the chain for the reference: z^5 + z, then Cayley (z - i) / (z + i))
const FMAP = { poly: [1, 0, 0, 0, 1, 0], mobius: { a: [1, 0], b: [0, -1], c: [1, 0], d: [0, 1] } };
const STEPS = [{ type: 'poly', params: { co: '1, 0, 0, 0, 1, 0' }, on: true }, { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true }];
const RINGS = [[0, 40], [40, 60], [60, 100], [100, 160], [160, Infinity]];
// (rings within 160 px: today's wrong-sheet counts, by dpr)
const TODAY = { 1: [173, 87, 205, 78], 2: [730, 346, 834, 310] };
// (the bars. far, the wrong-sheet count past 160 px, at its measured value: the same in each of six head runs (70 and 273 at
// dpr 1 and 2), so the reading itself is the bar, as the rings' ratchets beside it; the share rule's 2 L (140 and 546) lies
// above half of the 260 and 1035 of the offset at 2^-10, which must fail. res and iso, the band's residual p99 in device
// px and its isolated pixels, the share rule's max(L + 2 SD, 2 L) rounded up at the row's precision over six runs of the
// frame at 2^-10 (0.315 and 0.711 px, 0 and 0 in each; the head reads 0.318 and 0.716 px, 0 and 0; at 2^-13, 3.1 and 6.19
// px; at 2^-16, 10 and 8 isolated pixels))
const BAR = { 1: { far: 70, res: 0.63, iso: 0 }, 2: { far: 273, res: 1.43, iso: 0 } };
const RENDERER = "(() => { const g = window.GLR && GLR.gl, e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL) || '') : ''; })()";
// (at rest: no motion, the programs linked, and the tiling's fix-up of the carried colour made, whose frame is drawn after it)
const RDY = "!__cmwSteps().moving && __cmwSteps().ready.ready && GLR.pendingLinks === 0 && __cmwSvFixed()";
// (complex float64 helpers, and the chain's map H)
const cm = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], ca = (a, b) => [a[0] + b[0], a[1] + b[1]], cs = (a, b) => [a[0] - b[0], a[1] - b[1]];
const cd = (a, b) => { const q = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / q, (a[1] * b[0] - a[0] * b[1]) / q]; };
const H = (z) => { const z2 = cm(z, z), p = ca(cm(cm(z2, z2), z), z); return cd(cs(p, [0, 1]), ca(p, [0, 1])); };
const q99 = (a) => { if (!a.length) return null; const t = Float64Array.from(a).sort(); return +t[Math.min(t.length - 1, Math.floor(0.99 * t.length))].toPrecision(3); };
let renderer = null;
for (const dpr of [1, 2]) {
  const tag = `s360, dpr ${dpr}`;
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: dpr, mobile: false });
  await loadView('steps', 'polarbh' + dpr + Date.now(), { alpha: 1, shapes: [], steps: STEPS, srcView: { cx: 0, cy: 0, s: 360 }, homAll: true }, { lang: 'en' });
  await settled({ max: 60000, until: "typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')" });
  await ev("__cmwSet('alpha', 1), __cmwSet('paths', false), __cmwSet('dc', 'phase'), __cmwSteps({ scope: 'all', surf: 'plane', go: 2, now: true, bare: true }), 1");
  await settled({ max: 120000, until: RDY });
  await ev('__cmwSteps({ T: 0 }), 1');
  const up = await settled({ max: 180000, until: RDY });
  if (!ok(`${tag}: the frame comes to rest`, up.ok, up)) continue;
  if (renderer === null) { renderer = String(await ev(RENDERER)); info.renderer = renderer; }
  // (the readback, once two copies agree, one before and one after the page settles at rest again and draws two more
  // animation frames: a frame drawn meanwhile clears its target and draws it again)
  await ev('GLR._srcRead = { on: true, clear: true, miss: 0 }; __cmwSteps({ bare: true }); 1');
  for (let k = 0; k < 6; k++) {
    await settled({ max: 60000, until: RDY });
    if (!(await ev('GLR._srcRead.miss')) && (await ev('!!GLR._srcRead.f'))) break;
    await ev('GLR._srcRead.miss = 0; GLR._srcRead.clear = true; __cmwSteps({ bare: true }); 1');
  }
  const SIG = '(() => { const s = GLR._srcRead; if (!s.f) return null; let h = 0; for (let i = 0; i < s.f.length; i += 97) h = (h * 31 + (s.f[i] * 1e6 | 0)) | 0; return h + ":" + s.draws.length; })()';
  let s = null;
  for (let k = 0; k < 20 && !s; k++) {
    const a = await ev(SIG);
    await settled({ max: 20000, until: RDY });
    await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))');
    const b = await ev(SIG);
    if (a && a === b) s = await ev(`(() => { const s = GLR._srcRead, m = __cmwSvPolarShare(true), c = document.getElementById('canvasL'); return { W: s.W, H: s.H, miss: s.miss, cw: c.clientWidth, view: __cmwCards().main.view, polar: s.draws.map((d) => m.indexOf(d.res)), f: Array.from(s.f) }; })()`);
  }
  await ev('GLR._srcRead.on = false; 1');
  if (!ok(`${tag}: the carried draws' source readback is taken, two copies agreeing`, !!s && !s.miss && s.f.length > 0, s && { miss: s.miss })) continue;
  const share = await ev('__cmwSvPolarShare()'), K = await ev('__cmwSvKey(2)');
  const W = s.W, Ht = s.H, dp = W / s.cw, sc = s.view.s * dp, f = s.f, rings = share.rings, b = share.box, h = share.h;
  const drawn = [...new Set(s.polar.filter((j) => j >= 0))];
  if (!ok(`${tag}: the frame draws a polar ring, its ring known`, drawn.length > 0 && drawn.every((j) => !!rings[j]), { polar: s.polar, rings })) continue;
  // (which mesh drew pixel p: 1 a polar ring, 0 the whole plane's, -1 none)
  const meshOf = (p) => (f[4 * p + 3] > 0 ? (s.polar[f[4 * p + 3] - 1] >= 0 ? 1 : 0) : -1);
  // (whether a drawn polar ring keeps the cell of source point (x, y): svPolarOwnSkip's rule, its cells within the box
  // shrunk by 2h left out past rho + 2h)
  const inBox = (x, y, m) => x > b.x0 + m && x < b.x1 - m && y > b.y0 + m && y < b.y1 - m;
  const ringKeeps = (x, y) => drawn.some((j) => {
    const R = rings[j], rr = Math.hypot(x - R.c[0], y - R.c[1]), i = Math.floor(Math.log(rr / R.r0) / R.dl);
    if (!(i >= 0 && i < R.NR)) return false;
    const t = Math.floor((Math.atan2(y - R.c[1], x - R.c[0]) + Math.PI) / (2 * Math.PI / R.NT)) % R.NT, ra = R.r0 * Math.exp(i * R.dl), rb = ra * Math.exp(R.dl);
    if (ra < R.rho + 2 * h) return true;
    const ta = -Math.PI + 2 * Math.PI * t / R.NT, tb = ta + 2 * Math.PI / R.NT;
    return ![[ra, ta], [ra, tb], [rb, ta], [rb, tb]].every(([q, a]) => inBox(R.c[0] + q * Math.cos(a), R.c[1] + q * Math.sin(a), 2 * h));
  });
  // w = 1 on the pane, in device px (row 0 the top)
  const x1 = W / 2 + (1 - s.view.cx) * sc, y1 = Ht / 2 + s.view.cy * sc;
  const acc = RINGS.map(() => ({ wrong: 0, judged: 0, amb: 0 })), band = new Uint8Array(W * Ht), res = [];
  let seed = null, nBand = 0;
  for (let py = 0; py < Ht; py++) for (let px = 0; px < W; px++) {
    const p = (Ht - 1 - py) * W + px, fi = 4 * p;
    if (!(f[fi + 3] > 0) || !Number.isFinite(f[fi])) continue;
    const sa = [f[fi], f[fi + 1]], w = [s.view.cx + (px + 0.5 - W / 2) / sc, s.view.cy - (py + 0.5 - Ht / 2) / sc];
    if (inBox(sa[0], sa[1], 0) && ringKeeps(sa[0], sa[1])) { band[p] = 1; nBand++; const hw = H(sa); res.push(Math.hypot(hw[0] - w[0], hw[1] - w[1]) * sc); }
    const d = Math.hypot(px + 0.5 - x1, py + 0.5 - y1) / dp, ri = RINGS.findIndex(([a, c]) => d >= a && d < c);
    if (ri === 4 && (px % 4 || py % 4)) continue;
    const zs = XKR.preimages(FMAP, w[0], w[1], seed);
    if (!zs) continue;
    seed = zs;
    const fr = XKR.front(zs, K);
    if (fr.ambiguous) { acc[ri].amb++; continue; }
    acc[ri].judged++;
    if (XKR.nearest(zs, sa[0], sa[1])[0] !== fr.i) acc[ri].wrong++;
  }
  // (the band's isolated pixels: each of its 4 neighbours drawn, by the other mesh)
  let iso = 0;
  for (let y = 1; y + 1 < Ht; y++) for (let x = 1; x + 1 < W; x++) {
    const p = y * W + x;
    if (!band[p]) continue;
    const m = meshOf(p), nb = [p - 1, p + 1, p - W, p + W].map(meshOf);
    if (nb.every((q) => q >= 0 && q !== m)) iso++;
  }
  const r = info[tag] = { W, Ht, behind: share.behind, rings: RINGS.map(([a], i) => Object.assign({ ring: a }, acc[i])), band: nBand, res99: q99(res), iso, drawn };
  const judged = !renderer || /llvmpipe/.test(renderer), B = BAR[dpr], T = TODAY[dpr];
  ok(`${tag}: the band holds pixels both meshes draw (at least 1000)`, nBand >= 1000, r);
  if (!judged) { noCheck.push(`${tag}: past 160 px ${acc[4].wrong} wrong of ${acc[4].judged}, within ${RINGS.slice(0, 4).map((x, i) => acc[i].wrong).join('/')}, band residual p99 ${r.res99} px, isolated ${iso}, not judged (${renderer})`); continue; }
  ok(`${tag}: past 160 px (every 4th pixel each way), at most ${B.far} pixels draw a sheet that is not the front one`, acc[4].wrong <= B.far, r);
  RINGS.slice(0, 4).forEach(([a, c], i) => ok(`${tag}: ${a}-${c} px from w = 1, at most today's ${T[i]} pixels draw a sheet that is not the front one (the ring's placement near infinity, #3885)`, acc[i].wrong <= T[i], r));
  ok(`${tag}: the band's drawn points stay in place, the w residual's 99th percentile at most ${B.res} device px`, r.res99 !== null && r.res99 <= B.res, r);
  ok(`${tag}: no speckle in the band, at most ${B.iso} pixels drawn by the other mesh than each of their 4 neighbours`, iso <= B.iso, r);
}
await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false });
return { pass: fails.length === 0, fails, noCheck, info };
