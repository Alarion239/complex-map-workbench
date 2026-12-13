// The half-resolution pipelines of the steps view's inverse programs (GLR.warmInverse(true): the half target's, which the
// coarse draws of a glide's region bands draw into, 19-steps-coarse.js), asked for by its warm jobs' draws
// (GLR.wantHalfSince) or by a refused coarse draw, are built at rest: svReady waits for them (svInvCount's half), and the
// app's warm-up (scheduleWarm) never builds them while a steps glide moves (#3588: with a cold shader cache that build is a
// 5 s task, and it landed in the glide's first frame). z², then + 1, a disc on plane z and a disc on plane w₁ (its region
// pulled back in the glide from w₁ to z, a band with coarse draws), on the Plane, the real clock; each GLR.warmInverse call
// recorded with the glide's state.
// - ready (__cmwSteps().ready, read as the hook reads it): at rest on plane w₁ with the page ready, every program's half
//   pipelines dropped and asked for again (GLR.coarseCold, GLR.wantHalf): control, GLR.inverseHalfCold counts them; ready is
//   false, the inverse part's half unit the one not done; then ready again, with none left to build, built by a warm-up at
//   rest;
// - the glide from w₁ to z started before they are built (dropped at rest, GLR.coarseCold, which asks for none): control,
//   its refused coarse draws asked for them while it moved (GLR.inverseHalfCold read in each moving frame; each refusal asks
//   for the warm-up, scheduleWarm); no GLR.warmInverse call while it moves; it makes no coarse draw
//   (GLR.inverseCoarseDraws: its band drawn whole in its place); no main-thread task over LONG_MS starts while it moves
//   towards the plane (PerformanceObserver's long tasks, up to the frame that reaches it);
// - once it has landed, a warm-up at rest builds them, and the same glide again (from w₁, back there first) makes coarse
//   draws.
// The long-task rows are the ones a cold shader cache tests (MESA_SHADER_CACHE_DIR of an empty directory on Mesa: the half
// pipelines' build then takes seconds); with a warm cache they hold on the base too.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const READY_MS = 90000;     // the longest the page takes to be ready on plane z (a cold shader cache on lavapipe: about 25 s)
const LONG_MS = 1000;       // the longest main-thread task a glide may hold
await view(1200, 800, false, false);
const ns = 'svhw' + Date.now(), st = { v3: true, v4: true, v5: true, v6: true,
  shapes: [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.5 }, { id: 's2', kind: 'disc', c: [1, 0.5], r: 0.6, stage: 1 }],
  steps: [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'add', params: { c: '1' }, on: true }], sheets: false };
await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!window.GLR && !!document.querySelector('#svStrip .sv-wholemap')` });
const rested = (i) => `__cmwSteps().stage === ${i} && __cmwSteps().ready.ready && !__cmwSteps().moving && __cmwSvFixed()`;
await settled({ max: READY_MS, until: rested(0) });
await ev(`__cmwSteps({ go: 1 }); 1`);
await settled({ max: READY_MS, until: rested(1) });
// the recorder: each GLR.warmInverse call with the glide's state; in each frame of a glide, the most programs waiting for
// their half pipelines, and whether it still moves towards its plane (the long tasks that start then)
await ev(`(() => {
  const R = window.__hw = { warm: [], asked: 0, long: [], moving: false };
  const f = GLR.warmInverse;
  GLR.warmInverse = function (half) { const s = __cmwSteps(); R.warm.push({ half: !!half, anim: !!s.anim, gating: !!s.gating, x: +(+s.x).toFixed(3) }); return f.apply(this, arguments); };
  const tick = () => {
    const s = __cmwSteps();
    R.moving = !!s.anim && s.stage !== R.to;
    if (s.anim) R.asked = Math.max(R.asked, GLR.inverseHalfCold());
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) R.long.push({ ms: Math.round(e.duration), moving: R.moving }); }).observe({ type: 'longtask' }); } catch (e) { R.noLong = String(e); }
  return 1;
})()`);

// ---- ready waits for the half pipelines ----
const asked = await ev(`(() => { GLR.coarseCold(); GLR.wantHalf(); const r = __cmwSteps().ready; return { n: GLR.inverseHalfCold(), ready: r.ready, inv: r.parts.inverse || null }; })()`);
info.asked = asked;
ok('control: at rest, the half pipelines asked for again are counted (GLR.inverseHalfCold)', asked.n > 0, asked);
ok('ready is false while they are not built', asked.ready === false, asked);
ok("the inverse part's half unit is the one not done", !!asked.inv && asked.inv.half === 1 && asked.inv.done < asked.inv.total, asked.inv);
await settled({ max: READY_MS, until: rested(1) });
const built = await ev(`({ n: GLR.inverseHalfCold(), warm: __hw.warm.slice() })`);
info.built = built;
ok('ready again, with none left to build, built by a warm-up at rest', built.n === 0 && built.warm.some((w) => w.half && !w.anim), built);

// ---- a glide that starts before they are built ----
const glide = async (i) => {
  await ev(`(() => { Object.assign(__hw, { warm: [], asked: 0, long: [], to: ${i} }); window.__cd0 = GLR.inverseCoarseDraws; __cmwSteps({ go: ${i} }); return 1; })()`);
  await settled({ max: 60000, until: `__cmwSteps().stage === ${i} && !__cmwSteps().moving && __cmwSvFixed()` });
  return ev(`({ warm: __hw.warm.slice(), asked: __hw.asked, coarse: GLR.inverseCoarseDraws - __cd0, long: __hw.long.slice(), noLong: __hw.noLong || null })`);
};
await ev(`GLR.coarseCold(); 1`);
const g1 = info.g1 = await glide(0);
ok('control: the glide asked for half pipelines while it moved', g1.asked > 0, g1);
ok('no GLR.warmInverse call while the glide moves', g1.warm.every((w) => !w.anim), g1.warm);
ok('it makes no coarse draw (its edges drawn whole in their place)', g1.coarse === 0, g1.coarse);
ok(`no main-thread task over ${LONG_MS} ms starts while it moves`, !g1.noLong && g1.long.every((l) => !l.moving || l.ms <= LONG_MS), g1.long);
await settled({ max: READY_MS, until: `GLR.inverseHalfCold() === 0 && ${rested(0)}` });
const after = info.after = await ev(`({ n: GLR.inverseHalfCold(), warm: __hw.warm.slice() })`);
ok('once it has landed, a warm-up at rest builds them', after.n === 0 && after.warm.some((w) => w.half && !w.anim), after);
await glide(1);
const g2 = info.g2 = await glide(0);
ok('the same glide again makes coarse draws', g2.coarse > 0, g2.coarse);
ok(`no main-thread task over ${LONG_MS} ms starts while it moves again`, g2.long.every((l) => !l.moving || l.ms <= LONG_MS), g2.long);
return { pass: fails.length === 0, fails, info };
