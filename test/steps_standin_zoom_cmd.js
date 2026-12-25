// The steps view's linking stand-in after a zoom out with the links held draws no spikes (#3837): [z^5 + z, then Cayley],
// a still map, at rest on its last plane with the chain's programs held linking (GLR.holdLinks), All at once, Phase, bare,
// at scale 90, on the desk (1200 x 800) and the phone (390 x 844, touch). Once the finer stand-in ('|link+|') is up, the
// wheel zooms the pane out about its centre (1, none; 1.5; 2, the most a mesh's scale is kept for), and the frame
// is read once the stand-in's meshes are made for the zoomed view; the links are let go and the linked frame at the same
// view is the reference. A pixel is off where its colour is more than OFF levels from the linked frame's in a channel:
// paper, the far leaves' grey, another sheet's colour. The pixels within TIP_R px of w = 1, the image of z = infinity,
// which no source point reaches, are left out, and those within NEAR px of the linked frame's sheet boundary, which the
// boundary's own row judges. Rows, at each size and zoom:
// - the finer stand-in comes at rest with the links held, asked for by the pane's own frames (#3847);
// - the zoomed view's stand-in is meshed for it: each linking mesh drawn has the pane's view (a mesh is kept only for a
//   view inside its own, 02-gpu-regions.js's smValid);
// - under OFF_MAX of the pane is off (a bar per size, zoom and device pixel ratio, below 2 takes 1's, 2 and above 2's:
//   from at least 6 runs, max(largest + 2 SD, 2 x largest) rounded up to 0.01 percentage points, and at most half the
//   smallest must-fail: base's share, or a mutant's. A case base draws within its bar is a control, its bar null and
//   its share info. The bars are llvmpipe's: on a renderer whose name says otherwise the row is info);
// - at rest on the desk (zoom 1), the boundary between the sheets, a ratchet (SWAP_MAX): of the linked frame's boundary
//   pixels (a step of more than EDGE levels to a neighbour), the singular points' surroundings left out (TIP_R px of
//   w = 1 and of w = -1, the image of z = 0), no more than SWAP_MAX's have none of the stand-in's within SWAP_PX px, and
//   none is farther than its farthest. The pixels past SWAP_PX are the stand-in's chords along the boundary (#3773, its
//   refinement #3841), so SWAP_MAX only goes down; deterministic on llvmpipe, whose numbers they are: on a renderer
//   whose name says otherwise the row is listed in noCheck;
// - inside the two discs |w - i| <= sqrt 2 and |w + i| <= sqrt 2 (the plane's sheets meet along their circles), outside
//   TIP_R px of w = 1, no more than SHARD_MAX px (a bar per size, zoom and device pixel ratio, as OFF_MAX's) are off where
//   the linked frame is smooth (no pixel within SMOOTH px of it more than OFF levels from it): another sheet's colour
//   through a hole in the front sheet, a shard (#3861: the finer mesh with no sheet key saturated no pixel, its depth
//   not being the order the draw's key gives the sheets). The bars are llvmpipe's: elsewhere the row is info;
// - once, the saturation K of a mesh by its scope (02-gpu-regions.js's smKMax, __cmwSmKMax): a steps view's linking mesh
//   with no sheet key saturates no pixel (SphereMesh's KCAP, 32), a keyed one keeps 2 layers, and every other mesh with
//   no key saturates at SphereMesh.kOf of the alpha (KSCOPE: the left and right panes' meshes, linking or not, and the
//   steps view's other meshes);
// - at each size, the first visit (the default page in the steps view, a namespace of its own) asks the pump for no
//   sphere mesh by the time its chain is prepared (wait_kit's prepared, and no mesh job left): the pump's own count of
//   the jobs asked for (__cmwSphere().stats.asked, and .kcap, those that saturate no pixel). Its chain has an inverse
//   plan; a first visit that made a mesh would be red. The control: at rest with the links held, the same count sees the
//   stand-in's jobs, at least one, saturating no pixel;
// - after a zoom: no frame from the wheel until the zoomed view's meshes are made shows the pane's paper (every frame
//   read in the page, every second row and column), the new finer mesh's far leaves drawn in its own view until its pane
//   pass ends (smFarClip's e.passing); and no more than WEDGE_MAX px within EDGE_BAND px of the pane's edges are off: a
//   leaf drawn far from its chord there is a straight-edged wedge of another sheet;
// - each finer mesh's pane pass (#3841's, SphereMesh's paneStart), in the frame read: its leaves in the pane lie within
//   CHORD_MAX of their chords, sampled densely apart from the pass's own measure (SphereMesh's chords, on the mesh kept
//   after the pass, __cmwSmKeep), those a boundary crosses and the others apart (its bounds by its own measure: 0.5 and
//   1 CSS px, 02-gpu-regions.js's SM_LINK_PANE_DEV and SM_LINK_PANE_LATE_DEV); and it takes a leaf no boundary crosses only once
//   no other leaf waits to be seen (pane.cut 0);
// - each finer mesh's pane pass is published twice: once no leaf it has left lies over 2 CSS px from its chord (t2,
//   02-gpu-regions.js's SM_LINK_PANE_MID_DEV), within MID_WORK evaluations, and at its end (t1), within T21_WORK more
//   and, in each run, T12_GROSS ms of the job (info.t12: those ms, against T12_MAX), judged where the case's guard reads
//   it quiet from the go to t1, else listed in noCheck with the ms and the loads (guardGo, guardRead); after a zoom, the first frame
//   that draws t2 shows no paper and no wedge, and the frame at t1 is off no more than it;
// - at rest (zoom 1), the linked frame is the one a page that never held its links draws: the same bytes (FULL's hash),
//   the links' stand-in leaving nothing behind;
// - #3834's held pan on the desk, a drag of W/8 x H/10, the view settled, and back: each settle makes the stand-in's
//   meshes for the pane's view, and starts at most one linking job a slot and two in all (the whole plane's, the
//   ring's), none while the drag runs; the frame after it, under the bar at rest;
// info.slices, no row: over the run, the finer linking meshes' slices over 6 ms (the pump's TEST-HOOK reads the page's
// JS heap around each, and its job; Chrome gives the heap whole with --enable-precise-memory-info, which
// ci/browser_suites.js adds to the run) with no collection in them (a heap drop of GC_MB MB or more): the longest after a
// job's first COLD slices, how many of those are past SLICE_CAP ms (twice SM_SLICE), and the cold ones' longest apart;
// the other jobs' longest; the collections; the 1-min load at the run's start (after waiting up to QUIET_MS for it to
// fall under ci/perf_busy.js's defaultLoadMax, quietWait) and its peak, the largest sample up to its end (runLoad). A change to the meshes is judged by them paired
// against the change undone, outside the suite (#3861: the median longest within 2 ms, and no more past SLICE_CAP); a
// cap on the slices alone is #3883's, the stalls inside a single step of the mesher that llvmpipe's threads bring.
// info: the frame right after the zoom, the old mesh's, with its share off (the old mesh stands in until the new view's
// lands), the time the new view's meshes took, the meshes' views, work and slices, and the pump's slices over 6 ms (long).
// (ci/browser_suites.js runs the suite at dpr 1 and 2.)
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info, noCheck}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const CAYLEY = { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true };
const P5 = { type: 'poly', params: { co: '1, 0, 0, 0, 1, 0' }, on: true };
const TIP_R = 40, OFF = 48, EDGE = 40, EDGE_BAND = 64, NEAR = 2, SMOOTH = 3, SWAP_PX = 1, SLICE_CAP = 10, COLD = 5, QUIET_MS = 60000;
const { prepared } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'wait_kit.js'), 'utf8'))({ settled, ev, sleep, fails });
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
// (a slice in which the heap dropped by GC_MB MB or more had a collection in it: of 88 slices over 6 ms with the heap read
// (llvmpipe, 13 runs), those with no drop grew by 1 to 11 MB; those with one dropped by 9 MB (2) and 26 to 296 MB (42))
const GC_MB = 8;
// (the heap is read whole only where Chrome runs with --enable-precise-memory-info, which ci/browser_suites.js adds to
// the suite's runs; elsewhere it is coarsened, and a collection's drop can be missed)
const PRECISE = /--enable-precise-memory-info/.test(process.env.CMW_CHROME_ARGS || '');
// (the boundary at rest, by device pixel ratio: its pixels past SWAP_PX and the farthest, px, every run the same; it only
// goes down. bc842dc37 had 11 and 2 at dpr 1, 614 and 6 at dpr 2; with the stand-in's finer mesh refined where a
// boundary crosses it (#3841's pane pass) and saturating no pixel, 6 runs had 1 and 2, and 46 and 3)
const SWAP_MAX = { 1: { past: 1, most: 2 }, 2: { past: 46, most: 3 } };
const noCheck = [];
// (the scope row's cases: [keyed, role, why, alpha, K]; kOf(0.85) is 3, kOf(0.5) 8, kOf(1) 1)
const KSCOPE = [[false, 'SV', 'linking', 0.85, 32], [false, 'SV', 'linking', 1, 32], [true, 'SV', 'linking', 1, 2], [false, 'L', 'linking', 0.85, 3],
  [false, 'R', 'linking', 0.5, 8], [false, 'R', 'unbounded', 0.85, 3], [false, 'SV', 'unbounded', 1, 1], [false, 'L', 'trouble', 1, 1]];
