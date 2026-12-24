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
//   - --fences: every fence of the first run, and whether it settled at its cap (gpuDone's 3 s by default, warmFence's 60 s) and not at the GPU's finish;
//   - where the page logs its link fences (window.__cmwLinkFences, [[start, settle, program, size, done]]), the part of each window between two
//     jobs that no link fence covers (rvC's bar: within 1 s).
// With --press-delay MS, a real CDP click on Play that long after the rest event (the pointer hovers over it before; every input stamped with
// its send time): input→handler and input→moved. Run with the renderer the numbers are for (the "drawn by:" line says which).
//   [CHROMIUM_WEBGL_RENDERER= VK_ICD_FILENAMES=/usr/share/vulkan/icd.d/lvp_icd.json CMW_ANGLE=vulkan GALLIUM_OVERRIDE_CPU_CAPS=avx
//    CMW_CHROME_ARGS='--no-sandbox --enable-features=Vulkan --use-vulkan=native --disable-vulkan-surface']
//   node tools/probes/gl_trace.js [--dist DIR] [--runs 4] [--example 15] [--scope all|in] [--after 12000] [--press-delay MS] [--fences]
//                                 [--from 7000] [--out FILE] [--dump-src DIR]
// --after MS: how long after the rest event a run goes on (default 12000); --from MS: the page-clock time the per-draw log and the queue's
// sampling start (default 7000); --out: the runs' logs, as JSON. The page is the bundle's test.html (its lines name the jobs).
// --dump-src DIR: each run's linked programs' fragment and vertex sources, one file pair per fragment hash (dumpSrc below).
// --example -1: the default page as it opens (no example loaded, no scope asked; its first picture is the page's own).
// --isolate: a 1-pixel read of the draw target (a wait for the GPU) before and after each draw state's first draw (tools/lib/gl_trace_inject.js), and a table per state over the runs:
//   the program (GLR.profile's name, kind and key, matched by the fragment source's length), the target's state, when it was first used
//   against the first complete picture (the left pane drawn exact, nothing pending, after the example's load) and the gauge's ready, and
//   the first draw's own time (the pipeline's build and the draw). It serialises the GPU work: the run's own marks are later than a plain
//   page's. --warm: each run is followed by a second visit on the same Mesa shader cache (a fresh Chrome profile), whose table is apart.
const fs = require('fs');
const os = require('os');
const path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const { launch, sleep } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const { serve } = require(path.join(ROOT, 'ci', 'lib.js'));
const { source } = require(path.join(ROOT, 'tools', 'lib', 'gl_trace_inject.js'));
const S = require(path.join(ROOT, 'tools', 'lib', 'gl_trace_stats.js'));
const P = require(path.join(ROOT, 'tools', 'lib', 'press_timing.js'));
const { rendererSource } = require(path.join(ROOT, 'test', 'lib', 'gpu_probe.js'));

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const DIST = path.resolve(opt('dist', path.join(ROOT, 'dist')));
const RUNS = Math.max(1, +opt('runs', '4') || 1), EXAMPLE = +opt('example', '15'), SCOPE = opt('scope', 'all');
const AFTER = +opt('after', '12000'), FROM = +opt('from', '7000'), PRESS = opt('press-delay', null), OUT = opt('out', null), FENCES = argv.includes('--fences');
const ISOLATE = argv.includes('--isolate'), WARM = argv.includes('--warm'), DUMP = opt('dump-src', null);
// (the first complete picture: the left pane drawn after __glAfter, nothing pending, compiling or inexact, the frame's status clear;
// and the gauge's first ready, both on the page's clock)
const MARKS = `(() => { const tick = () => { try { const p = window.__cmwPaneStatus && __cmwPaneStatus('L'), f = window.GLR && GLR.frameStatus();
  if (!window.__glPic && p && p.t && p.t > (window.__glAfter || 0) && !p.pending && !p.compiling && !p.exact && f && !f.pending && !f.compiling && !f.waiting && !f.refining) window.__glPic = Math.round(performance.now());
  const q = window.__cmwSteps && __cmwSteps(); if (!window.__glReady && window.__glPic && q && q.ready && q.ready.ready) window.__glReady = Math.round(performance.now()); } catch (e) { /* (not up yet) */ }
  setTimeout(tick, 50); }; setTimeout(tick, 0); })();`;
if (!['all', 'in'].includes(SCOPE)) throw new Error('--scope: all or in');
const START_MS = 240000;

// the page's rest event: the steps view's fix-up landed, the gauge ready, nothing moving (the page's own clock), and the Play button's centre
const REST = `(() => { try { const s = __cmwSteps(); if (!(__cmwSvFixed() && s.ready && s.ready.ready && !s.moving && s.on)) return null;
  const b = document.querySelector('.sv-play').getBoundingClientRect(); window.__glRest = performance.now();
  return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; } catch (e) { return null; } })()`;

