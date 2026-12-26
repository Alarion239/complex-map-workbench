// A press at ready glides with every inverse program its frames draw linked, the staged programs of the bands over its
// colour among them (#3751). The warm-up's layer jobs draw those bands (svLayerJob: the regions of later planes pulled
// back, svStagedLayer) into a frame no pane shows after the glides' own jobs; ready counts their programs' links, which
// each glide job asks for with its colour's (svBandStates), and not the layer jobs' draws, which stay idle work after it.
// Each page is opened on a saved scene at rest on plane z, its first draws keyed (test/lib/first_keys.js) and its links
// recorded (?glprof: GLR.profile()); Play's glide to the last plane is started in the first animation frame that reads
// ready and at rest (the press), on the steps view's fixed glide clock (__cmwSteps({ clock }), CLOCK_MS of glide time an
// animation frame, set in the press's frame and cleared at the landing): the glide has the same frames between two planes
// at any load, which the wall clock would not give it (a frame longer than the whole glide lands it with none between
// planes, where no band is drawn and no band program is asked for), while ready and the links still run on the page's
// own time.
// gate (the exact shard): pull (tools/glide_perf.js's: shapes on planes 1-3 of z² → +1 → exp, Everywhere) and cbexp
// (∛z then exp, a disc of plane 2, Inside regions), the layer jobs held from the load (the hook's holdLayer):
// - the press's glide links no inverse program (GLR.profile()'s records that start after the press: none). This is what
//   ready's wait for the bands' links buys: about 1.2 s later ready on pull (lavapipe, rvC's trade on #4156), against
//   a link made inside the first glide without it;
// - at the press, layer jobs are still queued: ready waits for their programs, not for their draws;
// - each band's draw state first drawn in the press's glide (its stack through svStagedLayer) takes less than a frame,
//   FIRST_WAIT_MS, at its first draw (the warm draw is then the layer job's idle work, rvC's ruling on #3751), each one's
//   time kept in info; with none first drawn there (each drawn before the press, or no frame drawn between two planes),
//   not judged (noCheck);
// - control: the press's glide draws bands (a draw through svStagedLayer in the 'press' phase, __firstKeys.watchDraws,
//   whatever the warm-up drew of them before it), and the press is made. Should the glide draw no frame between two
//   planes all the same (mid: the animation frames that read the thread between two planes), neither this control nor the
//   row that the glide links no inverse program (which needs such a frame to ask for the bands' programs) is judged
//   (noCheck), with the longest wait between two of the glide's animation frames (gapMs) and the glide's length (ms).
// The 'press' phase is the glide alone: from the press to the first animation frame that reads it landed ('landed').
// - control: once the hold is lifted, the layer jobs leave the queue.
// smoke (a shard of its own): pull, cbexp and cbsin (∛z then sin, a disc of plane 2, Inside regions), SMOKE_LOADS page
// loads each, nothing held: each press's glide links no inverse program.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shards ci/browser_shards.js names.
// Prints {pass, fails, noCheck, info}.
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { firstKeysSource } = process.mainModule.require(path.join(DIR, '..', 'lib', 'first_keys.js'));
const GP = process.mainModule.require(path.join(DIR, '..', '..', 'tools', 'glide_perf.js'));
const RUN = globalThis.PART || 'gate';
const READY_MS = 120000;     // the longest a cold page takes to read ready (lavapipe: about 9 s for pull)
const GLIDE_MS = 120000;     // the longest the glide to the last plane takes (lavapipe, a cold page)
const REST_WAIT_MS = 60000;  // the longest the page takes to come to rest after the landing (lavapipe)
const DRAIN_MS = 60000;      // the longest the held layer jobs take to leave the queue once released
const FIRST_WAIT_MS = 16.7;  // a frame's budget used as a ceiling on the draw call's main-thread ms (__firstKeys), not a GPU frame; a band's state first drawn in the glide takes less at its first draw
const SMOKE_LOADS = 8;
const CLOCK_MS = 225;        // the press's glide clock: ms of glide time an animation frame (its 1800 ms in 8 frames)
// (at rest after the landing: no glide, no link pending, the fixed frame drawn and the left pane's frame neither pending
// nor compiling; every link the press's glide and landing set off has then started and finished, so GLR.profile() holds it)
const REST = `!__cmwSteps().moving && GLR.pendingLinks === 0 && __cmwSvFixed() && (() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const keys = await send('Page.addScriptToEvaluateOnNewDocument', { source: firstKeysSource });
// (scene run of tools/glide_perf.js opened at rest on plane z of its scope, on the plane, with its draws keyed from the
// load (watching for svStagedLayer's) and its links recorded; hold: the layer jobs held from the load)
const open = async (run, hold) => {
  const [, surf, scope] = GP.RUNS[run], ns = `svpb${run}${Date.now()}`;
  await go(`http://localhost:${PORT}/gl-helpers.html`);
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(GP.stateOf(run)))}); 1`);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps&glprof`);
  const up = await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR && !!window.__firstKeys' });
  if (!up.ok) throw new Error(`${run}: the page hooks are not up: ${JSON.stringify(up)}`);
  await ev(`(__firstKeys.watch = ['svStagedLayer'], __firstKeys.watchDraws = {}, __cmwSteps({ holdLayer: ${!!hold}, scope: '${scope}', surf: '${surf}', go: 0, now: true }), 1)`);
};
// the press: in the first animation frame that reads ready and at rest, Play's glide to the last plane, with the layer
// jobs queued then; then the glide to its landing and the rest after it (REST) -> { pressed, pressAt, layers, landed, rest,
// late, bands, bandDraws, mid, gapMs, ms }
// late: the inverse programs whose links started after the press ([name, key, ms from the press]); bands: the draw
// states first drawn in the glide whose stack went through svStagedLayer ([ms of their first draw, key]); bandDraws:
// the glide's draws through svStagedLayer, first or not; mid: the glide's animation frames that read the thread between two
// planes (farther than restU from each); gapMs: the longest time between two of its animation frames; ms: the glide's length
const press = async () => {
  await ev(`(() => { const tick = () => { const s = __cmwSteps(); if (s.ready.ready && !s.moving) {
    const pb = window.__pb = { at: performance.now(), layers: s.invJobs.filter((j) => j.layer).length, mid: 0, gapMs: 0, ms: null, t: performance.now() };
    __firstKeys.phase = 'press';
    __cmwSteps({ clock: ${CLOCK_MS} });
    __cmwSteps({ go: s.planes.length - 1 });
    pb.ms = __cmwSteps().anim ? __cmwSteps().anim.ms : null;
    const last = s.planes.length - 1, land = () => {
      const n = __cmwSteps(), x = __cmwSvX(), now = performance.now();
      pb.gapMs = Math.max(pb.gapMs, now - pb.t); pb.t = now;
      if (Math.abs(x - Math.round(x)) > n.restU) pb.mid++;
      if (!n.moving && x === last) { __firstKeys.phase = 'landed'; __cmwSteps({ clock: 0 }); } else requestAnimationFrame(land);
    };
    requestAnimationFrame(land);
  } else requestAnimationFrame(tick); }; requestAnimationFrame(tick); return 1; })()`);
  const pressed = await settled({ max: READY_MS, panes: false, until: '!!window.__pb' });
  const landed = pressed.ok && (await settled({ max: GLIDE_MS, panes: false, until: '!__cmwSteps().moving && __cmwSvX() === __cmwSteps().planes.length - 1' })).ok;
  const rest = landed && (await settled({ max: REST_WAIT_MS, panes: false, until: REST })).ok;
  return ev(`(() => { const t = window.__pb ? window.__pb.at : Infinity;
    return { pressed: ${pressed.ok}, pressAt: window.__pb ? Math.round(t) : null, layers: window.__pb ? window.__pb.layers : null, landed: ${landed}, rest: ${rest},
      late: GLR.profile().filter((r) => r.inv && r.t0 >= t).map((r) => [r.name, r.key, Math.round(r.t0 - t)]),
      bands: __firstKeys.first.filter((e) => e.phase === 'press' && e.in.includes('svStagedLayer')).map((e) => [e.ms, e.k]),
      bandDraws: ((__firstKeys.watchDraws || {}).press || {}).svStagedLayer || 0,
      mid: window.__pb ? window.__pb.mid : 0, gapMs: window.__pb ? Math.round(window.__pb.gapMs) : null, ms: window.__pb ? window.__pb.ms : null }; })()`);
};
try {
  await view(1200, 800, false, false);
  if (RUN === 'gate') {
    for (const run of ['pull', 'cbexpin']) {
      await open(run, true);
      const r = info[run] = await press();
      ok(`${run}: control: Play is pressed at ready, glides to the last plane and comes to rest there`, r.pressed && r.landed && r.rest, r);
      if (r.rest && !r.mid) noCheck.push(`${run}: the press's glide drew no frame between two planes (its animation frames up to ${r.gapMs} ms apart, the glide ${r.ms} ms long), so neither whether it draws the bands nor whether it links an inverse program is judged`);
      else {
        ok(`${run}: control: the press's glide draws the bands of regions pulled back`, r.rest && r.bandDraws > 0, r);
        ok(`${run}: the press's glide links no inverse program`, r.rest && r.late.length === 0, r.late);
      }
      ok(`${run}: at the press, the layer jobs are still queued (ready waits for their programs, not their draws)`, r.layers > 0, r);
      if (!r.bands.length) noCheck.push(r.mid ? `${run}: no band's state was first drawn in the press's glide (each was drawn before the press), so its first draw's time is not judged`
        : `${run}: no band's state was first drawn in the press's glide, which drew no frame between two planes, so no first draw's time is judged`);
      else ok(`${run}: each band's state first drawn in the press's glide takes less than ${FIRST_WAIT_MS} ms at its first draw`,
        r.rest && r.bands.every(([ms]) => ms < FIRST_WAIT_MS), r.bands);
      await ev('(__cmwSteps({ holdLayer: false }), 1)');
      const d = await settled({ max: DRAIN_MS, panes: false, until: '!__cmwSteps().invJobs.some((j) => j.layer)' });
      ok(`${run}: control: once the hold is lifted, the layer jobs leave the queue`, d.ok, d);
    }
  } else {
    for (const run of ['pull', 'cbexpin', 'cbsinin']) {
      const loads = info[run] = [];
      for (let k = 0; k < SMOKE_LOADS; k++) {
        await open(run, false);
        const r = await press();
        loads.push({ pressed: r.pressed, landed: r.landed, rest: r.rest, late: r.late, mid: r.mid });
      }
      ok(`${run}: control: each of ${SMOKE_LOADS} loads presses at ready, lands and comes to rest`, loads.every((x) => x.pressed && x.landed && x.rest), loads);
      ok(`${run}: no press's glide of ${SMOKE_LOADS} loads links an inverse program`, loads.every((x) => x.rest && x.late.length === 0), loads);
    }
  }
} catch (e) {
  fails.push({ name: 'the suite threw', got: String((e && e.stack) || e).slice(0, 600) });
} finally { await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: keys.identifier }); }

return { pass: fails.length === 0, fails, noCheck, info };
