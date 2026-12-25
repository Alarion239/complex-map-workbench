// The pre-mapped rest frame shows the inverse pass's front sheet (#3497): z³ then cos, colour from z, Everywhere, plane z
// at s 80, plane 2 at rest forced forward (__cmwForceForward(['__svAll'])). The whole plane's SphereMesh (__svAll) ends on
// its budget short of the sheet key of the front sheet behind the arc's tip, and its deeper mesh (02-sm-deep.js: the
// export's budget, meshed in the idle slices once the first is drawn on a parked frame) replaces it.
// Rows, on the desk (1200 x 800) unless named:
// - rank: behind the arc's tip (TIP, about w = -1, cos's critical value; steps_mesh_tie_newt's box), each point's
//   candidates are its preimages z in the key's window (z³ = ±acos w + 2 pi k, and their cube roots), put front to back
//   by Inverse.order under the steps view's sheet key of plane 2 (__cmwSvKey(2)); the sheet a pixel shows is the
//   candidate whose colour on plane z (read from plane z's own frame) is nearest the pixel's, the frontmost on a tie. Once
//   the deeper mesh has published and no SphereMesh job is left (MESHED), at least FRONT_MIN of the points show rank 0;
// - the deeper mesh: one, made after the first ended partial, its own end recorded; at most OVER_SHARE of its slices
//   over twice SM_SLICE (10 ms), in the job of this leg, which runs unheld (its longest slice, a single sample that
//   load and garbage collection move, is reported beside the base jobs': the partial mesh's and the ring's, read in the
//   swap's leg); park to swap (toPlane's return to its publication) reported; its transient peak (the mesher's bytes at
//   publication) at most PEAK_RATIO times the ring's in the same run and at most PEAK_CAP; no slice of it or of the
//   base jobs over SLICE_CEIL;
// - once: plane 0 and back to plane 2 (the same parked state) reuses the deeper mesh and makes no other;
// - the swap: with the deeper job held (DEEP_HOLD: SphereMesh.create wrapped in the page, its step not run while held),
//   the frame with the first mesh, then the frame once the deeper one has published: every pixel that changes lies in the
//   footprint of the triangles the two meshes do not share (their published triangles, rasterised, dilated by 1 px), and
//   the triangles the first mesh drew that the deeper one does not are its leaves at the budget's expiry (reported);
// - the swap's fade (02-sm-deep.js, SM_DEEP_FADE_MS), read in the swap's leg from the pane's pictures at each animation
//   frame once the deeper mesh has published (FADE_REC): the pictures between the first mesh's and the deeper one's
//   exist; no pixel's channel is further from the deeper one's than in the picture before it; the last is the
//   deeper one's, byte for byte; outside the footprint above (dilated by 1 px) every picture is the deeper one's, byte
//   for byte, and so is every pixel the two pictures share; the fade's alphas fall from 1 to 0 through values between,
//   uncut (the footprint's row goes red where the kept pixels are misregistered, as by 4 px; kept pixels the two
//   pictures share draw nothing at any alpha, so a fade not cut to the footprint passes it while its frame is
//   registered); its length (its first step to its end) at least SM_DEEP_FADE_MS and at most FADE_END_MAX, judged
//   where the page draws with llvmpipe (or a renderer it cannot read) with the 1-min load average under LOAD_MAX
//   (ci/perf_busy.js's defaultLoadMax) when the deeper job is let go (after waiting up to QUIET_MS for it, quietWait)
//   and at every sample up to the fade's read, else no check, returned in noCheck;
// - motion during the fade: a glide to plane 1 started at the fade's first animation frame cuts it, and the fade
//   draws and reads nothing more (its 2D ops, __cmwDeep().fade.ops, counted from the glide's start to its arrival: 0);
//   the control: the fade began and is recorded cut, and the glide moved;
// - the mask's ms (the swap's pixels found, 02-sm-deep.js) at dpr 2 and on the phone (dpr 3), reported in info
//   (dpr2.mask, phone.mask);
// - the swap's fade, off: under prefers-reduced-motion, and with its switch off (__cmwDeep({ fade: false })), the
//   swap takes one frame: every picture once the deeper mesh has published is the first mesh's or the deeper one's,
//   the deeper one's among them (the control: the two differ), no fade is recorded, and the deeper one's is the
//   fade's last picture, byte for byte (their hashes);
// - motion: after a glide to plane 1 and back (the page's first, unmeasured), with the deeper job held and running, a
//   glide to plane 1 cancels it before its first frame, and the deeper mesh never publishes after the glide starts; the
//   glide's first frame comes within FIRST_SLACK of the control's (the same glide from plane 2 once the deeper mesh has
//   published, so no job runs), the median of TRIALS glides each; no SphereMesh job is left, plane 2's or plane 1's
//   (a job goes once its slot draws a published mesh and wants it no more, smFor);
// - the GPU: on this scene and on exp, Möbius, square, sin (steps_carry_exact's, plane 4), at dpr 1 and 2, the
//   deeper mesh is on the GPU and three settled frames upload no pre-mapped mesh (GLR.createPreMesh counted);
// - the guard: with its budget forced under the meshes' (__cmwDeep({ budget })), the deeper mesh is not published (its
//   end 'gpu'), the partial mesh stays drawn and on the GPU, three settled frames upload none, and plane 0 and back to
//   plane 2 makes no other deeper job;
// - dpr 2 (a ratchet: #3592, the front-first refinement, lowers its bounds): on the desk at dpr 2, once the deeper
//   mesh has published, the device pixels off the exact rest frame (the same page at plane 2 not forced forward, read
//   after its fix-up; a pixel is off when a channel differs by more than OFF_LEVELS, eyes' measure) are at most
//   DPR2_TIP_MAX in the tip box and DPR2_PANE_MAX over the pane;
// - the switch: with SM_DEEP_ON's switch off (__cmwDeep({ on: false })), parking at plane 2 makes no deeper job, and
//   the whole plane's partial mesh is the one drawn and on the GPU;
// - the hop (desk, then the phone): plane 2's meshes made, a glide to plane 1 whose whole-plane job is held mid-make
//   (SM_HOLD: SphereMesh.create wrapped in the page, a mesh made while __smk.hold steps nothing until it is let go),
//   and back to plane 2 at once (go, now: no glide, whose motion keeps the idle driver waiting on that job, which
//   then drops it itself, smPump): once the frame there is drawn, no SphereMesh job is left that no slot wants (a job
//   is wanted when __cmwSphere()'s want maps its slot to its key); the control: plane 1's job was made and held,
//   unfinished. The return to plane 1, let go: its first frame at rest is not blank (some of HOP_GRID's points of the
//   pane show the plane's colour, carry_kit's bare: grey) and has no more bare points than plane 1's first frame at
//   rest on the page's first visit (both before their meshes); once made (SM_MADE), its whole-plane mesh has the first
//   visit's nodes, within NODES_TOL. On the phone, HOPS such hops leave no job that no slot wants, and the meshes alive
//   in the page (made, not disposed: SM_HOLD's count of their bytes) are within BYTES_TOL of before the hops;
// - the phone (390 x 844, dpr 3): the deeper mesh publishes, its published bytes within SM_CPU_BYTES (32 MB) and its
//   transient peak at most PEAK_RATIO times the ring's and at most PEAK_CAP; no slice of it or of the ring's job over
//   SLICE_CEIL.
// The page is opened in the steps view (carry_kit's openSteps: test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints { pass, fails, info }.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {}, noCheck = [];
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const { DRAWN, openSteps, toPlane, lpx } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const TIP = { x0: -3.6, x1: -2.6, y0: -1.2, y1: 1.2, nx: 10, ny: 12 };   // the box behind the arc's tip (w near -1)
const FRONT_MIN = 0.98;            // the share of the box's points that show the front sheet
const CPU_BYTES = 32 * 1024 * 1024;   // SM_CPU_BYTES
const PEAK_CAP = 135e6;            // bytes: the deeper job's transient peak, at most, so the ratio cannot drift up with the ring
const SLICE_CEIL = 50;             // ms (three frames): no slice longer, the deeper job's or the base jobs' (measured on
                                   // lavapipe: at most 23.3 ms in five runs, three of them beside other suites)
