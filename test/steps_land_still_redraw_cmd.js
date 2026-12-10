// A still carried Landscape frame is refined once it has stood CARRY_STILL_MS (carryStill), and the redraw that refines it
// is asked for when that wait is over, not before: the frame held is drawn once, then once more refined, with no frame in
// between that draws it unrefined again (each such frame is a whole Landscape frame, 250 to 330 ms on lavapipe, #3146).
// z² then z + 0.5 with a disc, Everywhere on the Landscape; for each of HOLDS, the glide frame is held at u (after a hold
// 0.05 before it, settled), and each drawLandscape call is kept with the refinement's levels passes made in it:
// - control: a call makes the carry's levels passes within WAIT_MS of the hold;
// - the calls before it are the held frame's first only (no redraw of the unrefined still frame in the wait).
// In the steps view (ci/suite_views.js). A command file for a CDP daemon (test/cdp_kit README); prints
// { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const HOLDS = [0.5, 0.3], WAIT_MS = 8000;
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
// (in the page: each drawLandscape call while on, [ms from the hold, the levels passes made in it])
await ev(`(() => { if (window.__lsr) return 1; const R = window.__lsr = { on: false, t0: 0, calls: [] }; const f = GLR.drawLandscape;
  GLR.drawLandscape = function () { if (!R.on) return f.apply(this, arguments); const p0 = GLR.carryRfStats.passes;
    try { return f.apply(this, arguments); } finally { R.calls.push([Math.round(performance.now() - R.t0), GLR.carryRfStats.passes - p0]); } };
  return 1; })()`);
for (const u of HOLDS) {
  const tag = `held at u ${u}`;
  await ev(`__cmwSteps({ x: ${u - 0.05} }); 1`);
  await settled({ max: 30000, panes: false, until: `!GLR.carryRfStats.pending` });
  await ev(`(__lsr.calls = [], __lsr.t0 = performance.now(), __lsr.on = true, __cmwSteps({ x: ${u} }), 1)`);
  await settled({ max: WAIT_MS, panes: false, until: '__lsr.calls.some((c) => c[1] > 0)' });
  const calls = await ev('(__lsr.on = false, __lsr.calls)');
  const k = calls.findIndex((c) => c[1] > 0);
  const w = info[tag] = { calls, refinedAt: k < 0 ? null : calls[k][0], before: k < 0 ? null : k };
  ok(`${tag}: a drawLandscape call makes the carry's levels passes within ${WAIT_MS} ms (control)`, k >= 0, w);
  ok(`${tag}: before it, the held frame is drawn once (no redraw of the unrefined still frame in the wait)`, k === 1, w);
}
await ev('__cmwSteps({ go: 0, now: true }); 1');
return { pass: fails.length === 0, fails, info };
