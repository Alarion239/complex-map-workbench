// The steps view's linking stand-in leaves no paper in the pane (#3498): [z^5 + z, then Cayley], a still map with no
// inverse plan, at rest on its last plane with the chain's programs held linking (GLR.holdLinks), All at once, Phase,
// bare, at scale 90 and 360, on the desk (1200 x 800) and the phone (390 x 844, touch). While they link the frame at rest
// draws the SphereMeshes' stand-in: first the coarse mesh ('|link|', SM_LINK_WORK), then the finer one ('|link+|') once
// it is meshed. Rows, at each scale and size:
// - the coarse stand-in is drawn and no pixel of it farther than TIP_R px from w = 1 is paper: the whole plane's far
//   leaves past SM_LINK_DEV are drawn behind the rest (cfg.fillPending), and the ring's mesh draws none (a mesh knows
//   its own leaves alone, and the whole plane's covers the pane);
// - the finer stand-in replaces it, fills nothing, and leaves no paper outside TIP_R either;
// - control, on the desk at scale 90: the coarse stand-in does fill far leaves (its corners are bare without them);
// - at scale 90, where the far leaves fill (the desk at dpr 1 and 2, the phone at dpr 2), the coarse stand-in shows
//   no wrong colour: its pixels of a confident hue (chroma at least HUE_C) more than HUE_OFF degrees off the frame's
//   once the programs link, outside TIP_R, are under HUE_MAX of the pane, a bar per size and device pixel ratio
//   (below 2 takes 1's, 2 and above 2's: the panes draw at 2 at the most): from at least 6 runs, max(largest + 2 SD,
//   2 x largest) rounded up to 0.01 % and at most half the row's smallest must-fail (desk 0.06 % at dpr 1; 0.07 %,
//   once 0.11 %, at dpr 2; phone 0.36 %: the coarse mesh's own error, which varies between runs on a loaded runner,
//   #3777). A far leaf is far from its chord, so the colour its corners interpolate is not its pixels' own: drawn in
//   that colour, it shows sharp shards of the wrong hue (desk 3.48 % and 21.7 %, phone 2.28 % at dpr 2); drawn in
//   the grey it has (the Rec. 709 luma of the theme's well), it shows none. Control: there the coarse frame has
//   pixels of that grey, the far leaves'. On the phone at dpr 1 no far leaf shows (its coarse mesh covers the pane),
//   so its share is info, as is scale 360's: its tip fan, held on #3498, is wrong sheet, not the fill, under the
//   classifier's ratchet. (ci/browser_suites.js runs the suite at dpr 1 and 2.) The bars are llvmpipe's: on a
//   renderer whose name says otherwise the hue rows are info, not judged here (a renderer that measures more gets a
//   bar of its own, not a wider one for all); one whose name cannot be read is judged
// (w = 1 is the image of z = infinity, a point no source point reaches: the mesh's leaves only approach it, as far as its
// guard band and budget take them, so TIP_R px about it, the bound steps_ring_overlap keeps about a wedge's tip (#3504),
// are left out; w = 1 is taken from the mesh's own view)
// info: the paper inside TIP_R, the far leaves each mesh drew (filled), the share of wrong hue, the frame time of each,
// and, to attribute a share that varies (#3777), the coarse frame's and the linked frame's hashes and the linked read's time.
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const CAYLEY = { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true };
const P5 = { type: 'poly', params: { co: '1, 0, 0, 0, 1, 0' }, on: true };
const TIP_R = 40, HUE_C = 0.15, HUE_OFF = 60, HUE_MAX = { desk: { 1: 0.0013, 2: 0.0022 }, phone: { 1: null, 2: 0.0073 } };
const drawn = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;

