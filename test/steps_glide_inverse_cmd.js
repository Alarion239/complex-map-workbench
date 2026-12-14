// The steps view's glide frames between two planes, drawn per pixel by the inverse pass of the step's homotopy:
// - the default example (exp, then a Möbius map), parked between planes z and w₁ at u = 0.25, 0.5, 0.75: the frame is
//   the inverse pass's (__cmwSteps().glide.path), and matches a CPU reference: at a grid of pixels w, the front point z
//   of plane z with H_u(z) = w (Newton's method from seeds over the window; the front one by the inverse pass's own
//   sheet key), coloured as plane z's parked frame colours z; away from the colour lines (a pixel whose neighbourhood,
//   in the parked frame about z or in the glide's frame about w, spans more than 12 levels), more than 6 levels off in a
//   channel on at most 0.2 % of the pixels (the exact images' tolerance, steps_carry_cmd);
// - at u = 0.001 and 0.999 the frame is the parked plane's: within the same tolerance away from the lines, and on the
//   whole frame a mean within 1.5 levels (the colour lines move by a fraction of a pixel there);
// - the fallback, per step: a step whose homotopy is the straight line (a non-analytic formula, added after the
//   default's two) takes the carried mesh; the Mountain King's glide from z to u takes the inverse pass (its homotopy
//   runs a Möbius path, then a power path), its glide from u to F the carried mesh (its formula has no inverse).
// - the NEWT roots pass (the partial sum of the exponential) draws in the glide's frames without reading GL state back.
// - (z - i)/(z + i), then z^3, gliding w1 -> w2 Everywhere (x = 1.47, 1.82, 1.98): the inverse pass composites the two or
//   three points over each w at the frame's opacity, and held_frames' judge, compositing them the same way, passes.
// - a formula recognised as a chain whose sub-step has no exact ops, z^3 - 2z + 1 (u = 0.25, 0.5, 0.75): the inverse
//   pass, and the CPU reference within the same tolerance (#1693, #1805);
// - Γ(z) + 1 with the disc of radius 0.9, Inside regions (#3478): Γ's Newton op, seeded about the disc alone, misses
//   the disc's points over w from u 0.3 (the seed check, glideSeedStep), so the carried meshes draw its glide, with the
//   reason; at u = 0.25 and 0.4 the frame leaves at most HOLE_MAX of the disc's image as paper (the image by the glide's
//   own map, H_u of a grid of the disc's points: the pixels they land on), where the Newton op's frame left 48 % at 0.4.
// - a Repeat × N whose block step has no exact ops (inverse Joukowski three times; [exp, inverse Joukowski] twice): the
//   inverse pass, its NEWT op
//   walking the block step's own homotopy.
// - a formula typed in the place of another with the same inverse ops (z exp(z), then sin(z)/z) glides with its own
//   inverse program: its frame is the one a fresh page draws.
// The thread is set directly (__cmwSteps({ x })): a park near a plane snaps onto it.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views shard (ci/browser_shards.js).
// Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const BASE = `http://localhost:${PORT}`;
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const names = exampleNames();
const { GI_REF, grab, judge } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const { holdIdle, releaseIdle } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'idle_queue.js'), 'utf8'))({ ev });
const ready = () => settled({ max: 60000, until: 'typeof __cmwExample === "function" && typeof __cmwSteps === "function" && !!window.GLR && !!document.querySelector("#svStrip")' });
// (the page's helpers: the left pane's pixels, and the comparison of a frame with the CPU reference; the pixel compare,
// __pxDiff, is test/lib/pixel_diff.js's, which GI_REF defines)
const HELP = `window.__gi = window.__gi || {};
window.__giGrab = () => { const cv = document.querySelector('#canvasL'), c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const g = c.getContext('2d'); g.drawImage(cv, 0, 0); return { W: c.width, H: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; };
window.__giStat = (A, B) => { const q = __pxDiff(A.d, B.d, { tol: 6 }); return { n: q.n, max: q.max, mean: +q.chMean.toFixed(3), over: +q.frac.toFixed(5) }; };
window.__giSmooth = (A, B) => { const q = __pxDiff(A.d, B.d, { W: A.W, H: A.H, tol: 6, step: 3, edge: [3, 3], away: 12 }); return { n: q.n, over: +q.frac.toFixed(5) }; };
${GI_REF}
1`;
// the frame at thread place x, once a frame there was drawn (by either path), and its record
// (max: a software renderer takes minutes over a frame of the Mountain King's plane F; ms: until that frame)
const at = async (x, want, max = 60000) => {
  const t0 = Date.now();
  await ev(`__cmwSteps({ x: ${x} }), 1`);
  const until = `(() => { const g = __cmwSteps().glide; return !!g && Math.abs(${Math.floor(x)} + g.u - ${x}) < 1e-9 && ${want ? `g.path === '${want}'` : 'true'}; })()`;
  await settled({ max, until });
  const ms = Date.now() - t0;
  await ev('await new Promise((r) => setTimeout(r, 1500)), 1');
  const g = await ev('(() => { const g = __cmwSteps().glide; return g ? { b: g.b, u: g.u, path: g.path, reason: g.reason } : null; })()');
  return g && Object.assign(g, { ms });
};
const park = async (k) => {
  await ev(`__cmwSteps({ park: ${k} }), 1`);
  await settled({ max: 60000, until: `__cmwSteps().x === ${k}` });
  await ev('await new Promise((r) => setTimeout(r, 2500)), 1');
};