// (the 1-min load average at the run's start, after waiting for it to fall under ci/perf_busy.js's defaultLoadMax: info.slices)
const os = process.mainModule.require('os'), BUSY = process.mainModule.require(path.join(DIR, '..', '..', 'ci', 'perf_busy.js'));
const LOAD_MAX = BUSY.defaultLoadMax(os.cpus().length);
const load0 = (await BUSY.quietWait({ limit: LOAD_MAX, maxWaitMs: QUIET_MS, pollMs: 1000,
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)), log: () => {} })).after;
const runLoad = BUSY.watchLoad({ from: load0 });
// (the gross rows' guard over a case's section, from the go to t1 (#4084): guardGo waits up to CASE_QUIET_MS for the
// 1-min load to fall under LOAD_MAX and starts the section (quietWait), guardRead reads its peak at the row (sectionLoad,
// sampled every second); the row is judged where both are under LOAD_MAX. #4098's guardWait and sectionGuard take
// these two places)
const CASE_QUIET_MS = 20000;
const guardGo = async () => (await BUSY.quietWait({ limit: LOAD_MAX, maxWaitMs: CASE_QUIET_MS, pollMs: 1000,
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)), log: () => {} })).after;
const guardRead = (start) => {
  const loads = [+start.toFixed(2), +BUSY.sectionLoad().toFixed(2)];
  return { quiet: loads.every((x) => x < LOAD_MAX), loads,
    why: `the 1-min load over the case, from the go to t1, read ${loads.join(' at its start and ')} at its peak, judged under ${LOAD_MAX}` };
};
// (the cases: size, pane, touch, zooms)
const CASES = [['desk', 1200, 800, false, [1, 1.5, 2, 'pan']], ['phone', 390, 844, true, [1, 1.5, 2]]];
// (the bars: the share of the pane off, by size, zoom and device pixel ratio; each from 6 runs, all six the same share (SD 0),
// so twice it rounded up to 0.01 percentage points, and at least that, and at most half the smallest must-fail: base
// cd50adacd's share (its wheel stopped at 1.495x and 1.995x at dpr 2), the stand-in with the line of smKMax that makes
// it saturate no pixel undone (unsat), or with a steps view's linking mesh kept inside its guard box (guard). A case
// whose must-fails all draw within twice the bar has none: its row keeps the share from rising)
const OFF_MAX = {
  desk: {
    1: { 1: 0.0001,      // 6 runs: 0 %; base 0.0071 %, unsat 0.0071 %
      2: 0.0001 },       // 6 runs: 0.0001 %; base 0.1146 %, unsat 0.1004 %
    1.5: { 1: 0.0001,    // 6 runs: 0 %; base 0.3291 %, unsat 0.0668 %, guard 0.3315 %
      2: 0.0001 },       // 6 runs: 0.0003 %; base 28.47 %, unsat 0.3669 %, guard 25.92 %
    2: { 1: 0.0001,      // 6 runs: 0 %; base 12.89 %, unsat 0.0559 %, guard 12.92 %
      2: 0.0001 },       // 6 runs: 0 %; base 55.68 %, unsat 0.1047 %, guard 53.50 %
    pan: { 1: 0.0001,    // 6 runs: 0 %; base 0.0071 %, unsat 0.0071 %
      2: 0.0001 },       // 6 runs: 0.0001 %; base 0.1146 %, unsat 0.1004 %
  },
  phone: {
    1: { 1: 0.0001,      // 6 runs: 0.0004 %; base 0.0331 %, unsat 0.0319 %
      2: 0.0001 },       // 6 runs: 0.0001 %; unsat 0.0001 %
    1.5: { 1: 0.0001,    // 6 runs: 0 %; unsat 0.0931 %
      2: 0.0001 },       // 6 runs: 0 %; base 0.8016 %, guard 0.798 %
    2: { 1: 0.0001,      // 6 runs: 0 %; base 1.204 %, unsat 0.0559 %, guard 1.196 %
      2: 0.0001 },       // 6 runs: 0 %; base 21.65 %, guard 21.65 %
  },
};
// (the shards' bars: the pixels off inside the discs where the linked frame is smooth, by size, zoom and device pixel
// ratio; 6 runs had none in every case. unsat had 37, 348, 291 and 37 on the desk (at rest, 1.5x, 2x, the pan) and 76,
// 225 and 135 on the phone (at rest, 1.5x, 2x) at dpr 1; 380, 76, 50, 380 and 0, 0, 87 at dpr 2)
// (the wedges' bars: the pixels off within EDGE_BAND px of the pane's edges after a zoom, by size, zoom and device pixel
// ratio. EDGE_BAND, 64 device px, is twice the finer mesh's 32 px expiry bound, SM_LINK_FINE_DEV: a leaf up to its bound
// off its chord falls inside it)
// (MID_WORK: the pass's work at its interim publication (t2), and T21_WORK, from it to the pass's end (t1), by size,
// zoom and device pixel ratio, from #3861's head, the same in each run: ratchets naming #3908, only lowered, as is phone
// 2x dpr 2's MID_WORK. T12_CAP and T12_MAX are no row here, only reported in info.t12 beside each run's ms: the quiet
// host's condition for the anchored pairs (the consultant's decision on #3861, 7891345551), which judge the head
// outside the suite. Those pairs: the job's ms from t2 to t1, head against the pinned anchor 0faa77d56, alternating (9
// on desk 1.5x and 2x at dpr 2, at least 5 elsewhere), their median (head - anchor) at most 75 ms a cell, judged only
// where the anchor's median in the same run is at most T12_MAX (desk 1.5x and 2x at dpr 2) or T12_CAP (the rest), and
// otherwise reported as not judged with the anchor's readings. Each run's gate is T12_GROSS)
const MID_WORK = { desk: { 1: { 1: 55668, 2: 61058 }, 1.5: { 1: 58603, 2: 65120 }, 2: { 1: 60814, 2: 68015 }, pan: { 1: 55668, 2: 61058 } },
  phone: { 1: { 1: 27507, 2: 31977 }, 1.5: { 1: 30683, 2: 35882 }, 2: { 1: 31358, 2: 37305 } } };
