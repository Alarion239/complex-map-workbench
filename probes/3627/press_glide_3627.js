// press_glide_3627.js: stack's tools/probes/press_3630_now.js at 9cf69039 (--at), with additions for #3627 and the combined
// #3682 + #3698 run (scratch, not a suite):
// glide (always): from the press, every animation frame's page time and place (__cmwSvX(), a JS read). Once Play has ended (not
// moving, no play) and 2 s more have passed with no frame that moves: settled = the last frame whose place changed (the
// landing's last stage change), pressToSettled from the input's timeStamp, landings (each frame that arrives on a plane, an
// integer place), and from the first moving frame to settled: frames (their count) and maxGap (the largest rAF-to-rAF gap).
// --keys (not timed): the page also runs ?glprof, and an init script (Page.addScriptToEvaluateOnNewDocument, no page code)
// keys each draw into the default framebuffer by (fragment shader, write mask, blending, instancing, depth, stencil), as
// test/steps_arrive_pipes_cmd.js does: keys = each key first drawn from the first moving frame to settled, [ms from the input,
// key]; links = GLR.profile()'s links started in that window, [ms, name, mode, inv, ms long]. Its draws read GL state, so its
// timed columns are not to be read.
// fv (always): the gauge's first full reading (a 50 ms page poll from the example's set-up) and responsive / tailLong by #3696's
// tools/fv_marks.js (994247e7f: the root's tools/fv_marks.js, else a copy beside this file) over the page's long tasks from the navigation's start (PerformanceObserver
// 'longtask', buffered), tailLong up to the input's timestamp.
// drain (always): after the first motion, the first 50 ms poll that reads Play ended (not moving, no play) and the warm-up's
// queue empty with no fence pending (__cmwSteps().invWarm), capped at 120 s from the press; picToDrain: the longest long task
// that starts from firstPic to drain; pressToDrain: the longest from the input to drain. Page times, ms. No GL call.
// The original's header:
// tools/probes/press_3630_now.js: the #3630 cold press at rest, timed from the input (scratch, not a suite). Run from any checkout:
//   node tools/probes/press_3630_now.js --root WORKTREE --runs N [--flush] [--stacks] [--steps JSON] [--delay MS] [--label NAME] [--example I]
// with the standard lavapipe renderer (Vulkan 1.4.318, mesa-vulkan-drivers 25.2.8) set by:
//   env CHROMIUM_WEBGL_RENDERER= CHROMIUM_WEBGL_RENDERER_FIRST= \
//     VK_DRIVER_FILES=/usr/share/vulkan/icd.d/lvp_icd.json VK_ICD_FILENAMES=/usr/share/vulkan/icd.d/lvp_icd.json \
//     CMW_ANGLE=vulkan GALLIUM_OVERRIDE_CPU_CAPS=avx \
//     CMW_CHROME_ARGS="--no-sandbox --enable-features=Vulkan --use-vulkan=native --disable-vulkan-surface"
// (blank the container's CHROMIUM_WEBGL_RENDERER, or its Chrome wrapper moves the Vulkan loader to SwiftShader or another
// lavapipe; each run's "drawn" field says which drew)
'use strict';
// The Mountain King's cold press at rest, steps view, Everywhere, on the plane (__cmwExample(15)), a real CDP click on .sv-play.
// The pointer rests over Play before the rest event. The page's watcher is armed before the rest event (its capture pointerdown keeps the event's timeStamp, when the input
// reached the page, and its handler's now), and the rest poll itself answers the button's centre, so no page call comes
// between the rest event and the click (a page busy at rest would hold that call, and the click with it). rest = open ->
// fix-up landed (__cmwSvFixed), gauge ready, not moving, as the page saw it (its performance.now() in the same poll).
// --steps JSON: more of __cmwSteps' options in the call that opens the view (a diagnosis: { "warmInv": false }).
// --delay MS: the click that many ms after the rest event (a Node sleep, no page call).
// --at MS: the click at that page time instead (ms after the navigation began, the page's performance.now()), rest or
// not: a press before ready waits behind the Play gate, and that wait counts. Each run also gives firstPic (the left
// pane's first drawn frame) and ready (the gauge ready, the fix-up landed), page times, polled every 20 ms from the
// watcher's arming.
// Every input carries CDP's timestamp, its send time. Per run (page clock, ms): sentToInput (the send to the input's
// timeStamp: near 0 when the stamp holds), restToInput (the rest event to the input's timeStamp), inputToHandler (to the capture handler:
// the main thread's delay), inputToMoved (to the first rAF whose __cmwSvX() > 0.001 and not gating: what a user waits),
// handlerToMoved (the handler-timed measure the first probe reported); void: the event's timeStamp after the handler's
// now (a run the measure cannot read). No page-side GL call: the page is read through its JS-state hooks only.
// --flush: a slim trace from before the rest event (a browser call, not the page's), from which flush = the GPU main
// thread's WebGL CommandBuffer::Flush events between the page's marks cmw-press and cmw-moved (max, sum, n ms).
// long: the page's long animation frames (PerformanceObserver 'long-animation-frame', armed with the watcher) that
// overlap the rest event to the handler, each with its scripts' entry points (invoker, function, source position, ms):
// what held the input. --stacks: the trace (as --flush) also samples the page's JS (V8's CPU profiler, 1 ms), and stacks =
// the samples of the page's process between the page's marks cmw-rest and cmw-press, grouped by their 8 innermost frames,
// the 6 most sampled with their ms, and busy = all such samples' ms (idle and GC samples left out of the groups).
// jobs: the warm-up's queue at the rest event ([b, u, kind]).
// fences: the warm-up's fences from the watcher's arming (the view opened) to the first moving frame (GLR.warmVariant's, GLR.warmReplay's and GLR.gpuDone's
// promises, wrapped from the page): n, the largest one's ms (submit to settle) and kind, their p95, and those settled
// between the rest event and the first moving frame.
// cache: lavapipe's shader-cache files and KB in the run's MESA_SHADER_CACHE_DIR just after the click, at the first moving frame
// and 1 s later. Each run: a fresh Chrome profile (test/regress/perf/cdp.js) and an empty MESA_SHADER_CACHE_DIR.
const fs = require('fs'), path = require('path'), os = require('os');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const ROOT = path.resolve(opt('root', '.')), RUNS = +opt('runs', '4'), DELAY = +opt('delay', '0'), AT = +opt('at', '0');
const KEYS = argv.includes('--keys');
const KEYREC = `(() => { const K = window.__keys = new Map(); let inRaf = 0;
  const raf = window.requestAnimationFrame;
  window.requestAnimationFrame = function (cb) { return raf.call(window, function (t) { inRaf++; try { return cb(t); } finally { inRaf--; } }); };
  const P = WebGL2RenderingContext.prototype, labels = new WeakMap();
  const label = (gl, p) => { if (!p) return 'none'; let l = labels.get(p); if (l) return l; let h = 0, n = 0;
    for (const s of gl.getAttachedShaders(p) || []) { if (gl.getShaderParameter(s, gl.SHADER_TYPE) !== gl.FRAGMENT_SHADER) continue; const src = gl.getShaderSource(s) || ''; n = src.length; for (let i = 0; i < src.length; i++) h = (h * 31 + src.charCodeAt(i)) | 0; }
    l = 'fs' + n + '#' + (h >>> 0).toString(16); labels.set(p, l); return l; };
  const keyOf = (gl, inst) => { if (gl.getParameter(gl.FRAMEBUFFER_BINDING)) return null; const b = gl.isEnabled(gl.BLEND);
    return [label(gl, gl.getParameter(gl.CURRENT_PROGRAM)), Array.from(gl.getParameter(gl.COLOR_WRITEMASK)).map(Number).join(''),
      b ? [gl.BLEND_SRC_RGB, gl.BLEND_DST_RGB, gl.BLEND_SRC_ALPHA, gl.BLEND_DST_ALPHA, gl.BLEND_EQUATION_RGB, gl.BLEND_EQUATION_ALPHA].map((q) => gl.getParameter(q)).join('/') : 'noblend',
      inst ? 'inst' : 'flat', gl.isEnabled(gl.DEPTH_TEST) ? 'depth' : '', gl.isEnabled(gl.STENCIL_TEST) ? 'stencil' : ''].join(' '); };
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) { const f = P[k];
    P[k] = function () { const key = keyOf(this, /Instanced/.test(k)); if (key && !K.has(key)) K.set(key, { t: performance.now(), raf: inRaf > 0 }); return f.apply(this, arguments); }; }
})()`;
const STACKS = argv.includes('--stacks'), FLUSH = STACKS || argv.includes('--flush'), LABEL = opt('label', path.basename(ROOT)), MK = +opt('example', '15');
const STEPS = Object.assign({ scope: 'all', surf: 'plane', go: 0, now: true }, JSON.parse(opt('steps', '{}')));
const FAST_MS = 1500;
const { launch, sleep } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const { serve } = require(path.join(ROOT, 'ci', 'lib.js'));
const { responsiveAt, tailLong } = require(fs.existsSync(path.join(ROOT, 'tools', 'fv_marks.js')) ? path.join(ROOT, 'tools', 'fv_marks.js') : path.join(__dirname, 'fv_marks.js'));
const FV = `(() => { const T = window.__fv = { gauge: null, lt: [] };
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) T.lt.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch (e) {}
  const iv = setInterval(() => { try { if (__cmwSteps().ready.ready) { T.gauge = Math.round(performance.now()); clearInterval(iv); } } catch (e) {} }, 50);
  return 1; })()`;

