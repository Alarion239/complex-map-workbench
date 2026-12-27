// The scope not shown is readied only once the page's first glide has landed (#4115). Once ready has come, the idle queue
// readies the glides of the scope not shown (svInvWarmNext's scope jobs): each draws its glide's frame once into a frame
// no pane shows, and that frame's first draw of a program builds its pipeline, 0.5-0.8 s of the GPU process on lavapipe.
// A press made then waited for it before its first moving frame (input and frames alike; up to 1.9 s with the frame's
// raster). The jobs now wait (19-steps-warm.js's svScopeHeld) until the first arrival at another plane (svScopeLand).
// The scene: steps_opacity's (two discs, z^3), Inside regions, the plane, the pointer over Play from rest. A recorder logs
// the scope jobs left (queued or held, __cmwSteps().scopeHeld) whenever their count changes, every 20 ms and every
// animation frame, and the frames the thread moved in:
// - control: at ready, scope jobs are left to run, and once the glide has landed they have all run within RELEASE_MS;
// - from the first frame at ready to the glide's landing (its moving frames among them) no scope job runs (their count
//   never falls), Play pressed AFTER_READY_MS after ready (a real press, Input.dispatchMouseEvent);
// - timing (in ci/browser_suites.js' TIMING: reported, not gated): that press reaches its handler within BAR_MS, its first
//   moving frame's copy to the pane (GLR.blit) takes at most BAR_MS, and the thread has moved within MOVED_MS of the
//   handler; read on llvmpipe or a renderer name that cannot be read, with the 1-minute load under LOAD_MAX, else in noCheck;
// - timing: a switch to Everywhere made before any Play (a real click on the scope control, AFTER_READY_MS after ready)
//   reaches its handler within SWITCH_MS, and its first frame in the new scope is drawn within SWITCH_MS of it;
// - must-fail: with the scope jobs run at once (__cmwSteps({ scopeWait: false }), a test hook's), a scope job runs between
//   ready and the landing.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, noCheck, info}.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const READY_MS = 240000;     // the longest the page takes to rest at ready (a cold shader cache on lavapipe)
const AFTER_READY_MS = 3000; // the press's (and the switch's) rest after ready: the scope jobs ran 0.5-3 s after it
const RELEASE_MS = 30000;    // the longest the held scope jobs take to run once the glide has landed
// (steps_glide_warm's FIRST_MS, read from that suite, a warm page's first glide frame: the press's first copy took 59-99 ms here)
const BAR_MS = +(/const FIRST_MS = (\d+);/.exec(fs.readFileSync(DIR + '/../steps_glide_warm_cmd.js', 'utf8')) || [0, NaN])[1];
if (!(BAR_MS > 0)) throw new Error("steps_glide_warm_cmd.js's FIRST_MS was not found");
const MOVED_MS = 300;        // the handler to the first moved frame: 94-221 ms with no scope job's GPU work ahead
const SWITCH_MS = 1000;      // a scope switch's input hold and first frame (#4115's stop line)
const os = process.mainModule.require('os'), BUSY = process.mainModule.require(path.join(DIR, '..', '..', 'ci', 'perf_busy.js'));
const LOAD_MAX = BUSY.defaultLoadMax(os.cpus().length);
const ST = { v5: true, v6: true, shapes: [{ id: 's2', kind: 'disc', c: [0, 0], r: 1, ci: 0, visible: true }, { id: 's3', kind: 'disc', c: [1.4, 0], r: 0.3, ci: 1, visible: true }],
  steps: [{ type: 'pown', params: { n: 3 }, on: true }], srcView: { cx: 0, cy: 0, s: 80 } };
