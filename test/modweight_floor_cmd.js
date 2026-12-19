// modWeight's bottom fade (#3452, #3399): the modulus lines' weight is smoothstep(ln 1e-35, ln 1e-31, ln |w|), 0 at CX_KEEP's floor (where
// a colour evaluation holds |w|) up to 1 at 1e-31, so the lines fade out over four decades instead of stopping on an edge. F = e^z over
// Re z from -90 to -62, so that ln |F| = Re z and the modulus lines, at ln |F| = k 2π / 12, are lines of constant Re z: in the steps view
// at rest on plane z coloured from w1 = F, 848 × 620 px of the left pane (srcView cx -76, s 30):
// - the plane, the Contours colouring (its modulus isolines, 0.5 kf of the ink: src/gl/01-state-glsl-2d.js);
// - the Landscape, heights Re F (the plate at 0, inside the box: the line is drawn only where the surface stands at its own height),
//   the camera straight down with Re z across the pane (yaw -90 degrees, pitch 90 degrees, distance 3.3), its modulus line
//   (src/gl/03-glsl-3d.js, kf of the line's ink); each column's Re z from __cmwLandSurfacePx (a plate seen square on: linear).
// Each pixel column's mean lightness (Rec. 601) over the middle rows; a line's contrast is the area of its column profile's departure,
// over 7 px about it, from the mean of the columns half a line spacing either side (integrated, so the line's place in its pixel does
// not count). Against the lines of the full band (|w| over 1e-31; the pane's grid at Re z = 5k left out):
// - each quarter of the fade (1e-35 to 1e-31) has a mean contrast over the full band's within 1 level over the full band's peak contrast
//   of the analytic weight's mean at its own lines (src/gl's modWeight; at the quarter's centre the weight is off by up to 0.035 from the
//   mean at the lines, which sit at fixed ln |w|);
// - under the floor (|w| under 1e-35) the lines' places depart from the columns half a spacing either side as much as places a quarter
//   of a spacing off the lines do, within 1 level on the mean (the Landscape's own texture departs alike at both: it is the difference
//   that is judged);
// - the frame is the program's under test: the draws took `color` (the plane) and `land` (the Landscape), GLR.tapUse.
// Not judged: the classic Modulus colouring's log2 lines. Its ground at |w| under 1e-27 is gray(0.08), and its lines mix 0.15 of black
// into it: their contrast there is under a level (0.67 in the full band), so modWeight is judged through Contours and the Landscape.
// Judged on llvmpipe or a renderer name that cannot be read; elsewhere the rows are returned in noCheck with the name.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, noCheck, info}.
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
// (KEEP_LN's floor and fade, src/glslroots.js: ln 1e-35 and ln 1e-31; the lines' spacing in ln |w|, 2π over the 12 sectors)
const FLOOR = -80.590478, FADE = -71.380138, Q = 2 * Math.PI / 12, CX = -76, S = 30, FLOOR_LEVELS = 1;
const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const RDY = "typeof __cmwSteps === 'function' && __cmwSteps().ready.ready && GLR.pendingLinks === 0";
await view(1200, 800, false, false);
// (the renderer that draws the frames: the app's own context, GLR.gl, read once the first page is up)
const RENDERER = "(() => { const g = window.GLR && GLR.gl, e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL) || '') : ''; })()";
let renderer = '', judged = true;
// each column's mean lightness over rows y0..y1 (fractions of the pane's height)
const PROFILE = (y0, y1) => `(() => { const c = document.getElementById('canvasL'), W = c.width, H = c.height, d = c.getContext('2d').getImageData(0, 0, W, H).data;
  const a = Math.round(${y0} * H), b = Math.round(${y1} * H), col = [];
  for (let x = 0; x < W; x++) { let t = 0; for (let y = a; y < b; y++) { const i = 4 * (y * W + x); t += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; } col.push(t / (b - a)); }
  return { W, H, dpr: W / c.clientWidth, col }; })()`;