const T21_WORK = { desk: { 1: { 1: 7782, 2: 7582 }, 1.5: { 1: 9865, 2: 9797 }, 2: { 1: 9994, 2: 9858 }, pan: { 1: 7782, 2: 7582 } },
  phone: { 1: { 1: 3481, 2: 3238 }, 1.5: { 1: 5120, 2: 5205 }, 2: { 1: 6343, 2: 6398 } } };
const T12_CAP = 700, T12_MAX = { desk: { 1.5: { 2: 1686 }, 2: { 2: 1684 } } };
// (T12_GROSS: one run's bar on the job's ms from t2 to t1, by size, zoom and device pixel ratio: the largest over 6
// quiet runs of #3861's head on integration cf6e2a440, + 75, rounded down to 5 ms (rvC's rule). Host-inflated (#3943:
// that host read the desk's dpr 2 cells two to three times slower than a day before), it is derived again by the same
// rule, downward, at the first gate whose host is quiet; a raise a change causes names its issue. Judged on llvmpipe
// with the load under LOAD_MAX over the case's section, from the go to t1 (guardRead). It sees a pass whose slices wait longer than they did, which its
// evaluations (T21_WORK) do not. Desk pan at dpr 2 from 8 quiet runs, a later one over the 6 runs' bar, 871 ms: #3943)
const T12_GROSS = { desk: { 1: { 1: 570, 2: 840 }, 1.5: { 1: 680, 2: 3270 }, 2: { 1: 720, 2: 3190 }, pan: { 1: 555, 2: 945 } },
  phone: { 1: { 1: 355, 2: 450 }, 1.5: { 1: 395, 2: 730 }, 2: { 1: 560, 2: 650 } } };
// (CHORD_MAX: the chord bound's row, device px, by device pixel ratio (below 2 takes 1's): the largest deviation over
// the cases' leaves, rounded up to 0.01. The pass bounds them by its own measure (vertices, edge midpoints, centroid) at
// 0.5 CSS px where a boundary crosses, 1 where none does; the 28 points find a little more. From 18 runs of #3861's
// head, the same in each: dpr 1 0.5205 and 1.1428, dpr 2 1.0411 and 2.2857, desk at rest)
const CHORD_MAX = { 1: { crossed: 0.53, other: 1.15 }, 2: { crossed: 1.05, other: 2.29 } };
const WEDGE_MAX = { desk: { 1.5: { 1: 0, 2: 0 }, 2: { 1: 0, 2: 0 } }, phone: { 1.5: { 1: 0, 2: 0 }, 2: { 1: 0, 2: 0 } } };
const SHARD_MAX = {
  desk: { 1: { 1: 0, 2: 0 }, 1.5: { 1: 0, 2: 0 }, 2: { 1: 0, 2: 0 }, pan: { 1: 0, 2: 0 } },
  phone: { 1: { 1: 0, 2: 0 }, 1.5: { 1: 0, 2: 0 }, 2: { 1: 0, 2: 0 } },
};
const drawn = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
// (the pane at rest once the programs link, as steps_standin_bare's)
const AT_REST = `!__cmwSteps().moving && GLR.pendingLinks === 0 && __cmwSvFixed() && !__cmwSphere().running && !__cmwSphere().jobs.length
  && !__cmwSvIdle({ watch: true }).busy`;
