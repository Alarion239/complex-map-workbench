'use strict';
// tools/probes/gl_trace.js (#3692, #3065): what the page's warm jobs ask of the GPU, before and after the rest event. The page in --dist, a
// fresh Chrome profile and an empty Mesa shader cache for each of --runs cold visits to the steps view's Mountain King (Everywhere, on the
// plane): the page's own idle queue runs, and the tracer (tools/lib/gl_trace_inject.js) logs every GLR.gpuDone() fence, every draw state's first
// use, the queue's jobs and the calls that wait on the GPU. Printed over the runs, times from the rest event (the fix-up landed, the gauge
// ready, nothing moving):
//   - per job (the function and line that asked for the fence): its fences' length (min, median, p95, max) and the pipelines it first used
//     (state, fragment shader hash and source length);
//   - per pair of consecutive jobs, the gap between the first one's resolve and the second one's submit, and how often they overlapped;
//   - the calls of 100 ms or more that waited on the GPU, with their stacks (the first run);
//   - --fences: every fence of the first run, and whether it settled at gpuDone's cap (3 s by default) and not at the GPU's finish;
//   - where the page logs its link fences (window.__cmwLinkFences, [[start, settle, program, size, done]]), the part of each window between two
//     jobs that no link fence covers (rvC's bar: within 1 s).
// With --press-delay MS, a real CDP click on Play that long after the rest event (the pointer hovers over it before; every input stamped with
// its send time): input→handler and input→moved. Run with the renderer the numbers are for (the "drawn by:" line says which).
//   [CHROMIUM_WEBGL_RENDERER= VK_ICD_FILENAMES=/usr/share/vulkan/icd.d/lvp_icd.json CMW_ANGLE=vulkan GALLIUM_OVERRIDE_CPU_CAPS=avx
//    CMW_CHROME_ARGS='--no-sandbox --enable-features=Vulkan --use-vulkan=native --disable-vulkan-surface']
//   node tools/probes/gl_trace.js [--dist DIR] [--runs 4] [--example 15] [--scope all|in] [--after 12000] [--press-delay MS] [--fences]
//                                 [--from 7000] [--out FILE]
// --after MS: how long after the rest event a run goes on (default 12000); --from MS: the page-clock time the per-draw log and the queue's
// sampling start (default 7000); --out: the runs' logs, as JSON. The page is the bundle's test.html (its lines name the jobs).
const fs = require('fs');
const os = require('os');
const path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const { launch, sleep } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const { serve } = require(path.join(ROOT, 'ci', 'lib.js'));
const { source } = require(path.join(ROOT, 'tools', 'lib', 'gl_trace_inject.js'));
const S = require(path.join(ROOT, 'tools', 'lib', 'gl_trace_stats.js'));
const { rendererSource } = require(path.join(ROOT, 'test', 'lib', 'gpu_probe.js'));

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const DIST = path.resolve(opt('dist', path.join(ROOT, 'dist')));
const RUNS = Math.max(1, +opt('runs', '4') || 1), EXAMPLE = +opt('example', '15'), SCOPE = opt('scope', 'all');
const AFTER = +opt('after', '12000'), FROM = +opt('from', '7000'), PRESS = opt('press-delay', null), OUT = opt('out', null), FENCES = argv.includes('--fences');
if (!['all', 'in'].includes(SCOPE)) throw new Error('--scope: all or in');
const START_MS = 240000;

// the page's rest event: the steps view's fix-up landed, the gauge ready, nothing moving (the page's own clock), and the Play button's centre
const REST = `(() => { try { const s = __cmwSteps(); if (!(__cmwSvFixed() && s.ready && s.ready.ready && !s.moving && s.on)) return null;
  const b = document.querySelector('.sv-play').getBoundingClientRect(); window.__glRest = performance.now();
  return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; } catch (e) { return null; } })()`;
// the click's watcher: the input's time stamp and the handler's now, then the first frame that moved
const ARM = `(() => { const w = window.__glPress = { origin: performance.timeOrigin, ts: null, t0: null, t1: null };
  const tick = () => {
    if (__cmwSvX() > 0.001 && !__cmwSteps().gating) { w.t1 = performance.now(); return; }
    if (performance.now() - w.t0 < 120000) requestAnimationFrame(tick);
  };
  addEventListener('pointerdown', (e) => { if (w.t0 === null) { w.t0 = performance.now(); w.ts = e.timeStamp; requestAnimationFrame(tick); } },
    { capture: true, once: true });
  return 1; })()`;

