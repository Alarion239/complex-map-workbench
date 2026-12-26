// The steps view's linking stand-in draws the boundary between two sheets where the linked frame does (#3773):
// [z^5 + z, then Cayley], a still map with no inverse plan, at rest on its last plane with the chain's programs held
// linking (GLR.holdLinks), Everywhere, Phase, bare, as steps_standin_bare's scene, on the desk (1200 x 800) and the phone
// (390 x 844) at scales 90 and 360. Its finer mesh ends on its budget, and the leaves its expiry draws lie up to its
// devExpiry (32 px) from their chords, so where two sheets meet, the boundary the draw's key puts between them follows
// those chords: stair steps off the boundary the linked frame draws. Once drawn, its pane pass (SphereMesh's paneStart,
// with the window's key) refines the leaves a boundary crosses, and the mesh is drawn again.
// Each pixel of a stand-in frame of another colour than the linked frame's (sum |dRGB| > EDGE_D), outside TIP_R of the
// image of z = infinity (as steps_standin_bare), is counted by its distance to the nearest colour edge of the linked frame
// (device px), in BUCKETS. Rows, at each scale and size:
// - the finer frame before the pass is the one with no pass (__cmwSmPaneWork(0), a page of its own), pixel for pixel;
// - after the pass: no paper and no grey fill outside TIP_R (the far leaves' grey: the finer mesh draws its own
//   outside its view only, smFarClip);
// - the pass moves the boundary only toward the linked frame: at each bucket's bound from 1 px on, the pixels farther
//   than it are no more than before it (a pixel the pass brings nearer may land in a nearer bucket that then grows);
//   past 16 px, at most the outcome's away16 more (OUTCOMES: the pixels the pass sends there, #3888's ratchet);
// - no pop at link: the pixels the linked frame changes from the stand-in are no more after the pass than before it;
// - #3843's ratchets, by the linked frame's settled outcome (OUTCOMES): the pixels past 4 px from the linked frame's
//   boundary (far) and past 16 px (far16), and at scale 360 the pixels the linked frame changes by over POP_D in a
//   channel at link (pop). The linked frame settles one of several ways on the same stand-in, by its timing (#3843), so
//   each settled outcome, known by the linked frame's hash, has its own ratchets; a hash not among them is judged by
//   test/lib/standin_outcome.js's judge and listed in info.outcomes (with the rule that judged it, `by`): in a case of
//   one mode by the envelope of the outcomes (each value's largest); in a bimodal case (an outcome whose far is under
//   half the envelope's) by the outcome whose `off` the frame matches (off: the pixels of the stand-in before the pass
//   that differ from the linked frame, a feature of the linked frame alone), else by the lower mode's values. A case on
//   a renderer whose name does not say llvmpipe (the hashes are llvmpipe's) is judged by the envelope alone;
// - the pass's work (its refinement's evaluations; the publication's after it are its pubWork) is within its budget
//   (__cmwSmPaneWork): the pass reads it before each leaf with L_MAX to spare, the most one leaf's evaluations take (its
//   3 corners, and 1 for its refinement, its leafMax: 1 in every case); and on desk at scale 90 with a budget that binds,
//   SMALL_WORK, as well (a pass that reads the budget only after each leaf runs over it there). It holds no leaf for a
//   corner whose image was never evaluated (its pane.noImage), and once the links land no pass is left running;
// - cost: the coarse and finer meshes' first publications with the pass make the same work and nodes as the page with
//   no pass, so the pass adds nothing before them; their own ms to them (their jobs' slices, the publication's phases
//   among them), with the pass less without it, is info (info.cost: each case's and the run's median; the same work's ms
//   moves with the machine's load, from run to run by more than any bound could resolve);
// - over the run, pooled across its cases: no pass slice over twice SM_SLICE (SLICE_CAP) but #3883's keyed exception
//   (KEYED: a finer (+) job's pass slices in the mesher's phase 0 among the job's first slices, the known defect), and
//   at most 1 % of the pass's slices over SLICE_MS (with fewer than 100 slices, at most one; KEYED's counted), each slice
//   by the main thread's CPU time it took, min(dt, tdur) (passMeasure: dt its wall time, tdur the thread time of its task
//   in the page's trace), so the time the thread waits for a core is not charged to it. KEYED's slices have two rows of
//   their own, their regression ceiling (KEYED.ceiling) and at most KEYED.count of them over SLICE_CAP (its excepted
//   slices, each listed in info.slices.pooled.keyed.excepted: its CPU ms, job, phase, index among the job's slices and
//   among the pass's), so the defect cannot spread to more slices unseen. A run
//   with no pass slice, no task in its trace or a slice not matched to its task fails these rows. A wait off the CPU
//   inside a slice (a synchronous XHR's, for one) is not in tdur, and these rows pass it by design: the mesher does no
//   I/O, and its realistic form in the pass, a synchronous WebGL call, is the next row's. info.slices: each case's
//   longest pass slice by that measure (pass) and by wall time (wall) beside its other jobs' longest (wall time), its
//   slices over SLICE_MS ([dt, tdur, job, phase, index, index in the pass]), KEYED's number and longest, the median
//   tdur / dt, the WebGL calls, and the renderer main thread's run-queue wait over the pass (runQueue, from Linux's
//   schedstat); info.findings: a judged run's case whose pass slice's wall time is longer than its other jobs' longest
//   by over 2 ms;
// - no WebGL call is made inside a pass slice, over the run (__cmwSmPassGl), at any load;
// - the timing rows (the slices') are judged where the 1-min load is under ci/perf_busy.js's
//   defaultLoadMax at the run's start (waiting up to QUIET_MS for it, quietWait) and at every sample up to its end; else they are listed in
//   noCheck (ci/browser_no_check.js). Under 2 busy cores KEYED's slices reach 24.7 ms of CPU time, and the others 7.9
//   (their runs' largest + 2 SD 9.53 ms, 0.47 ms under SLICE_CAP): the cap and 1 % rows keep the guard with the
//   ceiling and count rows, which need it;
// - at every case: no drawn leaf a boundary crosses lies farther than half a CSS px from its chord, with the
//   publication's diagnostics on (__cmwSmDiag), a page of its own (info.tie: each mesh's tie leaves, and the share of
//   near ties among them, #3695's kind).
// - the sheets against the exact sheet key (#3842; test/lib/exact_key_ref.js and standin_sheets.js), on the settled
//   frame after the pass, in rings about w = 1 (RINGS: device px; past 160, every 4th pixel in x and y), a pixel whose
//   exact front float32 could change (amb) left out of every count:
//   - the raster of the finer meshes as published (__cmwSmData) shows the sheet the drawn frame's colour shows (its
//     hue table taken from the linked frame by its source readback, GLR._srcRead): at most AGREE pixels apart, so the
//     raster stands for the frame. Listed in noCheck where over 5 % of the judged pixels classify to no sheet, or with
//     no usable readback (#3901: at dpr 2 about half of the reads);
//   - the stand-in, by that raster, shows another sheet than the exact front on at most SHEETS pixels per ring (#3842's
//     ratchets);
//   - the linked frame, by its readback, on at most LINKED's per ring, by the readback's mode and the frame's outcome
//     (#3843, #3885), each ring listed in noCheck where over 5 % of its pixels classify to no sheet or have no readback
//     (#3901); a readback that never holds still across two animation frames is no usable readback;
//   - #3890's shard: in BOX, at desk scale 90 dpr 2, at most BOX.bar pixels on another sheet than the exact front;
//   - info.sheets: the counts, the ambiguous pixels and the stand-in's no worse than the linked frame's, ring by ring
//     (#3842's done-when).
// info: the buckets before and after, the pass's work and slices, the times of the frames.
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info, noCheck}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const CAYLEY = { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true };
const P5 = { type: 'poly', params: { co: '1, 0, 0, 0, 1, 0' }, on: true };
const TIP_R = 40, EDGE_D = 90, POP_D = 24, SLICE_MS = 6, SLICE_CAP = 10, L_MAX = 4, SMALL_WORK = 20000;
// (the 1-min load average under which the timing rows are judged, and the wait for it before the run: ci/perf_busy.js's)
const os = process.mainModule.require('os'), BUSY = process.mainModule.require(path.join(DIR, '..', '..', 'ci', 'perf_busy.js'));
const LOAD_MAX = BUSY.defaultLoadMax(os.cpus().length), QUIET_MS = 60000;
const load0 = (await BUSY.quietWait({ limit: LOAD_MAX, maxWaitMs: QUIET_MS, pollMs: 1000, sleep: (ms) => new Promise((r) => setTimeout(r, ms)), log: () => {} })).after;
// (OUTCOMES: #3843's ratchets (target 0, only lowered), by size, scale and device pixel ratio (below 2 takes 1's), then
// by the hash of the settled linked frame: far, far16, at scale 360 pop, and away16 (the pixels the pass sends past
// 16 px, #3888's; 0 where it is not given). From 6 runs at dpr 1 and 2 of the integration head 060dbb1ef, with #3861's
// pass, and 14 of its suites' runs with #3912's rows beside them, every frame read once the pane drew it (#3886;
// llvmpipe, 4 cores): each outcome's values the same in every run it settled (SD 0); the counts beside a case with
// several are its outcomes' runs of the 6; off: the pixels of the stand-in before the pass that differ from the linked frame,
// the same in every run of an outcome, which a bimodal case's outcomes must all give. An outcome these runs did not settle
// on is judged by standin_outcome.js's judge (below) and listed in info.outcomes)
const OUTCOMES = {
  desk: { 90: { 1: { 1197028941: { far: 3, far16: 0, off: 697 }, 1209849487: { far: 0, far16: 0, off: 197 } },   // 6 runs, 0 (1209849487: 1 of the 14)
    2: { 2142939052: { far: 5, far16: 0, off: 3597 }, 334025908: { far: 362, far16: 0, off: 5281 } } },   // 3 runs, 3; 334025908's off 5281: one run of 11 at this head, the first, with no other load
    360: { 1: { 3126803920: { far: 43, far16: 0, pop: 1643 } }, 2: { 4036127408: { far: 1206, far16: 0, pop: 6522 }, 271415666: { far: 1500, far16: 0, pop: 6865 } } } },   // 4 runs, 2
  phone: { 90: { 1: { 2890777883: { far: 25, far16: 3, off: 439 }, 2793629328: { far: 1, far16: 0, off: 159 } },   // 5 runs, 1
    2: { 3943590806: { far: 185, far16: 1, away16: 1, off: 2785 }, 3406624137: { far: 7, far16: 0, off: 1777 } } },   // 5 runs, 1; 3943590806's far16 1 and away16 1: the pixel the pass sends past 16 px (#3888), in all its runs
    360: { 1: { 3650704107: { far: 0, far16: 0, pop: 266 } }, 2: { 1239099687: { far: 0, far16: 0, pop: 604 } } } },
};
// (the sheets against the exact key, by size, scale and dpr (below 2 takes 1's), every frame read once the pane drew it
// (llvmpipe, 4 cores):
// - SHEETS: #3842's ratchets (target 0, only lowered), the stand-in's pixels the raster shows on another sheet than the
//   exact key's front, ring by ring (RINGS): the same in every run (SD 0), so each bar is its value; from 3 runs at the
//   pass that refines the leaves no boundary crosses to 1 CSS px (#3861), at or under the 6 runs' before it in every ring;
// - AGREE: the raster's pixels apart from the sheet the drawn frame's colour shows, max(L + 2 SD, 2 L) over the runs with
//   a usable readback, of 6 runs at #3861's pass (L their mean: 1 to 6 runs per case, the same value in each);
// - LINKED: the linked frame's pixels apart from the exact front, ring by ring, by the readback's mode and the linked
//   frame's outcome hash (#3843, #3885). The readback reads the same settled frame in one of two modes (#3901): low,
//   where its draws hold one of layer 1 (L 1: at desk s90 dpr 2 a draw of 49990 triangles), and high, where they hold
//   layer 2's alone; each mode's counts are the same in every run it reads (at desk s90 dpr 1, 100-160 px: 20 low, 176
//   high). Each bar is max(L + 2 SD, 2 L) over the runs of its mode, of 18 runs at #3861's pass (the mode of a run
//   before the draws were recorded taken from its counts); the high mode's rows name #3901. A run of a mode or hash a
//   case has no bars for is judged by the envelope of the case's bars, and listed in info.linkedModes)
const SHEETS = {
  desk: { 90: { 1: [78, 12, 22, 32, 13], 2: [100, 14, 20, 58, 42] }, 360: { 1: [350, 12, 36, 42, 7], 2: [1178, 148, 84, 82, 37] } },
  phone: { 90: { 1: [74, 14, 22, 32, 6], 2: [83, 12, 20, 60, 41] }, 360: { 1: [0, 0, 0, 0, 3], 2: [0, 0, 0, 0, 14] } },
};
const AGREE = { desk: { 90: { 1: 82, 2: 80 }, 360: { 1: 62, 2: 222 } }, phone: { 90: { 1: 62, 2: 24 }, 360: { 1: 18, 2: 74 } } };
const LINKED = {
  desk: { 90: { 1: { low: { 1197028941: [66, 18, 56, 40, 12], 1209849487: [66, 18, 56, 40, 12] }, high: { 1197028941: [62, 50, 160, 352, 78] } },
    2: { low: { 2142939052: [186, 52, 64, 116, 24] }, high: { 334025908: [178, 54, 148, 400, 376], 2142939052: [178, 54, 148, 400, 376] } } },
  360: { 1: { high: { 3126803920: [346, 174, 410, 156, 127] } }, 2: { high: { 271415666: [728, 330, 826, 1206, 585], 4036127408: [728, 330, 826, 1206, 585] } } } },
  phone: { 90: { 1: { low: { 2890777883: [142, 22, 30, 38, 4] }, high: { 2890777883: [142, 52, 118, 244, 40] } },
    2: { low: { 3943590806: [262, 54, 66, 102, 30], 3406624137: [262, 54, 66, 102, 30] }, high: { 3943590806: [268, 88, 182, 320, 250] } } },
  360: { 1: { low: { 3650704107: [0, 0, 0, 0, 8] } }, 2: { low: { 1239099687: [0, 0, 0, 0, 18] } } } },
};
// (#3890's shard: the box at desk, scale 90, dpr 2 where the finer stand-in showed a sheet the exact key puts behind,
// device px, inclusive; its pixels the raster shows on another sheet than the exact front, at most bar)
const BOX = { px: [893, 920, 562, 576], size: 'desk', s: 90, d: 2, bar: 0 };
const noCheck = [];
// (the outcome picker: which ratchets judge a frame, test/lib/standin_outcome.js; the envelope of a case's outcomes: each value's largest)
const OUT = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'standin_outcome.js'), 'utf8'));
const envelope = (T) => OUT.envelope(T);
// (the cases not judged by their own outcome: a hash not among their outcomes, judged by the envelope, the mode its off matches or the lower mode, or a renderer whose hashes are not llvmpipe's, judged by the envelope)
info.outcomes = { unknown: 0, list: [] };
info.linkedModes = [];
const drawn = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const ENTRIES = `__cmwSphere().entries.filter((e) => /^__sv(All|Ring)\\|/.test(e.slot) && e.key.includes('|link+|'))`;
// (each animation frame at rest on the last plane: the finer frame before its pass (fine0: the finer meshes alone,
// none passed yet) and after it (fine: each one passed to its end, past its interim publication, or never past its
// budget), their pixels and meshes. Each frame is read once the left pane has drawn those meshes: a draw of it ended
// (__cmwPaneStatus('L').t) after the last time a draw took each of them (__cmwSphere()'s usedT); the tick that first
// finds them published reads the frame drawn before them)
const SAMPLE = `(() => { const B = window.__tie = { t0: performance.now(), coarse: null, fine0: null, fine: null };
  // (a frame is copied canvas to canvas, and read after the links land: reading it here would allocate megabytes in the
  // frames the pass runs in, and their collection would land in its slices)
  const grab = () => { const c = document.getElementById('canvasL'), k = document.createElement('canvas'); k.width = c.width; k.height = c.height; k.getContext('2d').drawImage(c, 0, 0); return k; };
  const tick = () => { const q = __cmwSteps();
    if (!q.moving && q.carryPre > 0) {
      const es = __cmwSphere().entries.filter((e) => /^__sv(All|Ring)\\|/.test(e.slot)), coarse = es.filter((e) => e.key.includes('|link|')), fine = es.filter((e) => e.key.includes('|link+|'));
      const job = (e) => ({ slot: e.slot.split('|')[0], ms: e.ms, slices: e.slices, maxSlice: e.maxSlice, work: e.work, nodes: e.nodes });
      if (!B.coarse && coarse.length >= 2 && !fine.length) B.coarse = { t: performance.now() - B.t0, m: coarse.map(job) };
      const g = __cmwPaneStatus('L'), drawnAfter = !!g && fine.length > 0 && g.t > Math.max(...fine.map((e) => e.usedT));
      if (!B.fine0 && fine.length >= 2 && !coarse.length && !fine.some((e) => e.pane) && drawnAfter) { B.fine0 = { t: performance.now() - B.t0, view: fine[0].view, m: fine.map(job) }; B.px0 = grab(); }
      if (B.fine0 && !B.fine && fine.length >= 2 && (__cmwSmPaneWork() === 0 || fine.every((e) => (e.pane && e.pane.mid !== 1) || !e.partial)) && drawnAfter) { B.fine = { t: performance.now() - B.t0, m: fine.map((e) => ({ slot: e.slot.split('|')[0], pane: e.pane, paneSlices: e.paneSlices, filled: e.filled || 0 })) }; B.px1 = grab(); B.meshes = __cmwSmData(); }
    }
    if (!B.fine && performance.now() - B.t0 < 180000) requestAnimationFrame(tick); };
  requestAnimationFrame(tick); return 1; })()`;