const PEAK_RATIO = 2.5;            // the deeper job's transient peak against the ring's, at most (the mesher's arrays grow by doubling)
const FIRST_SLACK = 1.25;          // the glide's first frame with the job held, against the control's (a share of it; the
                                   // medians measured on lavapipe 0.26 to 1.04 of it in four runs)
const FIRST_FLOOR_MS = 20;         // added to it: about a frame at 60 Hz, as a first frame lands on one animation frame
                                   // or the next
const TRIALS = 3;                  // glides of each kind; a single first frame under load moves by 2x either way
const OVER_SHARE = 0.01;           // the deeper job's share of slices over 2 * SM_SLICE, at most
const OFF_LEVELS = 24;             // a device pixel off the exact frame: a channel apart by more than this (eyes' measure)
const DPR2_TIP_MAX = 11650;        // dpr 2, the tip box's device px off exact, at most (10,586 measured + 10 %; #3592 lowers it)
const DPR2_PANE_MAX = 251000;      // dpr 2, the pane's device px off exact, at most (228,096 measured + 10 %; #3592 lowers it)
const MESH_WAIT = 240000;          // ms for the pre-mapped meshes, and the deeper one, to land
// (the fade's length, its first step to its end, at most: frame-like ms, the largest of the quiet runs + 75 ms, rounded
// down to 5 ms; FADE_END_RUNS: the runs on llvmpipe, Vulkan 1.4.318, 4-core Xeon, 25 Dec 2026, #3631)
const FADE_END_RUNS = [212.4, 215.1, 204.9, 215.1];
const FADE_END_MAX = Math.floor((Math.max(...FADE_END_RUNS) + 75) / 5) * 5;
// (the 1-min load average under which the fade's length is judged, and the wait for it: ci/perf_busy.js's)
const os = process.mainModule.require('os'), BUSY = process.mainModule.require(path.join(DIR, '..', '..', 'ci', 'perf_busy.js'));
const LOAD_MAX = BUSY.defaultLoadMax(os.cpus().length), QUIET_MS = 60000;
const quietLoad = async () => (await BUSY.quietWait({ limit: LOAD_MAX, maxWaitMs: QUIET_MS, pollMs: 1000, sleep, log: () => {} })).after;
const DRAWN_BY_EV = "(() => { try { const g = GLR.gl, x = g && g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : null; } catch (e) { return null; } })()";
// (the SphereMesh state when a wait for MESHED ends without it: the guard's ended meshes, the jobs and wants, the entries)
const SM_DIAG = `(() => { const q = __cmwSphere(); return { ended: __cmwDeep().ended.map((x) => ({ end: x.end, n: x.n, gpu: x.gpu })), preBytes: q.preBytes, running: q.running, kick: q.kick, jobs: q.jobs.map((j) => [j.slot, j.key.includes('*|'), j.slices]), want: q.want.map(([s]) => s), entries: q.entries.map((e) => [e.slot, e.deep, e.partial, e.gpu, e.n]), stage: __cmwSteps().stage, fixed: __cmwSvFixed() }; })()`;
const STEPS = [{ type: 'pown', params: { n: 3 }, on: true }, { type: 'cos', params: {}, on: true }];
const DEEP = `__cmwSphere().entries.find((e) => e.slot.startsWith('__svAll|') && e.deep)`;
const DEEP_JOB = `__cmwSphere().jobs.find((j) => j.slot.startsWith('__svAll|') && j.key.includes('*|'))`;
// (both pre-mapped meshes published, the whole plane's the deeper one, and no SphereMesh job wanted or running: a job
// lives while its slot wants it, and goes once the slot draws a published mesh and wants it no more, smFor)
const MESHED = `(() => { const q = __cmwSphere(), s = q.entries.map((e) => e.slot); return !!${DEEP} && s.some((x) => x.startsWith('__svRing|')) && !q.running && !q.kick && q.want.length === 0; })()`;
// (SphereMesh.create wrapped: the deeper mesh's steps not run while __deep.hold; the whole plane's published data kept)
const DEEP_HOLD = `(() => { if (window.__deep) return 1; window.__deep = { hold: false, held: 0, data: [] }; const make = SphereMesh.create;
  SphereMesh.create = (cfg) => { const m = make(cfg), deep = !!cfg.depth && cfg.maxNodes > SphereMesh.APP.maxNodes, step = m.step, pub = m.publish;
    m.step = (ms) => (deep && window.__deep.hold ? (window.__deep.held++, { done: false, partial: false }) : step(ms));
    m.publish = () => { const d = pub(); if (cfg.depth && cfg.shape && cfg.shape.kind === 'disc' && !window.__deep.data.some((x) => x.d === d)) window.__deep.data.push({ deep, d }); return d; };
    return m; };
  return 1; })()`;