// (a cheap fingerprint of a frame: every 7th byte)
const HASH = '((d) => { let h = 0; for (let i = 0; i < d.length; i += 7) h = (h * 31 + d[i]) >>> 0; return h; })';
// (the steps view's linking meshes: the whole plane's and the ring's, with their views, their work and their nodes)
const MESHES = `__cmwSphere().entries.filter((e) => /^__sv(All|Ring)\\|/.test(e.slot) && e.why === 'linking')
  .map((e) => ({ slot: e.slot.split('|')[0], fine: e.key.includes('|link+|'), view: e.view, work: e.work, nodes: e.nodes, end: e.end,
    ms: e.ms, slices: e.slices, maxSlice: e.maxSlice, settleMs: e.settleMs, midMs: e.midMs, pane: e.pane || null }))`;
// (the finer stand-in up: both finer meshes published, no job left)
const FINE_UP = `(() => { const m = ${MESHES}; return !__cmwSteps().moving && m.filter((x) => x.fine).length >= 2 && !__cmwSphere().running
  && !__cmwSphere().jobs.length; })()`;
// (the pane's view as the meshes take it: device px)
const PANE_VIEW = `(() => { const c = document.getElementById('canvasL'), v = __cmwPlaneMenu().view('L'), k = c.width / c.clientWidth;
  return { cx: v.cx, cy: v.cy, s: v.s * k, W: c.width, H: c.height }; })()`;
// (every linking mesh drawn is the pane's view's, and no job is left)
const MESHED = `(() => { const v = ${PANE_VIEW}, m = ${MESHES};
  return !__cmwSphere().running && !__cmwSphere().jobs.length && m.length >= 2
    && m.every((x) => Math.abs(x.view.s - v.s) < 1e-9 * v.s && x.view.cx === v.cx && x.view.cy === v.cy && x.view.W === v.W
    && x.view.H === v.H); })()`;
// (the linking jobs started from now on, each once, with the phase the suite set (a drag's: '<phase> drag'): window.__jobs)
const JOBS = `(() => { const J = window.__jobs = { seen: new Map(), on: true, phase: '' };
  const tick = () => { for (const j of __cmwSphere().jobs) if (/^__sv(All|Ring)\\|/.test(j.slot) && !J.seen.has(j.key))
    J.seen.set(j.key, { slot: j.slot.split('|')[0], phase: J.phase });
  if (J.on) requestAnimationFrame(tick); };
  requestAnimationFrame(tick); return 1; })()`;
// (the frame two animation frames on, its pixels kept in the page as window.__zoom[name])
const KEEP = (name) => `new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => {
  const c = document.getElementById('canvasL');
  (window.__zoom = window.__zoom || {})[${JSON.stringify(name)}] = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  done(${HASH}(window.__zoom[${JSON.stringify(name)}])); })))`;
// (the linked frame, settled: the first frame at rest whose 16 rows across the pane are the same as the frame before's,
// read whole once then and kept as 'linked'; the rows alone each frame, so the wait leaves the page little garbage, which
// would be collected in the next case's mesh slices)
const SETTLED = `new Promise((done) => { const hash = ${HASH}; let last = null, tries = 0;
  const sig = () => { const c = document.getElementById('canvasL'), g = c.getContext('2d'); let h = 0;
    for (let k = 0; k < 16; k++) h = (h * 31 + hash(g.getImageData(0, Math.floor((k + 0.5) * c.height / 16), c.width, 1).data)) >>> 0;
    return h; };
  const tick = () => { const h = sig(); tries++;
    if (${AT_REST} && h === last) {
      const c = document.getElementById('canvasL');
      window.__zoom.linked = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; done(tries);
    }
    else if (tries > 600) done(-tries);
    else { last = ${AT_REST} ? h : null; requestAnimationFrame(tick); } };
  requestAnimationFrame(tick); })`;
// (frame `name` against the linked one: the pixels off, outside TIP_R of w = 1 and NEAR px of the linked frame's sheet
// boundary (a step of more than EDGE levels to a neighbour, the boundary row's), and its paper; all: the pixels off with
// the boundary's surroundings counted too)
const SHARE = (name) => `(() => { const a = window.__zoom[${JSON.stringify(name)}], b = window.__zoom.linked, v = ${PANE_VIEW}, W = v.W, H = v.H;
  if (!a || !b || a.length !== b.length) return null;
  const tx = W / 2 + (1 - v.cx) * v.s, ty = H / 2 + v.cy * v.s, near = new Uint8Array(W * H), R = ${NEAR};
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = 4 * (y * W + x);
    for (const j of [x + 1 < W ? i + 4 : -1, y + 1 < H ? i + 4 * W : -1]) if (j >= 0
      && Math.max(Math.abs(b[i] - b[j]), Math.abs(b[i + 1] - b[j + 1]), Math.abs(b[i + 2] - b[j + 2])) > ${EDGE}) {
      for (let dy = -R; dy <= R + 1; dy++) for (let dx = -R; dx <= R + 1; dx++) {
        const X = x + dx, Y = y + dy; if (X >= 0 && X < W && Y >= 0 && Y < H) near[Y * W + X] = 1; } } }
  let n = 0, off = 0, all = 0, paper = 0, edge = 0;
  for (let i = 0; i < a.length; i += 4) {
    const p = i / 4, X = p % W, Y = (p - X) / W;
    if (Math.hypot(X + 0.5 - tx, Y + 0.5 - ty) <= ${TIP_R}) continue;
    n++;
    const o = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > ${OFF};
    if (o) { all++; if (!near[p]) off++; if (X < ${EDGE_BAND} || Y < ${EDGE_BAND} || X >= W - ${EDGE_BAND} || Y >= H - ${EDGE_BAND}) edge++; }
    if (Math.abs(a[i] - 252) <= 3 && Math.abs(a[i + 1] - 253) <= 3 && Math.abs(a[i + 2] - 253) <= 3) paper++;
  }
  return { n, off, share: +(off / n).toFixed(6), all, allShare: +(all / n).toFixed(6), paper, edge }; })()`;
