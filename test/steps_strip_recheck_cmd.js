// The strips' recheck (#3862): a frame of the steps view that is coarse for interacting() alone (inside a slider's,
// a held key's or a drag's 150 ms) is fine once that ends, but the window's end asks no frame of its own, and the
// Opacity slider changes no preimage grid, so nothing else asks one: the parked frame stayed coarse. The frame keeps one
// recheck (svStripRecheck, 19-steps-strip.js), which asks one frame once interacting() is false. Scene:
// steps_glide_peel's Γ, parked at u 0.5, Everywhere, opacity 0.85, the carried meshes' path, desk, settled fine (FINE):
// - one step of the Opacity slider (#alphaRange's input, 0.85 to 0.84): the first fine frame comes within BAR ms of the
//   input. The bar is from at least 6 runs: the largest + 75 ms, rounded down to 5 ms, on llvmpipe; it is judged
//   only while the 1-min load average is under LOAD_MAX (ci/perf_busy.js's defaultLoadMax) at the input (after
//   waiting up to QUIET_MS for it, quietWait) and at every sample up to the fine frame, and on llvmpipe or a renderer whose name cannot
//   be read (DRAWN_BY); else it made no check, returned in noCheck with its time and why. Then the recheck is
//   ended (a bounded wait, END_MS), it asked exactly one frame, and in REST_MS (over ten of its SV_STRIP_RECHECK_MS polls)
//   no frame is asked but by a program landing (GLR.onReady: the ring's own draw tags, 'draw' and 'draw moving', left out);
// - one step, a slider held from it on (the input events of a range of the test's own, every 50 ms, which the app counts
//   as motion, motionInT, and draws nothing for) and, on the step's coarse frame, a second step (0.84 to 0.83: its frame is
//   coarse too, drawn under interacting(), and keeps the recheck the first frame left); the inputs go on until HELD_MS past
//   that coarse frame: the recheck asks no frame while interacting() holds (before the last of those inputs' 150 ms are over),
//   exactly one after, and the fine frame comes;
// - one step, and the thread to plane 1 (a frame at rest there draws no strips) from a poll that sees the step's coarse
//   frame has armed the recheck, while the recheck waits: the recheck ends without asking a frame.
// info: per scene the input's time, the fine frame's, the recheck's arms and asks, and the frames asked (the asker ring).
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, noCheck, info}.
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const need = (r, what) => { if (r && r.__exc !== undefined) throw new Error(what + ' failed: ' + r.__exc); return r; };
const os = process.mainModule.require('os'), BUSY = process.mainModule.require(path.join(DIR, '..', '..', 'ci', 'perf_busy.js'));
const LOAD_MAX = BUSY.defaultLoadMax(os.cpus().length), QUIET_MS = 60000, REST_MS = 1500, CAP_MS = 15000, HELD_MS = 500;
// (the input to the first fine frame, ms: the largest of 16 quiet runs + 75, rounded down to 5; 2,227-2,486 ms, llvmpipe (Vulkan
// 1.4.318), 4 cores, the 1-min load 1.2-3.8, each under LOAD_MAX)
const BAR = 2560;
const FINE = '__cmwSteps().ready.ready && __cmwSvFixed() && !__cmwSteps().layerMoved && __cmwStripFrame().fine';
const RECHECK = '(typeof __cmwStripRecheck === "function" ? __cmwStripRecheck() : { armed: null, arms: null, asks: null })';
// (in the page: from the input on, each animation frame; the first coarse frame after it and the first fine one after that)
const SAMPLER = `(() => { const W = window.__rk = { t0: performance.now(), coarse: null, fine: null };
  const tick = () => { const now = performance.now() - W.t0, f = __cmwStripFrame().fine;
    if (W.coarse === null && !f) W.coarse = now;
    else if (W.coarse !== null && W.fine === null && f) W.fine = now;
    if (W.fine === null && now < ${CAP_MS}) requestAnimationFrame(tick); };
  requestAnimationFrame(tick); return 1; })()`;