// (the points z of the key's window with cos(z³) = w)
const cmul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const csqrt = (a) => { const r = Math.hypot(a[0], a[1]), x = Math.sqrt(Math.max(0, (r + a[0]) / 2)), y = Math.sqrt(Math.max(0, (r - a[0]) / 2)); return [x, a[1] < 0 ? -y : y]; };
const cacos = (w) => { const q = csqrt([1 - cmul(w, w)[0], -cmul(w, w)[1]]), u = [w[0] - q[1], w[1] + q[0]]; return [Math.atan2(u[1], u[0]), -Math.log(Math.hypot(u[0], u[1]))]; };
const candOf = (win) => (w) => {
  const A = cacos(w), R = Math.max(...[[win.x0, win.y0], [win.x0, win.y1], [win.x1, win.y0], [win.x1, win.y1]].map((p) => Math.hypot(p[0], p[1]))), K = Math.ceil(R ** 3 / (2 * Math.PI)) + 1, out = [];
  for (let k = -K; k <= K; k++) for (const s of [1, -1]) {
    const a = [s * A[0] + 2 * Math.PI * k, s * A[1]], r = Math.cbrt(Math.hypot(a[0], a[1])), th = Math.atan2(a[1], a[0]) / 3;
    for (let j = 0; j < 3; j++) { const z = [r * Math.cos(th + 2 * Math.PI * j / 3), r * Math.sin(th + 2 * Math.PI * j / 3)]; if (z[0] >= win.x0 && z[0] <= win.x1 && z[1] >= win.y0 && z[1] <= win.y1) out.push(z); }
  }
  return out;
};
const c4 = (p) => p && p[4], dist = (a, b) => Math.max(...[0, 1, 2].map((c) => Math.abs(a[c] - b[c])));
// plane 2 parked: the page opened (DEEP_HOLD installed, held as asked), plane 2 reached; -> the page's time of the park
const park = async (hold) => {
  await openSteps(PORT, STEPS, { srcView: { cx: 0, cy: 0, s: 80 } });
  await ev(DEEP_HOLD);
  await ev(`window.__deep.hold = ${!!hold}; __cmwForceForward(['__svAll']); 1`);
  await toPlane(2, { fixedMs: 60000 });
  return ev('performance.now()');
};
// the tip box's rank tally: each point's sheet shown, by its rank in Inverse.order (goes to plane 0 and back to plane 2)
const rankTally = async () => {
  const win = (await ev('__cmwSvKey(2)')).win, cand = candOf(win), pts = [];
  for (let i = 0; i < TIP.nx; i++) for (let j = 0; j < TIP.ny; j++) pts.push([TIP.x0 + (i + 0.5) / TIP.nx * (TIP.x1 - TIP.x0), TIP.y0 + (j + 0.5) / TIP.ny * (TIP.y1 - TIP.y0)]);
  const lists = pts.map((w) => cand(w));
  const ord = await ev(`(() => { const k = __cmwSvKey(2), prep = { win: k.win, R: k.R, rs: k.rs, sing: k.sing.map((p) => CX.C(p[0], p[1])), per: k.per && CX.C(k.per[0], k.per[1]) };
    return ${JSON.stringify(lists)}.map((L) => Inverse.order(L.map((p, i) => ({ z: CX.C(p[0], p[1]), D: Inverse.sheetKey(prep, CX.C(p[0], p[1]), null), lam: null, i }))).map((o) => o.i)); })()`);
  const got = (await lpx(pts)).px;
  await ev(`__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }); 1`);
  const zFrame = await settled({ max: MESH_WAIT, until: `__cmwSteps().stage === 0 && __cmwSvFixed() && ${DRAWN}` });
  const ref = (await lpx(lists.flat())).px;
  const at = []; let o = 0;
  for (const L of lists) { at.push(o); o += L.length; }
  let n = 0, front = 0; const rank = {}, ex = [];
  pts.forEach((w, k) => {
    const g = c4(got[k]);
    if (!g || !ord[k] || !ord[k].length) return;
    let best = -1, bd = Infinity;
    ord[k].forEach((i, r) => { const c = c4(ref[at[k] + i]); if (c && dist(g, c) < bd) { bd = dist(g, c); best = r; } });
    if (best < 0) return;
    n++;
    if (best === 0) front++;
    else if (ex.length < 4) ex.push({ w, rank: best, got: g, front: c4(ref[at[k] + ord[k][0]]) });
    const b = best === 0 ? '0' : best < 5 ? '1-4' : best < 20 ? '5-19' : '20+';
    rank[b] = (rank[b] || 0) + 1;
  });
  await ev(`__cmwSteps({ scope: 'all', surf: 'plane', go: 2, now: true }); 1`);
  const back = await settled({ max: MESH_WAIT, until: `__cmwSteps().stage === 2 && __cmwSvFixed() && ${MESHED} && ${DRAWN}` });
  return { of: pts.length, n, front, share: n ? +(front / n).toFixed(3) : 0, rank, ex, candidates: lists[0].length, zFrame: zFrame.ok, back: back.ok };
};
const meshes = () => ev(`__cmwSphere().entries.filter((e) => /^__sv(All|Ring)\\|/.test(e.slot)).map((e) => ({ slot: e.slot, deep: !!e.deep, partial: e.partial, end: e.end, n: e.n, work: e.work, nodes: e.nodes, ms: e.ms, slices: e.slices, maxSlice: e.maxSlice, over: e.over, peak: e.peak, bytes: e.bytes, gpu: e.gpu, settleMs: e.settleMs }))`);
// (the left pane's pixels, kept under k in the page; and the pixels apart between two kept reads, those outside mask m)
const keep = (k) => ev(`(() => { const c = document.getElementById('canvasL'), s = document.createElement('canvas'); s.width = c.width; s.height = c.height; const g = s.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0); (window.__pk = window.__pk || {})['${k}'] = g.getImageData(0, 0, s.width, s.height).data; return [s.width, s.height]; })()`);
// (the pane's picture at each animation frame once the deeper mesh has published, at most FADE_SHOTS of them, kept in
// the page as canvases until FADE_READ reads them)
const FADE_SHOTS = 60;
const FADE_REC = `(() => { const c = document.getElementById('canvasL'), R = window.__fr = { on: true, shots: [] };
  const tick = () => { if (!R.on) return; if (R.shots.length < ${FADE_SHOTS} && window.__deep.data.some((x) => x.deep)) { const s = document.createElement('canvas'); s.width = c.width; s.height = c.height; s.getContext('2d').drawImage(c, 0, 0); R.shots.push({ t: performance.now(), s }); } requestAnimationFrame(tick); };
  requestAnimationFrame(tick); return 1; })()`;
// (the recorded pictures against the kept reads A (the first mesh's) and B (the deeper one's), and F (the footprint,
// where kept): seq, the pictures in turn from the first one that is not A's, each kept once; between, those that are
// neither A's nor B's; last, whether the last is B's; rise, the pixels' channels whose distance from B grows from one
// picture to the next; outF, the most pixels of a picture outside F that are not B's; outAB, the most outside the
// pixels A and B differ in; hash, B's (FNV-1a))
const FADE_READ = `(() => { const R = window.__fr, P = window.__pk, A = P.A, B = P.B, F = P.F || null; R.on = false;
  const same = (X, Y) => { if (X.length !== Y.length) return false; for (let i = 0; i < X.length; i++) if (X[i] !== Y[i]) return false; return true; };
  const seq = [];
  for (const x of R.shots) { const d = x.s.getContext('2d').getImageData(0, 0, x.s.width, x.s.height).data; if (!seq.length && same(d, A)) continue; if (seq.length && same(d, seq[seq.length - 1].d)) continue; seq.push({ t: x.t, d }); }
  let rise = 0, outF = 0, outAB = 0, abDiff = 0;
  for (let p = 0; p < A.length; p += 4) if (A[p] !== B[p] || A[p + 1] !== B[p + 1] || A[p + 2] !== B[p + 2] || A[p + 3] !== B[p + 3]) abDiff++;
  seq.forEach((s, i) => { let f = 0, ab = 0; const D = s.d;
    for (let p = 0; p < D.length; p += 4) { const off = D[p] !== B[p] || D[p + 1] !== B[p + 1] || D[p + 2] !== B[p + 2] || D[p + 3] !== B[p + 3]; if (!off) continue;
      if (F && !F[p >> 2]) f++; if (A[p] === B[p] && A[p + 1] === B[p + 1] && A[p + 2] === B[p + 2] && A[p + 3] === B[p + 3]) ab++; }
    outF = Math.max(outF, f); outAB = Math.max(outAB, ab);
    if (i) { const Q = seq[i - 1].d; for (let p = 0; p < D.length; p++) if (Math.abs(D[p] - B[p]) > Math.abs(Q[p] - B[p])) rise++; } });
  let hash = 0x811c9dc5; for (let i = 0; i < B.length; i++) hash = Math.imul(hash ^ B[i], 0x01000193) >>> 0;
  const between = seq.filter((s) => !same(s.d, A) && !same(s.d, B)).length, last = !!seq.length && same(seq[seq.length - 1].d, B);
  return { shots: R.shots.length, seq: seq.length, between, last, rise, outF, outAB, abDiff, foot: !!F, hash, at: seq.map((s) => +(s.t - seq[0].t).toFixed(1)) }; })()`;

