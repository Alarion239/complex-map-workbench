// The steps view's first glide frame after a rest (#1937, design A, PR 4): the glides of the plane shown are made ready
// while it rests (svPrestartInv: their inverse programs asked for, then each glide's frame drawn once into the GL canvas),
// so the first frame of a glide links no inverse program.
// One-step chains with the colour plane first (plane w1 at rest is drawn by the inverse pass too): z^2, Joukowski, tan and
// z^-2, whose homotopy's second half (u > 1/2) has a program of its own. For each, at rest on plane z until the view is
// ready and its glides' jobs are done (__cmwSteps().invWarm), the thread held at u (held_frames.js's hold, which waits for
// the frame and its links) the first time:
// - the carried colour's warm draw (svWarmCarry's speck) counts as made (__cmwSvWarm().at) only once a GPU fence asked
//   for after it (GLR.gpuDone) has resolved: its commands run then, not in the first glide frame's copy to its pane;
// - before the hold, the view at rest, the warm job has drawn the shapes' outlines at that glide's map (GLR.drawLines
//   with map mode 1, step 1, t = u: no frame at rest draws a homotopy's outlines but the warm job's);
// - the frame is the inverse pass's;
// - no inverse program was made from the rest to the held frame (GLR.landProgs' inv| and invS| entries);
// - each step's first hold took at most FIRST_MS (a timing row: lavapipe 594-1020 ms before the warm-up; with it, and
//   the warm job's outlines drawn into its frame and flushed, 62-134 ms for a page's first glide frame under CI's
//   renderer). z^-2's hold at u = 0.75, its second half and the page's second hold, has no bound: it varies by machine
//   (166-215 ms on the hosted runner) and is over FIRST_MS on the base too. Every step's wait is in info.
// A glide whose first inverted op is a NEWT op (the Douady–Hubbard map, steps_glide_exterior's scene: Everywhere, sheets off,
// bare) draws its frame with two programs, the NEWT roots pass (GLR.newtRoots) and the inverse program that reads it: at rest
// until its glides' jobs are done, the first frame held at u = 0.5
// - is the inverse pass's (control);
// - makes no inverse program, the roots pass's included;
// - holds the main thread in no one task from the press to the held frame (a PerformanceObserver's long tasks, each with its
//   startTime) longer than NEWT_WORK_MS (scaled by the press's GPU probe over the quiet one where the machine is busier), the
//   canvas copies' waits for the GPU that ran inside the task taken out. The roots pass has no seed in the first frame (later
//   frames start from the frame before's roots, nrLast, and take about 0.13 s here), and that GPU work shows where GLR.blit's
//   canvas copy waits for it: the press's one long task is that drawImage (info's blocked, wait). The wait is the GPU's, not the
//   page's: 0.26-0.4 s quiet, 1.4-2.1 s with 3 busy processes beside the browser (the GPU probe, test/lib/gpu_probe.js, a fixed
//   draw on a canvas of its own, reads 125-148 ms quiet and 480-710 ms loaded: the wait is about 2.1-2.3 probes, or about 1 when
//   the work was done before the copy, which controls show under load and a press never does), and another process's GPU work
//   queued during the press, which the probe before and after it does not see, lengthens it too. So a bound read against the
//   probe or the controls can fall under the wait, and the GPU's volume for a frame is the glide ratchet's to hold, not this
//   row's. What is the page's own work (a link, a build, a spin on the main thread) is each task less the waits inside it,
//   charged to its own task (a task of its own is not hidden by a longer copy in another): 13-26 ms quiet, at most 103 ms with
//   3 busy processes in 36 presses and controls. Controls (NEWT_CTL: the same press made again, each after a pan of one CSS px
//   and a rest until its glides' jobs are done) are the inverse pass's and make no program, as the press; and a press with
//   NEWT_QUEUED probe draws queued before it (as another process's draws queue) waits in the copy for at least NEWT_QUEUE_SHARE of
//   those draws, with the page's own work unchanged.
// A switch of scope at rest (z^2 on plane w1, past the colour plane: Everywhere and Inside regions draw it with programs
// of their own, and Inside regions' mask with the tiling's inverse program): at rest in one scope until its jobs are
// done, the scope not shown's and the carried colour's lazy upgrade (GLR.warmLazy) included, then switched to the
// other (a page each way, opened in the first scope),
// - ready (svReady, read every animation frame), once true at rest, stays true while the scope not shown links: the
//   Play gate never waits for it;
// - the plane is drawn by its own inverse pass (control: not the glide's end standing in, svRestRec's end);
// - the switch makes no inverse program, from Everywhere to Inside regions and back.
// Where links are slow (?slowlinks, from the page's start; Direct3D's FXC), on a page in Everywhere:
// - no program of the scope not shown links at rest (control: slow links read forced, the plane rests with its jobs done, and none of Inside regions' carried programs was linked before the switch);
// - a switch to Inside regions then links its programs and draws plane w1 by its own inverse pass.
// Inside regions, the first glide's landing on the plane (z^2 from plane z to w1, with the colour plane w1 and with z), on
// pages whose links land MASK_LINK_MS late (test/lib/late_links.js, as a GPU's parallel compile): at rest on plane z until
// its jobs are done,
// - the regions' mask's program (the tiling's inverse program at opacity 1: plain, B3) has linked before the press,
//   though plane z's frame does not draw it (on the globe it does: the globe draws plane z's regions by its inverse pass);
// - and has had its first draw at rest: asked for as a pane's frame asks for it (GLR.inverseRequest, which makes it one a
//   pane draws), no inverse program is cold (GLR.inverseColdState() 0, read in the same task, before any warm-up could run:
//   a cold program is not drawn by a live frame, which draws a stand-in until the app has warmed it at a quiet moment);
// - the landing on w1, whose frame draws the regions through it, makes no inverse program.
// Inside regions with a region of a later plane (exp(tan z), the colour plane w1, a disc staged on plane w1), on pages whose
// links land MASK_LINK_MS late: the whole plane's inverse path of the staged region is refused far into the glide (two
// periodic families, tan's inside exp's: tan is not entire, so InvPatterns.prePrefix plans no outer stop for them and
// inverse.js refuses the unbounded outer family), whose frames there are the carried meshes' (svCarryRegions, with the
// layers' programs below full opacity). At rest on plane z
// until its jobs are done, the thread held at u = MESH_U:
// - the frame is the carried meshes' (control), refused by the planner with STAGED_REFUSAL;
// - no program was made from the rest to the held frame (every GLR.landProgs entry but invUp, the half-resolution
//   upsample: a frame over its time budget on this machine asks for half resolution, and GLR.warmInverse makes invUp then,
//   at a quiet moment, not the frame).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the exact shard (ci/browser_shards.js).
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { hold, wordsOff, UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const { gpuProbeSource, blockingSource, rendererSource } = process.mainModule.require(path.join(DIR, '..', 'lib', 'gpu_probe.js'));
const goOk = async (url) => { if (!(await go(url))) throw new Error('no load event for ' + url); };
// GLR's calls, wrapped as the app exposes GLR: a setter on globalThis, which src/expose.js's Object.assign calls, from a
// script that runs before each page's own (Page.addScriptToEvaluateOnNewDocument). So the app's one-shot warm draw is
// recorded even when it runs before the page's hooks are up. They keep:
// - __warmT, the warm draw's time: its drawRegion told by svWarmCarry's arguments (the speck's map at t = 1/2 of the
//   first step, no limit);
// - __fences, each fence's ask and answer;
// - __homLines, each outline draw at a homotopy's map (mode 1), with its time and whether the view was at rest then
//   (not at rest before the page's hooks are up).
const WRAPS = `(() => {
  window.__warmT = null; window.__fences = []; window.__homLines = [];
  const wrap = (G) => {
    if (!G || G.__warmWraps || !G.drawRegion) return G;
    const draw = G.drawRegion, done = G.gpuDone, lines = G.drawLines;
    G.drawLines = function (res, o) { if (o && o.map && o.map.mode === 1) window.__homLines.push({ hi: o.map.hi, t: o.map.t, at: performance.now(), rest: typeof __cmwSteps === 'function' && typeof __cmwSvX === 'function' && !__cmwSteps().moving && Number.isInteger(__cmwSvX()) }); return lines.apply(this, arguments); };
    G.drawRegion = function (res, o) { if (o && o.lim === 1e30 && o.map && o.map.mode === 1 && o.map.hi === 1 && o.map.t === 0.5) window.__warmT = performance.now(); return draw.apply(this, arguments); };
    G.gpuDone = function () { const f = { t0: performance.now(), t1: null }; window.__fences.push(f); return done.apply(this, arguments).then((r) => { f.t1 = performance.now(); return r; }); };
    G.__warmWraps = true;
    return G;
  };
  let glr;
  Object.defineProperty(globalThis, 'GLR', { configurable: true, enumerable: true, get: () => glr, set: (v) => { glr = wrap(v); } });
})()`;
const wraps = await send('Page.addScriptToEvaluateOnNewDocument', { source: WRAPS });
// (WRAPS is removed in the finally, whether the suite runs through or throws)
try {
  // a page opened in the steps view on the one-step chain step, in scope (Everywhere by default), the colour plane first, its
  // labels off; q: more of the page's query (&slowlinks); more: shapes besides its disc
  const open = async (step, tag, scope = 'all', q = '', more = []) => {
    const ns = `${tag}${Date.now()}`;
    const state = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 90 },
      shapes: [{ id: 'd1', kind: 'disc', c: [0.4, 0.2], r: 0.8, ci: 0, visible: true }].concat(more), steps: [Object.assign({ on: true }, step)] };
    await goOk(`http://localhost:${PORT}/gl-helpers.html`);
    await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(state))}); 1`);
    await goOk(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps${q}`);
    const r = await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && typeof __cmwSvX === "function" && !!window.GLR' });
    if (!r.ok) throw new Error('the page hooks are not up after the navigation: ' + JSON.stringify(r));
    await wordsOff();
    // (WRAPS has wrapped GLR as the app exposed it: its records start with the page)
    if (!(await ev('!!GLR.__warmWraps'))) throw new Error('GLR was not wrapped before the app started');
    await ev(`__cmwSet('paths', false), __cmwSteps({ scope: '${scope}', surf: 'plane', bare: false, T: 0 }), 1`);
  };
  const rest = async (i) => { await ev(`__cmwSteps({ go: ${i}, now: true }), 1`); await settled({ max: 120000, until: `!__cmwSteps().moving && __cmwSvX() === ${i} && ${UNHELD}` }); };
  const invProgs = () => ev("GLR.landProgs().filter((x) => /^invS?\\|/.test(x)).map((x) => x.split(' ')[0])");
  await view(1200, 800, false, false);

  const FIRST_MS = 150;
  // (name, step, the places held, the places whose wait is bounded by FIRST_MS)
  for (const [name, step, us, timed] of [['z^2', { type: 'pown', params: { n: 2 } }, [0.25], [0.25]], ['Joukowski', { type: 'joukowski' }, [0.25], [0.25]],
    ['tan', { type: 'tan' }, [0.25], [0.25]], ['z^-2', { type: 'pown', params: { n: -2 } }, [0.25, 0.75], [0.25]]]) {
    await open(step, `warm${name}`);
    for (const u of us) {
      await rest(0);
      const r = await settled({ max: 120000, until: '__cmwSteps().invWarm && __cmwSteps().ready.ready && GLR.pendingLinks === 0' });
      ok(`${name} u = ${u}: plane z rests with its glides made ready`, r.ok, r);
      if (u === us[0]) {
        const w = info[`${name} warm draw`] = await ev(`(() => { const t = window.__warmT, at = __cmwSvWarm().at; return { drawn: t, made: at, fenced: window.__fences.some((f) => f.t0 >= t && f.t1 != null && f.t1 <= at) }; })()`);
        ok(`${name}: the carried colour's warm draw counts as made only after a fence asked for after it has resolved`, w.drawn != null && w.made >= w.drawn && w.fenced, w);
      }
      const wl = info[`${name} u=${u} warm outlines`] = await ev(`window.__homLines.filter((l) => l.rest && l.hi === 1 && Math.abs(l.t - ${u}) < 1e-9).length`);
      ok(`${name} u = ${u}: at rest, the warm job has drawn the outlines at the glide's map`, wl > 0, wl);
      const p0 = await invProgs();
      const t0 = Date.now();
      const h = await hold(u);
      const ms = Date.now() - t0, p1 = await invProgs();
      const g = await ev('(() => { const g = __cmwSteps().glide; return g && { b: g.b, u: g.u, path: g.path, reason: g.reason }; })()');
      const k = { ms, made: p1.filter((x) => !p0.includes(x)), held: h.ok, glide: g };
      info[`${name} u=${u}`] = k;
      ok(`${name} u = ${u}: the first frame is the inverse pass's`, h.ok && !!g && g.path === 'inverse', k);
      ok(`${name} u = ${u}: the first frame makes no inverse program`, k.made.length === 0, k);
      if (timed.includes(u)) ok(`${name} u = ${u}: the first frame waits at most ${FIRST_MS} ms`, ms <= FIRST_MS, k);
      await ev('window.__svScrubUp(), 1');
    }
  }

  // ---- a NEWT glide: the roots pass and its reader made ready at rest
  // (a long task's startTime and a call's start are rounded to ms and read at different ticks of performance.now(): a call that begins at its task's start
  // can read a few ms before it, so a copy inside a task is taken within this slack of the task's edges)
  const CLOCK_SLACK_MS = 5;
  const NEWT_TASK_MS = 500, NEWT_TASK_X = 2, NEWT_CTL = 3, PROBE_QUIET_MS = 130, NEWT_WORK_MS = 60, NEWT_QUEUED = 8, NEWT_QUEUE_SHARE = 0.6;   // (NEWT_QUEUE_SHARE: the least share of the queued draws the copy waits for; measured 0.97 to 1.42, and 0.34 at most for a plain press)
  // (the page's own work allowed in a press: NEWT_WORK_MS at the GPU's quiet speed, scaled by its probe over the quiet one where the machine is busier)
  const workBound = (x) => NEWT_WORK_MS * Math.max(1, x.probe / PROBE_QUIET_MS);
  {
    await open({ type: 'dh', params: { N: 64 } }, 'warmdh');
    await ev("__cmwSet('sheets', false), __cmwSteps({ bare: true, scope: 'all' }), 1");
    await rest(0);
    const r = await settled({ max: 120000, until: '__cmwSteps().invWarm && __cmwSteps().ready.ready && GLR.pendingLinks === 0' });
    ok('Douady–Hubbard: plane z rests with its glides made ready', r.ok, r);
    ok('Douady–Hubbard: the GPU probe and the blocking-call timer are in the page (control)', (await ev(gpuProbeSource)) === true && (await ev(blockingSource)) === 1, null);
    // (the GPU's speed now: the lesser of two probe draws, each finished before it returns)
    const gpuNow = async () => Math.min(await ev('window.__gpuProbe()'), await ev('window.__gpuProbe()'));
    // (a press held at u = 0.5: its time, the programs it made, its glide, its long tasks, the calls that blocked the thread and
    // the GPU probe before and after: the probe's draws run outside the press's tasks)
    const press = async (queued = 0) => {
      const p0 = await invProgs();
      const before = await gpuNow();
      if (queued) await ev(`window.__gpuQueue(${queued}), 1`);
      await ev(`(() => { window.__blocking.start(); window.__longT = []; window.__longS = []; try { window.__longObs = new PerformanceObserver((l) => { for (const e of l.getEntries()) { window.__longT.push(Math.round(e.duration)); window.__longS.push(Math.round(e.startTime)); } }); window.__longObs.observe({ entryTypes: ['longtask'] }); } catch (e) { window.__longT = null; } return 1; })()`);
      const t0 = Date.now();
      let h, blocked;
      try { h = await hold(0.5); } finally { blocked = await ev('window.__blocking.stop()'); }
      const ms = Date.now() - t0, p1 = await invProgs();
      const long = await ev('(() => { if (window.__longObs) window.__longObs.disconnect(); return window.__longT; })()');
      const starts = await ev('window.__longS');
      const after = await gpuNow();
      const g = await ev('(() => { const g = __cmwSteps().glide; return g && { b: g.b, u: g.u, path: g.path, reason: g.reason, cx: g.view && g.view.cx }; })()');
      await ev('window.__svScrubUp(), 1');
      // (each long task less the canvas copies' waits for the GPU that ran inside it: the page's own work on the main thread; the longest
      // of them, and the longest copy's wait)
      const copies = blocked.filter((x) => x[0] === '2d.drawImage');
      const inside = (i) => copies.filter((x) => x[3] >= starts[i] - CLOCK_SLACK_MS && x[3] + x[1] <= starts[i] + long[i] + CLOCK_SLACK_MS);
      const works = Array.isArray(long) && Array.isArray(starts) ? long.map((d, i) => Math.max(0, d - inside(i).reduce((a, x) => a + x[1], 0))) : null;
      const wait = Math.max(0, ...copies.map((x) => x[1]));
      const max = Array.isArray(long) ? Math.max(0, ...long) : null;
      return { ms, made: p1.filter((x) => !p0.includes(x)), held: h.ok, glide: g, long, starts, works, max, wait, work: works ? Math.max(0, ...works) : null, queued, blocked, probe: Math.min(before, after), probes: [before, after] };
    };
    const k = info['Douady–Hubbard u=0.5'] = await press();
    ok('Douady–Hubbard u = 0.5: the first frame is the inverse pass\'s (control)', k.held && !!k.glide && k.glide.path === 'inverse', k);
    ok('Douady–Hubbard u = 0.5: the first frame makes no inverse program, the NEWT roots pass\'s included', k.made.length === 0, k);
    const ctl = info['Douady–Hubbard u=0.5 controls'] = [];
    for (let c = 1; c <= NEWT_CTL; c++) {
      await ev(`__cmwSet('srcView', { cx: ${c} / 90, cy: 0, s: 90 }), 1`);
      await rest(0);
      const rc = await settled({ max: 120000, until: '__cmwSteps().invWarm && __cmwSteps().ready.ready && GLR.pendingLinks === 0' });
      ctl.push(Object.assign(await press(), { rested: rc.ok, pan: c / 90 }));
    }
    ok(`Douady–Hubbard u = 0.5: ${NEWT_CTL} controls, each panned one px and rested, are the inverse pass's and make no program`,
      ctl.every((x) => x.rested && x.held && !!x.glide && x.glide.path === 'inverse' && x.glide.cx === x.pan && x.made.length === 0 && x.max != null && x.probe > 0), ctl);
    // (info only, no row reads them: the task bound this row had, kept to set beside the page's work: the floor scaled by the press's probe
    // where the machine is slower than CI's quiet one, or the controls' longest scaled by the press's probe over each one's)
    k.load = Math.max(1, k.probe / PROBE_QUIET_MS);
    k.ctlMax = Math.max(...ctl.map((x) => x.max == null ? Infinity : x.max * k.probe / x.probe));
    k.bound = Math.max(NEWT_TASK_MS * k.load, NEWT_TASK_X * k.ctlMax);
    ok('Douady–Hubbard u = 0.5: the press was read against a GPU probe (control)', k.probe > 0, k);
    ok(`Douady–Hubbard u = 0.5: no task from the press to the first frame holds the main thread over ${NEWT_WORK_MS} ms (at the GPU's quiet speed) with the canvas copies' waits for the GPU inside it taken out (the page's own work: a link, a build or a spin lands here)`, k.work != null && k.work <= workBound(k), Object.assign({ workBound: workBound(k) }, k));
    // (the same press with GPU work queued just before it, as another process's draws on a shared machine queue it: the canvas copy waits
    // for it too, the page's work does not change. The wait clause is asserted where the renderer is software (llvmpipe, lavapipe,
    // softpipe, SwiftShader: the 'GPU' is CPU threads and the copy waits for the queue) and recorded in info where it is not, a hardware
    // GPU's copy need not wait; the control's other clauses and the page's work are asserted on every renderer)
    await ev(`__cmwSet('srcView', { cx: ${NEWT_CTL + 1} / 90, cy: 0, s: 90 }), 1`);
    await rest(0);
    const rq = await settled({ max: 120000, until: '__cmwSteps().invWarm && __cmwSteps().ready.ready && GLR.pendingLinks === 0' });
    const qd = info['Douady–Hubbard u=0.5 with GPU work queued'] = Object.assign(await press(NEWT_QUEUED), { rested: rq.ok });
    ok(`Douady–Hubbard u = 0.5: a press with ${NEWT_QUEUED} probe draws queued before it is the inverse pass's and makes no program (control)`,
      qd.rested && qd.held && !!qd.glide && qd.glide.path === 'inverse' && qd.made.length === 0, qd);
    // (where the GPU is software and shared, the copy waits for the queue; a hardware GPU's need not, so there the wait is recorded and not asserted)
    const gpu = qd.renderer = await ev(rendererSource);
    if (gpu.software) {
      // (the queue's own cost sets the expectation: the copy waits behind NEWT_QUEUED probe draws, each a probe of the GPU's time, so
      // its wait is about that many probes (0.97 to 1.42 of them in 40 presses, quiet and with busy processes). Not the plain press's
      // wait plus some probes: that is another press's, and the plain press's wait is the GPU's share of its first frame, one probe or
      // two and a half from one press to the next, so the difference of two presses falls under any bound on a busy machine. The plain
      // press's wait is at most 0.34 of the queue's)
      ok(`Douady–Hubbard u = 0.5: on a software renderer (llvmpipe, lavapipe, softpipe, SwiftShader) a press with ${NEWT_QUEUED} probe draws queued before it has its canvas copy wait at least ${NEWT_QUEUE_SHARE} of them (control)`,
        qd.wait >= NEWT_QUEUE_SHARE * NEWT_QUEUED * qd.probe, { queued: qd, plain: k, floor: NEWT_QUEUE_SHARE * NEWT_QUEUED * qd.probe });
    }
    ok(`Douady–Hubbard u = 0.5: with GPU work queued before it the press's own work is still at most ${NEWT_WORK_MS} ms (at the GPU's quiet speed): the wait is the GPU's, not the page's`, qd.work != null && qd.work <= workBound(qd), Object.assign({ workBound: workBound(qd) }, qd));
  }

  // ---- a switch of scope at rest: the scope not shown linked while the view rests (its jobs last), on z^2's plane w1
  // (past the colour plane: drawn by the inverse pass, with programs of its own per scope; Everywhere's tests no shape)
  for (const [from, to] of [['all', 'in'], ['in', 'all']]) {
    await open({ type: 'pown', params: { n: 2 } }, `warmscope${from}`, from);
    await rest(1);
    // (ready, read every animation frame from the first time it reads true at rest until the jobs are done: what is left of
    // them then is the scope not shown's, whose links are no part of it)
    const r0 = await settled({ max: 120000, until: `__cmwSteps().scope === '${from}' && __cmwSteps().ready.ready` });
    await ev(`(() => { const w = window.__rdWatch = { off: [], stop: false }; const tick = () => { if (!__cmwSteps().ready.ready) w.off.push(Math.round(performance.now())); if (!w.stop) requestAnimationFrame(tick); }; requestAnimationFrame(tick); return 1; })()`);
    // (the carried colour's lazy upgrade among its jobs: GLR.warmLazy with nothing left to make)
    const r = await settled({ max: 120000, until: `__cmwSteps().scope === '${from}' && __cmwSteps().invWarm
      && __cmwSteps().ready.ready && GLR.pendingLinks === 0 && GLR.warmLazy() === 0` });
    const off = await ev('(() => { const w = window.__rdWatch; w.stop = true; return w.off; })()');
    ok(`scope ${from}: plane w1 rests with its jobs done`, r0.ok && r.ok, { r0, r });
    ok(`scope ${from}: ready stays true while the scope not shown links at rest`, off.length === 0, { off: off.slice(0, 5), n: off.length });
    const p0 = await invProgs();
    await ev(`__cmwSteps({ scope: '${to}' }), 1`);
    const s = await settled({ max: 120000, until: `__cmwSteps().scope === '${to}' && !!__cmwSteps().rest && GLR.pendingLinks === 0` });
    const p1 = await invProgs(), rec = await ev('__cmwSteps().rest');
    const k = info[`scope ${from} -> ${to}`] = { made: p1.filter((x) => !p0.includes(x)), rest: rec, settled: s.ok };
    ok(`scope ${from} -> ${to}: plane w1 is drawn by its own inverse pass (control)`, s.ok && !!rec && rec.path === 'inverse' && !rec.end, k);
    ok(`scope ${from} -> ${to}: the switch makes no inverse program`, k.made.length === 0, k);
  }

  // ---- where links are slow (GLR.slowLinks, forced from the page's start: Direct3D's FXC), the scope not shown links nothing at rest, and a switch
  // of scope links its programs then and draws with them
  {
    // (the page starts with its links slow, ?slowlinks, read at its start: its warm-up links nothing of the scope not shown
    // before the switch below, whatever the machine's speed, so the switch has Inside regions' programs to link)
    await open({ type: 'pown', params: { n: 2 } }, 'warmslow', 'all', '&slowlinks');
    const forced = await ev('GLR.slowLinks()');
    // (the programs the page has made or begun by the time the page is up: what its first draws link is no part of the row,
    // and a link that has begun is listed)
    const before = await invProgs();
    await rest(1);
    const r = await settled({ max: 120000, until: '__cmwSteps().invWarm && __cmwSteps().ready.ready && GLR.pendingLinks === 0' });
    const p0 = await invProgs();
    // (the scope not shown's: Inside regions' carried programs, carry… without the whole plane's (an L after the variant: its
    // lazy shade), and its mask's, an inverse program with no carried colour)
    const other = (x) => /\|carry(cz)?L?:/.test(x) || !/\|carry/.test(x);
    const carried = (x) => /\|carryL?:/.test(x);   // (Inside regions' carried colour, not its Cauchy variant)
    const k0 = info['slow links: at rest'] = { forced, settled: r.ok, other: p0.filter((x) => other(x) && !before.includes(x)), preLinked: p0.filter((x) => other(x) && before.includes(x)) };   // (preLinked: what the row does not count, so a long list reads as a row that checked less)
    ok('slow links: plane w1 rests with its jobs done (control: slow links forced)', forced === true && r.ok, k0);
    ok('slow links: no program of the scope not shown links at rest', k0.other.length === 0, k0);
    ok('slow links: none of Inside regions\' carried programs was linked before the switch '
      + '(control: the switch below has them to link)', !k0.preLinked.some(carried) && !k0.other.some(carried), k0);
    ok('slow links: the page is in Everywhere at rest (control: the row above counts the scope not shown)', (await ev('__cmwSteps().scope')) === 'all', k0);
    await ev("__cmwSteps({ scope: 'in' }), 1");
    const s = await settled({ max: 120000, until: "__cmwSteps().scope === 'in' && !!__cmwSteps().rest && !__cmwSteps().rest.end && GLR.pendingLinks === 0" });
    const p1 = await invProgs(), rec = await ev('__cmwSteps().rest');
    const k1 = info['slow links: switch to Inside regions'] = { settled: s.ok, rest: rec, made: p1.filter((x) => !p0.includes(x)) };
    ok('slow links: a switch to Inside regions links its programs and draws plane w1 by its own inverse pass',
      s.ok && !!rec && rec.path === 'inverse' && !rec.end && k1.made.some(carried), k1);
  }

  // ---- Inside regions: the mask's program of the plane the first glide lands on, linked at rest
  const MASK_LINK_MS = 1500;
  const { installLateLinks } = process.mainModule.require(path.join(DIR, '..', 'lib', 'late_links_kit.js'));
  {
    const late = await installLateLinks(send, MASK_LINK_MS);
    // (a plain inverse program of B class 3 (GLR's invB at opacity 1), not the carried colour's: landProgs' 'id state')
    const mask = (x) => /^inv\|/.test(x) && !/\|carry/.test(x) && /\|B3 /.test(x);
    try {
      for (const T of [1, 0]) {
        const name = `Inside regions, the colour plane ${T ? 'w1' : 'z'}`;
        await open({ type: 'pown', params: { n: 2 } }, `warmmask${T}`, 'in');
        await ev(`__cmwSteps({ T: ${T} }), 1`);
        await rest(0);
        const r = await settled({ max: 120000, until: '__cmwSteps().invWarm && __cmwSteps().ready.ready && GLR.pendingLinks === 0' });
        const p0 = await invProgs(), m0 = (await ev('GLR.landProgs()')).filter(mask);
        const cold = await ev("(() => { const st = GLR.inverseRequest(1, 'flat'); return { st, cold: GLR.inverseColdState() }; })()");
        // (the press, and the inverse programs three animation frames after the arrival on w1: the landing's frame has asked for
        // its programs by then, and the jobs of w1 wait for an idle moment SV_WARM_IDLE_MS on)
        await ev(`(() => { const w = window.__maskLand = { p: null }; let n = 0; __cmwSteps({ go: 1 });
          const tick = () => { if (!__cmwSteps().moving && __cmwSvX() === 1 && ++n >= 3) { w.p = GLR.landProgs().filter((x) => /^invS?\\|/.test(x)).map((x) => x.split(' ')[0]); return; } requestAnimationFrame(tick); };
          requestAnimationFrame(tick); return 1; })()`);
        const a = await settled({ max: 60000, only: true, until: 'window.__maskLand.p !== null' });
        const p1 = a.ok ? await ev('window.__maskLand.p') : [];
        const k = info[name] = { settled: r.ok, landed: a.ok, mask: m0, made: p1.filter((x) => !p0.includes(x)), cold };
        ok(`${name}: plane z rests with its jobs done`, r.ok, k);
        ok(`${name}: the mask's program has linked at rest, before the press`, m0.length > 0 && m0.every((x) => / ready$/.test(x)), k);
        ok(`${name}: the mask's program has had its first draw at rest: asked for as a pane's, no inverse program is cold`, cold.st === 'ready' && cold.cold === 0, k);
        ok(`${name}: the landing on w1 makes no inverse program`, a.ok && k.made.length === 0, k);
      }
    } finally { await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: late.identifier }); }
  }

  // ---- Inside regions with a region of a later plane: the glide's frames the carried meshes draw, their programs linked at rest
  const MESH_U = 0.75, STAGED_REFUSAL = 'unbounded range outside the innermost family';
  {
    const late = await installLateLinks(send, MASK_LINK_MS);
    try {
      await open({ type: 'custom', params: { expr: 'exp(tan(z))', cut: 180 } }, 'warmstaged', 'in', '', [{ id: 's2', kind: 'disc', c: [0.5, 0.5], r: 0.3, ci: 1, visible: true, stage: 1 }]);
      await ev('__cmwSteps({ T: 1 }), 1');
      await rest(0);
      // (and the app's background warm-up ended, __cmwWarm: its last group, the Landscape's programs, starts on its own clock
      // after a quiet second, and would otherwise be counted as the glide's)
      const r = await settled({ max: 120000, until: '__cmwSteps().invWarm && __cmwSteps().ready.ready && GLR.pendingLinks === 0 && __cmwWarm().phase === "done"' });
      const progs = () => ev("GLR.landProgs().map((x) => x.split(' ')[0]).filter((x) => !/^invUp\\|/.test(x))");
      const p0 = await progs(), h = await hold(MESH_U), p1 = await progs();
      const g = await ev('(() => { const g = __cmwSteps().glide; return g && { b: g.b, u: g.u, path: g.path, reason: g.reason }; })()');
      const k = info['staged region: the carried meshes\' frame'] = { settled: r.ok, held: h.ok, glide: g, made: p1.filter((x) => !p0.includes(x)) };
      ok('staged region: plane z rests with its jobs done', r.ok, k);
      ok(`staged region u = ${MESH_U}: the frame is the carried meshes' (control)`, h.ok && !!g && g.path === 'mesh', k);
      // (the control's refusal itself: a planner that came to plan this chain fails here, not as a frame that is not the meshes')
      ok(`staged region u = ${MESH_U}: the control is still refused ("${STAGED_REFUSAL}")`, h.ok && !!g && g.reason === STAGED_REFUSAL, k);
      ok(`staged region u = ${MESH_U}: the glide's frames make no program`, h.ok && k.made.length === 0, k);
      await ev('window.__svScrubUp(), 1');
    } finally { await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: late.identifier }); }
  }
} finally { await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: wraps.identifier }); }

return { pass: fails.length === 0, fails, info };
