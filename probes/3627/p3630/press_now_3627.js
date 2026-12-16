// press_now_3627.js: stack's tools/probes/press_3630_now.js at 2452db488, with one addition for #3627 (scratch, not a suite):
// marks (always): fv: the Play-ready gauge's first full reading (a 50 ms page poll armed once the example and the steps are set,
// ms from the navigation's start) and responsive / tailLong by #3696's tools/fv_marks.js (994247e7f, copied verbatim beside this
// file as fv_marks.js) over the page's long tasks from the navigation's start (PerformanceObserver 'longtask', buffered),
// tailLong up to the input's timestamp.
// --arrive: from the press, the page's long tasks (PerformanceObserver 'longtask') and each landing's time (the rAF loop's stage
// changes), until Play has ended (not moving, no play, ready) and 10 s after -> arrive: { end, landings, long: [[start, ms]] }, ms
// from the input's timeStamp. No GL call. The original's header:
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
// Per run (page clock, ms): restToInput (the rest event to the input's timeStamp), inputToHandler (to the capture handler:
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
// cache: lavapipe's shader-cache files and KB in the run's MESA_SHADER_CACHE_DIR just after the click, at the first moving frame
// and 1 s later. Each run: a fresh Chrome profile (test/regress/perf/cdp.js) and an empty MESA_SHADER_CACHE_DIR.
const fs = require('fs'), path = require('path'), os = require('os');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const ROOT = path.resolve(opt('root', '.')), RUNS = +opt('runs', '4'), DELAY = +opt('delay', '0');
const ARRIVE = argv.includes('--arrive');
const STACKS = argv.includes('--stacks'), FLUSH = STACKS || argv.includes('--flush'), LABEL = opt('label', path.basename(ROOT)), MK = +opt('example', '15');
const STEPS = Object.assign({ scope: 'all', surf: 'plane', go: 0, now: true }, JSON.parse(opt('steps', '{}')));
const FAST_MS = 1500;
const { launch, sleep } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const { serve } = require(path.join(ROOT, 'ci', 'lib.js'));
const { responsiveAt, tailLong } = require(path.join(__dirname, 'fv_marks.js'));
const FV = `(() => { const T = window.__fv = { gauge: null, lt: [] };
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) T.lt.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch (e) {}
  const iv = setInterval(() => { try { if (__cmwSteps().ready.ready) { T.gauge = Math.round(performance.now()); clearInterval(iv); } } catch (e) {} }, 50);
  return 1; })()`;

// (the in-page watcher, armed before the rest event: the input's timeStamp and the handler's now at the first pointerdown,
// then one rAF loop to the first moving frame, JS state only)
const ARM = `(() => { const w = window.__pw = { ts: null, t0: null, t1: null, rest: null, frames: 0, gating: 0, loaf: [], lt: [], landings: [], stage: null };
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) w.lt.push([e.startTime, e.duration]); }).observe({ type: 'longtask' }); } catch (e) { w.lt = null; }
  const land = () => { const s = __cmwSteps().stage; if (w.stage === null) w.stage = s; else if (s !== w.stage) { w.landings.push(performance.now()); w.stage = s; } if (performance.now() - w.t0 < 240000) requestAnimationFrame(land); };
  try {
    new PerformanceObserver((l) => { for (const e of l.getEntries()) w.loaf.push({ start: Math.round(e.startTime), dur: Math.round(e.duration), block: Math.round(e.blockingDuration), render: Math.round(e.renderStart ? e.startTime + e.duration - e.renderStart : 0),
      scripts: e.scripts.map((x) => ({ invoker: x.invoker, fn: x.sourceFunctionName, src: String(x.sourceURL).split('/').pop() + ':' + x.sourceCharPosition, ms: Math.round(x.duration), forced: Math.round(x.forcedStyleAndLayoutDuration) })) }); })
      .observe({ type: 'long-animation-frame', buffered: false });
  } catch (e) { w.loaf = null; }
  const tick = () => { w.frames++; if (__cmwSvX() > 0.001) { if (__cmwSteps().gating) w.gating++; else { w.t1 = performance.now(); performance.mark('cmw-moved'); return; } }
    if (performance.now() - w.t0 < 120000) requestAnimationFrame(tick); };
  addEventListener('pointerdown', (e) => { if (w.t0 === null) { w.t0 = performance.now(); w.ts = e.timeStamp; performance.mark('cmw-press'); requestAnimationFrame(tick); requestAnimationFrame(land); } }, { capture: true, once: true });
  return 1; })()`;
