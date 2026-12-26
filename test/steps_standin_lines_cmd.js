// The steps view's linking stand-in drawn with lines (#3837, #3908): [z^5 + z, then Cayley] at scale 90, desk
// 1200 x 800, links held, a wheel zoom out by ZOOMS, the line style DC (modulus: Contours; grid: Grid). Each frame is
// compared with the linked frame at the same view. Rows, at dpr 2 (ci/browser_suites.js runs it there alone; below 2
// every row is listed in noCheck):
// - the finer mesh's pane pass ends with its chords bound at 1 CSS px by its own measure (02-gpu-regions.js's
//   SM_LINK_PANE_LATE_DEV; sampled densely, up to 1.14 at dpr 2: steps_standin_zoom's chord row), and the lines drawn
//   across a leaf no boundary crosses at half a CSS px (SM_LINK_PANE_LINE_DEV): a chord's bound alone leaves a line up
//   to 1 CSS px off, its offset the value's error over its gradient, which shows as corners at 1:1 (#3908). A ratchet
//   (only lowered, to 0 with it): in the stand-in frame at the pass's end, the most pixels more than OFF levels off the
//   linked frame in any WIN x WIN px window, outside BORDER px of the pane's edges, at most LINES_MAX;
// - the lines' offset at the pass's end, against the dense reference (#3908): in each triangle of the finer mesh kept
//   after its pass (SphereMesh's chords, __cmwSmChords with lines) whose leaf lies in the pane and that a line of the
//   style crosses (Contours: ln |z| and arg z in sectors; Grid: Re z and Im z in grid steps), at 28 points a triangle,
//   the offset of that line where the draw puts it from its true place, device px: the value's error over its
//   gradient. At most LINE_DEV_MAX;
// - the switch between the pass's interim publication (t2, 2 CSS px) and its last (t1): every line pixel of the t1
//   frame (luminance under LINE_Y) lies within SWITCH_MAX px of a line pixel of the t2 frame (searched to SEARCH px;
//   a ratchet, only lowered, at most 2 CSS px), so the second publication moves the lines no farther.
// - the interim publication leaves the last frame as a pass with none draws it: the t1 frame's hash is T1_HASH (on
//   llvmpipe, whose hashes they are; elsewhere listed in noCheck).
// info: each case's counts, the window's place, the frames' times from the first wheel, t1inT2: the t1 frame's count
// in the window where the t2 frame's is the most, and the t1 and linked frames' hashes; pass: each finer mesh's pane
// pass (its mid, midWork, work, late and cut counts, midMs and settleMs); dev: each kept triangle mesh's line offsets
// (__cmwSmChords with lines), by slot.
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info, noCheck}.
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const CAYLEY = { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true };
const P5 = { type: 'poly', params: { co: '1, 0, 0, 0, 1, 0' }, on: true };
const OFF = 48, WIN = 200, BORDER = 150, LINE_Y = 200, SEARCH = 12;
// (the cases: line style, zoom; LINES_MAX and SWITCH_MAX by case, device px, from 6 runs of #3908's head, the same in
// each. LINES_MAX is the t1 frame's own worst window (rvC's ruling on #3861); base 10f93fb86, whose pass bounds the
// chords alone, reads 278, 270, 272 and 181. Grid 2x's bar is new: the head reads 160 in each of its 6 runs, so the
// bar is the measured value, and its must-fail is base's 181 against it. In the window where the t2 frame is
// farthest off (t1inT2, info) the head's t1 frame reads 53, 102, 78 and 30. Grid 2x's SWITCH_MAX is null, info:
// base 9192c548a, whose pass had no bound for a leaf no boundary crosses, switched its lines by 1 px there as #3861's
// head did, so no bar could be red on it)
const CASES = [['modulus', 1.5], ['modulus', 2], ['grid', 1.5], ['grid', 2]];
const LINES_MAX = { modulus: { 1.5: 225, 2: 270 }, grid: { 1.5: 215, 2: 160 } };
const SWITCH_MAX = { modulus: { 1.5: 2, 2: 1.42 }, grid: { 1.5: 1.42, 2: null } };
// (LINE_DEV_MAX by case, device px: the largest offset over 6 runs of #3908's head, the same in each, rounded up to
// 0.01; the pass bounds it at its leaves' edge midpoints at half a CSS px, 02-gpu-regions.js's SM_LINK_PANE_LINE_DEV.
// Base 10f93fb86, whose pass bounds the chords alone: 1.90, 1.86, 1.97 and 1.96)
const LINE_DEV_MAX = { modulus: { 1.5: 1.00, 2: 0.97 }, grid: { 1.5: 1.27, 2: 1.07 } };
// (T1_HASH: the t1 frame's hash (HASH) on llvmpipe, as #3908's head draws it with no interim publication
// (SM_LINK_PANE_MID_DEV 0): the interim publication leaves the last one's frame byte for byte as it was)
const T1_HASH = { modulus: { 1.5: 1812251120, 2: 3682036476 }, grid: { 1.5: 4247236343, 2: 3963576553 } };
let DRAWN_BY;
const drawn = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const MESHES = `__cmwSphere().entries.filter((e) => /^__sv(All|Ring)\\|/.test(e.slot) && e.why === 'linking')`;
const FINE_UP = `!__cmwSteps().moving && ${MESHES}.filter((e) => e.key.includes('|link+|')).length >= 2
  && !__cmwSphere().running && !__cmwSphere().jobs.length`;
