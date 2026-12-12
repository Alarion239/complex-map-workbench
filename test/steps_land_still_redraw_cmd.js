// A still carried Landscape frame is refined once it has stood CARRY_STILL_MS (carryStill), and the redraw that refines it
// is asked for when that wait is over, not before: the frame held is drawn once, then once more refined, with no frame in
// between that draws it unrefined again (each such frame is a whole Landscape frame, 250 to 330 ms on lavapipe, #3146).
// z² then z + 0.5 with a disc, Everywhere on the Landscape; each drawLandscape call is kept with the refinement's levels
// passes made in it, for each stop:
// - for each of HOLDS, the glide frame held at u (__cmwSteps({ x }), after a hold 0.05 before it, settled): a stop with
//   no motion before it;
// - a scrub of the thread along the rail to SCRUB_U over SCRUB_MOVES frames, let go there: a stop after motion, whose
//   frames each asked for a redraw soon (where a moving frame takes longer than that redraw's 180 ms, as on lavapipe, the
//   ask has fired before the still frame draws);
// - a moving frame and then the still frame drawn in one task, so no timer fires between them: the thread put at PAIR_U,
//   whose first frame first draws its state once more as moving (its redraw asked 180 ms on, still pending when the
//   still frame asks for its own). Besides the rows below: the redraws the two draws leave pending when the still one
//   returns (the timers they set, less those they cleared) are all due at or after the wait's end, CARRY_STILL_MS from
//   the moving draw: none would draw the still frame unrefined again. (On lavapipe the still frame itself takes longer
//   than the wait, so a sooner redraw left pending fires only once the wait is over, and the rows below cannot tell.)
// - WARM_TRIES times, a stop across a plane's middle (from u 0.45 to 0.5) with the warm-up's jobs queued for the place
//   it leaves: the colour's plane set to 1 and back to 0 just before it, whose inverse programs the warm-up then queues
//   (svPrestartInv). The stop changes svInvKey, and the warm-up's next idle step, inside the wait, drops those jobs
//   without drawing a frame: the case a loaded machine can meet in the holds above.
//   Besides the rows below: control, the warm-up's jobs are queued at least at one stop of the WARM_TRIES
//   (__cmwSteps().invWarm false; a loaded machine can finish them first, which info keeps per stop);
// each:
// - control: a call makes the carry's levels passes within WAIT_MS of the stop;
// - the calls before it are the stopped frame's first only (no redraw of the unrefined still frame in the wait). After
//   the scrub, the calls counted start at the first one drawn still once the pointer has let go (its state's motion off).
// Then, after those stops, the thread set on plane 0: the warm-up's jobs for it run to their end (__cmwSteps().invWarm)
// within 120 s. It guards that the stops leave the warm-up going, by whichever path queues those jobs (its first frame
// at rest on the plane, as the stops leave the thread parked); it does not tell which path did.
// In the steps view (ci/suite_views.js). A command file for a CDP daemon (test/cdp_kit README); prints
// { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
// (CARRY_STILL_MS: the page's private constant of that name in src/gl/06-carry-refine.js, which carryStill waits; the two
// change together)
const HOLDS = [0.5, 0.3], SCRUB_U = 0.6, SCRUB_MOVES = 12, PAIR_U = 0.4, WAIT_MS = 8000, CARRY_STILL_MS = 350, WARM_TRIES = 3;
await view(1200, 800, false, false);
const ns = 'landstill' + Date.now();
await loadView('steps', ns, { shapes: [{ id: 'd1', kind: 'disc', c: [0.4, 0.2], r: 0.8, ci: 0, visible: true }],
  steps: [{ on: true, type: 'pown', params: { n: 2 } }, { on: true, type: 'add', params: { c: '0.5' } }] });