// (the pane's paper in every frame from the first wheel until the zoomed view's meshes are made: a sampler in the page,
// window.__paper, each frame's pixels of every second row and column the paper's colour, outside TIP_R of w = 1, times 4;
// on: false ends it, max: the most in a frame. seen: the first frames that draw the zoomed view's finer mesh, ms from the
// first wheel (w0) and the frame kept (window.__zoom): t2, its interim publication's (or its last's where it has none),
// and t1, its last's, once no job of its slot is left)
const PAPER_ON = `(window.__paper = { on: true, max: 0, frames: 0, w0: performance.now(), seen: {} }, (() => {
  const c = document.getElementById('canvasL'), g = c.getContext('2d'), s0 = __cmwPlaneMenu().view('L').s * c.width / c.clientWidth;
  const tick = () => { const P = window.__paper; if (!P.on) return;
    const v = __cmwPlaneMenu().view('L'), k = c.width / c.clientWidth, W = c.width, H = c.height, d = g.getImageData(0, 0, W, H).data;
    const S = __cmwSphere(), e = S.entries.find((x) => /^__svAll\\|/.test(x.slot) && x.key.includes('|link+|')
      && Math.abs(x.view.s - v.s * k) < 1e-9 * v.s * k && Math.abs(x.view.s - s0) > 1e-3 * s0), mid = !!e && !!e.pane && e.pane.mid === 1;
    const fin = !!e && !mid && !S.jobs.some((j) => /^__svAll\\|/.test(j.slot));
    for (const [n, on] of [['t2', mid || fin], ['t1', fin]]) {
      const q = P.seen[n] = P.seen[n] || { k: 0 };
      if (on && q.k < 3) { q.k++; if (q.k === 2) q.ms = +(performance.now() - P.w0).toFixed(0); if (q.k === 3) (window.__zoom = window.__zoom || {})[n] = d; } }
    const tx = W / 2 + (1 - v.cx) * v.s * k, ty = H / 2 + v.cy * v.s * k; let p = 0;
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) { const i = 4 * (y * W + x);
      if (Math.abs(d[i] - 252) <= 3 && Math.abs(d[i + 1] - 253) <= 3 && Math.abs(d[i + 2] - 253) <= 3
        && Math.hypot(x + 0.5 - tx, y + 0.5 - ty) > ${TIP_R}) p++; }
    P.frames++; P.max = Math.max(P.max, 4 * p); requestAnimationFrame(tick); };
  requestAnimationFrame(tick); })(), 1)`;
// (frame `name` against the linked one inside the discs |w -+ i| <= sqrt 2, outside TIP_R px of w = 1: the pixels there,
// and those off where the linked frame is smooth, no pixel within SMOOTH px of it more than OFF levels from it)
const SHARD = (name) => `(() => { const a = window.__zoom[${JSON.stringify(name)}], b = window.__zoom.linked, v = ${PANE_VIEW}, W = v.W, H = v.H;
  if (!a || !b || a.length !== b.length) return null;
  const tx = W / 2 + (1 - v.cx) * v.s, ty = H / 2 + v.cy * v.s, ox = W / 2 - v.cx * v.s, r2 = 2 * v.s * v.s, R = ${SMOOTH};
  const oy = [H / 2 - (1 - v.cy) * v.s, H / 2 + (1 + v.cy) * v.s];
  const far = (d, e, i, j) => Math.max(Math.abs(d[i] - e[j]), Math.abs(d[i + 1] - e[j + 1]), Math.abs(d[i + 2] - e[j + 2])) > ${OFF};
  let n = 0, off = 0;
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
    const x = X + 0.5 - ox;
    if (oy.every((c) => x * x + (Y + 0.5 - c) * (Y + 0.5 - c) > r2) || Math.hypot(X + 0.5 - tx, Y + 0.5 - ty) <= ${TIP_R}) continue;
    n++;
    const i = 4 * (Y * W + X);
    if (!far(a, b, i, i)) continue;
    let smooth = true;
    for (let dy = -R; dy <= R && smooth; dy++) for (let dx = -R; dx <= R; dx++) {
      const X2 = X + dx, Y2 = Y + dy;
      if (X2 >= 0 && X2 < W && Y2 >= 0 && Y2 < H && far(b, b, i, 4 * (Y2 * W + X2))) { smooth = false; break; } }
    if (smooth) off++;
  }
  return { n, off }; })()`;
// (a hash of every byte of the frame kept as window.__zoom[name])
const FULL = (name) => `((d) => { let h = 2166136261; for (let i = 0; i < d.length; i++) h = Math.imul(h ^ d[i], 16777619) >>> 0; return h; })(
  window.__zoom[${JSON.stringify(name)}])`;
// (the sheets' boundary of frame `name` against the linked frame's: for each linked boundary pixel, outside TIP_R of
// w = 1 and of w = -1, the distance to the nearest boundary pixel of the frame (a chamfer distance, up to 8 px): their
// count past SWAP_PX, the largest, and a histogram by px)
const SWAP = (name) => `(() => { const a = window.__zoom[${JSON.stringify(name)}], b = window.__zoom.linked, v = ${PANE_VIEW}, W = v.W, H = v.H;
  if (!a || !b || a.length !== b.length) return null;
  const edge = (d) => { const e = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = 4 * (y * W + x);
      for (const j of [x + 1 < W ? i + 4 : -1, y + 1 < H ? i + 4 * W : -1]) if (j >= 0
        && Math.max(Math.abs(d[i] - d[j]), Math.abs(d[i + 1] - d[j + 1]), Math.abs(d[i + 2] - d[j + 2])) > ${EDGE}) { e[y * W + x] = 1; e[(j / 4) | 0] = 1; } }
    return e; };
  const ea = edge(a), eb = edge(b), INF = 255, D = new Uint8Array(W * H).fill(INF);
  for (let k = 0; k < W * H; k++) if (ea[k]) D[k] = 0;
  for (let pass = 0; pass < 2; pass++) {
    const f = pass === 0, y0 = f ? 0 : H - 1, y1 = f ? H : -1, dy = f ? 1 : -1, x0 = f ? 0 : W - 1, x1 = f ? W : -1, dx = f ? 1 : -1;
    for (let y = y0; y !== y1; y += dy) for (let x = x0; x !== x1; x += dx) { const k = y * W + x;
      if (x - dx >= 0 && x - dx < W) D[k] = Math.min(D[k], D[k - dx] + 1);
      if (y - dy >= 0 && y - dy < H) {
        D[k] = Math.min(D[k], D[k - dy * W] + 1);
        if (x - dx >= 0 && x - dx < W) D[k] = Math.min(D[k], D[k - dy * W - dx] + 1);
      } }
  }
  const t1 = [W / 2 + (1 - v.cx) * v.s, H / 2 + v.cy * v.s], t2 = [W / 2 + (-1 - v.cx) * v.s, H / 2 + v.cy * v.s];
  const hist = new Array(10).fill(0);
  let n = 0, past = 0, most = 0;
  for (let k = 0; k < W * H; k++) { if (!eb[k]) continue;
    const X = (k % W) + 0.5, Y = ((k / W) | 0) + 0.5;
    if (Math.hypot(X - t1[0], Y - t1[1]) <= ${TIP_R} || Math.hypot(X - t2[0], Y - t2[1]) <= ${TIP_R}) continue;
    n++; const d = Math.min(D[k], 9); hist[d]++; if (d > ${SWAP_PX}) past++; most = Math.max(most, d); }
  return { n, past, most, hist }; })()`;