const slide = (v) => `(() => { const r = document.getElementById('alphaRange'); r.value = ${v}; r.dispatchEvent(new Event('input', { bubbles: true })); return 1; })()`;
// (the asker ring since the sampler's start: ms and the ask's callers)
const RING = `(() => { const t0 = window.__rk.t0; return (__cmwAskRing(false) || []).map((e) => ({ t: Math.round(e.t - t0), tag: e.tag })); })()`;
// (whether the recheck has ended within END_MS: a bounded wait on its state, __cmwStripRecheck().armed)
const END_MS = 5000;
const ended = async () => (await settled({ max: END_MS, until: `${RECHECK}.armed === false`, only: true })).ok;
const settle = async () => { for (let i = 0; i < 2; i++) { await settled({ max: 180000, until: FINE }); await settled({ max: 30000 }); } };

await view(1200, 800, false, false);
await loadView('steps', `recheck${Date.now()}`, { steps: [{ type: 'gamma', params: {}, on: true }], srcView: { cx: -0.5, cy: 0, s: 90 } }, { lang: 'en' });
await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && __cmwSteps().on && typeof __cmwForceForward === "function"' });
need(await ev(`(__cmwSteps({ T: 1 }), __cmwSet('lines', false), __cmwSet('paths', false), __cmwHideStrokes(true), __cmwSet('alpha', 0.85), __cmwForceForward(['__svGlide']), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }), 1)`), 'the scene');
await settled({ max: 60000, until: '(() => { const s = __cmwSteps(); return !s.moving && s.ready.ready; })()' });
const DRAWN_BY = await ev("(() => { try { const g = GLR.gl, x = g && g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : null; } catch (e) { return null; } })()");
const TIMED = !DRAWN_BY || /llvmpipe/i.test(DRAWN_BY);
info.drawnBy = DRAWN_BY;
need(await ev('(__cmwSteps({ park: 0.5 }), 1)'), 'the park');
await settled({ max: 120000, until: `(() => { const g = __cmwSteps().glide; return !__cmwClipWin().pending && !!g && g.path === 'mesh' && Math.abs(g.u - 0.5) < 1e-6; })()` });
await settle();

// one step of the Opacity slider
{
  const load0 = (await BUSY.quietWait({ limit: LOAD_MAX, maxWaitMs: QUIET_MS, pollMs: 1000, sleep, log: () => {} })).after;
  const r0 = await ev(RECHECK);
  need(await ev(`(__cmwAskRing(true), ${SAMPLER}, ${slide(0.84)})`), 'the slider');
  await settled({ max: CAP_MS + 5000, until: `window.__rk.fine !== null || performance.now() - window.__rk.t0 > ${CAP_MS}`, only: true });
  const W = await ev('window.__rk'), load1 = BUSY.sectionLoad(), r1 = await ev(RECHECK);
  ok(`one Opacity step: the recheck has ended within ${END_MS} ms of the fine frame`, await ended(), await ev(RECHECK));
  await ev('(__cmwAskRing(true), 1)');
  await sleep(REST_MS);
  const rest = ((await ev('__cmwAskRing(false)')) || []).map((e) => e.tag).filter((t) => t !== 'draw' && t !== 'draw moving' && !/^GLR\.onReady/.test(t));
  const r2 = await ev(RECHECK);
  const ms = W.fine !== null ? Math.round(W.fine) : null, loads = [+load0.toFixed(2), +load1.toFixed(2)];
  info.step = { coarse: W.coarse, fine: W.fine, loads, recheck: [r0, r1, r2], rest };
  const row = `one Opacity step on the parked frame: the first fine frame within ${BAR} ms of the input`;
  const why = !TIMED ? `the bar is llvmpipe's, the pane draws with ${DRAWN_BY}` : load0 < LOAD_MAX && load1 < LOAD_MAX ? '' : `load ${loads.join(' / ')}, under ${LOAD_MAX}`;
  ok('one Opacity step: a fine frame comes after the coarse one (within the cap)', W.coarse !== null && W.fine !== null, info.step);
  if (!why) ok(row, ms !== null && ms <= BAR, info.step);
  else noCheck.push(`${row}: ${ms} ms (${why})`);
  ok('one Opacity step: the recheck is ended, it asked exactly one frame, and in the window at rest no frame is asked but by a program landing',
    r2.armed === false && r1.asks - r0.asks === 1 && r2.asks === r1.asks && rest.length === 0, info.step);
}
await settle();

