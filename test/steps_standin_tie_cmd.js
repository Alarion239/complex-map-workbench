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
// - after the pass: no paper and no grey fill outside TIP_R (the far leaves' grey: the finer mesh fills none);
// - the pass moves the boundary only toward the linked frame: each bucket past 1 px holds no more pixels than before it;
// - the pixels past 4 px from the linked frame's boundary are under the case's bar, FAR_MAX (from runs of base and
//   this build: the larger of the largest + 2 SD and twice the largest, red on base);
// - no pop at link: the pixels the linked frame changes from the stand-in are no more after the pass than before it;
// - the pass's work is within its budget (__cmwSmPaneWork), and once the links land no pass is left running;
// - cost: the coarse and finer meshes' own ms to their first publication (their jobs' slices, the publication's phases
//   among them) with the pass are within COST_MS of the page with no pass; the clock reads the publication adds at a
//   budget's expiry (one before every 4th pending leaf it reads, SphereMesh's counts.expiryRead) cost under CLOCK_MS at
//   the page's measured cost of performance.now();
// - over the run, pooled across its cases: no pass slice over twice SM_SLICE (SLICE_CAP), judged where the 1-min load
//   is under the cores before and after the run (else not judged, with the load), and at most 1 % of the pass's slices
//   over SLICE_MS (with fewer than 100 slices, at most one). info.slices: each case's longest pass slice beside its
//   other jobs' longest; info.findings: a judged run's case whose pass slice is longer than those by over 2 ms;
// - at scale 360 (the cases where the pass leaves some): the drawn leaves a boundary crosses farther than half a CSS px
//   from their chords number at most TIE_OVER's (a ratchet, target 0: the leaves the pass cannot take up again, final
//   ones, #3773), with the publication's diagnostics on (__cmwSmDiag), a page of its own.
// info: the buckets before and after, the pass's work and slices, the times of the frames.
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const CAYLEY = { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true };
const P5 = { type: 'poly', params: { co: '1, 0, 0, 0, 1, 0' }, on: true };
const TIP_R = 40, EDGE_D = 90, SLICE_MS = 6, SLICE_CAP = 10, COST_MS = 75, CLOCK_MS = 1;
const os = process.mainModule.require('os'), CORES = os.cpus().length, load0 = os.loadavg()[0];
// (the bars: pixels past 4 px from the linked frame's boundary, by size, scale and device pixel ratio (below 2 takes
// 1's); and the ratchet's leaves, by size and dpr)
const FAR_MAX = { desk: { 90: { 1: 80, 2: 4910 }, 360: { 1: 5810, 2: 38810 } }, phone: { 90: { 1: 130, 2: 430 }, 360: { 1: 40, 2: 110 } } };
const TIE_OVER = { desk: { 1: 2600, 2: 2600 }, phone: { 1: 1700, 2: 1900 } };
const drawn = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const ENTRIES = `__cmwSphere().entries.filter((e) => /^__sv(All|Ring)\\|/.test(e.slot) && e.key.includes('|link+|'))`;
// (each animation frame at rest on the last plane: the finer frame before its pass (fine0: the finer meshes alone,
// none passed yet) and after it (fine: each one passed, or never past its budget), their pixels and meshes)
const SAMPLE = `(() => { const B = window.__tie = { t0: performance.now(), coarse: null, fine0: null, fine: null };
  // (a frame is copied canvas to canvas, and read after the links land: reading it here would allocate megabytes in the
  // frames the pass runs in, and their collection would land in its slices)
  const grab = () => { const c = document.getElementById('canvasL'), k = document.createElement('canvas'); k.width = c.width; k.height = c.height; k.getContext('2d').drawImage(c, 0, 0); return k; };
  const tick = () => { const q = __cmwSteps();
    if (!q.moving && q.carryPre > 0) {
      const es = __cmwSphere().entries.filter((e) => /^__sv(All|Ring)\\|/.test(e.slot)), coarse = es.filter((e) => e.key.includes('|link|')), fine = es.filter((e) => e.key.includes('|link+|'));
      const job = (e) => ({ slot: e.slot.split('|')[0], ms: e.ms, slices: e.slices, maxSlice: e.maxSlice, expiryRead: e.expiryRead || 0 });
      if (!B.coarse && coarse.length >= 2 && !fine.length) B.coarse = { t: performance.now() - B.t0, m: coarse.map(job) };
      if (!B.fine0 && fine.length >= 2 && !coarse.length) { B.fine0 = { t: performance.now() - B.t0, view: fine[0].view, m: fine.map(job) }; B.px0 = grab(); }
      if (B.fine0 && !B.fine && fine.length >= 2 && (__cmwSmPaneWork() === 0 || fine.every((e) => e.pane || !e.partial))) { B.fine = { t: performance.now() - B.t0, m: fine.map((e) => ({ slot: e.slot.split('|')[0], pane: e.pane, paneSlices: e.paneSlices, filled: e.filled || 0 })) }; B.px1 = grab(); }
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
  const of = (a) => { const b = [0, 0, 0, 0, 0, 0, 0]; let paper = 0, grey = 0, off = 0;
    for (let p = 0; p < N; p++) { if (tip(p)) continue; const i = 4 * p;
      if (a[i] >= 249 && a[i + 1] >= 250 && a[i + 2] >= 250) paper++;
      if (Math.abs(a[i] - wy) <= 2 && Math.abs(a[i + 1] - wy) <= 2 && Math.abs(a[i + 2] - wy) <= 2) grey++;
      if (dd(a, i, L, i) <= ${EDGE_D}) continue; off++; const d = D[p]; b[d <= 0.5 ? 0 : d <= 1 ? 1 : d <= 2 ? 2 : d <= 4 ? 3 : d <= 8 ? 4 : d <= 16 ? 5 : 6]++; }
    return { b, paper, grey, off }; };
  const hash = (d) => { let h = 0; for (let i = 0; i < d.length; i++) h = (h * 31 + d[i]) >>> 0; return h; };
  const px = (k) => k.getContext('2d').getImageData(0, 0, W, H).data, p0 = px(B.px0), p1 = px(B.px1);
  return { W, H, dpr: devicePixelRatio, before: of(p0), after: of(p1), hash0: hash(p0) }; })()`;

