// Play's gauge counts the inverse programs' first draws, not their links alone (#4001). On a renderer that builds a
// draw's pipeline at its first use (llvmpipe: about 20 s for the first inverse program on a cold shader cache), a program
// that has linked still has that build ahead of it, and a press at ready would meet it in its first frame. The gauge's
// inverse part (svInvCount) has a draw unit while a counted program has linked and is cold: never drawn, or its first
// draw's fence (GLR's firstDrawn) not yet signalled. The test hooks hold the first draws (holdJobs 'draw': the warm-up's
// jobs end with no frame drawn, and the panes' warm-up of cold programs waits, svDrawHeld). The Mountain King, Everywhere,
// the plane, the thread on plane 0, every animation frame read in the page:
// - R1, held: with the first draws held, the counted programs link (control), and for DRAW_HOLD_MS after they have, ready
//   never reads true, while the draw unit is there (its programs not drawn, fenced 0).
// - R2, let go: the warm-up queued again (prestartInv, as the next read that is no peek queues it: a press's gate), the
//   jobs draw; from then on ready never reads true while the draw unit is there, and it reads true once the unit has
//   gone, the wait judged by progress (its Σ done, or the draw unit's step from not drawn to fenced, moving within
//   STALL_MS) and not by a fixed time.
// - R3, context loss: with the first draws held and the programs linked, the context lost and restored: once the GL
//   layer is up again and the first draws let go, ready reads true (a cold program of the lost context is not counted:
//   the restore forgets every program, firstDrawCold reads a fence of a lost context as let go).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const VIEW_W = 1440, VIEW_H = 900, LOAD_MS = 30000, READY_MS = 120000;
// (the first draws held after the counted programs have linked: long enough for a gauge that counts links alone to read
// ready many times over, its gate polls every 100 ms)
const DRAW_HOLD_MS = 4000;
// (R2's wait: it ends when ready reads true, and fails when nothing in the inverse part has moved for STALL_MS: a cold
// pipeline build on llvmpipe takes about 20 s, with the unit fenced throughout, which counts as moving once the step to
// fenced is seen)
const STALL_MS = 60000;
await view(VIEW_W, VIEW_H, false);
const base = `http://localhost:${PORT}`;
const up = 'typeof __cmwSteps === "function" && typeof __cmwExample === "function" && typeof GLR === "object" && GLR.ok';
// every animation frame: when the counted programs have all linked (every unit done but the draw unit), each frame
// that reads ready while the draw unit is there, the frames with the unit there, and those with it fenced; R2 from its
// start (q.from): the last time the inverse part moved (Σ done up, or the unit's step to fenced), and the first ready
const WATCH = `(() => {
  const q = window.__rdq = { linked: 0, held: true, heldReady: 0, draws: 0, fenced: 0, from: 0, moved: 0, sum: -1,
    wasFenced: 0, readyWithDraw: 0, readyAt: 0, last: null, on: true };
  const t = () => {
    const now = performance.now(), r = __cmwSteps().ready, inv = r.parts && r.parts.inverse;
    const draw = inv ? inv.draw || 0 : 0, fenced = inv ? inv.fenced || 0 : 0;
    if (inv && inv.total > 0 && !q.linked && inv.done >= inv.total - (inv.half || 0) - draw) q.linked = now;
    if (q.held) { if (r.ready) q.heldReady++; if (draw) q.draws++; if (fenced) q.fenced++; }
    if (q.from) {
      if (r.ready && draw) q.readyWithDraw++;
      const sum = r.done;
      if (sum > q.sum || (fenced && !q.wasFenced)) q.moved = now;
      q.sum = sum; q.wasFenced = fenced;
      if (r.ready && !q.readyAt) q.readyAt = now;
    }
    q.last = inv ? { done: inv.done, total: inv.total, draw, fenced, half: inv.half || 0, ready: r.ready } : null;
    if (q.on) requestAnimationFrame(t);
  };
  requestAnimationFrame(t);
  return 1;
})()`;
const open = async (tag) => {
  await go(`${base}/test.html?ns=svrd${tag}${Date.now()}&view=steps`);
  await settled({ max: LOAD_MS, until: up });
  await ev(`(__cmwSteps({ holdJobs: ['draw'] }), __cmwExample(15), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }), 1)`);
  await ev(WATCH);
  const linked = await settled({ max: READY_MS, only: true, until: 'window.__rdq.linked > 0' });
  if (linked.ok) await settled({ max: DRAW_HOLD_MS + 10000, only: true, panes: false, until: `performance.now() - window.__rdq.linked > ${DRAW_HOLD_MS}` });
  return linked.ok;
};
// ---- R1, R2 ----
{
  const linked = await open('h');
  const h = await ev('(window.__rdq.held = false, window.__rdq.from = performance.now(), window.__rdq.moved = performance.now(), { ...window.__rdq })');
  info.held = { linked, h };
  ok('R1 held: control: the counted inverse programs link while their first draws are held', linked, info.held);
  ok(`R1 held: for ${DRAW_HOLD_MS} ms after they have, ready never reads true, the draw unit there (its programs not drawn)`,
    linked && h.heldReady === 0 && h.draws > 0 && h.fenced === 0, info.held);
  await ev('(__cmwSteps({ holdJobs: null }), __cmwSteps({ prestartInv: 1 }), 1)');
  // (the progress-based wait: looked at every 2 s in the page, until ready, or until nothing has moved for STALL_MS)
  let q = null;
  for (;;) {
    await ev('new Promise((r) => { const t0 = performance.now(), f = () => (window.__rdq.readyAt > 0 || performance.now() - t0 > 2000 ? r(1) : setTimeout(f, 50)); f(); })');
    q = await ev('({ ...window.__rdq })');
    if (q.readyAt || (await ev(`performance.now() - window.__rdq.moved > ${STALL_MS}`))) break;
  }
  const inv = await ev('__cmwSteps().ready.parts.inverse');
  info.letGo = { readyMs: q.readyAt ? Math.round(q.readyAt - q.from) : null, readyWithDraw: q.readyWithDraw, last: q.last, inv };
  ok('R2 let go: ready never reads true while the draw unit is there', q.readyWithDraw === 0, info.letGo);
  ok(`R2 let go: ready reads true once the jobs have drawn, the wait moving (no ${STALL_MS} ms without progress), no draw unit left`,
    !!q.readyAt && !!inv && !inv.draw, info.letGo);
  await ev('(window.__rdq.on = false, 1)');
}
// ---- R3 ----
{
  const linked = await open('l');
  const before = await ev('({ ...window.__rdq.last })');
  await ev('(window.__rdq.on = false, window.__rdLose = GLR.gl.getExtension("WEBGL_lose_context"), __rdLose.loseContext(), 1)');
  const lost = await settled({ max: 10000, only: true, until: '!GLR.ok' });
  await ev('(__rdLose.restoreContext(), 1)');
  const back = await settled({ max: 30000, only: true, until: 'GLR.ok' });
  await ev('(__cmwSteps({ holdJobs: null }), __cmwSteps({ prestartInv: 1 }), 1)');
  const ready = await settled({ max: READY_MS, only: true, until: '__cmwSteps().ready.ready' });
  const inv = await ev('__cmwSteps().ready.parts.inverse');
  info.contextLoss = { linked, before, lost: lost.ok, back: back.ok, ready: ready.ok, inv };
  ok('R3 context loss: control: the programs linked and the draw unit there before the loss',
    linked && !!before && before.draw === 1, info.contextLoss);
  ok('R3 context loss: lost and restored with a program cold, ready reads true once the first draws are let go',
    lost.ok && back.ok && ready.ok && !!inv && !inv.draw, info.contextLoss);
}
const errs = (x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error')
  && !/Failed to load resource|CONTEXT_LOST_WEBGL|context lost/i.test(x.m || '');
const exc = (await logs()).filter(errs);
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