// ---- rank, the deeper mesh, once (desk) ----
await view(1200, 800, false, false);
{
  const parkT = await park(false);
  const meshed = await settled({ max: MESH_WAIT, until: `__cmwSteps().carryPre > 0 && ${MESHED} && ${DRAWN} && (window.__swapT = window.__swapT || performance.now(), true)` });
  const swapMs = Math.round((await ev('window.__swapT')) - parkT);
  const m = info.meshes = await meshes(), all = m.filter((e) => e.slot.startsWith('__svAll|')), deep = all.find((e) => e.deep);
  const stats0 = await ev('__cmwSphere().stats.deep');
  info.deep = { parkToSwapMs: swapMs, made: stats0, end: deep && deep.end, partial: deep && deep.partial, nodes: deep && deep.nodes, work: deep && deep.work, ms: deep && deep.ms, slices: deep && deep.slices, maxSlice: deep && deep.maxSlice, peak: deep && deep.peak };
  ok('plane 2 at rest: the whole plane\'s deeper mesh has published (one made) and no SphereMesh job is left', meshed.ok && !!deep && stats0 === 1 && all.length === 1, { meshed: meshed.ok, meshes: m, made: stats0 });
  // (this deeper job ran unheld; the swap's leg holds its own, whose held slices run no step)
  info.slices = { deep: deep && deep.maxSlice, over: deep && deep.over, of: deep && deep.slices };
  ok(`at most ${OVER_SHARE * 100}% of the deeper job's slices are over twice SM_SLICE`, !!deep && deep.slices > 0 && deep.over <= OVER_SHARE * deep.slices, info.slices);
  const tip = info.tip = await rankTally();
  ok('plane z\'s own frame, which gives the candidates\' colours, is drawn, and plane 2 again after it', tip.zFrame && tip.back, tip);
  ok('the page reads the tip box\'s points', tip.n >= 0.9 * tip.of, tip);
  ok(`behind the arc's tip (w = -1), at least ${FRONT_MIN * 100} % of the points show the inverse pass's front sheet (Inverse.order's first)`, tip.n > 0 && tip.front >= FRONT_MIN * tip.n, tip);
  const again = info.once = { made: await ev('__cmwSphere().stats.deep'), deep: !!(await ev(DEEP)), jobs: (await ev('__cmwSphere().jobs')).length };
  ok('plane 0 and back to plane 2, the same parked state: the deeper mesh is drawn again and no other deeper job is made', again.made === 1 && again.deep && again.jobs === 0, again);
}

// ---- the swap (desk): the frame changes only where the two meshes' triangles differ ----
{
  await park(true);
  const held = await settled({ max: MESH_WAIT, until: `(() => { const q = __cmwSphere(); return q.entries.some((e) => e.slot.startsWith('__svAll|') && !e.deep) && q.entries.some((e) => e.slot.startsWith('__svRing|')) && !!${DEEP_JOB} && window.__deep.held > 0; })() && ${DRAWN}` });
  const size = await keep('A');
  info.base = await meshes();
  await ev(`__cmwDeep({ reset: true }); ${FADE_REC}`);
  const load0 = await quietLoad();
  await ev('window.__deep.hold = false; 1');
  const swapped = await settled({ max: MESH_WAIT, until: `${MESHED} && ${DRAWN}` });
  await keep('B');
  const r = await ev(`(() => { const D = window.__deep.data, A = D.filter((x) => !x.deep).pop(), B = D.filter((x) => x.deep).pop(); if (!A || !B) return null;
    const m = __cmwCards().main, v = m.view, c = document.getElementById('canvasL'), W = c.width, H = c.height, k = v.s * m.dpr;
    const keys = (d) => { const s = new Set(); for (let t = 0; t < d.n; t++) s.add(Array.from(d.pos.subarray(t * 6, t * 6 + 6)).join(',') + '|' + d.origin.join(',')); return s; };
    const ka = keys(A.d), kb = keys(B.d);
    const g = new OffscreenCanvas(W, H).getContext('2d'); g.fillStyle = '#000';
    let onlyA = 0, onlyB = 0;
    const fill = (d, other, side) => { for (let t = 0; t < d.n; t++) { const p = d.pos.subarray(t * 6, t * 6 + 6); if (other.has(Array.from(p).join(',') + '|' + d.origin.join(','))) continue; side ? onlyB++ : onlyA++;
      g.beginPath(); for (let j = 0; j < 3; j++) { const x = W / 2 + (p[2 * j] + d.origin[0] - v.cx) * k, y = H / 2 - (p[2 * j + 1] + d.origin[1] - v.cy) * k; if (j) g.lineTo(x, y); else g.moveTo(x, y); } g.closePath(); g.fill(); } };
    fill(A.d, kb, 0); fill(B.d, ka, 1);
    const mask = g.getImageData(0, 0, W, H).data, inF = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (mask[4 * (y * W + x) + 3] > 0) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < W && Y < H) inF[Y * W + X] = 1; }
    window.__pk.F = inF;
    const PA = window.__pk.A, PB = window.__pk.B; let diff = 0, out = 0, foot = 0; const ex = [];
    for (let p = 0; p < W * H; p++) { if (inF[p]) foot++; let d = 0; for (let ch = 0; ch < 4; ch++) d = Math.max(d, Math.abs(PA[4 * p + ch] - PB[4 * p + ch])); if (!d) continue; diff++; if (!inF[p]) { out++; if (ex.length < 4) ex.push([p % W, Math.floor(p / W), d]); } }
    return { trisA: A.d.n, trisB: B.d.n, onlyA, onlyB, foot, diff, out, ex }; })()`);
  info.swap = Object.assign({ held: held.ok, swapped: swapped.ok, size }, r);
  ok('the swap: the frame with the first mesh is read while the deeper job is held, then the frame once the deeper mesh has published', held.ok && swapped.ok && !!r, info.swap);
  ok('the swap changes pixels, all of them inside the footprint of the triangles the two meshes do not share (dilated by 1 px)', !!r && r.diff > 0 && r.out === 0, info.swap);
  // (the fade: the pictures recorded from the deeper mesh's publication, the fade's record, and a frame's ms at rest
  // once it is over, reported beside the fade's own steps, which draw no frame of the pane)
  const fade = info.fade = Object.assign(await ev(FADE_READ), { rec: ((await ev('__cmwDeep()')).fade || {}) });
  const load1 = BUSY.sectionLoad(), drawnBy = await ev(DRAWN_BY_EV);
  fade.frameMs = (await ev('__cmwTime(3)')).left;
  const al = (fade.rec.last && fade.rec.last.alphas) || [];
  ok('the swap\'s fade: the pane shows pictures between the first mesh\'s and the deeper one\'s, and its last is the deeper one\'s, byte for byte', swapped.ok && fade.between >= 1 && fade.last, fade);
  ok('the swap\'s fade: no pixel\'s channel is further from the deeper mesh\'s picture than in the picture before it', fade.seq >= 2 && fade.rise === 0, fade);
  ok('the swap\'s fade: outside the footprint (dilated by 1 px) every picture is the deeper mesh\'s, byte for byte', fade.foot && fade.seq >= 1 && fade.outF === 0 && fade.outAB === 0, fade);
  ok('the swap\'s fade: its alphas fall from 1 to 0 through values between, and nothing cuts it', al.length >= 3 && al[0] === 1 && al[al.length - 1] === 0 && al.some((a) => a > 0 && a < 1) && al.every((a, i) => !i || a <= al[i - 1]) && fade.rec.last.end != null, fade.rec);
  const last = fade.rec.last || {}, len = last.end != null ? +(last.end - last.t0).toFixed(1) : null;
  fade.length = { ms: len, max: FADE_END_MAX, loads: [+load0.toFixed(2), +load1.toFixed(2)], under: LOAD_MAX, drawnBy };
  const lenRow = `the swap's fade lasts at least SM_DEEP_FADE_MS and at most ${FADE_END_MAX} ms`;
  if ((!drawnBy || /llvmpipe/i.test(drawnBy)) && load0 < LOAD_MAX && load1 < LOAD_MAX) ok(lenRow, len != null && len >= fade.rec.ms && len <= FADE_END_MAX, fade.length);
  else noCheck.push(`${lenRow}: ${len} ms (${drawnBy && !/llvmpipe/i.test(drawnBy) ? `drawn by ${drawnBy}` : `load ${fade.length.loads.join(' / ')}, under ${LOAD_MAX}`})`);
  const after = await meshes(), deep = after.find((e) => e.deep), ring = info.base.find((e) => e.slot.startsWith('__svRing|'));
  const baseMax = Math.max(...info.base.map((e) => e.maxSlice || 0));
  Object.assign(info.slices, { base: info.base.map((e) => [e.slot, e.maxSlice, e.over, e.slices]), baseMax });
  info.peak = { deep: deep && deep.peak, ring: ring && ring.peak, ratio: deep && ring ? +(deep.peak / ring.peak).toFixed(2) : null };
  ok(`the deeper job's transient peak is at most ${PEAK_RATIO}x the ring's`, !!info.peak.ratio && info.peak.ratio <= PEAK_RATIO, info.peak);
  ok(`the deeper job's transient peak is at most ${PEAK_CAP / 1e6} MB`, !!deep && deep.peak > 0 && deep.peak <= PEAK_CAP, info.peak);
  ok(`no slice of the deeper jobs or the base jobs is over ${SLICE_CEIL} ms`, !!deep && Math.max(info.slices.deep || 0, deep.maxSlice || 0, baseMax) <= SLICE_CEIL, info.slices);
}

