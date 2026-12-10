// A still carried Landscape frame is refined once it has stood CARRY_STILL_MS (carryStill), and the redraw that refines it
// is asked for when that wait is over, not before: the frame held is drawn once, then once more refined, with no frame in
// between that draws it unrefined again (each such frame is a whole Landscape frame, 250 to 330 ms on lavapipe, #3146).
// z² then z + 0.5 with a disc, Everywhere on the Landscape; each drawLandscape call is kept with the refinement's levels
// passes made in it, for each stop:
// - for each of HOLDS, the glide frame held at u (__cmwSteps({ x }), after a hold 0.05 before it, settled): a stop with
//   no motion before it;
// - a scrub of the thread along the rail to SCRUB_U over SCRUB_MOVES frames, let go there: a stop after motion, whose
//   frames each asked for a redraw soon;
// each:
// - control: a call makes the carry's levels passes within WAIT_MS of the stop;
// - the calls before it are the stopped frame's first only (no redraw of the unrefined still frame in the wait). After
//   the scrub, the calls counted start at the first one drawn still once the pointer has let go (its state's motion off).
// In the steps view (ci/suite_views.js). A command file for a CDP daemon (test/cdp_kit README); prints
// { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const HOLDS = [0.5, 0.3], SCRUB_U = 0.6, SCRUB_MOVES = 12, WAIT_MS = 8000;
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
  GLR.drawLandscape = function () { if (!R.on) return f.apply(this, arguments); const p0 = GLR.carryRfStats.passes, mv = arguments[0] && arguments[0].motion ? 1 : 0, t = Math.round(performance.now() - R.t0);
    try { return f.apply(this, arguments); } finally { R.calls.push([t, GLR.carryRfStats.passes - p0, mv]); } };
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
await ev('__cmwSteps({ go: 0, now: true }); 1');
return { pass: fails.length === 0, fails, info };