async function one(base, i, mesa, side) {
  process.env.MESA_SHADER_CACHE_DIR = mesa;
  const B = await launch({ inject: source({ from: FROM, isolate: ISOLATE, src: !!DUMP }) + MARKS, dpr: 1 });
  const r = { i, side };
  try {
    await B.nav(`${base}test.html?glprof&ns=gltrace${process.pid}_${i}${side}`);
    await B.until('typeof __cmwSteps === "function" && typeof __cmwExample === "function" && !!window.GLR', 60000, 50);
    r.drawn = (await B.ev(rendererSource)).renderer;
    if (EXAMPLE >= 0) {
      r.example = await B.ev(`(window.__glPic = 0, window.__glAfter = performance.now(), __cmwExample(${EXAMPLE}), Math.round(window.__glAfter))`);
      await B.ev(`(__cmwSteps({ scope: '${SCOPE}', surf: 'plane', go: 0, now: true }), 1)`);
    }
    await B.ev(P.ARM);
    if (PRESS != null) await P.hover(B, 5, 5);
    const at = await B.until(REST, START_MS, 50);
    r.rest = await B.ev('Math.round(window.__glRest)');
    r.pic = await B.ev('window.__glPic || null'); r.ready = await B.ev('window.__glReady || null');
    if (PRESS != null) {
      r.press = await P.click(B, at, +PRESS);
    } else await sleep(AFTER);
    const t = await B.ev('window.__glt');
    const linkFences = await B.ev('window.__cmwLinkFences || null');
    const links = await B.ev('GLR.profile().map((x) => [x.name + (x.inv ? " (inv)" : ""), x.vs + x.fs, Math.round(x.t0), ' +
      '(x.ms == null ? null : Math.round(x.ms))])');
    // (times from the rest event)
    const dt = (x) => (x == null ? null : x - r.rest);
    r.gd = t.gd.map(([a, b, s, ok]) => [dt(a), dt(b), s, ok]);
    r.linkFences = linkFences && linkFences.map(([a, b, ...rest]) => [dt(a), dt(b), ...rest]);
    r.keysAbs = t.keys;
    r.prof = await B.ev('GLR.profile().map((x) => [x.name, x.inv ? 1 : 0, x.fs, x.key, Math.round(x.t0), x.vs])');
    r.keys = t.keys.map(([a, k, h, s, l]) => [dt(a), k, h, s, l]);
    r.draws = t.draws.map(([a, s, k]) => [dt(a), s, k]);
    r.jobs = t.jobs.map(([a, j]) => [dt(a), j]);
    r.slow = t.slow.map((x) => Object.assign({}, x, { t: dt(x.t) }));
    r.links = links.map(([n, size, t0, ms]) => [n, size, dt(t0), ms]);
    if (DUMP) dumpSrc(t, r);
  } finally { await B.close(); }
  return r;
}

// (--dump-src DIR) each linked program's sources, DIR/<run>-<order>-<fs hash>.frag and .vert, and the run's links in DIR/<run>-links.txt
// (order of link, page time from the rest event, fragment length, hash)
function dumpSrc(t, r) {
  fs.mkdirSync(DUMP, { recursive: true });
  const order = [];
  t.links.forEach(([at, len, h]) => {
    if (order.some((o) => o.h === h)) return;
    const n = order.push({ h, at, len }), base = path.join(DUMP, `${r.i + 1}${r.side}-${String(n).padStart(2, '0')}-${h}`);
    fs.writeFileSync(base + '.frag', t.src[h].fs);
    fs.writeFileSync(base + '.vert', t.src[h].vs);
  });
  fs.writeFileSync(path.join(DUMP, `${r.i + 1}${r.side}-links.txt`), order.map((o, k) => `${k + 1} ${Math.round(o.at - r.rest)} ${o.len} ${o.h}`).join('\n') + '\n');
}

