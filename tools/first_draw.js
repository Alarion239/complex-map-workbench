#!/usr/bin/env node
'use strict';
// A first visit up to its first WebGL draw call (#3079, Part of #3065): where the main thread's time goes before the
// first picture other than shader work, a cold pass (a fresh profile) and a warm one (the same profile again), per
// round, as tools/first_visit.js runs its passes (the same Chrome flags, test/regress/perf/cdp.js; the same cold).
//
//   node tools/first_draw.js [--dist DIR] [--page test|pub] [--rounds N] [--clear-metal-cache] [--out FILE]
//
// --dist                this build (default the checkout's dist/)
// --page                test: dist/test.html?glprof&view=steps, first_visit's page, so its first picture drawn (the left
//                       pane's first frame) is read too; pub: the published page (dist/complex-map-workbench.html in the
//                       host's UTF-8 skeleton, as smk_pub.html), which has no hooks (default test)
// --rounds N            cold-and-warm pairs, each on its own fresh profile (default 3)
// --clear-metal-cache   (macOS) empty Chrome's Metal caches before each cold pass; on Linux, lavapipe's shader cache is
//                       put in the round's profile folder (MESA_SHADER_CACHE_DIR), so its cold pass is cold too
// --out FILE            the passes as JSON (default .ci/first_draw.json)
//
// Per pass, in ms from navigation:
// - the page: its bytes as sent (encodedBodySize) and received (responseEnd); DOMContentLoaded's end (dcl);
// - the app's script (the trace's largest EvaluateScript): its start and length, and in it V8's ParseProgram and
//   CompileScript (which holds the parse) and V8.CompileCode (the lazy compiles of the script's own top-level run); V8's lazy
//   compiles after it, before the first draw (V8.CompileCode outside the script's evaluation);
// - the DOMContentLoaded handler (the app's init): its wall time and its thread's CPU time (the rest is the main thread
//   blocked or descheduled: a sync call to the GPU process, such as getContext's, or another process on the CPU);
// - getContext('webgl2') (each call's own time) and the canvas size setters over 2 ms (a resize that waits on the GPU
//   process), both timed in the page;
// - the first WebGL draw call (drawArrays*, drawElements*) and its own time; the WebGL calls' time before it, the
//   compile and link calls (compileShader, linkProgram, their parameter and log reads, useProgram) apart;
// - the animation frame that holds the first draw: its start, its wall time up to the draw, and an estimate of its CPU time
//   up to the draw (the frame's CPU time times the share of its wall time before the draw);
// - long tasks before the first draw (their part before it); the V8 CPU profile's top functions before it, by self and by inclusive time;
// - on the test page, the left pane's first frame drawn (first_visit's "first picture drawn": __cmwPaneStatus('L').t).
// Then a table of each column's median over the rounds, cold and warm.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..');
const { launch, sleep } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const { serve } = require(path.join(ROOT, 'ci', 'lib.js'));

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const DIST = path.resolve(opt('dist', path.join(ROOT, 'dist')));
const PAGE = opt('page', 'test');
const ROUNDS = Math.max(1, +opt('rounds', '3') || 1);
const OUT = path.resolve(opt('out', path.join(ROOT, '.ci', 'first_draw.json')));
const CLEAR_METAL = argv.includes('--clear-metal-cache') && process.platform === 'darwin';
const DRAW_MS = 180000;
if (!['test', 'pub'].includes(PAGE)) { console.error('[first_draw] --page is test or pub'); process.exit(2); }

// Chrome's Metal caches (macOS), as ci/glprof.js and tools/first_visit.js find and empty them
const ls = (d) => { try { return fs.readdirSync(d); } catch (e) { return []; } };
function clearMetal() {
  let C = '';
  try { C = execFileSync('getconf', ['DARWIN_USER_CACHE_DIR'], { encoding: 'utf8' }).trim(); } catch (e) { C = ''; }
  if (!C) return;
  const dirs = [];
  for (const x of ls(path.join(C, 'com.apple.metal'))) if (/chrom/i.test(x)) dirs.push(path.join(C, 'com.apple.metal', x));
  for (const x of ls(C)) if (/chrom/i.test(x)) for (const y of ls(path.join(C, x))) if (/^com\.apple\.metal/.test(y)) dirs.push(path.join(C, x, y));
  for (const d of dirs) { fs.rmSync(d, { recursive: true, force: true }); console.log(`[first_draw] removed Chrome's Metal cache ${d}`); }
}

