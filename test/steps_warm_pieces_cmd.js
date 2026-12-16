// The warm-up makes each warm frame in pieces (#3630): a frame's pipeline variants are recorded with nothing drawn
// (GLR.warmRecord) and made one at a time, each behind its own fence (GLR.warmReplay), before the frame is drawn whole. A
// renderer that builds a pipeline at its first draw in a state (llvmpipe: 2-7 s for one of the carried colour's inverse
// programs with a cold shader cache) then holds whatever is queued behind it on the GPU for one variant at most, not for
// a frame's whole batch. Before the gauge reads ready a warm frame is drawn whole (a press waits behind the gate then
// whatever the GPU runs, and a batch builds its pipelines together). On EXAMPLES, in the steps view, Everywhere, on the
// plane, the thread on plane 0, on a page just opened, from the gauge's first ready until the warm-up's end
// (__cmwSteps().invWarm):
// - every pipeline state drawn outside an animation frame (the warm-up's draws) was first drawn by a replay: no warm
//   frame drawn whole builds a pipeline, the colour-less sheet-key pass (colour mask 0000) and the depth-tested and
//   instanced passes among them. A recorder installed before the page's own scripts (Page.addScriptToEvaluateOnNewDocument,
//   on pages opened with wp=1) keys each draw by its program (its fragment shader's source, hashed), its target (the
//   bound draw framebuffer), the colour write mask, blending with its functions and equations, the depth and stencil tests,
//   and instancing, and tells a replay's draws (GLR.warmReplay, or GLR.warmVariant, the one-variant warm draw it makes,
//   on the stack) and an animation frame's from the others;
// - control: the warm-up replayed some variants, and recorded them (GLR.warmRecord);
// - each replay is made with no variant's warm draw on the GPU (GLR.warmPending false): one compile in flight at a time.
// - then, at rest with the warm-up done, the source view panned by PAN of its width at the same scale (within the window
//   the carried meshes are keyed in, svSrcWin): no job is queued; zoomed to a quarter of its scale (#3671's x1/4): the
//   press's own glide's jobs are queued again (b the next plane, a place u each), and only those, and the warm-up runs to
//   its end again (a frame keyed by the new window, svMeshWarm's).
// - on a page of its own, every warm fence held (GLR.warmFenceTest: stuck, settling unsignalled at FENCE_MS): from the
//   warm-up's first warm draw (a GLR.warmFence, warmVariant or warmReplay call, those drawn into a frame fenced as a whole
//   aside), no second one is submitted, and the gauge does not read ready, for HELD_MS; once the fence has settled at its
//   cap, the cap is counted (GLR.warmStats().capped) and a warm draw goes on. The warm-up's own fences go through the warm
//   fence, whose cap is the only way one settles unsignalled.
// info keeps each recording's ms and the keys first drawn by a whole frame.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const EXAMPLES = ['In the Hall of the Mountain King'];
const DRAIN_MS = 300000, PAN = 0.1, LOOK_MS = 3000, FENCE_MS = 8000, HELD_MS = 7500;
await view(1200, 800, false, false);
const names = exampleNames();
// (the recorder: window.__wp = { keys: Map key -> where it was first drawn ('replay', 'raf' or 'other'), replays: [warm
// fence pending at the call], recs: [ms] })
const RECORDER = `(() => {
  if (!/[?&]wp=1/.test(location.search)) return;
  const R = window.__wp = { keys: new Map(), inRaf: 0, inReplay: 0, replays: [], recs: [], hooked: false };
  const raf = window.requestAnimationFrame;
  window.requestAnimationFrame = function (cb) { return raf.call(window, function (t) { R.inRaf++; try { return cb(t); } finally { R.inRaf--; } }); };
  const P = WebGL2RenderingContext.prototype, labels = new WeakMap(), fbs = new WeakMap();
  let fbn = 0;
  const label = (gl, p) => {
    let l = labels.get(p);
    if (l) return l;
    let h = 0;
    for (const s of gl.getAttachedShaders(p) || []) {
      if (gl.getShaderParameter(s, gl.SHADER_TYPE) !== gl.FRAGMENT_SHADER) continue;
      const src = gl.getShaderSource(s) || '';
      for (let i = 0; i < src.length; i++) h = (h * 31 + src.charCodeAt(i)) | 0;
    }
    l = 'fs' + (h >>> 0).toString(16);
    labels.set(p, l);
    return l;
  };
  const keyOf = (gl, inst) => {
    const p = gl.getParameter(gl.CURRENT_PROGRAM);
    if (!p) return null;
    const fb = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
    let f = 'dfb';
    if (fb) { f = fbs.get(fb); if (!f) { f = 'fb' + (++fbn); fbs.set(fb, f); } }
    const q = (n) => gl.getParameter(n);
    const blend = gl.isEnabled(gl.BLEND) ? [gl.BLEND_SRC_RGB, gl.BLEND_DST_RGB, gl.BLEND_SRC_ALPHA, gl.BLEND_DST_ALPHA, gl.BLEND_EQUATION_RGB, gl.BLEND_EQUATION_ALPHA].map(q).join('/') : 'noblend';
    const depth = gl.isEnabled(gl.DEPTH_TEST) ? 'depth' + q(gl.DEPTH_FUNC) + (q(gl.DEPTH_WRITEMASK) ? 'w' : '') : '';
    const stencil = gl.isEnabled(gl.STENCIL_TEST) ? 'stencil' : '';
    return [label(gl, p), Array.from(q(gl.COLOR_WRITEMASK)).map(Number).join(''), blend, inst ? 'inst' : 'flat', depth, stencil, f].join(' ');
  };
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
    const f = P[k];
    P[k] = function () {
      const key = keyOf(this, /Instanced/.test(k));
      if (key && !R.keys.has(key)) R.keys.set(key, R.inReplay ? 'replay' : R.inRaf ? 'raf' : R.ready ? 'other' : 'before');
      return f.apply(this, arguments);
    };
  }
  // (wrapped once GLR is up: its replays, each with whether a warm draw was on the GPU as it was made, and its recordings' ms)
  R.hook = () => {
    if (R.hooked || !window.GLR || !GLR.warmReplay || !GLR.warmRecord) return R.hooked;
    const rp = GLR.warmReplay, rc = GLR.warmRecord, wv = GLR.warmVariant, wf = GLR.warmFence;
    // (each warm draw submitted with a fence of its own: its time)
    R.subs = [];
    const sub = () => R.subs.push(performance.now());
    if (wf) GLR.warmFence = function () { sub(); return wf.apply(this, arguments); };
    // (the gauge's first ready, looked at every 20 ms)
    const look = () => { try { if (__cmwSteps().ready.ready) { R.ready = true; return; } } catch (e) { /* not up yet */ } setTimeout(look, 20); };
    look();
    GLR.warmVariant = function (p, st) { if (!(st && st.fence === false)) sub(); R.inReplay++; try { return wv.apply(this, arguments); } finally { R.inReplay--; } };
    GLR.warmReplay = function () { sub(); R.replays.push(!!GLR.warmPending()); R.inReplay++; try { return rp.apply(this, arguments); } finally { R.inReplay--; } };
    GLR.warmRecord = function () { const t = performance.now(); try { return rc.apply(this, arguments); } finally { R.recs.push(Math.round((performance.now() - t) * 10) / 10); } };
    return (R.hooked = true);
  };
})()`;
await send('Page.addScriptToEvaluateOnNewDocument', { source: RECORDER });
for (const name of EXAMPLES) {
  const ex = names.indexOf(name);
  ok(`${name}: the example is found`, ex >= 0, names.length);
  await go(`http://localhost:${PORT}/test.html?view=steps&wp=1&ns=wpieces${Date.now()}`);
  await settled({ max: 30000, until: 'typeof __cmwExample === "function" && typeof __cmwSteps === "function" && !!window.GLR && !!window.__wp && __wp.hook()' });
  await ev(`__cmwExample(${ex}); 1`);
  await adopted();
  await ev(`__cmwSteps(${JSON.stringify({ scope: 'all', surf: 'plane', go: 0, now: true })}); 1`);
  const drain = await settled({ max: DRAIN_MS, only: true, until: '__cmwSvFixed() && __cmwSteps().ready.ready && __cmwSteps().invWarm && !GLR.warmPending()' });
  const r = info[name] = await ev(`(() => { const w = __wp, by = (v) => [...w.keys].filter(([, x]) => x === v).map(([k]) => k);
    return { replayed: by('replay').length, whole: by('other'), recs: w.recs, busyReplays: w.replays.filter(Boolean).length, replays: w.replays.length }; })()`);
  r.drained = drain.ok;
  ok(`${name}: the warm-up runs to its end, recording and replaying variants (control)`, drain.ok && r.replayed > 0 && r.recs.length > 0, r);
  ok(`${name}: every pipeline state the warm-up draws was first drawn by a replay (no warm frame drawn whole builds one)`, r.whole.length === 0, r);
  ok(`${name}: each replay is made with no warm draw on the GPU`, r.busyReplays === 0, r);
  // ---- a change of the source view at rest: a pan within the window, then a zoom to a quarter ----
  // (in the page: the queue's generation, and every job list seen while LOOK_MS pass, looked at every 5 ms)
  const watch = (set) => ev(`(() => {
    const v = __cmwClipWin().srcView, w = window.__wpq = { gen: __cmwSteps().invGens.gen, seen: [], done: false };
    __cmwSet('srcView', ${set});
    const t0 = performance.now();
    const look = () => {
      const j = __cmwSteps().invJobs.map((q) => [q.b, q.u, q.scope ? 'scope' : q.layer ? 'layer' : q.u == null ? 'rest' : '']);
      if (j.length && !w.seen.some((x) => JSON.stringify(x) === JSON.stringify(j))) w.seen.push(j);
      if (performance.now() - t0 < ${LOOK_MS}) setTimeout(look, 5); else { w.gens = __cmwSteps().invGens.gen - w.gen; w.done = true; }
    };
    look();
    return v;
  })()`);
  const v0 = await watch(`Object.assign({}, __cmwClipWin().srcView, { cx: __cmwClipWin().srcView.cx + ${PAN} * __cmwClipWin().pane[0] / __cmwClipWin().srcView.s })`);
  await settled({ max: LOOK_MS + 5000, only: true, until: 'window.__wpq.done' });
  const pan = info[name + ' pan'] = await ev('window.__wpq');
  ok(`${name}: a pan within the window at rest queues no warm-up job`, pan.gens === 0 && pan.seen.length === 0, pan);
  await watch(`Object.assign({}, __cmwClipWin().srcView, { s: __cmwClipWin().srcView.s / 4 })`);
  await settled({ max: LOOK_MS + 5000, only: true, until: 'window.__wpq.done' });
  const zoom = info[name + ' zoom'] = await ev('window.__wpq');
  zoom.v0 = v0;
  const first = zoom.seen[0] || [];
  ok(`${name}: a zoom to a quarter at rest queues the press's own glide's jobs again, and only those`, zoom.gens >= 1 && first.length > 0 && first.every(([b, u, k]) => b === 1 && u != null && k === ''), zoom);
  const again = await settled({ max: DRAIN_MS, only: true, until: '__cmwSteps().invWarm && !GLR.warmPending()' });
  ok(`${name}: after the zoom, the warm-up runs to its end again`, again.ok, again);
}
// ---- every warm fence held: one warm draw at a time, ready held, the cap counted ----
{
  const name = EXAMPLES[0], ex = names.indexOf(name);
  await go(`http://localhost:${PORT}/test.html?view=steps&wp=1&ns=wpheld${Date.now()}`);
  await settled({ max: 30000, until: 'typeof __cmwExample === "function" && typeof __cmwSteps === "function" && !!window.GLR && !!window.__wp && __wp.hook()' });
  await ev(`(GLR.warmFenceTest({ stuck: true, cap: ${FENCE_MS} }), __cmwExample(${ex}), 1)`);
  await adopted();
  await ev(`__cmwSteps(${JSON.stringify({ scope: 'all', surf: 'plane', go: 0, now: true })}); 1`);
  const first = await settled({ max: DRAIN_MS, only: true, until: '__wp.subs.length > 0' });
  await settled({ max: HELD_MS + 5000, only: true, until: `performance.now() - __wp.subs[0] > ${HELD_MS}` });
  const h = info['held'] = await ev(`(() => { const t1 = __wp.subs[0]; return { first: Math.round(t1), more: __wp.subs.slice(1).filter((t) => t < t1 + ${HELD_MS}).map((t) => Math.round(t - t1)), ready: __cmwSteps().ready.ready, capped: GLR.warmStats().capped }; })()`);
  ok(`every warm fence held: control: a warm draw is submitted`, first.ok, h);
  ok(`every warm fence held: no second warm draw is submitted within ${HELD_MS} ms of the first`, h.more.length === 0, h);
  ok(`every warm fence held: the gauge does not read ready within ${HELD_MS} ms of the first warm draw`, h.ready === false, h);
  const after = await settled({ max: FENCE_MS * 3, only: true, until: `GLR.warmStats().capped > 0 && __wp.subs.length > 1` });
  h.after = await ev('({ capped: GLR.warmStats().capped, subs: __wp.subs.length })');
  ok(`every warm fence held: the fence settles at its cap, counted (capped), and a warm draw goes on`, after.ok, h);
  await ev('(GLR.warmFenceTest({}), 1)');
}
return { pass: fails.length === 0, fails, info };
