// Scratch probe for #3627 (not for CI): the cold first glide's arrival task, traced with the V8 sampling profiler.
// lm_probe's scene (steps_opacity: z³, a disc r 1 about 0 and a disc r 0.3 about 1.4; scope from CMW_TRACE_SCOPE or the
// page's default), the colour plane clicked, plane w₁ clicked at once, before ready (the press waits behind the Play gate).
// Each rAF tick recorded as in lm_probe (anim, lastMove, arrive); markers __cmwMarkA (first anim tick) and __cmwMarkB (arrive)
// spin 3 ms so their samples tie the profile's clock to performance.now(). The profile (200 µs) runs from just before the
// press to 6 s after arrival; written whole to CMW_TRACE_OUT.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const OUT = process.env.CMW_TRACE_OUT || '/tmp/claude-0/arr/3627/trace.json';
const SCOPE = process.env.CMW_TRACE_SCOPE || '';
const info = {};
await view(1200, 800, false, false);
const ns = 'tr' + Date.now();
const st = { v3: true, v4: true, v5: true, v6: true,
  shapes: [{ id: 's2', kind: 'disc', c: [0, 0], r: 1, ci: 0, visible: true }, { id: 's3', kind: 'disc', c: [1.4, 0], r: 0.3, ci: 1, visible: true }],
  steps: [{ type: 'pown', params: { n: 3 }, on: true }], nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 80 } };
if (SCOPE) st.svScope = SCOPE;
await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!window.GLR` });
await ev(`(() => {
  const R = window.__tr = { long: [], g: null };
  window.__cmwMarkA = function __cmwMarkA() { const t = performance.now(); while (performance.now() - t < 3); return t; };
  window.__cmwMarkB = function __cmwMarkB() { const t = performance.now(); while (performance.now() - t < 3); return t; };
  R.press = (i) => { R.g = { to: i, press: performance.now(), anim: null, arrive: null, lastMove: null, ticks: [], scopePress: __cmwSteps().scope, scopeAnim: null }; };
  const tick = () => {
    const s = __cmwSteps(), g = R.g, now = performance.now();
    if (g && g.anim == null && s.anim && s.stage !== g.to) { g.anim = now; g.scopeAnim = s.scope; g.markA = __cmwMarkA(); }
    if (g && g.anim != null && g.arrive == null && s.stage !== g.to) { g.lastMove = now; g.ticks.push(Math.round(now)); }
    if (g && g.anim != null && g.arrive == null && s.stage === g.to) { g.arrive = now; g.markB = __cmwMarkB(); }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  new PerformanceObserver((l) => { for (const e of l.getEntries()) R.long.push({ start: Math.round(e.startTime), ms: Math.round(e.duration) }); }).observe({ type: 'longtask' });
  return 1;
})()`);
await settled({ max: 30000, until: `!!document.querySelector('#svStrip .sv-wholemap')` });
await ev(`document.querySelector('.sv-cp').click(); 1`);
await settled({});
await send('Profiler.enable', {});
await send('Profiler.setSamplingInterval', { interval: 200 });
await send('Profiler.start', {});
info.press = await ev(`(() => { const r = __cmwSteps().ready; __tr.press(1); document.querySelector('#svStrip .sv-plane[data-i="1"]').click(); return { ready: r.ready, gating: __cmwSteps().gating, scope: __cmwSteps().scope, surf: __cmwSteps().surf }; })()`);
await settled({ max: 120000, panes: false, until: `!!(__tr.g && __tr.g.arrive != null)` });
await ev(`window.__t6 = performance.now(), 1`);
await settled({ max: 20000, panes: false, until: `performance.now() - window.__t6 > 6000` });
const prof = await send('Profiler.stop', {});
fs.writeFileSync(OUT, JSON.stringify(prof.profile));
info.g = await ev(`(() => { const g = __tr.g; return Object.assign({}, g, { long: __tr.long.slice(), stage: __cmwSteps().stage, scope: __cmwSteps().scope }); })()`);
info.out = OUT;
return { pass: true, fails: [], info };