// the page's side, from its first script on: getContext('webgl2'), the canvas size setters and every WebGL2 method
// timed until the first draw call; long tasks; on the test page, a 50 ms poll of the left pane's first frame
const INJECT = `(() => {
  const T = window.__fd = { first: null, firstName: '', firstMs: 0, gl: 0, comp: 0, calls: 0, ctx: [], size: [], lt: [], paneL: null };
  const COMP = /^(compileShader|linkProgram|getProgramParameter|getShaderParameter|getProgramInfoLog|getShaderInfoLog|useProgram)$/;
  const DRAW = /^draw(Arrays|Elements)/;
  try {
    const P = WebGL2RenderingContext.prototype;
    for (const k of Object.getOwnPropertyNames(P)) {
      const d = Object.getOwnPropertyDescriptor(P, k);
      if (!d || typeof d.value !== 'function' || k === 'constructor') continue;
      const f = d.value, c = COMP.test(k), dr = DRAW.test(k);
      P[k] = function (...a) {
        const t = performance.now();
        try { return f.apply(this, a); } finally {
          const dt = performance.now() - t;
          if (T.first === null) { T.calls++; if (c) T.comp += dt; else T.gl += dt; if (dr) { T.first = t; T.firstName = k; T.firstMs = dt; } }
        }
      };
    }
  } catch (e) { /* no WebGL2 */ }
  try {
    const C = HTMLCanvasElement.prototype, g = C.getContext;
    C.getContext = function (kind, ...a) { const t = performance.now(); try { return g.call(this, kind, ...a); } finally { if (/webgl/.test(kind)) T.ctx.push([kind, Math.round(t), +(performance.now() - t).toFixed(1)]); } };
    for (const k of ['width', 'height']) {
      const d = Object.getOwnPropertyDescriptor(C, k);
      Object.defineProperty(C, k, { get: d.get, set(v) { const t = performance.now(); d.set.call(this, v); const dt = performance.now() - t; if (dt > 2 && T.first === null) T.size.push([k, v, Math.round(t), +dt.toFixed(1)]); }, configurable: true });
    }
  } catch (e) { /* the canvas as is */ }
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) T.lt.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch (e) { /* none */ }
  const tick = () => {
    try { const p = window.__cmwPaneStatus && window.__cmwPaneStatus('L'); if (p && p.t && T.paneL === null) T.paneL = Math.round(p.t); } catch (e) { /* not yet */ }
    if (T.paneL === null) setTimeout(tick, 50);
  };
  setTimeout(tick, 0);
})();`;
const CATS = ['devtools.timeline', 'v8', 'v8.execute', 'disabled-by-default-devtools.timeline', 'disabled-by-default-v8.compile', 'loading', 'toplevel', 'blink.user_timing'];

// a CPU profile's top functions in [from, to] (its clock, µs): by self time, and by inclusive time (each function once a
// sample, however deep it recurs)
function cpuTop(p, from, to, n = 12) {
  const byId = new Map(p.nodes.map((x) => [x.id, x])), parent = new Map();
  for (const x of p.nodes) for (const c of x.children || []) parent.set(c, x.id);
  const name = (x) => { const f = x.callFrame; return `${f.functionName || '(anon)'}:${f.lineNumber + 1}`; };
  const self = new Map(), incl = new Map();
  let t = p.startTime;
  p.samples.forEach((id, i) => {
    const dt = (p.timeDeltas[i] || 0) / 1000;
    t += p.timeDeltas[i] || 0;
    if (t < from || t > to) return;
    const k0 = name(byId.get(id));
    self.set(k0, (self.get(k0) || 0) + dt);
    const seen = new Set();
    for (let x = id; x != null; x = parent.get(x)) {
      const f = byId.get(x).callFrame;
      if (!f.url && !f.functionName) continue;
      const k = name(byId.get(x));
      if (!seen.has(k)) { seen.add(k); incl.set(k, (incl.get(k) || 0) + dt); }
    }
  });
  const top = (m) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => [k, Math.round(v)]);
  return { self: top(self), incl: top(incl) };
}

