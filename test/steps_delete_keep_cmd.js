// A shape removed in the steps view is an edit of the chain shown, as one added is (#3972): the view keeps its place.
// svCheck reads a change of svSigNow (the planes, the steps and the shapes' ids) that no edit stamped into SV.sig as
// another chain loaded, and svAdopt then sets the view's scope, plane and surface afresh and ends a press waiting
// behind the gate. Each path that removes shapes stamps SV.sig (svSigStamp), as addShape does: deleteShape, clearGroup
// (Clear shapes), the constructions' remove (a cascade) and the Pick tool's disc taken back (pickCancel).
// Per case, the page logs each animation frame from before the edit (the view's scope, surface, plane and place,
// __cmwSteps().adopted: SV.sig is svSigNow, and gating) until the first frame that reads the left pane drawn since the
// edit: the edit asks for a left-pane frame (requestRender, __cmwRenderQueued().dirtyL true) and only a frame that
// draws the pane clears it. svCheck runs at the start of that draw (svDrawPlane), so the frame that reads it drawn
// reads svCheck's outcome, and no other window is waited. Per case:
// - right after the edit, in the same task, the signature is stamped (adopted);
// - in every frame logged after the edit the view keeps its scope, surface, plane and place.
// The cases, Inside regions on the plane surface:
// - SCENE (a formula region and two discs on plane 0, the cube root then sin), at rest on plane 1: the disc d1 deleted
//   with its Inspector's Delete; and Clear shapes;
// - CSCENE (two points, a third and the disc through the three, constructed), at rest on plane 1: the third point
//   removed through the constructions' remove, which takes the disc with it;
// - SCENE on plane 0, Play pressed while the warm-up is held (holdWarm), so the press waits behind the gate: d1
//   deleted; the press waits behind the gate in every frame logged after it, and once the warm-up is let go the thread
//   moves within MOVE_MS;
// - a phone (PICK: z³ − 1.2z + 0.3 and a disc on z), the Pick tool on z: one finger drags a disc out and a second
//   finger takes it back (pickCancel).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { BASE } = process.mainModule.require(path.join(DIR, '..', 'regress', 'perf', 'scenes.js'));
const VIEW_W = 1440, VIEW_H = 900, LOAD_MS = 30000, READY_MS = 60000, MOVE_MS = 60000;
const CHAIN = [{ type: 'root', params: { n: 3, cut: 180, k: 0 }, on: true }, { type: 'sin', params: {}, on: true }];
const SCENE = Object.assign({}, BASE, {
  shapes: [
    { id: 'f0', kind: 'formula', expr: '|z-0.5| < 0.4', ci: 0 },
    { id: 'd0', kind: 'disc', c: [-0.5, 0.3], r: 0.3, ci: 1 },
    { id: 'd1', kind: 'disc', c: [-0.3, -0.5], r: 0.2, ci: 2 },
  ],
  steps: CHAIN, srcView: { cx: 0, cy: 0, s: 240 },
});
const CSCENE = Object.assign({}, SCENE, {
  shapes: [
    { id: 'd0', kind: 'disc', c: [-0.5, 0.3], r: 0.3, ci: 1 },
    { id: 'p0', kind: 'point', p: [0.2, 0], ci: 2 }, { id: 'p1', kind: 'point', p: [0.6, 0], ci: 2 },
    { id: 'q', kind: 'point', p: [0.4, 0.3], ci: 2 },
    { id: 'c', kind: 'disc', c: [0, 0], r: 1, ci: 3,
      def: { op: 'circle3', args: [{ s: 'p0' }, { s: 'p1' }, { s: 'q' }], fill: 'in' } },
  ],
});
const PICK = { v3: true, v4: true, v5: true, v6: true, nextId: 50, rightMode: 'image',
  srcView: { cx: 0, cy: 0, s: 120 },
  steps: [{ type: 'custom', params: { expr: 'z^3-1.2z+0.3' }, on: true }],
  shapes: [{ id: 'd0', kind: 'disc', c: [-0.8, 0.6], r: 0.2, ci: 1, visible: true }] };