await view(1440, 900, false, false);
// ---- the default example: exp, then (z - 1)/(z + 1) ----
await go(`${BASE}/test.html?ns=gi${Date.now()}&lang=en&view=steps`);
await ready();
await ev(HELP);
await ev('__cmwSteps({ bare: true }), 1');
await park(0); await ev('window.__gi.p0 = __giGrab(), 1');
await park(1); await ev('window.__gi.p1 = __giGrab(), 1');
for (const u of [0.25, 0.5, 0.75]) {
  const g = await at(u, 'inverse');
  const r = await ev('__giRef(window.__gi.p0, __giGrab(), 6, 8)');
  info[`default u ${u}`] = { g, r };
  ok(`default, z → w₁ at u = ${u}: drawn by the inverse pass`, !!g && g.path === 'inverse' && g.b === 1, g);
  ok(`default, z → w₁ at u = ${u}: the CPU reference's colours away from the lines (> 6 on <= 0.2 %)`, r.n > 2000 && r.over <= 0.002, r);
}
for (const [x, ref] of [[0.001, 'p0'], [0.999, 'p1']]) {
  const g = await at(x, 'inverse');
  const r = await ev(`(() => { const F = __giGrab(); return { all: __giStat(F, window.__gi.${ref}), smooth: __giSmooth(F, window.__gi.${ref}) }; })()`);
  info[`default x ${x}`] = { g, r };
  ok(`default at x = ${x}: drawn by the inverse pass`, !!g && g.path === 'inverse', g);
  ok(`default at x = ${x}: the parked plane's frame (away from the lines > 6 on <= 0.2 %; mean <= 1.5 on the whole frame)`, r.smooth.n > 10000 && r.smooth.over <= 0.002 && r.all.mean <= 1.5, r);
}

// a step whose homotopy is the straight line (a formula that is not analytic) put after the Möbius map: its glide
// takes the carried mesh
{
  await ev(`__cmwAddStep('custom', { expr: 'z+0.2*conj(z)', cut: 180 }), 1`);
  await ev('await new Promise((r) => setTimeout(r, 2000)), 1');
  const g = await at(2.5, 'mesh');
  info.lin = g;
  ok('a non-analytic formula after the Möbius map: its straight-line glide takes the carried mesh', !!g && g.b === 3 && g.path === 'mesh', g);
}

// ---- formulas recognised as chains whose sub-step has no exact ops: their NEWT op walks that sub-step's homotopy ----
// - z^3 - 2z + 1 is z^3 - 2z, then + 1: z^3 - 2z by every root (a polynomial NEWT op) to u = 0.5, then that cubic at
//   t = 1 by its roots and the sum's path (#1693); the GPU polishes and checks the roots on the op's own polynomial
//   (#1805);
// - Γ(z) + 1 is Γ, then + 1: at u = 0.25 Γ's homotopy at 0.5 by Newton (a NEWT op that is not polynomial), which walks
//   that sub-step's own homotopy, not the formula's at the op's t (#1805).
// Each is drawn by the inverse pass and matches the CPU reference within the default example's tolerance (a disc, as
// ci/fxc_size's survey types it; Γ's grid of pixels every 3 px, as its image covers a small part of the pane)
for (const [expr, us, step] of [['z^3-2z+1', [0.25, 0.5, 0.75], 8]]) {
  const ns = 'gc' + Date.now();
  await loadView('steps', ns, { shapes: [{ id: 's1', kind: 'disc', c: [0, 0], r: 0.9, ci: 0, visible: true }], steps: [{ type: 'custom', params: { expr, cut: 180 }, on: true }] });
  await go(`${BASE}/test.html?ns=${ns}&lang=en&view=steps`);
  await ready();
  await ev(HELP);
  await ev('__cmwSteps({ bare: true }), 1');
  await park(0); await ev('window.__gi.p0 = __giGrab(), 1');
  for (const u of us) {
    const g = await at(u, 'inverse', 120000);
    const r = await ev(`__giRef(window.__gi.p0, __giGrab(), 6, ${step})`, 120000);
    info[`${expr} u ${u}`] = { g, r };
    ok(`${expr}, z → w₁ at u = ${u}: drawn by the inverse pass`, !!g && g.path === 'inverse' && g.b === 1, g);
    ok(`${expr}, z → w₁ at u = ${u}: the CPU reference's colours away from the lines (> 6 on <= 0.2 %)`, r.n > 400 && r.over <= 0.002, r);
  }
}

