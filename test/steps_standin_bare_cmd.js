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
// - on the desk at scale 90 and dpr 2, the stand-in is asked (asked: the first frame with a linking job or entry of the
//   steps view's meshes, ms from the sampler's start before the go) within ASK_MS: the carried colour's wait asks its
//   frame when it is due (smLinkDue, #3808); a bare frame is quiet, so without it the ask came only with the region
//   fix-up's install, 8 s to past 180 s later; and the coarse stand-in is drawn (coarse.t) within COARSE_MS. The bars
//   are llvmpipe's, as the hue rows' (HUE_JUDGED): on another renderer both make no check. Each judged only while the 1-min load average is under LOAD_MAX
//   (ci/perf_busy.js's defaultLoadMax) at the go (after waiting up to QUIET_MS for it, quietWait) and at every sample up to the ask's read;
//   else it made no check, returned in noCheck (ci/browser_no_check.js) with its time and loads;
// - at scale 90, where the far leaves fill (the desk at dpr 1 and 2, the phone at dpr 2), the coarse stand-in shows no
//   wrong colour: its pixels of a confident hue (chroma at least HUE_C) more than HUE_OFF degrees off the frame's once
//   the programs link, outside TIP_R, are under HUE_MAX of the pane, a bar per size and device pixel ratio (below 2
//   takes 1's, 2 and above 2's: the panes draw at 2 at the most): from at least 6 runs, max(largest + 2 SD, 2 x
//   largest) rounded up to 0.01 % and at most half the row's smallest must-fail. The share is the coarse mesh's own
//   error, read from settled frames (SAMPLE, SETTLED), and was the same on all 17 runs of #3777's check (two heads, 6
//   of the runs with three cores kept busy, llvmpipe). A far leaf is far from its chord, so the colour its corners
//   interpolate is not its pixels' own: drawn in that colour, it shows sharp shards of the wrong hue (desk 3.48 % and
//   21.7 %, phone 2.28 % at dpr 2); drawn in the grey it has (the Rec. 709 luma of the theme's well), it shows none.
//   Control: there the coarse frame has pixels of that grey, the far leaves'. On the phone at dpr 1 no far leaf shows
//   (its coarse mesh covers the pane), so its share is info, as is the phone's at scale 360. (ci/browser_suites.js runs
//   the suite at dpr 1 and 2.) The bars
//   are llvmpipe's: on a renderer whose name says otherwise the hue rows are info, not judged here (a renderer that
//   measures more gets a bar of its own, not a wider one for all); one whose name cannot be read is judged
// - #3498's tip fan, on the desk at scale 360: the coarse stand-in's wrong sheet about w = 1 (not the fill), a known
//   defect of the stand-in alone (#3498's decision), held by a ratchet per device pixel ratio, HUE_RATCHET: its share of
//   the pane at most today's, which only goes down (target 0.5 %). It is llvmpipe's: on another renderer it makes no
//   check (noCheck, with the renderer's name); one whose name cannot be read is judged.
// (w = 1 is the image of z = infinity, a point no source point reaches: the mesh's leaves only approach it, as far as its
// guard band and budget take them, so TIP_R px about it, the bound steps_ring_overlap keeps about a wedge's tip (#3504),
// are left out; w = 1 is taken from the mesh's own view)
// info: each mesh's work, nodes and schedule from the pump's TEST-HOOK (sched: its slices by the mesher's phase, -1 the
// set-up, 0 the refinement, 1 on the publication; its yields, and their summed wait, ms), so a change's cost before the
// coarse frame shows as yields and their waits on top of the same work;
// the paper inside TIP_R, the far leaves each mesh drew (filled), the share of wrong hue, the frame time of each,
// and both frames' hashes, the coarse frames read before one held (seen), the frames read at rest before the linked one
// held (tries), the signatures of the last frame before the coarse meshes landed and of the coarse frame (coarse.pre,
// coarse.sig), the linked read's time, the stand-in's ask (asked), and, so a stand-in that never shows can be told from
// one the sampler missed (#3808), the frames the sampler saw (ticks), the links pending and the chain's programs at the
// hold (atHold), and each change of the frame's state (trace, its first 40 and its last 40: ms, moving, carryPre, the
// steps view's sphere entries (~ coarse, + finer) and jobs (with their slices), the links pending, the pane pending or
// compiling).
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const CAYLEY = { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true };
const P5 = { type: 'poly', params: { co: '1, 0, 0, 0, 1, 0' }, on: true };
const TIP_R = 40, HUE_C = 0.15, HUE_OFF = 60, ZOOM_OUT = 1.5;
// (the stand-in's ask and the coarse stand-in's frame at desk 90, dpr 2: the largest of 6 runs + 75 ms, rounded down to
// 5 ms; 374-392 ms and 1,276-1,532 ms, llvmpipe, 4 cores)
const ASK_MS = 465, COARSE_MS = 1605;
const os = process.mainModule.require('os'), BUSY = process.mainModule.require(path.join(DIR, '..', '..', 'ci', 'perf_busy.js'));
const LOAD_MAX = BUSY.defaultLoadMax(os.cpus().length), QUIET_MS = 60000;
// (the pane's paper, and the far leaves' grey: the Rec. 709 luma of the theme's well, as a page expression)
const PAPER = [252, 253, 253];
const WELL_Y = `(() => { const w = getComputedStyle(document.documentElement).getPropertyValue('--well').trim();
  return 0.2126 * parseInt(w.slice(1, 3), 16) + 0.7152 * parseInt(w.slice(3, 5), 16) + 0.0722 * parseInt(w.slice(5, 7), 16); })()`;