const up = 'typeof __cmwSteps === "function" && typeof GLR === "object" && GLR.ok';
const rested = '__cmwSteps().ready.ready && __cmwSteps().invWarm';
const WHERE = '(() => { const s = __cmwSteps(); return { scope: s.scope, surf: s.surf, i: s.i, x: s.x }; })()';
// (in the page: each animation frame's view from now on, until stop)
const LOG = `(() => {
  const L = window.__dk = { frames: [], edit: 0, stop: false };
  const f = () => {
    const s = __cmwSteps();
    L.frames.push({ t: performance.now(), scope: s.scope, surf: s.surf, i: s.i, x: s.x, adopted: s.adopted,
      gating: s.gating, dirtyL: __cmwRenderQueued().dirtyL });
    if (!L.stop) requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
  return 1;
})()`;
// (the edit made in the page, its time stamped and the signature read in the same task: { r, adopted })
const EDIT = (expr) => `(() => {
  const r = (${expr});
  window.__dk.edit = performance.now();
  return { r, adopted: __cmwSteps().adopted };
})()`;
const DRAWN = 'window.__dk.frames.some((f) => f.t > window.__dk.edit && !f.dirtyL)';
// (the frames logged after the edit, up to the first that reads the left pane drawn since it)
const after = async () => {
  const drawn = await settled({ max: LOAD_MS, only: true, until: DRAWN });
  await ev('(window.__dk.stop = true, 1)');
  const frames = await ev(`(() => {
    const F = window.__dk.frames.filter((f) => f.t > window.__dk.edit), k = F.findIndex((f) => !f.dirtyL);
    return k < 0 ? F : F.slice(0, k + 1);
  })()`);
  return { drawn: drawn.ok, frames };
};
const kept = (w, frames) => frames.length > 0
  && frames.every((f) => f.scope === w.scope && f.surf === w.surf && f.i === w.i && Math.abs(f.x - w.x) < 1e-6);
const open = async (st, go) => {
  await load('sdk' + Date.now(), st, '', 'steps');
  await settled({ max: LOAD_MS, until: up });
  await ev(`(__cmwSteps({ scope: 'in', surf: 'plane', go: ${go}, now: true }), 1)`);
};
// (d1 selected, then its Inspector's Delete once the Inspector shows it; true once d1 is gone)
const BTN = `[...document.querySelectorAll('.sh-insp[data-id="d1"] .sh-acts button')].pop()`;
const DEL = `(${BTN}.click(), !__cmwShapes().shapes.some((s) => s.id === 'd1'))`;
const toDelete = async () => {
  await ev("(__cmwSelect('d1'), 1)");
  return (await settled({ max: LOAD_MS, only: true, until: `!!${BTN}` })).ok;
};
// one edit at rest on plane 1 under Inside regions: the rows above
async function atRest(tag, st, prep, expr) {
  await open(st, 1);
  ok(`${tag}: ready reads true (control)`, (await settled({ max: READY_MS, only: true, until: rested })).ok, null);
  const prepped = await prep();
  const before = await ev(WHERE);
  await ev(LOG);
  const e = await ev(EDIT(expr));
  const a = await after();
  const r = info[tag] = { prepped, before, edit: e, drawn: a.drawn, frames: a.frames.length };
  ok(`${tag}: the edit is made (control)`, prepped && !!e.r && before.scope === 'in' && before.i === 1, r);
  ok(`${tag}: right after the edit, the view's signature is stamped (adopted)`, e.adopted === true, r);
  const off = a.frames.filter((f) => !kept(before, [f]));
  ok(`${tag}: every frame until the left pane has drawn after the edit keeps Inside regions, the plane `
    + 'surface and plane 1', a.drawn && kept(before, a.frames), { r, off });
}
await view(VIEW_W, VIEW_H, false);
await atRest('Delete, at rest on plane 1', SCENE, toDelete, DEL);
await atRest('Clear shapes, at rest on plane 1', SCENE, async () => true,
  "(document.getElementById('clearShapes').click(), __cmwShapes().shapes.length === 0)");