// ---- the swap's fade, off (desk): under reduced motion and with its switch off, the swap takes one frame ----
{
  info.fadeOff = {};
  for (const [tag, set, unset] of [
    ['reduced motion', () => send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' }] }), () => send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] })],
    ['the switch off', () => ev('__cmwDeep({ fade: false }); 1'), () => ev('__cmwDeep({ fade: null }); 1')]]) {
    await park(true);
    const held = await settled({ max: MESH_WAIT, until: `!!${DEEP_JOB} && window.__deep.held > 0 && ${DRAWN}` });
    await keep('A');
    await set();
    await ev(`__cmwDeep({ reset: true }); ${FADE_REC}`);
    await ev('window.__deep.hold = false; 1');
    const swapped = await settled({ max: MESH_WAIT, until: `${MESHED} && ${DRAWN}` });
    await keep('B');
    const r = info.fadeOff[tag] = Object.assign({ held: held.ok, swapped: swapped.ok }, await ev(FADE_READ), { rec: ((await ev('__cmwDeep()')).fade || {}) });
    await unset();
    ok(`the swap's fade, ${tag}: the swap takes one frame (every picture is the first mesh's or the deeper one's, the deeper one's among them)`, held.ok && swapped.ok && r.abDiff > 0 && r.seq === 1 && r.between === 0 && r.last && !r.rec.last, r);
    ok(`the swap's fade, ${tag}: the deeper mesh's picture is the fade's last, byte for byte`, !!info.fade && r.hash === info.fade.hash, { hash: r.hash, fade: info.fade && info.fade.hash });
  }
}

// ---- motion during the fade (desk): a glide cuts it, and the fade draws and reads nothing more ----
{
  // (at the first animation frame the fade is under way: its 2D ops counted, and a glide to plane 1 started)
  const MOVE_IN_FADE = `(() => { const W = window.__mv = { at: null }; const tick = () => { const s = __cmwPaneStatus('L'); if (s && s.fading) { W.ops0 = __cmwDeep().fade.ops; __cmwSteps({ go: 1 }); W.at = performance.now(); W.moving = __cmwSteps().moving; return; } requestAnimationFrame(tick); }; requestAnimationFrame(tick); return 1; })()`;
  await park(true);
  const held = await settled({ max: MESH_WAIT, until: `!!${DEEP_JOB} && window.__deep.held > 0 && ${DRAWN}` });
  await ev(`__cmwDeep({ reset: true }); ${MOVE_IN_FADE}`);
  await ev('window.__deep.hold = false; 1');
  const arrived = await settled({ max: MESH_WAIT, until: `window.__mv.at !== null && __cmwSteps().stage === 1 && !__cmwSteps().moving && __cmwSvFixed() && ${DRAWN}` });
  const mv = await ev('window.__mv'), rec = (await ev('__cmwDeep()')).fade || {};
  const m = info.moveInFade = { held: held.ok, arrived: arrived.ok, started: mv.at !== null, moving: !!mv.moving, ops0: mv.ops0, ops: rec.ops, last: rec.last && { cut: rec.last.cut != null ? +(rec.last.cut - rec.last.t0).toFixed(1) : null, end: rec.last.end != null, alphas: rec.last.alphas } };
  ok('motion during the fade: a glide started under it cuts it, and the fade makes no 2D draw or read in the glide\'s frames', held.ok && arrived.ok && m.started && m.moving && !!m.last && m.last.cut != null && typeof m.ops0 === 'number' && m.ops - m.ops0 === 0, m);
}

// ---- motion (desk): a glide cancels the deeper job before its first frame, and it never publishes after ----
{
  // (the time from the glide's start to its first frame, and whether a deeper job of plane 2 is left at that frame)
  const FIRST = `new Promise((res) => { const x0 = __cmwSteps().x, t0 = performance.now(); __cmwSteps({ go: 1 }); const tick = () => { if (__cmwSteps().x !== x0) res({ ms: performance.now() - t0, job: !!${DEEP_JOB} }); else requestAnimationFrame(tick); }; requestAnimationFrame(tick); })`;
  const ARRIVED = `__cmwSteps().stage === 1 && __cmwSvFixed() && ${DRAWN}`;
  await park(true);
  await settled({ max: MESH_WAIT, until: `!!${DEEP_JOB} && window.__deep.held > 0 && ${DRAWN}` });
  // (the page's first glide, to plane 1 and back, unmeasured: its programs and pole tracks are made for the glides after it)
  await ev(FIRST); await settled({ max: MESH_WAIT, until: ARRIVED });
  const median = (xs) => xs.slice().sort((x, y) => x - y)[xs.length >> 1];
  const deepBefore = await ev('window.__deep.data.filter((x) => x.deep).length');
  const firsts = []; let held = { ok: true }, arrived = { ok: true };
  for (let i = 0; i < TRIALS; i++) {
    await ev(`__cmwSteps({ scope: 'all', surf: 'plane', go: 2, now: true }); 1`);
    const h = await settled({ max: MESH_WAIT, until: `__cmwSteps().stage === 2 && __cmwSvFixed() && !!${DEEP_JOB} && ${DRAWN}` });
    firsts.push(await ev(FIRST));
    const a = await settled({ max: MESH_WAIT, until: ARRIVED });
    held = { ok: held.ok && h.ok }; arrived = { ok: arrived.ok && a.ok };
  }
  const first = { ms: median(firsts.map((f) => f.ms)), job: firsts.some((f) => f.job), all: firsts.map((f) => +f.ms.toFixed(1)) };
  await ev('window.__deep.hold = false; 1');
  const after = { deepPub: await ev('window.__deep.data.filter((x) => x.deep).length') - deepBefore, job: !!(await ev(DEEP_JOB)) };
  // (the control: back to plane 2, the deeper mesh let publish, then the same glide)
  const controls = []; let meshed = { ok: true };
  for (let i = 0; i < TRIALS; i++) {
    await ev(`__cmwSteps({ scope: 'all', surf: 'plane', go: 2, now: true }); 1`);
    const m = await settled({ max: MESH_WAIT, until: `__cmwSteps().stage === 2 && __cmwSvFixed() && ${MESHED} && ${DRAWN}` });
    meshed = { ok: meshed.ok && m.ok };
    if (!m.ok) (info.meshedDiag = info.meshedDiag || []).push(Object.assign({ trial: i }, await ev(SM_DIAG)));
    controls.push(await ev(FIRST));
    await settled({ max: MESH_WAIT, until: ARRIVED });
  }
  const control = { ms: median(controls.map((f) => f.ms)), job: controls.some((f) => f.job), all: controls.map((f) => +f.ms.toFixed(1)) };
  // (the jobs left: none, of the shown plane's whole plane or of plane 1's, whose draw asked for one unfinished
  // when the jump back to plane 2 came; ck: the content of the drawn __svAll mesh (its key's content, less the
  // deeper mesh's '*'), a job key being its content key and the view's, so a job of that content starts with it;
  // with no such mesh drawn, the row fails)
  const kept = await ev(`(() => { const q = __cmwSphere(), e = q.entries.find((x) => x.slot.startsWith('__svAll|')), k = e ? e.key : '', i = k.lastIndexOf('*|'), ck = i >= 0 ? k.slice(0, i) : k.slice(0, k.lastIndexOf('|'));
    return { ck, jobs: q.jobs.map((j) => [j.slot, !!ck && (j.key.startsWith(ck + '|') || j.key.startsWith(ck + '*|')), j.slices]) }; })()`);
  info.motion = { held: held.ok, first, after, arrived: arrived.ok, meshed: meshed.ok, control, kept };
  ok('a glide started while the deeper job runs cancels it before the glide\'s first frame', held.ok && !first.job, info.motion);
  ok('no deeper mesh of plane 2 publishes after the glide starts', arrived.ok && after.deepPub === 0 && !after.job, info.motion);
  ok('no SphereMesh job is left once plane 2\'s deeper mesh is drawn: none of its content, none of plane 1\'s', meshed.ok && !!kept.ck && kept.jobs.length === 0, info.motion);
  ok(`the glide's first frame comes within ${FIRST_SLACK}x of the control's (the same glide with no deeper job)`, meshed.ok && first.ms <= FIRST_SLACK * control.ms + FIRST_FLOOR_MS, info.motion);
}

// ---- the GPU (desk, dpr 1 and 2): the deeper mesh is on the GPU and settled frames upload none ----
{
  const CARRY = { id: 'exp, Möbius, square, sin', steps: [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }, { type: 'pown', params: { n: 2 }, on: true }, { type: 'sin', params: {}, on: true }], s: 90, go: 4 };
  const TIE = { id: 'z³ then cos', steps: STEPS, s: 80, go: 2, forced: true };
  info.gpu = [];
  for (const dpr of [1, 2]) for (const sc of [TIE, CARRY]) {
    if (dpr === 1 && sc === TIE) continue;   // (the rank leg's page)
    await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: dpr, mobile: false });
    await openSteps(PORT, sc.steps, { srcView: { cx: 0, cy: 0, s: sc.s } });
    await ev('window.__up = 0; const make = GLR.createPreMesh; GLR.createPreMesh = (d) => { window.__up++; return make(d); }; 1');
    if (sc.forced) await ev(`__cmwForceForward(['__svAll']); 1`);
    await ev(`__cmwSteps({ scope: 'all', surf: 'plane', go: ${sc.go}, now: true }); 1`);
    const t = await settled({ max: MESH_WAIT, until: `__cmwSteps().stage === ${sc.go} && __cmwSvFixed() && ${MESHED} && ${DRAWN}` });
    const u0 = await ev('window.__up');
    for (let i = 0; i < 3; i++) await ev('__cmwTime(1)');
    const m = await meshes(), deep = m.find((e) => e.deep);
    const row = { scene: sc.id, dpr, meshed: t.ok, uploads: (await ev('window.__up')) - u0, preBytes: await ev('GLR.preBytes'), deep: deep && { n: deep.n, nodes: deep.nodes, end: deep.end, gpu: deep.gpu } };
    info.gpu.push(row);
    ok(`${sc.id}, dpr ${dpr}: the deeper mesh is on the GPU and three settled frames upload no pre-mapped mesh`, t.ok && !!deep && deep.gpu && row.uploads === 0, row);
  }
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false });
}

