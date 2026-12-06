// The seam where a glide's sheet copies meet (Refs #3190): a chain whose first step is a root (its cut 180°) draws, on the
// glide of its second step, the other sheet's copy beside the principal one, and the two meet along the image of the
// root's cut. The colour is continuous across that line, so it is no genuine discontinuity: it must read as a plain
// anti-aliased step, with no pale line where neither copy covers the whole pixel.
// Each chain of CHAINS, Everywhere, colour from plane 1 (T 1: the seam is no contour of the colour plane's pattern, as
// |w2| = 1 is with T 2, whose own bold unit line lies on the seam for these chains), opacity 1, the colour layer alone
// (bare: no cut drawn over the seam, as a glide frame draws its nearest plane's), lines and paths off, at srcView s of
// SCALES, the thread held at each x of HELD_X on the second step's glide. Along the image of the root's cut (H_u at
// z = -rho, rho log-spaced over RHO, H_u the glide record's own map), each pixel whose neighbours OFF px either side along
// the curve's normal lie in the pane is a row (each pixel once, none within FAR px of the branch point's image H_u(0),
// where the copies meet at a point); a row is a ridge when its pixel is brighter (the mean of R, G and B) than both sides
// by more than RIDGE levels:
// - at most RIDGE_MAX ridges per frame;
// - control: at least MIN_ROWS rows, so the frame holds the seam.
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const need = (r, what) => { if (r && r.__exc !== undefined) throw new Error(what + ' failed: ' + r.__exc); return r; };
const { hold, grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const HELD_X = [1.25, 1.5, 1.75], SCALES = [15, 60, 240], OFF = 3, RIDGE = 20, RIDGE_MAX = 0, MIN_ROWS = 20;
const RHO = [1e-3, 1e3], N_RHO = 2000, FAR = 12;
const S = (type, params = {}) => ({ type, params, on: true });
const ROOT = S('root', { n: 2, cut: 180, k: 0 });
const CHAINS = [['√z then exp', [ROOT, S('exp')]], ['√z then a Möbius map', [ROOT, S('mobius', { a: '1', b: '-1', c: '1', d: '1' })]]];
await view(1200, 800, false, false);
const open = async (steps, s, tag) => {
  const state = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, targets: [], lines: false, unit: true, snap: true,
    alpha: 1, outline: true, sheets: false, shapes: [], srcView: { cx: 0, cy: 0, s }, steps };
  const ns = `${tag}${Date.now()}`, saved = JSON.stringify(JSON.stringify(state));
  await go(`http://localhost:${PORT}/gl-helpers.html`);
  need(await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${saved}); 1`), 'the saved state');
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
  const hooks = 'typeof __cmwSteps === "function" && typeof __cmwSvX === "function" && !!window.GLR';
  const up = await settled({ max: 60000, until: hooks });
  if (!up.ok) throw new Error('the page hooks are not up: ' + JSON.stringify(up));
  need(await ev("(__cmwSet('paths', false), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, T: 1, bare: true }), 1)"), 'the steps view');
  await settled({ max: 120000, until: '!__cmwSteps().moving && __cmwSvX() === 0' });
};
// (the ridges of the kept frame tag along the image of the root's cut, read through the record the frame was kept with)
const ridges = (tag) => ev(`(() => {
  const at = window.__heldAt[${JSON.stringify(tag)}], g = at.g, d = window.__heldPx[${JSON.stringify(tag)}];
  const c = document.getElementById('canvasL'), W = c.width, Ht = c.height, k = W / g.w, v = g.view;
  const px = (w) => [((w.re - v.cx) * v.s + g.w / 2) * k, (g.h / 2 - (w.im - v.cy) * v.s) * k];
  const lum = (x, y) => { const i = 4 * (Math.round(y) * W + Math.round(x)); return (d[i] + d[i + 1] + d[i + 2]) / 3; };
  const inside = (p) => p[0] >= 1 && p[1] >= 1 && p[0] < W - 1 && p[1] < Ht - 1;
  const pts = [];
  for (let i = 0; i <= ${N_RHO}; i++) {
    const rho = ${RHO[0]} * Math.pow(${RHO[1] / RHO[0]}, i / ${N_RHO}), w = g.H({ re: -rho, im: 0 });
    if (w && isFinite(w.re) && isFinite(w.im)) pts.push(px(w));
  }
  const o = g.H({ re: 0, im: 0 }), po = o && isFinite(o.re) ? px(o) : null, seen = new Set();
  let rows = 0, n = 0;
  const where = [];
  for (let i = 1; i + 1 < pts.length; i++) {
    const p = pts[i], tx = pts[i + 1][0] - pts[i - 1][0], ty = pts[i + 1][1] - pts[i - 1][1], tl = Math.hypot(tx, ty);
    if (!(tl > 0)) continue;
    const nx = -ty / tl * ${OFF}, ny = tx / tl * ${OFF}, a = [p[0] + nx, p[1] + ny], b = [p[0] - nx, p[1] - ny];
    if (!inside(p) || !inside(a) || !inside(b)) continue;
    const key = Math.round(p[0]) + ',' + Math.round(p[1]);
    if (seen.has(key) || (po && Math.hypot(p[0] - po[0], p[1] - po[1]) < ${FAR})) continue;
    seen.add(key);
    rows++;
    const m = lum(p[0], p[1]);
    if (m > lum(a[0], a[1]) + ${RIDGE} && m > lum(b[0], b[1]) + ${RIDGE}) { n++; if (where.length < 6) where.push([Math.round(p[0]), Math.round(p[1])]); }
  }
  return { rows, ridges: n, where, path: g.path, sheets: g.sheets };
})()`);

for (const [name, steps] of CHAINS) for (const s of SCALES) {
  await open(steps, s, 'seam');
  for (const x of HELD_X) {
    const at = `${name}, s ${s}, x ${x}`;
    { const h = await hold(x); ok(`${at}: the thread is held`, h.ok, h); }
    ok(`${at}: the frame settles`, await grab('M' + at), null);
    const r = info[at] = await ridges('M' + at);
    ok(`${at}: control: at least ${MIN_ROWS} rows along the cut's image`, !!r && r.rows >= MIN_ROWS, r);
    ok(`${at}: at most ${RIDGE_MAX} pale ridges along the copies' seam (a pixel more than ${RIDGE} levels over both sides)`, !!r && r.ridges <= RIDGE_MAX, r);
    await ev('window.__svScrubUp(), 1');
  }
}
return { pass: fails.length === 0, fails, info };
