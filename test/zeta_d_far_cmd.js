// ζ′ drawn in the app's own frame past Re s 125 (#3452, #3448): cx_zetaEMd sums 2^σ ζ′ and takes it back by a kept 2^-σ (CX_KEEP, the
// colour evaluation's), so that past Re s 126, where ln 2 · 2^-s, ζ′'s leading term, is under float32's least normal, the colour keeps
// ζ′'s argument instead of falling to the colour of 0. The steps view at rest on plane z coloured from w1 = ζ′(z), the Phase colouring
// (the colour is the wheel's alone), strokes hidden, 848 × 620 px of the left pane over Re s 118 to 150 (srcView cx 134, s 26.5); the
// frame decoded to an argument through a calibration frame of `z` (steps_hue_fade's decode: the pixel's own argument, by its hue) and
// judged against arg ζ′(s) in float64, π − Im s · ln 2 (the term 2^-s alone: the next, 3^-s, is (2/3)^118 ≈ 1e-21 of it), by band of
// Re s:
// - every band from Re s 118 keeps its colour: at least COVER_MIN of its pixels have a chroma over half the wheel's at their argument;
// - past Re s 126 no such pixel is more than HUE_ERR degrees off the exact argument (#3755's bar);
// - relations: past Re s 126 the pixels Im s and Im s + 2π / ln 2 apart decode alike, and π / ln 2 apart opposite, within HUE_ERR, for
//   at least REL_MIN of the pairs whose two pixels keep half the wheel's chroma;
// - the frame is the colour plot's: its draws took the program `color` (GLR.tapUse);
// - control: the calibration frame decodes to its own arguments within 1 degree (99th percentile).
// The coverage is judged on llvmpipe or a renderer name that cannot be read; elsewhere it is returned in noCheck with the name.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, noCheck, info}.
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
// (COVER_MIN and REL_MIN: the share rule's bars over six head runs on llvmpipe, info.bands' share and info.rel: half the head's)
const HUE_ERR = 10, COVER_MIN = 0.4992, REL_MIN = 0.5, S_ID = 6e6, CX = 134, S = 26.5, PERIOD = 2 * Math.PI / Math.LN2;
const BANDS = [[118, 122], [122, 126], [126, 130], [130, 140], [140, 150]];
await view(1200, 800, false, false);
const frame = async (expr, s, cx) => {
  const ns = 'zdfar' + Date.now();
  await seed(ns, { v3: true, v4: true, shapes: [], steps: [{ type: 'custom', params: { expr, cut: 180 }, on: true }], srcView: { cx, cy: 0, s }, nextId: 50, dc: 'phase', sv: { at: 0, T: 1, scope: 'all', surf: 'plane' } });
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 60000, until: "typeof __cmwSteps === 'function' && !!window.GLR && __cmwSteps().ready.ready" });
  // (the tap from a frame asked for after it is set: the frame read is drawn by the programs it names)
  await ev('__cmwHideStrokes(true), GLR.tapUse(true), __cmwSteps({ bare: false }), 1');
  await settled({ max: 60000, until: '__cmwSvFixed() && !__cmwSvIdle().busy && __cmwSteps().ready.ready' }); await settled({ max: 60000 });
  return ev(`(() => { const c = document.getElementById('canvasL'); return { W: c.width, H: c.height, cw: c.clientWidth, progs: GLR.tapUse(false), d: Array.from(c.getContext('2d').getImageData(0, 0, c.width, c.height).data) }; })()`);
};
const idf = await frame('z', S_ID, 0), zd = await frame("\\zeta'(z)", S, CX);
const { W, H } = idf, dpr = W / idf.cw;
ok('the two frames are the same size', zd.W === W && zd.H === H, [W, H, zd.W, zd.H]);
info.progs = zd.progs;
ok("the ζ′ frame is the colour plot's (its draws took `color`)", zd.progs.includes('color'), zd.progs);
const zAt = (px, py, s, cx = 0) => [cx + (px + 0.5 - W / 2) / (s * dpr), -(py + 0.5 - H / 2) / (s * dpr)];
const hueOf = (d, i) => Math.atan2(Math.sqrt(3) * (d[i + 1] - d[i + 2]), 2 * d[i] - d[i + 1] - d[i + 2]);
const chroma = (d, i) => Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]);
const wrap = (v) => { v = (v + Math.PI) % (2 * Math.PI); if (v < 0) v += 2 * Math.PI; return v - Math.PI; };
// the calibration: the argument of each hue (3600 bins, the circular mean of the identity frame's arguments there), and the wheel's chroma
const NB = 3600, cs = new Float64Array(NB), sn = new Float64Array(NB), ch = [];
for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
  const i = 4 * (py * W + px), [x, y] = zAt(px, py, S_ID), r = Math.hypot(px + 0.5 - W / 2, py + 0.5 - H / 2);
  if (r < 20) continue;
  const c = chroma(idf.d, i);
  ch.push(c);
  if (c > 60) { const b = Math.floor((hueOf(idf.d, i) + Math.PI) / (2 * Math.PI) * NB) % NB, a = Math.atan2(y, x); cs[b] += Math.cos(a); sn[b] += Math.sin(a); }
}
ch.sort((a, b) => a - b);
const Cw = ch[ch.length >> 1];
// (the wheel's own chroma by argument, 360 bins, from the identity frame: the colour a known argument keeps)
const CB = 360, ccs = new Float64Array(CB), ccn = new Float64Array(CB);
const argBin = (a) => Math.min(CB - 1, Math.floor(((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) / (2 * Math.PI) * CB));
for (let py = 0; py < H; py += 2) for (let px = 0; px < W; px += 2) {
  if (Math.hypot(px + 0.5 - W / 2, py + 0.5 - H / 2) < 20) continue;
  const [x, y] = zAt(px, py, S_ID), b = argBin(Math.atan2(y, x));
  ccs[b] += chroma(idf.d, 4 * (py * W + px)); ccn[b]++;
}
const wheelChroma = (a) => { const b = argBin(a); return ccn[b] ? ccs[b] / ccn[b] : Cw; };
const lut = new Float64Array(NB), have = [];
for (let b = 0; b < NB; b++) { lut[b] = Math.atan2(sn[b], cs[b]); if (cs[b] || sn[b]) have.push(b); }
for (let b = 0; b < NB; b++) if (!(cs[b] || sn[b])) { let best = have[0], bd = NB; for (const h of have) { const dd = Math.min(Math.abs(h - b), NB - Math.abs(h - b)); if (dd < bd) { bd = dd; best = h; } } lut[b] = lut[best]; }
const decode = (d, i) => lut[Math.floor((hueOf(d, i) + Math.PI) / (2 * Math.PI) * NB) % NB];
info.wheelChroma = Cw;
{
  const e = [];
  for (let py = 0; py < H; py += 3) for (let px = 0; px < W; px += 3) {
    if (Math.hypot(px + 0.5 - W / 2, py + 0.5 - H / 2) < 20) continue;
    const i = 4 * (py * W + px), [x, y] = zAt(px, py, S_ID);
    if (chroma(idf.d, i) > 0.5 * Cw) e.push(Math.abs(wrap(decode(idf.d, i) - Math.atan2(y, x))));
  }
  e.sort((a, b) => a - b);
  info.calibration99 = (e[Math.floor(e.length * 0.99)] || 0) * 180 / Math.PI;
  ok('control: the calibration frame decodes to its own arguments within 1 degree (99th percentile)', info.calibration99 < 1, info.calibration99);
}
// (a pixel of the ζ′ frame: its argument decoded, or null where its chroma is not over half the wheel's at the exact argument)
const exactAt = (y) => wrap(Math.PI - y * Math.LN2);
const argAt = (px, py) => { const i = 4 * (py * W + px), [, y] = zAt(px, py, S, CX); return chroma(zd.d, i) > 0.5 * wheelChroma(exactAt(y)) ? decode(zd.d, i) : null; };
const renderer = String(await ev(`(() => { const g = window.GLR && GLR.gl, e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL) || '') : ''; })()`));
info.renderer = renderer;
const judged = !renderer || /llvmpipe/.test(renderer);
info.bands = {};
for (const [a, b] of BANDS) {
  let n = 0, nc = 0, off = 0, worst = 0;
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const [x, y] = zAt(px, py, S, CX);
    if (x < a || x >= b) continue;
    n++;
    const g = argAt(px, py);
    if (g === null) continue;
    nc++;
    const e = Math.abs(wrap(g - exactAt(y))) * 180 / Math.PI;
    worst = Math.max(worst, e);
    if (e > HUE_ERR) off++;
  }
  const r = info.bands[`${a}-${b}`] = { n, share: +(nc / Math.max(1, n)).toFixed(4), off, worst: +worst.toFixed(2) };
  if (judged) ok(`Re s ${a} to ${b}: at least ${COVER_MIN * 100} % of the pixels keep half the wheel's chroma at ζ′'s argument`, n > 0 && r.share >= COVER_MIN, r);
  else noCheck.push(`Re s ${a} to ${b}: the share of pixels over half the wheel's chroma, ${r.share}, not judged (${renderer})`);
  if (a >= 126) ok(`Re s ${a} to ${b}: no pixel over half the wheel's chroma is more than ${HUE_ERR} degrees off arg ζ′(s) = π − Im s · ln 2`, n > 0 && off === 0, r);
}
// relations past Re s 126: a period of Im s apart alike, half a period apart opposite
{
  const dy = (h) => Math.round(h * S * dpr), rel = { period: [0, 0], half: [0, 0] };
  for (const [key, h, want] of [['period', PERIOD, 0], ['half', PERIOD / 2, Math.PI]]) {
    const k = dy(h), k0 = h * S * dpr;
    for (let py = 0; py + k < H; py += 2) for (let px = 0; px < W; px += 2) {
      const [x] = zAt(px, py, S, CX);
      if (x < 126) continue;
      const g0 = argAt(px, py), g1 = argAt(px, py + k);
      if (g0 === null || g1 === null) continue;
      // (the pixel rows are k apart, k0 the exact distance: g0 − g1 = −(k / (S dpr)) ln 2, so the rounding's part is put back)
      const shift = ((k - k0) / (S * dpr)) * Math.LN2;
      rel[key][0]++;
      if (Math.abs(wrap(g0 - g1 - want + shift)) * 180 / Math.PI <= HUE_ERR) rel[key][1]++;
    }
  }
  info.rel = { period: +(rel.period[1] / Math.max(1, rel.period[0])).toFixed(4), half: +(rel.half[1] / Math.max(1, rel.half[0])).toFixed(4), pairs: [rel.period[0], rel.half[0]] };
  ok(`past Re s 126: pixels 2π / ln 2 apart in Im s decode alike within ${HUE_ERR} degrees, for at least ${REL_MIN * 100} % of the pairs`, rel.period[0] > 0 && info.rel.period >= REL_MIN, info.rel);
  ok(`past Re s 126: pixels π / ln 2 apart in Im s decode opposite within ${HUE_ERR} degrees, for at least ${REL_MIN * 100} % of the pairs`, rel.half[0] > 0 && info.rel.half >= REL_MIN, info.rel);
}
return { pass: fails.length === 0, fails, noCheck, info };