// (the recorder: window.__sw = { n: [[ms, scope jobs left]] on each change, ready, moved, landed: the first frame at ready,
// the first with the thread moved and the first back at rest on plane 1 after it; press, ts: the first pointerdown's handler
// time and time stamp; blits: [ms after the press, ms] of each GLR.blit call from it; scopeAt: the first look in Everywhere })
const RECORDER = `(() => {
  const R = window.__sw = { n: [], ready: null, moved: null, landed: null, press: null, ts: null, blits: [], scopeAt: null };
  addEventListener('pointerdown', (e) => { if (R.press == null) { R.press = performance.now(); R.ts = e.timeStamp; } }, { capture: true });
  const look = () => {
    if (typeof __cmwSteps !== 'function' || typeof __cmwSvFixed !== 'function') return;
    try {
      const s = __cmwSteps(), now = performance.now(), n = s.invJobs.filter((j) => j.scope).length + (s.scopeHeld || []).length;
      if (!R.n.length || R.n[R.n.length - 1][1] !== n) R.n.push([Math.round(now), n]);
      if (R.ready == null && __cmwSvFixed() && s.ready && s.ready.ready && !s.moving) R.ready = now;
      if (R.ready != null && R.moved == null && __cmwSvX() > 0.001) R.moved = now;
      if (R.moved != null && R.landed == null && s.stage === 1 && !s.moving) R.landed = now;
      if (R.press != null && R.scopeAt == null && s.scope === 'all') R.scopeAt = now;
    } catch (e) { /* (before the steps view's state exists) */ }
  };
  setInterval(look, 20);
  const raf = () => { look(); requestAnimationFrame(raf); };
  requestAnimationFrame(raf);
  R.hook = () => {
    if (R.hooked || !window.GLR || !GLR.blit) return !!R.hooked;
    const b = GLR.blit;
    GLR.blit = function () { const a = performance.now(); try { return b.apply(this, arguments); } finally { if (R.press != null) R.blits.push([Math.round(a - R.press), Math.round(performance.now() - a)]); } };
    return (R.hooked = true);
  };
})()`;
await send('Page.addScriptToEvaluateOnNewDocument', { source: RECORDER });
await view(1200, 800, false, false);
// (a real press at x, y, stamped with its send time)
const press = async (x, y) => {
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1, timestamp: Date.now() / 1000 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1, timestamp: Date.now() / 1000 });
};
// (a page with the scene at rest AFTER_READY_MS past ready, the pointer over sel; o: __cmwSteps' switches -> sel's centre)
const openAtRest = async (o, sel) => {
  const ns = 'svsw' + Date.now();
  await seed(ns, ST);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 60000, panes: false, until: `typeof __cmwSteps === 'function' && !!window.__sw && __sw.hook() && !!document.querySelector('.sv-cp') && !!document.querySelector('.sv-play')` });
  await ev(`(document.querySelector('.sv-cp').click(), __cmwSteps(${JSON.stringify(Object.assign({ scope: 'in', surf: 'plane' }, o || {}))}), 1)`);
  const rest = await settled({ max: READY_MS, panes: false, until: '__sw.ready != null' });
  const at = await center(sel);
  if (!rest.ok || !at) return null;
  await move(at[0], at[1]);
  await settled({ max: AFTER_READY_MS + 5000, panes: false, until: `performance.now() - __sw.ready > ${AFTER_READY_MS}` });
  return at;
};
// (Play pressed AFTER_READY_MS after ready; then the landing and the scope jobs' release watched -> the record, its times
// from the first frame at ready)
const playAfterReady = async (o) => {
  const at = await openAtRest(o, '.sv-play');
  if (!at) return { rested: false };
  await press(at[0], at[1]);
  await settled({ max: 30000, panes: false, until: '__sw.landed != null' });
  await settled({ max: RELEASE_MS, panes: false, until: `__sw.landed != null && __sw.n.length && __sw.n[__sw.n.length - 1][1] === 0` });
  return ev(`(() => { const R = __sw, s = __cmwSteps(), rel = (t) => (t == null ? null : Math.round(t - R.ready));
    const at = (t) => { let n = null; for (const [ms, k] of R.n) if (ms <= t) n = k; return n; };
    const ran = R.n.filter(([ms], i) => i > 0 && R.n[i][1] < R.n[i - 1][1] && ms >= R.ready && (R.landed == null || ms <= R.landed)).map(([ms, k]) => [rel(ms), k]);
    return { rested: true, scope: s.scope, press: rel(R.press), moved: rel(R.moved), landed: rel(R.landed), atReady: at(R.ready), left: R.n.length ? R.n[R.n.length - 1][1] : null,
      ran, n: R.n.map(([ms, k]) => [rel(ms), k]), handler: R.press == null ? null : Math.round(R.press - R.ts), toMoved: R.moved == null || R.press == null ? null : Math.round(R.moved - R.press),
      blit: R.blits.length ? R.blits[0][1] : null, blits: R.blits.slice(0, 6) }; })()`);
};
const renderer = async () => String(await ev("(() => { const g = window.GLR && GLR.gl, e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL) || '') : ''; })()"));
const load0 = +os.loadavg()[0].toFixed(2);
const r = info.press = await playAfterReady(null);
const rd = await renderer(), loadAt = [load0, +os.loadavg()[0].toFixed(2)];
const timed = (!rd || /llvmpipe/.test(rd)) && Math.max(...loadAt) < LOAD_MAX;
info.judged = { renderer: rd, load: loadAt, bar: BAR_MS, moved: MOVED_MS };
ok(`control: the page rests at ready with scope jobs left to run (Inside regions), the press lands its glide, and every scope job has run within ${RELEASE_MS} ms of the landing`, r.rested && r.scope === 'in' && r.atReady > 0 && r.landed != null && r.left === 0, r);
ok('no scope job runs from the first frame at ready to the first glide\'s landing (its moving frames among them)', r.rested && r.landed != null && r.ran.length === 0, r);
if (timed) ok(`timing: Play pressed ${AFTER_READY_MS} ms after ready reaches its handler within ${BAR_MS} ms, its first moving frame's copy takes at most ${BAR_MS} ms, and the thread moves within ${MOVED_MS} ms`,
  r.handler != null && r.handler <= BAR_MS && r.blit != null && r.blit <= BAR_MS && r.toMoved != null && r.toMoved <= MOVED_MS, r);