// (each animation frame at rest on the last plane: the first whose stand-in is the coarse meshes alone, and the first
// whose stand-in is the finer ones alone, each with its paper outside and inside TIP_R and the leaves its meshes filled)
const SAMPLE = `(() => { const B = window.__bare = { t0: performance.now(), coarse: null, fine: null };
  const PAPER = [252, 253, 253];
  const read = (es) => { const c = document.getElementById('canvasL'), W = c.width, H = c.height, d = c.getContext('2d').getImageData(0, 0, W, H).data, v = es[0].view;
    const tx = W / 2 + (1 - v.cx) * v.s, ty = H / 2 + v.cy * v.s;
    let out = 0, tip = 0;
    for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - PAPER[0]) <= 3 && Math.abs(d[i + 1] - PAPER[1]) <= 3 && Math.abs(d[i + 2] - PAPER[2]) <= 3) { const p = i / 4, x = p % W, y = (p - x) / W; if (Math.hypot(x + 0.5 - tx, y + 0.5 - ty) <= ${TIP_R}) tip++; else out++; }
    return { t: +(performance.now() - B.t0).toFixed(1), out, tip, tipAt: [+tx.toFixed(1), +ty.toFixed(1)], slot: es.map((e) => e.slot.split('|')[0]), filled: es.map((e) => e.filled || 0), n: es.map((e) => e.n) }; };
  const tick = () => { const q = __cmwSteps();
    if (!q.moving && q.carryPre > 0) {
      const es = __cmwSphere().entries.filter((e) => /^__sv(All|Ring)\\|/.test(e.slot)), coarse = es.filter((e) => e.key.includes('|link|')), fine = es.filter((e) => e.key.includes('|link+|'));
      if (!B.coarse && coarse.length >= 2 && !fine.length) { B.coarse = read(coarse); const c = document.getElementById('canvasL'); B.px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; }
      if (B.coarse && !B.fine && fine.length >= 2 && !coarse.length) B.fine = read(fine);
    }
    if (!B.fine && performance.now() - B.t0 < 180000) requestAnimationFrame(tick); };
  requestAnimationFrame(tick); return 1; })()`;

// (the coarse frame's pixels of a confident hue over HUE_OFF degrees off the linked frame's, outside TIP_R; well: its
// pixels of the grey of the Rec. 709 luma of the theme's well, the far leaves')
const HUE = `() => { const B = window.__bare, a = B.px, c = document.getElementById('canvasL'), W = c.width, H = c.height, x = c.getContext('2d').getImageData(0, 0, W, H).data, t = B.coarse.tipAt;
  const hue = (d, i) => { const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), k = mx - mn; if (k < ${HUE_C}) return null; return 60 * (mx === r ? ((g - b) / k + 6) % 6 : mx === g ? (b - r) / k + 2 : (r - g) / k + 4); };
  const wl = getComputedStyle(document.documentElement).getPropertyValue('--well').trim(), wy = 0.2126 * parseInt(wl.slice(1, 3), 16) + 0.7152 * parseInt(wl.slice(3, 5), 16) + 0.0722 * parseInt(wl.slice(5, 7), 16);
  let n = 0, off = 0, well = 0;
  for (let i = 0; i < a.length; i += 4) {
    const p = i / 4, X = p % W, Y = (p - X) / W;
    if (Math.hypot(X + 0.5 - t[0], Y + 0.5 - t[1]) <= ${TIP_R}) continue;
    n++;
    if (Math.abs(a[i] - wy) <= 2 && Math.abs(a[i + 1] - wy) <= 2 && Math.abs(a[i + 2] - wy) <= 2) well++;
    const h1 = hue(a, i), h2 = hue(x, i);
    if (h1 === null || h2 === null) continue;
    const d = Math.abs(h1 - h2) % 360;
    if (Math.min(d, 360 - d) > ${HUE_OFF}) off++;
  }
  const hash = (d) => { let h = 0; for (let i = 0; i < d.length; i += 7) h = (h * 31 + d[i]) >>> 0; return h; };
  return { n, off, share: +(off / n).toFixed(5), well, hashCoarse: hash(a), hashLinked: hash(x), linkedT: +(performance.now() - B.t0).toFixed(1), jobs: __cmwSphere().jobs.length }; }`;

