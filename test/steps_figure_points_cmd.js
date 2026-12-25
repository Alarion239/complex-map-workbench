// Figure export in the steps view, the figure of a plane past the colour plane: its points and curves, their names, the caption,
// the Homework chevrons, and the axes' tick labels. The chain e^z then z², coloured from z (T = 0), parked on plane 1 (w₁); the
// figure is that plane's panel (view xyL), on which a shape of z is drawn as its image and a shape drawn on w₁ as itself.
// - points (z₀ = 0.4 + 0.3i on z, 1 + 0.5i on w₁): the panel has f₁(z₀) = e^(0.4 + 0.3i) and the w₁ point at 1 + 0.5i, no
//   other; every point it draws is named, each by its own name: w_{1}(z_{0}) and w_{1,\,1} (a thin space after the comma);
//   the caption gives z₀'s image rounded, with ≈, and z₀'s value (en, and ru with the decimal comma);
// - plane 0 (z), the same chain parked on z: the figure draws z₀ and not the w₁ point, names it z_{0}, and its caption gives "The point
//   $z_{0}=0.4+0.3i$ in the $z$-plane." (en, and ru with the decimal comma);
// - a labelled point A of z: the panel names its image w_{1}(A), and the caption gives it by that name, with A's value;
// - control: with both points drawn on z, the panel has both their images, named w_{1}(z_{0}) and w_{1}(z_{1}), and the caption
//   gives both, with their values;
// - a circle |w₁ − 1| = 0.5 and a disc |w₁ − 1| ≤ 0.3 drawn on w₁: the panel draws them themselves, and the caption writes them in
//   w₁ (en, and ru with the decimal comma); (control: the same circle and disc drawn on z are drawn as their images under e^z,
//   their points' logarithms on the circles, and the caption keeps z);
// - the Homework figure draws its orientation chevrons on a disc drawn on w₁, as on one of z;
// - a point named by a word, drawn on w₁, has its value in its plane's variable, "trailing edge $w_{1}=1+0.5i$" (on z: $z=…$),
//   and in ru its name as typed, «задний край»;
// - tick labels: on every axis of the composer's panel (XD.panel) over boxes of span 1, 0.1 and 0.01, around 0 and off it, and of
//   span 1.5·10⁻¹⁰, the labels are pairwise different and each reads back to its tick (to the precision it prints); so are the
//   plane's panel's (en and ru), with the decimal comma on the ru page (the composer's panel over span 0.1), and the figure of a lone
//   point has a window at least LONE_MIN of the size of its values wide.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const base = `http://localhost:${PORT}`;
// how near (in the plane's units) a drawn point must be to where the page draws it
const NEAR = 1e-6;
// the most a curve's sampled point strays from the shape's edge, in the shape's own plane
const CURVE_TOL = 2e-3;
// a frame of a lone point at least this wide, a share of the larger of its value's size and 1
const LONE_MIN = 1e-3;
const Z0 = [0.4, 0.3], W11 = [1, 0.5];
const cexp = ([x, y]) => [Math.exp(x) * Math.cos(y), Math.exp(x) * Math.sin(y)];
const clog = ([x, y]) => [Math.log(Math.hypot(x, y)), Math.atan2(y, x)];
const F1_Z0 = cexp(Z0);
const STEPS = [{ type: 'custom', params: { expr: 'e^z', cut: 180 }, on: true }, { type: 'custom', params: { expr: 'z^2', cut: 180 }, on: true }];
const point = (id, p, stage, label) => Object.assign({ id, kind: 'point', p, visible: true }, stage ? { stage } : {}, label ? { label } : {});
const curves = (stage) => [Object.assign({ id: 'c1', kind: 'circle', c: [1, 0], r: 0.5, visible: true }, stage ? { stage } : {}), Object.assign({ id: 'd1', kind: 'disc', c: [1, 0], r: 0.3, visible: true }, stage ? { stage } : {})];
const POINTS = [point('p0', Z0), point('p1', W11, 1)];
// the figure of plane 1, coloured from z, built for forWhat: its view, points, curves, chevrons, caption, window and ticks.
// A page per language: the first figure of a language loads its page cold, as a user's first figure does (MathJax and its font ranges
// still loading), and is that language's cold-load row; every other figure of the language loads its scene into the open page, as the
// saved state a reload reads (the tour's restore), and is the figure a cold page builds (the same view, points, curves, caption, window
// and ticks for all 14 scenes of this suite, compared). The ru figures are built first, ahead of their rows, so that the page changes
// language once.
const STATE = (shapes, at = 1) => ({ v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, steps: STEPS, sv: { at, T: 0 }, shapes });
const READY = 'window.MathJax && typeof MathJax.tex2svg === "function" && !!window.__cmwFig && typeof __cmwSteps === "function" && __cmwSteps().ready.ready';
let page = null;   // the language of the page now open
const buildOn = async (tag, shapes, lang = 'en', forWhat = 'article', at = 1) => {
  if (page !== lang) {
    const ns = 'sfp' + tag + Date.now();
    await view(1440, 900, false);
    await seed(ns, STATE(shapes, at));
    await go(`${base}/test.html?ns=${ns}&lang=${lang}&view=steps`);
    page = lang;
  } else await ev(`(() => __tourApi.restore({ state: ${JSON.stringify(STATE(shapes, at))} }, { fromStash: true }))()`);
  await settled({ until: READY, max: 60000 });
  return ev(`await (async () => { try { const f = await __cmwFig.build({ for: '${forWhat}', cols: 2, capInImage: false }); if (!f) return { none: true };
    return { view: f.view, points: f.info && f.info.points, curves: f.info && f.info.curves, chevrons: !!(f.info && f.info.chevrons), cap: String(f.captionTex || ''), box: f.info && f.info.box, ticks: f.info && f.info.ticks }; } catch (e) { return { err: String(e && e.stack || e).slice(0, 600) }; } })()`, 180000);
};
// ---- the composer's panel over boxes of given spans (XD.panel)
const BOXES = [
  ['span 1 around 0', { x0: -0.5, x1: 0.5, y0: -0.5, y1: 0.5 }],
  ['span 1 off 0', { x0: 2.3, x1: 3.3, y0: 1.1, y1: 2.1 }],
  ['span 0.1', { x0: 1.83, x1: 1.93, y0: 1.2, y1: 1.3 }],
  ['span 0.01', { x0: 1.832, x1: 1.842, y0: 1.252, y1: 1.262 }],
  ['a sliver 1.5e-10 wide', { x0: 1.8368181906499998, x1: 1.8368181907999999, y0: 1.2566349344499999, y1: 1.2566349345749999 }],
];
const composerLabels = () => ev(`(() => { const XD = __cmwFig.XD, out = {};
  for (const [tag, box] of ${JSON.stringify(BOXES)}) {
    const step = XD.niceStep(Math.max(box.x1 - box.x0, box.y1 - box.y0), 4);
    const p = XD.panel({ x: 0, y: 0, w: 160, h: 160, box, step, art: [], curves: [], points: [], axes: 'box', ylab: 'left', tickPt: 7, labelPt: 8, ink: '#000000', lw: { frame: 0.5, tick: 0.5 } });
    out[tag] = { x: { ticks: p.xt, labels: p.labels ? p.labels.x : [] }, y: { ticks: p.yt, labels: p.labels ? p.labels.y : [] } };
  }
  return out; })()`);
