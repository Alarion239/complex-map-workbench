// press_3627.js: closedforms' #3630 cold-press probe (tools/probes/press_3630.js at 19004ef7b) with two additions for #3627
// (scratch, not a suite): --scope in|all (default all, the original's), and --arrive: a page-side PerformanceObserver of long
// tasks from the press, and each landing's time (the rAF loop's stage changes), kept until Play has ended (not moving, ready)
// and 10 s after -> the run's arrive: { end, landings: [ms], long: [[start, ms]] }, times from the press. No GL call either way.
// The original's header:
// tools/probes/press_3630.js: the #3630 cold-press probe (scratch, not a suite). Run from any checkout:
//   node tools/probes/press_3630.js --root WORKTREE --runs N [--flush] [--delay MS] [--via click|hook] [--trace FILE.json]
// with the standard lavapipe renderer (Vulkan 1.4.318, mesa-vulkan-drivers 25.2.8) set by:
//   env CHROMIUM_WEBGL_RENDERER= CHROMIUM_WEBGL_RENDERER_FIRST= \
//     VK_DRIVER_FILES=/usr/share/vulkan/icd.d/lvp_icd.json VK_ICD_FILENAMES=/usr/share/vulkan/icd.d/lvp_icd.json \
//     CMW_ANGLE=vulkan GALLIUM_OVERRIDE_CPU_CAPS=avx \
//     CMW_CHROME_ARGS="--no-sandbox --enable-features=Vulkan --use-vulkan=native --disable-vulkan-surface"
// (blank the container's CHROMIUM_WEBGL_RENDERER, or its Chrome wrapper moves the Vulkan loader to SwiftShader or another
// lavapipe; each run's "drawn" field says which drew)
'use strict';
// The Mountain King's cold press at rest, steps view, Everywhere, on the plane (__cmwExample(15), 3 planes checked).
// rest = open (navigation) -> fix-up landed (__cmwSvFixed), gauge ready (__cmwSteps().ready.ready), not moving, then two rAFs
// (a frame drawn): the page's rest event, never a sleep. press (--delay ms after rest): a real CDP click on .sv-play
// (--via click, the default) or __cmwSteps({ play: 1 }) (--via hook); timed in the page from its capture pointerdown to the
// first rAF whose __cmwSvX() > 0.001 and not gating (performance marks cmw-press and cmw-moved).
// No page-side GL call: the page is read through its JS-state hooks only; "drawn" comes from the browser's SystemInfo.
// --flush: a slim trace inside each timed run (categories gpu, toplevel, blink.user_timing, devtools.timeline), from which
// flush = the GPU main thread's WebGL CommandBuffer::Flush events between the two marks (max, sum, n ms).
// cache: lavapipe's shader-cache files and KB in the run's MESA_SHADER_CACHE_DIR at the press, at the first moving frame and
// 1 s later (each pipeline lavapipe compiles is written there). --trace FILE.json: the full trace per run, kept.
// Each run: a fresh Chrome profile (test/regress/perf/cdp.js) and, unless --warm DIR, an empty MESA_SHADER_CACHE_DIR.
// One JSON line per run: rest (ms, load -> rest event), press (ms), frames, gating, drawn, flush, cache.
const fs = require('fs'), path = require('path'), os = require('os');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const ROOT = path.resolve(opt('root', '.')), RUNS = +opt('runs', '4'), DELAY = +opt('delay', '0'), WARM = opt('warm', null);
const SCOPE = opt('scope', 'all'), ARRIVE = argv.includes('--arrive');
const FLUSH = argv.includes('--flush'), VIA = opt('via', 'click'), TRACE = opt('trace', null), LABEL = opt('label', path.basename(ROOT)), MK = +opt('example', '15');
// (CMW_STDERR=FILE: Chrome's stderr, which the kit discards, appended to FILE, for the driver's own logs: GALLIVM_DEBUG=perf)
if (process.env.CMW_STDERR) {
  const cp = require('child_process'), spawn0 = cp.spawn;
  cp.spawn = (cmd, args, o) => { const ch = spawn0(cmd, args, Object.assign({}, o, { stdio: (o.stdio || []).map((x, i) => (i === 2 ? fs.openSync(process.env.CMW_STDERR, 'a') : x)) })); return ch; };
}
const { launch, sleep } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const { serve } = require(path.join(ROOT, 'ci', 'lib.js'));