// the renderer's main thread up to the first draw, from the trace's events
function traceOf(events, url, firstAt) {
  const nav = events.find((e) => e.name === 'navigationStart' && e.args && e.args.data && String(e.args.data.documentLoaderURL || '').startsWith(url));
  if (!nav) return null;
  const pid = nav.pid, tid = nav.tid, o = nav.ts, until = o + firstAt * 1000;
  const main = events.filter((e) => e.pid === pid && e.tid === tid && e.ph === 'X' && e.ts >= o);
  const ms = (us) => Math.round(us / 1000);
  const inside = (e, a) => e.ts >= a.ts && e.ts + (e.dur || 0) <= a.ts + a.dur;
  const sum = (list) => ms(list.reduce((s, e) => s + (e.dur || 0), 0));
  const script = main.filter((e) => e.name === 'EvaluateScript').sort((a, b) => b.dur - a.dur)[0] || null;
  const before = main.filter((e) => e.ts <= until);
  // V8's events of a name inside the app's script (inScript) or outside it, each counted once: none inside another of its
  // name, and V8.CompileCode none inside CompileScript (whose compile can hold it)
  const v8 = (name, inScript) => {
    const of = before.filter((e) => e.name === name && (!script || inside(e, script) === inScript));
    const outer = before.filter((e) => e.name === 'V8.CompileScript');
    return sum(of.filter((e) => !of.some((f) => f !== e && inside(e, f)) && (name !== 'V8.CompileCode' || !outer.some((f) => inside(e, f)))));
  };
  const dcl = main.find((e) => e.name === 'EventDispatch' && e.args && e.args.data && e.args.data.type === 'DOMContentLoaded') || null;
  const raf = main.filter((e) => e.name === 'FireAnimationFrame' && e.ts <= until && e.ts + e.dur >= until)[0] || null;
  return {
    origin: o, until, pid, tid,
    script: script && { at: ms(script.ts - o), ms: ms(script.dur), parse: v8('V8.ParseProgram', true), compile: v8('V8.CompileScript', true), lazy: v8('V8.CompileCode', true) },
    lazyCompile: v8('V8.CompileCode', false),
    init: dcl && { at: ms(dcl.ts - o), ms: ms(dcl.dur), cpu: ms(dcl.tdur || 0) },
    frame: raf && { at: ms(raf.ts - o), toDraw: ms(until - raf.ts), cpu: ms((raf.tdur || 0) * Math.min(1, (until - raf.ts) / raf.dur)) },
    layout: sum(before.filter((e) => e.name === 'Layout')), gc: sum(before.filter((e) => /^(MinorGC|MajorGC)$/.test(e.name))),
  };
}

async function pass(base, file, profile, label) {
  const B = await launch({ cache: profile, inject: INJECT });
  const r = { label };
  try {
    const events = [];
    const off = B.on((m) => { if (m.method === 'Tracing.dataCollected') for (const e of m.params.value) events.push(e); });
    let done = null;
    const traced = new Promise((res) => { done = res; });
    const offEnd = B.on((m) => { if (m.method === 'Tracing.tracingComplete') done(); });
    await B.send('Tracing.start', { traceConfig: { includedCategories: CATS }, transferMode: 'ReportEvents' });
    await B.send('Profiler.enable'); await B.send('Profiler.setSamplingInterval', { interval: 200 }); await B.send('Profiler.start');
    const url = base + file;
    await B.nav(url);
    await B.until('window.__fd && window.__fd.first !== null', DRAW_MS, 50);
    if (PAGE === 'test') { try { await B.until('window.__fd.paneL !== null', 60000, 50); } catch (e) { r.paneTimedOut = true; } }
    await sleep(300);
    const prof = (await B.send('Profiler.stop')).profile;
    await B.send('Tracing.end');
    await Promise.race([traced, sleep(30000)]);
    off(); offEnd();
    const fd = await B.ev('window.__fd');
    r.renderer = await B.ev(`(() => { const g = document.createElement('canvas').getContext('webgl2'), x = g && g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; })()`);
    r.nav = await B.ev(`(() => { const n = performance.getEntriesByType('navigation')[0] || {}; return { bytes: n.encodedBodySize, decoded: n.decodedBodySize, responseEnd: Math.round(n.responseEnd || 0), dcl: Math.round(n.domContentLoadedEventEnd || 0) }; })()`);
    const tr = traceOf(events, url, fd.first);
    r.firstDraw = Math.round(fd.first); r.firstCall = [fd.firstName, +fd.firstMs.toFixed(1)];
    r.gl = { calls: fd.calls, ms: Math.round(fd.gl), compileLink: Math.round(fd.comp) };
    r.getContext = fd.ctx; r.sizeSet = fd.size; r.long = fd.lt.filter((x) => x[0] <= fd.first).map((x) => [x[0], Math.round(Math.min(x[1], fd.first - x[0]))]);
    if (PAGE === 'test') r.paneL = fd.paneL;
    if (tr) {
      Object.assign(r, { script: tr.script, lazyCompile: tr.lazyCompile, init: tr.init, frame: tr.frame, layout: tr.layout, gc: tr.gc });
      r.cpu = cpuTop(prof, tr.origin, tr.until);
    } else r.traceMissing = true;
  } finally { await B.close(); }
  return r;
}