// (the renderer the pane draws with, read once a page is up: the hue rows' bars are llvmpipe's)
let DRAWN_BY, HUE_JUDGED = true;

for (const [size, w, h, mobile] of [['desk', 1200, 800, false], ['phone', 390, 844, true]]) for (const s of [90, 360]) {
  const name = `${size}, scale ${s}`;
  await view(w, h, false, mobile);
  await loadView('steps', 'standinbare' + Date.now(), { alpha: 1, shapes: [], steps: [P5, CAYLEY], srcView: { cx: 0, cy: 0, s }, homAll: true }, { lang: 'en' });
  await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  if (DRAWN_BY === undefined) {
    DRAWN_BY = await ev("(() => { try { const g = GLR.gl, x = g && g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : null; } catch (e) { return null; } })()");
    HUE_JUDGED = !DRAWN_BY || /llvmpipe/i.test(DRAWN_BY);
    info.drawnBy = DRAWN_BY;
  }
  await ev(`__cmwSet('alpha', 1), __cmwSet('paths', false), __cmwSet('dc', 'phase'), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }), 1`); await settled({});
  await ev('__cmwSteps({ T: 0 }), 1'); await settled({});
  await settled({ max: 180000, until: `!__cmwSteps().moving && ${drawn}` });
  await ev('(GLR.holdLinks(true), 1)');
  await ev(SAMPLE);
  await ev('__cmwSteps({ go: __cmwSteps().planes.length - 1, now: true }), 1');
  await settled({ max: 200000, until: '!!window.__bare.fine || performance.now() - window.__bare.t0 > 180000', only: true });
  const B = info[name] = await ev('({ coarse: window.__bare.coarse, fine: window.__bare.fine })');
  ok(`${name}: the coarse stand-in is drawn while the links are held, and none of it farther than ${TIP_R} px from the image of z = infinity is paper`, !!B.coarse && B.coarse.out === 0, B);
  ok(`${name}: the coarse ring's mesh draws no far leaves (the whole plane's alone does)`, !!B.coarse && B.coarse.slot.every((x, i) => x === '__svAll' || B.coarse.filled[i] === 0), B);
  if (name === 'desk, scale 90') ok(`${name}: control: the coarse stand-in fills far leaves here (its corners are bare without them)`, !!B.coarse && B.coarse.filled.some((f) => f > 0), B);
  ok(`${name}: the finer stand-in replaces it, fills nothing, and none of it farther than ${TIP_R} px from that point is paper`, !!B.fine && B.fine.out === 0 && B.fine.filled.every((f) => f === 0), B);
  await ev('(GLR.holdLinks(false), 1)');
  await settled({ max: 120000, until: drawn }); await settled({});
  B.hue = await ev(`(${HUE})()`);
  const dpr = await ev('devicePixelRatio'), bar = s === 90 ? HUE_MAX[size][dpr < 2 ? 1 : 2] : null;
  if (B.hue) B.hue.dpr = dpr;
  if (bar != null) {
    if (HUE_JUDGED) ok(`${name}: the coarse stand-in shows no wrong colour: under ${+(100 * bar).toFixed(2)} % of the pane outside ${TIP_R} px of w = 1 has a confident hue over ${HUE_OFF}° off the linked frame's (dpr ${dpr})`, !!B.hue && B.hue.off < bar * B.hue.n, B.hue);
    else if (B.hue) B.hue.notJudged = `not judged here: the bar is llvmpipe's, the pane draws with ${DRAWN_BY}`;
    ok(`${name}: control: the coarse frame has pixels of the far leaves' grey (dpr ${dpr})`, !!B.hue && B.hue.well > 0, B.hue);
  }
}
return { pass: fails.length === 0, fails, info };