await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
const up = await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR && !!GLR.carryRfStats' });
if (!up.ok) throw new Error('the page hooks are not up after the navigation: ' + JSON.stringify(up));
await ev(`__cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
const ready = await settled({ max: 120000, panes: false, until: '!!__cmwSteps().ready && __cmwSteps().ready.ready' });
ok('the chain reads prepared on the Landscape (control)', ready.ok, await ev('JSON.stringify(__cmwSteps().ready)'));
// (in the page: each drawLandscape call while on, [ms from the stop's start when it began, the levels passes made in it,
// 1 when the frame was drawn as moving (its state's motion: carryStill neither refines nor waits for it)], and the
// times of the redraws the GL layer's timers ask for (GLR.onReady({ main: true }): the refinement's, rfLater and rfPoll))
await ev(`(() => { if (window.__lsr) return 1; const R = window.__lsr = { on: false, t0: 0, calls: [], asks: [] }; const f = GLR.drawLandscape;
  const call = (self, args) => { const p0 = GLR.carryRfStats.passes, mv = args[0] && args[0].motion ? 1 : 0, t = Math.round(performance.now() - R.t0);
    try { return f.apply(self, args); } finally { R.calls.push([t, GLR.carryRfStats.passes - p0, mv]); } };
  // (the timers set and cleared inside the pair's draws: id -> ms from the moving draw's start to when it is due)
  const tm = new Map(), sT = window.setTimeout, cT = window.clearTimeout;
  let inPair = false, pairT = 0;
  window.setTimeout = function (fn, ms) { const id = sT.apply(this, arguments); if (inPair) tm.set(id, Math.round(performance.now() + (ms || 0) - pairT)); return id; };
  window.clearTimeout = function (id) { tm.delete(id); return cT.apply(this, arguments); };
  GLR.drawLandscape = function (st) { if (!R.on) return f.apply(this, arguments);
    if (R.pair && st) {
      R.pair = false; tm.clear(); inPair = true; pairT = performance.now();
      try { call(this, [Object.assign({}, st, { motion: true })]); return call(this, arguments); } finally { inPair = false; R.pending = [...tm.values()].sort((a, b) => a - b); }
    }
    return call(this, arguments); };
  const o = GLR.onReady;
  GLR.onReady = function (w) { if (R.on && w && w.main) R.asks.push(Math.round(performance.now() - R.t0)); return o.apply(this, arguments); };
  return 1; })()`);
// the calls and redraw asks of a stop -> its record; from: the first call counted (the stop's still frame)
const stopped = (tag, calls, asks, from) => {
  const k = calls.findIndex((c, i) => i >= from && c[1] > 0);
  const t0 = from >= 0 ? calls[from][0] : null, t1 = k >= 0 ? calls[k][0] : null;
  const waitAsks = t0 == null || t1 == null ? null : asks.filter((t) => t > t0 && t <= t1);
  const w = info[tag] = { calls, asks, refinedAt: t1, first: from, before: k < 0 ? null : k - from, waitAsks };
  ok(`${tag}: a drawLandscape call makes the carry's levels passes within ${WAIT_MS} ms (control)`, k >= 0, w);
  ok(`${tag}: before it, the stopped frame is drawn once (no redraw of the unrefined still frame in the wait)`, k - from === 1, w);
  ok(`${tag}: in the wait, one redraw is asked for (the wait's own, at its end)`, !!waitAsks && waitAsks.length === 1, w);
};
for (const u of HOLDS) {
  const tag = `held at u ${u}`;
  await ev(`__cmwSteps({ x: ${u - 0.05} }); 1`);
  await settled({ max: 30000, panes: false, until: `!GLR.carryRfStats.pending` });
  await ev(`(__lsr.calls = [], __lsr.asks = [], __lsr.t0 = performance.now(), __lsr.on = true, __cmwSteps({ x: ${u} }), 1)`);
  await settled({ max: WAIT_MS, panes: false, until: '__lsr.calls.some((c) => c[1] > 0)' });
  const r = await ev('(__lsr.on = false, { calls: __lsr.calls, asks: __lsr.asks })');
  stopped(tag, r.calls, r.asks, 0);
}
// ---- a scrub along the rail, let go between two planes
{
  const tag = `a scrub to u ${SCRUB_U}, let go`;
  await ev('__cmwSteps({ go: 0, now: true }); 1');
  await settled({ max: 30000, panes: false, until: '!GLR.carryRfStats.pending && !__cmwSteps().moving' });
  // (the rail's plane buttons' centres; the pointer pressed on plane 0 and moved one step a frame, then let go)
  await ev(`(() => {
    const rail = document.querySelector('.sv-rail'), ns = [...document.querySelectorAll('.sv-track .sv-plane')].map((b) => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    const x0 = ns[0][0], x1 = ns[0][0] + (ns[1][0] - ns[0][0]) * ${SCRUB_U}, cy = ns[0][1];
    const pe = (type, px) => rail.dispatchEvent(new PointerEvent(type, { pointerId: 76, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1, isPrimary: true, bubbles: true, clientX: px, clientY: cy }));
    __lsr.calls = []; __lsr.asks = []; __lsr.t0 = performance.now(); __lsr.on = true; __lsr.upAt = null;
    pe('pointerdown', x0 - 2);
    let i = 0;
    const step = () => { i++; pe('pointermove', x0 + (x1 - x0) * i / ${SCRUB_MOVES}); if (i < ${SCRUB_MOVES}) requestAnimationFrame(step); else { pe('pointerup', x1); __lsr.upAt = Math.round(performance.now() - __lsr.t0); } };
    requestAnimationFrame(step);
    return 1; })()`);
  await settled({ max: WAIT_MS + 5000, panes: false, until: '__lsr.upAt != null && __lsr.calls.some((c) => c[0] >= __lsr.upAt && c[1] > 0)' });
  const r = await ev('(__lsr.on = false, { calls: __lsr.calls, asks: __lsr.asks, upAt: __lsr.upAt, x: __cmwSteps().x })');
  info[`${tag}: let go`] = { at: r.upAt, x: r.x };
  ok(`${tag}: the thread is parked between planes 0 and 1 (control)`, r.x > 0.05 && r.x < 0.95, r);
  // (the stop's first still frame: the first call after the pointer let go that is not drawn as moving)
  stopped(tag, r.calls, r.asks, r.calls.findIndex((c) => c[0] >= r.upAt && c[2] === 0));
}
// ---- a moving frame and the still frame in one task
{
  const tag = `a moving frame then the still frame in one task, at u ${PAIR_U}`;
  await settled({ max: 30000, panes: false, until: '!GLR.carryRfStats.pending' });
  await ev(`(__lsr.calls = [], __lsr.asks = [], __lsr.t0 = performance.now(), __lsr.on = true, __lsr.pair = true, __cmwSteps({ x: ${PAIR_U} }), 1)`);
  await settled({ max: WAIT_MS, panes: false, until: '__lsr.calls.some((c) => c[1] > 0)' });
  const r = await ev('(__lsr.on = false, __lsr.pair = false, { calls: __lsr.calls, asks: __lsr.asks, pending: __lsr.pending || null })');
  ok(`${tag}: the first call is the moving one (control)`, r.calls.length > 1 && r.calls[0][2] === 1 && r.calls[1][2] === 0, r.calls);
  stopped(tag, r.calls, r.asks, 1);
  info[tag].pending = r.pending;
  ok(`${tag}: the redraws the two draws leave pending are due at or after the wait's end (${CARRY_STILL_MS} ms on)`, !!r.pending && r.pending.length > 0 && r.pending[0] >= CARRY_STILL_MS, r.pending);
}
// ---- a stop across a plane's middle with the warm-up's jobs queued
const frames2 = () => ev('new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => res(1))))');
let queuedStops = 0;
for (let i = 1; i <= WARM_TRIES; i++) {
  const tag = `a stop from u 0.45 to 0.5 with the warm-up queued (${i} of ${WARM_TRIES})`;
  await ev('__cmwSteps({ x: 0.45 }); 1');
  await settled({ max: 30000, panes: false, until: '!GLR.carryRfStats.pending' });
  await ev('__cmwSteps({ T: 1 }); 1');
  await frames2();
  await ev('__cmwSteps({ T: 0 }); 1');
  await frames2();
  const queued = await ev('__cmwSteps().invWarm === false');
  await ev('(__lsr.calls = [], __lsr.asks = [], __lsr.t0 = performance.now(), __lsr.on = true, __cmwSteps({ x: 0.5 }), 1)');
  await settled({ max: WAIT_MS, panes: false, until: '__lsr.calls.some((c) => c[1] > 0)' });
  const r = await ev('(__lsr.on = false, { calls: __lsr.calls, asks: __lsr.asks })');
  if (queued) queuedStops++;
  stopped(tag, r.calls, r.asks, 0);
  info[tag].queued = queued;
}
ok(`the stops from u 0.45 to 0.5: the warm-up's jobs are queued at least at one of them (control)`, queuedStops > 0, queuedStops);
{
  const tag = 'after the stops, the thread back on plane 0';
  await ev('__cmwSteps({ x: 0 }); 1');
  const t0 = Date.now();
  await settled({ max: 120000, panes: false, until: '__cmwSteps().invWarm' });
  const warm = await ev('__cmwSteps().invWarm');
  info[tag] = { ms: Date.now() - t0, warm, x: await ev('__cmwSteps().x') };
  ok(`${tag}: the warm-up's jobs for the new place are queued and run to their end`, warm === true, info[tag]);
}
await ev('__cmwSteps({ go: 0, now: true }); 1');
return { pass: fails.length === 0, fails, info };