const AHEAD = new Map();
const build = async (tag, ...rest) => (AHEAD.has(tag) ? AHEAD.get(tag) : buildOn(tag, ...rest));
const RU_WORD = [point('pw', W11, 1, 'задний край')], MIXED = [curves(0)[0], point('pw', W11, 1)];
// (the composer's labels are read off the ru page, where the figure of the points row has just been built)
let COMPOSER_RU = null, COMPOSER_RU_LABELS = null;
for (const [tag, shapes, at] of [['p0ru', POINTS, 0], ['ptsru', POINTS], ['cvru', curves(1)], ['wdru', RU_WORD], ['mixru', MIXED]]) {
  AHEAD.set(tag, await buildOn(tag, shapes, 'ru', 'article', at));
  if (tag === 'ptsru') COMPOSER_RU_LABELS = await composerLabels();
  if (tag === 'ptsru') COMPOSER_RU = await ev(`(() => { const XD = __cmwFig.XD, box = { x0: 1.83, x1: 1.93, y0: 1.2, y1: 1.3 }; const p = XD.panel({ x: 0, y: 0, w: 160, h: 160, box, step: XD.niceStep(0.1, 4), art: [], curves: [], points: [], axes: 'box', ylab: 'left', tickPt: 7, labelPt: 8, ink: '#000000', lw: { frame: 0.5, tick: 0.5 } }); return p.labels ? [...p.labels.x, ...p.labels.y] : []; })()`);
}
const panel = (f) => !!f && !f.err && !f.none && f.view === 'xyL' && Array.isArray(f.points);
// the panel's points near p, and whether a panel has one point near p
const near = (pts, p) => (pts || []).filter((q) => Math.hypot(q.z[0] - p[0], q.z[1] - p[1]) < NEAR);
const has = (pts, p) => near(pts, p).length === 1;
const named = (pts) => (pts || []).every((q) => typeof q.label === 'string' && q.label.length > 0) && new Set((pts || []).map((q) => q.label)).size === (pts || []).length;
// the most a curve's points stray from |pre(w) − 1| = r, over the points of the shape's curve on the panel (null: not drawn)
const stray = (cs, id, r, pre) => { const c = (cs || []).find((q) => q.id === id); if (!c || !c.pts.length) return null; return Math.max(...c.pts.map((w) => { const z = pre(w); return Math.abs(Math.hypot(z[0] - 1, z[1]) - r); })); };
// a label reads back to its tick: |value − tick| at most half a unit in its last printed place
const readsBack = (lab, t) => { const s = lab.replace('{,}', '.').replace('−', '-'), d = (s.split('.')[1] || '').length; return Math.abs(parseFloat(s) - t) <= 0.5 * 10 ** -d + 1e-12; };
const distinct = (labs) => new Set(labs).size === labs.length;
const axisOk = (a) => !!a && a.labels.length > 1 && distinct(a.labels) && a.labels.every((l, i) => readsBack(l, a.ticks[i]));
const ticksOk = (t, lang) => { const lab = (ticks, labels) => ({ ticks, labels: labels.map((l) => (lang === 'ru' ? l.replace('{,}', '.') : l)) }); return !!t && axisOk(lab(t.x, t.labels.x)) && axisOk(lab(t.y, t.labels.y)); };