// ---- Γ(z) + 1: a step's glide whose Newton op's seeds miss the region's points takes the carried meshes ----
{
  // (HOLE_GRID: the disc's points a side, enough that each pixel of its image at u 0.4 is landed on)
  const HOLE_MAX = 0.001, HOLE_GRID = 1200, R = 0.9;
  const ns = 'gg' + Date.now();
  await loadView('steps', ns, { shapes: [{ id: 's1', kind: 'disc', c: [0, 0], r: R, ci: 0, visible: true }], steps: [{ type: 'custom', params: { expr: 'gamma(z)+1', cut: 180 }, on: true }] });
  await go(`${BASE}/test.html?ns=${ns}&lang=en&view=steps`);
  await ready();
  await ev(HELP);
  await ev('__cmwSteps({ bare: true }), 1');
  // (at rest on z with its glides made ready, the seed check among them: svReady's inverse part)
  await park(0);
  await settled({ max: 120000, until: '__cmwSteps().ready.ready && __cmwSteps().invWarm' });
  for (const u of [0.25, 0.4]) {
    const g = await at(u, 'mesh', 120000);
    // (the disc's image: the pixels H_u of a grid of its points lands on, a margin of 2 px off the canvas' edge; the
    // frame's holes, those of them it leaves as the paper, Inside regions' colour outside the regions)
    const h = await ev(`(() => {
      const g = __cmwSteps().glide, H = g.H, v = g.view, F = __giGrab(), dpr = F.W / g.w, N = ${HOLE_GRID}, R = ${R};
      const ph = __cmwLook(__cmwShapes().shapes[0].id, 'L').plane, paper = [1, 3, 5].map((i) => parseInt(ph.slice(i, i + 2), 16));
      const hit = new Uint8Array(F.W * F.H);
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
        const x = -R + 2 * R * (i + 0.5) / N, y = -R + 2 * R * (j + 0.5) / N;
        if (x * x + y * y >= R * R * 0.98) continue;
        const w = H({ re: x, im: y });
        if (!isFinite(w.re) || !isFinite(w.im)) continue;
        const px = Math.floor(((w.re - v.cx) * v.s + g.w / 2) * dpr), py = Math.floor((g.h / 2 - (w.im - v.cy) * v.s) * dpr);
        if (px >= 2 && py >= 2 && px < F.W - 2 && py < F.H - 2) hit[py * F.W + px] = 1;
      }
      let n = 0, holes = 0;
      for (let k = 0; k < hit.length; k++) if (hit[k]) { n++; const o = 4 * k; if (Math.max(Math.abs(F.d[o] - paper[0]), Math.abs(F.d[o + 1] - paper[1]), Math.abs(F.d[o + 2] - paper[2])) <= 6) holes++; }
      return { n, holes, share: +(holes / Math.max(1, n)).toFixed(5) };
    })()`, 120000);
    info[`gamma(z)+1 u ${u}`] = { g, h };
    ok(`gamma(z)+1, z → w₁ at u = ${u}: the carried meshes, as its Newton op's seeds miss the disc's points`, !!g && g.path === 'mesh' && g.b === 1 && /^a region whose points the Newton op's seeds miss/.test(g.reason || ''), g);
    ok(`gamma(z)+1, z → w₁ at u = ${u}: the disc's image has no holes (at most ${HOLE_MAX * 100} % of it the paper)`, h.n > 10000 && h.share <= HOLE_MAX, h);
  }
}

// ---- a Repeat × N whose block step has no exact ops: its NEWT op walks that block step's homotopy, as its program names
// the block's homotopies (cxs<k>r<j>, j < len) ----
// the inverse Joukowski map repeated 3 times (len 1) on its glide z → w₁ at u = 0.4 and 0.6, inside its second one (the
// NEWT op of sequence step 1, block step 0), and the block [exp, inverse Joukowski] twice (len 2: inverse Joukowski, exp,
// inverse Joukowski) on its glide w₁ → w₂ at u = 0.2, inside its first inverse Joukowski map (sequence step 0, block step
// 1): each frame is drawn by the inverse pass, so its program
// compiles. (Past 2/3 of the glide these chains need more families than the pass holds and take the carried mesh)
for (const [steps, b, us] of [[[{ type: 'ijouk', repeat: { n: 3, len: 1 } }], 1, [0.4, 0.6]], [[{ type: 'exp' }, { type: 'ijouk', repeat: { n: 2, len: 2 } }], 2, [0.2]]]) {
  const ns = 'gr' + Date.now(), name = `${steps.map((st) => st.type).join(', ')} repeated (len ${steps[steps.length - 1].repeat.len})`;
  await loadView('steps', ns, { shapes: [{ id: 's1', kind: 'disc', c: [0, 0], r: 0.9, ci: 0, visible: true }], steps: steps.map((st) => ({ ...st, on: true })) });
  await go(`${BASE}/test.html?ns=${ns}&lang=en&view=steps`);
  await ready();
  await ev(HELP);
  await ev('__cmwSteps({ bare: true }), 1');
  for (const u of us) {
    const g = await at(b - 1 + u, 'inverse', 120000);
    info[`${name} x ${b - 1 + u}`] = g;
    ok(`${name}, glide ${b} at u = ${u}: drawn by the inverse pass`, !!g && g.path === 'inverse' && g.b === b, g);
  }
}

// ---- the fallback, per step ----
{
  const ex = names.indexOf('In the Hall of the Mountain King');
  ok('the Mountain King example is found', ex >= 0, names.length);
  await go(`${BASE}/test.html?ns=gk${Date.now()}&lang=en&view=steps`);
  await ready();
  await ev(`__cmwExample(${ex}), 1`);
  await ev('await new Promise((r) => setTimeout(r, 3000)), 1');
  for (const [x, want] of [[0.3, 'inverse'], [0.7, 'inverse'], [1.5, 'mesh']]) {
    const g = await at(x, want, x > 1 ? 300000 : 60000);
    info[`king x ${x}`] = g;
    ok(`Mountain King at x = ${x}: ${want === 'inverse' ? 'the inverse pass' : 'the carried mesh (no inverse of the step)'}`, !!g && g.path === want, g);
  }
}
// ---- a NEWT glide draws the window's image: zeta ----
// ζ has no exact inverse, so its glide runs Newton members from seeds over the window part of the shape. The share of
// the left pane that is not paper (every channel above INK_PAPER) at u = 0.25, 0.5, 0.75 stays above the floors, each
// above what a ladder seeded about w / (1 - t) draws (a third to a half of it)
{
  // (FRAME_MS: a software renderer takes minutes over a zeta frame)
  const INK_PAPER = 240, FRAME_MS = 600000, floor = { 0.25: 0.045, 0.5: 0.065, 0.75: 0.07 };
  const ex = names.indexOf('Zeros of the zeta function');
  ok('the zeta example is found', ex >= 0, names.length);
  await go(`${BASE}/test.html?ns=gz${Date.now()}&lang=en&view=steps`);
  await ready();
  await ev(`__cmwExample(${ex}), 1`);
  await adopted();
  await ev("__cmwSteps({ bare: true, scope: 'in' }), 1");
  // (the prestart's idle warm draw lands in the GL canvas next to whichever frame is requested while it runs: the
  // frames are measured once the prestart is done)
  await settled({ max: 120000, until: '__cmwSteps().ready.ready' });
  // (the machine a red came from: the renderer, the cores that share its load, the pane's pixels, in every zeta row's detail)
  const machine = await ev(`(() => { const g = document.createElement('canvas').getContext('webgl2'), d = g && g.getExtension('WEBGL_debug_renderer_info'), c = document.querySelector('#canvasL'); return { renderer: g ? String(g.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : g.RENDERER)) : 'none', cores: navigator.hardwareConcurrency, dpr: devicePixelRatio, pane: c.width + 'x' + c.height }; })()`);
  info['zeta machine'] = machine;
  for (const x of [0.25, 0.5, 0.75]) {
    const g = await at(x, 'inverse', FRAME_MS);
    const share = await ev(`(() => { const c = document.querySelector('#canvasL'), k = document.createElement('canvas'); k.width = c.width; k.height = c.height; const q = k.getContext('2d'); q.drawImage(c, 0, 0); const d = q.getImageData(0, 0, k.width, k.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (!(d[i] > ${INK_PAPER} && d[i + 1] > ${INK_PAPER} && d[i + 2] > ${INK_PAPER})) n++; return n / (d.length / 4); })()`);
    info[`zeta x ${x}`] = { g, share };
    ok(`zeta at x = ${x}: the inverse pass draws at least ${floor[x]} of the pane`, !!g && g.path === 'inverse' && share >= floor[x], { g, share, floor: floor[x], machine });
  }
  // (the source window moved to where the strip's image near its pole z = 1 lies, Im -2.8 to 13.8: most of the true image there
  // is the pole's, which the ladder's seeds do not reach; the pole member draws it)
  const POLE_FLOOR = { 0.5: 0.4, 0.75: 0.4 };
  await ev("__cmwSet('srcView', { cx: 0.5, cy: 5.5, s: 40 }), 1");
  for (const x of [0.5, 0.75]) {
    const g = await at(x, 'inverse', FRAME_MS);
    const share = await ev(`(() => { const c = document.querySelector('#canvasL'), k = document.createElement('canvas'); k.width = c.width; k.height = c.height; const q = k.getContext('2d'); q.drawImage(c, 0, 0); const d = q.getImageData(0, 0, k.width, k.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (!(d[i] > ${INK_PAPER} && d[i + 1] > ${INK_PAPER} && d[i + 2] > ${INK_PAPER})) n++; return n / (d.length / 4); })()`);
    info[`zeta pole window x ${x}`] = { g, share };
    ok(`zeta over its pole's image at x = ${x}: the inverse pass draws at least ${POLE_FLOOR[x]} of the pane`, !!g && g.path === 'inverse' && share >= POLE_FLOOR[x], { g, share, floor: POLE_FLOOR[x], machine });
  }
}
// ---- a scrub right after load, before step b's pole tracks exist (zeta) ----
// The first frame of a scrub made at once (no wait for ready.ready) is the held frame, pixel-equal to plane z's parked
// frame, or drawn by the inverse pass with the share of its floor; never a frame below the floor. The first frame at rest
// after it leaves no hold behind, the hold ends once the tracks exist, and a glide with an exact inverse (z squared) is
// never held, nor one Everywhere through a polynomial step inverted by every root after no step with a pole (the partial
// sum of the exponential: its map has no pole at any t, so no tracks to wait for); the same step after 1/z, whose pole
// the glide's map keeps, is held. For such a glide with no pole (the partial sum, and z squared's root power) the idle
// job makes no tracks, and its key mid-glide holds plane 1's points alone, even with whole tracks made for it.
{
  const INK_PAPER = 240, FRAME_MS = 600000, FIRST_MS = 120000, HELD_DIFF = 6, HELD_OVER = 0.002, HELD_FAR = 10 * HELD_OVER, FRAME_SEARCH_MS = 0.001;
  const FLOOR = { 0.25: 0.045, 0.5: 0.065, 0.75: 0.07 };
  // (z² on the quarter plane, a scene loaded as a tour scene is)
  const SQ_SCENE = { shapes: [{ kind: 'sector', c: [0, 0], r: 0, t1: 0, t2: 90 }, { kind: 'pgrid', c: [0, 0], r: 2, nc: 4, nr: 16 }], steps: [{ type: 'pown', params: { n: 2 } }] };
  const ex = names.indexOf('Zeros of the zeta function'), sq = SQ_SCENE, ps = names.indexOf('Partial sums of the exponential');
  ok('the zeta and the partial sums examples are found', ex >= 0 && ps >= 0, names.length);
  // (the control for the hold: the page's idle moments come at once, as on a fast machine, so the idle job would end the tracks'
  // hold within a frame or two of every scrub below, if the checks did not hold it; installed for the pages of this block)
  const eager = await send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.requestIdleCallback = (f) => setTimeout(() => f({ timeRemaining: () => 50, didTimeout: false }), 0);' });
  const SHARE = `(() => { const c = document.querySelector('#canvasL'), k = document.createElement('canvas'); k.width = c.width; k.height = c.height; const q = k.getContext('2d'); q.drawImage(c, 0, 0); const d = q.getImageData(0, 0, k.width, k.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (!(d[i] > ${INK_PAPER} && d[i + 1] > ${INK_PAPER} && d[i + 2] > ${INK_PAPER})) n++; return n / (d.length / 4); })()`;
  // (the example, then every pole track dropped and the scrub to x in one page call: no idle moment makes tracks in
  // between, as right after load; a frame's own pole search gets FRAME_SEARCH_MS, as on a machine too slow to finish it)
  // (the hold the checks read is the tracks' (svHoldB): it ends when the idle job makes them, which on a fast machine is within
  // a few frames of the scrub. So the links are done (a link under way holds the frame for another reason, as a GPU's late
  // ones do) and the idle job has ended before the tracks are dropped, and with hold the page's idle moments are held
  // until releaseIdle: the hold then lasts as long as the checks need, on any machine)
  const load = async (example, x, scope = 'in', hold = false) => {
    await go(`${BASE}/test.html?ns=gh${Date.now()}&lang=en&view=steps`);
    await ready();
    await ev(HELP);
    await ev(typeof example === 'object' ? `__cmwScene(${JSON.stringify(example)}), 1` : `__cmwExample(${example}), 1`);
    // (the chain adopted before the scope is set: the steps view opens on the example's own scope when it takes the
    // view (Views.svOf), which can land after a scope set at once and put it back, as on Chrome without its native
    // Vulkan flags; #2683)
    await adopted();
    await ev(`__cmwSteps({ bare: true, scope: '${scope}' }), 1`);
    await settled({ max: 120000, until: '__cmwSteps().ready.ready && GLR.pendingLinks === 0 && !__cmwSvKey().busy' });
    const kept = await ev('__cmwSteps().scope');
    ok(`a page loaded for a scrub keeps the scope it was set to (${scope})`, kept === scope, kept);
    if (hold) await holdIdle();
    await ev(`__cmwSteps({ poleFrameMs: ${FRAME_SEARCH_MS}, dropTracks: true, x: ${x} }), 1`);
  };
  // the first frame after the scrub to x: the page's canvas then, its share, and the thread's record
  const first = async (x, scrubbed) => {
    if (!scrubbed) await ev(`__cmwSteps({ x: ${x} }), 1`);
    // (links done first: a frame held for a link under way is not the held frame the checks tell the tracks' hold from)
    await settled({ max: FIRST_MS, until: `GLR.pendingLinks === 0 && (() => { const s = __cmwSteps(), g = s.glide; return !!s.hold || (!!g && Math.abs(${Math.floor(x)} + g.u - ${x}) < 1e-9); })()` });
    const r = await ev(`(() => { const s = __cmwSteps(), g = s.glide; window.__gi.f = __giGrab(); return { hold: s.hold || 0, ready: s.ready.ready, g: g && { u: g.u, path: g.path }, share: ${SHARE} }; })()`);
    return r;
  };
  // the held frame's test: plane z's parked frame, measured once the frames are parked
  // (the page's bare hook strips the points and outlines from the carry core's frames only; plane z's parked frame is the
  // classic core's and keeps them, so the held frame is drawn again with them, in the same held state, to be compared)
  const heldFrame = async () => {
    const again = await ev(`(async () => { __cmwSteps({ bare: false }); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); window.__gi.f = __giGrab(); return __cmwSteps().hold || 0; })()`);
    ok('the held frame is drawn again with its overlays while the hold lasts', again > 0, again);
    // (the first frame at rest on plane z leaves no hold behind while the held glide's tracks are still missing: they are
    // dropped as the thread parks, and the hold is read in the animation frame that draws plane z, right after the left
    // pane's own callback, before an idle moment can make them)
    const rest = await ev(`(async () => { __cmwSteps({ dropTracks: true, park: 0 }); for (let k = 0; k < 60; k++) { await new Promise((r) => requestAnimationFrame(r)); const s = __cmwSteps(); if (s.x === 0 && s.core === 'still') return s.hold; } return 'no frame at rest'; })()`);
    ok('the first frame at rest on plane z after the hold leaves no hold behind (hold 0)', rest === 0, rest);
    await park(0);
    return heldOver();
  };
  // (a glide to plane b with no pole at any t, once the idle job has ended: its tracks' next step (0: none made) and its
  // key's points at u = 1/2 with whole tracks made for it, against plane b's own; an entire map's tracks can hold points
  // where |F| passes 1e8, which no key takes: the partial sum's, near 34.6 ± 21.7i)
  const noTracks = async (b) => {
    await settled({ max: 120000, until: '__cmwSteps().ready.ready && !__cmwSvKey().busy' });
    const idle = (await ev(`__cmwSvKey(${b}, 0.5)`)).tracks, key = (await ev(`__cmwSvKey(${b}, 0.5, true)`)).sing, rest = (await ev(`__cmwSvKey(${b})`)).sing;
    const pts = (L) => JSON.stringify(L.map((p) => p.join(',')).sort());
    return { idle, key, rest, ok: idle.k === 0 && pts(key) === pts(rest) };
  };
  const heldOver = () => ev(`(() => { const A = window.__gi.f, B = __giGrab(); return __pxDiff(A.d, B.d, { tol: ${HELD_DIFF} }).frac; })()`);
  for (const x of [0.25, 0.5, 0.75]) {
    await load(ex, x, 'in', true);
    const r = await first(x, true);
    const over = await heldFrame();
    const held = over <= HELD_OVER, inv = !!r.g && r.g.path === 'inverse' && r.share >= FLOOR[x];
    info[`zeta scrub at once x ${x}`] = { r, over };
    if (x === 0.5) {
      // (control: the held frame is not plane w₁'s parked frame, so a mismatch over the frame fails the comparison)
      await park(1);
      const other = await heldOver();
      info['zeta held vs plane w1'] = other;
      ok(`the held frame differs from plane w₁'s parked frame on more than ${HELD_FAR} of the pane (the comparison can fail)`, other > HELD_FAR, other);
      await park(0);
    }
    ok(`zeta scrubbed at once to x = ${x}: the first frame is the held frame of plane z or the inverse pass's at least ${FLOOR[x]} of the pane`, held || inv, { r, over });
    if (x === 0.5) {
      // (the hold ends: once the tracks exist the frame at the finger is the inverse pass's, above the floor)
      await releaseIdle();
      await ev(`__cmwSteps({ x: ${x} }), 1`);
      await settled({ max: FRAME_MS, until: '__cmwSteps().ready.ready' });
      const g = await at(x, 'inverse', FRAME_MS);
      const share = await ev(SHARE);
      info['zeta hold ends'] = { g, share };
      ok(`zeta scrubbed at once to x = ${x}: after the tracks exist the frame at the finger is the inverse pass's, above the floor`, !!g && g.path === 'inverse' && share >= FLOOR[x], { g, share });
      // (after ready.ready the same scrub is never held)
      await ev('__cmwSteps({ x: 0.25 }), 1');
      const r2 = await first(0.75);
      info['zeta scrub after ready'] = r2;
      ok('zeta scrubbed after ready.ready: not held, drawn by the inverse pass above the floor', !r2.hold && !!r2.g && r2.g.path === 'inverse' && r2.share >= FLOOR[0.75], r2);
    }
  }
  // a glide with an exact inverse needs no tracks: never held
  await load(sq, 0.5);
  const r3 = await first(0.5, true);
  info['squared scrub at once'] = r3;
  ok('z squared scrubbed at once after load: never held, drawn by the inverse pass', !r3.hold && !!r3.g && r3.g.path === 'inverse', r3);
  const k3 = await noTracks(1);
  info['squared tracks'] = k3;
  ok('z squared (a root power): the idle job makes no pole tracks, and the glide\'s key holds plane 1\'s points alone', k3.ok, k3);
  await load(ps, 0.5, 'all');
  const r4 = await first(0.5, true);
  info['partial sum scrub at once'] = r4;
  ok('the partial sum of the exponential scrubbed at once after load, Everywhere: never held, drawn by the inverse pass', !r4.hold && !!r4.g && r4.g.path === 'inverse', r4);
  const k4 = await noTracks(1);
  info['partial sum tracks'] = k4;
  ok('the partial sum of the exponential: the idle job makes no pole tracks, and the glide\'s key holds plane 1\'s points alone', k4.ok, k4);
  // (1/z put before it: the glide to plane 2 has 1/z's pole at 0, which only its tracks give its key)
  await ev("__cmwAddStep('recip', {}, 0), 1");
  await settled({ max: 120000, until: '__cmwSteps().planes.length === 3 && __cmwSteps().ready.ready && GLR.pendingLinks === 0 && !__cmwSvKey().busy' });
  await holdIdle();
  await ev(`__cmwSteps({ poleFrameMs: ${FRAME_SEARCH_MS}, dropTracks: true, x: 1.5 }), 1`);
  const r5 = await first(1.5, true);
  info['partial sum after 1/z scrub at once'] = r5;
  ok('the partial sum of the exponential after 1/z, scrubbed at once with its tracks dropped: held for them', r5.hold === 2, r5);
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: eager.identifier });
}
// ---- the NEWT roots pass reads no GL state back ----
// (the partial sum of the exponential, degree 8, Inside regions, inverts by a NEWT op, whose members the roots pass draws for every pixel, GLR.newtRoots: once a
// frame, so it keeps the frame's state from the renderer's own record, not by getParameter, a synchronous read from the
// GPU process: 2.4 ms a frame on lavapipe. Its first call reads the device's draw-buffer limit, once)
{
  const ex = names.indexOf('Partial sums of the exponential');
  ok('the Partial sums of the exponential example is found', ex >= 0, names.length);
  await go(`${BASE}/test.html?ns=gn${Date.now()}&lang=en&view=steps`);
  await ready();
  await ev(`__cmwExample(${ex}), 1`);
  await adopted();
  await ev(`__cmwSteps({ scope: 'in' }), 1`);
  await settled({ max: 60000, until: 'GLR.pendingLinks === 0 && !__cmwSteps().anim' });
  // (each newtRoots call: its answer and the getParameter calls made inside it)
  await ev(`(() => { const n = GLR.newtRoots, P = WebGL2RenderingContext.prototype, g = P.getParameter, L = window.__nrLog = []; let k = -1; P.getParameter = function () { if (k >= 0) k++; return g.apply(this, arguments); }; GLR.newtRoots = function () { k = 0; try { const r = n.apply(this, arguments); L.push([r.state, k]); return r; } finally { k = -1; } }; return 1; })()`);
  for (const x of [0.5, 0.55, 0.6]) await at(x, 'inverse');
  const log = await ev('window.__nrLog.slice(0, 40)'), drawn = log.filter((e) => e[0] === 'drawn');
  info['newt roots'] = log;
  ok('Partial sums of the exponential: the NEWT roots pass draws in the glide\'s frames and reads no GL state back (no getParameter in GLR.newtRoots after its first call)', drawn.length > 1 && drawn.slice(1).every((e) => e[1] === 0), log);
}
// ---- a glide where sheets overlap, composited: (z - i)/(z + i), then z^3, gliding w1 -> w2 Everywhere, colour from z ----
// (step w2's homotopy is z^(1 + 2u) on the principal branch: two or three points of plane z over most w, drawn front to back
// at the frame's opacity, the farthest opaque; held_frames' judge composites them the same way, from the glide record's
// alpha and window. The judge's Newton seeds every 1/24 of the window across and 1/18 down: from the default 8 x 6
// they miss the points beside the Möbius step's pole, z = -i)
{
  const ns = 'gk' + Date.now();
  await loadView('steps', ns, { shapes: [], steps: [{ type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true }, { type: 'pown', params: { n: 3 }, on: true }] });
  await go(`${BASE}/test.html?ns=${ns}&lang=en&view=steps`);
  await ready();
  await ev('__cmwSteps({ bare: true }), 1');
  await ev(`__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }); __cmwSteps({ T: 0 }); 1`);
  await settled({ max: 30000, until: '__cmwSvFixed()' });
  ok("Cayley, z^3: plane z's parked frame settles", await grab('R0'), null);
  for (const x of [1.47, 1.82, 1.98]) {
    const g = await at(x, 'inverse');
    ok(`Cayley, z^3 at x = ${x}: the moving frame settles`, await grab('M'), null);
    const j = await judge('R0', 'M', { seeds: [24, 18], step: 8 });
    info[`Cayley, z^3 x ${x}`] = { g, j };
    ok(`Cayley, z^3, w1 → w2 at x = ${x}: drawn by the inverse pass, its sheets composited, and the exact picture (held_frames' judge)`, !!g && g.path === 'inverse' && g.b === 2 && j.pass, { g, j });
  }
}
// ---- a typed formula's glide draws with its own inverse program ----
// (the carried variants of the inverse program compile the chain in. sinh(z)/z, its glide frame held, then sin(z)/z typed
// in its place at rest, both inverted by a NEWT op with no seeds whose seeds find the regions' points (the seed check,
// #3478), the same inverse ops: sin(z)/z's glide frame at u = 0.5, Inside regions, against the
// same frame on a fresh page, the left pane's pixels on a grid of its plane (test/lib/carry_kit.js): no point may be wrong
// against the best of the fresh frame's 3 x 3 pixels about it, and not every point may be bare paper)
{
  const K = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
  const FIRST = 'sinh(z)/z', SECOND = 'sin(z)/z';
  const held = "(() => { const q = __cmwSteps(), g = q.glide; return q.ready.ready && !!g && g.path === 'inverse' && Math.abs(g.u - 0.5) < 1e-9; })()";
  let pts = null;
  const frameOf = async (first) => {
    await go(`${BASE}/test.html?ns=gf${Date.now()}&lang=en&view=steps`);
    await ready();
    await ev(`__cmwAddStep('custom', { expr: ${JSON.stringify(first)} }, 0), 1`);
    // (adopted first, as load's page is: the scope set below is kept)
    await adopted();
    // (at rest with its glides made ready, the seed check among them, then held: a glide pressed before its check is
    // known is the carried meshes' to its end, #3478)
    const readyHeld = async () => {
      await settled({ max: 120000, until: '!__cmwSteps().moving && __cmwSteps().ready.ready && __cmwSteps().invWarm' });
      await ev('__cmwSteps({ x: 0.5 }), 1');
      return settled({ max: 60000, until: held });
    };
    await ev("__cmwSteps({ bare: true, scope: 'in' }), __cmwSteps({ T: 0 }), 1");
    let wait = await readyHeld();
    // (read once the frame is held: a scope put back later than the set would show here)
    const kept = await ev('__cmwSteps().scope');
    ok(`${first}'s page keeps the scope it was set to (in)`, kept === 'in', kept);
    // (the second formula typed at rest on z, then its glide held where the first one's was)
    if (first !== SECOND) {
      await ev('__cmwSteps({ park: 0 }), 1');
      await settled({ max: 60000, until: '__cmwSteps().x === 0 && !__cmwSteps().moving' });
      await ev(`__cmwStepParam(0, 'expr', ${JSON.stringify(SECOND)}), 1`);
      wait = await readyHeld();
    }
    if (!pts) pts = K.grid(await K.paneOf(), 24, 16);
    return { wait, px: (await K.lpx(pts)).px };
  };
  const typed = await frameOf(FIRST), fresh = await frameOf(SECOND);
  const t = K.tally(typed.px, fresh.px);
  info['typed formula'] = { n: t.n, wrong: t.wrong, worst: t.worst };
  ok(`${SECOND} typed in the place of ${FIRST} (the same inverse ops): its glide frame is its own, as on a fresh page`, typed.wait.ok && fresh.wait.ok && t.n > 300 && t.paper < t.n && t.wrong === 0, Object.assign({ wait: [typed.wait, fresh.wait] }, t));
}
return { pass: fails.length === 0, fails, info };
