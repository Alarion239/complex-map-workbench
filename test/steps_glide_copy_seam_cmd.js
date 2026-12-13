// The seam where a glide's sheet copies meet (Refs #3190): √z then exp, Everywhere, colour on the image (T 2), draws on
// exp's glide both of √'s sheets, the principal one and the other one's copy, and the two meet along the image of √'s
// cut. The colour is continuous across that line (each side's w2 = e^(±√z) meets the other's there), so it is no genuine
// discontinuity: it must read as a plain anti-aliased step, with no pale line where neither copy covers the whole pixel.
// √'s cut at 90° (CUT): its image is a spiral that crosses the colour pattern's own lines (the Tiles' |w2| = 1 ring and
// tile edges) instead of lying on one, as the cut at 180° does on |w2| = 1, whose white line would read as a ridge.
// At each Opacity of ALPHAS (1, and 0.85, where two copies that both cover a seam pixel would show it twice), the colour
// layer alone (bare: no cut drawn over the seam, as a glide frame draws its nearest plane's), lines and paths off, at
// srcView s of SCALES, the thread held at x 1.5 on exp's glide. A glide draws the copies only with the sheets off, between
// planes at or before T (svGlideSheets, svColoured), and such a frame is opaque at any Opacity (svCarryAlpha): the frame at
// 0.85 is the frame at 1, byte for byte (its pixels' hash), a row that fails once the copies are drawn at the slider's
// opacity, and the double cover becomes visible to the ridge rows. Along the cut's image (H_u at
// z = rho e^(i CUT), rho log-spaced over RHO, H_u the glide record's own map), each pixel whose sides OFF px either way
// along the curve's normal lie in the pane is a row (each pixel once, none within FAR px of H_u(0), where the sheets meet
// at a point), unless a side is the no-value colour (one copy missing, not two meeting) or the pixel lies within EDGE_PX
// of a line of the pattern on either sheet (ln|w2| or arg w2 a multiple of q = 2 pi / 12, the Tiles' default sectors: a
// line 1.25 px wide whose anti-aliased edge reaches the NEAR px a ridge is looked for in);
// a row is a pale ridge when the brightest pixel within NEAR px of it along the normal is brighter (the mean of R, G and
// B) than both sides by more than RIDGE levels (eyes' measure on #3190), a dark one when the darkest is darker than both by
// more than RIDGE, and off-colour when a pixel within NEAR px lies more than RIDGE levels (its largest channel) off the
// blend of the two sides' colours (the segment between them in RGB, where an anti-aliased step between the copies lies):
// - the frame has both copies: the glide's record has 2 sheets and is the inverse pass's (#3192's sector walk: the
//   copies of √'s sheets, not the carried meshes), and at most the share BLANK_MAX of the pixels kept so far (rows and
//   no-value ones) has a no-value side (a copy missing along the seam does not pass as a skip);
// - at most RIDGE_MAX pale, dark and off-colour ridges;
// - control: at least MIN_ROWS rows; and the measure sees a seam that is wrong: the kept frame with each row's pixel
//   darkened by MARK levels has dark ridges and no pale ones, and with it tinted (red up and green down by MARK, its
//   brightness the same) has off-colour ridges and no pale or dark ones.
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const need = (r, what) => { if (r && r.__exc !== undefined) throw new Error(what + ' failed: ' + r.__exc); return r; };
const { hold, grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const HELD_X = 1.5, SCALES = [15, 60, 240], CUT = 90, OFF = 3.5, NEAR = 1.5, RIDGE = 18, RIDGE_MAX = 0, MIN_ROWS = 20;
const BLANK_MAX = 0.1, ALPHAS = [1, 0.85], MARK = 50;
const RHO = [1e-3, 1e4], N_RHO = 4000, FAR = 12, EDGE_PX = 3, SECTORS = 12, NO_VALUE = [252, 253, 253];
const S = (type, params = {}) => ({ type, params, on: true });
const STEPS = [S('root', { n: 2, cut: CUT, k: 0 }), S('exp')];
await view(1200, 800, false, false);
// (a fresh page of the chain at srcView s and Opacity alpha, then the steps view Everywhere on the plane at T 2, the
// colour layer alone)
const open = async (s, alpha) => {
  const extra = { alpha, lines: false, unit: true, snap: true, outline: true, sheets: false, targets: [] };
  extra.srcView = { cx: 0, cy: 0, s };
  await openSteps(PORT, STEPS, extra);
  const up = await settled({ max: 60000, until: 'typeof __cmwSvX === "function" && !!window.GLR' });
  if (!up.ok) throw new Error('the page hooks are not up: ' + JSON.stringify(up));
  const go0 = "__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, T: 2, bare: true })";
  need(await ev(`(__cmwSet('paths', false), ${go0}, 1)`), 'the steps view');
  await settled({ max: 120000, until: '!__cmwSteps().moving && __cmwSvX() === 0' });
};
// (the rows and ridges of the kept frame tag along the cut's image, read through the record the frame was kept with;
// mark 'dark' or 'tint': each row's pixel first changed so, in a copy of the frame)
const ridges = (tag, mark = null) => ev(`(() => {
  const at = window.__heldAt[${JSON.stringify(tag)}], g = at.g, mark = ${JSON.stringify(mark)};
  const d = mark ? window.__heldPx[${JSON.stringify(tag)}].slice() : window.__heldPx[${JSON.stringify(tag)}];
  const c = document.getElementById('canvasL'), W = c.width, Ht = c.height, k = W / g.w, v = g.view;
  const nv = ${JSON.stringify(NO_VALUE)};
  const px = (w) => [((w.re - v.cx) * v.s + g.w / 2) * k, (g.h / 2 - (w.im - v.cy) * v.s) * k];
  const at4 = (x, y) => 4 * (Math.round(y) * W + Math.round(x));
  const lum = (x, y) => { const i = at4(x, y); return (d[i] + d[i + 1] + d[i + 2]) / 3; };
  const rgb = (x, y) => { const i = at4(x, y); return [d[i], d[i + 1], d[i + 2]]; };
  // (how far colour c lies off the blend of colours a and b: its largest channel off the nearest point of the segment)
  const offBlend = (c, a, b) => {
    const e = [0, 1, 2].map((j) => b[j] - a[j]), ee = e[0] * e[0] + e[1] * e[1] + e[2] * e[2];
    const t = ee > 0 ? Math.max(0, Math.min(1, [0, 1, 2].reduce((sum, j) => sum + (c[j] - a[j]) * e[j], 0) / ee)) : 0;
    return Math.max(...[0, 1, 2].map((j) => Math.abs(c[j] - a[j] - t * e[j])));
  };
  const blank = (x, y) => {
    const i = at4(x, y);
    return Math.max(Math.abs(d[i] - nv[0]), Math.abs(d[i + 1] - nv[1]), Math.abs(d[i + 2] - nv[2])) <= 3;
  };
  const inside = (p) => p[0] >= 2 && p[1] >= 2 && p[0] < W - 2 && p[1] < Ht - 2;
  const q = 2 * Math.PI / ${SECTORS}, ca = Math.cos(${CUT} * Math.PI / 180), sa = Math.sin(${CUT} * Math.PI / 180);
  // (the pixels from z's image to the nearest line of the pattern on either sheet: w2 = e^(±√z), ln|w2| = ±Re √z and
  // arg w2 = ±Im √z, each a multiple of q on a line; its gradient in frame px |d√z/dz| / |H'(z)| / (s k))
  const edgePx = (z, rho) => {
    const h = 1e-6 * rho, f0 = g.H(z), f1 = g.H({ re: z.re + h * ca, im: z.im + h * sa });
    const dH = Math.hypot(f1.re - f0.re, f1.im - f0.im) / h;
    const sq = Math.sqrt(rho), gr = 1 / (2 * sq) / dH / (v.s * k);
    const a = sq * Math.cos(${CUT} * Math.PI / 360), b = sq * Math.sin(${CUT} * Math.PI / 360);
    return Math.min(...[a, -a, b, -b].map((x) => Math.abs(x / q - Math.round(x / q)) * q / gr));
  };
  const pts = [];
  for (let i = 0; i <= ${N_RHO}; i++) {
    const rho = ${RHO[0]} * Math.pow(${RHO[1] / RHO[0]}, i / ${N_RHO}), z = { re: rho * ca, im: rho * sa }, w = g.H(z);
    if (w && isFinite(w.re) && isFinite(w.im)) pts.push({ p: px(w), z, rho });
  }
  const o = g.H({ re: 0, im: 0 }), po = o && isFinite(o.re) ? px(o) : null, seen = new Set();
  let rows = 0, pale = 0, dark = 0, off = 0, blanks = 0, edges = 0;
  const where = [];
  for (let i = 1; i + 1 < pts.length; i++) {
    const p = pts[i].p, tx = pts[i + 1].p[0] - pts[i - 1].p[0], ty = pts[i + 1].p[1] - pts[i - 1].p[1], tl = Math.hypot(tx, ty);
    if (!(tl > 0)) continue;
    const ux = -ty / tl, uy = tx / tl, a = [p[0] + ux * ${OFF}, p[1] + uy * ${OFF}], b = [p[0] - ux * ${OFF}, p[1] - uy * ${OFF}];
    if (!inside(p) || !inside(a) || !inside(b)) continue;
    const key = Math.round(p[0]) + ',' + Math.round(p[1]);
    if (seen.has(key) || (po && Math.hypot(p[0] - po[0], p[1] - po[1]) < ${FAR})) continue;
    seen.add(key);
    if (blank(a[0], a[1]) || blank(b[0], b[1])) { blanks++; continue; }
    if (edgePx(pts[i].z, pts[i].rho) < ${EDGE_PX}) { edges++; continue; }
    rows++;
    if (mark) {
      const i = at4(p[0], p[1]), dv = mark === 'dark' ? [-${MARK}, -${MARK}, -${MARK}] : [${MARK}, -${MARK}, 0];
      for (let j = 0; j < 3; j++) d[i + j] = Math.max(0, Math.min(255, d[i + j] + dv[j]));
    }
    const la = lum(a[0], a[1]), lb = lum(b[0], b[1]), ca = rgb(a[0], a[1]), cb = rgb(b[0], b[1]);
    let hi = 0, lo = 255, o = 0;
    for (let t = -${NEAR}; t <= ${NEAR}; t += 0.5) {
      const x = p[0] + ux * t, y = p[1] + uy * t, l = lum(x, y);
      hi = Math.max(hi, l); lo = Math.min(lo, l); o = Math.max(o, offBlend(rgb(x, y), ca, cb));
    }
    const isPale = hi > la + ${RIDGE} && hi > lb + ${RIDGE}, isDark = lo < la - ${RIDGE} && lo < lb - ${RIDGE};
    const isOff = o > ${RIDGE};
    pale += isPale ? 1 : 0; dark += isDark ? 1 : 0; off += isOff ? 1 : 0;
    if ((isPale || isDark || isOff) && where.length < 6) where.push([Math.round(p[0]), Math.round(p[1])]);
  }
  return { rows, pale, dark, off, blanks, edges, where, path: g.path, sheets: g.sheets };
})()`);

const hashes = {};
for (const s of SCALES) for (const alpha of ALPHAS) {
  await open(s, alpha);
  const at = `√z (cut ${CUT}°) then exp, s ${s}, Opacity ${alpha * 100} %, x ${HELD_X}`;
  { const h = await hold(HELD_X); ok(`${at}: the thread is held`, h.ok, h); }
  ok(`${at}: the frame settles`, await grab('M' + at), null);
  const r = info[at] = await ridges('M' + at);
  const hash = await ev(`(() => { const d = window.__heldPx[${JSON.stringify('M' + at)}]; let h = 2166136261;
    for (let i = 0; i < d.length; i++) h = Math.imul(h ^ d[i], 16777619) >>> 0; return h + ':' + d.length; })()`);
  hashes[s + ':' + alpha] = hash;
  if (alpha < 1) {
    const h1 = hashes[s + ':1'], same = { hash, at1: h1 };
    ok(`${at}: the copies' frame is opaque at Opacity ${alpha * 100} %: byte for byte the frame at 100 %`, !!h1 && h1 === hash, same);
  }
  ok(`${at}: the frame draws both of √'s sheets, by the inverse pass`, !!r && r.sheets >= 2 && r.path === 'inverse', r);
  const blankOk = !!r && r.blanks <= BLANK_MAX * (r.rows + r.blanks);
  ok(`${at}: at most ${BLANK_MAX * 100} % of the seam's pixels have a no-value side`, blankOk, r);
  ok(`${at}: control: at least ${MIN_ROWS} rows along the cut's image`, !!r && r.rows >= MIN_ROWS, r);
  const ridge = `a pixel within ${NEAR} px more than ${RIDGE} levels over or under both sides ${OFF} px off, or off their blend`;
  const clean = !!r && r.pale + r.dark + r.off <= RIDGE_MAX;
  ok(`${at}: at most ${RIDGE_MAX} pale, dark or off-colour ridges along the copies' seam (${ridge})`, clean, r);
  const rd = info[at + ', darkened'] = await ridges('M' + at, 'dark');
  const rt = info[at + ', tinted'] = await ridges('M' + at, 'tint');
  const dk = !!rd && rd.dark >= MIN_ROWS && rd.pale === 0, tn = !!rt && rt.off >= MIN_ROWS && rt.pale === 0 && rt.dark === 0;
  ok(`${at}: control: the seam darkened by ${MARK} levels reads as dark ridges, not pale ones`, dk, rd);
  ok(`${at}: control: the seam tinted by ${MARK} levels reads as off-colour ridges, not pale or dark ones`, tn, rt);
  await ev('window.__svScrubUp(), 1');
}
return { pass: fails.length === 0, fails, info };