else noCheck.push(`timing: the press after ready: renderer ${rd || '(not read)'}, 1-minute load ${loadAt.join(' then ')}, not judged (info.press)`);
// (a switch to Everywhere before any Play: its handler's delay and its first frame in the new scope)
const sat = await openAtRest(null, '.sv-scope button:not([aria-pressed="true"]), .sv-scope [role="radio"]:not([aria-checked="true"])');
if (!sat) noCheck.push('timing: the scope switch: no scope control or no rest, not judged');
else {
  await press(sat[0], sat[1]);
  // (the switch's frames looked at for SWITCH_MS after it, the latest its first frame may come)
  await settled({ max: 30000, panes: false, until: `__sw.scopeAt != null && performance.now() - __sw.scopeAt > ${SWITCH_MS}` });
  const sw = info.switch = await ev(`(() => { const R = __sw, b = R.scopeAt == null ? null : R.blits.find(([ms]) => ms >= R.scopeAt - R.press);
    return { scope: __cmwSteps().scope, handler: R.press == null ? null : Math.round(R.press - R.ts), toScope: R.scopeAt == null ? null : Math.round(R.scopeAt - R.press), frame: b ? b[0] + b[1] : null, blits: R.blits.slice(0, 6) }; })()`);
  if (timed) ok(`timing: a switch to Everywhere before any Play reaches its handler within ${SWITCH_MS} ms and draws its first frame in the new scope within ${SWITCH_MS} ms`, sw.scope === 'all' && sw.handler != null && sw.handler <= SWITCH_MS && sw.frame != null && sw.frame <= SWITCH_MS, sw);
  else noCheck.push('timing: the scope switch: not judged (renderer or load, info.judged)');
}
const m = info['must-fail: the scope jobs run at once'] = await playAfterReady({ scopeWait: false });
ok('must-fail: with the scope jobs run at once (scopeWait off), a scope job runs between ready and the first glide\'s landing', m.rested && m.ran.length > 0, m);
return { pass: fails.length === 0, fails, noCheck, info };