// (one scene's page; a page whose sampler sees no frame in its wait is loaded once more (#3808's miss))
async function scene(w, h, mobile, s, setup) {
  const r = await scene1(w, h, mobile, s, setup);
  return r.M ? r : scene1(w, h, mobile, s, setup);
}
async function scene1(w, h, mobile, s, setup) {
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
  await ev('__cmwSteps({ go: __cmwSteps().planes.length - 1, now: true }), 1');
  await settled({ max: 200000, until: '!!window.__tie.fine || performance.now() - window.__tie.t0 > 180000', only: true });
  const B = await ev('({ coarse: window.__tie.coarse, fine0: window.__tie.fine0, fine: window.__tie.fine })');
  await ev('(GLR.holdLinks(false), 1)');
  await settled({ max: 120000, until: drawn }); await settled({});
  const M = B.fine0 && B.fine ? await ev(MEASURE) : null;
  const long = await ev('(__cmwSphere().stats.long || []).slice(-20)');
  const left = await ev(`__cmwSphere().jobs.filter((j) => /^__sv(All|Ring)\\|/.test(j.slot) && j.key.includes('|link+|')).length`);
  return { B, M, left, long };
}

const DRAWN_BY = { v: undefined };
// (performance.now()'s cost in the page, ms a call; the pass's slices over the run: number, over SLICE_MS, longest)
const NOW = '(() => { const n = 200000, t0 = performance.now(); let x = 0; for (let i = 0; i < n; i++) x += performance.now(); return (performance.now() - t0) / n + 0 * x; })()';
let NOW_MS = null;
const SL = { n: 0, over6: 0, max: 0 };
info.slices = {}; info.findings = [];
const sum = (m, k) => (m || []).reduce((a, e) => a + (e[k] || 0), 0);
for (const [size, w, h, mobile] of [['desk', 1200, 800, false], ['phone', 390, 844, true]]) for (const s of [90, 360]) {
  const name = `${size}, scale ${s}`;
  const off = await scene(w, h, mobile, s, '__cmwSmPaneWork(0), __cmwSmDiag(false), 1');
  const on = await scene(w, h, mobile, s, `__cmwSmPaneWork(null), __cmwSmDiag(false), 1`);
  if (DRAWN_BY.v === undefined) DRAWN_BY.v = info.drawnBy = await ev("(() => { try { const g = GLR.gl, x = g && g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : null; } catch (e) { return null; } })()");
  if (NOW_MS === null) { NOW_MS = await ev(NOW); info.nowNs = +(NOW_MS * 1e6).toFixed(1); }
  const work = await ev('__cmwSmPaneWork()'), dpr = await ev('devicePixelRatio'), d = dpr < 2 ? 1 : 2;
  const I = info[name] = { dpr, budget: work, off: off.M && { b: off.M.before.b, hash: off.M.hash0, t: off.B.fine0.t }, before: on.M && on.M.before, after: on.M && on.M.after, fine: on.B.fine, t0: on.B.fine0 && on.B.fine0.t, left: on.left, long: on.long };
  if (!ok(`${name}: the finer stand-in is drawn before and after its pass (dpr ${dpr})`, !!on.M && !!off.M, { on: on.B, off: off.B })) continue;
  const A = on.M.after, P = on.M.before;
  ok(`${name}: the finer frame before the pass is the one with no pass, pixel for pixel`, on.M.hash0 === off.M.hash0, [on.M.hash0, off.M.hash0]);
  ok(`${name}: after the pass no paper and no grey fill outside ${TIP_R} px of w = 1`, A.paper === 0 && A.grey === 0, A);
  ok(`${name}: the pass moves the boundary only toward the linked frame's: no bucket past 1 px holds more pixels after it`, A.b.slice(2).every((x, i) => x <= P.b[i + 2]), { before: P.b, after: A.b });
  const far = A.b[4] + A.b[5] + A.b[6], bar = FAR_MAX[size][s][d];
  ok(`${name}: after the pass, at most ${bar} pixels lie farther than 4 px from the linked frame's boundary (dpr ${dpr})`, far <= bar, { far, after: A.b });
  ok(`${name}: no pop at link: the linked frame changes no more pixels from the stand-in after the pass than before it`, A.off <= P.off, { before: P.off, after: A.off });
  const wk = on.B.fine.m.map((m) => (m.pane ? m.pane.work : 0));
  ok(`${name}: the pass's work is within its budget (${work})`, wk.every((x) => x <= work), wk);
  // (cost: CPU to the first publications, with the pass and without, the same page's; wall times beside them)
  const cost = { coarse: [sum(on.B.coarse && on.B.coarse.m, 'ms'), sum(off.B.coarse && off.B.coarse.m, 'ms')], finer: [sum(on.B.fine0.m, 'ms'), sum(off.B.fine0.m, 'ms')],
    slices: { coarse: [sum(on.B.coarse && on.B.coarse.m, 'slices'), sum(off.B.coarse && off.B.coarse.m, 'slices')], finer: [sum(on.B.fine0.m, 'slices'), sum(off.B.fine0.m, 'slices')] },
    wall: { coarse: [on.B.coarse && on.B.coarse.t, off.B.coarse && off.B.coarse.t], finer: [on.B.fine0.t, off.B.fine0.t] } };
  I.cost = cost;
  ok(`${name}: the coarse and finer meshes' ms to their first publication are within ${COST_MS} ms of the page with no pass`, !!on.B.coarse && !!off.B.coarse && cost.coarse[0] - cost.coarse[1] <= COST_MS && cost.finer[0] - cost.finer[1] <= COST_MS, cost);
  const reads = sum(on.B.coarse && on.B.coarse.m, 'expiryRead') + sum(on.B.fine0.m, 'expiryRead'), clock = (reads / 4) * NOW_MS;
  I.clock = { reads, ms: +clock.toFixed(3) };
  ok(`${name}: the publications' clock reads at the budgets' expiry cost under ${CLOCK_MS} ms`, clock < CLOCK_MS, I.clock);
  const ps = on.B.fine.m.map((m) => m.paneSlices).filter(Boolean);
  for (const q of ps) { SL.n += q.n; SL.over6 += q.over6; SL.max = Math.max(SL.max, q.max); }
  const others = Math.max(...(on.B.coarse ? on.B.coarse.m : []).map((e) => e.maxSlice || 0), ...on.B.fine0.m.map((e) => e.maxSlice || 0), 0);
  info.slices[name] = { pass: Math.max(0, ...ps.map((q) => q.max)), others, n: sum(ps, 'n'), over6: sum(ps, 'over6') };
  ok(`${name}: once the links land no pass is left running`, on.left === 0, on.left);
  if (s === 360) {
    const diag = await scene(w, h, mobile, s, '__cmwSmPaneWork(null), __cmwSmDiag(true), 1');
    await ev('__cmwSmDiag(false), 1');
    const over = diag.B.fine ? diag.B.fine.m.reduce((a, m) => a + (m.pane && m.pane.tie ? m.pane.tie.over : 0), 0) : null;
    I.tie = diag.B.fine && diag.B.fine.m.map((m) => m.pane && m.pane.tie);
    ok(`${name}: at most ${TIE_OVER[size][d]} drawn leaves a boundary crosses lie farther than half a CSS px from their chords (a ratchet)`, over !== null && over <= TIE_OVER[size][d], I.tie);
  }
}
// (the slices, pooled over the run's cases, under the load guard)
const load1 = os.loadavg()[0], judged = load0 < CORES && load1 < CORES;
Object.assign(info.slices, { pooled: { ...SL, max: +SL.max.toFixed(1) }, load: [+load0.toFixed(2), +load1.toFixed(2)], cores: CORES, judged });
if (judged) {
  ok(`no pass slice over ${SLICE_CAP} ms (twice SM_SLICE), over the run`, SL.max <= SLICE_CAP, info.slices.pooled);
  for (const [k, v] of Object.entries(info.slices)) if (v && v.pass !== undefined && v.pass > v.others + 2) info.findings.push(`${k}: the pass's longest slice, ${v.pass} ms, is over 2 ms longer than its other jobs' longest, ${v.others} ms`);
} else info.notJudged = `the ${SLICE_CAP} ms cap is not judged here (load ${load0.toFixed(2)}, ${load1.toFixed(2)} for ${CORES} cores)`;
ok(`at most 1 % of the pass's slices over ${SLICE_MS} ms over the run (with fewer than 100, at most one)`, SL.n > 0 && SL.over6 <= (SL.n < 100 ? 1 : 0.01 * SL.n), info.slices.pooled);
return { pass: fails.length === 0, fails, info };