// (the in-page watcher, armed before the rest event: the input's timeStamp and the handler's now at the first pointerdown,
// then one rAF loop to the first moving frame, JS state only)
const ARM = `(() => { const w = window.__pw = { origin: performance.timeOrigin, firstPic: null, ready: null, ts: null, t0: null, t1: null, rest: null, frames: 0, gating: 0, loaf: [] };
  try {
    new PerformanceObserver((l) => { for (const e of l.getEntries()) w.loaf.push({ start: Math.round(e.startTime), dur: Math.round(e.duration), block: Math.round(e.blockingDuration), render: Math.round(e.renderStart ? e.startTime + e.duration - e.renderStart : 0),
      scripts: e.scripts.map((x) => ({ invoker: x.invoker, fn: x.sourceFunctionName, src: String(x.sourceURL).split('/').pop() + ':' + x.sourceCharPosition, ms: Math.round(x.duration), forced: Math.round(x.forcedStyleAndLayoutDuration) })) }); })
      .observe({ type: 'long-animation-frame', buffered: false });
  } catch (e) { w.loaf = null; }
  w.fences = [];
  const fenced = (k) => { const f = GLR[k]; if (f) GLR[k] = function () { const t = performance.now(), p = f.apply(this, arguments); if (p && p.then) p.then(() => w.fences.push({ k, t, ms: performance.now() - t })); return p; }; };
  fenced('warmVariant'); fenced('warmReplay'); fenced('gpuDone');
  const times = () => { try { const p = window.__cmwPaneStatus && __cmwPaneStatus('L'); if (w.firstPic === null && p && !p.pending) w.firstPic = performance.now(); if (w.ready === null && __cmwSvFixed() && __cmwSteps().ready.ready) w.ready = performance.now(); } catch (e) { /* not up yet */ } if (w.ready === null || w.firstPic === null) setTimeout(times, 20); };
  times();
  const tick = () => { w.frames++; if (__cmwSvX() > 0.001) { if (__cmwSteps().gating) w.gating++; else { w.t1 = performance.now(); performance.mark('cmw-moved'); return; } }
    if (performance.now() - w.t0 < 120000) requestAnimationFrame(tick); };
  w.mv = []; w.mvStop = false;
  const mv = () => { w.mv.push([Math.round(performance.now() * 10) / 10, __cmwSvX()]); if (!w.mvStop && performance.now() - w.t0 < 240000) requestAnimationFrame(mv); };
  addEventListener('pointerdown', (e) => { if (w.t0 === null) { w.t0 = performance.now(); w.ts = e.timeStamp; performance.mark('cmw-press'); requestAnimationFrame(tick); requestAnimationFrame(mv); } }, { capture: true, once: true });
  return 1; })()`;