// (the finer meshes' evaluations and nodes at desk 90, by device pixel ratio, neither saturating a pixel (this chain has
// no sheet key, 02-gpu-regions.js's smKMax): the fill publishes leaves already made, so it changes neither; from
// steps_standin_bare's runs, the mesher deterministic)
const FINE_WORK = { 1: { __svAll: [52638, 37360], __svRing: [7638, 7864] }, 2: { __svAll: [56017, 41216], __svRing: [7638, 7864] } };
// (the bars, each from its runs' share of the pane: n runs, the largest share, its SD)
const HUE_MAX = {
  desk: { 1: 0.0013,    // 6 runs: largest 0.062 %, SD 0
    2: 0.0022 },        // 6 runs: largest 0.108 %, SD 0.015 % (1,500 px in 5, 2,262 in one gate run, read before the frames were settled, #3777)
  phone: { 1: null,     // no far leaf shows: info
    2: 0.0073 },        // 9 runs: largest 0.362 %, SD 0
};
// (#3498's ratchet on the desk at scale 360: the share on 6 runs of llvmpipe (Vulkan 1.4.318), SD 0, rounded up to
// 0.01 %; it only goes down, its target 0.5 %)
const HUE_RATCHET = { 1: 0.0119,    // 1.182 %
  2: 0.0259 };                      // 2.589 %
const drawn = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;

// (a cheap fingerprint of a frame: every 7th byte)
const HASH = '((d) => { let h = 0; for (let i = 0; i < d.length; i += 7) h = (h * 31 + d[i]) >>> 0; return h; })';