// (--isolate) the per-state table of a side's runs: each state by its program's name and target, keyed by what is the same from run to run
// (the program's fragment length stands for the program; the state's mask, blend, target and draw function), its first use against the marks
function isolateTable(runs) {
  const rows = new Map();
  for (const r of runs) {
    const byLen = new Map(r.prof.map(([name, inv, fsl, key, , vsl]) => [vsl + '/' + fsl, { name: name + (inv ? ' (inv)' : ''), kind: key === 'static' ? 'fixed' : /^inv\|/.test(key) ? 'per-chain inverse' : /^tf/.test(name) ? 'per-step' : 'per-chain', key }]));
    for (const [t, key, , stack, fsl, , build, tgt, vsl] of r.keysAbs) {
      if (build == null) continue;
      const [ctx, , mask, blend, target, fn, ...more] = key.split('|'), pg = byLen.get(vsl + '/' + fsl) || { name: '?', kind: '?' };
      const id = `${pg.name}|${vsl}/${fsl}|${ctx}|${mask}|${blend}|${target === 'def' ? 'canvas' : 'fbo'} ${tgt}|${fn}|${more.join('|')}`;
      const e = rows.get(id) || rows.set(id, { id, name: pg.name, kind: pg.kind, fsl, state: `${ctx} ${mask} ${blend === 'B' ? 'blend' : 'opaque'} ${target === 'def' ? 'canvas' : 'fbo'} ${tgt} ${fn}${more.length ? ' ' + more.join(' ') : ''}`, site: stack.split('<')[1] || '', t: [], build: [], before: [], n: 0 }).get(id);
      e.n++; e.t.push(t); e.build.push(build); e.before.push(t < (r.pic || Infinity) ? 'P' : t < (r.ready || Infinity) ? 'R' : 'after');
    }
  }
  const med = (a) => { const x = a.slice().sort((p, q) => p - q), k = x.length; return k % 2 ? x[k >> 1] : Math.round((x[k / 2 - 1] + x[k / 2]) / 2); };
  const out = [...rows.values()].sort((a, b) => med(a.t) - med(b.t));
  const lines = ['first use (med) | before | build ms med [min-max] | runs | program | kind | fs kB | state (context, mask, blend, target fmt+bits x attachments, samples, viewport, draw) | site'];
  for (const e of out) lines.push(`${med(e.t)} | ${[...new Set(e.before)].join('/')} | ${med(e.build)} [${Math.min(...e.build)}-${Math.max(...e.build)}] | ${e.n} | ${e.name} | ${e.kind} | ${(e.fsl / 1000).toFixed(1)} | ${e.state} | ${e.site}`);
  const sum = (f) => runs.map((r) => r.keysAbs.filter((k) => k[6] != null && f(k[0], r)).reduce((s, k) => s + k[6], 0));
  lines.push(`per run, the first draws' sum: before the first picture ${sum((t, r) => t < (r.pic || Infinity)).join(', ')}; before ready ${sum((t, r) => t < (r.ready || Infinity)).join(', ')}; all ${sum(() => true).join(', ')} ms`);
  lines.push(`per run, the marks (page clock; serialised by the finishes): example loaded ${runs.map((r) => r.example == null ? '-' : r.example).join(', ')}; first picture ${runs.map((r) => r.pic).join(', ')}; ready ${runs.map((r) => r.ready).join(', ')}; rest ${runs.map((r) => r.rest).join(', ')}`);
  return lines.join('\n');
}

(async () => {
  const { server, base } = await serve(DIST);
  const runs = [], warm = [];
  try {
    for (let i = 0; i < RUNS; i++) {
      const mesa = fs.mkdtempSync(path.join(os.tmpdir(), 'cmw-gl-trace-mesa-'));
      let r;
      try {
        r = await one(base, i, mesa, 'cold');
        if (WARM) { const w = await one(base, i, mesa, 'warm'); warm.push(w); console.log(`[gl_trace] run ${i + 1} warm: rest at page ${w.rest} ms, first picture ${w.pic}, ready ${w.ready}`); }
      } finally { fs.rmSync(mesa, { recursive: true, force: true }); }
      runs.push(r);
      if (i === 0) console.log(`[gl_trace] drawn by: ${r.drawn}`);
      const q = r.press, p = q && `, press: input→handler ${q.inputToHandler} ms, input→moved ${q.inputToMoved} ms (sent→input ${q.sentToInput})`;
      console.log(`[gl_trace] run ${i + 1}: rest at page ${r.rest} ms, ${r.gd.length} fences, ${r.keys.length} first-use states${p || ''}`);
    }
  } finally { server.close(); }
  if (ISOLATE) {
    console.log(`\nthe draw states' first draws, cold (${runs.length} runs; before: P the first picture, R the gauge's ready):\n` + isolateTable(runs));
    if (warm.length) console.log(`\nthe same, warm (the Mesa shader cache of the cold run):\n` + isolateTable(warm));
  }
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
    const cov = S.coverage(S.gapWindows(S.fences(r.gd)), S.linkIntervals(r.linkFences), 1000);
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
    fs.writeFileSync(OUT, JSON.stringify({ dist: DIST, drawn: runs[0].drawn, runs, warm }, null, 1));
  }
})().catch((e) => { console.error(e); process.exit(1); });