// (the poll for --at: the page's time reached, the Play button's centre answered)
const AT_POLL = `(() => { if (performance.now() < ${AT}) return null; const e = document.querySelector('.sv-play'); if (!e) return null; window.__pw.rest = performance.now(); performance.mark('cmw-rest'); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`;
// (the rest poll: once at rest, the page's now kept as the rest event and the Play button's centre answered)
const REST = `(() => { try { const s = __cmwSteps(); if (!(__cmwSvFixed() && s.ready && s.ready.ready && !s.moving && s.on)) return null;
  const b = document.querySelector('.sv-play').getBoundingClientRect(); window.__pw.rest = performance.now(); performance.mark('cmw-rest'); window.__pw.jobs = s.invJobs.map((q) => [q.b, q.u, q.mask ? 'mask' : q.layer ? 'layer' : q.half ? 'half' : q.scope ? 'scope' : q.plain ? 'plain' : q.plot ? 'plot' : q.land ? 'land' : '']);
  return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; } catch (e) { return null; } })()`;

async function traceStart(B) {
  const cats = ['gpu', 'toplevel', 'toplevel.flow', 'blink.user_timing', 'devtools.timeline', 'disabled-by-default-devtools.timeline'];
  if (STACKS) cats.push('v8.execute', 'disabled-by-default-v8.cpu_profiler');
  const events = [];
  events.off = B.on((m) => { if (m.method === 'Tracing.dataCollected') for (const e of m.params.value) events.push(e); else if (m.method === 'Tracing.tracingComplete' && events.done) events.done(); });
  await B.browser('Tracing.start', { traceConfig: { recordMode: 'recordContinuously', includedCategories: cats, enableArgumentFilter: false }, transferMode: 'ReportEvents' });
  return events;
}
// the Mesa shader cache's files and KB (lavapipe writes each pipeline it compiles there): { n, kb }
function cacheStat(dir) {
  let n = 0, b = 0;
  const walk = (d) => {
    let es = [];
    try { es = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
    for (const e of es) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else { n++; try { b += fs.statSync(p).size; } catch (x) { /* (a file the driver is writing) */ } }
    }
  };
  if (dir) walk(dir);
  return { n, kb: Math.round(b / 1024) };
}
// the GPU main thread's WebGL flushes between the page's marks cmw-press and cmw-moved: { max, sum, n } in ms
function flushOf(EV) {
  const tn = new Map();
  for (const e of EV) if (e.ph === 'M' && e.name === 'thread_name') tn.set(e.pid + ':' + e.tid, e.args.name);
  const m = {};
  for (const e of EV) if ((e.name === 'cmw-press' || e.name === 'cmw-moved') && !(e.name in m)) m[e.name] = e.ts;
  if (!('cmw-press' in m) || !('cmw-moved' in m)) return null;
  const F = EV.filter((e) => e.ph === 'X' && e.name === 'CommandBuffer::Flush' && tn.get(e.pid + ':' + e.tid) === 'CrGpuMain' && e.ts < m['cmw-moved'] && e.ts + e.dur > m['cmw-press']);
  return { max: Math.round(Math.max(0, ...F.map((e) => e.dur)) / 1000), sum: Math.round(F.reduce((a, e) => a + e.dur, 0) / 1000), n: F.length };
}
// the page process's sampled JS stacks between its marks cmw-rest and cmw-press (V8's CPU profiler in the trace):
// { busy, stacks: [{ ms, stack }] }, busy the ms of every sample there that is not idle, stack its 8 innermost frames
function stacksOf(EV) {
  const m = {};
  for (const e of EV) if ((e.name === 'cmw-rest' || e.name === 'cmw-press') && !(e.name in m)) m[e.name] = e;
  if (!m['cmw-rest'] || !m['cmw-press']) return null;
  const pid = m['cmw-press'].pid, t0 = m['cmw-rest'].ts, t1 = m['cmw-press'].ts;
  const profs = new Map();
  for (const e of EV) {
    if (e.pid !== pid || (e.name !== 'Profile' && e.name !== 'ProfileChunk')) continue;
    const P = profs.get(e.id) || { start: 0, nodes: new Map(), samples: [] };
    profs.set(e.id, P);
    const d = e.args.data || {};
    if (e.name === 'Profile') { P.start = d.startTime; continue; }
    const cp = d.cpuProfile || {};
    for (const n of cp.nodes || []) P.nodes.set(n.id, n);
    const ids = cp.samples || [], dts = d.timeDeltas || [];
    for (let k = 0; k < ids.length; k++) P.samples.push([ids[k], dts[k] || 0]);
  }
  const groups = new Map();
  let busy = 0;
  for (const P of profs.values()) {
    let t = P.start;
    for (let k = 0; k < P.samples.length; k++) {
      const [id, dt] = P.samples[k];
      t += dt;
      if (t < t0 || t > t1) continue;
      const next = P.samples[k + 1];
      const ms = Math.min(next ? next[1] : 1000, 20000) / 1000;
      const names = [];
      for (let n = P.nodes.get(id); n && names.length < 8; n = P.nodes.get(n.parent)) {
        const f = n.callFrame || {};
        if (f.functionName === '(root)') break;
        names.push((f.functionName || '(anon)') + (f.url ? '@' + String(f.url).split('/').pop() + ':' + (f.lineNumber + 1) : ''));
      }
      if (!names.length || names[0] === '(idle)') continue;
      busy += ms;
      const key = names.join(' < ');
      groups.set(key, (groups.get(key) || 0) + ms);
    }
  }
  const stacks = [...groups].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([stack, ms]) => ({ ms: Math.round(ms), stack }));
  return { busy: Math.round(busy), stacks };
}
async function one(base, i) {
  const cache = fs.mkdtempSync(path.join(os.tmpdir(), 'cmw-mesa-'));
  process.env.MESA_SHADER_CACHE_DIR = cache;
  const B = await launch({ dpr: 1 });
  const info = await B.browser('SystemInfo.getInfo').catch(() => null);
  const drawn = info && info.gpu && info.gpu.auxAttributes ? info.gpu.auxAttributes.glRenderer : '?';
  let events = null;
  try {
    const tNav = Date.now();
    if (KEYS) await B.addInit(KEYREC);
    await B.nav(`${base}test.html?ns=pressnow${process.pid}_${i}${KEYS ? '&glprof' : ''}`);
    await B.until('typeof __cmwSteps === "function" && typeof __cmwExample === "function"', 60000, 50);
    const ok = await B.ev(`__cmwExample(${MK})`);
    await B.ev(`(__cmwSteps(${JSON.stringify(STEPS)}), 1)`);
    await B.ev(FV);
    await B.ev(ARM);
    // (the pointer over Play before the rest event, as a user's waiting to press: a move at rest would be the first input
    // after it, and CDP answers a move only once the page has handled it, so the press would be timed after any block)
    const pre = await B.until(`(() => { const e = document.querySelector('.sv-play'); if (!e || !e.getClientRects().length) return null; const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`, 60000, 50);
    await B.mouse('mouseMoved', pre.x, pre.y, { timestamp: Date.now() / 1000 });
    if (FLUSH) events = await traceStart(B);
    const at = await B.until(AT ? AT_POLL : REST, 240000, AT ? 5 : 50);
    const rest = Date.now() - tNav;
    if (DELAY) await sleep(DELAY);
    // (each input stamped with its send time, CDP's timestamp: unstamped, the page's timeStamp is when its renderer takes
    // it up, which puts a wait behind a busy main thread before the input)
    const sent = Date.now();
    await B.mouse('mousePressed', at.x, at.y, { button: 'left', buttons: 1, clickCount: 1, timestamp: sent / 1000 });
    await B.mouse('mouseReleased', at.x, at.y, { button: 'left', buttons: 0, clickCount: 1, timestamp: Date.now() / 1000 });
    const c0 = cacheStat(cache);
    const w = await B.until('window.__pw && window.__pw.t1 !== null && window.__pw', 180000, 50).catch(() => B.ev('window.__pw'));
    const c1 = cacheStat(cache);
    let flush = null, stacks = null;
    if (FLUSH) {
      await sleep(300);
      const done = new Promise((r) => { events.done = r; });
      await B.browser('Tracing.end');
      await Promise.race([done, sleep(30000)]);
      flush = flushOf(events);
      if (STACKS) stacks = stacksOf(events);
      events.off();
    }
    // (the glide: Play ended, then 2 s with no moving frame; settled is the last frame whose place changed)
    await B.until('(() => { const s = __cmwSteps(); return !s.moving && !s.play; })()', 240000, 100).catch(() => null);
    await sleep(2000);
    const glide = await B.ev(`(() => { const w = window.__pw, F = w.mv; let settled = null; const landings = [];
      for (let k = 1; k < F.length; k++) if (F[k][1] !== F[k - 1][1]) { settled = F[k][0]; if (Number.isInteger(F[k][1])) landings.push([Math.round(F[k][0] - w.ts), F[k][1]]); }
      const run = F.filter((f) => w.t1 != null && settled != null && f[0] >= w.t1 && f[0] <= settled);
      let maxGap = 0; for (let k = 1; k < run.length; k++) maxGap = Math.max(maxGap, run[k][0] - run[k - 1][0]);
      const out = { settled: settled == null ? null : Math.round(settled), pressToSettled: settled == null ? null : Math.round(settled - w.ts), atX: F.length ? F[F.length - 1][1] : null, landings, frames: run.length, maxGap: Math.round(maxGap) };
      if (window.__keys && settled != null && w.t1 != null) {
        out.keys = [...window.__keys].filter(([, v]) => v.raf && v.t >= w.t1 && v.t <= settled).map(([k, v]) => [Math.round(v.t - w.ts), k]);
        out.links = (GLR.profile ? GLR.profile() : []).filter((r) => r.t0 >= w.t1 && r.t0 <= settled).map((r) => [Math.round(r.t0 - w.ts), r.name, r.mode, r.inv, r.ms == null ? null : Math.round(r.ms)]);
      }
      return out; })()`);
    const drain = await B.until(`(() => { const s = __cmwSteps(); return (!s.moving && !s.play && s.invWarm) || performance.now() - window.__pw.t0 > 120000 ? Math.round(performance.now()) : null; })()`, 180000, 50).catch(() => null);
    const fv = await B.ev('({ gauge: window.__fv.gauge, lt: window.__fv.lt.slice() })');
    const responsive = responsiveAt(fv.gauge, fv.lt), tail = tailLong(responsive, fv.lt, w.ts);
    const longIn = (a, b) => (a == null || b == null ? null : Math.max(0, ...fv.lt.filter((x) => x[0] >= a && x[0] <= b).map((x) => x[1])));
    const marks = { gauge: fv.gauge, responsive, tailLong: tail.ms, tailCovered: tail.covered, drain, picToDrain: longIn(w.firstPic, drain), pressToDrain: longIn(w.ts, drain) };
    await sleep(1000);
    const c2 = cacheStat(cache);
    const r = (a, b) => (a == null || b == null ? null : Math.round(b - a));
    const fms = w.fences.map((f) => f.ms).sort((a, b) => a - b);
    const fences = { n: fms.length, max: Math.round(fms[fms.length - 1] || 0), p95: Math.round(fms[Math.min(fms.length - 1, Math.floor(fms.length * 0.95))] || 0),
      maxKind: (w.fences.find((f) => f.ms === fms[fms.length - 1]) || {}).k || null,
      byKind: Object.fromEntries(['warmVariant', 'warmReplay', 'gpuDone'].map((k) => { const m = w.fences.filter((f) => f.k === k).map((f) => f.ms); return [k, { n: m.length, sum: Math.round(m.reduce((x, y) => x + y, 0)), max: Math.round(Math.max(0, ...m)) }]; })),
      first: w.fences.length ? Math.round(Math.min(...w.fences.map((f) => f.t)) - w.rest) : null, last: w.fences.length ? Math.round(Math.max(...w.fences.map((f) => f.t + f.ms)) - w.rest) : null,
      atRest: w.fences.filter((f) => f.t + f.ms > w.rest && (w.t1 == null || f.t < w.t1)).map((f) => [f.k, Math.round(f.t - w.rest), Math.round(f.ms)]) };
    const long = w.loaf && w.rest != null && w.t0 != null ? w.loaf.filter((e) => e.start < w.t0 && e.start + e.dur > w.rest) : null;
    await B.ev('(window.__pw.mvStop = true, 1)');
    return { i, ok, timed: !KEYS, glide, marks, rest, at: AT || null, firstPic: w.firstPic == null ? null : Math.round(w.firstPic), ready: w.ready == null ? null : Math.round(w.ready), firstMotion: w.t1 == null ? null : Math.round(w.t1), sentToInput: w.ts == null ? null : Math.round(w.origin + w.ts - sent), restToInput: r(w.rest, w.ts), inputToHandler: r(w.ts, w.t0), inputToMoved: r(w.ts, w.t1), handlerToMoved: r(w.t0, w.t1), void: w.ts != null && w.t0 != null && w.ts > w.t0, frames: w.frames, gating: w.gating, drawn, jobs: w.jobs, flush, fences, long, loafN: w.loaf && w.loaf.length, stacks, cache: { files: [c0.n, c1.n, c2.n], kb: [c0.kb, c1.kb, c2.kb] } };
  } finally {
    await B.close().catch(() => {});
    fs.rmSync(cache, { recursive: true, force: true });
  }
}