// (the frames against the linked one: buckets, paper, the far leaves' grey, and the pixels the linked frame changes)
const MEASURE = `(() => { const B = window.__tie, c = document.getElementById('canvasL'), W = c.width, H = c.height, L = c.getContext('2d').getImageData(0, 0, W, H).data, v = B.fine0.view;
  const tx = W / 2 + (1 - v.cx) * v.s, ty = H / 2 + v.cy * v.s, N = W * H, r2 = Math.SQRT2;
  const tip = (p) => { const x = p % W, y = (p - x) / W; return Math.hypot(x + 0.5 - tx, y + 0.5 - ty) <= ${TIP_R}; };
  const dd = (a, i, b, j) => Math.abs(a[i] - b[j]) + Math.abs(a[i + 1] - b[j + 1]) + Math.abs(a[i + 2] - b[j + 2]);
  const D = new Float32Array(N).fill(1e9);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = y * W + x, i = 4 * p; if ((x + 1 < W && dd(L, i, L, i + 4) > ${EDGE_D}) || (y + 1 < H && dd(L, i, L, i + 4 * W) > ${EDGE_D})) D[p] = 0; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = y * W + x; let d = D[p]; if (x > 0) d = Math.min(d, D[p - 1] + 1); if (y > 0) { d = Math.min(d, D[p - W] + 1); if (x > 0) d = Math.min(d, D[p - W - 1] + r2); if (x + 1 < W) d = Math.min(d, D[p - W + 1] + r2); } D[p] = d; }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const p = y * W + x; let d = D[p]; if (x + 1 < W) d = Math.min(d, D[p + 1] + 1); if (y + 1 < H) { d = Math.min(d, D[p + W] + 1); if (x + 1 < W) d = Math.min(d, D[p + W + 1] + r2); if (x > 0) d = Math.min(d, D[p + W - 1] + r2); } D[p] = d; }
  const wl = getComputedStyle(document.documentElement).getPropertyValue('--well').trim(), wy = 0.2126 * parseInt(wl.slice(1, 3), 16) + 0.7152 * parseInt(wl.slice(3, 5), 16) + 0.0722 * parseInt(wl.slice(5, 7), 16);
  const of = (a) => { const b = [0, 0, 0, 0, 0, 0, 0]; let paper = 0, grey = 0, off = 0, pop = 0;
    for (let p = 0; p < N; p++) { if (tip(p)) continue; const i = 4 * p;
      if (Math.max(Math.abs(a[i] - L[i]), Math.abs(a[i + 1] - L[i + 1]), Math.abs(a[i + 2] - L[i + 2])) > ${POP_D}) pop++;
      if (a[i] >= 249 && a[i + 1] >= 250 && a[i + 2] >= 250) paper++;
      if (Math.abs(a[i] - wy) <= 2 && Math.abs(a[i + 1] - wy) <= 2 && Math.abs(a[i + 2] - wy) <= 2) grey++;
      if (dd(a, i, L, i) <= ${EDGE_D}) continue; off++; const d = D[p]; b[d <= 0.5 ? 0 : d <= 1 ? 1 : d <= 2 ? 2 : d <= 4 ? 3 : d <= 8 ? 4 : d <= 16 ? 5 : 6]++; }
    return { b, paper, grey, off, pop }; };
  const hash = (d) => { let h = 0; for (let i = 0; i < d.length; i++) h = (h * 31 + d[i]) >>> 0; return h; };
  const px = (k) => k.getContext('2d').getImageData(0, 0, W, H).data, p0 = px(B.px0), p1 = px(B.px1);
  return { W, H, dpr: devicePixelRatio, before: of(p0), after: of(p1), hash0: hash(p0), hash1: hash(p1), hashL: hash(L) }; })()`;