const MESHED = `(() => { const c = document.getElementById('canvasL'), v0 = __cmwPlaneMenu().view('L'), k = c.width / c.clientWidth;
  const m = ${MESHES};
  return !__cmwSphere().running && !__cmwSphere().jobs.length && m.length >= 2
    && m.every((x) => Math.abs(x.view.s - v0.s * k) < 1e-9 * v0.s * k); })()`;
// (each frame from the first wheel: t2, the first to draw the zoomed view's finer mesh (its interim publication, or its
// last where it has none), t1 its last's, once no job of its slot is left; kept two frames after, window.__lines)
const WATCH = `(window.__lines = { on: true, w0: performance.now(), seen: {} }, (() => {
  const c = document.getElementById('canvasL'), g = c.getContext('2d'), s0 = __cmwPlaneMenu().view('L').s * c.width / c.clientWidth;
  const tick = () => { const P = window.__lines; if (!P.on) return;
    const v = __cmwPlaneMenu().view('L'), k = c.width / c.clientWidth, S = __cmwSphere();
    const e = S.entries.find((x) => /^__svAll\\|/.test(x.slot) && x.key.includes('|link+|') && Math.abs(x.view.s - v.s * k) < 1e-9 * v.s * k
      && Math.abs(x.view.s - s0) > 1e-3 * s0), mid = !!e && !!e.pane && e.pane.mid === 1;
    const fin = !!e && !mid && !S.jobs.some((j) => /^__svAll\\|/.test(j.slot));
    for (const [n, on] of [['t2', mid || fin], ['t1', fin]]) {
      const q = P.seen[n] = P.seen[n] || { k: 0 };
      if (on && q.k < 3) { q.k++; if (q.k === 2) q.ms = +(performance.now() - P.w0).toFixed(0);
        if (q.k === 3) P[n] = g.getImageData(0, 0, c.width, c.height).data; } }
    requestAnimationFrame(tick); };
  requestAnimationFrame(tick); })(), 1)`;
const KEEP_LINKED = `(() => { const c = document.getElementById('canvasL');
  window.__lines.linked = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  return [c.width, c.height]; })()`;
// (the most pixels off the linked frame in a WIN x WIN window outside BORDER, by a summed-area table, and where)
const WORST = (name) => `(() => { const a = window.__lines[${JSON.stringify(name)}], b = window.__lines.linked;
  const c = document.getElementById('canvasL');
  const W = c.width, H = c.height; if (!a || !b) return null;
  const S = new Int32Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = 4 * (y * W + x);
    const o = x >= ${BORDER} && x < W - ${BORDER} && y >= ${BORDER} && y < H - ${BORDER}
      && Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > ${OFF} ? 1 : 0;
    S[(y + 1) * (W + 1) + x + 1] = o + S[y * (W + 1) + x + 1] + S[(y + 1) * (W + 1) + x] - S[y * (W + 1) + x]; }
  let best = 0, at = null, all = S[H * (W + 1) + W];
  for (let y = ${WIN}; y <= H; y++) for (let x = ${WIN}; x <= W; x++) {
    const n = S[y * (W + 1) + x] - S[(y - ${WIN}) * (W + 1) + x] - S[y * (W + 1) + x - ${WIN}] + S[(y - ${WIN}) * (W + 1) + x - ${WIN}];
    if (n > best) { best = n; at = [x - ${WIN}, y - ${WIN}]; } }
  return { worst: best, at, all }; })()`;