// ---- the guard (desk): a budget under the meshes' keeps the partial mesh ----
{
  await openSteps(PORT, STEPS, { srcView: { cx: 0, cy: 0, s: 80 } });
  await ev(`__cmwDeep({ budget: 1, reset: true }); window.__up = 0; const make = GLR.createPreMesh; GLR.createPreMesh = (d) => { window.__up++; return make(d); }; __cmwForceForward(['__svAll']); 1`);
  await toPlane(2, { fixedMs: 60000 });
  const ENDED = `__cmwDeep().ended.some((x) => x.end === 'gpu')`;
  const t = await settled({ max: MESH_WAIT, until: `__cmwSteps().carryPre > 0 && ${ENDED} && (() => { const q = __cmwSphere(); return !q.running && !q.kick && q.jobs.length === 0 && q.want.length === 0; })() && ${DRAWN}` });
  const u0 = await ev('window.__up');
  for (let i = 0; i < 3; i++) await ev('__cmwTime(1)');
  const m = await meshes(), all = m.filter((e) => e.slot.startsWith('__svAll|'));
  const g = info.guard = { settled: t.ok, ended: (await ev('__cmwDeep()')).ended, made: await ev('__cmwSphere().stats.deep'), all, uploads: (await ev('window.__up')) - u0 };
  ok('the guard: with its budget under the meshes\' the deeper mesh is not published (end gpu), and the partial mesh stays drawn and on the GPU', t.ok && g.made === 1 && g.ended.length === 1 && all.length === 1 && !all[0].deep && all[0].partial && all[0].gpu, g);
  ok('the guard: three settled frames upload no pre-mapped mesh', t.ok && g.uploads === 0, g);
  await ev(`__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }); 1`);
  await settled({ max: MESH_WAIT, until: `__cmwSteps().stage === 0 && __cmwSvFixed() && ${DRAWN}` });
  await ev(`__cmwSteps({ scope: 'all', surf: 'plane', go: 2, now: true }); 1`);
  const back = await settled({ max: MESH_WAIT, until: `__cmwSteps().stage === 2 && __cmwSvFixed() && (() => { const q = __cmwSphere(); return !q.running && !q.kick && q.jobs.length === 0 && q.want.length === 0; })() && ${DRAWN}` });
  g.again = { settled: back.ok, made: await ev('__cmwSphere().stats.deep') };
  ok('the guard: plane 0 and back to plane 2 makes no other deeper job', back.ok && g.again.made === 1, g.again);
  await ev('__cmwDeep({ budget: null, reset: true }); 1');
}