// (the rest poll: once at rest, the page's now kept as the rest event and the Play button's centre answered)
const REST = `(() => { try { const s = __cmwSteps(); if (!(__cmwSvFixed() && s.ready && s.ready.ready && !s.moving && s.on)) return null;
  const b = document.querySelector('.sv-play').getBoundingClientRect(); window.__pw.rest = performance.now(); performance.mark('cmw-rest');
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
    await B.nav(`${base}test.html?ns=pressnow${process.pid}_${i}`);
    await B.until('typeof __cmwSteps === "function" && typeof __cmwExample === "function"', 60000, 50);
    const ok = await B.ev(`__cmwExample(${MK})`);
    await B.ev(`(__cmwSteps(${JSON.stringify(STEPS)}), 1)`);
    await B.ev(FV);
    await B.ev(ARM);
    // (the pointer over Play before the rest event, as a user's waiting to press: a move at rest would be the first input
    // after it, and CDP answers a move only once the page has handled it, so the press would be timed after any block)
    const pre = await B.until(`(() => { const e = document.querySelector('.sv-play'); if (!e || !e.getClientRects().length) return null; const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`, 60000, 50);
    await B.mouse('mouseMoved', pre.x, pre.y);
    if (FLUSH) events = await traceStart(B);
    const at = await B.until(REST, 240000, 50);
    const rest = Date.now() - tNav;
    if (DELAY) await sleep(DELAY);
    await B.mouse('mousePressed', at.x, at.y, { button: 'left', buttons: 1, clickCount: 1 });
    await B.mouse('mouseReleased', at.x, at.y, { button: 'left', buttons: 0, clickCount: 1 });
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
    await sleep(1000);
    const c2 = cacheStat(cache);
    let arrive = null;
    if (ARRIVE) {
      await B.until('(() => { const s = __cmwSteps(); return !s.moving && !s.play && s.ready.ready; })()', 240000, 50);
      const tEnd = await B.ev('performance.now()');
      await sleep(10000);
      arrive = await B.ev(`(() => { const w = window.__pw, r = (t) => Math.round(t - w.ts); return { end: r(${tEnd}), landings: w.landings.map(r), long: (w.lt || []).filter((x) => x[0] >= w.ts).map((x) => [r(x[0]), Math.round(x[1])]) }; })()`);
    }
    const r = (a, b) => (a == null || b == null ? null : Math.round(b - a));
    const long = w.loaf && w.rest != null && w.t0 != null ? w.loaf.filter((e) => e.start < w.t0 && e.start + e.dur > w.rest) : null;
    const fv = await B.ev('({ gauge: window.__fv.gauge, lt: window.__fv.lt.slice() })');
    const responsive = responsiveAt(fv.gauge, fv.lt), tail = tailLong(responsive, fv.lt, w.ts);
    return { i, ok, gauge: fv.gauge, responsive, tailLong: tail.ms, tailCovered: tail.covered, arrive, rest, restToInput: r(w.rest, w.ts), inputToHandler: r(w.ts, w.t0), inputToMoved: r(w.ts, w.t1), handlerToMoved: r(w.t0, w.t1), void: w.ts != null && w.t0 != null && w.ts > w.t0, frames: w.frames, gating: w.gating, drawn, flush, long, loafN: w.loaf && w.loaf.length, stacks, cache: { files: [c0.n, c1.n, c2.n], kb: [c0.kb, c1.kb, c2.kb] } };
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