// the lines' contrasts along a profile whose column x is Re z = re0 + x / per (columns of the pane's grid, every 5, and those within
// `edge` of the profile's ends left out): { lr, area, peak, gap } each, gap the departure half a spacing off the line
const linesOf = (col, re0, per, edge) => {
  const out = [], h = Math.round(Q * per / 2), x0 = (re) => (re - re0) * per;
  for (let k = Math.ceil((re0 + edge) / Q); ; k++) {
    const lr = k * Q, x = Math.round(x0(lr) - 0.5);
    if (x + h + 4 >= col.length - edge * per) break;
    if (x - h - 4 < edge * per || Math.abs(lr / 5 - Math.round(lr / 5)) * 5 * per < 5) continue;
    const ref = (c) => (col[c - h - 1] + col[c - h] + col[c - h + 1] + col[c + h - 1] + col[c + h] + col[c + h + 1]) / 6;
    const dev = (c) => { const g = ref(c); let area = 0, peak = 0; for (let j = c - 3; j <= c + 3; j++) { area += Math.abs(col[j] - g); peak = Math.max(peak, Math.abs(col[j] - g)); } return { area, peak }; };
    const on = dev(x), off = dev(x + Math.round(h / 2));
    out.push({ lr, area: on.area, peak: on.peak, offPeak: off.peak, w: smooth((lr - FLOOR) / (FADE - FLOOR)) });
  }
  return out;
};
const judgeLines = (tag, lines) => {
  const full = lines.filter((o) => o.lr > FADE + 0.3), below = lines.filter((o) => o.lr < FLOOR - 0.3);
  const fullArea = full.reduce((a, o) => a + o.area, 0) / Math.max(1, full.length), fullPeak = full.reduce((a, o) => a + o.peak, 0) / Math.max(1, full.length);
  const tol = 1 / Math.max(fullPeak, 1e-9);
  const quarters = [0, 1, 2, 3].map((i) => {
    const a = FLOOR + i * (FADE - FLOOR) / 4, b = a + (FADE - FLOOR) / 4, L = lines.filter((o) => o.lr >= a && o.lr < b);
    return { n: L.length, ratio: +(L.reduce((s, o) => s + o.area, 0) / Math.max(1, L.length) / fullArea).toFixed(4), weight: +(L.reduce((s, o) => s + o.w, 0) / Math.max(1, L.length)).toFixed(4) };
  });
  const floor = below.length ? +Math.abs(below.reduce((a, o) => a + o.peak - o.offPeak, 0) / below.length).toFixed(2) : null;
  const r = info[tag] = { fullLines: full.length, fullPeak: +fullPeak.toFixed(2), tol: +tol.toFixed(4), quarters, floor, belowLines: below.length };
  if (!judged) { noCheck.push(`${tag}: quarters ${JSON.stringify(quarters)}, under the floor ${floor}, not judged (${renderer})`); return; }
  ok(`${tag}: the full band has its lines (at least 8, a peak contrast over 10 levels)`, full.length >= 8 && fullPeak > 10, r);
  quarters.forEach((q, i) => ok(`${tag}: the fade's quarter ${i + 1} has its lines' contrast at its analytic weight, ${q.weight}, within ${r.tol} of the full band's`, q.n >= 2 && Math.abs(q.ratio - q.weight) <= tol, r));
  ok(`${tag}: under the floor the lines' places depart as the texture off them does, within ${FLOOR_LEVELS} level on the mean`, below.length >= 4 && floor <= FLOOR_LEVELS, r);
};
const open = async (surf, extra) => {
  const ns = 'modwf' + Date.now();
  await seed(ns, Object.assign({ v3: true, v4: true, v5: true, v6: true, dc: 'modulus', steps: [{ type: 'custom', params: { expr: 'e^{z}', cut: 180 }, on: true }], shapes: [], nextId: 50, srcView: { cx: CX, cy: 0, s: S }, sv: { at: 0, T: 1, scope: 'all', surf } }, extra));
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  return (await settled({ max: 60000, until: RDY })).ok;
};
// the plane, Contours
{
  const up = await open('plane', {});
  renderer = String(await ev(RENDERER)); info.renderer = renderer; judged = !renderer || /llvmpipe/.test(renderer);
  await ev('__cmwHideStrokes(true), GLR.tapUse(true), __cmwSteps({ bare: false }), 1');
  await settled({ max: 30000, until: RDY });
  const p = await ev(PROFILE(0.35, 0.65)), progs = await ev('GLR.tapUse(false)');
  info.planeProgs = progs;
  ok("the plane's frame is the colour plot's (its draws took `color`)", up && progs.includes('color'), { up, progs });
  judgeLines('the plane (Contours)', linesOf(p.col, CX - p.W / 2 / (S * p.dpr), S * p.dpr, 0.2));
}
// the Landscape, heights Re F, from straight above
{
  const up = await open('land', { height: 're' });
  await ev("GLR.tapUse(true), __cmwCam('L', { pitch: 1.5707, yaw: -1.5708, dist: 3.3 }), 1");
  await settled({ max: 30000, until: RDY });
  const progs = await ev('GLR.tapUse(false)');
  info.landProgs = progs;
  ok("the Landscape's frame is its colour program's (its draws took `land`)", up && progs.includes('land'), { up, progs });
  // (rows between the Im z labels at 51 and 0, columns by the surface's own place on the pane)
  const m = await ev('[-90, -62].map((x) => __cmwLandSurfacePx(x, 0))'), p = await ev(PROFILE(0.49, 0.63));
  const ok2 = !!(m[0] && m[1]);
  ok('the Landscape maps Re z to the pane (__cmwLandSurfacePx)', ok2, m);
  if (ok2) {
    const per = (m[1][0] - m[0][0]) * p.dpr / 28;
    judgeLines('the Landscape', linesOf(p.col, -90 - m[0][0] * p.dpr / per, per, 1.2));
  }
}
return { pass: fails.length === 0, fails, noCheck, info };
