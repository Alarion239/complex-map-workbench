// tools/probes/press_3630_now.js: the #3630 cold press at rest, timed from the input (scratch, not a suite). Run from any checkout:
//   node tools/probes/press_3630_now.js --root WORKTREE --runs N [--flush] [--delay MS] [--label NAME] [--example I]
// with the standard lavapipe renderer (Vulkan 1.4.318, mesa-vulkan-drivers 25.2.8) set by:
//   env CHROMIUM_WEBGL_RENDERER= CHROMIUM_WEBGL_RENDERER_FIRST= \
//     VK_DRIVER_FILES=/usr/share/vulkan/icd.d/lvp_icd.json VK_ICD_FILENAMES=/usr/share/vulkan/icd.d/lvp_icd.json \
//     CMW_ANGLE=vulkan GALLIUM_OVERRIDE_CPU_CAPS=avx \
//     CMW_CHROME_ARGS="--no-sandbox --enable-features=Vulkan --use-vulkan=native --disable-vulkan-surface"
// (blank the container's CHROMIUM_WEBGL_RENDERER, or its Chrome wrapper moves the Vulkan loader to SwiftShader or another
// lavapipe; each run's "drawn" field says which drew)
'use strict';
// The Mountain King's cold press at rest, steps view, Everywhere, on the plane (__cmwExample(15)), a real CDP click on .sv-play.
// The page's watcher is armed before the rest event (its capture pointerdown keeps the event's timeStamp, when the input
// reached the page, and its handler's now), and the rest poll itself answers the button's centre, so no page call comes
// between the rest event and the click (a page busy at rest would hold that call, and the click with it). rest = open ->
// fix-up landed (__cmwSvFixed), gauge ready, not moving, as the page saw it (its performance.now() in the same poll).
// --delay MS: the click that many ms after the rest event (a Node sleep, no page call).
// Per run (page clock, ms): restToInput (the rest event to the input's timeStamp), inputToHandler (to the capture handler:
// the main thread's delay), inputToMoved (to the first rAF whose __cmwSvX() > 0.001 and not gating: what a user waits),
// handlerToMoved (the handler-timed measure the first probe reported); void: the event's timeStamp after the handler's
// now (a run the measure cannot read). No page-side GL call: the page is read through its JS-state hooks only.
// --flush: a slim trace from before the rest event (a browser call, not the page's), from which flush = the GPU main
// thread's WebGL CommandBuffer::Flush events between the page's marks cmw-press and cmw-moved (max, sum, n ms).
// cache: lavapipe's shader-cache files and KB in the run's MESA_SHADER_CACHE_DIR just after the click, at the first moving frame
// and 1 s later. Each run: a fresh Chrome profile (test/regress/perf/cdp.js) and an empty MESA_SHADER_CACHE_DIR.
const fs = require('fs'), path = require('path'), os = require('os');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const ROOT = path.resolve(opt('root', '.')), RUNS = +opt('runs', '4'), DELAY = +opt('delay', '0');
const FLUSH = argv.includes('--flush'), LABEL = opt('label', path.basename(ROOT)), MK = +opt('example', '15');
const FAST_MS = 1500;
const { launch, sleep } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const { serve } = require(path.join(ROOT, 'ci', 'lib.js'));

// (the in-page watcher, armed before the rest event: the input's timeStamp and the handler's now at the first pointerdown,
// then one rAF loop to the first moving frame, JS state only)
const ARM = `(() => { const w = window.__pw = { ts: null, t0: null, t1: null, rest: null, frames: 0, gating: 0 };
  const tick = () => { w.frames++; if (__cmwSvX() > 0.001) { if (__cmwSteps().gating) w.gating++; else { w.t1 = performance.now(); performance.mark('cmw-moved'); return; } }
    if (performance.now() - w.t0 < 120000) requestAnimationFrame(tick); };
  addEventListener('pointerdown', (e) => { if (w.t0 === null) { w.t0 = performance.now(); w.ts = e.timeStamp; performance.mark('cmw-press'); requestAnimationFrame(tick); } }, { capture: true, once: true });
  return 1; })()`;
// (the rest poll: once at rest, the page's now kept as the rest event and the Play button's centre answered)
const REST = `(() => { try { const s = __cmwSteps(); if (!(__cmwSvFixed() && s.ready && s.ready.ready && !s.moving && s.on)) return null;
  const b = document.querySelector('.sv-play').getBoundingClientRect(); window.__pw.rest = performance.now();
  return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; } catch (e) { return null; } })()`;

async function traceStart(B) {
  const cats = ['gpu', 'toplevel', 'toplevel.flow', 'blink.user_timing', 'devtools.timeline', 'disabled-by-default-devtools.timeline'];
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
    await B.ev(`(__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }), 1)`);
    await B.ev(ARM);
    if (FLUSH) events = await traceStart(B);
    const at = await B.until(REST, 240000, 50);
    const rest = Date.now() - tNav;
    if (DELAY) await sleep(DELAY);
    await B.mouse('mouseMoved', at.x, at.y);
    await B.mouse('mousePressed', at.x, at.y, { button: 'left', buttons: 1, clickCount: 1 });
    await B.mouse('mouseReleased', at.x, at.y, { button: 'left', buttons: 0, clickCount: 1 });
    const c0 = cacheStat(cache);
    const w = await B.until('window.__pw && window.__pw.t1 !== null && window.__pw', 180000, 50).catch(() => B.ev('window.__pw'));
    const c1 = cacheStat(cache);
    let flush = null;
    if (FLUSH) {
      await sleep(300);
      const done = new Promise((r) => { events.done = r; });
      await B.browser('Tracing.end');
      await Promise.race([done, sleep(30000)]);
      flush = flushOf(events);
      events.off();
    }
    await sleep(1000);
    const c2 = cacheStat(cache);
    const r = (a, b) => (a == null || b == null ? null : Math.round(b - a));
    return { i, ok, rest, restToInput: r(w.rest, w.ts), inputToHandler: r(w.ts, w.t0), inputToMoved: r(w.ts, w.t1), handlerToMoved: r(w.t0, w.t1), void: w.ts != null && w.t0 != null && w.ts > w.t0, frames: w.frames, gating: w.gating, drawn, flush, cache: { files: [c0.n, c1.n, c2.n], kb: [c0.kb, c1.kb, c2.kb] } };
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
