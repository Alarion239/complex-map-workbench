// Scratch probe for #3627's paired cold timing (not for CI). CMW_TRACE_SCOPE: 'in' or 'all'. CMW_PAIR_SCENE:
// - 'press': lm_probe's scene (steps_opacity: z³, discs r 1 about 0 and r 0.3 about 1.4), the colour plane clicked, w₁
//   clicked at once, before ready. Each rAF tick read: anim (first tick moving towards 1), the moving ticks, arrive (first
//   tick on 1); long tasks by PerformanceObserver. Kept to 10 s after arrival. -> info.g: press, anim, arrive, lastMove,
//   ticks, long [{start, ms}], ready at the press, gating after it
// - 'ready': the same page with no press: the time from the navigation's start (performance.now) to the first rAF tick at
//   which __cmwSteps().ready.ready (Play's ready, the gauge with no motion) -> info.readyAt
// - 'drained': as 'press', but w₁ pressed once ready and the warm-up's queue drained (__cmwSteps().invWarm)
// - 'switch' (rvC's row on #3682): as 'press' (scope 'in'), then at rest on w₁ the scope switched to Everywhere
//   (__cmwSteps({ scope: 'all' })) and z pressed at once: info.sw: { t: the switch, long: [[start, ms]] from the switch to
//   10 s after the glide back has landed, times from the switch }
// Each 'press'/'drained' run also keeps g.rest (the first tick on w₁ at rest: not moving, ready, the view fixed) and
// g.hand ([t, n]: each tick at which the hand-over fade's frame count, __cmwSteps().hand.length, changed); the analysis's
// settled arrival is the latest of g.rest, the fade's last frame and the end of the last task >= 200 ms in the 10 s after
// the arrival
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const SCOPE = process.env.CMW_TRACE_SCOPE || 'in', SCENE = process.env.CMW_PAIR_SCENE || 'press';
const info = { scope: SCOPE, scene: SCENE };
await view(1200, 800, false, false);
const ns = 'pr' + Date.now();
await seed(ns, { v3: true, v4: true, v5: true, v6: true,
  shapes: [{ id: 's2', kind: 'disc', c: [0, 0], r: 1, ci: 0, visible: true }, { id: 's3', kind: 'disc', c: [1.4, 0], r: 0.3, ci: 1, visible: true }],
  steps: [{ type: 'pown', params: { n: 3 }, on: true }], nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 80 }, sv: { at: 0, T: 0, scope: SCOPE, surf: 'plane' } });
await send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
  const R = window.__pr = { long: [], g: null, readyAt: null };
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) R.long.push({ start: Math.round(e.startTime), ms: Math.round(e.duration) }); }).observe({ type: 'longtask', buffered: true }); } catch (e) { R.noLong = String(e); }
  R.press = (i) => { R.g = { to: i, press: performance.now(), ready: __cmwSteps().ready.ready, gating: null, anim: null, arrive: null, lastMove: null, rest: null, ticks: [] }; R.handN = __cmwSteps().hand.length; };
  const tick = () => {
    if (typeof __cmwSteps === 'function') {
      const s = __cmwSteps(), g = R.g, now = performance.now();
      if (R.readyAt == null && !g && s.ready.ready) R.readyAt = now;
      if (g && g.anim == null && s.anim && s.stage !== g.to) g.anim = now;
      if (g && g.anim != null && g.arrive == null && s.stage !== g.to) { g.lastMove = now; g.ticks.push(Math.round(now)); }
      if (g && g.anim != null && g.arrive == null && s.stage === g.to) g.arrive = now;
      if (g && g.arrive != null && g.rest == null && s.stage === g.to && !s.moving && s.ready.ready && typeof __cmwSvFixed === 'function' && __cmwSvFixed()) g.rest = now;
      if (g && g.arrive != null) { const n = s.hand.length; if (n !== R.handN) { (g.hand = g.hand || []).push([Math.round(now), n]); R.handN = n; } }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
})()` });
await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!window.GLR && !!window.__pr` });
info.scopeRead = await ev(`__cmwSteps().scope`);
if (SCENE === 'ready') {
  await settled({ max: 120000, panes: false, until: `__pr.readyAt != null` });
  info.readyAt = await ev(`Math.round(__pr.readyAt)`);
} else {
  await settled({ max: 30000, until: `!!document.querySelector('#svStrip .sv-plane[data-i="1"]')` });
  if (SCENE === 'drained') { const w = await settled({ max: 180000, panes: false, until: `__cmwSteps().ready.ready && __cmwSteps().invWarm && !__cmwSteps().moving` }); info.drained = w.ok; }
  await ev(`(__pr.press(1), document.querySelector('#svStrip .sv-plane[data-i="1"]').click(), __pr.g.gating = __cmwSteps().gating, 1)`);
  await settled({ max: 120000, panes: false, until: `!!(__pr.g && __pr.g.arrive != null)` });
  await ev(`window.__prT = performance.now(), 1`);
  await settled({ max: 20000, panes: false, until: `performance.now() - window.__prT > 10000` });
  info.g = await ev(`(() => { const g = __pr.g; return Object.assign({}, g, { long: __pr.long.slice(), noLong: __pr.noLong || null }); })()`);
  if (SCENE === 'switch') {
    await settled({ max: 60000, panes: false, until: `(() => { const s = __cmwSteps(); return s.stage === 1 && !s.moving && s.ready.ready; })()` });
    await ev(`(window.__swT = performance.now(), __cmwSteps({ scope: 'all' }), __pr.press(0), document.querySelector('#svStrip .sv-plane[data-i="0"]').click(), 1)`);
    await settled({ max: 120000, panes: false, until: `!!(__pr.g && __pr.g.arrive != null)` });
    await ev(`window.__prT = performance.now(), 1`);
    await settled({ max: 20000, panes: false, until: `performance.now() - window.__prT > 10000` });
    info.sw = await ev(`({ scope: __cmwSteps().scope, stage: __cmwSteps().stage, long: __pr.long.filter((l) => l.start >= __swT).map((l) => [Math.round(l.start - __swT), l.ms]) })`);
  }
}
return { pass: true, fails: [], info };