async function one(base, i) {
  const mesa = fs.mkdtempSync(path.join(os.tmpdir(), 'cmw-gl-trace-mesa-'));
  process.env.MESA_SHADER_CACHE_DIR = mesa;
  const B = await launch({ inject: source({ from: FROM }), dpr: 1 });
  const r = { i };
  try {
    await B.nav(`${base}test.html?glprof&ns=gltrace${process.pid}_${i}`);
    await B.until('typeof __cmwSteps === "function" && typeof __cmwExample === "function" && !!window.GLR', 60000, 50);
    r.drawn = (await B.ev(rendererSource)).renderer;
    await B.ev(`__cmwExample(${EXAMPLE})`);
    await B.ev(`(__cmwSteps({ scope: '${SCOPE}', surf: 'plane', go: 0, now: true }), 1)`);
    await B.ev(ARM);
    if (PRESS != null) await B.mouse('mouseMoved', 5, 5, { timestamp: Date.now() / 1000 });
    const at = await B.until(REST, START_MS, 50);
    r.rest = await B.ev('Math.round(window.__glRest)');
    if (PRESS != null) {
      await B.mouse('mouseMoved', at.x, at.y, { timestamp: Date.now() / 1000 });
      await sleep(+PRESS);
      const sent = Date.now();
      await B.mouse('mousePressed', at.x, at.y, { button: 'left', buttons: 1, clickCount: 1, timestamp: sent / 1000 });
      await B.mouse('mouseReleased', at.x, at.y, { button: 'left', buttons: 0, clickCount: 1, timestamp: Date.now() / 1000 });
      const w = await B.until('window.__glPress && window.__glPress.t1 !== null && window.__glPress', 180000, 50).catch(() => B.ev('window.__glPress'));
      const rel = (a, b) => (a == null || b == null ? null : Math.round(b - a));
      r.press = { sentToInput: w.ts == null ? null : Math.round(w.origin + w.ts - sent), inputToHandler: rel(w.ts, w.t0), inputToMoved: rel(w.ts, w.t1) };
    } else await sleep(AFTER);
    const t = await B.ev('window.__glt');
    const linkFences = await B.ev('window.__cmwLinkFences || null');
    const links = await B.ev('GLR.profile().map((x) => [x.name + (x.inv ? " (inv)" : ""), x.vs + x.fs, Math.round(x.t0), ' +
      '(x.ms == null ? null : Math.round(x.ms))])');
    // (times from the rest event)
    const dt = (x) => (x == null ? null : x - r.rest);
    r.gd = t.gd.map(([a, b, s, ok]) => [dt(a), dt(b), s, ok]);
    r.linkFences = linkFences && linkFences.map(([a, b, ...rest]) => [dt(a), dt(b), ...rest]);
    r.keys = t.keys.map(([a, k, h, s, l]) => [dt(a), k, h, s, l]);
    r.draws = t.draws.map(([a, s, k]) => [dt(a), s, k]);
    r.jobs = t.jobs.map(([a, j]) => [dt(a), j]);
    r.slow = t.slow.map((x) => Object.assign({}, x, { t: dt(x.t) }));
    r.links = links.map(([n, size, t0, ms]) => [n, size, dt(t0), ms]);
  } finally { await B.close(); fs.rmSync(mesa, { recursive: true, force: true }); }
  return r;
}

(async () => {
  const { server, base } = await serve(DIST);
  const runs = [];
  try {
    for (let i = 0; i < RUNS; i++) {
      const r = await one(base, i);
      runs.push(r);
      if (i === 0) console.log(`[gl_trace] drawn by: ${r.drawn}`);
      const q = r.press, p = q && `, press: input→handler ${q.inputToHandler} ms, input→moved ${q.inputToMoved} ms (sent→input ${q.sentToInput})`;
      console.log(`[gl_trace] run ${i + 1}: rest at page ${r.rest} ms, ${r.gd.length} fences, ${r.keys.length} first-use states${p || ''}`);
    }
  } finally { server.close(); }
  const lines = fs.readFileSync(path.join(DIST, 'test.html'), 'utf8').split('\n');
  console.log('\n' + S.formatJobs(S.byJob(runs, lines)));
  console.log('\n' + S.formatGaps(S.gapTable(runs, lines)));
  if (FENCES) {
    console.log('\nevery fence of run 1 (ms from rest; capped: settled at gpuDone\'s cap):');
    for (const f of S.fences(runs[0].gd)) {
      const how = f.capped == null ? '' : f.capped ? 'capped' : 'signalled';
      console.log(`  ${S.siteOf(f.stack, lines).padEnd(24)} submit ${f.sub} resolve ${f.done} len ${f.len} ${how}`);
    }
  }
  // (the link fences, where the page logs them: window.__cmwLinkFences = [[start, settle, program, size, done]], page clock)
  runs.forEach((r) => {
    if (!r.linkFences) return;
    const cov = S.coverage(S.gapWindows(S.fences(r.gd)), r.linkFences.map(([a, b]) => [a, b]), 1000);
    console.log(`\nlink fences, run ${r.i + 1}: ${r.linkFences.length} logged; the windows between two jobs and what no link fence covers (ms):`);
    for (const c of cov) console.log(`  ${c.from} .. ${c.to}  uncovered ${Math.round(c.uncovered)}  ${c.ok ? 'within 1 s' : 'OVER 1 s'}`);
  });
  const slow = runs[0].slow.filter((x) => x.ms >= 1000);
  if (slow.length) {
    console.log('\ncalls of 1 s or more that waited on the GPU (run 1, ms from rest):');
    for (const x of slow) console.log(`  ${x.t} ${x.api} ${x.ms} ms  ${x.stack}`);
  }
  if (OUT) {
    fs.mkdirSync(path.dirname(path.resolve(OUT)), { recursive: true });
    fs.writeFileSync(OUT, JSON.stringify({ dist: DIST, drawn: runs[0].drawn, runs }, null, 1));
  }
})().catch((e) => { console.error(e); process.exit(1); });
