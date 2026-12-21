// A shape deleted in the steps view is an edit of the chain shown, as one added is (#3972): the view keeps its place.
// svCheck reads a change of svSigNow (the planes, the steps and the shapes' ids) that no edit stamped into SV.sig as
// another chain loaded, and svAdopt then sets the view's scope, plane and surface afresh and ends a press waiting
// behind the gate; addShape stamps SV.sig, and so do deleteShape, clearGroup, the constructions' remove and the
// picker's disc taken back.
// SCENE (a formula region and two discs on plane 0, the cube root then sin), Inside regions, the plane surface:
// - at rest on plane 1 after ready, the disc d1 deleted with its Inspector's Delete: in the frames after, the view
//   still shows Inside regions on the plane surface with the thread on plane 1 (DELETE_WATCH_MS);
// - Play pressed on plane 0 while the warm-up is held (holdWarm), so the press waits behind the gate; the disc d1
//   deleted then: the press still waits behind the gate DELETE_WATCH_MS later, and once the warm-up is let go the
//   thread moves within MOVE_MS.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { BASE } = process.mainModule.require(path.join(DIR, '..', 'regress', 'perf', 'scenes.js'));
const VIEW_W = 1440, VIEW_H = 900, LOAD_MS = 30000, READY_MS = 60000, DELETE_WATCH_MS = 1500, MOVE_MS = 60000;
const SCENE = Object.assign({}, BASE, {
  shapes: [
    { id: 'f0', kind: 'formula', expr: '|z-0.5| < 0.4', ci: 0 },
    { id: 'd0', kind: 'disc', c: [-0.5, 0.3], r: 0.3, ci: 1 },
    { id: 'd1', kind: 'disc', c: [-0.3, -0.5], r: 0.2, ci: 2 },
  ],
  steps: [{ type: 'root', params: { n: 3, cut: 180, k: 0 }, on: true }, { type: 'sin', params: {}, on: true }],
  srcView: { cx: 0, cy: 0, s: 240 },
});
await view(VIEW_W, VIEW_H, false);
const up = 'typeof __cmwSteps === "function" && typeof GLR === "object" && GLR.ok';
const rested = '__cmwSteps().ready.ready && __cmwSteps().invWarm';
const WHERE = '(() => { const s = __cmwSteps(); return { scope: s.scope, surf: s.surf, i: s.i, x: s.x }; })()';
const where = () => ev(WHERE);
// (d1 selected, then its Inspector's Delete once the Inspector shows it; true once d1 is gone)
const BTN = `[...document.querySelectorAll('.sh-insp[data-id="d1"] .sh-acts button')].pop()`;
const del = async () => {
  await ev("(__cmwSelect('d1'), 1)");
  if (!(await settled({ max: LOAD_MS, only: true, until: `!!${BTN}` })).ok) return false;
  return ev(`(${BTN}.click(), !__cmwShapes().shapes.some((s) => s.id === 'd1'))`);
};
const open = async (go) => {
  await load('sdk' + Date.now(), SCENE, '', 'steps');
  await settled({ max: LOAD_MS, until: up });
  await ev(`(__cmwSteps({ scope: 'in', surf: 'plane', go: ${go}, now: true }), 1)`);
};
{
  const tag = 'at rest on plane 1';
  await open(1);
  const ready = await settled({ max: READY_MS, only: true, until: rested });
  ok(`${tag}: ready reads true (control)`, ready.ok, null);
  const before = await where();
  const deleted = await del();
  await sleep(DELETE_WATCH_MS);
  const after = await where();
  info[tag] = { before, deleted, after };
  ok(`${tag}: the disc is deleted (control)`, deleted && before.scope === 'in' && before.i === 1, info[tag]);
  ok(`${tag}: the view keeps Inside regions, the plane surface and plane 1 after the delete`,
    deleted && after.scope === 'in' && after.surf === 'plane' && after.i === 1 && Math.abs(after.x - 1) < 1e-6,
    info[tag]);
}
{
  const tag = 'a press behind the gate';
  await open(0);
  await settled({ max: READY_MS, only: true, until: rested });
  await ev("(__cmwSteps({ holdWarm: true }), __cmwSteps({ play: true }), 1)");
  const gated = await settled({ max: LOAD_MS, only: true, until: '__cmwSteps().gating' });
  const deleted = await del();
  await sleep(DELETE_WATCH_MS);
  const still = await ev('__cmwSteps().gating');
  await ev("(__cmwSteps({ holdWarm: false }), 1)");
  const moved = await settled({ max: MOVE_MS, only: true, until: '__cmwSteps().x > 1e-6' });
  info[tag] = { gated: gated.ok, deleted, still, moved: moved.ok, ms: moved.ms, place: await where() };
  ok(`${tag}: Play waits behind the gate, and the disc is deleted (control)`, gated.ok && deleted, info[tag]);
  ok(`${tag}: the press still waits behind the gate ${DELETE_WATCH_MS} ms after the delete`, still === true, info[tag]);
  ok(`${tag}: let go, the press moves the thread within ${MOVE_MS} ms`, still === true && moved.ok, info[tag]);
}
const errs = (x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error')
  && !/Failed to load resource/.test(x.m || '');
const exc = (await logs()).filter(errs);
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
