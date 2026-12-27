// A Play press that comes while a still carried Landscape frame waits for its refinement waits for the Play gate alone
// (#4203): the refinement's frames give way to the press. Example 24 with All on the Landscape, the thread parked on
// plane 1 (1200 x 800, dpr 1); its source view zoomed by ZOOM at rest draws the zoom's frame, unrefined, and once it has
// stood CARRY_STILL_MS (carryStill) the carried grids' levels passes are made between frames (carryRfLevels) and the next
// frame reads them and draws the refined grids, 2.7 to 3.7 s on lavapipe, whose main thread it holds. Each Landscape
// frame (GLR.drawLandscape) is kept with the levels passes made before it since the last one, those made in it, whether it
// drew refined grids (its carriedRf) and whether it was drawn as moving.
// - rest, no press (one page): the zoom's refined frame comes, with grids refined (control), and is the second Landscape
//   frame from the zoom: no frame between draws the unrefined still state again (a whole frame, 0.46 to 0.66 s on
//   lavapipe). Then the source view goes back, and the same zoom is made with GLR.carryHold on (the Play gate's hold)
//   for HOLD_MS: no levels pass is made and no frame is drawn refined while it holds; the hold let go, the next frame
//   makes the passes and the one after it draws refined grids (control: the refinement made in screen frames): the same
//   levels in every grid (__cmwLandRf().grids) and the same picture as the rest frame's (held_frames' grab, every pixel);
// - ROUNDS pairs of presses, each on a fresh page: T, ▶ (key K) PRESS_MS after the zoom, before its refined frame; C, ▶
//   with no zoom. Each is timed from the moment the press was meant to land (a keydown the page takes late, while a frame
//   holds its main thread, counts) to the first animation frame whose thread has left plane 1. For T: the gate waits
//   (control: __cmwSteps().gating just after the keydown), and from the keydown to the glide's first frame no Landscape
//   frame makes a levels pass or draws refined grids; and the timing row (TIMING, #4203): the median over the rounds of
//   T's wait less C's is under PAIR_BAR (a noCheck, with its reading, when a round's 1-minute load, waited on at its
//   start (quietWait) and read to its end (sectionLoad), is over ci/perf_busy.js's defaultLoadMax).
// In the steps view (ci/suite_views.js). A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, noCheck, info }.
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { wordsOff, UNHELD, grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
// PAIR_BAR (CONTRIBUTING's noisy-ms form, a gate wait: the largest + 2 SD, rounded down to 5 ms): the row's median of
// T - C in 7 quiet runs, 424 233 213 228 231 229 215 ms (SD 75.6) -> 575; llvmpipe, Vulkan 1.4.318, 1-minute loads 1.6 to
// 3.1, 27 Dec 2026, #4203. The base, the refined frame drawn before the press is taken: 3755 ms; 575 is short of halfway
// from the head's readings (193 to 236) to it, so the row catches that defect; rows T1-T3 catch it deterministically.
// These runs are this TIMING row's record. Its gating bar comes from 6 or more judged gate runs under the load guard, at
// code identical to the landed head.
// HOLD_MS, the hold row's absence window: past the zoom's own frame (0.46 to 0.66 s on lavapipe) and CARRY_STILL_MS (350),
// 1.01 s at most from the zoom, by when an unheld refinement has made its levels passes (they come between frames, at
// the still wait's end, long before its refined frame's 2.7 to 3.7 s): 1200 leaves 190 ms over that, and is kept.
const ZOOM = 0.9, PRESS_MS = 250, HOLD_MS = 1200, ROUNDS = 3, RF_WAIT = 60000, PAIR_BAR = 575;
// (the 1-minute load under which the timing row is judged, and the wait for it: ci/perf_busy.js's)
const BUSY = process.mainModule.require(path.join(DIR, '..', '..', 'ci', 'perf_busy.js'));
const LOAD_MAX = BUSY.defaultLoadMax(process.mainModule.require('os').cpus().length), QUIET_MS = 60000;
const quietLoad = async () => +(await BUSY.quietWait({ limit: LOAD_MAX, maxWaitMs: QUIET_MS, pollMs: 1000, sleep, log: () => {} })).after.toFixed(2);
const readLoad = () => +BUSY.sectionLoad().toFixed(2);
// (the parked frame's refinement is built and drawn: a frame has reported its refined grids, where QUIET alone holds in the
// frames before the still wait has begun)
const REFINED = ' && Object.keys(__cmwLandRf().grids).length > 0';
const rAF2 = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';
const QUIET = `!__cmwSteps().moving && __cmwSvX() === 1 && ${UNHELD} && !__cmwLandPoleState().pending && !__cmwLandPoleState().fading && !__cmwLandRf().pending`;
// a fresh page at rest on plane 1, its Landscape frames kept from here on (__lpr.calls, while __lpr.on):
// [ms from __lpr.t0 to its start, passes before it since the last frame, passes in it, 1 when it drew refined grids, 1 when moving]
const open = async (tag) => {
  await view(1200, 800, false, false);
  await go(`http://localhost:${PORT}/test.html?view=steps&ns=lpr${tag}${Date.now()}`);
  const up = await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR && !!GLR.carryRfStats' });
  if (!up.ok) throw new Error('the page hooks are not up after the navigation: ' + JSON.stringify(up));
  await ev('__cmwExample(24), 1');
  await settled({ max: 120000, until: '__cmwSteps().ready.ready && GLR.pendingLinks === 0' });
  await wordsOff();
  await ev(`__cmwSteps({ scope: 'all', surf: 'land', T: 0, go: 0, now: true, clock: 0 }); 1`);
  await settled({ max: 60000 });
  await ev('__cmwSteps({ go: 1, now: true }), 1');
  await settled({ max: 120000, until: QUIET });
  await ev(rAF2);
  await settled({ max: 120000, until: QUIET + REFINED });
  await ev(`(() => { const R = window.__lpr = { on: false, t0: 0, calls: [], pEnd: GLR.carryRfStats.passes }; const f = GLR.drawLandscape;
    GLR.drawLandscape = function (st) { const p0 = GLR.carryRfStats.passes, t = Math.round(performance.now() - R.t0); let r = null;
      try { r = f.apply(this, arguments); return r; } finally { const p1 = GLR.carryRfStats.passes;
        if (R.on) R.calls.push([t, p0 - R.pEnd, p1 - p0, r && r.carriedRf && Object.keys(r.carriedRf).length ? 1 : 0, st && st.motion ? 1 : 0]);
        R.pEnd = p1; } };
    return 1; })()`);
};
const record = () => ev('(__lpr.calls = [], __lpr.pEnd = GLR.carryRfStats.passes, __lpr.t0 = performance.now(), __lpr.on = true, 1)');
const zoom = async (s) => {
  const v = await evJson('JSON.stringify(__cmwFigureState().srcView)');
  await ev(`__cmwSet('srcView', { cx: ${v.cx}, cy: ${v.cy}, s: ${s == null ? v.s * ZOOM : s} }), 1`);
  return v.s;
};
const grids = async () => evJson('JSON.stringify(__cmwLandRf().grids)');
const refinedCall = '__lpr.calls.some((c) => c[3])';
// ---- rest, no press; then the same zoom under the gate's hold
{
  await open('R');
  info.drawnBy = await ev('(() => { const g = document.createElement("canvas").getContext("webgl2"), e = g && g.getExtension("WEBGL_debug_renderer_info"); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ""; })()');
  const load0 = await quietLoad();
  await record();
  const s0 = await zoom();
  await settled({ max: RF_WAIT, panes: false, until: refinedCall });
  await settled({ max: RF_WAIT, until: QUIET });
  const calls = await evJson('JSON.stringify((__lpr.on = false, __lpr.calls))');
  const k = calls.findIndex((c) => c[3]), g = await grids();
  info.rest = { load: [load0, readLoad()], calls, refinedAt: k, grids: g };
  ok('rest: the zoom\'s still frame is drawn refined, with its grids refined (control)', k >= 0 && Object.values(g).some((x) => x.cells > 0), info.rest);
  ok('rest: the refined frame is the second Landscape frame from the zoom (no frame between draws the unrefined still state again)', k === 1 && calls[0][3] === 0, info.rest);
  await grab('rest');
  await zoom(s0);
  await settled({ max: RF_WAIT, until: QUIET });
  await record();
  await ev('GLR.carryHold(true), 1');
  await zoom();
  await sleep(HOLD_MS);
  const held = await evJson('JSON.stringify(__lpr.calls)');
  await ev('GLR.carryHold(false), __cmwHideStrokes(false), 1');
  await settled({ max: RF_WAIT, panes: false, until: refinedCall });
  await settled({ max: RF_WAIT, until: QUIET });
  const after = await evJson('JSON.stringify((__lpr.on = false, __lpr.calls))');
  const g2 = await grids();
  info.hold = { held, after, grids: g2 };
  ok(`hold: while the gate's hold stands (${HOLD_MS} ms from the zoom), no levels pass is made and no frame is drawn refined`, held.length > 0 && held.every((c) => !c[1] && !c[2] && !c[3]), held);
  const kp = after.findIndex((c) => c[2] > 0), kr = after.findIndex((c) => c[3]);
  ok('hold let go: a frame makes the levels passes and a later one draws refined grids (control: the refinement made in screen frames)', kp >= held.length && kr > kp, after);
  ok('hold let go: the refined grids have the rest frame\'s levels', JSON.stringify(g2) === JSON.stringify(g), { rest: g, hold: g2 });
  await grab('hold');
  const d = await compare('rest', 'hold');
  info.hold.diff = d;
  ok('hold let go: the refined picture is the rest frame\'s, every pixel', !!d && d.apart === 0, d);
}
// ---- the paired presses
const ARM = `(() => { window.__pressRec = null; const rec = { t0: 0, t1: 0, calls0: 0 };
  window.addEventListener('keydown', (e) => { if (rec.t0 || e.key.toLowerCase() !== 'k') return; rec.t0 = performance.now(); rec.calls0 = __lpr.calls.length;
    setTimeout(() => { rec.gating = !!__cmwSteps().gating; }, 0);
    const tick = () => { if (Math.abs(__cmwSteps().x - 1) > 1e-6) { rec.t1 = performance.now(); window.__pressRec = rec; return; } requestAnimationFrame(tick); };
    requestAnimationFrame(tick); }, { capture: true }); return 1; })()`;
const press = async (tag, zoomed) => {
  await open(tag);
  const l0 = await quietLoad();
  await record();
  await ev(ARM);
  if (zoomed) await zoom();
  await sleep(zoomed ? PRESS_MS : 0);
  const meant = Date.now();
  await key('k');
  await settled({ max: RF_WAIT, panes: false, until: '!!window.__pressRec' });
  const p = await evJson('JSON.stringify(Object.assign({ origin: performance.timeOrigin, rt0: __lpr.t0, calls: (__lpr.on = false, __lpr.calls) }, window.__pressRec))');
  const t0e = p.origin + p.t0, t1e = p.origin + p.t1;
  // (the frames begun from the keydown to the glide's first frame)
  const after = p.calls.slice(p.calls0).filter((c) => c[0] <= p.t1 - p.rt0);
  return { tag, load: [l0, readLoad()], wait: Math.round(t1e - meant), late: Math.round(t0e - meant), gating: p.gating, after, calls: p.calls };
};
info.pairs = [];
for (let i = 1; i <= ROUNDS; i++) {
  const T = await press('T' + i, true), C = await press('C' + i, false);
  info.pairs.push({ T, C, d: T.wait - C.wait });
  ok(`T${i}: the press waits behind the Play gate (control)`, T.gating === true, T);
  ok(`T${i}: from the keydown to the glide's first frame no Landscape frame makes a levels pass or draws refined grids`, T.after.every((c) => !c[1] && !c[2] && !c[3]), T.after);
}
const ds = info.pairs.map((p) => p.d).sort((a, b) => a - b), med = ds[(ds.length - 1) >> 1];
info.median = med;
const loads = info.pairs.flatMap((p) => [...p.T.load, ...p.C.load]);
if (loads.every((l) => l < LOAD_MAX)) ok(`timing: the median over ${ROUNDS} rounds of T's wait less C's is under ${PAIR_BAR} ms`, med < PAIR_BAR, { ds, med, loads });
else noCheck.push(`timing: median ${med} ms, rounds ${ds.join(', ')} ms, loads ${loads.join(', ')} not all under ${LOAD_MAX}, not judged`);
return { pass: fails.length === 0, fails, noCheck, info };