// the columns of the medians' table: [name, the pass's value]
const COLS = [
  ['first WebGL draw call', (r) => r.firstDraw],
  ['left pane first frame drawn (test page)', (r) => (r.paneL == null ? null : r.paneL)],
  ['page received (responseEnd)', (r) => r.nav.responseEnd],
  ['DOMContentLoaded end', (r) => r.nav.dcl],
  ['app script: starts at', (r) => r.script && r.script.at],
  ['app script: EvaluateScript', (r) => r.script && r.script.ms],
  ['… V8 ParseProgram', (r) => r.script && r.script.parse],
  ['… V8 CompileScript (its parse included)', (r) => r.script && r.script.compile],
  ['… V8 CompileCode (its top-level run\'s lazy compiles)', (r) => r.script && r.script.lazy],
  ['V8 lazy compiles after the script, before the draw', (r) => r.lazyCompile],
  ['init (DOMContentLoaded handler): wall', (r) => r.init && r.init.ms],
  ['… its CPU', (r) => r.init && r.init.cpu],
  ['getContext(webgl2), first call', (r) => (r.getContext[0] ? r.getContext[0][2] : null)],
  ['canvas size setters over 2 ms', (r) => Math.round(r.sizeSet.reduce((s, x) => s + x[3], 0))],
  ['first frame up to the draw: wall', (r) => r.frame && r.frame.toDraw],
  ['… its CPU (pro-rata estimate)', (r) => r.frame && r.frame.cpu],
  ['WebGL calls before the draw (not compile/link)', (r) => r.gl.ms],
  ['compile and link calls before the draw', (r) => r.gl.compileLink],
  ['Layout before the draw', (r) => r.layout],
  ['GC before the draw (MinorGC, MajorGC)', (r) => r.gc],
  ['long tasks before the draw', (r) => Math.round(r.long.reduce((s, x) => s + x[1], 0))],
];
const median = (xs) => { const v = xs.filter((x) => Number.isFinite(x)).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : null; };

(async () => {
  // (the published page in the host's skeleton, beside the build, as ci/browser_suites.js's smk_pub.html)
  let dir = DIST, file = 'test.html?glprof&view=steps', tmp = null;
  if (PAGE === 'pub') {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cmw-first-draw-page-'));
    fs.writeFileSync(path.join(tmp, 'p.html'), '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"></head><body>\n'
      + fs.readFileSync(path.join(DIST, 'complex-map-workbench.html'), 'utf8') + '</body></html>\n');
    dir = tmp; file = 'p.html';
  }
  const { server, base } = await serve(dir);
  const res = [];
  try {
    for (let i = 0; i < ROUNDS; i++) {
      const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'cmw-first-draw-'));
      process.env.MESA_SHADER_CACHE_DIR = path.join(profile, 'mesa');
      for (const side of ['cold', 'warm']) {
        if (side === 'cold' && CLEAR_METAL) clearMetal();
        const r = await pass(base, file, profile, `${side} ${i + 1}`);
        res.push(r);
        const s = r.script || {}, n = r.init || {}, f = r.frame || {};
        console.log(`[first_draw] ${r.label}: ${r.renderer}${r.traceMissing ? ' (no trace)' : ''}`);
        console.log(`  first draw ${r.firstDraw} (${r.firstCall[0]}${r.paneL != null ? `; left pane's first frame ${r.paneL}` : ''}); page ${r.nav.bytes} B at ${r.nav.responseEnd}, DOMContentLoaded ${r.nav.dcl}`);
        console.log(`  script at ${s.at}: ${s.ms} ms (parse ${s.parse}, compile ${s.compile}, lazy ${s.lazy}); lazy compiles after ${r.lazyCompile}; init ${n.ms} ms (CPU ${n.cpu}); getContext ${r.getContext.map((x) => x[2]).join(', ')} ms; size setters ${r.sizeSet.map((x) => `${x[0]} ${x[3]}`).join(', ') || 'none'}; first frame to the draw ${f.toDraw} ms (CPU ${f.cpu})`);
        if (r.cpu) console.log(`  CPU self: ${r.cpu.self.slice(0, 6).map((x) => `${x[0]} ${x[1]}`).join(', ')}`);
      }
      fs.rmSync(profile, { recursive: true, force: true });
    }
  } finally { server.close(); if (tmp) fs.rmSync(tmp, { recursive: true, force: true }); }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({ page: PAGE, dist: DIST, passes: res }, null, 1));
  const rows = ['| ms (medians of ' + ROUNDS + ') | cold | warm |', '|---|---|---|'];
  for (const [name, f] of COLS) rows.push(`| ${name} | ${median(res.filter((r) => r.label.startsWith('cold')).map(f))} | ${median(res.filter((r) => r.label.startsWith('warm')).map(f))} |`);
  console.log(`\n${rows.join('\n')}\n`);
  console.log(`[first_draw] wrote ${OUT}`);
})().catch((e) => { console.error(e); process.exit(2); });
