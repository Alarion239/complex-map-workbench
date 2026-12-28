// The colour near float32's floor (#3379): a value whose |w| is in the decade above the least normal (1.1755e-38) has a quantized
// argument (a component of w under the least normal is flushed), and under it none. dcolorAt's wheel colours (pwheelF) fade to the
// palette's colour with no argument, one tone, by the weight hueW over |w| from 7.8e-38 to 3.1e-37 (HUE_BAR_DEG 10 degrees, HUE_ERR
// 3.3e-38), and its phase footprint takes the argument's error, so no pattern of a wrong hue or of a wrong phase is drawn there.
// Products of in-range factors are what no kept argument (CX_KEEP's stand-ins, from 1e-35) covers: the product of eight distinct
// factors, (z - a)(z + a)(z - ai)(z + ai) and the same with b, a = 2e-5, b = 3e-5, and Γ(z)·Γ(z), whose factors are each about 1e-19.
// The steps view at rest on the z plane coloured from w1, the Phase colouring (the colour is the wheel's alone), strokes hidden,
// 848 × 620 px of the left pane; each frame is decoded to an argument through a calibration frame of `z` (the pixel's own argument,
// by the colour's hue) and compared with the argument in float64, by log10 |w| of the exact value:
// - in [log10 1.2e-38, -36) no pixel draws a hue more than HUE_ERR degrees off the exact argument with a chroma over half the wheel's
//   at that argument (the product and Γ(z)·Γ(z); control: at least BAND_MIN pixels of the band, in both scenes);
// - the product keeps its colour where its argument is known: at least KEEP_MIN of its band pixels over 3.1e-37 keep 90 % of the
//   wheel's chroma at their argument;
// - under 1.2e-38 the frame is neutral: Γ(z)·Γ(z)'s pixels there (about 50,000) have a mean chroma of at most a twentieth of the wheel's;
// - the product's colours near its roots do not step in blocks: in a 21 × 21 px window about each of its 8 roots, the neighbouring
//   pixels (right and down) differing by more than 40 levels, not counting the middle 5 × 5 px, are at most STEPS_MAX;
// - the enhanced phase (its saw and lines read the argument) does not step in brightness there: the same window on the product,
//   neighbouring pixels more than 6 levels of luma apart, at most STEPS_ENH (control: over 300, the zeros' own colours);
// - one tone: where |w| is under the fade's bottom (the product at its root 2e-5, in the wheel at s 6e7 and s 6e8, in arbPhase and in
//   Grid at s 6e7), at least 98 % of those pixels lie within 1 level of luma of the median (the pane's grid lines are the rest);
// - a bar at 0 (#3863): arbPhase's colour at the product's root, s 6e7: at most ARB_STEPS_MAX off-grid pixel pairs with a channel more than
//   ARB_STEP levels apart and no step over ARB_MAX_STEP, judged on llvmpipe (other renderers go to noCheck with their name);
// - the prefilter's cost: arbPhase's colour program holds PAL_FETCHES palette sampler calls over its inlined text
//   (a software box filter's taps would be more), and a timed pair of glide frames (prefiltered against point-sampled)
//   is reported, not gated (TIMING in ci/browser_suites.js);
// - a w that is NaN or infinite keeps dcolorAt's colour (the no-value hatch, the infinity's grey) under the fade: e^(e^(e^z)) has at
//   least GREY_MIN pixels of each grey and none under 60 levels (a regression guard: greys are fixed points of the fade).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, info, noCheck, guard}.
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
// (the guard under which the cost bar is judged, and the wait for a quiet machine: ci/perf_busy.js's; -> the guard's
// reading at the wait's end)
const BUSY = process.mainModule.require(path.join(DIR, '..', '..', 'ci', 'perf_busy.js')), QUIET_MS = 60000;
const quietLoad = async () => +(await BUSY.guardWait({ maxWaitMs: QUIET_MS, pollMs: 1000, sleep })).after.toFixed(2);
const HUE_ERR = 10, BAND_MIN = 400, STEPS_MAX = 450, GREY_MIN = 1000, S_PROD = 6e6, S_GAMMA = 6, KEEP_LO = -36.5, KEEP_MIN = 0.95, STEPS_ENH = 950, ARB_STEPS_MAX = 0, ARB_MAX_STEP = 15, ARB_POINT_MIN = 150, IDENT_MAX = 572, PAIRS = 6, PAIR_MS = 10, MASK_MAX = 0.12, ARB_STEP = 16, S_ORD = 60, ORD_STEP = 8;
// (ci/glsl_inline.js, loaded through the daemon's own require)
const GI = process.mainModule.require(path.join(DIR, '..', '..', 'ci', 'glsl_inline.js'));
const { preprocess, functions, inline } = GI;
const PAL_FETCHES = 2;
const ORD_MAX = {
  1: { arbPhase: [26, 238], arb: [3, 35], arbDodge: [28, 185], chrome: [52, 317], warm: [64, 395], cold: [50, 318], tomato: [27, 228] },
  2: { arbPhase: [18, 206], arb: [0, 32], arbDodge: [21, 192], chrome: [38, 336], warm: [40, 403], cold: [42, 285], tomato: [16, 239] },
};
const ROOT_X = 2e-5;   // (the product's root the zoomed rows look at)
const PROD_ROOTS = [[2e-5, 0], [-2e-5, 0], [0, 2e-5], [0, -2e-5], [3e-5, 0], [-3e-5, 0], [0, 3e-5], [0, -3e-5]];
const PROD_EXPR = '(z-0.00002)\\cdot(z+0.00002)\\cdot(z-0.00002i)\\cdot(z+0.00002i)\\cdot(z-0.00003)\\cdot(z+0.00003)\\cdot(z-0.00003i)\\cdot(z+0.00003i)';
await view(1200, 800, false, false);
// (the fragment stages the page compiles that read the palette's texture, kept as handed to shaderSource)
await send('Page.addScriptToEvaluateOnNewDocument', { source: [
  '(() => {',
  '  const S = WebGL2RenderingContext.prototype.shaderSource;',
  '  window.__palSrc = [];',
  '  WebGL2RenderingContext.prototype.shaderSource = function (sh, src) {',
  '    if (/\\bsampler3D uPalT;/.test(src) && !window.__palSrc.includes(src)) window.__palSrc.push(src);',
  '    return S.call(this, sh, src);',
  '  };',
  '})();'].join('\n') });