// (one scene's page; a page whose sampler sees no frame in its wait is loaded once more (#3808's miss))
async function scene(w, h, mobile, s, setup, measured) {
  const r = await scene1(w, h, mobile, s, setup, measured);
  return r.M ? r : scene1(w, h, mobile, s, setup, measured);
}
async function scene1(w, h, mobile, s, setup, measured) {
  await view(w, h, false, mobile);
  await loadView('steps', 'standintie' + Date.now(), { alpha: 1, shapes: [], steps: [P5, CAYLEY], srcView: { cx: 0, cy: 0, s }, homAll: true }, { lang: 'en' });
  await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  await ev(`__cmwSet('alpha', 1), __cmwSet('paths', false), __cmwSet('dc', 'phase'), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }), 1`); await settled({});
  await ev('__cmwSteps({ T: 0 }), 1'); await settled({});
  await settled({ max: 180000, until: `!__cmwSteps().moving && ${drawn}` });
  await ev(setup);
  await ev('(GLR.holdLinks(true), 1)');
  await ev(SAMPLE);
  const stop = measured ? await passMeasure() : null;
  await ev('__cmwSteps({ go: __cmwSteps().planes.length - 1, now: true }), 1');
  await settled({ max: 200000, until: '!!window.__tie.fine || performance.now() - window.__tie.t0 > 180000', only: true });
  const B = await ev('({ coarse: window.__tie.coarse, fine0: window.__tie.fine0, fine: window.__tie.fine })');
  const PM = stop ? await stop() : null;
  await ev('(GLR.holdLinks(false), 1)');
  await settled({ max: 120000, until: drawn }); await settled({});
  const M = B.fine0 && B.fine ? await ev(MEASURE) : null;
  const long = await ev('(__cmwSphere().stats.long || []).slice(-20)');
  const left = await ev(`__cmwSphere().jobs.filter((j) => /^__sv(All|Ring)\\|/.test(j.slot) && j.key.includes('|link+|')).length`);
  return { B, M, left, long, PM };
}
// (a pass's measure, from the glide to the last plane until the finer frame after the pass is read: the page's trace, the
// renderer main threads' run-queue wait, and the WebGL calls made inside pass slices (__cmwSmPassGl). The pump marks each
// pass slice (performance.mark, named by the slice's wall time dt), and each mark is matched to the task that ran it, the
// trace's RunTask on the mark's thread that holds the whole slice (from dt before the mark, TRACE_TOL ms of the clocks'
// rounding beside it); its tdur is the thread's CPU time over the task, the slice and the pump's bookkeeping around it, so
// min(dt, tdur) bounds the slice's own CPU time from above. A mark with no such task is unmatched)
const TRACE_TOL = 0.3;
// (#3883's keyed exception to the cap row: the pass slices of a finer job (+: __svRing+, __svAll+), in the mesher's
// phase 0 at the slice's start, among the job's first `first` slices (its index among all its slices, from 1): a finer
// job's early refinement slices run past the cap. From 56 runs at no added load with the trace on (28 at each dpr; 12
// of them recorded only the slices over SLICE_MS): first, the largest index a slice over the cap reached (10.7 ms of CPU
// time at 358 and 11 at 338, __svAll+, desk, scale 90; 15 at 85 and 15.8 at 213, __svRing+, desk, scale 360); a finer
// job's pass slices end in phase 0 past it (to 448), so it bounds the key. ceiling, a regression ceiling (the cap of
// SLICE_CAP stays the target): each run's longest KEYED slice (in the 12, a run with none over SLICE_MS taken as min(6,
// its longest)), largest 15.8 + 2 SD (2.52) = 20.8, rounded down to 5. count: the excepted slices over a run, 0 in 52
// runs and 1 in 4, max(L + 2 SD, 2 L) = max(1.52, 2), rounded up. The PR that fixes the mesher removes KEYED, and the cap
// row is then the plain cap)
const KEYED = { job: '+', phase: 0, first: 358, ceiling: 20, count: 2 };
const keyed = (x) => x.job.endsWith(KEYED.job) && x.phase === KEYED.phase && x.i <= KEYED.first;
const runQueue = () => {
  // (each renderer process's main thread: [CPU ns, run-queue wait ns, time slices], /proc/<pid>/task/<pid>/schedstat; {}
  // where /proc has none)
  const o = {};
  try {
    for (const p of fs.readdirSync('/proc')) if (/^\d+$/.test(p)) try {
      if (fs.readFileSync(`/proc/${p}/cmdline`, 'utf8').includes('--type=renderer')) o[p] = fs.readFileSync(`/proc/${p}/task/${p}/schedstat`, 'utf8').trim().split(/\s+/).map(Number);
    } catch (e) { /* (a process gone between the listing and the read) */ }
  } catch (e) { /* (no /proc) */ }
  return o;
};
async function passMeasure() {
  const rq0 = runQueue(), t0 = Date.now();
  await ev('__cmwSmPassGl(true), 1');
  const end = await browserTrace(['toplevel', 'disabled-by-default-devtools.timeline', 'blink.user_timing']);
  return async () => {
    const evs = await end(), rq1 = runQueue(), wallMs = Date.now() - t0, gl = await ev('__cmwSmPassGl(false)');
    const marks = evs.filter((e) => /^cmwPassSlice /.test(e.name)), tasks = evs.filter((e) => e.name === 'RunTask' && e.ph === 'X');
    const sl = marks.map((m) => {
      const [, ms, job, ph, i, p] = m.name.split(' '), dt = +ms, at = m.ts / 1000, id = { job, phase: +ph, i: +i, p: +p };
      const k = tasks.filter((t) => t.pid === m.pid && t.tid === m.tid && t.ts / 1000 <= at - dt + TRACE_TOL && at <= (t.ts + t.dur) / 1000 && t.tdur != null)
        .sort((a, b) => a.dur - b.dur)[0];
      return k ? { dt, tdur: k.tdur / 1000, m: Math.min(dt, k.tdur / 1000), ...id } : { dt, tdur: null, m: null, ...id };
    });
    // (the run-queue wait of the main thread whose marks these are, else of the renderer the trace saw most tasks of)
    const by = {};
    for (const t of tasks) by[t.pid] = (by[t.pid] || 0) + 1;
    const pid = marks.length ? marks[0].pid : +(Object.entries(by).sort((a, b) => b[1] - a[1])[0] || [])[0];
    const q0 = rq0[pid], q1 = rq1[pid];
    const rq = q0 && q1 ? { pid, wallMs, cpuMs: Math.round((q1[0] - q0[0]) / 1e6), waitMs: Math.round((q1[1] - q0[1]) / 1e6) } : { pid, wallMs, cpuMs: null, waitMs: null };
    return { sl, tasks: tasks.length, rq, gl };
  };
}