// (each animation frame on the last plane: the coarse stand-in, the first frame at rest whose stand-in is the coarse
// meshes alone, whose signature (sig: 16 rows across the pane, about 1 % of its pixels, so reading it every frame
// before they land leaves the page's background work its time) differs from the last frame's before they landed (pre),
// so the pane has drawn them, and that is the same as the frame before it; and the first whose stand-in is the finer
// ones alone; each with its paper outside and inside TIP_R and the leaves its meshes filled; seen: the coarse frames
// read before one held. With no frame read before they landed, no coarse frame holds and the rows fail)
const SAMPLE = `(() => {
  const B = window.__bare = { t0: performance.now(), coarse: null, fine: null, seen: 0, last: null, pre: null, asked: null };
  Object.assign(B, { trace: [], st: null, ticks: 0 });
  const hash = ${HASH};
  const frame = () => {
    const c = document.getElementById('canvasL'), px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    return { c, px, h: hash(px) }; };
  const sig = () => {
    const c = document.getElementById('canvasL'), g = c.getContext('2d');
    let h = 0;
    for (let k = 0; k < 16; k++) {
      const row = g.getImageData(0, Math.floor((k + 0.5) * c.height / 16), c.width, 1).data;
      h = (h * 31 + hash(row)) >>> 0;
    }
    return h; };
  const PAPER = ${JSON.stringify(PAPER)}, wy = ${WELL_Y};
  const read = (es) => {
    const c = document.getElementById('canvasL'), W = c.width, H = c.height, d = c.getContext('2d').getImageData(0, 0, W, H).data;
    const v = es[0].view;
    const tx = W / 2 + (1 - v.cx) * v.s, ty = H / 2 + v.cy * v.s;
    let out = 0, tip = 0, grey = 0;
    for (let i = 0; i < d.length; i += 4) {
      const p = i / 4, x = p % W, y = (p - x) / W;
      if (Math.hypot(x + 0.5 - tx, y + 0.5 - ty) <= ${TIP_R}) { if (Math.abs(d[i] - PAPER[0]) <= 3 && Math.abs(d[i + 1] - PAPER[1]) <= 3 && Math.abs(d[i + 2] - PAPER[2]) <= 3) tip++; continue; }
      if (Math.abs(d[i] - PAPER[0]) <= 3 && Math.abs(d[i + 1] - PAPER[1]) <= 3 && Math.abs(d[i + 2] - PAPER[2]) <= 3) out++;
      else if (Math.abs(d[i] - wy) <= 2 && Math.abs(d[i + 1] - wy) <= 2 && Math.abs(d[i + 2] - wy) <= 2) grey++;
    }
    return { t: +(performance.now() - B.t0).toFixed(1), out, tip, grey, tipAt: [+tx.toFixed(1), +ty.toFixed(1)], hash: hash(d),
      slot: es.map((e) => e.slot.split('|')[0]), filled: es.map((e) => e.filled || 0), n: es.map((e) => e.n),
      work: es.map((e) => e.work), nodes: es.map((e) => e.nodes), sched: es.map((e) => e.sched || null) }; };
  const tick = () => {
    const q = __cmwSteps(), sp = __cmwSphere();
    { const g = __cmwPaneStatus('L') || {};
      const kind = (e) => (e.key.includes('|link+|') ? '+' : e.key.includes('|link|') ? '~' : '');
      const st = [q.moving ? 1 : 0, q.carryPre,
        sp.entries.filter((e) => /^__sv/.test(e.slot))
          .map((e) => e.slot.split('|')[0] + kind(e) + ':' + e.why).join(','),
        sp.jobs.map((j) => j.slot.split('|')[0] + ':' + j.why + ':' + j.slices).join(','),
        GLR.pendingLinks, (g.pending ? 'p' : '') + (g.compiling ? 'c' : '')].join(' ');
      if (st !== B.st) B.trace.push(+(performance.now() - B.t0).toFixed(0) + ' ' + st);
      if (B.trace.length > 80) B.trace.splice(40, 1);
      B.st = st; B.ticks++; }
    const es = sp.entries.filter((e) => /^__sv(All|Ring)\\|/.test(e.slot));
    const coarse = es.filter((e) => e.key.includes('|link|')), fine = es.filter((e) => e.key.includes('|link+|'));
    if (B.asked === null && (es.some((e) => e.why === 'linking') || sp.jobs.some((j) => /^__sv(All|Ring)\\|/.test(j.slot) && j.why === 'linking'))) B.asked = +(performance.now() - B.t0).toFixed(1);
    if (!B.coarse && !coarse.length) B.pre = sig();
    if (!q.moving && q.carryPre > 0) {
      if (!B.coarse && coarse.length >= 2 && !fine.length) {
        const f = frame();
        B.seen++;
        const fs = sig();
        if (B.pre !== null && fs !== B.pre && f.h === B.last) {
          B.coarse = Object.assign(read(coarse), { pre: B.pre, sig: fs });
          B.px = f.px; B.W = f.c.width; B.H = f.c.height;
        }
        B.last = f.h;
      }
      if (B.coarse && !B.fine && fine.length >= 2 && !coarse.length) B.fine = read(fine);
    }
    if (!B.fine && performance.now() - B.t0 < 180000) requestAnimationFrame(tick); };
  requestAnimationFrame(tick); return 1; })()`;