// ---- dpr 2 (desk): off the exact rest frame, a ratchet that #3592 lowers ----
{
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 2, mobile: false });
  await openSteps(PORT, STEPS, { srcView: { cx: 0, cy: 0, s: 80 } });
  await toPlane(2, { fixedMs: 60000 });
  const exact = await settled({ max: MESH_WAIT, until: `__cmwSteps().stage === 2 && __cmwSvFixed() && ${DRAWN}` });
  await keep('exact');
  await ev(`__cmwForceForward(['__svAll']); __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }); 1`);
  await settled({ max: MESH_WAIT, until: `__cmwSteps().stage === 0 && __cmwSvFixed() && ${DRAWN}` });
  await ev(`__cmwSteps({ scope: 'all', surf: 'plane', go: 2, now: true }); 1`);
  const meshed = await settled({ max: MESH_WAIT, until: `__cmwSteps().stage === 2 && __cmwSvFixed() && __cmwSteps().carryPre > 0 && ${MESHED} && ${DRAWN}` });
  await keep('B');
  const off = await ev(`(() => { const m = __cmwCards().main, v = m.view, c = document.getElementById('canvasL'), W = c.width, H = c.height, k = v.s * m.dpr, A = window.__pk.exact, B = window.__pk.B;
    const X0 = Math.max(0, Math.floor(W / 2 + (${TIP.x0} - v.cx) * k)), X1 = Math.min(W, Math.ceil(W / 2 + (${TIP.x1} - v.cx) * k)), Y0 = Math.max(0, Math.floor(H / 2 - (${TIP.y1} - v.cy) * k)), Y1 = Math.min(H, Math.ceil(H / 2 - (${TIP.y0} - v.cy) * k));
    let pane = 0, tip = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = 4 * (y * W + x); if (Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) <= ${OFF_LEVELS}) continue; pane++; if (x >= X0 && x < X1 && y >= Y0 && y < Y1) tip++; }
    return { W, H, dpr: m.dpr, box: [X0, Y0, X1, Y1], pane, tip }; })()`);
  const dm = ((await ev('__cmwDeep()')).fade || {}).last;
  info.dpr2 = Object.assign({ exact: exact.ok, meshed: meshed.ok, mask: dm && { ms: dm.ms, px: dm.px } }, off);
  ok(`dpr 2 (a ratchet, #3592 lowers it): the tip box's device px off the exact rest frame are at most ${DPR2_TIP_MAX}, the pane's at most ${DPR2_PANE_MAX}`, exact.ok && meshed.ok && off.dpr === 2 && off.tip <= DPR2_TIP_MAX && off.pane <= DPR2_PANE_MAX, info.dpr2);
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false });
}

// ---- the switch (desk): off, the parked whole plane draws its partial mesh alone ----
{
  await openSteps(PORT, STEPS, { srcView: { cx: 0, cy: 0, s: 80 } });
  await ev(`__cmwDeep({ on: false, reset: true }); __cmwForceForward(['__svAll']); 1`);
  await toPlane(2, { fixedMs: 60000 });
  const t = await settled({ max: MESH_WAIT, until: `__cmwSteps().carryPre > 0 && (() => { const q = __cmwSphere(); return !q.running && !q.kick && q.jobs.length === 0 && q.want.length === 0 && q.entries.some((e) => e.slot.startsWith('__svAll|')); })() && ${DRAWN}` });
  const all = (await meshes()).filter((e) => e.slot.startsWith('__svAll|'));
  const sw = info.switch = { settled: t.ok, on: (await ev('__cmwDeep()')).on, made: await ev('__cmwSphere().stats.deep'), all };
  ok('the switch off: parking at plane 2 makes no deeper job, and the whole plane\'s partial mesh is drawn and on the GPU', t.ok && sw.on === false && sw.made === 0 && all.length === 1 && !all[0].deep && all[0].partial && all[0].gpu, sw);
  await ev('__cmwDeep({ on: null, reset: true }); 1');
}

