// The seed check of a step's glide after a change of the window (#3702): the check (#3478) is keyed by the window, which
// svInvKey does not name, so a zoom or a pan makes a new check that no glide job is queued for; svReady's inverse part
// counts it, and a seed job steps it (svSeedJob). [Cayley, Γ] with a disc on z, Inside regions, desk 1440 × 900, at rest
// on z (Γ's glide, step 2's, is by a Newton op with neither seeds nor every root):
//  - zoom: from ×1 (s 90) to ×¼ (s 22.5), a seed job is queued at once, and ready comes within READY_MS of the zoom,
//    Γ's check done;
//  - back to ×1: that window's check is done, so no seed job is queued, and ready comes within READY_MS;
//  - pan: the centre moved by PAN at ×¼, ready within READY_MS, the check done;
//  - parked: the thread parked between z and w₁ (x PARK_X), zoomed there, ready while parked (svReady's inverse part
//    counts only at rest), then at rest on z ready within READY_MS, the check done;
//  - the checks' cost (ratchets): READY_N new ×¼ windows in turn at rest on z, each zoomed to from ×1, one check
//    each: the median of ms from the window set to ready (in-page, polled every 5 ms) at most READY_BOUND, and of the
//    check's own time at most CHECK_BOUND; no WebGL call during a check's t's (seedOf's gl, counted by a wrapper of
//    every WebGL method);
//  - a press during an unfinished check (a new ×¼ window and Play in one call, at rest on w₁): the gate waits for ready,
//    whose inverse part counts the check, so the press's first moving frame has the check's answer (done, the carried
//    meshes' with the reason of the misses), not the lock's "not yet checked".
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const CAYLEY = { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true }, GAMMA = { type: 'gamma', params: {}, on: true };
const Z_DISC = { id: 'd0', kind: 'disc', c: [0.3, 0.2], r: 0.6, ci: 0, visible: true };
// the bound on ready after a change of the window (measured 0.2 to 0.8 s on llvmpipe); without a seed job (svSeedJob)
// ready never comes after a zoom or a pan (#3702)
const READY_MS = 10000;
const S1 = 90, S4 = 22.5, PAN = 1.5, PARK_X = 0.5;
const START_WAIT = 30000, DRAWN_WAIT = 120000, POLL_MS = 50;
// the ratchets over READY_N new windows, SHIFT apart (ms, a run's median of them; each bound the largest of 4 runs'
// medians on llvmpipe + 75, rounded to 5 ms toward 0): READY_BOUND on ready after the window's change (251, 251, 247,
// 257), CHECK_BOUND on the check's own time (seedOf's ms, the time its t's took: 21.3, 21.2, 20.6, 21.3). The check
// ends inside the wait for the pole tracks' part (polesOverCheck: by how much that part ends after it), as a seed job
// waits for neither the rest of svReady nor the idle wait after input (svInvWarmNext), and makes no WebGL call
const READY_N = 24, SHIFT = 0.05, READY_BOUND = 330, CHECK_BOUND = 95;
const median = (a) => { const v = a.slice().sort((x, y) => x - y); return v.length ? v[Math.floor((v.length - 1) / 2)] : null; };
const drawn = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const seedJobs = '__cmwSteps().invJobs.filter((j) => j.seed).length';
const gammaCheck = () => ev('__cmwSteps().seedOf(2)');
// ms from now until __cmwSteps().ready is ready, at most READY_MS (null past it), with svReady's parts then
async function readyIn() {
  const t0 = Date.now();
  for (;;) {
    const r = await ev(`(() => { const q = __cmwSteps().ready;
      return { ready: q.ready, done: q.done, total: q.total, inverse: q.parts.inverse || null }; })()`);
    if (r.ready) return { ms: Date.now() - t0, r };
    if (Date.now() - t0 > READY_MS) return { ms: null, r };
    await sleep(POLL_MS);
  }
}
const setWin = (cx, cy, s) => ev(`__cmwSet('srcView', { cx: ${cx}, cy: ${cy}, s: ${s} }), 1`);

