// The steps view's warm-up at rest draws the panes again for none of its programs' links (#3630): its jobs ask for their
// programs as no pane's (svInvOff), since no frame shown draws them. A link that tells the app (GLR.onReady with main) has
// it draw both panes again, and on a renderer that builds a pipeline at its first draw that frame's copy to its pane
// waits on the GPU for the job's draw ahead of it (2-3 s on lavapipe with a cold shader cache), with a press behind it.
// On each of EXAMPLES, in the steps view, Everywhere, on the plane, the thread on plane 0, on a page just opened:
// - the plane rests (the fix-up landed, the gauge ready, not moving), and its warm-up's jobs run to their end
//   (__cmwSteps().invWarm), within READY_MS and DRAIN_MS (control), having asked for programs (GLR.inverseWarmup with
//   start, which only the warm-up's jobs call: control);
// - every such ask is for programs no pane shows (each state's offView);
// - from the warm-up's first ask to its end, GLR.onReady is never called with main, and no left frame is asked for from
//   it (a frame callback asked for with onReady on the stack); info keeps each call's ms after the first ask, and the
//   jobs queued at the rest event;
// - a press of Play at rest, a real click, the pointer over Play since before the rest event: its pointerdown's handler
//   runs within HANDLER_MS of the input's timeStamp (the main thread free at rest), and no script that ran between the
//   rest event and that handler (the scripts of the long animation frames, PerformanceObserver 'long-animation-frame')
//   took LONG_MS or more; info keeps those scripts with their entry points, and the input to the first moving frame.
// - where links do not run in the background (GLR.parallelCompile false), each inverse program's link status
//   (getProgramParameter LINK_STATUS from finishInv) is read only once a fence issued after its link (fenceSync, after
//   linkProgram) has been seen signalled (getSyncParameter SIGNALED), so the read does not hold the main thread for the
//   link; from the page's start until the warm-up's end, with at least one such read (control); a program the warm-up
//   asks for by name (GLR.warmProg: svGlideExtra's), linked under such a fence (window.__cmwLinkFences, control), has its
//   status read by no warm ask (invUp's read took 1.2-2.4 s in an idle step on lavapipe; #3630); and the scissor box is never
//   read from GL (getParameter SCISSOR_BOX), whose answer waits for whatever the GPU runs then (scissorBox's, set at the
//   context's init). A recorder installed
//   before the page's own scripts (Page.addScriptToEvaluateOnNewDocument, on pages opened with lk=1) numbers each
//   linkProgram, fenceSync and signalled fence in order. info keeps each read's wait.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const EXAMPLES = ['In the Hall of the Mountain King'];
const READY_MS = 120000, DRAIN_MS = 240000, MOVED_MS = 120000, HANDLER_MS = 100, LONG_MS = 100;
await view(1200, 800, false, false);
const names = exampleNames();
// (the recorder: window.__lk = { reads: [{ ok, ms }] }, ok: a fence issued after the program's link was seen signalled
// before the read)
const RECORDER = `(() => {
  if (!/[?&]lk=1/.test(location.search)) return;
  const R = window.__lk = { reads: [], warm: [], scissor: [] }, P = WebGL2RenderingContext.prototype;
  const linkAt = new WeakMap(), fenceAt = new WeakMap();
  let seq = 0, signalled = 0;
  const link = P.linkProgram, fence = P.fenceSync, sync = P.getSyncParameter, param = P.getProgramParameter, get = P.getParameter;
  P.getParameter = function (pname) {
    if (pname === this.SCISSOR_BOX) R.scissor.push((new Error().stack || '').split(String.fromCharCode(10)).slice(2, 5).map((x) => x.trim().slice(3).split(' ')[0]).join('<'));
    return get.apply(this, arguments);
  };
  P.linkProgram = function (p) { linkAt.set(p, ++seq); return link.apply(this, arguments); };
  P.fenceSync = function () { const f = fence.apply(this, arguments); if (f) fenceAt.set(f, ++seq); return f; };
  P.getSyncParameter = function (f, pname) {
    const v = sync.apply(this, arguments);
    if (pname === this.SYNC_STATUS && v === this.SIGNALED && fenceAt.has(f)) signalled = Math.max(signalled, fenceAt.get(f));
    return v;
  };
  P.getProgramParameter = function (p, pname) {
    const at = pname === this.LINK_STATUS ? new Error().stack || '' : '';
    const inv = at.includes('finishInv'), warm = at.includes('warmProg');
    if (!inv && !warm) return param.apply(this, arguments);
    const t = performance.now(), v = param.apply(this, arguments);
    (warm ? R.warm : R.reads).push({ ok: signalled > (linkAt.get(p) || 0), ms: Math.round(performance.now() - t) });
    return v;
  };
})()`;
await send('Page.addScriptToEvaluateOnNewDocument', { source: RECORDER });
// (in the page, armed before the rest event: the rest event, as a poll on a timer sees it (no animation frame asked for);
// GLR.onReady's calls with main from it to the warm-up's end, and the left frames asked for from them; the long animation
// frames; the first pointerdown's timeStamp and handler time, and the first moving frame after it)
const WATCH = `(() => {
  const w = window.__nr = { asked: null, asks: 0, shown: 0, rest: null, drain: null, jobs: null, ready: [], frames: [], loaf: [], ts: null, t0: null, t1: null };
  const between = () => w.asked !== null && w.drain === null;
  const warm = GLR.inverseWarmup;
  GLR.inverseWarmup = function (sts, opt) {
    if (opt && opt.start && w.drain === null) {
      if (w.asked === null) w.asked = performance.now();
      w.asks++;
      if (sts.some((x) => !x.offView)) w.shown++;
    }
    return warm.apply(this, arguments);
  };
  const on = GLR.onReady;
  GLR.onReady = function (o) {
    if (between() && (!o || o.main)) w.ready.push(Math.round(performance.now() - w.asked));
    return on.apply(this, arguments);
  };
  const raf = window.requestAnimationFrame;
  window.requestAnimationFrame = function (f) {
    if (between() && f && f.name === 'frame' && (new Error().stack || '').includes('onReady')) w.frames.push(Math.round(performance.now() - w.asked));
    return raf.call(window, f);
  };
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) {
        for (const x of e.scripts) w.loaf.push({ start: x.startTime, ms: Math.round(x.duration), invoker: x.invoker, fn: x.sourceFunctionName, at: x.sourceCharPosition });
      }
    }).observe({ type: 'long-animation-frame' });
  } catch (e) { w.loaf = null; }
  const look = () => {
    const s = __cmwSteps();
    if (w.rest === null && __cmwSvFixed() && s.ready.ready && !s.moving) { w.rest = performance.now(); w.jobs = s.invJobs.map((q) => [q.b, q.u]); }
    if (w.rest !== null && s.invWarm) { w.drain = Math.round(performance.now() - w.rest); return; }
    setTimeout(look, 5);
  };
  look();
  addEventListener('pointerdown', (e) => {
    if (w.t0 !== null) return;
    w.t0 = performance.now();
    w.ts = e.timeStamp;
    const moved = () => {
      const s = __cmwSteps();
      if (s.x > 0.001 && !s.gating) { w.t1 = performance.now(); return; }
      if (performance.now() - w.t0 < ${MOVED_MS}) raf.call(window, moved);
    };
    raf.call(window, moved);
  }, { capture: true });
  return 1;
})()`;
// example name on a page just opened in the steps view, Everywhere, on the plane surface, the thread on plane 0
const open = async (name, tag, lk = false) => {
  const ex = names.indexOf(name);
  ok(`${name}: the example is found`, ex >= 0, names.length);
  await go(`http://localhost:${PORT}/test.html?view=steps&ns=${tag}${Date.now()}${lk ? '&lk=1' : ''}`);
  await settled({ max: 30000, until: 'typeof __cmwExample === "function" && typeof __cmwSteps === "function" && !!window.GLR' });
  await ev(`__cmwExample(${ex}); 1`);
  await adopted();
  await ev(`__cmwSteps(${JSON.stringify({ scope: 'all', surf: 'plane', go: 0, now: true })}); 1`);
  await ev(WATCH);
};
for (const name of EXAMPLES) {
  // ---- at rest, with no input: the warm-up's links ask for no frame; each inverse link's status read after a fence ----
  await open(name, 'norest', true);
  const rest = await settled({ max: READY_MS, only: true, until: 'window.__nr.rest !== null' });
  const drain = await settled({ max: DRAIN_MS, only: true, until: 'window.__nr.drain !== null' });
  const w = await ev('(() => { const w = window.__nr; return { asks: w.asks, shown: w.shown, drain: w.drain, jobs: w.jobs, ready: w.ready, frames: w.frames }; })()');
  const r = info[name] = Object.assign({ rest: rest.ok, drained: drain.ok }, w);
  ok(`${name}: the plane rests and its warm-up runs to its end, having asked for programs (control)`, rest.ok && drain.ok && w.asks > 0, r);
  ok(`${name}: each of the warm-up's asks is for programs no pane shows`, w.shown === 0, r);
  ok(`${name}: from the warm-up's first ask to its end, GLR.onReady is never called with main`, w.ready.length === 0, r);
  ok(`${name}: from the warm-up's first ask to its end, no left frame is asked for from GLR.onReady`, w.frames.length === 0, r);
  const sc = info[name + ' scissor'] = await ev('window.__lk.scissor');
  ok(`${name}: from the page's start to the warm-up's end, the scissor box is never read from GL`, sc.length === 0, sc);
  if (!(await ev('GLR.parallelCompile'))) {
    const lk = info[name + ' links'] = await ev('window.__lk.reads');
    ok(`${name}: an inverse program's link status is read (control)`, lk.length > 0, lk);
    ok(`${name}: with no background links, each inverse program's link status is read only once a fence after its link has signalled`, lk.every((x) => x.ok), lk);
    const named = info[name + ' warm links'] = await ev('({ reads: window.__lk.warm, fenced: (window.__cmwLinkFences || []).filter((x) => /[|]static$/.test(x[2])).map((x) => x[2]) })');
    ok(`${name}: a program the warm-up asks for by name (GLR.warmProg) is linked under a fence (control)`, named.fenced.length > 0, named);
    ok(`${name}: with no background links, the warm-up's asks by name read no link status (its fence's settling does)`, named.reads.length === 0, named);
  } else info[name + ' links'] = 'links run in the background: no row';
  // ---- a press of Play at the rest event: the main thread free ----
  await open(name, 'nopress');
  const at = await center('.sv-play');
  ok(`${name}: Play is shown (control)`, !!at, at);
  if (!at) continue;
  await move(at[0], at[1]);
  const rest2 = await settled({ max: READY_MS, only: true, poll: 5, until: 'window.__nr.rest !== null' });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: at[0], y: at[1], button: 'left', buttons: 1, clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: at[0], y: at[1], button: 'left', buttons: 0, clickCount: 1 });
  const moved = await settled({ max: MOVED_MS, only: true, until: 'window.__nr.t1 !== null' });
  const p = info[name + ' press'] = await ev(`(() => {
    const w = window.__nr, rd = (a, b) => (a == null || b == null ? null : Math.round(b - a));
    const long = w.loaf && w.t0 !== null ? w.loaf.filter((e) => e.start + e.ms <= w.t0 && e.start + e.ms > w.rest).map((e) => Object.assign({}, e, { start: rd(w.rest, e.start) })) : null;
    return { restToInput: rd(w.rest, w.ts), inputToHandler: rd(w.ts, w.t0), inputToMoved: rd(w.ts, w.t1), void: w.ts !== null && w.t0 !== null && w.ts > w.t0, long };
  })()`);
  Object.assign(p, { rest: rest2.ok, moved: moved.ok });
  ok(`${name}: pressed at rest, Play's glide moves (control)`, rest2.ok && moved.ok && !p.void && p.long !== null, p);
  ok(`${name}: pressed at rest, the press's handler runs within ${HANDLER_MS} ms of its input`, p.inputToHandler !== null && p.inputToHandler <= HANDLER_MS, p);
  ok(`${name}: no script of ${LONG_MS} ms or more runs between the rest event and the press's handler`, !!p.long && p.long.every((e) => e.ms < LONG_MS), p);
  await ev('__cmwSteps({ play: false }); 1');
}
return { pass: fails.length === 0, fails, info };