// ---- the hop (desk, then the phone): plane 1's job, left unfinished, goes ----
{
  const HOP_GRID = [20, 14];          // the pane's points read for bare paper, across and down
  const NODES_TOL = 0.01;             // the return's whole-plane mesh against the first visit's, a share of its nodes
  const HOPS = 5;
  const BYTES_TOL = 1024 * 1024;      // the meshes' bytes after the hops, at most this over before them
  // (SphereMesh.create wrapped: a mesh made while __smk.hold steps nothing until the hold is let go; __smk.live: the
  // meshes made and not disposed, whose bytes are the mesher's arrays alive in the page)
  const SM_HOLD = `(() => { if (window.__smk) return 1; const K = window.__smk = { hold: false, live: new Set() }, make = SphereMesh.create;
    SphereMesh.create = (cfg) => { const m = make(cfg), held = K.hold, step = m.step, dispose = m.dispose;
      m.step = (ms) => (held && K.hold ? { done: false, partial: false } : step(ms));
      m.dispose = () => { K.live.delete(m); return dispose(); };
      K.live.add(m); return m; };
    K.bytes = () => { let b = 0; for (const m of K.live) b += m.bytes(); return b; };
    return 1; })()`;
  // (no job wanted, none running, no frame due to ask for one; a job is wanted when the want maps its slot to its key)
  const SM_IDLE = `(() => { const q = __cmwSphere(); return !q.running && !q.kick && q.want.length === 0; })()`;
  const SM_KEPT = `(() => { const q = __cmwSphere(), W = new Map(q.want); return q.jobs.filter((j) => W.get(j.slot) !== j.key).map((j) => ({ slot: j.slot, nodes: j.nodes, slices: j.slices })); })()`;
  // (the whole plane's mesh made: published whole, or partial and replaced by its deeper one (02-sm-deep.js), and no
  // job left)
  const SM_MADE = `(() => { const q = __cmwSphere(), e = q.entries.find((x) => x.slot === '__svAll|SV|flat'); return !!e && (!e.partial || e.deep) && ${SM_IDLE}; })()`;
  const SM_WHOLE = `(() => { const e = __cmwSphere().entries.find((x) => x.slot === '__svAll|SV|flat'); return e ? { nodes: e.nodes, partial: e.partial, deep: e.deep } : null; })()`;
  const smToward = (i) => ev(`document.querySelector('#svStrip .sv-plane[data-i="${i}"]').click(); 1`);
  // the pane's HOP_GRID points: how many show bare paper (carry_kit's bare: grey), of how many read
  const smBare = async () => {
    const q = await lpx([]), v = q.view, w = q.pw / q.dpr, h = q.ph / q.dpr, pts = [];
    for (let i = 0; i < HOP_GRID[0]; i++) for (let j = 0; j < HOP_GRID[1]; j++) pts.push([v.cx + ((i + 0.5) / HOP_GRID[0] - 0.5) * w / v.s, v.cy + ((j + 0.5) / HOP_GRID[1] - 0.5) * h / v.s]);
    const px = (await lpx(pts)).px.filter(Boolean).map((p) => p[4]);
    return { bare: px.filter((p) => Math.max(p[0], p[1], p[2]) - Math.min(p[0], p[1], p[2]) < 6).length, n: px.length };
  };
  // plane i reached by a glide, and its first frame at rest drawn (its meshes not yet made)
  const smArrive = async (i) => {
    await smToward(i);
    return settled({ max: 60000, until: `__cmwSteps().stage === ${i} && !__cmwSteps().moving && __cmwSvFixed() && ${DRAWN}` });
  };
  // the hop: at plane 2 with its meshes made, plane 1's whole-plane job made and held, and back to plane 2 at once ->
  // {held, kept}
  const smHop = async () => {
    await ev('window.__smk.hold = true, 1');
    await smToward(1);
    const held = await settled({ max: 60000, panes: false, until: `__cmwSteps().stage === 1 && __cmwSphere().jobs.some((j) => j.slot === '__svAll|SV|flat' && j.slices > 0 && new Map(__cmwSphere().want).get(j.slot) === j.key)` });
    await ev(`__cmwSteps({ go: 2, now: true }); 1`);
    await settled({ max: 60000, until: `__cmwSteps().stage === 2 && !__cmwSteps().moving && __cmwSvFixed() && ${DRAWN}` });
    await settled({ max: MESH_WAIT, panes: false, until: SM_IDLE });
    const kept = await ev(SM_KEPT);
    await ev('window.__smk.hold = false, 1');
    return { held: held.ok, kept };
  };
  info.hop = {};
  for (const [tag, metrics] of [['desk', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false }], ['phone', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true }]]) {
    const R = info.hop[tag] = {};
    await send('Emulation.setDeviceMetricsOverride', metrics);
    await openSteps(PORT, STEPS, { srcView: { cx: 0, cy: 0, s: 80 } });
    await ev(SM_HOLD);
    await ev(`__cmwForceForward(['__svAll']); 1`);
    // (the first visit to plane 1: its first frame at rest, then its meshes)
    const first = await smArrive(1);
    R.first = Object.assign(await smBare(), { arrived: first.ok });
    R.first.made = (await settled({ max: MESH_WAIT, panes: false, until: SM_MADE })).ok;
    R.first.whole = await ev(SM_WHOLE);
    await smArrive(2);
    R.at2 = (await settled({ max: MESH_WAIT, panes: false, until: SM_IDLE })).ok;
    R.hop = await smHop();
    ok(`the hop (${tag}): control: plane 1's whole-plane job was made and held, unfinished, while plane 1 was shown`, R.hop.held, R.hop);
    ok(`the hop (${tag}): back at plane 2, no SphereMesh job is left that no slot wants`, R.hop.kept.length === 0, R.hop.kept);
    // (the return, the hold let go)
    const back = await smArrive(1);
    R.back = Object.assign(await smBare(), { arrived: back.ok });
    ok(`the hop (${tag}): the return to plane 1: its first frame at rest is not blank`, back.ok && R.back.n > 0 && R.back.bare < R.back.n, R.back);
    ok(`the hop (${tag}): the return to plane 1: its first frame at rest has no more bare points than the first visit's`, back.ok && R.back.bare <= R.first.bare, { first: R.first, back: R.back });
    R.back.made = (await settled({ max: MESH_WAIT, panes: false, until: SM_MADE })).ok;
    R.back.whole = await ev(SM_WHOLE);
    const a = R.first.whole, b = R.back.whole;
    ok(`the hop (${tag}): the return to plane 1 makes its whole-plane mesh as the first visit did (nodes within ${NODES_TOL})`, !!a && !!b && Math.abs(b.nodes - a.nodes) <= NODES_TOL * a.nodes, { first: a, back: b });
  }
  // (the phone: HOPS hops)
  await smArrive(2);
  await settled({ max: MESH_WAIT, panes: false, until: SM_IDLE });
  const before = await ev('window.__smk.bytes()'), hops = [];
  for (let k = 0; k < HOPS; k++) hops.push(await smHop());
  await settled({ max: MESH_WAIT, panes: false, until: SM_IDLE });
  const kept = await ev(SM_KEPT), after = await ev('window.__smk.bytes()');
  info.hop.hops = { before, after, kept, held: hops.map((h) => h.held), keptEach: hops.map((h) => h.kept.length) };
  ok(`the hop (phone): ${HOPS} hops: control: each held plane 1's job unfinished`, hops.every((h) => h.held), info.hop.hops);
  ok(`the hop (phone): ${HOPS} hops leave no SphereMesh job that no slot wants`, kept.length === 0, info.hop.hops);
  ok(`the hop (phone): after ${HOPS} hops the meshes alive in the page are within ${BYTES_TOL} bytes of before them`, after - before <= BYTES_TOL, info.hop.hops);
}

// ---- the phone: the deeper mesh's peak bytes ----
{
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
  await park(false);
  const meshed = await settled({ max: MESH_WAIT, until: `__cmwSteps().carryPre > 0 && ${MESHED} && ${DRAWN}` });
  const deep = (await meshes()).find((e) => e.deep);
  const pm = ((await ev('__cmwDeep()')).fade || {}).last;
  info.phone = { meshed: meshed.ok, deep, mask: pm && { ms: pm.ms, px: pm.px, size: await ev(`[document.getElementById('canvasL').width, document.getElementById('canvasL').height]`) } };
  const ring = (await meshes()).find((e) => e.slot.startsWith('__svRing|'));
  info.phone.peak = { deep: deep && deep.peak, ring: ring && ring.peak, ratio: deep && ring && ring.peak ? +(deep.peak / ring.peak).toFixed(2) : null };
  ok(`the phone: the deeper mesh publishes, its published bytes within SM_CPU_BYTES (${CPU_BYTES})`, meshed.ok && !!deep && deep.bytes > 0 && deep.bytes <= CPU_BYTES, info.phone);
  ok(`the phone: the deeper job's transient peak is at most ${PEAK_RATIO}x the ring's`, !!info.phone.peak.ratio && info.phone.peak.ratio <= PEAK_RATIO, info.phone.peak);
  ok(`the phone: the deeper job's transient peak is at most ${PEAK_CAP / 1e6} MB`, !!deep && deep.peak > 0 && deep.peak <= PEAK_CAP, info.phone.peak);
  info.phone.slices = { deep: deep && deep.maxSlice, ring: ring && ring.maxSlice };
  ok(`the phone: no slice of the deeper job or the ring's is over ${SLICE_CEIL} ms`, !!deep && !!ring && Math.max(deep.maxSlice || 0, ring.maxSlice || 0) <= SLICE_CEIL, info.phone.slices);
}
return { pass: fails.length === 0, fails, noCheck, info };