let DRAWN_BY, JUDGED = true;
const slices = [], pump = { n: 0 }, longs = [];
// (the page: the chain at rest on its first plane, All at once, Phase, bare)
const open = async () => {
  const state = { alpha: 1, shapes: [], steps: [P5, CAYLEY], srcView: { cx: 0, cy: 0, s: 90 }, homAll: true };
  await loadView('steps', 'standinzoom' + Date.now(), state, { lang: 'en' });
  await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  await ev(`typeof __cmwSmKeep === 'function' && __cmwSmKeep(true), __cmwSet('alpha', 1), __cmwSet('paths', false), __cmwSet('dc', 'phase'),
    __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }), 1`);
  await settled({});
  await ev('__cmwSteps({ T: 0 }), 1'); await settled({});
  await settled({ max: 180000, until: `!__cmwSteps().moving && ${drawn}` });
};
for (const [size, w, h, mobile, zooms] of CASES) for (const zf of zooms) {
  const name = `${size}, ${zf === 1 ? 'at rest' : zf === 'pan' ? 'panned W/8 x H/10 and back' : 'zoomed out ' + zf + 'x'}`;
  const R = info[name] = {};
  await view(w, h, false, mobile);
  if (zf === 1) {
    // (the first visit: the jobs the pump was asked for from the load until the chain is prepared and no mesh job is
    // left, its own count, __cmwSphere().stats.asked, and those that saturate no pixel, .kcap)
    await go(`http://localhost:${PORT}/test.html?ns=standinfirst${Date.now()}&lang=en&view=steps`);
    await settled({ max: 60000, until: "typeof __cmwSteps === 'function' && typeof __cmwSphere === 'function'", only: true });
    const pr = await prepared('!__cmwSphere().running && !__cmwSphere().jobs.length');
    const first = info[`${size}, first visit`] = Object.assign({ prepared: pr.ok },
      await ev('(({ asked = 0, kcap = 0, built }) => ({ asked, kcap, built }))(__cmwSphere().stats)'),
      { meshes: await ev('__cmwSphere().entries.map((e) => ({ slot: e.slot, why: e.why, K: e.K }))') });
    ok(`${size}, first visit: the pump is asked for no sphere mesh by the time the chain is prepared (${first.kcap} of ${first.asked} `
      + 'saturating no pixel)', pr.ok && first.asked === 0 && first.kcap === 0, first);
  }
  await open();
  if (DRAWN_BY === undefined) {
    DRAWN_BY = await ev(`(() => { try { const g = GLR.gl, x = g && g.getExtension('WEBGL_debug_renderer_info');
      return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : null; } catch (e) { return null; } })()`);
    JUDGED = !DRAWN_BY || /llvmpipe/i.test(DRAWN_BY);
    info.drawnBy = DRAWN_BY;
  }
  const dpr = await ev('devicePixelRatio'), dk = dpr < 2 ? 1 : 2;
  if (!info.kScope) {
    info.kScope = await ev(`${JSON.stringify(KSCOPE)}.map(([k, r, w, a]) => __cmwSmKMax(k, r, w, a))`);
    ok('a steps view\'s linking mesh with no sheet key saturates no pixel (KCAP), a keyed mesh keeps 2 layers, and every other mesh '
      + 'with no key saturates at SphereMesh.kOf of the alpha (smKMax)', KSCOPE.every((c, i) => info.kScope[i] === c[4]),
    { want: KSCOPE.map((c) => c[4]), got: info.kScope });
  }
  const go0 = await guardGo();
  await ev('(GLR.holdLinks(true), 1)');
  await ev('__cmwSteps({ go: __cmwSteps().planes.length - 1, now: true }), 1');
  const up = await settled({ max: 180000, until: FINE_UP, only: true });
  R.rest = await ev(MESHES);
  if (zf === 1) {
    // (the first-visit row's control: the same count sees the stand-in's meshes, which saturate no pixel)
    R.asked = await ev('(({ asked = 0, kcap = 0 }) => ({ asked, kcap }))(__cmwSphere().stats)');
    ok(`${name}: control: the pump's count sees the stand-in's jobs, each saturating no pixel (dpr ${dpr})`,
      R.asked.asked >= 1 && R.asked.kcap >= 1, R.asked);
  }
  ok(`${name}: the finer stand-in is up at rest (dpr ${dpr})`, up.ok, R);
  if (zf === 'pan') {
    // (#3834's held pan: a drag of W/8 x H/10, the view settled, and back; the linking jobs each settle starts, by slot)
    const r = await ev(`(() => { const b = document.getElementById('canvasL').getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; })()`);
    const x0 = r[0] + r[2] / 2, y0 = r[1] + r[3] / 2, x1 = x0 + Math.round(r[2] / 8), y1 = y0 + Math.round(r[3] / 10);
    await ev(JOBS);
    R.settles = [];
    for (const [a, b, c, d, phase] of [[x0, y0, x1, y1, 'out'], [x1, y1, x0, y0, 'back']]) {
      await ev(`(window.__jobs.phase = ${JSON.stringify(phase + ' drag')}, 1)`);
      await drag(a, b, c, d, 16, 16);
      await ev(`(window.__jobs.phase = ${JSON.stringify(phase)}, 1)`);
      const m = await settled({ max: 180000, until: MESHED, only: true });
      R.settles.push({ phase, ok: m.ok, meshes: await ev(MESHES) });
    }
    R.jobs = await ev('(window.__jobs.on = false, [...window.__jobs.seen.values()])');
    const per = (ph) => { const n = {}; for (const j of R.jobs) if (j.phase === ph) n[j.slot] = (n[j.slot] || 0) + 1; return n; };
    R.perSettle = { out: per('out'), back: per('back') };
    ok(`${name}: each settle makes the stand-in's meshes for the pane's view (dpr ${dpr})`, R.settles.every((x) => x.ok), R.settles);
    ok(`${name}: each settle starts at most one linking job a slot and two in all, none while the drag runs (dpr ${dpr})`,
      Object.values(R.perSettle).every((n) => Object.values(n).every((k) => k <= 1) && Object.values(n).reduce((a, k) => a + k, 0) <= 2)
        && R.jobs.every((j) => !/drag$/.test(j.phase)), R.jobs);
  } else if (zf !== 1) {
    const r = await ev(`(() => { const b = document.getElementById('canvasL').getBoundingClientRect();
      return [b.left + b.width / 2, b.top + b.height / 2]; })()`);
    const s0 = (await ev("__cmwPlaneMenu().view('L')")).s, t0 = Date.now();
    await ev(PAPER_ON);
    // (the wheel's zoom for a delta depends on the device pixel ratio: wheel again for what is left, up to 8 times)
    for (let i = 0; i < 8; i++) {
      const left = (await ev("__cmwPlaneMenu().view('L')")).s / (s0 / zf);
      if (Math.abs(left - 1) < 0.005) break;
      await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: r[0], y: r[1], deltaX: 0, deltaY: Math.log(left) / 0.0016 });
      await settled({ max: 20000, until: '!__cmwSteps().moving', only: true });
    }
    R.zoom = +(s0 / (await ev("__cmwPlaneMenu().view('L')")).s).toFixed(3);
    R.oldHash = await ev(KEEP('old'));
    const m = await settled({ max: 180000, until: MESHED, only: true });
    R.meshedMs = Date.now() - t0;
    await settled({ max: 10000, until: '!!window.__paper.seen.t1 && window.__paper.seen.t1.k === 3', only: true });
    R.paper = await ev('(window.__paper.on = false, { max: window.__paper.max, frames: window.__paper.frames, seen: window.__paper.seen })');
    ok(`${name}: no frame from the wheel until the zoomed view's meshes are made shows the pane's paper, outside ${TIP_R} px of w = 1 (dpr ${dpr})`,
      R.paper.frames > 0 && R.paper.max === 0, R.paper);
    R.meshes = await ev(MESHES);
    ok(`${name}: the stand-in's meshes are made for the zoomed view (dpr ${dpr})`, m.ok && Math.abs(R.zoom / zf - 1) < 0.01, R);
  } else {
    const m = await settled({ max: 30000, until: MESHED, only: true });
    R.meshes = await ev(MESHES);
    ok(`${name}: control: the stand-in's meshes are the pane's view's (dpr ${dpr})`, m.ok, R);
  }
  R.hash = await ev(KEEP('stand'));
  // (the mesh pump's slices since the page opened, and those over 6 ms: ms, the job's slice, the mesher's phase, the heap)
  R.pump = await ev('({ slices: __cmwSphere().stats.slices, long: (__cmwSphere().stats.long || []).slice() })');
  await ev('(GLR.holdLinks(false), 1)');
  await settled({ max: 120000, until: `${drawn} && ${AT_REST}` }); await settled({});
  R.tries = await ev(SETTLED);
  R.off = await ev(SHARE('stand'));
  if (zf !== 1 && zf !== 'pan') { R.oldOff = await ev(SHARE('old')); R.t2 = await ev(SHARE('t2')); }
  const bar = OFF_MAX[size][zf][dk];
  if (bar != null && JUDGED) {
    ok(`${name}: under ${+(100 * bar).toFixed(2)} % of the pane, outside ${TIP_R} px of w = 1, is more than ${OFF} levels off the linked frame (dpr ${dpr})`,
      R.tries > 0 && !!R.off && R.off.off < bar * R.off.n, R);
  } else if (bar != null) R.notJudged = `not judged here: the bar is llvmpipe's, the pane draws with ${DRAWN_BY}`;
  if (zf !== 1 && zf !== 'pan') {
    const wb = WEDGE_MAX[size][zf][dk], wRow = `${name}: no more than ${wb} px within ${EDGE_BAND} px of the pane's edges are more than ${OFF} levels off `
      + `the linked frame: no straight-edged wedge of a leaf left far from its chord (dpr ${dpr})`;
    if (JUDGED) ok(wRow, R.tries > 0 && !!R.off && R.off.edge <= wb, R.off);
    else noCheck.push(`${wRow}: the numbers are llvmpipe's, the pane draws with ${DRAWN_BY}`);
    // (t2: the first frame that draws the finer mesh's interim publication, or its last where it has none; t1: its last's)
    const t2Row = `${name}: the first frame with no leaf past 2 CSS px from its chord (t2) shows no wedge either, and the frame `
      + `at the pass's end is no farther off the linked frame than it (dpr ${dpr})`;
    if (JUDGED) ok(t2Row, !!R.t2 && !!R.off && R.t2.edge <= wb && R.t2.paper === 0 && R.off.off <= R.t2.off, { t2: R.t2, t1: R.off });
    else noCheck.push(`${t2Row}: the numbers are llvmpipe's, the pane draws with ${DRAWN_BY}`);
  }
  if (zf === 1 && size === 'desk') {
    R.swap = await ev(SWAP('stand'));
    const B = SWAP_MAX[dk], swapRow = `${name}: the sheets' boundary of the stand-in against the linked frame's, a ratchet (#3773, #3841): no more `
      + `of its pixels past ${SWAP_PX} px than ${B.past}, none past ${B.most} px (dpr ${dpr})`;
    if (JUDGED) ok(swapRow, R.tries > 0 && !!R.swap && R.swap.n > 0 && R.swap.past <= B.past && R.swap.most <= B.most, R.swap);
    else noCheck.push(`${swapRow}: the numbers are llvmpipe's, the pane draws with ${DRAWN_BY}`);
  }
  // (the finer meshes' pane passes in the frame read: the zoomed view's, the pan's last settle's, or at rest)
  const finals = (R.meshes || (R.settles && R.settles.length ? R.settles[R.settles.length - 1].meshes : R.rest) || []).filter((m) => m.fine && m.pane);
  R.pass = finals.map((m) => ({ slot: m.slot, work: m.pane.work, late: m.pane.late, cut: m.pane.cut, left: m.pane.left }));
  // (the interim publication, t2, and the end of the pass, t1: the job's ms from its start to each)
  R.mid = finals.map((m) => ({ slot: m.slot, mid: m.pane.mid, midWork: m.pane.midWork, work: m.pane.work, midMs: m.midMs, settleMs: m.settleMs }));
  const mw = MID_WORK[size][zf][dk], ww = T21_WORK[size][zf][dk], tb = ((T12_MAX[size] || {})[zf] || {})[dk] || T12_CAP;
  ok(`${name}: each finer mesh's pass is published once every leaf it has left lies within 2 CSS px of its chord, at most ${mw} `
    + `evaluations into it (t2), and again at its end (t1), at most ${ww} after t2 (dpr ${dpr})`,
  finals.length > 0 && finals.every((m) => m.pane.mid === 2 && m.pane.midWork <= mw && m.pane.work - m.pane.midWork <= ww), R.mid);
  // (T12_CAP and T12_MAX: the anchored pairs' quiet-host condition, info here: the pairs judge the head)
  R.t12 = { ms: finals.map((m) => (m.midMs != null ? m.settleMs - m.midMs : null)), max: tb, gross: T12_GROSS[size][zf][dk] };
  const grossRow = `${name}: the pass ends at most ${R.t12.gross} ms after its t2 publication, in this run (dpr ${dpr})`;
  const g = guardRead(go0);
  R.t12.loads = g.loads;
  if (JUDGED && g.quiet) ok(grossRow, R.t12.ms.length > 0 && R.t12.ms.every((x) => x != null && x <= R.t12.gross), R.t12);
  else {
    const why = JUDGED ? g.why : `the numbers are llvmpipe's, the pane draws with ${DRAWN_BY}`;
    noCheck.push(`${grossRow}: ${why}; it read ${JSON.stringify(R.t12.ms)} ms`);
  }
  // (the bound, sampled densely apart from the pass's own measure: the finer mesh kept after its pass, __cmwSmChords)
  R.chords = await ev(`typeof __cmwSmChords === 'function' ? __cmwSmChords('^__svAll\\\\|') : []`);
  const cb = CHORD_MAX[dk], ch = R.chords.map((x) => x.chords);
  ok(`${name}: after its pane pass, no leaf in the pane a boundary crosses lies farther than ${cb.crossed} device px from its chord, `
    + `and no other farther than ${cb.other}, sampled at 28 points a triangle (dpr ${dpr})`,
  ch.length > 0 && ch.every((c) => !!c && c.other.n > 0 && c.crossed.max <= cb.crossed && c.other.max <= cb.other), R.chords);
  ok(`${name}: each pane pass takes a leaf no boundary crosses only once no other leaf waits to be seen (dpr ${dpr})`,
    finals.length > 0 && finals.every((m) => m.pane.cut === 0), R.pass);
  R.shard = await ev(SHARD('stand'));
  const sbar = SHARD_MAX[size][zf][dk];
  if (sbar != null && JUDGED) {
    ok(`${name}: inside the discs |w -+ i| <= sqrt 2, outside ${TIP_R} px of w = 1, no more than ${sbar} px are more than ${OFF} levels off `
      + `the linked frame where it is smooth within ${SMOOTH} px: no other sheet shows through the front one (#3861) (dpr ${dpr})`,
    R.tries > 0 && !!R.shard && R.shard.n > 0 && R.shard.off <= sbar, R.shard);
  } else if (sbar != null) R.shardNotJudged = `not judged here: the bar is llvmpipe's, the pane draws with ${DRAWN_BY}`;
  for (const m of [...(R.meshes || []), ...(R.rest || [])]) if (m.fine) slices.push(m.maxSlice);
  pump.n += R.pump.slices; longs.push(...R.pump.long);
  if (zf === 1) {
    // (the linked frame against a page that never held its links: the same chain, the same view, at rest)
    R.linkedHash = await ev(FULL('linked'));
    await open();
    await ev('__cmwSteps({ go: __cmwSteps().planes.length - 1, now: true }), 1');
    await settled({ max: 180000, until: `${drawn} && ${AT_REST}` }); await settled({});
    await ev('(window.__zoom = {}, 1)');
    R.freshTries = await ev(SETTLED);
    R.freshHash = await ev(FULL('linked'));
    ok(`${name}: the linked frame is the one a page that never held its links draws, byte for byte (dpr ${dpr})`,
      R.tries > 0 && R.freshTries > 0 && R.linkedHash === R.freshHash, { linked: R.linkedHash, fresh: R.freshHash });
  }
  await ev('(window.__zoom = {}, 1)');
}
// (the pump's slices over 6 ms, pooled over the run, those with a collection in them told apart, and a job's first COLD
// slices apart)
const load1 = runLoad.sample();
runLoad.stop();
const gc = (x) => x.length >= 5 && x[3] - x[4] >= GC_MB, finer = (x) => /\+$/.test(x[5] || ''), cold = (x) => x[1] <= COLD;
const warm = longs.filter((x) => !gc(x) && finer(x) && !cold(x));
info.slices = { n: pump.n, long: longs.length, collections: longs.filter(gc).length, longestPlain: Math.max(0, ...warm.map((x) => x[0])),
  overCap: warm.filter((x) => x[0] > SLICE_CAP).length, coldPlain: Math.max(0, ...longs.filter((x) => !gc(x) && finer(x) && cold(x)).map((x) => x[0])),
  othersPlain: Math.max(0, ...longs.filter((x) => !gc(x) && !finer(x)).map((x) => x[0])), unread: longs.filter((x) => x.length < 5).length,
  finerLongest: Math.max(0, ...slices), load: [+load0.toFixed(2), +load1.toFixed(2)], loadMax: LOAD_MAX, precise: PRECISE };
return { pass: fails.length === 0, fails, info, noCheck };