await view(1440, 900, false, false);
const ns = 'svsw' + Date.now();
const st = {
  v3: true, v4: true, v5: true, v6: true, alpha: 1, shapes: [Z_DISC], steps: [CAYLEY, GAMMA], nextId: 50, focus: 0,
  srcView: { cx: 0, cy: 0, s: S1 }, homAll: false,
};
await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
await settled({ max: START_WAIT, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
await adopted();
await ev(`__cmwSet('alpha', 1), __cmwSet('paths', false), 1`);
await ev(`__cmwSteps({ scope: 'in', surf: 'plane', go: 0, now: true })`); await settled({});
await settled({ max: DRAWN_WAIT, until: `!__cmwSteps().moving && __cmwSteps().ready.ready && ${drawn}` });
info.x1 = await gammaCheck();
ok('×1: Γ\'s seed check is made and done before the zoom', !!info.x1 && info.x1.done, info.x1);

// ---- zoom ×1 -> ×¼ ----
await setWin(0, 0, S4);
const jobs4 = await ev(`(__cmwSteps().ready, ${seedJobs})`);
const z4 = await readyIn();
info.zoom = { jobs: jobs4, ms: z4.ms, r: z4.r, seed: await gammaCheck() };
ok('zoom to ×¼: a seed job is queued for the new window\'s check', jobs4 > 0, info.zoom);
ok(`zoom to ×¼: ready within ${READY_MS} ms`, z4.ms != null, info.zoom);
ok('zoom to ×¼: Γ\'s check for the new window is done', !!info.zoom.seed && info.zoom.seed.done && info.zoom.seed.n > 0, info.zoom);

// ---- back to ×1: its check is done, nothing queued ----
await setWin(0, 0, S1);
const jobs1 = await ev(`(__cmwSteps().ready, ${seedJobs})`);
const z1 = await readyIn();
info.back = { jobs: jobs1, ms: z1.ms, r: z1.r, seed: await gammaCheck() };
ok('back to ×1: no seed job is queued (that window\'s check is done)', jobs1 === 0 && !!info.back.seed && info.back.seed.done, info.back);
ok(`back to ×1: ready within ${READY_MS} ms`, z1.ms != null, info.back);

// ---- pan at ×¼ ----
await setWin(0, 0, S4);
await readyIn();
await setWin(PAN, 0, S4);
const p = await readyIn();
info.pan = { ms: p.ms, r: p.r, seed: await gammaCheck() };
ok(`pan at ×¼: ready within ${READY_MS} ms`, p.ms != null, info.pan);
ok('pan at ×¼: Γ\'s check for the panned window is done', !!info.pan.seed && info.pan.seed.done, info.pan);

// ---- parked between z and w₁, zoomed there ----
await ev(`__cmwSteps({ park: ${PARK_X} }), 1`);
await settled({ max: DRAWN_WAIT, until: `Math.abs(__cmwSteps().x - ${PARK_X}) < 1e-9 && ${drawn}` });
await setWin(-PAN, 0.5, S4);
const pk = await readyIn();
info.parked = { ms: pk.ms, r: pk.r };
ok(`parked, zoomed: ready within ${READY_MS} ms`, pk.ms != null, info.parked);
await ev('__cmwSteps({ go: 0, now: true }), 1');
await settled({ max: DRAWN_WAIT, until: `!__cmwSteps().moving && __cmwSteps().x === 0 && ${drawn}` });
const pr = await readyIn();
info.parkedRest = { ms: pr.ms, r: pr.r, seed: await gammaCheck() };
ok(`parked, zoomed, then at rest on z: ready within ${READY_MS} ms`, pr.ms != null, info.parkedRest);
ok('parked, zoomed, then at rest on z: Γ\'s check for that window is done', !!info.parkedRest.seed && info.parkedRest.seed.done, info.parkedRest);

// ---- the checks' cost (ratchets): READY_N new ×¼ windows in turn at rest on z, one check each ----
// (every WebGL call counted in __cmwGlCalls, which the check's t's read: seedOf's gl)
await ev(`(() => {
  if (window.__cmwGlCalls != null) return 1;
  window.__cmwGlCalls = 0;
  for (const P of [WebGL2RenderingContext.prototype, WebGLRenderingContext.prototype]) {
    for (const k of Object.getOwnPropertyNames(P)) {
      const d = Object.getOwnPropertyDescriptor(P, k);
      if (k === 'constructor' || !d || typeof d.value !== 'function') continue;
      const f = d.value;
      P[k] = function (...a) { window.__cmwGlCalls++; return f.apply(this, a); };
    }
  }
  return 1;
})()`);
const gl0 = await ev('window.__cmwGlCalls');
const rt = [];
for (let k = 1; k <= READY_N; k++) {
  // (back to ×1 first: the zoom to ×¼ retakes the window, recentreClip, and a shift alone of SHIFT would not)
  await setWin(0, 0, S1);
  await readyIn();
  rt.push(await ev(`new Promise((done) => {
    const t0 = performance.now(), at = () => Math.round(performance.now() - t0);
    let poles = null, check = null;
    __cmwSet('srcView', { cx: ${(k * SHIFT).toFixed(3)}, cy: 0.3, s: ${S4} });
    const poll = () => {
      const q = __cmwSteps(), r = q.ready, c = q.seedOf(2);
      if (poles === null && r.parts.poles && r.parts.poles.done === r.parts.poles.total) poles = at();
      if (check === null && c && c.done) check = at();
      if (r.ready) done({ ms: at(), poles, check, seed: c });
      else if (performance.now() - t0 > ${READY_MS}) done({ ms: null });
      else setTimeout(poll, 5);
    };
    setTimeout(poll, 5);
  })`));
}
const rms = rt.map((r) => r.ms).filter((x) => x != null), rm = median(rms);
const cms = rt.map((r) => r.seed && r.seed.ms).filter((x) => x != null), cm = median(cms);
const over = rt.filter((r) => r.poles != null && r.check != null).map((r) => r.poles - r.check);
const glAll = (await ev('window.__cmwGlCalls')) - gl0;
info.checks = { ready: rm, readyBound: READY_BOUND, checkMs: cm, checkBound: CHECK_BOUND, polesOverCheck: median(over),
  poles: median(rt.map((r) => r.poles).filter((x) => x != null)), check: median(rt.map((r) => r.check).filter((x) => x != null)), glAll, rt };
ok(`${READY_N} new windows: no WebGL call during a check's t's (the page made ${glAll} meanwhile)`,
  glAll > 0 && rt.every((r) => r.seed && r.seed.gl === 0), info.checks);
ok(`${READY_N} new windows: each ready within ${READY_MS} ms, its check done`,
  rms.length === READY_N && rt.every((r) => r.seed && r.seed.done), info.checks);
ok(`${READY_N} new windows: ready after the window's change, median ${rm} ms, at most ${READY_BOUND} ms`,
  rm != null && rm <= READY_BOUND, info.checks);
ok(`${READY_N} new windows: the check's own time, median ${cm} ms, at most ${CHECK_BOUND} ms`, cm != null && cm <= CHECK_BOUND, info.checks);

// ---- a press during an unfinished check: the gate waits for the check, so the first moving frame has its answer ----
await setWin(0, 0, S1);
await ev('__cmwSteps({ go: 1, now: true }), 1');
await settled({ max: DRAWN_WAIT, until: `!__cmwSteps().moving && __cmwSteps().x === 1 && __cmwSteps().ready.ready && ${drawn}` });
const pc = await ev(`new Promise((done) => {
  const x0 = __cmwSteps().x, t0 = performance.now();
  __cmwSet('srcView', { cx: -0.7, cy: 0.2, s: ${S4} });
  __cmwSteps({ play: true });
  const tick = () => {
    const q = __cmwSteps();
    if (q.x > x0 + 0.001 && !q.gating) {
      done({ ms: Math.round(performance.now() - t0), path: q.glide && q.glide.path, reason: q.glide && q.glide.reason, seed: q.seedOf(2) });
      return;
    }
    if (performance.now() - t0 > 60000) { done(null); return; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
})`);
await ev('__cmwSteps({ play: false }), 1');
info.pressUnchecked = pc;
ok('a press during an unfinished check: its first moving frame has the check\'s answer (done, the carried meshes\' for its misses)',
  !!pc && pc.path === 'mesh' && /seeds miss/.test(pc.reason || '') && !!pc.seed && pc.seed.done, pc);

return { pass: fails.length === 0, fails, info };