// (the in-page watcher: one rAF loop from the press, JS state only)
const ARM = `(() => { const w = window.__pw = { t0: null, t1: null, frames: 0, gating: 0, long: [], landings: [], stage: __cmwSteps().stage };
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) w.long.push([e.startTime, e.duration]); }).observe({ type: 'longtask' }); } catch (e) { w.noLong = String(e); }
  const land = () => { const s = __cmwSteps().stage; if (s !== w.stage) { w.landings.push(performance.now()); w.stage = s; } if (w.t0 !== null && performance.now() - w.t0 < 180000) requestAnimationFrame(land); };
  const tick = () => { w.frames++; if (__cmwSvX() > 0.001) { if (__cmwSteps().gating) w.gating++; else { w.t1 = performance.now(); performance.mark('cmw-moved'); return; } }
    if (performance.now() - w.t0 < 120000) requestAnimationFrame(tick); };
  addEventListener('pointerdown', () => { if (w.t0 === null) { w.t0 = performance.now(); performance.mark('cmw-press'); requestAnimationFrame(tick); requestAnimationFrame(land); } }, { capture: true, once: true });
  const b = document.querySelector('.sv-play').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`;
const REST = `(() => { try { const s = __cmwSteps(); return !!(__cmwSvFixed() && s.ready && s.ready.ready && !s.moving && s.on); } catch (e) { return false; } })()`;

async function traceStart(B, slim) {
  const cats = slim ? ['gpu', 'toplevel', 'toplevel.flow', 'blink.user_timing', 'devtools.timeline', 'disabled-by-default-devtools.timeline'] : ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.frame', 'toplevel', 'gpu', 'gpu.angle',
    'disabled-by-default-gpu.service', 'disabled-by-default-gpu.device', 'gpu.decoder', 'disabled-by-default-gpu.decoder', 'gpu.capture', 'viz', 'cc',
    'v8.execute', 'disabled-by-default-v8.cpu_profiler', 'blink', 'blink.user_timing', 'disabled-by-default-toplevel.flow', 'toplevel.flow', 'mojom', 'ipc.flow', 'benchmark', 'rail', 'loading'];
  const events = [];
  events.off = B.on((m) => { if (m.method === 'Tracing.dataCollected') for (const e of m.params.value) events.push(e); else if (m.method === 'Tracing.tracingComplete' && events.done) events.done(); });
  await B.browser('Tracing.start', { traceConfig: { recordMode: 'recordContinuously', includedCategories: cats, enableArgumentFilter: false }, transferMode: 'ReportEvents' });
  return events;
}