// (the pixels of frame name off the linked frame by over OFF in the WIN x WIN window at at)
const IN = (name, at) => `(() => { const a = window.__lines[${JSON.stringify(name)}], b = window.__lines.linked;
  const W = document.getElementById('canvasL').width;
  let n = 0; if (!a || !b || !${JSON.stringify(!!at)}) return null; const [x0, y0] = ${JSON.stringify(at || [0, 0])};
  for (let y = y0; y < y0 + ${WIN}; y++) for (let x = x0; x < x0 + ${WIN}; x++) { const i = 4 * (y * W + x);
    if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > ${OFF}) n++; }
  return n; })()`;
// (the t1 and linked frames' bytes, hashed: a build whose pass ends on the same mesh draws the same t1)
const HASH = `(() => { const h = (d) => { let x = 0; if (!d) return null;
    for (let i = 0; i < d.length; i++) x = (x * 31 + d[i]) >>> 0;
    return x; };
  return { t1: h(window.__lines.t1), linked: h(window.__lines.linked) }; })()`;
// (the switch: each line pixel of t1 (luminance under LINE_Y, outside BORDER) to the nearest one of t2, the largest)
const SWITCH = `(() => { const a = window.__lines.t2, b = window.__lines.t1, c = document.getElementById('canvasL');
  const W = c.width, H = c.height;
  if (!a || !b) return null;
  const line = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2] < ${LINE_Y};
  const m = new Uint8Array(W * H); for (let p = 0; p < W * H; p++) m[p] = line(a, 4 * p) ? 1 : 0;
  let most = 0, n = 0, far = 0;
  for (let y = ${BORDER}; y < H - ${BORDER}; y++) for (let x = ${BORDER}; x < W - ${BORDER}; x++) {
    if (!line(b, 4 * (y * W + x))) continue;
    n++; let best = ${SEARCH} + 1;
    for (let dy = -${SEARCH}; dy <= ${SEARCH}; dy++) for (let dx = -${SEARCH}; dx <= ${SEARCH}; dx++) {
      const r = Math.hypot(dx, dy); if (r < best && m[(y + dy) * W + x + dx]) best = r; }
    if (best > ${SEARCH}) far++;
    if (best > most) most = best; }
  return { most: +most.toFixed(3), n, far }; })()`;
