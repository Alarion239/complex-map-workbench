// The preimage grids' boxes of a glide's twentieths (svPreMemo) are the ones their inputs give now, whenever the idle job
// made them. Γ alone, Everywhere, the colour plane at plane 1, the view about -0.5 at scale 90 (the glide ratchet's gamma
// scene, tools/glide_perf.js): the job makes the boxes of the glide into plane 1 as the page opens, some before plane 1's
// pole tracks are whole, and the tracks' poles are points a box is made about (svPreLpSing). Once the job has ended with
// no work left (__cmwSvIdle().left), each twentieth's boxes as made for the view on the screen equal those made from the
// tracks, the whole plane's mesh and the windows as they are now (__cmwSvPreBoxes); again after every box and grid is
// dropped and made afresh (__cmwSteps({ preDrop: 'all' }), control: made after the tracks). Parked, a frame keeps its grids
// when the tracks are dropped (the boxes made last stand in while its key's are made). Γ⁵, poles of order 5: when
// the idle job polishes plane 1's tracks in place, or a frame's key refines the raw points it reads, the boxes' key
// changes with them (their revision). A command file for a CDP
// daemon (test/cdp_kit README); in the steps view (ci/suite_views.js). Prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const Q = 20;   // the glide's twentieths: q = 0 … Q (SV_RING_Q)
const IDLE = '(() => { const i = __cmwSvIdle({ watch: true }); return !i.busy && !i.left; })()';
await view(1200, 800, false, false);
await loadView('steps', `pbox${Date.now()}`, { steps: [{ type: 'gamma', params: {}, on: true }], srcView: { cx: -0.5, cy: 0, s: 90 } });
const up = await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && __cmwSteps().on && typeof __cmwSvPreBoxes === "function"' });
if (!up.ok) throw new Error('the page hooks are not up: ' + JSON.stringify(up));
await ev("(__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }), 1)");
await settled({ max: 90000, until: '(() => { const s = __cmwSteps(); return !s.moving && s.ready.ready; })()' });
// (every twentieth's boxes as made against those made now: the twentieths that differ)
const compare = async (tag) => {
  const done = await settled({ only: true, max: 600000, until: IDLE });
  ok(`${tag}: the idle job ends with no work left (control)`, done.ok, done);
  const tracks = await ev('__cmwSvKey(1, 0.5, false).tracks');
  ok(`${tag}: plane 1's pole tracks are whole (control)`, !!tracks && tracks.k >= tracks.of, tracks);
  const off = [], missing = [];
  let made = 0;
  for (let q = 0; q <= Q; q++) {
    const r = await ev(`__cmwSvPreBoxes(${q})`);
    if (r.made) made++; else missing.push({ q, ids: r.now });
    if (!r.made || JSON.stringify(r.made) !== JSON.stringify(r.now)) off.push({ q, made: r.made && r.made.length, now: r.now.length });
  }
  info[tag] = { made, off };
  // (what a failing control says about why: the twentieths not made (q), the glides svPreAhead gave up on and the jobs it ran with
  // their times against its limit (a contiguous tail of missing twentieths after a job cut as slow), the job under way, the idle job's
  // state, and how many of the missing twentieths' grids are given up after failed builds)
  const why = async () => {
    const ids = [...new Set(missing.flatMap((m) => m.ids || []))], pre = await ev(`__cmwSvPreAhead(${JSON.stringify(ids)})`), idle = await ev('__cmwSvIdle()');
    return { made, missing: missing.map((m) => m.q), slow: pre.slow.length, limit: pre.limit, jobs: pre.jobs.slice(-12), job: pre.job, wants: pre.wants, gridsFailed: pre.failed.length, gridsGivenUp: pre.given.filter(Boolean).length, idle: { busy: idle.busy, left: idle.left } };
  };
  ok(`${tag}: every twentieth's boxes are made (control)`, made === Q + 1, made === Q + 1 ? { made } : await why());
  ok(`${tag}: each twentieth's boxes are those its inputs give now`, off.length === 0, off);
};
await compare('as the page opened');
await ev("(__cmwSteps({ preDrop: 'all' }), 1)");
await compare('made afresh');
// (a frame parked at u, drawn anew: its preimage grids drawn. A new glide frame makes a new record, so the one read
// before it is marked)
const frame = async (u) => {
  await ev(`(__cmwSteps().glide && (__cmwSteps().glide.__seen = 1), __cmwSteps({ x: ${u} }), 1)`);
  const f = await settled({ only: true, max: 30000, until: `(() => { const g = __cmwSteps().glide; return !!g && !g.__seen && Math.abs(g.u - ${u}) < 1e-6; })()` });
  return Object.assign({ drawn: f.ok ? (await ev('__cmwSteps().pre.drawn')) : null }, await ev('({ path: __cmwSteps().glide && __cmwSteps().glide.path })'));
};
{
  // the tracks dropped under a parked frame: the frame drawn next keeps its grids, the boxes made last for its twentieth
  // standing in while those of the key without the tracks are made (svPreStand)
  const U = 0.15;
  await settled({ only: true, max: 600000, until: IDLE });
  const was = info['parked at ' + U] = await frame(U);
  ok(`parked at u ${U}: the frame draws preimage grids (control)`, was.path === 'mesh' && was.drawn > 0, was);
  await ev('(__cmwSteps({ dropTracks: true }), 1)');
  const now = info['tracks dropped'] = await frame(U);
  ok(`parked at u ${U}, the tracks dropped: the frame drawn next draws as many grids as before`, now.drawn >= was.drawn, { was, now });
}
{
  // Γ⁵ (a formula: Γ(z)^5): the glide into plane 1 has poles of order 5 at 0, −1, −2, …, read on plane z. Plane 1's
  // tracks made whole as a frame's slice makes them (__cmwSvKey's 'raw': a raw point stops where |1/F| < 1e-8, within
  // (1e-8 |c|)^(1/5) of a pole of order 5), then polished by the idle job in place: the points the boxes are made about
  // may move, and the boxes' key changes with them (svPreFrom: the tracks' revision), so boxes made from the raw points
  // are made again
  await loadView('steps', `pbox5${Date.now()}`, { steps: [{ type: 'custom', params: { expr: '\\Gamma(z)^{5}' }, on: true }], srcView: { cx: -1, cy: 0, s: 90 } });
  await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && __cmwSteps().on && typeof __cmwSvPreBoxes === "function"' });
  await ev("(__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }), 1)");
  await settled({ max: 90000, until: '(() => { const s = __cmwSteps(); return !s.moving && s.ready.ready; })()' });
  await settled({ only: true, max: 600000, until: IDLE });
  // (made and read in one task: no idle moment between, in which the idle job would polish them)
  const Q5 = 10, READ = `(() => { const r = __cmwSvPreBoxes(${Q5}, 1); return { from: r.from.split('#')[0], poles: r.poles }; })()`, read = () => ev(READ);
  const { raw, a } = await ev(`(() => { __cmwSteps({ dropTracks: true }); const raw = __cmwSvKey(1, 0.5, 'raw').tracks; return { raw, a: ${READ} }; })()`);
  const done = await settled({ only: true, max: 600000, until: IDLE });
  const b = await read(), polished = await ev('__cmwSvKey(1, 0.5).tracks');
  const keyOf = (f) => f.split('@')[0], moved = a.poles.length !== b.poles.length || a.poles.some((p, i) => Math.hypot(p[0] - b.poles[i][0], p[1] - b.poles[i][1]) > 1e-6);
  info.order5 = { raw, polished, a, b, moved, idle: done.ok };
  ok('Γ⁵: plane 1\'s tracks made whole from a frame\'s slice, their raw points then polished in place by the idle job: the same tracks (control)', !!raw && raw.k >= raw.of && raw.raw > 0 && done.ok && !!polished && polished.raw === 0 && !!a.from && keyOf(a.from) === keyOf(b.from), info.order5);
  ok('Γ⁵: the boxes\' key changes when the tracks are polished in place (their revision)', a.from !== b.from, { a: a.from, b: b.from });
  // (raw tracks again, and a frame's key at u 0.25 reading them: it refines the raw points it reads in place, those of
  // the tracks' steps either side, svPolesOn, and the boxes' key changes with them, before any idle polish. The 'raw'
  // read at 0.5 refined those about 0.5 already)
  const f = await ev(`(() => { __cmwSteps({ dropTracks: true }); __cmwSvKey(1, 0.5, 'raw'); const a = ${READ}; const raw0 = __cmwSvKey(1, 0.25).tracks.raw; const b = ${READ}; return { a: a.from, b: b.from, raw0 }; })()`);
  info.order5.frame = f;
  ok('Γ⁵: a frame\'s key reading raw tracks refines them in place, and the boxes\' key changes with them', !!f.a && f.a !== f.b, f);
  await settled({ only: true, max: 600000, until: IDLE });
  // (and every twentieth's boxes of that glide are those its inputs give now)
  const off = [];
  for (let q = 0; q <= Q; q++) { const r = await ev(`__cmwSvPreBoxes(${q}, 1)`); if (!r.made || JSON.stringify(r.made) !== JSON.stringify(r.now)) off.push({ q, made: r.made && r.made.length, now: r.now.length }); }
  info.order5.off = off;
  ok('Γ⁵: each twentieth\'s boxes are those its inputs give now, after the polish', off.length === 0, off);
}
return { pass: fails.length === 0, fails, info };
