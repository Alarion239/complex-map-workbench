// A Play pressed while the warm-up readies the scope not shown (#4115). Once ready has come, the idle queue still readies
// the glides of the scope not shown (svInvWarmNext's scope jobs): each draws its glide's frame once, into a frame no pane
// shows, and fences it (GLR.gpuDone). That frame's first draw of a program builds its pipeline, and on lavapipe the
// whole frame's raster at the pane's size came after it: 0.5-2.8 s of the GPU process, behind which a press's first
// moving frame waited (its copy to the pane, GLR.blit's drawImage) and the press's input itself was held. The jobs now
// draw that frame into one device pixel (19-steps-warm.js's svWarmDot), the same pipeline at a pixel's raster.
// The scene: steps_opacity's (two discs, z^3), Inside regions, the plane. The page rests at ready, the pointer over Play,
// and the press, a real one through the browser's input (Input.dispatchMouseEvent), is made the moment a scope job's
// fence is in flight with no other job ahead of it (__cmwSteps().invFlushing, its queue the scope jobs left, at most one):
// - control: the press lands in that window, and the thread moves after it;
// - timing (in ci/browser_suites.js' TIMING: reported, not gated): the press's input reaches its handler within BAR_MS
//   (pointerdown's timeStamp to the handler), and the first moving frame's copy to the pane (GLR.blit) takes at most
//   BAR_MS; read on llvmpipe or a renderer name that cannot be read, with the 1-minute load under LOAD_MAX, else in noCheck;
// - must-fail: with the scope jobs drawing their whole frame (__cmwSteps({ warmScopeDot: false }), a test hook's), the
//   same press is over BAR_MS in one of the two.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, noCheck, info}.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const READY_MS = 240000;   // the longest the page takes to rest at ready (a cold shader cache on lavapipe)
const WIN_MS = 60000;      // the longest the page is watched for the scope jobs' window once at rest
const AFTER_MS = 1500;     // how long the glide is watched after the press
// (steps_glide_warm's FIRST_MS: a warm page's first glide frame; the warm press's first copy here took 87-138 ms, and
// 0.5-2.8 s with the scope jobs' whole frames)
const BAR_MS = 150;
const os = process.mainModule.require('os'), BUSY = process.mainModule.require(path.join(DIR, '..', '..', 'ci', 'perf_busy.js'));
const LOAD_MAX = BUSY.defaultLoadMax(os.cpus().length);
const ST = { v5: true, v6: true, shapes: [{ id: 's2', kind: 'disc', c: [0, 0], r: 1, ci: 0, visible: true }, { id: 's3', kind: 'disc', c: [1.4, 0], r: 0.3, ci: 1, visible: true }],
  steps: [{ type: 'pown', params: { n: 3 }, on: true }], srcView: { cx: 0, cy: 0, s: 80 } };
// (the recorder: window.__sw = { press, ts: the pointerdown's handler time and time stamp, blits: [at, ms] of each GLR.blit
// call from the press on })
const RECORDER = `(() => {
  const R = window.__sw = { press: null, ts: null, blits: [] };
  addEventListener('pointerdown', (e) => { if (R.press == null) { R.press = performance.now(); R.ts = e.timeStamp; } }, { capture: true });
  R.hook = () => {
    if (R.hooked || !window.GLR || !GLR.blit) return !!R.hooked;
    const b = GLR.blit;
    GLR.blit = function () { const a = performance.now(); try { return b.apply(this, arguments); } finally { if (R.press != null) R.blits.push([Math.round(a - R.press), Math.round(performance.now() - a)]); } };
    return (R.hooked = true);
  };
})()`;
await send('Page.addScriptToEvaluateOnNewDocument', { source: RECORDER });
await view(1200, 800, false, false);
const REST = `(() => { const s = __cmwSteps(); return __cmwSvFixed() && s.ready && s.ready.ready && !s.moving; })()`;
const WINDOW = `(() => { const s = __cmwSteps(), q = s.invJobs; return s.invFlushing && q.length <= 1 && q.every((j) => j.scope && j.u != null); })()`;
// (a page with the scene, o: __cmwSteps' switches; Play pressed in the scope jobs' window -> the record)
const pressInWindow = async (o) => {
  const ns = 'svsw' + Date.now();
  await seed(ns, ST);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 60000, panes: false, until: `typeof __cmwSteps === 'function' && !!window.__sw && __sw.hook() && !!document.querySelector('.sv-cp') && !!document.querySelector('.sv-play')` });
  await ev(`(document.querySelector('.sv-cp').click(), __cmwSteps(${JSON.stringify(Object.assign({ scope: 'in', surf: 'plane' }, o || {}))}), 1)`);
  const rest = await settled({ max: READY_MS, panes: false, until: REST });
  const at = await center('.sv-play');
  if (!rest.ok || !at) return { rested: rest.ok, at };
  await move(at[0], at[1]);
  const t0 = Date.now();
  let win = false;
  while (!win && Date.now() - t0 < WIN_MS) win = (await ev(WINDOW)) === true;
  if (!win) return { rested: true, win: false };
  const sent = Date.now();
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: at[0], y: at[1], button: 'left', buttons: 1, clickCount: 1, timestamp: sent / 1000 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: at[0], y: at[1], button: 'left', buttons: 0, clickCount: 1, timestamp: Date.now() / 1000 });
  await settled({ max: 20000, panes: false, until: `__sw.press != null && performance.now() - __sw.press > ${AFTER_MS}` });
  return ev(`(() => { const R = __sw, s = __cmwSteps();
    return { rested: true, win: true, scope: s.scope, moved: __cmwSvX() > 0.001 || s.stage !== 0, handler: R.press == null ? null : Math.round(R.press - R.ts),
      blit: R.blits.length ? R.blits[0][1] : null, blits: R.blits.slice(0, 8) }; })()`);
};
const renderer = async () => String(await ev("(() => { const g = window.GLR && GLR.gl, e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL) || '') : ''; })()"));
const within = (r) => r.handler != null && r.blit != null && r.handler <= BAR_MS && r.blit <= BAR_MS;
const load0 = +os.loadavg()[0].toFixed(2);
const r = info.press = await pressInWindow(null);
const rd = await renderer(), loadAt = [load0, +os.loadavg()[0].toFixed(2)];
info.judged = { renderer: rd, load: loadAt, bar: BAR_MS };
const timed = (!rd || /llvmpipe/.test(rd)) && Math.max(...loadAt) < LOAD_MAX;
if (!r.win) noCheck.push(`the scope jobs' window was not seen (rested ${r.rested}): nothing judged (info.press)`);
else {
  ok('control: Play is pressed while a scope job\'s fence is in flight (Inside regions), and the thread moves after it', r.scope === 'in' && r.moved, r);
  if (timed) ok(`timing: a press in the scope jobs' window reaches its handler within ${BAR_MS} ms and the first moving frame's copy takes at most ${BAR_MS} ms`, within(r), r);
  else noCheck.push(`timing: the press in the scope jobs' window: renderer ${rd || '(not read)'}, 1-minute load ${loadAt.join(' then ')}, not judged (info.press)`);
}
const m = info['must-fail: the scope jobs draw their whole frame'] = await pressInWindow({ warmScopeDot: false });
if (!m.win) noCheck.push('must-fail: the scope jobs\' window was not seen with their whole frames: nothing judged');
else if (timed) ok(`must-fail: with the scope jobs drawing their whole frame, the press in their window is over ${BAR_MS} ms in its handler or its first copy`, m.moved && !within(m), m);
return { pass: fails.length === 0, fails, noCheck, info };
