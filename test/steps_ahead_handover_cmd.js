// The render-ahead probe after a glide's hand-over fade (#3704, #3718): the chain's frame cost not known, a glide that ends
// in a hand-over fade is probed once the fade has ended (svAheadProbe). Γ's sin ∘ sin at the desk (#3704's scene), the
// glides forced onto the carried meshes (__cmwForceForward(['__svGlide'])), a wall-clock glide 1.95 -> 2 whose places the
// inverse pass does not draw ('mesh: unbounded range outside the innermost family'), on a page just opened each time:
// - the probe draws no frame for it: it gives up as not exact (svAheadExact's answer, exact false) with its frame count
//   unchanged (the main thread's long tasks from the fade's end on are kept in info, PerformanceObserver);
// - a probe frame whose GPU fence does not finish (GLR.gpuDone answering false, as at its AHEAD_FENCE_MAX_MS cap) is no
//   measurement: z^-2 over a disc (steps_ahead_cmd's chain, its frames exact), its glide 0 -> 1 probed with gpuDone made
//   to answer false at once, ends the probe on that frame ('done', slow 'fence'), with a cost past aheadWaitMs, so every
//   glide of the chain plays live ('time', aheadPlan's rows) and not one is drawn ahead on a frame never timed.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return !!cond; };
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const K = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'steps_chain_kit.js'), 'utf8'))({ ev, go, view, settled, PORT });
const WAIT_MS = 120000, LONG_MS = 300, PROBE_QUIET_MS = 1000;
const SIN2 = [{ type: 'sin', params: {}, on: true }, { type: 'sin', params: {}, on: true }];
const READY = '(() => { const s = __cmwSteps(); return !s.moving && (!s.ready || s.ready.ready); })()';
// the probe ended (drawn, given up or stopped), or none started
const PROBED = "(p => !p || (p.state !== 'waiting' && p.state !== 'drawing'))(__cmwSteps().aheadProbe)";
// (a held place: moving stays true, so the wait is for its frame's readiness, the panes' checks on)
const HELD = '__cmwSteps().ready.ready && Math.abs(__cmwSteps().x - 1.95) < 1e-6';
// the scene on a page just opened, the thread held at 1.95 after a glide 0 -> 2 (the glide 0 -> 2 is probed too: its probe
// ends before the thread is held)
const openScene = async () => {
  await K.openChain({ ns: 'svah' + Date.now(), steps: SIN2, shapes: [], srcView: { cx: 0, cy: 3, s: 120 }, w: 1200, h: 800,
    max: 60000 });
  await ev(`__cmwSet('alpha', 0.85); __cmwForceForward(['__svGlide']); __cmwSteps({ T: 0, go: 0, now: true }); 1`);
  await settled({ max: WAIT_MS, until: READY });
  await ev('__cmwSteps({ go: 2 }); 1');
  await settled({ max: WAIT_MS, until: `${READY} && ${PROBED}` });
  await ev('__cmwSteps({ x: 1.95 }); 1');
  await settled({ max: WAIT_MS, until: HELD });
};
// the glide 1.95 -> 2 pressed, read after each animation frame: the fade's end, then the probe's end; long tasks observed
// throughout
const GLIDE = `(() => {
  const P = window.__ah = { on: true, end: null, probeEnd: null, lt: [], probe: null };
  P.d0 = (__cmwSteps().aheadProbe || { drawn: 0 }).drawn;
  try { P.obs = new PerformanceObserver((l) => { for (const e of l.getEntries()) P.lt.push([e.startTime, e.duration]); });
    P.obs.observe({ type: 'longtask' }); } catch (e) { P.noObs = String(e); }
  let was = false;
  const tick = () => {
    const now = performance.now(), fading = !!(__cmwPaneStatus('L') || {}).fading, a = __cmwSteps().aheadProbe;
    if (was && !fading && P.end == null) P.end = now;
    was = was || fading;
    if (P.end != null && P.probeEnd == null && a && a.state !== 'waiting' && a.state !== 'drawing') P.probeEnd = now;
    const done = P.probeEnd != null && now - P.probeEnd >= ${PROBE_QUIET_MS};
    if (done || (P.end != null && now - P.end > 60000)) { P.on = false; P.probe = a; if (P.obs) P.obs.disconnect(); return; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  __cmwSteps({ go: 2 });
  return 1;
})()`;
const READ = `(() => { const P = __ah, r = (t) => (t == null ? null : Math.round(t - P.end));
  return { end: P.end != null, probe: P.probe && { state: P.probe.state, why: P.probe.why, exact: P.probe.exact,
    drawn: P.probe.drawn - P.d0, frames: P.probe.frames }, probeEnd: r(P.probeEnd),
    long: P.lt.filter((e) => e[0] + e[1] > P.end && e[1] >= ${LONG_MS}).map((e) => [r(e[0]), Math.round(e[1])]),
    noObs: P.noObs || null }; })()`;
const run = async () => {
  await openScene();
  await ev(GLIDE);
  await settled({ max: WAIT_MS, only: true, panes: false, until: '!window.__ah.on' });
  const r = await ev(READ);
  await settled({ max: WAIT_MS, until: READY });
  return r;
};

await view(1200, 800, false, false);
{
  const r = info.quiet = await run();
  ok('after the fade the probe draws no frame for a glide whose places the inverse pass does not draw: it gives up as not '
    + 'exact (svAheadExact: false), its frame count unchanged',
    r.end && !!r.probe && r.probe.state === 'gave up' && r.probe.why === 'not exact' && r.probe.exact === false
    && r.probe.drawn === 0, r);
}
{
  await K.openChain({ ns: 'svaf' + Date.now(), steps: [{ type: 'pown', params: { n: -2 }, on: true }],
    shapes: [{ id: 'd1', kind: 'disc', c: [0, 0], r: 0.5, ci: 0, visible: true }], srcView: { cx: 0, cy: 0, s: 90 },
    w: 1200, h: 800, max: 60000 });
  await ev(`__cmwSet('paths', false), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }), 1`);
  await settled({ max: WAIT_MS, until: READY });
  // (gpuDone answers false at once until the probe ends; the page's own put back whatever happens)
  await ev(`(() => { const g = window.__afKeep = GLR.gpuDone; GLR.gpuDone = () => Promise.resolve(false);
    __cmwSteps({ go: 1 }); return 1; })()`);
  let f;
  try {
    await settled({ max: WAIT_MS, until: `${READY} && !!__cmwSteps().aheadProbe && ${PROBED}` });
  } finally {
    f = info.fence = await ev(`(() => { if (window.__afKeep) GLR.gpuDone = window.__afKeep;
      const s = __cmwSteps(), p = s.aheadProbe, pl = s.aheadPlan;
      return { probe: p && { state: p.state, slow: p.slow, frames: p.frames, cost: p.cost }, cost: s.aheadCost,
        waitMs: pl && pl.waitMs, plans: pl ? [...new Set(pl.rows.map((r) => r.plan))] : null }; })()`);
  }
  ok('a probe frame whose fence does not finish is no measurement: the probe ends on it (slow \'fence\'), its cost past '
    + 'aheadWaitMs, and every glide of the chain plays live (\'time\')',
    !!f.probe && f.probe.state === 'done' && f.probe.slow === 'fence' && f.probe.frames === 1 && f.cost > f.waitMs
    && JSON.stringify(f.plans) === '["time"]', f);
}
return { pass: fails.length === 0, fails, info };
