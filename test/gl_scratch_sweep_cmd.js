// A fixed glide clock means fixed work (#2799). The outlines of a glide frame are drawn without a cache key, so each shape
// evaluates its chain into a per-resource scratch texture (GLR.drawLines, tmpEntry) that a frame of the same map reuses, and the
// scratch sweep (sweepTmpLater: a timer that frees the entries idle for more than a second) frees it in a rest: the next glide's
// first frame, at the place the last one ended, then evaluates it again, one more draw a shape. Whether the timer ticks inside a
// pause of 0.9 s between two glides is a race against the wall clock, so two runs of the same glides drew different numbers of
// batches. With a fixed clock (__cmwSteps({ clock })) the sweep is held, so the work does not depend on the rest:
// - the default example's glide from the last plane to the first, after a rest of REST_SHORT ms and after one of REST_LONG ms (the
//   sweep's timer ticks at least once in the longer one, the entries idle for over a second): the same draws inside GLR.drawLines;
// - the page without a fixed clock frees its scratch evaluation in a rest that long (the memory release is the page's own: the hold
//   is the fixed clock's alone), and GLR.sweepHold(false) after the hold releases it.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const LOAD_MAX_MS = 60000, REST_SHORT = 100, REST_LONG = 2600, GLIDE_MAX_MS = 120000, SWEEP_MAX_MS = 15000;
// (a wait on a condition, polled: no animation frames, and the result checked by the caller; a rest is a wait on the elapsed time:
// the sweep is a timer, only the wall clock moves it)
const until = (cond, max) => settled({ only: true, panes: false, max, until: cond });
const rest = async (ms) => { await ev('window.__swT = performance.now(), 1'); return until(`performance.now() - window.__swT >= ${ms}`, ms + 10000); };
// (installed before the page's scripts: the draws made inside GLR.drawLines are counted from `on`)
const PROBE = `(() => {
  const C = window.__sw = { on: false, in: 0, draws: 0 };
  const P = WebGL2RenderingContext.prototype;
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
    const f = P[k];
    P[k] = function (...a) { if (C.on && C.in) C.draws++; return f.apply(this, a); };
  }
})();`;
await send('Page.addScriptToEvaluateOnNewDocument', { source: PROBE });
await go(`http://localhost:${PORT}/test.html?view=steps&ns=glsweep${Date.now()}`);
await settled({ max: LOAD_MAX_MS, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
await ev(`(() => { const f = GLR.drawLines, C = window.__sw; GLR.drawLines = function (...a) { C.in++; try { return f.apply(this, a); } finally { C.in--; } }; return 1; })()`);
const glide = async (to) => {
  await ev(`__cmwSteps({ go: ${to === 'last' ? '__cmwSteps().planes.length - 1' : to} }), 1`);
  const r = await until('!__cmwSteps().moving', GLIDE_MAX_MS);
  ok('a glide ends', r.ok, r);
};
const ready = async () => { const r = await until('(() => { const s = __cmwSteps(); return !s.ready || s.ready.ready; })()', LOAD_MAX_MS); ok('the chain is ready', r.ok, r); };
await ev(`__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }); 1`);
await ready();
await ev(`__cmwSteps({ ahead: { cost: 1 }, clock: 50, half: false }), 1`);
await settled({ max: LOAD_MAX_MS });
await glide('last'); await glide(0);
await ready();
// (the jobs held: they are idle work, not the glide's)
await ev(`__cmwSteps({ holdJobs: true, warmInv: false, gate: false }), 1`);
await settled({ max: LOAD_MAX_MS });
// the draws inside drawLines of the glide to plane 0 that follows a glide to the last plane and a rest of `rest` ms
const afterRest = async (restMs) => {
  await glide('last');
  await rest(restMs);
  await ev('(() => { const C = window.__sw; C.draws = 0; C.on = true; return 1; })()');
  await glide(0);
  return ev('(() => { const C = window.__sw; C.on = false; return C.draws; })()');
};
await afterRest(REST_SHORT);   // (warm: the glides' first pair)
const short = await afterRest(REST_SHORT), long = await afterRest(REST_LONG), short2 = await afterRest(REST_SHORT);
info.draws = { short, long, short2 };
ok('the glides drew outlines', short > 0 && long > 0, info.draws);
ok(`a rest of ${REST_LONG} ms before a glide draws as many batches in drawLines as one of ${REST_SHORT} ms (the fixed clock holds the scratch sweep)`, long === short && short2 === short, info.draws);
// the scratch evaluations the sweep keeps: GLR.tmpEntries
const tmpN = () => ev('GLR.tmpEntries');
ok('the outlines left scratch evaluations', (await tmpN()) > 0, await tmpN());
await rest(REST_LONG);
ok('with the clock fixed a rest of 2.6 s (the sweep ticks in it) frees none', (await tmpN()) > 0, await tmpN());
await ev('GLR.sweepHold(false); 1');
const freed = await until('GLR.tmpEntries === 0', SWEEP_MAX_MS);
ok('once the hold is released the sweep frees the scratch evaluations the glides left', freed.ok && (await tmpN()) === 0, { freed, n: await tmpN() });
// no clock: the page's own rest frees them
await ev(`__cmwSteps({ clock: 0 }), 1`);
await glide('last'); await glide(0);
ok('control: a page without a fixed clock keeps scratch evaluations after a glide', (await tmpN()) > 0, await tmpN());
const freedNoClock = await until('GLR.tmpEntries === 0', SWEEP_MAX_MS);
ok('a page without a fixed clock frees them in a rest', freedNoClock.ok && (await tmpN()) === 0, { freedNoClock, n: await tmpN() });
return { pass: fails.length === 0, fails, info };