// the Mesa shader cache's files and KB (lavapipe writes each pipeline it compiles there): { n, kb }
function cacheStat(dir) {
  let n = 0, b = 0;
  const walk = (d) => { let es = []; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
    for (const e of es) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else { n++; try { b += fs.statSync(p).size; } catch (x) {} } } };
  if (dir) walk(dir);
  return { n, kb: Math.round(b / 1024) };
}
// the GPU main thread's WebGL flushes between the page's marks cmw-press and cmw-moved: { max, sum, n } in ms
function flushOf(EV) {
  const tn = new Map();
  for (const e of EV) if (e.ph === 'M' && e.name === 'thread_name') tn.set(e.pid + ':' + e.tid, e.args.name);
  const m = {}; for (const e of EV) if ((e.name === 'cmw-press' || e.name === 'cmw-moved') && !(e.name in m)) m[e.name] = e.ts;
  if (!('cmw-press' in m) || !('cmw-moved' in m)) return null;
  const F = EV.filter((e) => e.ph === 'X' && e.name === 'CommandBuffer::Flush' && tn.get(e.pid + ':' + e.tid) === 'CrGpuMain' && e.ts < m['cmw-moved'] && e.ts + e.dur > m['cmw-press']);
  return { max: Math.round(Math.max(0, ...F.map((e) => e.dur)) / 1000), sum: Math.round(F.reduce((a, e) => a + e.dur, 0) / 1000), n: F.length };
}
async function one(base, i) {
  const cache = WARM || fs.mkdtempSync(path.join(os.tmpdir(), 'cmw-mesa-'));
  process.env.MESA_SHADER_CACHE_DIR = cache;
  const B = await launch({ dpr: 1 });
  const info = await B.browser('SystemInfo.getInfo').catch(() => null);
  const drawn = info && info.gpu && info.gpu.auxAttributes ? info.gpu.auxAttributes.glRenderer : '?';
  let events = null;
  try {
    const ns = `press${process.pid}_${i}`;
    const tNav = Date.now();
    await B.nav(`${base}test.html?ns=${ns}`);
    await B.until('typeof __cmwSteps === "function" && typeof __cmwExample === "function"', 60000, 50);
    const ok = await B.ev(`__cmwExample(${MK})`);
    await B.ev(`(__cmwSteps({ scope: ${JSON.stringify(SCOPE)}, surf: 'plane', go: 0, now: true }), 1)`);
    const title = await B.ev('(() => { try { return __cmwSteps().planes.length + "/" + (SEASONG.steps.length + 1); } catch (e) { return String(e).slice(0, 80); } })()');
    await B.until(REST, 240000, 50);
    await B.ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))');
    const rest = Date.now() - tNav;
    if (DELAY) await sleep(DELAY);
    if (TRACE || FLUSH) events = await traceStart(B, !TRACE);
    const c0 = cacheStat(process.env.MESA_SHADER_CACHE_DIR);
    if (process.env.CMW_STDERR) fs.appendFileSync(process.env.CMW_STDERR, `=== run ${i} press at ${Date.now()}\n`);
    const at = await B.ev(ARM);
    if (VIA === 'hook') await B.ev("(dispatchEvent(new PointerEvent('pointerdown')), __cmwSteps({ play: 1 }), 1)");
    else {
      await B.mouse('mouseMoved', at.x, at.y);
      await B.mouse('mousePressed', at.x, at.y, { button: 'left', buttons: 1, clickCount: 1 });
      await B.mouse('mouseReleased', at.x, at.y, { button: 'left', buttons: 0, clickCount: 1 });
    }
    const w = await B.until('window.__pw && window.__pw.t1 !== null && window.__pw', 180000, 50).catch(() => B.ev('window.__pw'));
    if (process.env.CMW_STDERR) fs.appendFileSync(process.env.CMW_STDERR, `=== run ${i} moved at ${Date.now()} press ${w.t1 == null ? null : Math.round(w.t1 - w.t0)}\n`);
    const c1 = cacheStat(process.env.MESA_SHADER_CACHE_DIR);
    let trace = null, flush = null;
    if (TRACE || FLUSH) {
      await sleep(300);
      const done = new Promise((r) => { events.done = r; });
      await B.browser('Tracing.end');
      await Promise.race([done, sleep(30000)]);
      flush = flushOf(events);
      if (TRACE) trace = TRACE.replace(/\.json$/, `.${i}.json`);
      events.off();
      if (trace) fs.writeFileSync(trace, JSON.stringify({ traceEvents: events, meta: { t0: w.t0, t1: w.t1, n: events.length } }));
    }
    await sleep(1000);
    const c2 = cacheStat(process.env.MESA_SHADER_CACHE_DIR);
    let arrive = null;
    if (ARRIVE) {
      await B.until('(() => { const s = __cmwSteps(); return !s.moving && !s.play && s.ready.ready; })()', 180000, 50);
      const tEnd = await B.ev('performance.now()');
      await sleep(10000);
      arrive = await B.ev(`(() => { const w = window.__pw, r = (t) => Math.round(t - w.t0); return { end: r(${tEnd}), landings: w.landings.map(r), long: w.long.filter((x) => x[0] >= w.t0).map((x) => [r(x[0]), Math.round(x[1])]), noLong: w.noLong || null }; })()`);
    }
    return { i, ok, title, scope: SCOPE, arrive, rest, press: w.t1 == null ? null : Math.round(w.t1 - w.t0), frames: w.frames, gating: w.gating, drawn, trace, flush, cache: { files: [c0.n, c1.n, c2.n], kb: [c0.kb, c1.kb, c2.kb] } };
  } finally {
    await B.close().catch(() => {});
    if (!WARM) fs.rmSync(cache, { recursive: true, force: true });
  }
}

(async () => {
  const { server, base } = await serve(path.join(ROOT, 'dist'));
  const rows = [];
  try {
    for (let i = 0; i < RUNS; i++) {
      let r = null;
      for (let k = 0; k < 3 && !r; k++) r = await one(base, i).catch((e) => { console.error(`run ${i} try ${k}: ${String(e.message).split('\n')[0]}`); return null; });
      if (!r) throw new Error(`run ${i}: three tries failed`);
      rows.push(r);
      console.log(JSON.stringify(Object.assign({ label: LABEL }, r)));
    }
  } finally { server.close(); }
  const med = (a) => { const s = a.filter((x) => x != null).sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
  const ps = rows.map((r) => r.press), rs = rows.map((r) => r.rest);
  console.log(`${LABEL}: press median ${med(ps)} [${Math.min(...ps)}-${Math.max(...ps)}] rest median ${med(rs)}; drawn by: ${rows[0] && rows[0].drawn}`);
})().catch((e) => { console.error(e); process.exit(1); });
