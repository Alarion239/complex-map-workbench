// A glide's ahead grids (#3449, #4066): the boxes of its twentieths, which the idle job makes (svPreAhead) for the carried
// meshes' frames. ζ alone, Everywhere, the Plane, srcView s 60, 1440 × 900: its 21 twentieths' boxes made, which the page
// reports (__cmwSvPre().memo).
// - a stall in one slice (a test hook's: the slice of a twentieth's boxes held 300 ms once, as a collection pause or a busy thread
//   would) does not cost the glide its ahead grids: the twentieths made again, all 21 are made. A twentieth is judged by the
//   evaluations of the map it costs, which a stall does not change;
// - a twentieth asked for before the whole plane's mesh exists (a test hook gives the mesh back) is made after it: the mesh is
//   made first, as a frame would make it, and every twentieth has the settled boxes, the same as the first time, with no grid built
//   from the boxes the mesh's gate drops (svPreCoarse);
// - a heavy chain is deferred by the count of evaluations, the same wherever it runs: with the bound set to 1,000 evaluations
//   (a test hook's) every twentieth is past it, 21 are deferred with or without a stall, and all 21 are made at the end, from where
//   they stopped, with none left waiting.
// The poll on the idle job starts it where it has work left (__cmwSvIdle({ watch: true }), as a frame of the view does): at rest
// on plane 0 no frame asks for the twentieths the hooks leave to be made again.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const TWENTIETHS = 21;
await view(1440, 900, false, false);
await loadView('steps', `preahead${Date.now()}`, { v5: true, v6: true, lines: true, unit: true, snap: true, alpha: 1, outline: true, sheets: false,
  srcView: { cx: 0, cy: 0, s: 60 }, steps: [{ type: 'zeta', params: {}, on: true }] });
const up = await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && __cmwSteps().on && typeof __cmwSvPre === "function"' });
if (!up.ok) throw new Error('the page hooks are not up: ' + JSON.stringify(up));
await ev(`(__cmwSet('paths', false), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, T: 1 }), 1)`);
await settled({ max: 180000, until: '(() => { const s = __cmwSteps(); return !s.moving && s.ready.ready; })()' });
// (the idle job idle with nothing left, and the boxes made unchanged for a quiet window: a poll on its state, with a bound)
// QUIET_MS covers a warm-up draw (glideRevWarmJob -> svMeshWarm -> svPreFor) asking for a twentieth again after the idle job has
// ended: that restart came 0.2-3.4 s after the end (largest measured, on the base; 0.7-1.3 s on the head). The window is twice the
// largest, 6.8 s, rounded up to 8 s.
const QUIET_MS = 8000;
const IDLE = '(() => { const i = __cmwSvIdle({ watch: true }); return !i.busy && !i.left; })()';
const made = async () => {
  let last = null, since = Date.now();
  for (let i = 0; i < 600; i++) {
    await sleep(500);
    const cur = { memo: await ev('__cmwSvPre().memo'), idle: await ev(IDLE) };
    if (!last || cur.memo !== last.memo || cur.idle !== last.idle) { last = cur; since = Date.now(); }
    if (last.idle && Date.now() - since > QUIET_MS) return last.memo;
  }
  return -1;
};
info.before = await made();
const set0 = await ev('__cmwSvPre()');
info.settled = set0.boxes;
ok('the twentieths\' boxes are made once the idle job has run', info.before >= TWENTIETHS, { before: info.before, pre: set0 });
await ev(`(__cmwSteps({ pre: { stall: 300, again: true } }), 1)`);
info.afterStall = await made();
const stalled = (r) => r.jobs.some((j) => j.ahead && j.ms >= 300);
info.stallFired = stalled(await ev('__cmwSvPre()'));
ok('the stall fired: a twentieth\'s job took 300 ms or more', info.stallFired, await ev('__cmwSvPre()'));
ok(`a stall of 300 ms in one slice: the ${TWENTIETHS} twentieths' boxes are still made`, info.afterStall >= TWENTIETHS, { made: info.afterStall, pre: await ev('__cmwSvPre()') });
// (no mesh: the whole plane's mesh given back, a test hook's, and the twentieths asked for again)
await ev(`(__cmwSteps({ pre: { dropMesh: true, again: true } }), 1)`);
info.dropped = await ev('__cmwSvPre()');
ok('the whole plane\'s mesh is given back by the hook', info.dropped.mesh === false, info.dropped);
await made();
info.meshed = await ev('__cmwSvPre()');
ok('the mesh is made again before any twentieth, which has the settled boxes and builds no grid beyond the settled ones', info.meshed.mesh && info.meshed.memo >= TWENTIETHS && JSON.stringify(info.meshed.boxes) === JSON.stringify(info.settled) && info.meshed.built <= set0.built, { settled: info.settled, meshed: info.meshed, settledBuilt: set0.built });
// (a heavy chain: the bound 1,000 evaluations, a twentieth costs more than 8,000)
const heavy = async (stall) => {
  await ev(`(__cmwSteps({ pre: { evals: 1000, stall: ${stall}, again: true } }), 1)`);
  const n = await made();
  const pre = await ev('__cmwSvPre()');
  return Object.assign({ made: n, stallFired: stalled(pre) }, pre);
};
info.heavy = await heavy(0);
info.heavyStall = await heavy(300);
for (const [tag, r] of [['heavy', info.heavy], ['heavy, with a stall', info.heavyStall]]) {
  ok(`${tag}: every twentieth is deferred by its count`, r.deferred === TWENTIETHS, r);
  if (tag !== 'heavy') ok(`${tag}: the stall fired`, r.stallFired, r);
  ok(`${tag}: all ${TWENTIETHS} are made at the end and none is left waiting`, r.made >= TWENTIETHS && r.late === 0, r);
}
return { pass: fails.length === 0, fails, info };