await atRest('a construction removed, at rest on plane 1', CSCENE, async () => true,
  "(__cmwC({ call: 'remove', args: [['q']] }), !__cmwShapes().shapes.some((s) => s.id === 'q' || s.id === 'c'))");
{
  const tag = 'a press behind the gate';
  await open(SCENE, 0);
  await settled({ max: READY_MS, only: true, until: rested });
  const prepped = await toDelete();
  await ev("(__cmwSteps({ holdWarm: true }), __cmwSteps({ play: true }), 1)");
  const gated = await settled({ max: LOAD_MS, only: true, until: '__cmwSteps().gating' });
  await ev(LOG);
  const e = await ev(EDIT(DEL));
  const a = await after();
  await ev("(__cmwSteps({ holdWarm: false }), 1)");
  const moved = await settled({ max: MOVE_MS, only: true, until: '__cmwSteps().x > 1e-6' });
  const still = a.frames.length > 0 && a.frames.every((f) => f.gating);
  const r = info[tag] = { gated: gated.ok, prepped, edit: e, drawn: a.drawn, frames: a.frames.length, still,
    moved: moved.ok, ms: moved.ms };
  ok(`${tag}: Play waits behind the gate, and the disc is deleted (control)`, gated.ok && prepped && !!e.r, r);
  ok(`${tag}: right after the delete, the view's signature is stamped (adopted)`, e.adopted === true, r);
  ok(`${tag}: the press waits behind the gate in every frame until the left pane has drawn after the delete`,
    a.drawn && still, r);
  ok(`${tag}: let go, the press moves the thread within ${MOVE_MS} ms`, still && moved.ok, r);
}
{
  const tag = 'a Pick disc taken back';
  await view(390, 844, false, true);
  await load('sdk' + Date.now(), PICK, '', 'steps');
  await settled({ max: LOAD_MS, until: `${up} && typeof __cmwPick === 'function'` });
  await ev("(__cmwSteps({ scope: 'in', surf: 'plane', go: 0, now: true }), 1)");
  await settled({ max: READY_MS, only: true, until: rested });
  await ev(`(document.querySelector('.tool[data-tool="pick"]').click(), 1)`);
  const tool = (await settled({ max: LOAD_MS, only: true, until: "__cmwPick().tool === 'pick'" })).ok;
  const touch = (type, pts) => send('Input.dispatchTouchEvent',
    { type, touchPoints: pts.map(([x, y], k) => ({ x, y, id: k + 1 })) });
  const t0 = await ev("__cmwPlaneMenu().w2s('L', 0.2, -0.3)");
  const before = await ev(WHERE);
  await touch('touchStart', [t0]);
  for (let k = 1; k <= 10; k++) { await touch('touchMove', [[t0[0] + 4 * k, t0[1]]]); await sleep(20); }
  const drawing = await ev('__cmwShapes().shapes.length');
  await ev(LOG);
  await ev('(window.__dk.edit = performance.now(), 1)');
  await touch('touchStart', [[t0[0] + 40, t0[1]], [t0[0] - 60, t0[1] + 120]]);
  const adopted = await ev('__cmwSteps().adopted');
  await touch('touchEnd', []);
  const a = await after();
  const n = await ev('__cmwShapes().shapes.length');
  const r = info[tag] = { tool, before, drawing, n, adopted, drawn: a.drawn, frames: a.frames.length };
  ok(`${tag}: the Pick tool draws a disc and a second finger takes it back (control)`,
    tool && drawing === 2 && n === 1 && before.scope === 'in', r);
  ok(`${tag}: right after, the view's signature is stamped (adopted)`, adopted === true, r);
  const off = a.frames.filter((f) => !kept(before, [f]));
  ok(`${tag}: every frame until the left pane has drawn after it keeps Inside regions, the plane surface `
    + 'and plane 0', a.drawn && kept(before, a.frames), { r, off });
}
const errs = (x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error')
  && !/Failed to load resource/.test(x.m || '');
const exc = (await logs()).filter(errs);
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