// one step, a slider held from it on until HELD_MS past its coarse frame, and a second step on that frame
{
  const r0 = await ev(RECHECK);
  // (the held range's inputs start with the first step and go on to HELD_MS after the coarse frame, CAP_MS at most: that frame is seen
  // a long task (its draw, 1 s under load) after the recheck armed, and the recheck's tick, overdue by then, runs before the sampler's
  // callback; a timer that waited behind the task runs in the order of its due time, the held input's first, so the tick finds
  // interacting())
  const HOLD = `(() => { const W = window.__rk = { t0: performance.now(), coarse: null, fine: null, held: [] };
    const range = document.body.appendChild(Object.assign(document.createElement('input'), { type: 'range' }));
    range.style.position = 'fixed'; range.style.left = '-200px';
    const hold = () => { const now = performance.now() - W.t0;
      if ((W.coarse !== null && now - W.coarse > ${HELD_MS}) || now > ${CAP_MS}) { range.remove(); return; }
      range.dispatchEvent(new Event('input', { bubbles: true })); W.held.push(Math.round(performance.now() - W.t0)); setTimeout(hold, 50); };
    const tick = () => { const now = performance.now() - W.t0, f = __cmwStripFrame().fine;
      if (W.coarse === null && !f) { W.coarse = now; ${slide(0.83)}; }
      else if (W.coarse !== null && W.fine === null && f) W.fine = now;
      if (W.fine === null && now < ${CAP_MS}) requestAnimationFrame(tick); };
    hold(); requestAnimationFrame(tick); return 1; })()`;
  need(await ev(`(__cmwAskRing(true), ${HOLD}, ${slide(0.84)})`), 'the held slider');
  await settled({ max: CAP_MS + 5000, until: `window.__rk.fine !== null || performance.now() - window.__rk.t0 > ${CAP_MS}`, only: true });
  const W = await ev('window.__rk'), ring = await ev(RING), r1 = await ev(RECHECK);
  const last = W.held.length ? W.held[W.held.length - 1] : null, asks = ring.filter((e) => /svStripRecheckTick/.test(e.tag));
  info.held = { coarse: W.coarse, fine: W.fine, held: [W.held[0], last, W.held.length], recheck: [r0, r1], asks };
  ok('one Opacity step, a slider held from it on (until ' + HELD_MS + ' ms past its coarse frame): the recheck asks no frame while the input lasts (before the last input\'s 150 ms are over), exactly one after, and the fine frame comes',
    W.fine !== null && last !== null && asks.length === 1 && asks[0].t >= last + 150 && r1.asks - r0.asks === 1, info.held);
}
await settle();

// one step, and the thread to plane 1 once its coarse frame has armed the recheck
{
  const r0 = await ev(RECHECK);
  // (a timer, not an animation frame, sees the recheck armed: the coarse frame is seen a long task after it was drawn, and the recheck's
  // tick, overdue by then, would run first; this poll was due before the recheck's tick, so it leaves first)
  const LEAVE = `(() => { const W = window.__rk = { t0: performance.now(), armed: null };
    const poll = () => { if (${RECHECK}.armed) { W.armed = true; __cmwSteps({ go: 1, now: true }); return; }
      if (performance.now() - W.t0 < ${CAP_MS}) setTimeout(poll, 0); else W.armed = false; };
    setTimeout(poll, 0); return 1; })()`;
  need(await ev(`(__cmwAskRing(true), ${LEAVE}, ${slide(0.81)})`), 'the step and the go');
  await settled({ max: 30000, until: 'window.__rk.armed !== null && !__cmwSteps().moving' });
  ok(`one Opacity step, then the thread to plane 1: the recheck has ended within ${END_MS} ms`, await ended(), await ev(RECHECK));
  const r1 = await ev(RECHECK), ring = await ev(RING);
  const armed = await ev('window.__rk.armed');
  info.leave = { armedAtGo: armed, recheck: [r0, r1], asks: ring.filter((e) => /svStripRecheckTick/.test(e.tag)) };
  ok('one Opacity step, then the thread to plane 1 once its coarse frame has armed the recheck: the recheck that frame kept ends without asking a frame',
    r0.armed === false && armed === true && r1.armed === false && r1.asks === r0.asks && info.leave.asks.length === 0, info.leave);
}
return { pass: fails.length === 0, fails, noCheck, info };