// (the frame two animation frames after a pan, with the links held: its paper outside and inside TIP_R of w = 1, taken
// at the pane's view after the pan (__cmwPlaneMenu().view), and the sphere entries it draws)
const PANNED = `new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => {
  const c = document.getElementById('canvasL'), W = c.width, H = c.height, d = c.getContext('2d').getImageData(0, 0, W, H).data;
  const v = __cmwPlaneMenu().view('L'), k = W / c.clientWidth, S = v.s * k, tx = W / 2 + (1 - v.cx) * S, ty = H / 2 + v.cy * S;
  const PAPER = ${JSON.stringify(PAPER)}, wy = ${WELL_Y};
  const es = __cmwSphere().entries.filter((e) => /^__sv(All|Ring)\\|/.test(e.slot)), m = es.find((e) => e.slot.startsWith('__svAll|'));
  const mv = m && m.view, box = mv ? [W / 2 + (mv.cx - mv.W / 2 / mv.s - v.cx) * S, W / 2 + (mv.cx + mv.W / 2 / mv.s - v.cx) * S,
    H / 2 - (mv.cy + mv.H / 2 / mv.s - v.cy) * S, H / 2 - (mv.cy - mv.H / 2 / mv.s - v.cy) * S] : null;
  let out = 0, tip = 0, grey = 0, inPaper = 0, inGrey = 0, edgePaper = 0;
  for (let i = 0; i < d.length; i += 4) {
    const p = i / 4, x = p % W, y = (p - x) / W, X = x + 0.5, Y = y + 0.5;
    const paper = Math.abs(d[i] - PAPER[0]) <= 3 && Math.abs(d[i + 1] - PAPER[1]) <= 3 && Math.abs(d[i + 2] - PAPER[2]) <= 3;
    const g = !paper && Math.abs(d[i] - wy) <= 2 && Math.abs(d[i + 1] - wy) <= 2 && Math.abs(d[i + 2] - wy) <= 2;
    if (g) grey++;
    if (box) {
      const dx = Math.min(X - box[0], box[1] - X), dy = Math.min(Y - box[2], box[3] - Y), e = Math.min(dx, dy);
      if (e >= 2) { if (paper) inPaper++; if (g) inGrey++; } else if (Math.abs(e) < 2 && paper) edgePaper++;
    }
    if (!paper) continue;
    if (Math.hypot(X - tx, Y - ty) <= ${TIP_R}) tip++; else out++;
  }
  done({ out, tip, grey, inPaper, inGrey, edgePaper, box: box && box.map((q) => +q.toFixed(1)), zoom: mv ? +(S / mv.s).toFixed(3) : null, tipAt: [+tx.toFixed(1), +ty.toFixed(1)], view: v,
    ents: es.map((e) => e.slot.split('|')[0] + (e.key.includes('|link+|') ? '+' : '~') + ':' + (e.filled || 0)) }); })))`;
// (the pane at rest once the programs link: no motion, no link pending, the steps view's fix-up done, no sphere job,
// and its idle job ended)
const AT_REST = `!__cmwSteps().moving && GLR.pendingLinks === 0 && __cmwSvFixed() && !__cmwSphere().running && !__cmwSphere().jobs.length && !__cmwSvIdle({ watch: true }).busy`;
// (the linked frame, settled: the first frame at rest that is the same as the frame before it; tries: the frames read)
const SETTLED = `new Promise((done) => { const hash = ${HASH}; let last = null, tries = 0;
  const tick = () => { const c = document.getElementById('canvasL'), x = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, h = hash(x); tries++;
    if (${AT_REST} && h === last) { window.__bare.linked = { x, W: c.width, H: c.height, tries }; done(tries); }
    else if (tries > 600) done(-tries);
    else { last = ${AT_REST} ? h : null; requestAnimationFrame(tick); } };
  requestAnimationFrame(tick); })`;
// (the coarse frame's pixels of a confident hue over HUE_OFF degrees off the linked frame's, outside TIP_R; well: its
// pixels of the grey of the Rec. 709 luma of the theme's well, the far leaves'; null where the two frames differ in size)
const HUE = `() => { const B = window.__bare, a = B.px, L = B.linked, W = B.W, x = L.x, t = B.coarse.tipAt;
  if (L.W !== B.W || L.H !== B.H) return null;
  const hue = (d, i) => { const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), k = mx - mn; if (k < ${HUE_C}) return null; return 60 * (mx === r ? ((g - b) / k + 6) % 6 : mx === g ? (b - r) / k + 2 : (r - g) / k + 4); };
  const wy = ${WELL_Y};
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
  const hash = ${HASH};
  return { n, off, share: +(off / n).toFixed(5), well, hashCoarse: hash(a), hashLinked: hash(x), seen: B.seen, tries: L.tries, linkedT: +(performance.now() - B.t0).toFixed(1) }; }`;

// (the renderer the pane draws with, read once a page is up: the hue rows' bars are llvmpipe's)
let DRAWN_BY, HUE_JUDGED = true;