// (the sheets each frame shows against the exact sheet key, #3842: test/lib/exact_key_ref.js and standin_sheets.js)
// (exact_key_ref.js: preKeyS's constants from the shader's source; its key runs in the page, with the page's Inverse)
const XKR = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'exact_key_ref.js'), 'utf8'))({ glsl: fs.readFileSync(path.join(DIR, '..', '..', 'src', 'gl', '01-state-glsl-2d.js'), 'utf8'), Inverse: null });
const SSH = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'standin_sheets.js'), 'utf8'));
const RINGS = [40, 60, 100, 160, Infinity], RING_NAMES = ['within 40 px', '40-60 px', '60-100 px', '100-160 px', 'past 160 px (every 4th pixel in x and y)'];
// (on the "on" page once its links have landed: the linked frame kept, the carried draws' source readback taken on a redraw
// (until it has every draw, at the canvas's own size; #3901: at dpr 2 about half of its reads are unusable, and the rows
// that need it go to noCheck where too few of its pixels classify), and the analysis of the settled frame after the pass)
// (a redraw's readback taken: the steps view at rest with a readback (f, emptied before the redraw) of at least one draw,
// then at rest itself: its signature (a sample of f and the number of draws) the same across two animation frames, as
// steps_polar_behind takes its own; at most READ_FRAMES tries): 'still', 'moving' (never held still) or 'none' (no carried
// draw reached it in 20 s)
const READ_SIG = '(() => { const s = GLR._srcRead; if (!s.f) return null; let h = 0; for (let i = 0; i < s.f.length; i += 97) h = (h * 31 + (s.f[i] * 1e6 | 0)) | 0; return h + ":" + s.draws.length; })()';
const READ_FRAMES = 30;
const readback = async () => {
  if (!(await settled({ max: 20000, until: '!!GLR._srcRead.f && (GLR._srcRead.draws || []).length > 0 && !__cmwSteps().moving' })).ok) return 'none';
  for (let i = 0; i < READ_FRAMES; i++) {
    const a = await ev(READ_SIG);
    await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))');
    if (a && a === (await ev(READ_SIG))) return 'still';
  }
  return 'moving';
};
async function sheets() {
  await ev("window.__tie.pxL = (() => { const c = document.getElementById('canvasL'), k = document.createElement('canvas'); k.width = c.width; k.height = c.height; k.getContext('2d').drawImage(c, 0, 0); return k; })(), 1");
  let sr = null;
  for (let tries = 0; tries < 6; tries++) {
    await ev('GLR._srcRead = { on: true, clear: true, miss: 0 }; __cmwSteps({ fixPx: null }); 1'); await readback();
    await ev('GLR._srcRead.miss = 0; GLR._srcRead.clear = true; GLR._srcRead.f = null; __cmwSteps({ fixPx: null }); 1');
    const still = await readback();
    sr = await ev("(() => { const s = GLR._srcRead, c = document.getElementById('canvasL'); return { miss: s.miss, has: !!s.f, draws: (s.draws || []).length, ids: (s.draws || []).map((d) => [d.L, d.behind, d.n, d.key ? 1 : 0, (d.progs || []).join('+')].join(':')), W: s.W, H: s.H, cw: c.width, ch: c.height, ok: !!s.f && s.W >= c.width && s.H >= c.height }; })()");
    sr.still = still; sr.ok = sr.ok && still === 'still';
    if (sr.ok && !sr.miss && sr.draws) break;
  }
  await ev(XKR.SCRIPT); await ev(SSH.SCRIPT);
  const out = await ev(`(() => { const B = window.__tie, px = (k) => k.getContext('2d').getImageData(0, 0, k.width, k.height).data, s = GLR._srcRead, Kv = __cmwSvKey();
    const K = { win: Kv.win, R: Kv.R, rs: Kv.rs, sing: Kv.sing || [], per: Kv.per };
    const F = { poly: [1, 0, 0, 0, 1, 0], mobius: { a: [1, 0], b: [0, -1], c: [1, 0], d: [0, 1] } };
    return window.__ssh.analyze({ S: px(B.px1), L: px(B.pxL), W: B.px1.width, H: B.px1.height, view: B.fine0.view, F, K, meshes: B.meshes || [], sr: ${sr && sr.ok && !sr.miss && sr.draws ? 's' : 'null'}, rings: [40, 60, 100, 160, Infinity], step: 4, box: ${JSON.stringify(BOX.px)} }); })()`);
  // (the frames' copies and the readback let go, so that their collection lands before the next case's pass)
  await ev('GLR._srcRead = null; Object.assign(window.__tie, { px0: null, px1: null, pxL: null, meshes: null }); 1');
  return Object.assign(out, { readback: sr });
}
const DRAWN_BY = { v: undefined };
// (the pass's slices over the run: number, over SLICE_MS, longest)
const SL = { n: 0, over6: 0, max: 0, marks: 0, unmatched: 0, tasks: 0, wall: { over6: 0, max: 0 }, keyed: { n: 0, max: 0, excepted: [] } }, GL = {}, COST = [];
info.slices = {}; info.findings = [];
const sum = (m, k) => (m || []).reduce((a, e) => a + (e[k] || 0), 0);
for (const [size, w, h, mobile] of [['desk', 1200, 800, false], ['phone', 390, 844, true]]) for (const s of [90, 360]) {
  const name = `${size}, scale ${s}`;
  const off = await scene(w, h, mobile, s, '__cmwSmPaneWork(0), __cmwSmDiag(false), 1');
  const on = await scene(w, h, mobile, s, `__cmwSmPaneWork(null), __cmwSmDiag(false), 1`, true);
  const SH = on.M ? await sheets() : null;
  if (DRAWN_BY.v === undefined) DRAWN_BY.v = info.drawnBy = await ev("(() => { try { const g = GLR.gl, x = g && g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : null; } catch (e) { return null; } })()");
  const work = await ev('__cmwSmPaneWork()'), dpr = await ev('devicePixelRatio'), d = dpr < 2 ? 1 : 2;
  const I = info[name] = { dpr, budget: work, off: off.M && { b: off.M.before.b, hash: off.M.hash0, t: off.B.fine0.t }, linked: on.M && on.M.hashL, noop: on.M && on.M.hash1 === on.M.hash0, before: on.M && on.M.before, after: on.M && on.M.after, fine: on.B.fine, t0: on.B.fine0 && on.B.fine0.t, left: on.left, long: on.long };
  if (!ok(`${name}: the finer stand-in is drawn before and after its pass (dpr ${dpr})`, !!on.M && !!off.M, { on: on.B, off: off.B })) continue;
  const A = on.M.after, P = on.M.before;
  ok(`${name}: the finer frame before the pass is the one with no pass, pixel for pixel`, on.M.hash0 === off.M.hash0, [on.M.hash0, off.M.hash0]);
  ok(`${name}: after the pass no paper and no grey fill outside ${TIP_R} px of w = 1`, A.paper === 0 && A.grey === 0, A);
  ok(`${name}: no pop at link: the linked frame changes no more pixels from the stand-in after the pass than before it`, A.off <= P.off, { before: P.off, after: A.off });
  // (#3843's ratchets: the settled outcome's, known by the linked frame's hash, or the rule of test/lib/standin_outcome.js's judge for a hash not among them)
  const T = OUTCOMES[size][s][d], hashed = !DRAWN_BY.v || /llvmpipe/i.test(DRAWN_BY.v);
  const got = { far: A.b[4] + A.b[5] + A.b[6], far16: A.b[6], pop: A.pop }, J = OUT.judge(T, on.M.hashL, P.off, hashed), R = J.R;
  const by = { linked: on.M.hashL, off: P.off, by: J.by, got, ratchet: R };
  I.outcome = by;
  if (J.by !== 'its outcome') { info.outcomes.unknown++; info.outcomes.list.push({ case: name, dpr, linked: on.M.hashL, off: P.off, by: J.by, ...got, renderer: hashed ? undefined : DRAWN_BY.v }); }
  ok(`${name}: at most ${R.far} pixels lie farther than 4 px from the linked frame's boundary (#3843's ratchet, by the linked frame's outcome)`, got.far <= R.far, by);
  ok(`${name}: at most ${R.far16} pixels lie farther than 16 px from the linked frame's boundary (#3843's ratchet, by the linked frame's outcome)`, got.far16 <= R.far16, by);
  if (R.pop !== undefined) ok(`${name}: the linked frame changes at most ${R.pop} pixels by over ${POP_D} in a channel at link (#3843's ratchet, by the linked frame's outcome)`, got.pop <= R.pop, by);
  // (the pass moves the boundary only toward the linked frame's: past each bucket's bound from 1 px on, no more pixels
  // after it; past 16 px, at most the outcome's away16 more, #3888's ratchet)
  const tail = (b, i) => b.slice(i).reduce((x, y) => x + y, 0), away = R.away16 || 0;
  ok(`${name}: the pass moves the boundary only toward the linked frame's: past each bucket's bound from 1 px on, no more pixels after it (past 16 px, at most ${away} more: #3888's ratchet, #3843 beside it)`,
    [2, 3, 4, 5].every((i) => tail(A.b, i) <= tail(P.b, i)) && tail(A.b, 6) - tail(P.b, 6) <= away, { before: P.b, after: A.b, away16: away, ...by });
  // (the sheets against the exact key, #3842: the stand-in's by the raster of its meshes, which a judged row ties to the
  // drawn frame; the linked frame's by its readback, keyed by its outcome; ambiguous pixels apart, in info)
  if (SH) {
    I.sheets = SH;
    const per = (a) => RING_NAMES.map((r, i) => `${r} ${a[i]}`).join(', ');
    const AG = AGREE[size] && AGREE[size][s] && AGREE[size][s][d], ST = SHEETS[size] && SHEETS[size][s] && SHEETS[size][s][d];
    // (LINKED's bars: by the readback's mode (low: a draw of layer 1 among its draws), then the linked frame's hash; a mode
    // or hash the case has none for, the envelope of all its bars, listed)
    const mode = SH.readback && SH.readback.ids && SH.readback.ids.some((x) => x.startsWith('1:')) ? 'low' : 'high';
    const LC = LINKED[size] && LINKED[size][s] && LINKED[size][s][d], LM = LC && hashed && LC[mode] && LC[mode][on.M.hashL];
    const LR = LC ? LM || envelope(Object.assign({}, ...Object.entries(LC).map(([m, h]) => Object.fromEntries(Object.entries(h).map(([k, v]) => [m + k, v]))))) : null;
    if (SH.linkedWrong) { I.sheets.mode = mode; if (LC && !LM) info.linkedModes.push({ case: name, dpr, mode, linked: on.M.hashL, linkedWrong: SH.linkedWrong }); }
    if (SH.disagree) {
      const judged = SH.n.reduce((a, x, i) => a + x - SH.amb[i], 0), uncl = SH.uncl.reduce((a, x) => a + x, 0), dis = SH.disagree.reduce((a, x) => a + x, 0);
      const row = `${name}: the raster of the stand-in's meshes shows the sheet its drawn frame shows: at most ${AG} pixels apart (dpr ${dpr})`;
      if (AG === undefined) I.sheets.agreeInfo = dis;
      else if (uncl > 0.05 * judged) noCheck.push(`${row} (#3901: ${uncl} of ${judged} pixels unclassified, over 5 %)`);
      else ok(row, dis <= AG, { disagree: SH.disagree, uncl: SH.uncl });
    } else if (AG !== undefined) noCheck.push(`${name}: the raster of the stand-in's meshes shows the sheet its drawn frame shows (dpr ${dpr}) (#3901: no usable source readback)`);
    // (no carried draw reached the readback within 20 s of a redraw: the redraw drew nothing carried, no #3901 read)
    ok(`${name}: a carried draw reaches the source readback within 20 s of a redraw (dpr ${dpr})`, SH.readback.still !== 'none', SH.readback);
    const offPane = SH.n[0] === 0 ? ' (w = 1 lies off the pane: its nearer rings hold no pixel)' : '';
    if (ST) ok(`${name}: the stand-in shows the exact key's front sheet but at most ${per(ST)} pixels (#3842's ratchet; dpr ${dpr})${offPane}`, SH.standWrong.every((x, i) => x <= ST[i]), { standWrong: SH.standWrong, ratchet: ST, amb: SH.amb });
    if (size === BOX.size && s === BOX.s && d === BOX.d) ok(`${name}: #3890's shard box (x ${BOX.px[0]}-${BOX.px[1]}, y ${BOX.px[2]}-${BOX.px[3]}) shows the exact key's front sheet but at most ${BOX.bar} of its pixels`, SH.box.standWrong <= BOX.bar, SH.box);
    if (LR && SH.linkedWrong) RINGS.forEach((_, i) => {
      const off = SH.uncl[i] + SH.linkedOff[i], m = SH.n[i] - SH.amb[i];
      const row = `${name}: the linked frame shows the exact key's front sheet but at most ${LR[i]} pixels ${RING_NAMES[i]} (#3843's and #3885's ratchet, by the readback's ${mode} mode${mode === 'high' ? ' (#3901)' : ''} and the linked frame's outcome; dpr ${dpr})`;
      if (m > 0 && off > 0.05 * m) noCheck.push(`${row} (#3901: ${off} of ${m} pixels unclassified or off the readback, over 5 %)`);
      else ok(row, SH.linkedWrong[i] <= LR[i], { linkedWrong: SH.linkedWrong[i], ratchet: LR[i], linked: on.M.hashL, mode, draws: SH.readback.ids });
    });
    // (#3842's done-when, info: the stand-in no worse than the linked frame, ring by ring)
    if (SH.linkedWrong) I.sheets.doneWhen = RINGS.map((_, i) => SH.standWrong[i] <= SH.linkedWrong[i]);
  }
  const wk = on.B.fine.m.map((m) => (m.pane ? m.pane.work : 0));
  I.pass = on.B.fine.m.map((m) => m.pane && { work: m.pane.work, over: m.pane.work - work, leafMax: m.pane.leafMax, pubWork: m.pane.pubWork,
    late: m.pane.late, left: m.pane.left });
  ok(`${name}: the pass's work is within its budget (${work}), read before each leaf with ${L_MAX} to spare`, wk.every((x) => x <= work), I.pass);
  const noImage = on.B.fine.m.reduce((a, m) => a + (m.pane ? m.pane.noImage : 0), 0);
  ok(`${name}: the pass holds no leaf for a corner whose image was never evaluated`, noImage === 0, noImage);
  // (cost: CPU to the first publications, with the pass and without, the same page's; wall times beside them)
  const cost = { coarse: [sum(on.B.coarse && on.B.coarse.m, 'ms'), sum(off.B.coarse && off.B.coarse.m, 'ms')], finer: [sum(on.B.fine0.m, 'ms'), sum(off.B.fine0.m, 'ms')],
    slices: { coarse: [sum(on.B.coarse && on.B.coarse.m, 'slices'), sum(off.B.coarse && off.B.coarse.m, 'slices')], finer: [sum(on.B.fine0.m, 'slices'), sum(off.B.fine0.m, 'slices')] },
    wall: { coarse: [on.B.coarse && on.B.coarse.t, off.B.coarse && off.B.coarse.t], finer: [on.B.fine0.t, off.B.fine0.t] } };
  I.cost = cost;
  const made = (B) => B.coarse && [...B.coarse.m, ...B.fine0.m].map((e) => `${e.slot} ${e.work} ${e.nodes}`).join(', ');
  ok(`${name}: the coarse and finer meshes' first publications make the same work and nodes as the page with no pass`, !!on.B.coarse && made(on.B) === made(off.B), [made(on.B), made(off.B)]);
  if (on.B.coarse && off.B.coarse) COST.push(cost.coarse[0] - cost.coarse[1], cost.finer[0] - cost.finer[1]);
  const ps = on.B.fine.m.map((m) => m.paneSlices).filter(Boolean);
  // (the pass's slices by their measure, min(dt, tdur), from the trace's marks; the page's own count of them and its wall
  // times beside it. A slice the page counted with no mark in the trace is unmatched as well)
  const PM = on.PM, sl = PM ? PM.sl : [], mm = sl.filter((x) => x.m !== null).map((x) => x.m), nPass = sum(ps, 'n');
  const unmatched = sl.length - mm.length + Math.max(0, nPass - sl.length);
  SL.n += nPass; SL.marks += sl.length; SL.unmatched += unmatched; SL.tasks += PM ? PM.tasks : 0;
  // (the cap row's slices, all but KEYED's; KEYED's beside them, each over the cap listed: its excepted slices)
  const kx = sl.filter((x) => x.m !== null && keyed(x)), km = kx.map((x) => x.m);
  SL.over6 += mm.filter((x) => x > SLICE_MS).length; SL.max = Math.max(SL.max, ...sl.filter((x) => x.m !== null && !keyed(x)).map((x) => x.m));
  SL.keyed.n += km.length; SL.keyed.max = Math.max(SL.keyed.max, ...km);
  for (const x of kx) if (x.m > SLICE_CAP) SL.keyed.excepted.push({ case: name, ms: +x.m.toFixed(1), job: x.job, phase: x.phase, index: x.i, passIndex: x.p });
  SL.wall.over6 += sum(ps, 'over6'); SL.wall.max = Math.max(SL.wall.max, ...ps.map((q) => q.max));
  if (PM) for (const [k, v] of Object.entries(PM.gl)) GL[k] = (GL[k] || 0) + v;
  const others = Math.max(...(on.B.coarse ? on.B.coarse.m : []).map((e) => e.maxSlice || 0), ...on.B.fine0.m.map((e) => e.maxSlice || 0), 0);
  const ratio = sl.filter((x) => x.tdur !== null).map((x) => x.tdur / x.dt).sort((a, b) => a - b);
  info.slices[name] = { pass: +Math.max(0, ...mm).toFixed(1), wall: Math.max(0, ...ps.map((q) => q.max)), others, n: nPass, over6: mm.filter((x) => x > SLICE_MS).length, wallOver6: sum(ps, 'over6'),
    marks: sl.length, unmatched, tdurPerWall: ratio.length ? +ratio[ratio.length >> 1].toFixed(2) : null, runQueue: PM && PM.rq, gl: PM && PM.gl,
    keyed: { n: km.length, max: +Math.max(0, ...km).toFixed(1) },
    long: sl.filter((x) => x.dt > SLICE_MS).map((x) => [+x.dt.toFixed(1), x.tdur === null ? null : +x.tdur.toFixed(1), x.job, x.phase, x.i, x.p]) };
  ok(`${name}: once the links land no pass is left running`, on.left === 0, on.left);
  // (the publication's diagnostics, a page of their own: each mesh's tie leaves (n, over, max, near), and the share of
  // near ties among them, #3695's kind, info only)
  const diag = await scene(w, h, mobile, s, '__cmwSmPaneWork(null), __cmwSmDiag(true), 1');
  await ev('__cmwSmDiag(false), 1');
  const ties = diag.B.fine ? diag.B.fine.m.map((m) => m.pane && m.pane.tie).filter(Boolean) : null;
  const n = ties && sum(ties, 'n'), over = ties && sum(ties, 'over'), near = ties && sum(ties, 'near');
  I.tie = ties && { meshes: ties, n, over, near, nearShare: n ? +(near / n).toFixed(4) : 0 };
  ok(`${name}: no drawn leaf a boundary crosses lies farther than half a CSS px from its chord`, over === 0, I.tie);
}
// (a budget that binds: desk at scale 90 with SMALL_WORK, the pass's work and its overshoot)
{
  const small = await scene(1200, 800, false, 90, `__cmwSmPaneWork(${SMALL_WORK}), __cmwSmDiag(false), 1`);
  const ps = small.B.fine
    ? small.B.fine.m.map((m) => m.pane && { work: m.pane.work, over: m.pane.work - SMALL_WORK, leafMax: m.pane.leafMax, left: m.pane.left }) : null;
  info.smallBudget = ps;
  ok(`desk, scale 90, a budget of ${SMALL_WORK}: the pass's work is within it, read before each leaf with ${L_MAX} to spare`,
    !!ps && ps.some((x) => x && x.left > 0) && ps.every((x) => !x || (x.work <= SMALL_WORK && x.leafMax + 3 <= L_MAX)), ps);
}
// (the rows judged only where the 1-min load is under LOAD_MAX (ci/perf_busy.js's defaultLoadMax) at the run's start and
// at every sample up to its end; else listed in noCheck)
const load1 = BUSY.sectionLoad(), judged = load0 < LOAD_MAX && load1 < LOAD_MAX;
const loadNote = `(load ${load0.toFixed(2)} and ${load1.toFixed(2)}, judged under ${LOAD_MAX})`;
const med = COST.length ? [...COST].sort((a, b) => a - b)[COST.length >> 1] : null;
info.cost = { median: med === null ? null : +med.toFixed(1), d: COST.map((x) => +x.toFixed(1)) };
// (the slices, pooled over the run's cases, by their measure, min(dt, tdur); their wall times in pooled.wall. A sample
// with no pass slice, no task in the trace or a slice not matched to its task fails both rows)
Object.assign(info.slices, { pooled: { ...SL, max: +SL.max.toFixed(1), wall: { ...SL.wall, max: +SL.wall.max.toFixed(1) }, keyed: { ...SL.keyed, max: +SL.keyed.max.toFixed(1) } }, load: [+load0.toFixed(2), +load1.toFixed(2)], loadMax: LOAD_MAX, judged });
const sample = SL.n > 0 && SL.tasks > 0 && SL.unmatched === 0;
const capRow = `no pass slice over ${SLICE_CAP} ms (twice SM_SLICE) of the main thread's CPU time, min(wall, its task's thread time), over the run, but #3883's (KEYED: a finer (${KEYED.job}) job's, phase ${KEYED.phase}, among the job's first ${KEYED.first} slices)`;
const ceilRow = `#3883's slices (KEYED) within their regression ceiling, ${KEYED.ceiling} ms of the main thread's CPU time, min(wall, its task's thread time), over the run`;
const countRow = `at most ${KEYED.count} of #3883's slices (KEYED) over ${SLICE_CAP} ms of the main thread's CPU time, min(wall, its task's thread time), over the run`;
if (judged) {
  ok(capRow, sample && SL.max <= SLICE_CAP, info.slices.pooled);
  ok(ceilRow, sample && SL.keyed.max <= KEYED.ceiling, info.slices.pooled.keyed);
  ok(countRow, sample && SL.keyed.excepted.length <= KEYED.count, info.slices.pooled.keyed);
  for (const [k, v] of Object.entries(info.slices)) if (v && v.wall !== undefined && v.wall > v.others + 2) info.findings.push(`${k}: the pass's longest slice, ${v.wall} ms of wall time, is over 2 ms longer than its other jobs' longest, ${v.others} ms`);
} else noCheck.push(`${capRow} ${loadNote}`, `${ceilRow} ${loadNote}`, `${countRow} ${loadNote}`);
const shareRow = `at most 1 % of the pass's slices over ${SLICE_MS} ms of the main thread's CPU time, min(wall, its task's thread time), over the run (with fewer than 100, at most one)`;
if (judged) ok(shareRow, sample && SL.over6 <= (SL.n < 100 ? 1 : 0.01 * SL.n), info.slices.pooled);
else noCheck.push(`${shareRow} ${loadNote}`);
// (the off-CPU wait a thread's time cannot see, a synchronous WebGL call inside the pass, by count: judged at any load)
info.slices.gl = GL;
ok('no WebGL call inside a pass slice, over the run (__cmwSmPassGl)', SL.n > 0 && Object.keys(GL).length === 0, { calls: GL, slices: SL.n });
return { pass: fails.length === 0, fails, info, noCheck };