// ---- points: z₀ on z and 1 + 0.5i on w₁
for (const lang of ['en', 'ru']) {
  const f = await build('pts' + lang, POINTS, lang), L = f.points;
  info['points ' + lang] = { points: L, cap: f.cap, ticks: f.ticks, err: f.err };
  ok(`points, ${lang}: the figure is plane 1's panel (control)`, panel(f), f.err || f.view);
  ok(`points, ${lang}: the panel has f₁(z₀) and the w₁ point at 1 + 0.5i itself, and no other point`, has(L, F1_Z0) && has(L, W11) && (L || []).length === 2, L);
  ok(`points, ${lang}: every point the panel draws is named, each by its own name`, named(L), L);
  ok(`points, ${lang}: the panel names z₀'s image w_{1}(z_{0})`, (near(L, F1_Z0)[0] || {}).label === 'w_{1}(z_{0})', L);
  ok(`points, ${lang}: the panel names the w₁ point by its own name, w_{1,\\,1}`, (near(L, W11)[0] || {}).label === 'w_{1,\\,1}', L);
  const want = lang === 'ru' ? '$w_{1}(z_{0})\\approx 1{,}425+0{,}441i$ ($z_{0}=0{,}4+0{,}3i$)' : '$w_{1}(z_{0})\\approx 1.425+0.441i$ ($z_{0}=0.4+0.3i$)';
  ok(`points, ${lang}: the caption gives z₀'s image rounded, with ≈, and z₀'s value: ${want}`, (f.cap || '').includes(want), f.cap);
  // (the caption lists each shape as the panel draws it, in the w₁-plane, and names z₀'s image once, as w₁(z₀); ru lists them in the nominative)
  const capPts = lang === 'ru' ? /^Точка \$w_\{1\}\(z_\{0\}\)\\approx 1\{,\}425\+0\{,\}441i\$ \(\$z_\{0\}=0\{,\}4\+0\{,\}3i\$\) и~точка \$w_\{1,\\,1\}=1\+0\{,\}5i\$ в~плоскости~\$w_\{1\}\$\./ : /^The point \$w_\{1\}\(z_\{0\}\)\\approx 1\.425\+0\.441i\$ \(\$z_\{0\}=0\.4\+0\.3i\$\) and the point \$w_\{1,\\,1\}=1\+0\.5i\$ in the \$w_\{1\}\$-plane\./;
  ok(`points, ${lang}: the caption lists both points in the w₁-plane, with no "image under f₁"`, capPts.test(f.cap || ''), f.cap);
  ok(`points, ${lang}: the panel's axes print different labels, each reading back to its tick`, ticksOk(f.ticks, lang), f.ticks);
  // (the plane's panel prints whole numbers here; the decimal comma is read off the composer's panel over a box of span 0.1 on
  // the same ru page, whose labels have decimals)
  if (lang === 'ru') {
    const c = info['composer ru'] = COMPOSER_RU;
    ok('ru: the composer\'s labels over a box of span 0.1 have the decimal comma, and no point', c.length > 0 && c.some((l) => l.includes('{,}')) && c.every((l) => !/\./.test(l)), c);
  }
}
// ---- plane 0 (z): the figure of the chain's first plane draws and names its points, as the later planes' figures do
for (const lang of ['en', 'ru']) {
  const f = await build('p0' + lang, POINTS, lang, 'article', 0), L = f.points;
  info['plane 0 ' + lang] = { points: L, cap: f.cap, err: f.err };
  ok(`plane 0, ${lang}: the figure is the plane's panel (control)`, !f.err && !f.none && Array.isArray(f.points), f.err || f.view);
  ok(`plane 0, ${lang}: the panel, the z-plane, has z₀ and not the point of w₁`, has(L, Z0) && !has(L, W11) && (L || []).length === 1, L);
  ok(`plane 0, ${lang}: every point the panel draws is named, each by its own name`, named(L), L);
  ok(`plane 0, ${lang}: the panel names z₀ z_{0}`, (near(L, Z0)[0] || {}).label === 'z_{0}', L);
  ok(`plane 0, ${lang}: the caption says nothing of the whole map (control)`, !/is the whole map|всё отображение/.test(f.cap || ''), f.cap);
  const cap0 = lang === 'ru' ? /Точка \$z_\{0\}=0\{,\}4\+0\{,\}3i\$ в~плоскости~\$z\$/ : /The point \$z_\{0\}=0\.4\+0\.3i\$ in the \$z\$-plane\./;
  ok(`plane 0, ${lang}: the caption gives the point of z, in the z-plane`, cap0.test(f.cap || ''), f.cap);
}
// ---- control: both points on z, so both are carried by e^z and named as images
{
  const Z1 = W11, f = await build('both', [point('p0', Z0), point('p1', Z1)]), L = f.points, F1_Z1 = cexp(Z1);
  info.bothOnZ = { points: L, cap: f.cap };
  ok('both points on z (control): the panel has f₁(z₀) and f₁(z₁), and no other point', panel(f) && has(L, F1_Z0) && has(L, F1_Z1) && (L || []).length === 2, L);
  ok('both points on z (control): the panel names them w_{1}(z_{0}) and w_{1}(z_{1})', (near(L, F1_Z0)[0] || {}).label === 'w_{1}(z_{0})' && (near(L, F1_Z1)[0] || {}).label === 'w_{1}(z_{1})', L);
  ok('both points on z (control): the caption gives both images, with ≈, and both values', (f.cap || '').includes('$w_{1}(z_{0})\\approx 1.425+0.441i$ ($z_{0}=0.4+0.3i$)') && (f.cap || '').includes('$w_{1}(z_{1})\\approx ') && (f.cap || '').includes('($z_{1}=1+0.5i$)'), f.cap);
}
// ---- a labelled point A of z, alone on the panel
{
  const f = await build('lbl', [point('pa', Z0, 0, 'A')]), L = f.points;
  info.labelled = { points: L, cap: f.cap, box: f.box };
  ok('a labelled point A of z: the panel names its image w_{1}(A)', panel(f) && (near(L, F1_Z0)[0] || {}).label === 'w_{1}(A)', L);
  ok('a labelled point A of z: the caption gives it by that name, $w_{1}(A)\\approx 1.425+0.441i$ ($A=0.4+0.3i$)', (f.cap || '').includes('$w_{1}(A)\\approx 1.425+0.441i$ ($A=0.4+0.3i$)'), f.cap);
  ok('a labelled point A of z: the caption names the point in the w₁-plane, with no "image under f₁"', /^The point \$w_\{1\}\(A\)\\approx 1\.425\+0\.441i\$ \(\$A=0\.4\+0\.3i\$\) in the \$w_\{1\}\$-plane\./.test(f.cap || ''), f.cap);
  const b = f.box;
  ok('a lone point: the panel\'s window is not a sliver', !!b && Math.min(b.x1 - b.x0, b.y1 - b.y0) >= LONE_MIN * Math.max(1, Math.abs(b.x0), Math.abs(b.y0)), b);
  ok('a lone point: the panel\'s axes print different labels, each reading back to its tick', ticksOk(f.ticks, 'en'), f.ticks);
}
// ---- a circle and a disc drawn on w₁, and (control) on z
const W1_CIRCLE = '|w_{1}-1|=0.5', W1_DISC = '|w_{1}-1|\\le 0.3', Z_CIRCLE = '|z-1|=0.5', Z_DISC = '|z-1|\\le 0.3';
for (const [tag, stage, pre] of [['on w₁', 1, (w) => w], ['control, on z', 0, clog]]) {
  const f = await build('cv' + stage, curves(stage)), L = f.curves;
  info['curves ' + tag] = { L: (L || []).map((c) => ({ id: c.id, n: c.pts.length, first: c.pts[0] })), cap: f.cap, err: f.err };
  ok(`curves, ${tag}: the figure is plane 1's panel (control)`, panel(f), f.err || f.view);
  for (const [sid, r, what] of [['c1', 0.5, 'circle'], ['d1', 0.3, 'disc']]) {
    const e = stray(L, sid, r, pre);
    ok(`curves, ${tag}: the panel draws the ${what} ${stage ? 'itself' : 'as its image under e^z'} (off by ${e})`, e != null && e < CURVE_TOL, info['curves ' + tag].L);
  }
  if (stage) ok(`caption, ${tag}: the circle and the disc are written in w₁, $${W1_CIRCLE}$ and $${W1_DISC}$, not in z`, (f.cap || '').includes(W1_CIRCLE) && (f.cap || '').includes(W1_DISC) && !/\|z-1\|/.test(f.cap || ''), f.cap);
  else ok(`caption, ${tag}: the circle and the disc keep z, $${Z_CIRCLE}$ and $${Z_DISC}$`, (f.cap || '').includes(Z_CIRCLE) && (f.cap || '').includes(Z_DISC) && !/w_\{1\}-1/.test(f.cap || ''), f.cap);
  if (stage) ok(`caption, ${tag}: the circle and the disc are listed in the w₁-plane, not as images under f₁`, /^The circle .*and the disc .* in the \$w_\{1\}\$-plane\./.test(f.cap || '') && !/under/.test((f.cap || '').split(', where')[0]), f.cap);
  else ok(`caption, ${tag}: the circle and the disc of z are the images of them under f₁`, /^The images of the circle .* under /.test(f.cap || ''), f.cap);
}
{
  const f = await build('cvru', curves(1), 'ru');
  info['caption ru, on w₁'] = f.cap;
  ok('caption, ru, on w₁: the circle and the disc are written in w₁ with the decimal comma, |w_{1}-1|=0{,}5 and |w_{1}-1|\\le 0{,}3', (f.cap || '').includes('|w_{1}-1|=0{,}5') && (f.cap || '').includes('|w_{1}-1|\\le 0{,}3') && !/\|z-1\|/.test(f.cap || ''), f.cap);
  ok('caption, ru, on w₁: the shapes in the nominative, «окружность … и~круг … в~плоскости»', /^Окружность .* и~круг .* в~плоскости~\$w_\{1\}\$\./.test(f.cap || ''), f.cap);
}
// ---- the Homework figure's orientation chevrons on a disc drawn on w₁, and (control) on z
for (const [tag, stage] of [['on w₁', 1], ['control, on z', 0]]) {
  const f = await build('hw' + stage, [curves(stage)[1]], 'en', 'homework');
  info['chevrons ' + tag] = { chevrons: f.chevrons, err: f.err };
  ok(`Homework, ${tag}: the disc has its orientation chevrons`, !f.err && f.chevrons === true, info['chevrons ' + tag]);
}
// ---- a point named by a word: its value in its plane's variable; in ru its name as typed
for (const [tag, stage, want] of [['on w₁', 1, 'trailing edge $w_{1}=1+0.5i$'], ['control, on z', 0, 'trailing edge $z=1+0.5i$']]) {
  const f = await build('wd' + stage, [point('pw', W11, stage, 'trailing edge')]);
  info['word label ' + tag] = f.cap;
  ok(`a point named by a word, ${tag}: its value in its plane's variable, ${want}`, (f.cap || '').includes(want), f.cap);
  if (!stage) ok('a point named by a word, drawn on z (control): the caption keeps "the image of ... under f₁" and its where-display', /^The image of the trailing edge \$z=1\+0\.5i\$ under \$f_\{1\}\$, where/.test(f.cap || ''), f.cap);
}
{
  const f = await build('wdru', RU_WORD, 'ru');
  info['word label ru'] = f.cap;
  ok('a point named by a word, ru, on w₁: its name as typed, «задний край», with its value $w_{1}=1+0{,}5i$', (f.cap || '').includes('«задний край» $w_{1}=1+0{,}5i$'), f.cap);
  ok('a point named by a word, ru, on w₁: the point in the nominative, not «образ точки …»', /^Точка «задний край» \$w_\{1\}=1\+0\{,\}5i\$ в~плоскости~\$w_\{1\}\$\./.test(f.cap || ''), f.cap);
}
// ---- a curve of z and a point drawn on w₁ together: the curve is the image under f₁, the point is in the w₁-plane
for (const lang of ['en', 'ru']) {
  const f = await build('mix' + lang, MIXED, lang);
  info['mixed ' + lang] = f.cap;
  const re = lang === 'ru' ? /^Точка \$w_\{1,\\,0\}=1\+0\{,\}5i\$ в~плоскости~\$w_\{1\}\$, а[~ ]также образ окружности \$\|z-1\|=0\{,\}5\$ при отображении \$f_\{1\}\$, где/ : /^The point \$w_\{1,\\,0\}=1\+0\.5i\$ in the \$w_\{1\}\$-plane, and the image of the circle \$\|z-1\|=0\.5\$ under \$f_\{1\}\$, where/;
  ok(`a circle of z and a point of w₁, ${lang}: the point is in the w₁-plane, the circle is the image under f₁ (f₁ is named last, where its display follows)`, re.test(f.cap || ''), f.cap);
}
// (read on the en page here, and on the ru page, ahead, where the labels have the decimal comma)
const comp = await composerLabels();
info.composer = comp; info.composerRu = COMPOSER_RU_LABELS;
for (const [tag] of BOXES) ok(`the composer's panel over ${tag}: on each axis the labels differ and read back to their ticks`, axisOk(comp[tag] && comp[tag].x) && axisOk(comp[tag] && comp[tag].y), comp[tag]);
for (const [tag] of BOXES) ok(`the composer's panel over ${tag}, ru: on each axis the labels differ and read back to their ticks`, axisOk(COMPOSER_RU_LABELS[tag] && COMPOSER_RU_LABELS[tag].x) && axisOk(COMPOSER_RU_LABELS[tag] && COMPOSER_RU_LABELS[tag].y), COMPOSER_RU_LABELS[tag]);
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
