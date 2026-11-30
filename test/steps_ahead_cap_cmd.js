// Render-ahead holds a press half a second at most (AHEAD_WAIT_MAX_MS, #2737's option C): a motion whose frames would take
// longer to draw plays live at once, and a fill that runs past the cap is cut and plays live. The default page (strip -> exp
// -> Möbius, every glide frame the inverse pass's), Everywhere, on the plane, at the fast speed (450 ms a plane), so a
// one-plane glide has N = 27 frames; the chain's cost pinned:
// - the limit: the plan's draw wait is 500 ms (__cmwSteps().aheadPlan.waitMs);
// - over the cap: at 20 ms a frame (27 x 20 = 540 ms) the plan is 'time', and a glide 0 -> 1 from rest starts in the
//   press's own task;
// - under the cap: at 15 ms a frame (405 ms) the plan is 'ahead', so the press waits while the frames are drawn; on a
//   renderer whose frames take longer than the pinned cost the fill is cut, and either way the glide starts within the cap
//   and one fill frame of the press (CAP_SLACK_MS).
// - the cues: the over-the-cap glide says why it plays live once ("… its frames would take too long to prepare."), and a
//   second such glide after the selection changed (which changes the frames' key, not the chain's steps) says nothing
//   more; the under-the-cap wait, whose fill ends within the cap, never says "Preparing the glide…" (the gate's look is
//   taken only while the frames have more than SV_GATE_SHOW_MS left to draw).
// info: each press's wait in ms, the fill's record and every text the live region said.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return !!cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const goOk = async (url) => { if (!(await go(url))) throw new Error('no load event for ' + url); };
const WAIT_MS = 120000, CAP_MS = 500, CAP_SLACK_MS = 400;
const TIME_NOTE = 'The glide draws as it goes: its frames would take too long to prepare.', PREPARING = 'Preparing the glide…';
// every text the steps view's live region says, from now on, in window.__live
const WATCH = `(() => { window.__live = []; const el = document.querySelector('#stage > .sr-only[aria-live]'); new MutationObserver(() => __live.push(el.textContent)).observe(el, { childList: true, characterData: true, subtree: true }); return 1; })()`;
const STATE = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, targets: [], pattern: 'checker', lines: true, unit: true, snap: true, alpha: 0.85, outline: true, sheets: false, sv: { speed: 'fast' },
  shapes: [{ id: 's1', kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}' }, { id: 's2', kind: 'line', a: [0, 0.8], b: [1, 0.8] }, { id: 's3', kind: 'point', p: [0, 0], label: 'z₀' }],
  steps: [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }],
  srcView: { cx: 0, cy: 0, s: 52 } };
const ns = `aheadcap${Date.now()}`;
await view(1200, 800, false, false);
await goOk(`http://localhost:${PORT}/gl-helpers.html`);
await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(STATE))}); 1`);
await goOk(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
const up = await settled({ only: true, max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
if (!up.ok) throw new Error('the page hooks are not up after the navigation: ' + JSON.stringify(up));
await ev(`__cmwSet('morphPaths', false), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }), 1`);
await settled({ only: true, max: WAIT_MS, until: '!__cmwSteps().moving && __cmwSteps().ready.ready' });
// (a warm glide there and back, played live: the glide's programs linked)
for (const to of [1, 0]) {
  await ev(`__cmwSteps({ ahead: { cost: 1 }, go: ${to} }), 1`);
  await settled({ only: true, max: WAIT_MS, until: '!__cmwSteps().moving' });
}
// a press 0 -> 1 from rest at the pinned cost: whether it started in its own task, the plan, and the wait to the first
// frame that moved, timed in the page
const press = async (cost) => {
  await settled({ only: true, max: WAIT_MS, until: '!__cmwSteps().moving && __cmwSteps().ready.ready && __cmwSteps().x === 0' });
  await ev(`__cmwSteps({ ahead: { cost: ${cost} } }), 1`);
  const plan = await ev('(() => { const P = __cmwSteps().aheadPlan; return P && { waitMs: P.waitMs, row: P.rows.find((r) => r.speed === "fast" && r.planes === 1) }; })()');
  const r = await ev(`new Promise((res) => {
    const t0 = performance.now(), s = __cmwSteps({ go: 1 }), now = !!s.anim;
    let ahead = null;
    const f = () => {
      const q = __cmwSteps();
      if (q.ahead) ahead = { state: q.ahead.state, why: q.ahead.why, n: q.ahead.n, N: q.ahead.N, fillMs: q.ahead.fillMs };
      if (q.x > 0) { res({ now, waitMs: Math.round(performance.now() - t0), ahead }); return; }
      if (performance.now() - t0 > ${WAIT_MS}) { res({ now, waitMs: null, ahead }); return; }
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  })`);
  await settled({ only: true, max: WAIT_MS, until: '!__cmwSteps().moving' });
  await ev('__cmwSteps({ go: 0, now: true }), 1');
  return Object.assign(r, { plan });
};
await ev(WATCH);
const over = await press(20);
info.over = over;
ok(`the limit: the draw wait is ${CAP_MS} ms`, over.plan && over.plan.waitMs === CAP_MS, over.plan);
ok('over the cap (20 ms a frame): the plan is \'time\'', over.plan && over.plan.row && over.plan.row.plan === 'time', over.plan);
ok('over the cap: the glide starts in the press\'s own task', over.now === true, over);
// (the selection changed: the frames' key changes, the chain's steps do not)
await ev("__cmwSelect('s2'), 1");
const again = await press(20);
info.again = again;
const saidOver = await ev('__live.slice()');
await ev('__live.length = 0, 1');
const under = await press(15);
info.under = under;
const saidUnder = await ev('__live.slice()');
info.live = { over: saidOver, under: saidUnder };
ok('the cues: the glide over the cap says why it plays live, once (not again after the selection changed)', saidOver.filter((x) => x.includes(TIME_NOTE)).length === 1, saidOver);
ok('the cues: a wait whose frames end within the cap never says "Preparing the glide…"', !saidUnder.includes(PREPARING), saidUnder);
ok('under the cap (15 ms a frame): the plan is \'ahead\'', under.plan && under.plan.row && under.plan.row.plan === 'ahead', under.plan);
ok(`under the cap: the glide starts within ${CAP_MS} + ${CAP_SLACK_MS} ms of the press`, under.waitMs != null && under.waitMs <= CAP_MS + CAP_SLACK_MS, under);
await ev('__cmwSteps({ ahead: { cost: null } }), 1');
return { pass: fails.length === 0, fails, info };
