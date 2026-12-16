// The page's idle callbacks while a SphereMesh job runs (#3746): the pump's slices yield through background tasks,
// which leave the page no idle period, so from the page's first ready on, every SM_IDLE_EVERY ms of its wall time one
// yield goes through requestIdleCallback, and the idle callbacks queued before it run then (02-gpu-regions.js, smPump).
// The scene of steps_sm_standin_cmd.js (exp(H), the region forced forward, at rest on w₁: the carry draws its
// SphereMesh), its mesh dropped (__cmwSmReset) and rebuilt:
// - P-g: the page's first mesh, built before its first ready, yields through tasks alone (__cmwSphere().stats: at that
//   ready, slices made and no idle yield; the first ready the pump saw, idleFrom, with none before it);
// - P-b (control): with no job running, IDLE_N idle callbacks (timeout IDLE_TIMEOUT_MS) each run within QUIET_MS;
// - P-a: queued once the job runs, each runs within P_A_MS and before its timeout, while the job still runs, and the
//   pump made idle yields (ROUNDS rebuilds; the waits go in info);
// - P-c: the job still ends and publishes its mesh, its slices going on between the callbacks' queueing and their run.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return !!cond; };
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
// (each bar: the largest reading on llvmpipe + 75 ms, rounded down to 5. P_A_MS, from P-a's largest wait per run, 12
// runs and 29 rebuilds of the head, the last three a reviewer's: 132.4, 130.0, 100.6, 127.7, 108.1, 99.3, 101.7, 139.3,
// 100.2, 98.2, 141.0, 137.3 ms; base: the waits run to the job's end or their timeout, 1.7-2.0 s. QUIET_MS, from P-b's
// largest wait per run on any build, 11 runs: 0.2, 5.1, 0.2, 0.1, 5.0, 2.6, 0.2, 8.1, 54.5, 9.6, 0.3 ms)
const WAIT_MS = 120000, ROUNDS = 2, IDLE_N = 3, IDLE_TIMEOUT_MS = 2000, QUIET_MS = 125, P_A_MS = 215;
const READY = '(() => { const s = __cmwSteps(); return !s.moving && (!s.ready || s.ready.ready); })()';
const IDLE = '!__cmwSphere().running && !__cmwSphere().jobs.length';
const H = { id: 's1', kind: 'halfplane', a: [0, 0], b: [1, 0] };
const ns = `svpi${Date.now()}`;
const st = { v3: true, v4: true, nextId: 50, focus: 0, rightMode: 'image', srcView: { cx: 0, cy: 1, s: 30 },
  shapes: [H], steps: [{ type: 'exp', params: {}, on: true }] };
// IDLE_N idle callbacks queued (once the pump runs, with job), each one's wait, didTimeout and whether the pump still
// ran then; the job's end, the pump's slices at the queueing and at the last callback, its idle yields at the queueing
// and at the end; done: the callbacks have run and, with job, the job has ended
const queue = (job) => `(() => {
  const P = window.__pi = { on: true, waits: [], t0: performance.now(), at: null, end: null };
  ${job ? '__cmwSmReset();' : ''}
  const ask = () => {
    const s0 = __cmwSphere().stats;
    P.at = performance.now() - P.t0; P.slices0 = s0.slices; P.idle0 = s0.idle || 0;
    for (let i = 0; i < ${IDLE_N}; i++) {
      const q = performance.now();
      requestIdleCallback((d) => {
        const s = __cmwSphere();
        P.waits.push({ ms: +(performance.now() - q).toFixed(1), timedOut: d.didTimeout, running: s.running });
        if (P.waits.length === ${IDLE_N}) P.slices1 = s.stats.slices;
      }, { timeout: ${IDLE_TIMEOUT_MS} });
    }
  };
  const poll = () => {
    const s = __cmwSphere();
    if (P.at == null && (${!job} || s.running)) ask();
    if (P.at != null && P.waits.length === ${IDLE_N} && (${!job} || (!s.running && !s.jobs.length))) {
      P.end = performance.now() - P.t0; P.built = s.stats.built; P.idle1 = s.stats.idle || 0; P.on = false; return;
    }
    if (performance.now() - P.t0 > 60000) { P.on = false; return; }
    setTimeout(poll, 5);
  };
  poll(); return 1; })()`;