const readCanvas = () => ev(`(() => { const c = document.getElementById('canvasL'); return { W: c.width, H: c.height, cw: c.clientWidth, d: Array.from(c.getContext('2d').getImageData(0, 0, c.width, c.height).data) }; })()`);
const frame = async (expr, s, dc = 'phase', cx = 0, pal = '', point = false) => {
  const ns = 'huefade' + Date.now();
  await seed(ns, { v3: true, v4: true, shapes: [], steps: [{ type: 'custom', params: { expr, cut: 180 }, on: true }], srcView: { cx, cy: 0, s }, nextId: 50, dc, sv: { at: 0, T: 1, scope: 'all', surf: 'plane' } });
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 60000, until: "typeof __cmwSteps === 'function' && !!window.GLR && __cmwSteps().ready.ready" });
  await ev('__cmwHideStrokes(true), 1');
  if (pal) { await ev(`GLR.setPalette(${JSON.stringify(pal)}), 1`); await settled({ max: 30000 }); }
  // (the palette point-sampled, as the fa = 0 mutant: every level of its prefilter the texels themselves)
  if (point) { await ev(`GLR._palPoint = true, __cmwPalette('wheel'), __cmwPalette(${JSON.stringify(pal)}), 1`); await settled({ max: 30000 }); }
  await settled({ max: 60000, until: '__cmwSvFixed() && !__cmwSvIdle().busy' }); await settled({ max: 60000 });
  return readCanvas();
};
const idf = await frame('z', S_PROD), prod = await frame(PROD_EXPR, S_PROD), gam = await frame('\\Gamma(z)\\cdot\\Gamma(z)', S_GAMMA);
const { W, H } = idf;
ok('the three frames are the same size', prod.W === W && gam.W === W && prod.H === H && gam.H === H, [W, H]);
const dpr = W / idf.cw;
// (the pixel's z, from the view's centre 0 and scale s: the frame's px over device px per unit)
const zAt = (px, py, s, cx = 0) => [cx + (px + 0.5 - W / 2) / (s * dpr), -(py + 0.5 - H / 2) / (s * dpr)];
const hueOf = (d, i) => Math.atan2(Math.sqrt(3) * (d[i + 1] - d[i + 2]), 2 * d[i] - d[i + 1] - d[i + 2]);
const chroma = (d, i) => Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]);
const wrap = (v) => { v = (v + Math.PI) % (2 * Math.PI); if (v < 0) v += 2 * Math.PI; return v - Math.PI; };
// the calibration: the argument of each hue (3600 bins, the circular mean of the identity frame's arguments there), and the wheel's chroma
const NB = 3600, cs = new Float64Array(NB), sn = new Float64Array(NB), ch = [];
for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
  const i = 4 * (py * W + px), [x, y] = zAt(px, py, S_PROD), r = Math.hypot(px + 0.5 - W / 2, py + 0.5 - H / 2);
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
  const r = Math.hypot(px + 0.5 - W / 2, py + 0.5 - H / 2);
  if (r < 20) continue;
  const [x, y] = zAt(px, py, S_PROD), b = argBin(Math.atan2(y, x));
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
    const r = Math.hypot(px + 0.5 - W / 2, py + 0.5 - H / 2);
    if (r < 20) continue;
    const i = 4 * (py * W + px), [x, y] = zAt(px, py, S_PROD);
    if (chroma(idf.d, i) > 0.5 * Cw) e.push(Math.abs(wrap(decode(idf.d, i) - Math.atan2(y, x))));
  }
  e.sort((a, b) => a - b);
  info.calibration99 = (e[Math.floor(e.length * 0.99)] || 0) * 180 / Math.PI;
  ok('control: the calibration frame decodes to its own arguments within 1 degree (99th percentile)', info.calibration99 < 1, info.calibration99);
}
// complex log-gamma, for Γ's exact argument and modulus: Stirling at z + 25 shifted back down (valid where Re z is over -24), and left of
// Re z = 0.5 the reflection Γ(z) = π / (sin(πz) Γ(1 - z)), whose Γ(1 - z) is on the right
const lnGammaS = (x, y) => {
  const N = 25;
  const clog = (a, b) => [Math.log(Math.hypot(a, b)), Math.atan2(b, a)];
  const cdivs = (a, b, c, d) => { const q = c * c + d * d; return [(a * c + b * d) / q, (b * c - a * d) / q]; };
  const zx = x + N, zy = y, l = clog(zx, zy);
  let re = (zx - 0.5) * l[0] - zy * l[1] - zx + 0.5 * Math.log(2 * Math.PI), im = (zx - 0.5) * l[1] + zy * l[0] - zy;
  const t1 = cdivs(1, 0, 12 * zx, 12 * zy); re += t1[0]; im += t1[1];
  let p3x = zx * zx - zy * zy, p3y = 2 * zx * zy;           // z^2
  const z3x = p3x * zx - p3y * zy, z3y = p3x * zy + p3y * zx;
  const t3 = cdivs(1, 0, 360 * z3x, 360 * z3y); re -= t3[0]; im -= t3[1];
  const z5x = z3x * p3x - z3y * p3y, z5y = z3x * p3y + z3y * p3x;
  const t5 = cdivs(1, 0, 1260 * z5x, 1260 * z5y); re += t5[0]; im += t5[1];
  for (let k = 0; k < N; k++) { const lk = clog(x + k, y); re -= lk[0]; im -= lk[1]; }
  return [re, im];
};
const lnGamma = (x, y) => {
  if (x >= 0.5) return lnGammaS(x, y);
  const g = lnGammaS(1 - x, -y), sx = Math.sin(Math.PI * x) * Math.cosh(Math.PI * y), sy = Math.cos(Math.PI * x) * Math.sinh(Math.PI * y);
  return [Math.log(Math.PI) - Math.log(Math.hypot(sx, sy)) - g[0], -Math.atan2(sy, sx) - g[1]];
};
const LN10 = Math.log(10), BAND_LO = Math.log10(1.2e-38), BAND_HI = -36;
const exactProd = (x, y) => { let la = 0, arg = 0; for (const [a, b] of PROD_ROOTS) { la += Math.log10(Math.hypot(x - a, y - b)); arg += Math.atan2(y - b, x - a); } return [arg, la]; };
const exactGamma2 = (x, y) => { const [re, im] = lnGamma(x, y); return [2 * im, 2 * re / LN10]; };
const scan = (f, exact, s, rootBox) => {
  const R = { band: 0, bad: 0, flushed: 0, flushedChroma: 0, kept: 0, keptFull: 0 };
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const r = Math.hypot(px + 0.5 - W / 2, py + 0.5 - H / 2);
    if (r < 20 || Math.abs(px + 0.5 - W / 2) < 2 || Math.abs(py + 0.5 - H / 2) < 2) continue;
    const [x, y] = zAt(px, py, s), [arg, lw] = exact(x, y), i = 4 * (py * W + px);
    if (lw >= BAND_LO && lw < BAND_HI) {
      R.band++;
      if (lw >= KEEP_LO) { R.kept++; if (chroma(f.d, i) >= 0.9 * wheelChroma(arg)) R.keptFull++; }
      if (chroma(f.d, i) > 0.5 * wheelChroma(arg) && Math.abs(wrap(decode(f.d, i) - arg)) * 180 / Math.PI > HUE_ERR) R.bad++;
    } else if (lw < BAND_LO - 0.05) { R.flushed++; R.flushedChroma += chroma(f.d, i); }
  }
  R.flushedMeanChroma = R.flushed ? R.flushedChroma / R.flushed / Cw : 0;
  return R;
};
const P = scan(prod, exactProd, S_PROD), G = scan(gam, exactGamma2, S_GAMMA);
info.prod = P; info.gamma2 = G;
ok(`the product of eight factors: no pixel in the decade above float32's floor draws a hue more than ${HUE_ERR}° off at a chroma over half the wheel's at its argument`, P.bad === 0, P);
ok(`Γ(z)·Γ(z): the same`, G.bad === 0, G);
ok(`the product keeps its colour where its argument is known: of its band pixels over 3.1e-37 (the argument at worst 6 degrees off), at least ${KEEP_MIN * 100} % keep 90 % of the wheel's chroma at their argument`, P.kept > 0 && P.keptFull >= KEEP_MIN * P.kept, P);
ok(`control: the band holds at least ${BAND_MIN} pixels of each scene`, P.band >= BAND_MIN && G.band >= BAND_MIN, [P.band, G.band]);
ok('Γ(z)·Γ(z) under float32\'s least normal is neutral: its mean chroma is at most a twentieth of the wheel\'s (control: at least 10,000 pixels)', G.flushed >= 10000 && G.flushedMeanChroma <= 0.05, G);
// the product's colours near its roots: neighbouring pixels differing by more than 40 levels, outside the middle 5 x 5 px
let steps = 0;
for (const [a, b] of PROD_ROOTS) {
  const cx = Math.round(W / 2 + a * S_PROD * dpr), cy = Math.round(H / 2 - b * S_PROD * dpr);
  for (let py = cy - 10; py <= cy + 10; py++) for (let px = cx - 10; px <= cx + 10; px++) {
    if (Math.abs(px - cx) <= 2 && Math.abs(py - cy) <= 2) continue;
    const i = 4 * (py * W + px);
    for (const j of [4, 4 * W]) if (Math.max(Math.abs(prod.d[i] - prod.d[i + j]), Math.abs(prod.d[i + 1] - prod.d[i + j + 1]), Math.abs(prod.d[i + 2] - prod.d[i + j + 2])) > 40) steps++;
  }
}
info.steps = steps;
ok(`the product's colours near its roots do not step in blocks: at most ${STEPS_MAX} neighbouring pixel pairs more than 40 levels apart within 10 px of the 8 roots (not the middle 5 × 5)`, steps <= STEPS_MAX, steps);
// the phase lines and saw draw brightness from the argument: in the style with them (enhanced) the product's luma near its roots does
// not step more than the footprint's floor allows (neighbouring pixels more than 6 levels of luma apart, outside the middle 5 x 5 px)
{
  const f = await frame(PROD_EXPR, S_PROD, 'enhanced');
  let st = 0;
  const luma = (d, i) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
  for (const [a, b] of PROD_ROOTS) {
    const cx = Math.round(W / 2 + a * S_PROD * dpr), cy = Math.round(H / 2 - b * S_PROD * dpr);
    for (let py = cy - 10; py <= cy + 10; py++) for (let px = cx - 10; px <= cx + 10; px++) {
      if (Math.abs(px - cx) <= 2 && Math.abs(py - cy) <= 2) continue;
      const i = 4 * (py * W + px);
      for (const j of [4, 4 * W]) if (Math.abs(luma(f.d, i) - luma(f.d, i + j)) > 6) st++;
    }
  }
  info.stepsEnhanced = st;
  ok(`the enhanced phase's brightness near the roots does not step: at most ${STEPS_ENH} neighbouring pixel pairs more than 6 levels of luma apart within 10 px of the 8 roots (control: over 300, the zeros' own colours)`, st <= STEPS_ENH && st > 300, st);
}
// where the argument is not known (|w| under the fade's bottom, 7.8e-38, with the root of the product at the pane's centre) the colour is one
// tone: those pixels' luma is one level, in the wheel at two zooms, in Grid (whose axis lines cover the region) and in arbPhase, whose luma runs from black to white
// with the argument
{
  const FADED = Math.log10(7.8e-38) - 0.05;
  for (const [name, sc, pal, dc] of [['the wheel, s 6e7', 6e7, '', 'phase'], ['the wheel, s 6e8', 6e8, '', 'phase'], ['arbPhase, s 6e7', 6e7, 'arbPhase', 'phase'], ['Grid, s 6e7', 6e7, '', 'grid']]) {
    const f = await frame(PROD_EXPR, sc, dc, ROOT_X, pal);
    const ls = [];
    for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
      if (Math.abs(px + 0.5 - W / 2) < 3 || Math.abs(py + 0.5 - H / 2) < 3) continue;
      const [x, y] = zAt(px, py, sc, ROOT_X);
      if (exactProd(x, y)[1] >= FADED) continue;
      const i = 4 * (py * W + px);
      ls.push(0.2126 * f.d[i] + 0.7152 * f.d[i + 1] + 0.0722 * f.d[i + 2]);
    }
    const sorted = ls.slice().sort((a, b) => a - b), med = sorted[sorted.length >> 1], one = ls.filter((l) => Math.abs(l - med) <= 1).length / ls.length;
    info['faded ' + name] = { n: ls.length, median: med, withinOne: one };
    ok(`${name}: where the argument is not known the colour is one tone (at least 98 % of those pixels within 1 level of luma of the median, the pane's own grid lines being the rest; control: at least 20,000 pixels)`, ls.length >= 20000 && one >= 0.98, info['faded ' + name]);
  }
}
// A bar at 0 (#3863: the Arb palettes sample the palette over the argument's footprint, Palette.bakeLevels and arbc): arbPhase draws its
// colours with the argument, so a quantized argument steps them. The product at its root 2e-5 at s 6e7 in arbPhase: the neighbouring
// pixel pairs (each pixel with its right and its down neighbour, counted once each) whose largest channel difference is over ARB_STEP
// levels are counted, and the largest such difference. The pane's grid lines are left out (pixels within 2 px of one). The lines are
// read from a frame the shader cannot change: the constant -1 in the same view and palette (one tone, the lines the columns and rows that
// are mostly not it); each run of adjacent flagged columns or rows is one line, the row needs 5 to 7 of each (this view has 7 across and
// 5 down: the floor of 5 is the count down, with no margin, so a frame that loses a line down fails the control, which is meant: the
// grid's geometry is fixed for this view) and at most MASK_MAX of the pane masked, so that a frame that is not flat cannot mask the pane
// and pass on nothing. llvmpipe (Vulkan 1.4.318, LLVM 20.1.2, 256 bits), 848 x 620 px at dpr 1: the page draws 0 pairs and a largest
// step of 15 (with 7 lines across, 5 down and 8.3 % of the pane masked, MASK_MAX 12 %), and the same at dpr 2 (1696 x 1240, CMW_DPR=2, 5.2 % masked); the page before the prefilter drew 183 pairs
// and 40 (#3755's head), 3,906 and 255 before the fade. The point-sampled palette (GLR._palPoint, the fa = 0 mutant) is red. The other
// Arb palettes at the same place are held at 0 pairs. Judged on llvmpipe or a renderer name that cannot be read; else the row made no
// check and is returned in noCheck with the name.
{
  const renderer = String(await ev(`(() => { const g = window.GLR && GLR.gl, e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL) || '') : ''; })()`));
  info.renderer = renderer;
  const flat = await frame('-1', 6e7, 'phase', ROOT_X, 'arbPhase');
  const med = (a) => a.slice().sort((u, v) => u - v)[a.length >> 1];
  const tone = [0, 1, 2].map((c) => { const v = []; for (let i = 0; i < W * H; i += 37) v.push(flat.d[4 * i + c]); return med(v); });
  const isLine = (i) => Math.max(Math.abs(flat.d[4 * i] - tone[0]), Math.abs(flat.d[4 * i + 1] - tone[1]), Math.abs(flat.d[4 * i + 2] - tone[2])) > 2;
  const cols = new Set(), rows = new Set();
  let runsX = 0, runsY = 0, prevX = -9, prevY = -9;
  for (let x = 0; x < W; x++) { let k = 0; for (let y = 0; y < H; y++) if (isLine(y * W + x)) k++; if (k > 0.6 * H) { if (x !== prevX + 1) runsX++; prevX = x; for (let d = -2; d <= 2; d++) cols.add(x + d); } }
  for (let y = 0; y < H; y++) { let k = 0; for (let x = 0; x < W; x++) if (isLine(y * W + x)) k++; if (k > 0.6 * W) { if (y !== prevY + 1) runsY++; prevY = y; for (let d = -2; d <= 2; d++) rows.add(y + d); } }
  const inX = [...cols].filter((x) => x >= 0 && x < W).length, inY = [...rows].filter((y) => y >= 0 && y < H).length;
  const masked = 1 - (1 - inX / W) * (1 - inY / H);
  const mask = runsX >= 5 && runsX <= 7 && runsY >= 5 && runsY <= 7 && masked <= MASK_MAX;
  const steps = (f) => {
    let n = 0, mx = 0;
    for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
      if (cols.has(x) || rows.has(y)) continue;
      const i = y * W + x;
      for (const j of [1, W]) {
        if (j === 1 ? cols.has(x + 1) : rows.has(y + 1)) continue;
        const st = Math.max(Math.abs(f.d[4 * i] - f.d[4 * (i + j)]), Math.abs(f.d[4 * i + 1] - f.d[4 * (i + j) + 1]), Math.abs(f.d[4 * i + 2] - f.d[4 * (i + j) + 2]));
        if (st > ARB_STEP) n++;
        mx = Math.max(mx, st);
      }
    }
    return { n, max: mx };
  };
  const f = await frame(PROD_EXPR, 6e7, 'phase', ROOT_X, 'arbPhase');
  const r = steps(f);
  info.arbSteps = Object.assign({ runsX, runsY, masked: +masked.toFixed(3) }, r);
  if (!renderer || /llvmpipe/.test(renderer)) {
    ok(`arbPhase at the root 2e-5, s 6e7: at most ${ARB_STEPS_MAX} off-grid pixel pairs with a channel more than ${ARB_STEP} levels apart and no step over ${ARB_MAX_STEP} (#3863; control: 5 to 7 grid lines each way and at most ${MASK_MAX} of the pane masked)`, r.n <= ARB_STEPS_MAX && r.max <= ARB_MAX_STEP && mask, info.arbSteps);
    // the point-sampled palette (the fa = 0 mutant) draws the wedges: the row is red there (control: 236 pairs and a largest step of 40 on
    // llvmpipe, the same every run; the floor ARB_POINT_MIN is under it)
    const fp = await frame(PROD_EXPR, 6e7, 'phase', ROOT_X, 'arbPhase', true), rp = steps(fp);
    info.arbStepsPoint = rp;
    ok(`control: the point-sampled palette (every level the texels) draws arbPhase's wedges at the root: more than ${ARB_POINT_MIN} pairs`, rp.n > ARB_POINT_MIN, rp);
    // where the argument is known the picture holds: pixels whose |w| is over 1e-35 and that the point-sampled frame draws flat (no step over
    // 2 levels to the right or down, a footprint under a column) differ by more than 1 level from the filtered frame in at most IDENT_MAX (572 of 264,985 on llvmpipe, the same every run; of the
    // whole pane 86,745 pixels differ)
    const f6 = await frame(PROD_EXPR, S_PROD, 'phase', 0, 'arbPhase'), p6 = await frame(PROD_EXPR, S_PROD, 'phase', 0, 'arbPhase', true);
    let flatN = 0, diff = 0, all = 0;
    for (let py = 0; py < H - 1; py++) for (let px = 0; px < W - 1; px++) {
      const i = 4 * (py * W + px);
      const d = Math.max(Math.abs(f6.d[i] - p6.d[i]), Math.abs(f6.d[i + 1] - p6.d[i + 1]), Math.abs(f6.d[i + 2] - p6.d[i + 2]));
      if (d > 1) all++;
      if (exactProd(...zAt(px, py, S_PROD))[1] < -35) continue;
      const stp = Math.max(Math.abs(p6.d[i] - p6.d[i + 4]), Math.abs(p6.d[i + 1] - p6.d[i + 5]), Math.abs(p6.d[i + 2] - p6.d[i + 6]), Math.abs(p6.d[i] - p6.d[i + 4 * W]), Math.abs(p6.d[i + 1] - p6.d[i + 4 * W + 1]), Math.abs(p6.d[i + 2] - p6.d[i + 4 * W + 2]));
      if (stp > 2) continue;
      flatN++; if (d > 1) diff++;
    }
    info.identity = { flat: flatN, differ: diff, differAll: all };
    ok(`where the argument is known the picture holds (the product at s 6e6 in arbPhase): of the ${flatN} pixels over 1e-35 that the point-sampled palette draws flat, at most ${IDENT_MAX} differ by more than 1 level from the filtered one (and under half of all the ${all} that differ)`, flatN > 20000 && diff <= IDENT_MAX && diff <= all / 2, info.identity);
    // ordinary maps (z and z^3 - 1 at s S_ORD, Phase): the prefilter softens each Arb palette's rays where they meet a zero (the footprint of
    // the argument there is wide), so a pixel changes: pixels of the whole left canvas (W x H, the view centred on 0) whose largest channel
    // differs by strictly more than ORD_STEP levels between the point-sampled
    // and the filtered frame, at most ORD_MAX[dpr][palette][scene] (the count the page draws on llvmpipe at that dpr, the same
    // run to run); the wheel's frames are unchanged. The over-blur mutant (arbc's footprint four times as wide) draws 151 to 9,275 at dpr 1
    // and 100 to 7,018 at dpr 2, each cell far over its bar (a bar is at most halfway from the page's count to the mutant's)
    const ordMax = ORD_MAX[Math.round(dpr)];
    if (!ordMax) noCheck.push(`ordinary maps: no bars at dpr ${dpr}`);
    else for (let sc = 0; sc < 2; sc++) {
      await frame(['z', 'z^3-1'][sc], S_ORD, 'phase', 0, 'arb');
      for (const pal of Object.keys(ordMax)) {
        const at = async (point) => { await ev(`GLR._palPoint = ${point}, __cmwPalette('wheel'), __cmwPalette(${JSON.stringify(pal)}), 1`); await settled({ max: 30000 }); return readCanvas(); };
        const fl = await at(false), pt = await at(true);
        let n = 0;
        for (let i = 0; i < fl.d.length; i += 4) if (Math.max(Math.abs(fl.d[i] - pt.d[i]), Math.abs(fl.d[i + 1] - pt.d[i + 1]), Math.abs(fl.d[i + 2] - pt.d[i + 2])) > ORD_STEP) n++;
        (info.ordinary = info.ordinary || {})[pal + (sc ? ' z^3-1' : ' z')] = n;
        ok(`${pal} on ${['z', 'z^3 - 1'][sc]}, s ${S_ORD}: at most ${ordMax[pal][sc]} pixels (of ${W * H}) change by more than ${ORD_STEP} levels with the prefilter at dpr ${Math.round(dpr)}`, n <= ordMax[pal][sc], n);
      }
    }
    // cost, timed and reported only (TIMING in ci/browser_suites.js; the gate is the fetch count below): a glide
    // frame of the product in arbPhase (x 0.2 to 0.6), five frames timed with the palette prefiltered and five with
    // it point-sampled, PAIRS pairs back to back: the median of the paired differences is at most PAIR_MS ms. Both
    // sides make one filtered 8-texel fetch (GLR._palPoint copies level 0 into every level of the texture, so the
    // point-sampled side reads the same texels through the same call), so the paired difference is frame-time noise:
    // on llvmpipe the medians of six runs read -12.6 to +11.9 ms, single differences -53.5 to +41.8 ms, both signs
    // in every run. The row is reported only; the gate is the fetch count below
    // judged where ci/perf_busy.js's guard reads the machine quiet from the start (a quiet wait first) to the end
    // (sectionGuard: foreign CPU where /proc is, else the 1-min load), else no check
    {
      const l0 = await quietLoad();
      await frame(PROD_EXPR, S_PROD, 'phase', 0, 'arbPhase');
      const T = `(async () => { const ms = [], px = new Uint8Array(4); for (let i = 0; i < 5; i++) { const t0 = performance.now(); __cmwSteps({ x: 0.2 + 0.1 * i }); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); GLR.gl.readPixels(0, 0, 1, 1, GLR.gl.RGBA, GLR.gl.UNSIGNED_BYTE, px); ms.push(performance.now() - t0); } return ms; })()`;
      const run = async (point) => { await ev(`GLR._palPoint = ${point}, __cmwPalette('wheel'), __cmwPalette('arbPhase'), 1`); await settled({ max: 30000 }); await ev('__cmwSteps({ x: 0.1 }), 1'); await settled({ max: 30000 }); const ms = await ev(T); return med(ms); };
      const diffs = [];
      for (let k = 0; k < PAIRS; k++) { const a = await run(false), b = await run(true); diffs.push(a - b); }
      const g = BUSY.sectionGuard(), md = med(diffs);
      info.pairs = { diffs: diffs.map((v) => +v.toFixed(1)), median: +md.toFixed(1), wait: l0, guard: g.note };
      if (g.quiet) ok(`a glide frame of the product in arbPhase: the prefiltered palette costs at most ${PAIR_MS} ms over the point-sampled one (median of ${PAIRS} paired differences)`, md <= PAIR_MS, info.pairs);
      else noCheck.push(`prefilter cost pairs: median ${info.pairs.median} ms (${g.why})`);
    }
    // the cost's deterministic bar (#4051): the prefilter is one trilinear fetch (8 texels), as the point-sampled
    // palette's is (the levels hold the same texels), so its cost is fixed by the program's text: every palette
    // fetch the page's programs make is in arbc, one sampler call there, and the inlined fragment stage
    // (ci/glsl_inline.js's inline: each function's text once per copy) holds arbc at its two call sites (the colour
    // at the argument and the fade's floor tone, pb and pm) and so PAL_FETCHES calls, whatever the filter; no
    // function that fetches the palette loops (a software box filter would). The point-sampled program has the same
    // 2 call sites. The palette's level count (Palette.bakeLevels, the texture's memory) is in info beside it
    {
      const srcs = await ev('window.__palSrc || []');
      const fetches = srcs.map((src) => {
        const inl = inline(src, 'main'), own = {}, loops = [];
        let total = 0;
        for (const [n, f] of functions(preprocess(src).text)) {
          const k = (f.text.match(/\btexture\w*\s*\(\s*uPalT\b/g) || []).length;
          if (!k) continue;
          own[n] = k;
          total += k * (inl.copies.get(n) || 0);
          if (/\b(for|while)\s*\(/.test(f.text)) loops.push(n);
        }
        return { own, total, loops };
      });
      info.palFetches = { programs: fetches, levels: await ev('Palette.LEVELS') };
      const one = (f) => f.total === PAL_FETCHES && f.own.arbc === 1 && Object.keys(f.own).length === 1;
      ok(`arbPhase's colour program makes ${PAL_FETCHES} palette sampler calls (one in arbc, at its two call sites), `
        + 'counted over the inlined stage, in each program that reads the palette '
        + '(the prefilter is one trilinear fetch, #3863)',
      fetches.length > 0 && fetches.every(one), info.palFetches);
      const flat = fetches.length > 0 && fetches.every((f) => f.loops.length === 0);
      ok('no function that fetches the palette contains a for or while loop (a looped tap filter would multiply the '
        + 'calls the count cannot see)', flat, info.palFetches);
    }
    // the other Arb palettes at the same place stay at 0 pairs: they go dark at tiny |w|, so no argument-driven edge, and the filter adds none
    for (const pal of ['arb', 'arbDodge', 'chrome', 'warm', 'cold', 'tomato']) {
      const g = steps(await frame(PROD_EXPR, 6e7, 'phase', ROOT_X, pal));
      info['arb_' + pal] = g;
      ok(`${pal} at the root 2e-5, s 6e7: 0 off-grid pixel pairs more than ${ARB_STEP} levels apart (the filter adds no edge)`, g.n === 0, g);
    }
  } else noCheck.push(`arbPhase colour steps at the root, s 6e7: ${r.n} pairs, not judged (${renderer})`);
}
// (a regression guard, not red before the guard on a software renderer: the guard is for drivers where max(NaN, x) is undefined)
// a w that is NaN or infinite keeps dcolorAt's colour: the no-value hatch (two greys, #7F7F7F and #6A6A6A) and the infinity's #F5F5F5, neither
// taken to a neutral or darkened. e^(e^(e^z)) overflows float32 over much of the pane, to infinity and to NaN: the pixels in those greys are
// at least GREY_MIN, none is darker than the hatch's darker grey would be if the fade were to leave a hue's luminance (the wheel's colours
// are never under 60 levels at its lightness), and the frame has pixels of each grey
{
  const f = await frame('e^{e^{e^{z}}}', S_GAMMA);
  let hatch = 0, inf = 0, dark = 0;
  for (let i = 0; i < f.d.length; i += 4) {
    const a = Math.min(f.d[i], f.d[i + 1], f.d[i + 2]), b = Math.max(f.d[i], f.d[i + 1], f.d[i + 2]);
    if (b - a <= 1 && a >= 100 && b <= 132) hatch++;
    else if (b - a <= 1 && a >= 244 && b <= 246) inf++;
    if (b < 60) dark++;
  }
  info.nanInf = { hatch, inf, dark };
  ok(`NaN and infinite values keep dcolorAt's greys: at least ${GREY_MIN} pixels of the hatch's grey and of the infinity's, none under 60 levels`, hatch >= GREY_MIN && inf >= GREY_MIN && dark === 0, info.nanInf);
}
return { pass: fails.length === 0, fails, noCheck, info, guard: BUSY.guardTally() };