// (the cases: size, pane, touch, scale, panned)
const CASES = [['desk', 1200, 800, false, 90], ['desk', 1200, 800, false, 360], ['phone', 390, 844, true, 90],
  ['phone', 390, 844, true, 360], ['desk', 1200, 800, false, 90, 'panned'], ['desk', 1200, 800, false, 90, 'zoomed out']];
for (const [size, w, h, mobile, s, moved] of CASES) {
  const name = `${size}, scale ${s}${moved ? ', ' + moved : ''}`;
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
  const atHold = await ev('({ pend: GLR.pendingLinks, progs: GLR.chainProgs().length })');
  const load0 = name === 'desk, scale 90' ? (await BUSY.quietWait({ limit: LOAD_MAX, maxWaitMs: QUIET_MS, pollMs: 1000, sleep, log: () => {} })).after : null;
  await ev('(GLR.holdLinks(true), 1)');
  await ev(SAMPLE);
  await ev('__cmwSteps({ go: __cmwSteps().planes.length - 1, now: true }), 1');
  await settled({ max: 200000, until: '!!window.__bare.fine || performance.now() - window.__bare.t0 > 180000', only: true });
  const PICK = '(({ coarse, fine, seen, ticks, trace, asked }) => ({ coarse, fine, seen, ticks, trace, asked }))';
  const B = info[name] = await ev(`${PICK}(window.__bare)`);
  B.atHold = atHold;
  ok(`${name}: the coarse stand-in is drawn while the links are held, and none of it farther than ${TIP_R} px from the image of z = infinity is paper`, !!B.coarse && B.coarse.out === 0, B);
  ok(`${name}: the coarse ring's mesh draws no far leaves (the whole plane's alone does)`, !!B.coarse && B.coarse.slot.every((x, i) => x === '__svAll' || B.coarse.filled[i] === 0), B);
  if (name === 'desk, scale 90') ok(`${name}: control: the coarse stand-in fills far leaves here (its corners are bare without them)`, !!B.coarse && B.coarse.filled.some((f) => f > 0), B);
  ok(`${name}: the finer stand-in replaces it, and at rest none of it farther than ${TIP_R} px from that point is paper or the far leaves' grey`, !!B.fine && B.fine.out === 0 && B.fine.grey === 0, B);
  ok(`${name}: the finer ring's mesh draws no far leaves`, !!B.fine && B.fine.slot.every((x, i) => x === '__svAll' || B.fine.filled[i] === 0), B);
  if (name === 'desk, scale 90') {
    const fdpr = await ev('devicePixelRatio'), all = B.fine ? B.fine.slot.indexOf('__svAll') : -1, want = FINE_WORK[fdpr < 2 ? 1 : 2];
    ok(`${name}: control: the finer stand-in's whole-plane mesh fills far leaves (drawn past its own view alone)`, all >= 0 && B.fine.filled[all] > 0, B.fine);
    const load1 = BUSY.sectionLoad(), askRow = `${name}: the stand-in is asked within ${ASK_MS} ms of the go (dpr ${fdpr}): its wait asks its frame`;
    B.loads = [+load0.toFixed(2), +load1.toFixed(2)];
    const coarseT = B.coarse ? B.coarse.t : null, coarseRow = `${name}: the coarse stand-in is drawn within ${COARSE_MS} ms of the go (dpr ${fdpr})`;
    const why = !HUE_JUDGED ? `the bar is llvmpipe's, the pane draws with ${DRAWN_BY}` : load0 < LOAD_MAX && load1 < LOAD_MAX ? '' : `load ${B.loads.join(' / ')}, under ${LOAD_MAX}`;
    if (fdpr >= 2 && !why) {
      ok(askRow, B.asked !== null && B.asked <= ASK_MS, { asked: B.asked, coarseT, loads: B.loads });
      ok(coarseRow, coarseT !== null && coarseT <= COARSE_MS, { asked: B.asked, coarseT, loads: B.loads });
    } else if (fdpr >= 2) {
      noCheck.push(`${askRow}: ${B.asked} ms (${why})`);
      noCheck.push(`${coarseRow}: ${coarseT} ms (${why})`);
    }
    ok(`${name}: the finer meshes make the leaves they made without the fill: their evaluations and nodes are base's (dpr ${fdpr})`,
      !!B.fine && B.fine.slot.every((x, i) => !!want[x] && B.fine.work[i] === want[x][0] && B.fine.nodes[i] === want[x][1]), { got: B.fine && [B.fine.slot, B.fine.work, B.fine.nodes], want });
  }
  if (moved) {
    const r = await ev(`(() => { const b = document.getElementById('canvasL').getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; })()`);
    const x0 = r[0] + r[2] / 2, y0 = r[1] + r[3] / 2;
    if (moved === 'panned') await drag(x0, y0, x0 + Math.round(r[2] / 8), y0 + Math.round(r[3] / 10), 16, 16);
    else {
      // (the wheel's zoom for a delta depends on the device pixel ratio: wheel again for what is left, up to 4 times)
      const s0 = (await ev("__cmwPlaneMenu().view('L')")).s;
      for (let i = 0; i < 4; i++) {
        const left = (await ev("__cmwPlaneMenu().view('L')")).s / (s0 / ZOOM_OUT);
        if (Math.abs(left - 1) < 0.01) break;
        await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: x0, y: y0, deltaX: 0, deltaY: Math.log(left) / 0.0016 });
        await settled({ max: 20000, until: '!__cmwSteps().moving', only: true });
      }
    }
    await settled({ max: 20000, until: '!__cmwSteps().moving', only: true });
    B.pan = await ev(PANNED);
    const pdpr = await ev('devicePixelRatio'), P = B.pan;
    ok(`${name}: ${moved} with the links held, the finer stand-in leaves no paper farther than ${TIP_R} px from w = 1 (dpr ${pdpr})`, !!P && P.out === 0, P);
    ok(`${name}: inside the box its view covered, 2 px in from its edge, no paper and none of the far leaves' grey (dpr ${pdpr})`, !!P && P.box && P.inPaper === 0 && P.inGrey === 0, P);
    ok(`${name}: no paper within 2 px of that box's edge (dpr ${pdpr})`, !!P && P.box && P.edgePaper === 0, P);
    if (moved === 'zoomed out') ok(`${name}: control: the view zoomed out ${ZOOM_OUT}x (within the mesh's 2x)`, !!P && Math.abs(P.zoom - 1 / ZOOM_OUT) < 0.02, P);
    await ev('(GLR.holdLinks(false), 1)');
    await settled({ max: 120000, until: drawn });
    continue;
  }
  await ev('(GLR.holdLinks(false), 1)');
  await settled({ max: 120000, until: `${drawn} && ${AT_REST}` }); await settled({});
  const tries = await ev(SETTLED);
  B.hue = !!B.coarse && tries > 0 ? await ev(`(${HUE})()`) : { tries };
  const dpr = await ev('devicePixelRatio'), bar = s === 90 ? HUE_MAX[size][dpr < 2 ? 1 : 2] : null;
  if (B.hue) B.hue.dpr = dpr;
  if (bar != null) {
    if (HUE_JUDGED) ok(`${name}: the coarse stand-in shows no wrong colour: under ${+(100 * bar).toFixed(2)} % of the pane outside ${TIP_R} px of w = 1 has a confident hue over ${HUE_OFF}° off the linked frame's (dpr ${dpr})`, !!B.hue && B.hue.off < bar * B.hue.n, B.hue);
    else if (B.hue) B.hue.notJudged = `not judged here: the bar is llvmpipe's, the pane draws with ${DRAWN_BY}`;
    ok(`${name}: control: the coarse frame has pixels of the far leaves' grey (dpr ${dpr})`, !!B.hue && B.hue.well > 0, B.hue);
  }
  if (size === 'desk' && s === 360) {
    const cap = HUE_RATCHET[dpr < 2 ? 1 : 2];
    const row = `${name}: #3498's tip fan, the coarse stand-in's confident wrong colour, held by its ratchet: at most ${+(100 * cap).toFixed(2)} % of the pane (target 0.5 %; dpr ${dpr})`;
    if (HUE_JUDGED) ok(row, !!B.hue && B.hue.n > 0 && B.hue.off <= cap * B.hue.n, B.hue);
    else noCheck.push(`${row}: ${B.hue && B.hue.n ? +(100 * B.hue.off / B.hue.n).toFixed(3) : null} % (the ratchet is llvmpipe's, the pane draws with ${DRAWN_BY})`);
  }
}
return { pass: fails.length === 0, fails, noCheck, info };
