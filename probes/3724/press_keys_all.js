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
// fences.gaps: the time the GPU had no warm fence pending between two of them before the first moving frame (n, sum ms).
// fences: the warm-up's fences from the watcher's arming (the view opened) to the first moving frame (GLR.warmVariant's, GLR.warmReplay's and GLR.gpuDone's
// promises, wrapped from the page): n, the largest one's ms (submit to settle) and kind, their p95, and those settled
// between the rest event and the first moving frame.
// cache: lavapipe's shader-cache files and KB in the run's MESA_SHADER_CACHE_DIR just after the click, at the first moving frame
// and 1 s later. Each run: a fresh Chrome profile (test/regress/perf/cdp.js) and an empty MESA_SHADER_CACHE_DIR.
const fs = require('fs'), path = require('path'), os = require('os');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const ROOT = path.resolve(opt('root', '.')), RUNS = +opt('runs', '4'), DELAY = +opt('delay', '0'), AT = +opt('at', '0');
const STACKS = argv.includes('--stacks'), FLUSH = STACKS || argv.includes('--flush'), LABEL = opt('label', path.basename(ROOT)), MK = +opt('example', '15');
const STEPS = Object.assign({ scope: 'all', surf: 'plane', go: 0, now: true }, JSON.parse(opt('steps', '{}')));
const FAST_MS = 1500;
const { launch, sleep } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const { serve } = require(path.join(ROOT, 'ci', 'lib.js'));

