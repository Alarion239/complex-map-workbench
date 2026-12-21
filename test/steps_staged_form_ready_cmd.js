// A formula region on a later plane, Inside regions (#3978): every inverse program's id names the formula bundle of the
// last pack (GLR.packShapes' formsKey). The mask job packs plane 0's shapes and the rest frame's layer every plane's,
// so a bundle made of the shapes each pack holds would alternate between the two, frame by frame, the warm-up's queue
// would be made again without end, and ready would never read true. The bundle is every visible formula shape's of
// every plane (packShapes' opts.forms, 06-inverse-forms.js's formsSeed), whatever a pack holds. STAGEDF
// (steps_forms_watch's: a formula region on plane 2 and a disc on plane 0, the cube root then sin), plane surface, at
// plane 0, Inside regions and Everywhere, and FIVE (three formula regions on plane 0 and two on plane 2: more than
// MAX_INV_FORMS, the bundle plane 0's three and the first of plane 2's for every pack), Inside regions:
// - ready (__cmwSteps().ready.ready and invWarm) within READY_MS of the scope chosen;
// - then for HOLD_MS: ready, read every animation frame, never drops, the warm-up's queue is not made again
//   (__cmwSteps().invGens.gen); and every pack from the scope chosen to the hold's end (each GLR.packShapes call) names
//   one formula bundle (GLR.formsKeyNow after it), the one that holds the formula (not the empty bundle's 0:0);
// - Play pressed then gets through the gate: the thread past plane 0 within PLAY_MS.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const { BASE } = process.mainModule.require(path.join(DIR, '..', 'regress', 'perf', 'scenes.js'));
const VIEW_W = 1440, VIEW_H = 900, LOAD_MS = 30000, READY_MS = 60000, HOLD_MS = 6000, PLAY_MS = 120000;
const CHAIN = [{ type: 'root', params: { n: 3, cut: 180, k: 0 }, on: true }, { type: 'sin', params: {}, on: true }];
const STAGEDF = Object.assign({}, BASE, {
  shapes: [
    { id: 'f2', kind: 'formula', expr: '|z-0.5| < 0.4', ci: 0, stage: 2 },
    { id: 'd0', kind: 'disc', c: [-0.5, 0.3], r: 0.3, ci: 1 },
  ],
  steps: CHAIN, srcView: { cx: 0, cy: 0, s: 240 },
});
// (FIVE: three formula regions on plane 0 and two on plane 2, more than the bundle's MAX_INV_FORMS (4): every pack takes
// plane 0's three and the first of plane 2's)
const FIVE = Object.assign({}, STAGEDF, {
  shapes: [
    { id: 'f0a', kind: 'formula', expr: '|z+0.6| < 0.2', ci: 0 },
    { id: 'f0b', kind: 'formula', expr: '|z-0.6i| < 0.2', ci: 1 },
    { id: 'f0c', kind: 'formula', expr: 'Re(z) > 1.2', ci: 2 },
    { id: 'f2a', kind: 'formula', expr: '|z-0.5| < 0.4', ci: 3, stage: 2 },
    { id: 'f2b', kind: 'formula', expr: '|z+0.5| < 0.3', ci: 4, stage: 2 },
  ],
});
const RUNS = [['STAGEDF, Inside regions', STAGEDF, 'in'], ['STAGEDF, Everywhere', STAGEDF, 'all'], ['FIVE, Inside regions', FIVE, 'in']];
await view(VIEW_W, VIEW_H, false);
const up = 'typeof __cmwSteps === "function" && typeof GLR === "object" && GLR.ok';
const rested = '__cmwSteps().ready.ready && __cmwSteps().invWarm';
// (in the page, every animation frame for HOLD_MS: ready's drops, the queue's generation and the bundle keys read)
const HOLD = `(() => {
  const q = window.__sfr = { t0: performance.now(), drops: 0, was: true, gen0: __cmwSteps().invGens.gen, gen: null, frames: 0, done: false };
  const t = () => {
    const r = __cmwSteps().ready.ready;
    if (q.was && !r) q.drops++;
    q.was = r; q.frames++; q.gen = __cmwSteps().invGens.gen;
    if (performance.now() - q.t0 < ${HOLD_MS}) requestAnimationFrame(t); else q.done = true;
  };
  requestAnimationFrame(t);
  return 1;
})()`;
for (const [tag, st, scope] of RUNS) {
  await load('sfr' + Date.now(), st, '', 'steps');
  await settled({ max: LOAD_MS, until: up });
  // (each pack's bundle key from here on: every GLR.packShapes call, GLR.formsKeyNow after it, until the hold ends)
  await ev(`(() => { const f = GLR.packShapes; window.__sfrKeys = {}; GLR.packShapes = function () { const r = f.apply(this, arguments); if (!(window.__sfr && __sfr.done)) { const k = String(GLR.formsKeyNow()); __sfrKeys[k] = (__sfrKeys[k] || 0) + 1; } return r; }; return 1; })()`);
  await ev(`(__cmwSteps({ scope: '${scope}', surf: 'plane', go: 0, now: true }), 1)`);
  const rdy = await settled({ max: READY_MS, only: true, until: rested });
  const r = info[tag] = { ready: rdy.ok !== false, ms: rdy.ms };
  ok(`${tag}: ready within ${READY_MS} ms`, r.ready, r);
  await ev(HOLD);
  await settled({ max: HOLD_MS + 10000, only: true, until: '__sfr.done' });
  Object.assign(r, await ev('(() => { const q = __sfr; return { drops: q.drops, gen: q.gen - q.gen0, keys: __sfrKeys, frames: q.frames }; })()'));
  const keys = Object.keys(r.keys);
  ok(`${tag}: for ${HOLD_MS} ms after it, ready never drops and the queue is not made again`, r.ready && r.drops === 0 && r.gen === 0, r);
  ok(`${tag}: every pack names one formula bundle, the formula's`, keys.length === 1 && keys[0] !== '0:0' && keys[0] !== 'null', r);
  // (the press, then the thread past plane 0, at most PLAY_MS; the panes' quiet is not waited for)
  await ev('(__cmwSteps({ play: true }), 1)');
  const moved = await settled({ max: PLAY_MS, panes: false, until: '__cmwSvX() > 0.05' });
  r.play = { through: moved.ok !== false, ms: moved.ms, x: await ev('__cmwSvX()') };
  ok(`${tag}: Play gets through the gate (the thread past plane 0 within ${PLAY_MS} ms)`, r.play.through, r);
  await ev('(__cmwSteps({ play: false }), 1)');
}
return { pass: fails.length === 0, fails, info };
