// A motion whose frames are not all exact is played live at once, with no fill (#2737's option F): a fill of it would draw
// its frames up to the first that is not the inverse pass's, give up after AHEAD_TRIES rejects there and play live anyway,
// holding the press the whole time (on lavapipe 3-30 s). svAheadExact samples the motion's planned places before the gate
// waits for its frames. The chain's cost is pinned at 20 ms (over AHEAD_MS, so the plan is 'ahead') and the draw wait's cap
// lifted, Everywhere, on the plane:
// - inexact: z², then z + 0.2·z̄ (the second step has no inverse plan: its glide frames are the carried meshes'), a glide
//   0 -> 2 from rest starts in the press's own task, and no frame is drawn ahead for it; the view says why once, the
//   note joined to the words it says on arrival ("… a frame could not be prepared exactly."), and not again on the glide
//   back;
// - control, exact: the default page (strip -> exp -> Möbius, every glide frame the inverse pass's), the same press waits
//   while its frames are drawn ahead (the gate holds it, and the fill has begun); then cancelled.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return !!cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const goOk = async (url) => { if (!(await go(url))) throw new Error('no load event for ' + url); };
const WAIT_MS = 120000, EXACT_NOTE = 'The glide draws as it goes: a frame could not be prepared exactly.';
// every text the steps view's live region says, from now on, in window.__live
const WATCH = `(() => { window.__live = []; const el = document.querySelector('#stage > .sr-only[aria-live]'); new MutationObserver(() => __live.push(el.textContent)).observe(el, { childList: true, characterData: true, subtree: true }); return 1; })()`;
const BASE = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, targets: [], pattern: 'checker', lines: true, unit: true, snap: true, alpha: 0.85, outline: true, sheets: false };
const POLY = Object.assign({}, BASE, { shapes: [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.9 }],
  steps: [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'custom', params: { expr: 'z+0.2\\overline{z}', cut: 180 }, on: true }], srcView: { cx: 0, cy: 0, s: 110 } });
const DEF = Object.assign({}, BASE, { shapes: [{ id: 's1', kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}' }, { id: 's2', kind: 'line', a: [0, 0.8], b: [1, 0.8] }, { id: 's3', kind: 'point', p: [0, 0], label: 'z₀' }],
  steps: [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }], srcView: { cx: 0, cy: 0, s: 52 } });
// opens state, at rest on plane 0 with everything prepared, its warm glide there and back played live, and its cost pinned
const open = async (tag, state) => {
  const ns = `${tag}${Date.now()}`;
  await goOk(`http://localhost:${PORT}/gl-helpers.html`);
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(state))}); 1`);
  await goOk(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
  const up = await settled({ only: true, max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  if (!up.ok) throw new Error('the page hooks are not up after the navigation: ' + JSON.stringify(up));
  await ev(`__cmwSet('morphPaths', false), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }), 1`);
  await settled({ only: true, max: WAIT_MS, until: '!__cmwSteps().moving && __cmwSteps().ready.ready' });
  for (const to of [2, 0]) {
    await ev(`__cmwSteps({ ahead: { cost: 1 }, go: ${to} }), 1`);
    await settled({ only: true, max: WAIT_MS, until: '!__cmwSteps().moving' });
  }
  await settled({ only: true, max: WAIT_MS, until: '!__cmwSteps().moving && __cmwSteps().ready.ready' });
  await ev('__cmwSteps({ ahead: { cost: 20, waitMs: 1e9 } }), 1');
};
// the press 0 -> 2, read in its own task, then a moment later (the gate's next poll)
const press = async () => {
  const now = await ev('(() => { const s = __cmwSteps({ go: 2 }); return { anim: !!s.anim, moving: s.moving, ahead: s.ahead && { state: s.ahead.state, n: s.ahead.n, N: s.ahead.N } }; })()');
  const later = await ev('new Promise((r) => setTimeout(() => { const s = __cmwSteps(); r({ anim: !!s.anim, moving: s.moving, ahead: s.ahead && { state: s.ahead.state, n: s.ahead.n, N: s.ahead.N } }); }, 250))');
  return { now, later };
};
await view(1200, 800, false, false);

// ---- inexact: no fill, the glide at once ----
{
  await open('aheadexp', POLY);
  await ev(WATCH);
  const r = await press();
  info.inexact = r;
  ok('inexact: the glide starts in the press\'s own task (no wait for frames ahead)', r.now.anim === true, r.now);
  ok('inexact: no frame is drawn ahead for it', !r.now.ahead && !r.later.ahead, r);
  await settled({ only: true, max: WAIT_MS, until: '!__cmwSteps().moving' });
  const said = await ev('__live.slice()');
  // (the glide back, across the same steps: the note is the chain's, said once)
  await ev('__cmwSteps({ go: 0 }), 1');
  await settled({ only: true, max: WAIT_MS, until: '!__cmwSteps().moving' });
  const all = await ev('__live.slice()');
  info.inexact.live = all;
  ok('inexact: the view says why it plays live, the note after the words it says on arrival', said.some((x) => x.endsWith('. ' + EXACT_NOTE) && x !== EXACT_NOTE), said);
  ok('inexact: it says it once (not again on the glide back)', all.filter((x) => x.includes(EXACT_NOTE)).length === 1, all);
  await ev('__cmwSteps({ ahead: { cost: null, waitMs: null } }), 1');
}

// ---- control, exact: the press waits while the frames are drawn ahead ----
{
  await open('aheadexd', DEF);
  const r = await press();
  info.exact = r;
  ok('control, exact: the press waits (the glide has not started in its own task)', r.now.anim === false && r.now.moving === true, r.now);
  ok('control, exact: its frames are being drawn ahead', !!r.later.ahead && (r.later.ahead.state === 'fill' || r.later.ahead.state === 'done'), r.later);
  // (cancelled: the wait ends, and no glide starts)
  await ev('__cmwSteps({ play: false }), 1');
  await settled({ only: true, max: WAIT_MS, until: '!__cmwSteps().moving' });
  await ev('__cmwSteps({ ahead: { cost: null, waitMs: null } }), 1');
}
return { pass: fails.length === 0, fails, info };