const READ = '({ at: __pi.at, end: __pi.end, waits: __pi.waits, slices0: __pi.slices0, slices1: __pi.slices1, '
  + 'built: __pi.built, idle0: __pi.idle0, idle1: __pi.idle1 })';
const STATS = '(({ slices, idle, idleFrom }) => ({ slices, idle: idle || 0, idleFrom: idleFrom || null }))'
  + '(__cmwSphere().stats)';

await view(1200, 800, false, false);
await go(`http://localhost:${PORT}/gl-helpers.html`);
await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && typeof __cmwSphere === "function" '
  + '&& typeof __cmwSet === "function" && !!window.GLR' });
await ev(`__cmwSet('paths', false), __cmwHideStrokes(true), __cmwForceForward([${JSON.stringify(H.id)}]), 1`);
await ev(`__cmwSteps(${JSON.stringify({ scope: 'in', surf: 'plane', T: 0, go: 1, now: true })}); 1`);
await settled({ max: WAIT_MS, until: `${READY} && ${IDLE} && __cmwSphere().stats.built >= 1` });
info.first = await ev('__cmwSphere().entries.map((e) => ({ slot: e.slot, settleMs: e.settleMs, slices: e.slices }))');
const atReady = info.atReady = await ev(STATS);
// P-b (control): the pump idle
{
  await ev(queue(false));
  await settled({ max: WAIT_MS, panes: false, until: '!window.__pi.on' });
  const r = info.quiet = await ev(READ);
  ok(`P-b (control): with no job running, ${IDLE_N} idle callbacks each run within ${QUIET_MS} ms`,
    r.waits.length === IDLE_N && r.waits.every((w) => w.ms <= QUIET_MS && !w.timedOut), r);
}
// P-a, P-c: the mesh dropped and rebuilt, the callbacks queued once the pump runs (__cmwSmReset zeroes the stats but
// idleFrom: built and idle count from it)
for (let round = 0; round < ROUNDS; round++) {
  await settled({ max: WAIT_MS, until: `${READY} && ${IDLE}` });
  await ev(queue(true));
  await settled({ max: WAIT_MS, panes: false, until: '!window.__pi.on' });
  const r = info['rebuild' + round] = await ev(READ);
  r.entries = await ev('__cmwSphere().entries.map((e) => ({ slot: e.slot, settleMs: e.settleMs, slices: e.slices }))');
  ok(`P-a (rebuild ${round}): ${IDLE_N} idle callbacks queued while the mesh job runs each run within ${P_A_MS} ms, `
    + 'before their timeout, while the job still runs, the pump yielding through idle time', r.waits.length === IDLE_N
    && r.waits.every((w) => w.ms <= P_A_MS && !w.timedOut && w.running) && r.idle1 > r.idle0, r);
  ok(`P-c (rebuild ${round}): the job ends and publishes its mesh, its slices going on until the callbacks ran`,
    r.end != null && r.built >= 1 && r.entries.length > 0 && r.slices1 > r.slices0, r);
}
// P-g: no idle yield before the page's first ready
{
  const r = info.gate = Object.assign({ atReady }, { after: await ev(STATS) });
  const from = r.after.idleFrom;
  ok('P-g: the first mesh, built before the page\'s first ready, yields through tasks alone (at that ready: slices '
    + 'made, no idle yield; the first ready the pump saw, with no idle yield before it)', atReady.slices > 0
    && atReady.idle === 0 && !!from && from.idle === 0, r);
}
return { pass: fails.length === 0, fails, info };