const dpr = await ev('devicePixelRatio');
if (dpr < 2) {
  noCheck.push('every row: the numbers are desk dpr 2\'s');
  return { pass: true, fails, info, noCheck };
}
for (const [dc, zf] of CASES) {
  const name = `${dc === 'modulus' ? 'Contours' : 'Grid'}, zoomed out ${zf}x`, R = (info[name] = {});
  await view(1200, 800, false, false);
  await loadView('steps', 'standinlines' + Date.now(),
    { alpha: 1, shapes: [], steps: [P5, CAYLEY], srcView: { cx: 0, cy: 0, s: 90 }, homAll: true }, { lang: 'en' });
  await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  await ev(`typeof __cmwSmKeep === 'function' && __cmwSmKeep(true), __cmwSet('alpha', 1), __cmwSet('paths', false),
    __cmwSet('dc', '${dc}'),
    __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }), 1`);
  await settled({});
  await ev('__cmwSteps({ T: 0 }), 1'); await settled({});
  await settled({ max: 180000, until: `!__cmwSteps().moving && ${drawn}` });
  await ev('(GLR.holdLinks(true), 1)');
  await ev('__cmwSteps({ go: __cmwSteps().planes.length - 1, now: true }), 1');
  R.up = (await settled({ max: 180000, until: FINE_UP, only: true })).ok;
  const r = await ev(`(() => { const b = document.getElementById('canvasL').getBoundingClientRect();
    return [b.left + b.width / 2, b.top + b.height / 2]; })()`);
  const s0 = (await ev("__cmwPlaneMenu().view('L')")).s;
  await ev(WATCH);
  // (the wheel's zoom for a delta depends on the device pixel ratio: wheel again for what is left, up to 8 times)
  for (let i = 0; i < 8; i++) {
    const left = (await ev("__cmwPlaneMenu().view('L')")).s / (s0 / zf);
    if (Math.abs(left - 1) < 0.005) break;
    await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: r[0], y: r[1], deltaX: 0, deltaY: Math.log(left) / 0.0016 });
    await settled({ max: 20000, until: '!__cmwSteps().moving', only: true });
  }
  R.meshed = (await settled({ max: 180000, until: MESHED, only: true })).ok;
  await settled({ max: 10000, until: '!!window.__lines.seen.t1 && window.__lines.seen.t1.k === 3', only: true });
  R.seen = await ev('(window.__lines.on = false, window.__lines.seen)');
  R.pass = await ev(`${MESHES}.filter((e) => e.key.includes('|link+|'))`
    + `.map((e) => ({ slot: e.slot.split('|')[0], pane: e.pane && `
    + `{ mid: e.pane.mid, midWork: e.pane.midWork, work: e.pane.work, late: e.pane.late, cut: e.pane.cut }, `
    + `midMs: e.midMs, settleMs: e.settleMs }))`);
  R.dev = await ev(`typeof __cmwSmChords === 'function' ? __cmwSmChords('^__sv(All|Ring)\\|', true) : []`);
  await ev('(GLR.holdLinks(false), 1)');
  await settled({ max: 180000, until: `${drawn} && GLR.pendingLinks === 0 && !__cmwSteps().moving` }); await sleep(2000); await settled({});
  R.size = await ev(KEEP_LINKED);
  R.t1 = await ev(WORST('t1'));
  R.t2 = await ev(WORST('t2'));
  R.switch = await ev(SWITCH);
  // (the t1 frame in the window where t2's, the 2 CSS px bound's frame, is farthest off: #3861's review's reading)
  R.t1inT2 = await ev(IN('t1', R.t2 && R.t2.at));
  R.hash = await ev(HASH);
  if (DRAWN_BY === undefined) {
    DRAWN_BY = await ev(`(() => { try { const g = GLR.gl, x = g && g.getExtension('WEBGL_debug_renderer_info');
      return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : null; } catch (e) { return null; } })()`);
    info.drawnBy = DRAWN_BY;
  }
  const hashRow = `${name}: the pass's last frame is the one a pass with no interim publication draws, byte for byte (dpr ${dpr})`;
  if (!DRAWN_BY || /llvmpipe/i.test(DRAWN_BY)) ok(hashRow, !!R.hash && R.hash.t1 === T1_HASH[dc][zf], R.hash);
  else noCheck.push(`${hashRow}: the hashes are llvmpipe's, the pane draws with ${DRAWN_BY}`);
  const lb = LINES_MAX[dc][zf], sb = SWITCH_MAX[dc][zf];
  ok(`${name}: the stand-in is up, zoomed and meshed for the view, with a frame for t2 and t1 (dpr ${dpr})`,
    R.up && R.meshed && !!R.t1 && !!R.t2 && !!R.switch, R);
  if (lb != null) {
    ok(`${name}: at most ${lb} px in a ${WIN} px window of the stand-in at the pass's end are more than ${OFF} levels off `
      + `the linked frame: its lines' corners, a ratchet (#3908) (dpr ${dpr})`, !!R.t1 && R.t1.worst <= lb, R.t1);
  }
  const lm = LINE_DEV_MAX[dc][zf], lv = (R.dev || []).map((x) => x.chords && x.chords.lines);
  ok(`${name}: after the pane pass no line of the style lies farther than ${lm} device px from its true place, `
    + `its value's error over its gradient sampled at 28 points a triangle against the map (#3908) (dpr ${dpr})`,
  lv.length > 0 && lv.every((x) => !!x && x.n > 0 && Number.isFinite(x.max) && x.max <= lm), R.dev);
  if (sb != null) {
    ok(`${name}: every line pixel of the pass's last frame lies within ${sb} px of one of its interim frame's (t2), a ratchet (dpr ${dpr})`,
      !!R.switch && R.switch.n > 0 && R.switch.most <= sb, R.switch);
  }
}
return { pass: fails.length === 0, fails, info, noCheck };
