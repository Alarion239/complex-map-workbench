// Play's gauge counts the inverse programs' first draws, not their links alone (#4001). On a renderer that builds a
// draw's pipeline at its first use (llvmpipe: about 20 s for the first inverse program on a cold shader cache), a program
// that has linked still has that build ahead of it, and a press at ready would meet it in its first frame. The gauge's
// inverse part (svInvCount) has a draw unit while a counted program has linked and has never been drawn (GLR's
// inverseCold), with no wait for the GPU. The test hooks hold the first draws (holdJobs 'draw': the warm-up's jobs end
// with no frame drawn, and the panes' warm-up of cold programs waits, svDrawHeld). The Mountain King, Everywhere, the
// plane, the thread on plane 0, every animation frame read in the page:
// - R1, held: with the first draws held, the counted programs link (control), and for DRAW_HOLD_MS after they have, ready
//   never reads true, while the draw unit is there (its programs not drawn). A gauge that counts links alone reads ready
//   in that span, with no draw unit.
// - R2, let go: the warm-up queued again (prestartInv, as the next read that is no peek queues it: a press's gate), the
//   jobs draw; from then on ready never reads true while the draw unit is there, and it reads true once the unit has
//   gone, the wait judged by the warm-up queue's progress (wait_kit's warmed(): a job done or a frame's fence resolved
//   within STALL_MS, 300 s in all) and not by a fixed time.
// - R3, context loss: with the first draws held and the programs linked, the context lost and restored: once the GL
//   layer is up again and the first draws let go, ready reads true (the restore forgets every program, and each links
//   and is drawn again).
// - R4, Everywhere pressed at ready (rvC 8010182741): every draw keyed by its program (a recorder installed before the
//   page's scripts), no draw state first drawn from the press until the thread reaches plane 1 but #3724's four
//   carried-mesh states (CROSS_3724: the glide's first frame draws them with the carried meshes, whose first draws that
//   issue's option B warms before ready). Those are returned in noCheck naming #3724; #3724 (B) empties the list. The
//   row's condition is a warm shader cache, which the suite makes: a first pass of the same scene, its warm-up queue run
//   to its end, puts the scene's programs in Mesa's and Chrome's caches, so the measured page's links come fast and a
//   gauge that counts links alone reads ready before the jobs have drawn them (with a cold cache the links are slow
//   enough that the first job's draw falls before the last link, and the base passes too). A bound on the main-thread
//   tasks a press at ready meets (the glide's own pipeline variants, built at the press) is #4021's, not this suite's.
// - R5, pull (the perf scene stages3: regions of later planes pulled back to z, whose bands' staged programs svInvList
//   counts, #3751): once the steps view's idle job has ended with no work left (as ci/glide_ratchet.js waits), Play's
//   glide to the last plane pressed with the gate on. The gate's wait ends within GATE_MS and the glide lands: the draw
//   unit never waits on a program that only a job the gate puts off would draw (the bands' first draws are the layer
//   jobs', svLayerJob), where the wait would never end.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, noCheck, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const VIEW_W = 1440, VIEW_H = 900, LOAD_MS = 30000, READY_MS = 120000;
// (the first draws held after the counted programs have linked: long enough for a gauge that counts links alone to read
// ready many times over, its gate polls every 100 ms)
const DRAW_HOLD_MS = 4000;
// (R2's wait: it ends when the warm-up queue has ended with ready true, and fails when the queue has made no progress for
// STALL_MS: a cold pipeline build on llvmpipe takes about 20 s)
const STALL_MS = 60000;
// (R5: the longest the gate's wait may take once the idle job has ended, and the glide to the last plane after it:
// a gate with nothing left to wait for ends at its next poll, 100 ms)
const GATE_MS = 30000, GLIDE_MS = 120000, IDLE_MS = 600000;
const GP = process.mainModule.require(path.join(DIR, '..', '..', 'tools', 'glide_perf.js'));
const kit = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'wait_kit.js'), 'utf8'))({ settled, ev, sleep, fails });
// (R4: #3724's states, by their programs' fragment source keys (length and hash) on the integration head 32e08a7d8. A
// change to one of those shaders moves its key, and the row then fails on the state it no longer lists: it fails closed,
// and such a red means re-keying CROSS_3724, not a regression)
const CROSS_3724 = ['fs71698#b2c21020', 'fs65226#897181ae', 'fs75000#d866d93d', 'fs867#308545fe'];
await view(VIEW_W, VIEW_H, false);
const base = `http://localhost:${PORT}`;
const up = 'typeof __cmwSteps === "function" && typeof __cmwExample === "function" && typeof GLR === "object" && GLR.ok';
// every animation frame: when the counted programs have all linked (every unit done but the draw unit), each frame
// that reads ready while the draw unit is there, and the frames with the unit there; R2 from its start (q.from): each
// frame that reads ready while the draw unit is there, and the first ready
const WATCH = `(() => {
  const q = window.__rdq = { linked: 0, held: true, heldReady: 0, draws: 0, from: 0, readyWithDraw: 0, readyAt: 0,
    last: null, on: true };
  const t = () => {
    const now = performance.now(), r = __cmwSteps().ready, inv = r.parts && r.parts.inverse;
    const draw = inv ? inv.draw || 0 : 0;
    if (inv && inv.total > 0 && !q.linked && inv.done >= inv.total - (inv.half || 0) - draw) q.linked = now;
    if (q.held) { if (r.ready) q.heldReady++; if (draw) q.draws++; }
    if (q.from) {
      if (r.ready && draw) q.readyWithDraw++;
      if (r.ready && !q.readyAt) q.readyAt = now;
    }
    q.last = inv ? { done: inv.done, total: inv.total, draw, half: inv.half || 0, ready: r.ready } : null;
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
// ---- R4 ----
{
  // (the shader caches made warm for the scene: a first pass, its warm-up queue run to its end)
  await go(`${base}/test.html?ns=svrd4w${Date.now()}&view=steps`);
  await settled({ max: LOAD_MS, until: up });
  await ev(`(__cmwExample(15), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }), 1)`);
  info.cachePass = (await kit.warmed('__cmwSteps().ready.ready', STALL_MS, { only: true, what: 'R4 cache pass' })).ok;
  // (each program's first draw: page time, keyed by its fragment source's length and hash)
  const rec = await send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
    if (!/[?&]rd4=1/.test(location.search)) return;
    const K = window.__rd4 = { first: new Map() }, P = WebGL2RenderingContext.prototype, lab = new WeakMap();
    const label = (gl, p) => {
      if (!p) return 'none';
      let l = lab.get(p);
      if (l) return l;
      let h = 0, n = 0;
      for (const sh of gl.getAttachedShaders(p) || []) {
        const src = gl.getShaderSource(sh) || '';
        if (src.includes('gl_Position')) continue;
        n = src.length;
        for (let i = 0; i < src.length; i++) h = (h * 31 + src.charCodeAt(i)) | 0;
      }
      l = 'fs' + n + '#' + (h >>> 0).toString(16);
      lab.set(p, l);
      return l;
    };
    for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
      const f = P[k];
      P[k] = function () {
        const l = label(this, this.getParameter(this.CURRENT_PROGRAM));
        if (!K.first.has(l)) K.first.set(l, performance.now());
        return f.apply(this, arguments);
      };
    }
  })()` });
  await go(`${base}/test.html?ns=svrd4${Date.now()}&view=steps&rd4=1`);
  await settled({ max: LOAD_MS, until: up });
  await ev(`(__cmwExample(15), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }), 1)`);
  // (the press: the first animation frame that reads ready at rest; then until the thread reaches plane 1)
  await ev(`(() => { const t = () => { const s = __cmwSteps(); if (s.ready.ready && !s.moving && typeof __cmwSvFixed === 'function' && __cmwSvFixed()) { window.__rd4.press = performance.now(); __cmwSteps({ play: true }); return; } requestAnimationFrame(t); }; requestAnimationFrame(t); return 1; })()`);
  const pressed = await settled({ max: READY_MS * 2, only: true, until: '!!window.__rd4.press' });
  const reached = await settled({ max: READY_MS, only: true, panes: false, until: '__cmwSvX() >= 1' });
  const r = await ev(`(() => { const K = window.__rd4, t0 = K.press, t1 = performance.now();
    return { fresh: [...K.first].filter(([, t]) => t >= t0 && t <= t1).map(([k, t]) => [k, Math.round(t - t0)]) }; })()`);
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: rec.identifier });
  const listed = (k) => CROSS_3724.includes(k);
  const other = r.fresh.filter(([k]) => !listed(k));
  info.everywhere = { pressed: pressed.ok, reached: reached.ok, fresh: r.fresh };
  ok('R4 Everywhere: Play pressed at ready reaches plane 1 (control)', pressed.ok && reached.ok, info.everywhere);
  ok("R4 Everywhere, the shader caches warm: no draw state first drawn from the press to plane 1 but #3724's carried-mesh states",
    other.length === 0, info.everywhere);
  const seen = r.fresh.filter(([k]) => listed(k)).map(([k]) => k);
  if (seen.length) noCheck.push(`R4 Everywhere: #3724's carried-mesh states first drawn after the press (${seen.join(', ')}): #3724 (B) warms them before ready and empties CROSS_3724`);
}
// ---- R1, R2 ----
{
  const linked = await open('h');
  const h = await ev('(window.__rdq.held = false, window.__rdq.from = performance.now(), { ...window.__rdq })');
  info.held = { linked, h };
  ok('R1 held: control: the counted inverse programs link while their first draws are held', linked, info.held);
  ok(`R1 held: for ${DRAW_HOLD_MS} ms after they have, ready never reads true, the draw unit there (its programs not drawn)`,
    linked && h.heldReady === 0 && h.draws > 0, info.held);
  await ev('(__cmwSteps({ holdJobs: null }), __cmwSteps({ prestartInv: 1 }), 1)');
  const w = await kit.warmed('__cmwSteps().ready.ready', STALL_MS, { only: true, record: false, what: 'R2 let go' });
  const q = await ev('({ ...window.__rdq })'), inv = await ev('__cmwSteps().ready.parts.inverse');
  info.letGo = { warmed: w.ok ? true : w.why, readyMs: q.readyAt ? Math.round(q.readyAt - q.from) : null,
    readyWithDraw: q.readyWithDraw, last: q.last, inv };
  ok('R2 let go: ready never reads true while the draw unit is there', q.readyWithDraw === 0, info.letGo);
  ok(`R2 let go: ready reads true once the jobs have drawn, the warm-up queue progressing (no ${STALL_MS} ms without `
    + 'a job done), no draw unit left',
    w.ok && !!q.readyAt && !!inv && !inv.draw, info.letGo);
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
// ---- R5 ----
{
  const [, surf, scope] = GP.RUNS.pull, ns = `svrd5${Date.now()}`;
  await go(`${base}/gl-helpers.html`);
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(GP.stateOf('pull')))}); 1`);
  await go(`${base}/test.html?ns=${ns}&view=steps`);
  await settled({ max: LOAD_MS, until: up });
  await ev(`(__cmwSteps({ scope: '${scope}', surf: '${surf}', go: 0, now: true }), 1)`);
  const idle = await settled({ max: IDLE_MS, only: true, panes: false,
    until: '(() => { const i = __cmwSvIdle({ watch: true }); return !i.busy && !i.left; })()' });
  await ev('(window.__rd5 = performance.now(), __cmwSteps({ go: __cmwSteps().planes.length - 1 }), 1)');
  const cleared = await settled({ max: GATE_MS, only: true, panes: false, until: '!__cmwSteps().gating' });
  const landed = cleared.ok && (await settled({ max: GLIDE_MS, only: true, panes: false,
    until: '!__cmwSteps().moving && __cmwSvX() === __cmwSteps().planes.length - 1' })).ok;
  const r = await ev(`(() => { const s = __cmwSteps(), p = __cmwGateParts && __cmwGateParts();
    return { gating: s.gating, x: __cmwSvX(), inverse: p ? p.inverse : s.ready.parts.inverse, ms: Math.round(performance.now() - window.__rd5) }; })()`);
  info.pull = { idle: idle.ok, cleared: cleared.ok, landed, ...r };
  ok('R5 pull: control: the steps view\'s idle job ends before the press', idle.ok, info.pull);
  ok(`R5 pull: Play pressed once the idle job has ended, the gate's wait ends within ${GATE_MS} ms and the glide lands on the last plane`,
    cleared.ok && landed, info.pull);
}
const errs = (x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error')
  && !/Failed to load resource|CONTEXT_LOST_WEBGL|context lost/i.test(x.m || '');
const exc = (await logs()).filter(errs);
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, noCheck, info };
