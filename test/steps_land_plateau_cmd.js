// The Landscape's argument lines where the argument is quantized (#3760): Γ(z)·Γ(z) on the Landscape has a far plateau (the floor's
// corner at Re z under -14, |Im z| over 4, where |Γ(z)²| is under 1e-70) in which |w| is under float32's least normal, so w is 0 and the
// argument is the quantized guess of a flushed value. The Landscape's fragment colour draws the argument's lines (every 30 degrees)
// through the argument, so they stepped there in bands, two tones of 50 % of the pixels each, one-pixel dots at dpr 2, instead of one
// tone, as the Plane's colour, which filters its phase footprint by the argument's error (argFoot), already did. The lines are found by
// two frames that differ only in the lines' colour (GLR._argLine, white then black): a pixel where they differ by more than LINE_STEP
// levels has a line. At the default camera, 1200 x 800 page, the left pane:
// - the plateau (a rectangle picked well inside it, its four corners checked against the exact order of |Γ(z)²|; control: at least
//   RECT_MIN pixels): no pixel with a line, and none more than TONE levels from the rectangle's median in the plain frame (one tone);
//   integration drew 1,466 and 1,459 of its 2,925 pixels at dpr 1, 650 of 11,700 at dpr 2;
// - the identity map z: the pixels with a line are Z_LINES, as they were (the widening reaches only where |w| is tiny);
// - e^(e^(e^z)), where w is NaN and infinite over much of the pane: the pixels with a line are EE_LINES (a w that is not finite keeps
//   the screen's footprint: without that 24,953 at dpr 1; integration drew 34,066, the rest of the change is the flushed corners). Here
//   |w| reaches e^80, where ln |w| / q is about 150 and sawAA takes fract(x) first: the base tone is exact there, and against the unreduced
//   sawAA (31,534 and 107,044) 4 and 7 pixels at dpr 1 and 2 change sides of the line test (all have a largest channel difference of 9
//   against the threshold's 8: a level of the base tone moves them), 2 and 3 more lit.
// The counts are the same every run on llvmpipe (Vulkan 1.4.318, LLVM 20.1.2, 256 bits); other renderers return noCheck with their name,
// and so does a dpr other than 1 and 2.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, noCheck, info}.
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const LINE_STEP = 8, TONE = 3, RECT_MIN = 2000, PLATEAU_LOG = -70;
const Z_LINES = { 1: 2879, 2: 5949 }, EE_LINES = { 1: 31536, 2: 107047 };
await view(1200, 800, false, false);
const loadScene = async (expr) => {
  const ns = 'landplat' + Date.now();
  await seed(ns, { v3: true, v4: true, shapes: [], steps: [{ type: 'custom', params: { expr, cut: 180 }, on: true }], srcView: { cx: 0, cy: 0, s: 6 }, nextId: 50, sv: { at: 0, T: 1, scope: 'all', surf: 'land' } });
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 90000, until: "typeof __cmwSteps === 'function' && !!window.GLR && __cmwSteps().ready.ready" });
  await ev('__cmwHideStrokes(true), 1');
  await settled({ max: 90000, until: '__cmwSvFixed() && !__cmwSvIdle().busy' }); await settled({ max: 90000 });
};
const read = () => ev(`(() => { const c = document.getElementById('canvasL'); return { W: c.width, H: c.height, cw: c.clientWidth, d: Array.from(c.getContext('2d').getImageData(0, 0, c.width, c.height).data) }; })()`);
// (a frame with the argument lines in the colour col: the palette chosen and chosen back draws the frame again)
const withLines = async (col) => {
  await ev(`GLR._argLine = ${JSON.stringify(col)}, __cmwPalette('arb'), __cmwPalette('wheel'), 1`);
  await settled({ max: 60000 }); await settled({ max: 60000, until: '__cmwSvFixed() && !__cmwSvIdle().busy' });
  return read();
};
const lit = (fw, fb, box) => {
  let n = 0;
  for (let y = box[1]; y < box[3]; y++) for (let x = box[0]; x < box[2]; x++) {
    const i = 4 * (y * fw.W + x);
    if (Math.max(Math.abs(fw.d[i] - fb.d[i]), Math.abs(fw.d[i + 1] - fb.d[i + 1]), Math.abs(fw.d[i + 2] - fb.d[i + 2])) > LINE_STEP) n++;
  }
  return n;
};
// log10 |Γ(z)²| for Re z under 0 and |Im z| over 2: Γ(z) = π / (sin(πz) Γ(1 - z)), |sin πz| about e^(π |Im z|) / 2, and Stirling's ln|Γ(w)|
// = (u - 1/2) ln|w| - v arg w - u + ln(2π) / 2 for w = u + iv (u over 14: the error is far under the margin)
const log10Gamma2 = (x, y) => {
  const u = 1 - x, v = -y, lg = (u - 0.5) * Math.log(Math.hypot(u, v)) - v * Math.atan2(v, u) - u + 0.5 * Math.log(2 * Math.PI);
  return 2 * (Math.log(Math.PI) - (Math.PI * Math.abs(y) - Math.log(2)) - lg) / Math.LN10;
};
const renderer = String(await ev(`(() => { const g = window.GLR && GLR.gl, e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL) || '') : ''; })()`));
info.renderer = renderer;
const judged = !renderer || /llvmpipe/.test(renderer);
for (const [name, expr] of [['gg', '\\Gamma(z)\\cdot\\Gamma(z)'], ['z', 'z'], ['ee', 'e^{e^{e^{z}}}']]) {
  await loadScene(expr);
  const fw = await withLines([1, 1, 1]), fb = await withLines([0, 0, 0]);
  const W = fw.W, H = fw.H, dpr = Math.round(W / fw.cw);
  info.size = [W, H, dpr];
  if (!judged || !(dpr === 1 || dpr === 2)) { noCheck.push(`${name}: not judged (${renderer}, dpr ${dpr})`); continue; }
  if (name === 'gg') {
    // (the rectangle in fractions of the pane: x 0.3464 to 0.3984, y 0.5408 to 0.6426)
    const x0 = Math.round(0.3464 * W), x1 = Math.round(0.3984 * W), y0 = Math.round(0.5408 * H), y1 = Math.round(0.6426 * H);
    const corners = await evJson(`JSON.stringify(((c) => { const r = c.getBoundingClientRect(); return [[${x0}, ${y0}], [${x1}, ${y0}], [${x0}, ${y1}], [${x1}, ${y1}]].map(([x, y]) => __cmwSound({ pick: [r.left + x / ${dpr}, r.top + y / ${dpr}] })); })(document.getElementById('canvasL')))`);
    const logs = corners.map((c) => (c && c[0] < 0 && Math.abs(c[1]) > 2 ? log10Gamma2(c[0], c[1]) : 0));
    ok(`control: the rectangle's four corners are on the plateau (log10 |Γ(z)²| under ${PLATEAU_LOG}) and it has at least ${RECT_MIN} pixels`, logs.every((v) => v < PLATEAU_LOG) && (x1 - x0) * (y1 - y0) >= RECT_MIN, { corners, logs: logs.map((v) => +v.toFixed(0)) });
    const L = [];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = 4 * (y * W + x); L.push((fw.d[i] + fw.d[i + 1] + fw.d[i + 2]) / 3); }
    const med = L.slice().sort((a, b) => a - b)[L.length >> 1], off = L.filter((v) => Math.abs(v - med) > TONE).length, n = lit(fw, fb, [x0, y0, x1, y1]);
    info.plateau = { n, off, of: L.length };
    ok(`the plateau of Γ(z)·Γ(z) on the Landscape (dpr ${dpr}): no pixel with an argument line, and none more than ${TONE} levels from the median (one tone)`, n === 0 && off === 0, info.plateau);
  } else {
    const n = lit(fw, fb, [0, 0, W, H]), want = (name === 'z' ? Z_LINES : EE_LINES)[dpr];
    info[name] = n;
    ok(`${name === 'z' ? 'z' : 'e^(e^(e^z))'} on the Landscape (dpr ${dpr}): ${want} pixels with an argument line, as before the plateau's lines were filtered${name === 'z' ? '' : ' (a w that is not finite keeps the screen footprint)'}`, n === want, n);
  }
}
return { pass: fails.length === 0, fails, noCheck, info };