(async () => {
  const { server, base } = await serve(path.join(ROOT, 'dist'));
  const rows = [];
  try {
    for (let i = 0; i < RUNS; i++) {
      let row = null;
      for (let k = 0; k < 3 && !row; k++) row = await one(base, i).catch((e) => { console.error(`run ${i} try ${k}: ${String(e.message).split('\n')[0]}`); return null; });
      if (!row) throw new Error(`run ${i}: three tries failed`);
      rows.push(row);
      console.log(JSON.stringify(Object.assign({ label: LABEL }, row)));
    }
  } finally { server.close(); }
  const ms = rows.filter((x) => !x.void && x.inputToMoved != null).map((x) => x.inputToMoved).sort((a, b) => a - b);
  const med = ms.length ? ms[Math.floor((ms.length - 1) / 2)] : null, mean = ms.length ? Math.round(ms.reduce((a, b) => a + b, 0) / ms.length) : null;
  console.log(`${LABEL}: input->moved median ${med} mean ${mean} worst ${ms.length ? ms[ms.length - 1] : null}; ${ms.filter((x) => x < FAST_MS).length}/${ms.length} < ${FAST_MS} ms (${rows.length - ms.length} void); drawn by: ${rows[0] && rows[0].drawn}`);
})().catch((e) => { console.error(e); process.exit(1); });
