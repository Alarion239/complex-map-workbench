// A root's sector plan (InvPatterns.sectorSpec) drawn as one copy alone covers by its own share (#3512): a leaf of another
// copy's sector is no layer of it. Every copy walks the same members, each keeping its own sector's share of a layer,
// and the copies add up to the one walk over all sectors only where the frame draws every copy (a glide onto a plane
// coloured by its own variable, with its sheet copies: svCopySheets' svSecAll). Inside regions (the principal sheet's
// image), SV.glideSheets 1 and a plane past the colour plane draw the principal copy alone, where a front leaf of
// another sector, covering by the region alone, took the layers behind it with it and left the paper (drawInverse's
// st.secAll false: uIxSecAlone, the coverage times the share).
// The scene: √z then sin (the sector's sides at ±90°, not along sin's real step, so the sector plan is granted), the
// thread held at x 1.5 and 1.75, colour from z, the colour alone (bare), paths off, srcView s 240. The truth is exact: the
// glide's map is w = sin(t q) / t on q = √z (Re q > 0), so the points over w are q = (a + 2 pi k) / t and
// (pi - a + 2 pi k) / t, a = arcsin(t w), |k| <= K_MAX. A sample pixel (every STEP px) counts when its points decide it by
// more than MARGIN px (the region's level through the pixel's footprint):
// - Inside regions, a disc on plane 2: a pixel with a point in the disc is not the paper (miss: at most MISS_MAX of them),
//   and one with none is (extra: at most EXTRA_MAX);
// - Everywhere, SV.glideSheets 1: every pixel has a point, so at most PAPER_MAX of the pane is the paper; no pixel of
//   the column at Re w = 0 (where two members' images meet: the copies' shares there are partial) is lighter than both
//   its neighbours RIDGE_DX px away by more than RIDGE levels (a gap of the anti-aliased shares);
// - Everywhere onto plane 2 coloured by its own variable (T 2, its sheet copies drawn): the frame is the one with every
//   draw's st.secAll true (GLR.setSecAll(true)), to the byte: a frame of every copy is drawn as before;
// - control: Inside at x 1.5 with GLR.setSecAll(true) (each copy as one of all) misses more than CONTROL_MISS of the
//   pixels whose points are in the disc, so the rows above see the defect.
// Red before the fix: Inside at x 1.5 and 1.75, 126 and 283 of 253 and 566 sample pixels missed (every 16 px); Everywhere
// with SV.glideSheets 1, half the pane the paper.
// Each page is opened in the steps view (carry_kit's openSteps: test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); return pass; };
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const STEP = 8, MARGIN = 2, K_MAX = 40, MISS_MAX = 0.005, EXTRA_MAX = 0.005, PAPER_MAX = 0.002, CONTROL_MISS = 0.2;
const RIDGE = 18, RIDGE_DX = 2, PAPER = 245, WAIT = 60000;
const S = (type, params = {}) => ({ type, params, on: true });
const STEPS = [S('root', { n: 2, cut: 180, k: 0 }), S('sin')], DISC = { c: [0.5, 0.3], r: 0.4 };
const hold = async (x) => {
  await ev(`__cmwSteps({ x: ${x + 1e-4} }); 1`); await settled({ max: WAIT, until: DRAWN });
  await ev(`__cmwSteps({ x: ${x} }); 1`);
  await settled({ max: WAIT, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${DRAWN}` });
};
const open = async (scope, T, sheets) => {
  const shapes = [{ id: 's2', kind: 'disc', c: DISC.c, r: DISC.r, stage: 2 }];
  await openSteps(PORT, STEPS, { shapes, srcView: { cx: 0, cy: 0, s: 240 } });
  await ev(`__cmwSet('paths', false), __cmwSteps({ scope: '${scope}', T: ${T}, bare: true, glideSheets: ${sheets} }); 1`);
};
// (the kept frame tag against the truth: inside, a disc's pixels (miss / extra over the decided ones), else every pixel
// with a point (the paper's share of the pane, and the column at Re w = 0's gaps))
const grade = (tag, inside) => ev(`(() => {
  const C = (re, im) => ({ re, im }), add = (a, b) => C(a.re + b.re, a.im + b.im);
  const mul = (a, b) => C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
  const sqrt = (z) => {
    const m = Math.hypot(z.re, z.im), r = Math.sqrt((m + z.re) / 2), i = Math.sqrt(Math.max(0, (m - z.re) / 2));
    return C(r, z.im < 0 ? -i : i);
  };
  const log = (z) => C(Math.log(Math.hypot(z.re, z.im)), Math.atan2(z.im, z.re));
  // (arcsin z = -i log(i z + sqrt(1 - z^2)))
  const asin = (z) => {
    const l = log(add(mul(C(0, 1), z), sqrt(C(1 - z.re * z.re + z.im * z.im, -2 * z.re * z.im))));
    return C(l.im, -l.re);
  };
  const sin = (z) => C(Math.sin(z.re) * Math.cosh(z.im), Math.cos(z.re) * Math.sinh(z.im));
  const cos = (z) => C(Math.cos(z.re) * Math.cosh(z.im), -Math.sin(z.re) * Math.sinh(z.im));
  const rec = __cmwSteps().glide, v = rec.view, t = rec.u, c = document.getElementById('canvasL'), W = c.width, dpr = W / rec.w;
  const d = window.__heldPx[${JSON.stringify(tag)}], P = ${PAPER}, D = ${JSON.stringify(DISC)}, mg = ${MARGIN} / v.s;
  const at = (px, py) => 4 * (Math.round(py * dpr) * W + Math.round(px * dpr));
  const paper = (px, py) => { const i = at(px, py); return d[i] > P && d[i + 1] > P && d[i + 2] > P; };
  const light = (px, py) => { const i = at(px, py); return Math.min(d[i], d[i + 1], d[i + 2]); };
  let n = 0, inN = 0, outN = 0, miss = 0, extra = 0, pap = 0, gaps = 0; const ex = [];
  for (let py = 4; py < rec.h - 4; py += ${STEP}) for (let px = 4; px < rec.w - 4; px += ${STEP}) {
    const w = C(v.cx + (px - rec.w / 2) / v.s, v.cy - (py - rec.h / 2) / v.s), a = asin(C(t * w.re, t * w.im));
    let state = 'out';
    for (let k = -${K_MAX}; k <= ${K_MAX} && state !== 'in'; k++) for (const b of [a, C(Math.PI - a.re, -a.im)]) {
      const q = C((b.re + 2 * Math.PI * k) / t, b.im / t);
      if (!(q.re > 0)) continue;
      // (the level in plane 2 units, and the pixel's footprint there: |cos q| / |cos t q| per unit of w)
      const s = sin(q), lv = D.r - Math.hypot(s.re - D.c[0], s.im - D.c[1]), ct = cos(C(t * q.re, t * q.im));
      const fp = Math.hypot(cos(q).re, cos(q).im) / Math.max(1e-12, Math.hypot(ct.re, ct.im)) * mg;
      if (!${inside} || lv > fp) { state = 'in'; break; }
      if (lv > -fp) state = 'edge';
    }
    n++;
    if (!${inside}) { if (paper(px, py)) pap++; continue; }
    if (state === 'in') { inN++; if (paper(px, py)) { miss++; if (ex.length < 3) ex.push([px, py]); } }
    else if (state === 'out') { outN++; if (!paper(px, py)) extra++; }
  }
  if (!${inside}) {
    const x0 = Math.round(rec.w / 2 - v.cx * v.s);
    for (let py = 4; py < rec.h - 4; py++) {
      const m = light(x0, py), l = light(x0 - ${RIDGE_DX}, py), r = light(x0 + ${RIDGE_DX}, py);
      if (m > l + ${RIDGE} && m > r + ${RIDGE}) gaps++;
    }
  }
  return { path: rec.path, u: t, n, inN, outN, miss, extra, paper: +(pap / n).toFixed(4), gaps, ex };
})()`, 600000);
await view(1200, 800, false, false);
// Inside regions: the principal sheet's image of the disc on plane 2, the copy alone
await open('in', 0, 'undefined');
for (const x of [1.5, 1.75]) {
  await hold(x); await grab('in' + x);
  const g = info['inside ' + x] = await grade('in' + x, true);
  ok(`Inside x ${x}: the inverse pass`, g.path === 'inverse', g.path);
  ok(`Inside x ${x}: every pixel with a point in the disc covered`, g.inN > 100 && g.miss <= MISS_MAX * g.inN, g);
  ok(`Inside x ${x}: no pixel with none covered`, g.extra <= EXTRA_MAX * g.outN, g);
}
// control: each copy as one of all
await ev('GLR.setSecAll(true), 1');
try {
  await hold(1.75); await hold(1.5); await grab('inAll');
  const g = info['control: Inside x 1.5, st.secAll true'] = await grade('inAll', true);
  ok('control: Inside x 1.5 with every copy as one of all misses the far members', g.miss > CONTROL_MISS * g.inN, g);
} finally { await ev('GLR.setSecAll(null), 1'); }
// Everywhere, SV.glideSheets 1: the principal copy alone over the whole plane
await open('all', 0, 1);
await hold(1.5); await grab('one');
const g1 = info['Everywhere, glideSheets 1, x 1.5'] = await grade('one', false);
ok('Everywhere, glideSheets 1: the inverse pass', g1.path === 'inverse', g1.path);
ok('Everywhere, glideSheets 1: every pixel covered', g1.paper <= PAPER_MAX, g1);
ok('Everywhere, glideSheets 1: no gap where two members meet (Re w = 0)', g1.gaps === 0, g1);
// Everywhere onto plane 2 coloured by its own variable: every copy drawn, as before
await open('all', 2, 'undefined');
await hold(1.5); await grab('every');
await ev('GLR.setSecAll(true), 1');
try { await hold(1.75); await hold(1.5); await grab('everyAll'); } finally { await ev('GLR.setSecAll(null), 1'); }
const same = info['Everywhere, T 2, x 1.5: its own frame against st.secAll true'] = await compare('every', 'everyAll');
ok('Everywhere onto a coloured plane: a frame of every copy is drawn as before (to the byte)', same && same.max === 0, same);
return { pass: fails.length === 0, fails, info };