// (the in-page watcher, armed before the rest event: the input's timeStamp and the handler's now at the first pointerdown,
// then one rAF loop to the first moving frame, JS state only)
const ARM = `(() => { const w = window.__pw = { origin: performance.timeOrigin, firstPic: null, ready: null, ts: null, t0: null, t1: null, rest: null, frames: 0, gating: 0, loaf: [] };
  try {
    new PerformanceObserver((l) => { for (const e of l.getEntries()) w.loaf.push({ start: Math.round(e.startTime), dur: Math.round(e.duration), block: Math.round(e.blockingDuration), render: Math.round(e.renderStart ? e.startTime + e.duration - e.renderStart : 0),
      scripts: e.scripts.map((x) => ({ invoker: x.invoker, fn: x.sourceFunctionName, src: String(x.sourceURL).split('/').pop() + ':' + x.sourceCharPosition, ms: Math.round(x.duration), forced: Math.round(x.forcedStyleAndLayoutDuration) })) }); })
      .observe({ type: 'long-animation-frame', buffered: false });
  } catch (e) { w.loaf = null; }
  w.fences = [];
  w.gd = []; const fenced = (k) => { const f = GLR[k]; if (f) GLR[k] = function () { const t = performance.now(), st = (new Error().stack || '').split(String.fromCharCode(10)).slice(2, 9).map((x) => x.trim().slice(3).split(' ')[0]).join('<'), rec = [t, null, k + '<' + st]; w.gd.push(rec); const p = f.apply(this, arguments); if (p && p.then) p.then(() => { rec[1] = performance.now(); w.fences.push({ k, t, ms: performance.now() - t }); }); return p; }; };
  fenced('warmVariant'); fenced('warmReplay'); fenced('gpuDone'); fenced('warmFence');
  w.warnN = 0; const cw = console.warn; console.warn = function (m) { if (/no signal after/.test(String(m))) w.warnN++; return cw.apply(this, arguments); };
  const times = () => { try { const p = window.__cmwPaneStatus && __cmwPaneStatus('L'); if (w.firstPic === null && p && !p.pending) w.firstPic = performance.now(); if (w.ready === null && __cmwSvFixed() && __cmwSteps().ready.ready) w.ready = performance.now(); } catch (e) { /* not up yet */ } if (w.ready === null || w.firstPic === null) setTimeout(times, 20); };
  times();
  w.drain = null; w.held = []; w.frames = 0;
  const raf0 = window.requestAnimationFrame;
  window.requestAnimationFrame = function (f) { return raf0.call(window, function (t) { if (f && f.name === 'frame') { w.frames++; if (w.cur) { w.cur.frames++; if (performance.now() - (window.__lastIn || 0) < 500) w.cur.inputFrames++; } } return f(t); }); };
  addEventListener('pointerdown', () => { window.__lastIn = performance.now(); }, { capture: true });
  const wv = GLR.warmVariant, wr = GLR.warmReplay, gd = GLR.gpuDone;
  const sub = (k) => { if (w.cur) w.cur.subs.push(k + '<' + (new Error().stack || '').split(String.fromCharCode(10)).slice(3, 6).map((x) => x.trim().slice(3).split(' ')[0]).join('<')); };
  if (wv) GLR.warmVariant = function () { sub('warmVariant'); return wv.apply(this, arguments); };
  if (wr) GLR.warmReplay = function () { sub('warmReplay'); return wr.apply(this, arguments); };
  if (gd) GLR.gpuDone = function () { sub('gpuDone'); return gd.apply(this, arguments); };
  const lk = () => {
    try {
      const on = !!GLR.linkPending && GLR.linkPending();
      if (on && !w.cur) { w.cur = { t0: performance.now(), frames: 0, inputFrames: 0, subs: [], jobs: __cmwSteps().invJobs.map((q) => [q.b, q.u, q.mask ? 'mask' : q.layer ? 'layer' : q.half ? 'half' : q.under ? 'under' : q.plot ? 'plot' : q.scope ? 'scope' : q.u == null ? 'rest' : 'glide', !!q.asked]) }; }
      if (!on && w.cur) { w.cur.ms = Math.round(performance.now() - w.cur.t0); w.cur.t0 = Math.round(w.cur.t0); w.held.push(w.cur); w.cur = null; }
      if (w.drain === null && __cmwSteps().invWarm && w.ready !== null) w.drain = performance.now();
    } catch (e) { /* not up yet */ }
    if (w.drain === null || w.cur) setTimeout(lk, 10);
  };
  lk();
  const tick = () => { w.frames++; if (__cmwSvX() > 0.001) { if (__cmwSteps().gating) w.gating++; else { w.t1 = performance.now(); performance.mark('cmw-moved'); return; } }
    if (performance.now() - w.t0 < 120000) requestAnimationFrame(tick); };
  addEventListener('pointerdown', (e) => { if (w.t0 === null) { w.recs = []; const samp = () => { try { const g = __cmwSteps().glide; w.recs.push([Math.round(performance.now() - w.t0), Math.round(__cmwSvX() * 1000) / 1000, g ? g.path : null, g ? String(g.reason) : null, g ? g.b : null, g ? Math.round(g.u * 1000) / 1000 : null, g ? !!g.half : null]); } catch (x) { /* */ } if (performance.now() - w.t0 < 15000) requestAnimationFrame(samp); }; requestAnimationFrame(samp); w.t0 = performance.now(); w.ts = e.timeStamp; performance.mark('cmw-press'); requestAnimationFrame(tick); } }, { capture: true, once: true });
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
const KALL = `(() => {
  const K = window.__kall = new Map(), P = WebGL2RenderingContext.prototype, labels = new WeakMap(), fbs = new WeakMap();
  const label = (gl, p) => { if (!p) return 'none'; let l = labels.get(p); if (l) return l; let h = 0, n = 0;
    for (const s of gl.getAttachedShaders(p) || []) { if (gl.getShaderParameter(s, gl.SHADER_TYPE) !== gl.FRAGMENT_SHADER) continue; const src = gl.getShaderSource(s) || ''; n = src.length; for (let i = 0; i < src.length; i++) h = (h * 31 + src.charCodeAt(i)) | 0; }
    l = 'fs' + n + '#' + (h >>> 0).toString(16); labels.set(p, l); return l; };
  const fbOf = (gl) => {
    const fb = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
    if (!fb) return 'default';
    const q = (att, pn) => { try { return gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER, att, pn); } catch (e) { return 'x'; } };
    const t0 = q(gl.COLOR_ATTACHMENT0, gl.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE);
    const col = t0 === gl.NONE ? 'nocol' : [q(gl.COLOR_ATTACHMENT0, gl.FRAMEBUFFER_ATTACHMENT_RED_SIZE), q(gl.COLOR_ATTACHMENT0, gl.FRAMEBUFFER_ATTACHMENT_ALPHA_SIZE), q(gl.COLOR_ATTACHMENT0, gl.FRAMEBUFFER_ATTACHMENT_COMPONENT_TYPE)].join('.');
    const ds = q(gl.DEPTH_STENCIL_ATTACHMENT, gl.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE) === gl.NONE ? (q(gl.DEPTH_ATTACHMENT, gl.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE) === gl.NONE ? '' : 'D') : 'DS';
    let rb = '';
    if (t0 === gl.RENDERBUFFER) rb = 'rb';
    return col + ds + rb;
  };
  const keyOf = (gl, mode, inst) => {
    const b = gl.isEnabled(gl.BLEND);
    return [label(gl, gl.getParameter(gl.CURRENT_PROGRAM)), fbOf(gl), Array.from(gl.getParameter(gl.COLOR_WRITEMASK)).map(Number).join(''),
      b ? [gl.BLEND_SRC_RGB, gl.BLEND_DST_RGB, gl.BLEND_SRC_ALPHA, gl.BLEND_DST_ALPHA, gl.BLEND_EQUATION_RGB, gl.BLEND_EQUATION_ALPHA].map((q) => gl.getParameter(q)).join('/') : 'noblend',
      'm' + mode, inst ? 'inst' : 'flat', gl.isEnabled(gl.DEPTH_TEST) ? 'depth' + gl.getParameter(gl.DEPTH_FUNC) + (gl.getParameter(gl.DEPTH_WRITEMASK) ? 'w' : '') : '',
      gl.isEnabled(gl.STENCIL_TEST) ? 'stencil' : '', gl.isEnabled(gl.CULL_FACE) ? 'cull' : '', gl.isEnabled(gl.POLYGON_OFFSET_FILL) ? 'poff' : ''].join(' '); };
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) { const f = P[k]; if (!f) continue;
    P[k] = function (mode) { const key = keyOf(this, mode, /Instanced/.test(k)); if (!K.has(key)) K.set(key, { t: Math.round(performance.now()), n: 0, who: (new Error().stack || '').split(String.fromCharCode(10)).slice(2, 12).map((x) => x.trim().slice(3).split(' ')[0]).filter((x) => x && !x.startsWith('http')).slice(0, 7).join('<') }); K.get(key).n++; return f.apply(this, arguments); }; }
})()`;
const LINKS = `(() => {
  const L = window.__links = [], P = WebGL2RenderingContext.prototype, at = new WeakMap();
  const link = P.linkProgram, param = P.getProgramParameter;
  P.linkProgram = function (p) { at.set(p, { t: performance.now(), n: 0 }); return link.apply(this, arguments); };
  P.getProgramParameter = function (p, pname) {
    if (pname !== this.LINK_STATUS) return param.apply(this, arguments);
    const t = performance.now(), v = param.apply(this, arguments), a = at.get(p);
    if (a && !a.read) {
      a.read = true;
      let n = 0;
      for (const s of this.getAttachedShaders(p) || []) if (this.getShaderParameter(s, this.SHADER_TYPE) === this.FRAGMENT_SHADER) n = (this.getShaderSource(s) || '').length;
      L.push({ n, link: Math.round(a.t), read: Math.round(t), wait: Math.round(performance.now() - t) });
    }
    return v;
  };
})()`;
async function one(base, i) {
  const cache = fs.mkdtempSync(path.join(os.tmpdir(), 'cmw-mesa-'));
  process.env.MESA_SHADER_CACHE_DIR = cache;
  const B = await launch({ dpr: 1, inject: LINKS + ';' + KALL });
  const info = await B.browser('SystemInfo.getInfo').catch(() => null);
  const drawn = info && info.gpu && info.gpu.auxAttributes ? info.gpu.auxAttributes.glRenderer : '?';
  let events = null;
  try {
    const tNav = Date.now();
    await B.nav(`${base}test.html?ns=pressnow${process.pid}_${i}`);
    await B.until('typeof __cmwSteps === "function" && typeof __cmwExample === "function"', 60000, 50);
    const ok = await B.ev(`__cmwExample(${MK})`);
    await B.ev(`(__cmwSteps(${JSON.stringify(STEPS)}), 1)`);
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
    let w = await B.until('window.__pw && window.__pw.t1 !== null && window.__pw', 180000, 50).catch(() => B.ev('window.__pw'));
    const c1 = cacheStat(cache);
    await B.until('window.__pw.drain !== null && !window.__pw.cur', 240000, 200).catch(() => null);
    w = await B.ev('window.__pw');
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
    await sleep(1000);
    const c2 = cacheStat(cache);
    const r = (a, b) => (a == null || b == null ? null : Math.round(b - a));
    const fms = w.fences.map((f) => f.ms).sort((a, b) => a - b);
    const fences = { n: fms.length, max: Math.round(fms[fms.length - 1] || 0), p95: Math.round(fms[Math.min(fms.length - 1, Math.floor(fms.length * 0.95))] || 0),
      maxKind: (w.fences.find((f) => f.ms === fms[fms.length - 1]) || {}).k || null,
      gaps: (() => { const ord = w.fences.filter((f) => w.t1 == null || f.t < w.t1).sort((a, b) => a.t - b.t); let sum = 0, end = null, n = 0; for (const f of ord) { if (end !== null && f.t > end) { sum += f.t - end; n++; } end = Math.max(end ?? 0, f.t + f.ms); } return { n, sum: Math.round(sum) }; })(),
      byKind: Object.fromEntries(['warmVariant', 'warmReplay', 'gpuDone'].map((k) => { const m = w.fences.filter((f) => f.k === k).map((f) => f.ms); return [k, { n: m.length, sum: Math.round(m.reduce((x, y) => x + y, 0)), max: Math.round(Math.max(0, ...m)) }]; })),
      first: w.fences.length ? Math.round(Math.min(...w.fences.map((f) => f.t)) - w.rest) : null, last: w.fences.length ? Math.round(Math.max(...w.fences.map((f) => f.t + f.ms)) - w.rest) : null,
      atRest: w.fences.filter((f) => f.t + f.ms > w.rest && (w.t1 == null || f.t < w.t1)).map((f) => [f.k, Math.round(f.t - w.rest), Math.round(f.ms)]) };
    const long = w.loaf && w.rest != null && w.t0 != null ? w.loaf.filter((e) => e.start < w.t0 && e.start + e.dur > w.rest) : null;
    return { i, ok, rest, at: AT || null, firstPic: w.firstPic == null ? null : Math.round(w.firstPic), ready: w.ready == null ? null : Math.round(w.ready), firstMotion: w.t1 == null ? null : Math.round(w.t1), sentToInput: w.ts == null ? null : Math.round(w.origin + w.ts - sent), restToInput: r(w.rest, w.ts), inputToHandler: r(w.ts, w.t0), inputToMoved: r(w.ts, w.t1), handlerToMoved: r(w.t0, w.t1), void: w.ts != null && w.t0 != null && w.ts > w.t0, frames: w.frames, gating: w.gating, drawn, drain: w.drain == null ? null : Math.round(w.drain), longTask: w.loaf ? Math.max(0, ...w.loaf.filter((e) => w.firstPic != null && e.start >= w.firstPic && (w.drain == null || e.start <= w.drain)).map((e) => e.dur)) : null, held: w.held, recs: w.recs, kall: await B.ev(`[...window.__kall].map(([k, v]) => [v.t, k, v.n, v.who])`), gd: w.gd, loafBig: w.loaf ? w.loaf.filter((e) => w.firstPic != null && e.start >= w.firstPic && (w.drain == null || e.start <= w.drain) && e.dur >= 300) : null, warnN: w.warnN, stats: await B.ev('GLR.warmStats ? GLR.warmStats() : null'), lf: await B.ev('window.__cmwLinkFences || null'), links: (await B.ev('window.__links')).filter((x) => x.n > 50000), jobs: w.jobs, flush, fences, long, loafN: w.loaf && w.loaf.length, stacks, cache: { files: [c0.n, c1.n, c2.n], kb: [c0.kb, c1.kb, c2.kb] } };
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
