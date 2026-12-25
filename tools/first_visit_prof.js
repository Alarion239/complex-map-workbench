#!/usr/bin/env node
'use strict';
// The first-visit profile (#3065, #3668): the default page in the steps view from navigation to its first complete picture and a full Play
// gauge, then the first glide; cold and warm passes, each its own fresh profile, with the viewport, the page's own timings and the WebGL
// context's creation recorded:
//
//   [VW=1440 VH=900 DPR=1] [WARM=1] node tools/first_visit_prof.js [--dist DIR] [--rounds N] [--paired N --vs DIST2 [--need-renderer TEXT] [--press-at MS [--hover-before MS]]] [--mark gauge|responsive] [--scope all|in] [--example N] [--url-hash HASH | --link-example N] [--kit] [--no-glide] [--clear-metal-cache] [--out FILE]
//
// VW, VH, DPR   the window's size and device pixel ratio (default 1440 x 900 at 1)
// WARM=1        a worker makes a WebGL2 context on an OffscreenCanvas at the page's start, to see whether the browser's GPU process is up
//               by the time the page asks for its own (the cold getContext of a Metal GPU process: 523 ms on the M4, #2787 Row AG)
// Two completes: marks.pictureL, "picture complete" (nothing on screen pending, compiling or inexact), and marks.doneL, which also
// waits for every link to land, the Play set's included; "Play ready" is marks.gauge. marks.responsive (tools/fv_marks.js): when the main thread is free of the
// long tasks that start with that reading, which a 1.4 s blit that follows or precedes it moves into or out of marks.gauge by the poll's phase.
// Per pass: start.nav (the navigation entry's response, DOM interactive and content loaded, first
// contentful paint), start.metrics (Performance.getMetrics: script, compile and layout seconds), start.longList (each long task's start
// and length), start.ctx (each getContext: type, start, ms) and start.tl (the 50 ms poll: the left pane's frame status, the links
// pending, the glide).
// The page's side wraps every WebGL2 method and the 2D drawImage to time it: that adds JS time to each call (the paired differences of two
// builds are unaffected, the absolute times of a build are a little longer than unwrapped ones). --need-renderer and --mark act only with
// --paired N --vs DIST2.
const fs = require('fs');
const os = require('os');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const { launch, sleep } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const { serve } = require(path.join(ROOT, 'ci', 'lib.js'));
const SC = require(path.join(ROOT, 'ci', 'steps_scenes.js'));
const { responsiveAt, tailLong } = require('./fv_marks.js');

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const DIST = path.resolve(opt('dist', path.join(ROOT, 'dist')));
const ROUNDS = Math.max(1, +opt('rounds', '2') || 1);
const OUT = path.resolve(opt('out', path.join(ROOT, '.ci', 'first_visit.json')));
const PAIRED = +opt('paired', '0') || 0;
// --paired N --vs DIST2: N pairs of cold passes of the plain page in --dist (A) and in DIST2 (B), the order flipping from pair to pair, each a fresh
// profile: the paired differences of "Play ready" (A minus B), their median and how many pairs B wins (the gate of a change to the first visit's
// programs: a median of at least 500 ms and 9 of 12 pairs); B's carried draws by program variant (GLR.leanStats) are printed per pair
const VS = opt('vs', '');
// --scope all|in: the steps view's scope asked for at the page's first hook (Everywhere or Inside regions) instead of the page's own, for a first visit under it
// --example N: example N loaded once the hooks are up (__cmwExample, then the steps view on its first plane with the scope, as
// tools/probes/gl_trace.js does); the marks are then reset and count only the left pane's frames drawn after the load (start.exampleAt)
const EXAMPLE = opt('example', null);
// --mark gauge|responsive: the mark the paired differences are taken of (default gauge, the page's first reading of the full gauge; responsive: tools/fv_marks.js)
const MARK = opt('mark', 'gauge');
// (the scope the page's first hook is asked for: null leaves the page's own)
const SCOPE = opt('scope', null);
if (SCOPE && !['all', 'in'].includes(SCOPE)) throw new Error('--scope: all or in');
if (!['gauge', 'responsive'].includes(MARK)) throw new Error('--mark: gauge or responsive');
// --need-renderer TEXT (with --vs): a pass whose renderer string does not hold TEXT ("Vulkan 1.4.318") ends the run, so no pair is timed on another driver; a pair in which a pass
// timed out is run again in its own slot (once)
const NEED = opt('need-renderer', '');
// --url-hash HASH: a first visit by a link, the page's url ending in HASH (#cmw=...); --link-example N: the hash is the share link of example N
// (__cmwExample(N), its figure encoded as Copy link encodes it), made once in the --dist build before the passes. A link's page may open in a
// second document (a reload): its marks are counted from the navigation (start.navOffset, the final document's timeOrigin after it, is added)
let HASH = opt('url-hash', '');
// --kit: draw with the browser suites' renderer (test/cdp_kit/renderer.js: lavapipe where the machine has it) instead of the platform's
const KIT = argv.includes('--kit');
// --no-glide: each pass ends at its start's marks, with no Play after them (the paired differences read only the start)
const NO_GLIDE = argv.includes('--no-glide');
const LINK_EX = opt('link-example', null);
if (HASH && !/^#/.test(HASH)) HASH = '#' + HASH;
const CLEAR_METAL = argv.includes('--clear-metal-cache') && process.platform === 'darwin';
// --press-at MS (with --paired N --vs DIST2, #4042): Play pressed by the hook (__cmwSteps({ play: 1 }), no pointer event) MS after the page's
// first full gauge (the in-page poll's marks.gauge), and the glide to the last plane timed by requestAnimationFrame: press to first motion (the
// first frame whose place moved), the first moved frame's hold (the gap from it to the next frame) and the worst frame gap from the first motion
// to the glide's end. The pairs' differences are printed per measure as B minus A, with their median, how many pairs B wins, and their SD (the
// A/A spread when DIST2 is the same build). --hover-before MS: a pointermove dispatched on the window MS before the press (an info arm: the
// page's last input). Each pass waits for no other headless Chrome on the machine and for the load guard (ci/perf_busy.js's quietWait)
const PRESS_AT = opt('press-at', null), HOVER_BEFORE = opt('hover-before', null);
const START_MS = 180000, GLIDE_MS = 600000;

// Chrome's Metal caches (macOS): ci/lib.js's clearMetal empties them and says what it removed, or that it found none
const clearMetal = () => require(path.join(ROOT, 'ci', 'lib.js')).clearMetal('first_visit');
// the page's side, from its first script on: every WebGL2 method and the 2D drawImage timed, long tasks, and a 50 ms
// poll of the left pane, the frame's status, the links pending, the gauge's parts and the glide
const INJECT = `(() => {
  const T = window.__fv = { gl: {}, lt: [], marks: {}, parts: {}, tl: [] };
  T.ctx = [];
  try { const gc = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (...a) { const t = performance.now(); const r = gc.apply(this, a); T.ctx.push([String(a[0]), Math.round(t), +(performance.now() - t).toFixed(1)]); return r; }; } catch (e) {}
  ${process.env.WARM === '1' ? "try { const w = new Worker(URL.createObjectURL(new Blob(['const c = new OffscreenCanvas(1, 1); c.getContext(\"webgl2\"); postMessage(1)']))); T.worker = 1; } catch (e) { T.worker = 0; }" : ''}
  const time = (k, f) => function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { const dt = performance.now() - t, s = T.gl[k] || (T.gl[k] = [0, 0, 0]); s[0]++; s[1] += dt; if (dt > s[2]) s[2] = dt; } };
  try { const P = WebGL2RenderingContext.prototype; for (const k of Object.getOwnPropertyNames(P)) { const d = Object.getOwnPropertyDescriptor(P, k); if (d && typeof d.value === 'function' && k !== 'constructor') P[k] = time(k, d.value); } } catch (e) {}
  try { const P = CanvasRenderingContext2D.prototype; P.drawImage = time('2d.drawImage', P.drawImage); } catch (e) {}
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) T.lt.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch (e) {}
  const tick = () => {
    const now = Math.round(performance.now());
    let q = null, L = null, F = -1;
    try { q = window.__cmwSteps ? window.__cmwSteps() : null; } catch (e) { q = null; }
    try { const p = window.__cmwPaneStatus && window.__cmwPaneStatus('L'); L = p ? [p.t ? Math.round(p.t) : 0, p.pending ? 1 : 0, p.compiling ? 1 : 0, p.exact || 0] : null; } catch (e) { L = null; }
    try { const f = GLR.frameStatus(); F = (f.pending ? 1 : 0) + (f.compiling ? 2 : 0) + (f.waiting ? 4 : 0) + (f.refining ? 8 : 0); } catch (e) { F = -1; }
    const pend = window.GLR && typeof GLR.pendingLinks === 'number' ? GLR.pendingLinks : -1, g = q && q.glide;
    if (L && L[0] && L[0] <= (T.after || 0)) L = null;
    if (L && L[0] && !T.marks.firstL) { T.marks.firstL = now; T.marks.firstLDrawn = L[0]; }
    // (the picture complete: nothing pending, compiling or inexact for what is on screen, whatever links are still pending; doneL: that, and
    // every link landed, the Play set's too)
    if (L && L[0] && !L[1] && !L[2] && !L[3] && F === 0 && !T.marks.pictureL) { T.marks.pictureL = now; T.marks.pictureLDrawn = L[0]; T.glPic = JSON.parse(JSON.stringify(T.gl)); }
    if (L && L[0] && !L[1] && !L[2] && !L[3] && F === 0 && pend === 0 && !T.marks.doneL) { T.marks.doneL = now; T.marks.doneLDrawn = L[0]; }
    if (q && q.ready) {
      if (q.ready.ready && !T.marks.gauge && (!T.after || T.marks.pictureL)) T.marks.gauge = now;
      for (const [k, v] of Object.entries(q.ready.parts || {})) { const full = v.total > 0 && v.done >= v.total, s = T.parts[k] || (T.parts[k] = { full: null, total: 0 }); if (full && s.full == null) s.full = now; if (!full) s.full = null; s.total = Math.max(s.total, v.total); }
    }
    T.tl.push([now, L, F, pend, g ? [g.path, +(g.u || 0).toFixed(3)] : null, q && q.moving ? 1 : 0]);
    if (window.__fvPressAt != null && T.marks.gauge && !T.pressArmed) {
      T.pressArmed = 1;
      const at = T.marks.gauge + window.__fvPressAt, P = T.press = { at, frames: [] };
      if (window.__fvHoverBefore != null) setTimeout(() => window.dispatchEvent(new PointerEvent('pointermove', { clientX: 5, clientY: 5 })), Math.max(0, at - window.__fvHoverBefore - performance.now()));
      setTimeout(() => {
        P.x0 = __cmwSvX(); P.t0 = performance.now(); __cmwSteps({ play: 1 });
        const fr = (t) => { const x = __cmwSvX(); P.frames.push([performance.now(), x]); if (P.t1 == null && x > P.x0 + 0.001) P.t1 = P.frames[P.frames.length - 1][0]; if (!P.end) requestAnimationFrame(fr); };
        requestAnimationFrame(fr);
      }, Math.max(0, at - performance.now()));
    }
    setTimeout(tick, 50);
  };
  setTimeout(tick, 0);
  window.__fvGl = () => { const g = T.gl; T.gl = {}; return g; };
})();`;

const glSum = (g) => {
  let calls = 0, ms = 0;
  for (const v of Object.values(g)) { calls += v[0]; ms += v[1]; }
  return { calls, ms: Math.round(ms), top: Object.entries(g).sort((a, b) => b[1][1] - a[1][1]).slice(0, 6).map(([k, v]) => [k, v[0], Math.round(v[1]), Math.round(v[2])]) };
};
// a CPU profile's top self times by function, and the time sampled
function selfTimes(p) {
  const byId = new Map(p.nodes.map((n) => [n.id, n])), self = new Map();
  p.samples.forEach((id, i) => { const f = byId.get(id).callFrame, k = `${f.functionName || '(anon)'} ${f.url.split('/').pop().split('?')[0]}:${f.lineNumber + 1}`; self.set(k, (self.get(k) || 0) + (p.timeDeltas[i] || 0) / 1000); });
  const all = [...self].sort((a, b) => b[1] - a[1]);
  return { ms: Math.round(all.reduce((s, x) => s + x[1], 0)), top: all.slice(0, 15).map(([k, v]) => [k, Math.round(v)]) };
}
const LINKS = 'GLR.profile().map((x) => [x.name, x.inv ? 1 : 0, x.vs + x.fs, Math.round(x.t0), x.ms == null ? null : Math.round(x.ms), x.key])';
const longSum = (l) => ({ n: l.length, ms: l.reduce((s, x) => s + x[1], 0), max: Math.max(0, ...l.map((x) => x[1])) });
// the median of a (the mean of the middle two for an even count; null for none)
const med = (a) => { const x = a.slice().sort((p, q) => p - q), k = x.length; return k ? (k % 2 ? x[k >> 1] : (x[k / 2 - 1] + x[k / 2]) / 2) : null; };

async function pass(base, profile, label) {
  const B = await launch({ cache: profile, inject: INJECT, width: +(process.env.VW || 1440), height: +(process.env.VH || 900), dpr: +(process.env.DPR || 1), kit: KIT });
  const r = { label };
  try {
    const prof = async (on) => { if (on) { await B.send('Profiler.enable'); await B.send('Profiler.setSamplingInterval', { interval: 500 }); await B.send('Profiler.start'); return null; } return selfTimes((await B.send('Profiler.stop')).profile); };
    await prof(true);
    const navAt = Date.now();
    await B.nav(`${base}test.html?glprof&view=steps&ns=fv${Date.now()}${HASH}`);
    // (a link: the page that opened it, its hash gone and its cmw-opened key read by its start-up; a call that a reload cuts off is asked again)
    const up = HASH ? 'typeof __cmwSteps === "function" && !!window.GLR && !/[#&]cmw=/.test(location.hash) && !Object.keys(sessionStorage).some((k) => /^cmw-opened/.test(k))' : 'typeof __cmwSteps === "function" && !!window.GLR';
    for (const t0 = Date.now(); !(await B.ev(up).catch(() => false)); await sleep(50)) if (Date.now() - t0 > START_MS) throw new Error(`${label}: the page did not start within ${START_MS} ms`);
    r.navType = await B.ev("(performance.getEntriesByType('navigation')[0] || {}).type || ''");
    const navOffset = HASH ? Math.round((await B.ev('performance.timeOrigin')) - navAt) : 0;
    if (EXAMPLE != null) {
      r.start = { exampleAt: await B.ev(`(__fv.after = performance.now(), __fv.marks = {}, __fv.parts = {}, __fv.glEx = JSON.parse(JSON.stringify(__fv.gl)), __cmwExample(${+EXAMPLE}), Math.round(__fv.after))`) };
      await B.ev(`(__cmwSteps({ scope: ${JSON.stringify(SCOPE || 'all')}, surf: 'plane', go: 0, now: true }), 1)`);
    } else if (SCOPE) await B.ev(`(__cmwSteps({ scope: ${JSON.stringify(SCOPE)} }), 1)`);
    r.renderer = await B.ev(`(() => { const g = document.createElement('canvas').getContext('webgl2'), x = g && g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; })()`);
    r.parallelCompile = await B.ev(`(() => { const g = document.createElement('canvas').getContext('webgl2'); return !!(g && g.getExtension('KHR_parallel_shader_compile')); })()`);
    const t0 = Date.now();
    for (;;) {
      const [m, ready] = JSON.parse(await B.ev('JSON.stringify([__fv.marks, (() => { try { return __cmwSteps().ready.ready; } catch (e) { return false; } })()])'));
      if (m.doneL && ready) break;
      if (Date.now() - t0 > START_MS) { r.startTimedOut = true; break; }
      await sleep(100);
    }
    // (the loop above reads the gauge itself, which the in-page poll, every 50 ms, may not have marked yet: a pass that ends there has no mark)
    if (!r.startTimedOut) await B.until('!!__fv.marks.gauge', 3000, 20).catch(() => { r.gaugeUnmarked = true; });   // (a dead poll leaves the pass without the mark, as a pass that never reached a full gauge: its pair is run again)
    r.start = {
      navOffset,
      exampleAt: r.start ? r.start.exampleAt : null, glPic: glSum(await B.ev('__fv.glPic || {}')), glEx: glSum(await B.ev('__fv.glEx || {}')),
      dcl: await B.ev("Math.round((performance.getEntriesByType('navigation')[0] || {}).domContentLoadedEventEnd || 0)"),
      marks: await B.ev('__fv.marks'), parts: await B.ev('__fv.parts'),
      gl: glSum(await B.ev('__fvGl()')), long: longSum(await B.ev('__fv.lt.slice()')), longList: await B.ev('__fv.lt.slice()'), nav: await B.ev("(() => { const n = performance.getEntriesByType('navigation')[0] || {}; return { rs: Math.round(n.responseStart || 0), re: Math.round(n.responseEnd || 0), di: Math.round(n.domInteractive || 0), dcl: Math.round(n.domContentLoadedEventEnd || 0), load: Math.round(n.loadEventEnd || 0), fcp: Math.round((performance.getEntriesByName('first-contentful-paint')[0] || {}).startTime || 0) }; })()"), metrics: Object.fromEntries(((await B.send('Performance.getMetrics')).metrics || []).filter((m) => /Duration|Count|Layout|Script/.test(m.name)).map((m) => [m.name, +(+m.value).toFixed(3)])), cpu: await prof(false), links: await B.ev(LINKS), tl: await B.ev('__fv.tl.slice()'), ctx: await B.ev('__fv.ctx'), worker: await B.ev('__fv.worker'),
    };
    r.lean = await B.ev('window.GLR && GLR.leanStats ? GLR.leanStats() : null');
    // Play from the first plane, at rest, pressed by the hook (SC.glide): its times are hook-timed, from the evaluation that calls it, not an
    // input's timeStamp, so they are no press bar (the input-timed press is tools/probes/press_3630_now.js (PR #3698)'s). The page rests first (1.5 s, the long
    // tasks of what it still finishes are reported by the observer asynchronously), then the long tasks are read once more, before the profiler
    // starts (its own start is no tail), for the marks: a freeze that came after the loop above broke is in them, and the press's own stalls are not
    await sleep(1500);
    const nLinks = r.start.links.length;
    await B.ev('__fv.tl.length = 0, 1');
    const lt = await B.ev('__fv.lt.slice()'), nLong = lt.length;
    await prof(true);
    const tp = await B.ev('Math.round(performance.now())');
    r.start.longList = lt;
    r.start.marks.responsive = responsiveAt(r.start.marks.gauge, lt);
    const tail = tailLong(r.start.marks.responsive, lt, tp);
    r.start.marks.tailLong = tail.ms; r.start.marks.tailCovered = tail.covered;
    if (NO_GLIDE) { await prof(false); return r; }
    await B.ev(SC.glide('last'));
    const tg = Date.now();
    for (;;) {
      if (await B.ev('(() => { const q = __cmwSteps(); return !q.moving && q.x > 0.5 && !!q.glide; })()')) break;
      if (Date.now() - tg > GLIDE_MS) { r.glideTimedOut = true; break; }
      await sleep(200);
    }
    const cpu = await prof(false), tl = await B.ev('__fv.tl.slice()');
    const first = (f) => { const e = tl.find(f); return e ? e[0] - tp : null; };
    r.glide = {
      moving: first((e) => e[5] === 1), firstFrame: first((e) => e[4] && e[4][1] > 0), firstInverse: first((e) => e[4] && e[4][0] === 'inverse'),
      firstExact: first((e) => e[4] && e[4][0] === 'inverse' && e[1] && !e[1][1] && !e[1][2] && !e[1][3] && e[2] === 0),
      end: (await B.ev('Math.round(performance.now())')) - tp, paths: [...new Set(tl.filter((e) => e[4]).map((e) => e[4][0]))],
      gl: glSum(await B.ev('__fvGl()')), long: longSum((await B.ev('__fv.lt.slice()')).slice(nLong)), cpu, links: (await B.ev(LINKS)).slice(nLinks),
    };
  } finally { await B.close(); }
  return r;
}

// (no other headless Chrome on the machine, then the load guard: ci/perf_busy.js's quietWait under its defaultLoadMax)
async function quiet() {
  const { spawnSync } = require('child_process'), busy = require(path.join(ROOT, 'ci', 'perf_busy.js'));
  for (let t = Date.now(); spawnSync('pgrep', ['-f', 'chrom(e|ium).*--headless']).status === 0;) { if (Date.now() - t > 1800000) throw new Error('another headless Chrome ran for 30 min'); await sleep(5000); }
  return busy.quietWait({ limit: busy.defaultLoadMax(os.cpus().length), log: () => {} });
}
// a press-at pass (--press-at): the page to its first full gauge, Play pressed by the hook PRESS_AT ms later, the glide to its end
async function pressPass(base, profile, label) {
  const B = await launch({ cache: profile, inject: `window.__fvPressAt = ${+PRESS_AT};${HOVER_BEFORE != null ? ` window.__fvHoverBefore = ${+HOVER_BEFORE};` : ''}\n${INJECT}`, width: +(process.env.VW || 1440), height: +(process.env.VH || 900), dpr: +(process.env.DPR || 1), kit: KIT });
  const r = { label };
  try {
    await B.nav(`${base}test.html?glprof&view=steps&ns=fv${Date.now()}`);
    await B.until('typeof __cmwSteps === "function" && !!window.GLR', START_MS, 50);
    r.renderer = await B.renderer('');
    r.parallelCompile = await B.ev(`(() => { const g = document.createElement('canvas').getContext('webgl2'); return !!(g && g.getExtension('KHR_parallel_shader_compile')); })()`);
    try { await B.until('!!(__fv.press && __fv.press.t1 != null)', START_MS, 100); } catch (e) { r.startTimedOut = true; return r; }
    const tg = Date.now();
    for (;;) {
      if (await B.ev('(() => { const q = __cmwSteps(); return !q.moving && !q.play && q.x > 0.5; })()')) break;
      if (Date.now() - tg > GLIDE_MS) { r.glideTimedOut = true; break; }
      await sleep(200);
    }
    const P = await B.ev('(__fv.press.end = performance.now(), __fv.press)');
    const f = P.frames, i1 = f.findIndex((x) => x[0] === P.t1);
    let worst = 0;
    for (let i = i1 + 1; i < f.length; i++) worst = Math.max(worst, f[i][0] - f[i - 1][0]);
    r.gauge = await B.ev('__fv.marks.gauge');
    r.press = { late: Math.round(P.t0 - P.at), toMotion: Math.round(P.t1 - P.t0), hold: i1 + 1 < f.length ? Math.round(f[i1 + 1][0] - P.t1) : null, worst: Math.round(worst), frames: f.length - i1 };
  } finally { await B.close(); }
  return r;
}
(async () => {
  const { server, base } = await serve(DIST);
  const res = [];
  try {
    if (LINK_EX != null) {
      const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'cmw-first-visit-link-'));
      const B = await launch({ cache: profile, width: +(process.env.VW || 1440), height: +(process.env.VH || 900), dpr: +(process.env.DPR || 1), kit: KIT });
      try {
        await B.nav(`${base}test.html?view=steps&ns=fvlink${Date.now()}`);
        await B.until('typeof __cmwExample === "function" && typeof __cmwSteps === "function" && !!window.GLR', START_MS, 50);
        await B.ev(`__cmwExample(${+LINK_EX})`);
        await B.until('(() => { try { const q = __cmwSteps(); return q.adopted && !q.moving; } catch (e) { return false; } })()', START_MS, 100);
        await B.ev('Params.encodeLink(__cmwP().figure).then((p) => { window.__fvLink = p; }), 1');
        HASH = '#cmw=' + await B.until('window.__fvLink', 15000, 50);
      } finally { await B.close(); }
      console.log(`[first_visit] the link of example ${LINK_EX}: ${HASH.length - 5} characters: ${HASH}`);
    }
    if (PAIRED && !VS) throw new Error('--paired N needs --vs DIST2 (--need-renderer and --mark act only with --vs)');
    if (PAIRED && VS && PRESS_AT != null) {
      const other = await serve(path.resolve(VS)), bases = { A: base, B: other.base }, M = ['toMotion', 'hold', 'worst'], D = { toMotion: [], hold: [], worst: [] };
      try {
        for (let i = 0; i < PAIRED; i++) {
          let got = {};
          for (let attempt = 0; attempt < 2; attempt++) {
            got = {};
            for (const v of (i % 2 ? ['B', 'A'] : ['A', 'B'])) {
              const q = await quiet();
              const profileV = fs.mkdtempSync(path.join(os.tmpdir(), 'cmw-first-visit-'));
              process.env.MESA_SHADER_CACHE_DIR = path.join(profileV, 'mesa');
              const r = await pressPass(bases[v], profileV, `pair ${i + 1} ${v}`);
              fs.rmSync(profileV, { recursive: true, force: true });
              r.load = q;
              res.push(r);
              if (NEED && !String(r.renderer).includes(NEED)) throw new Error(`pair ${i + 1} ${v}: drawn by "${r.renderer}", not "${NEED}": the run is void`);
              if (i === 0 && v === 'A') console.log(`[first_visit] drawn by: ${r.renderer}${r.parallelCompile ? '' : ' (no parallel compile)'}`);
              got[v] = r.press && !r.glideTimedOut && r.press.hold != null ? r.press : null;
              console.log(`[first_visit] pair ${i + 1} ${v}: Play ready ${r.gauge}, pressed +${PRESS_AT} (late ${r.press ? r.press.late : '-'}), to motion ${r.press ? r.press.toMotion : '-'}, first frame hold ${r.press ? r.press.hold : '-'}, worst frame ${r.press ? r.press.worst : '-'} (${r.press ? r.press.frames : 0} frames)${r.startTimedOut || r.glideTimedOut ? ' (timed out)' : ''} | load ${q.before.toFixed(1)}${q.waitedMs ? ` waited ${Math.round(q.waitedMs / 1000)} s` : ''}${q.quiet ? '' : ' BUSY'}`);
            }
            if (got.A && got.B) break;
            if (!attempt) console.log(`[first_visit] pair ${i + 1}: a pass did not time its glide; the pair is run again in its slot`);
          }
          if (got.A && got.B) for (const m of M) D[m].push(got.B[m] - got.A[m]);
          else console.log(`[first_visit] pair ${i + 1} left out: a pass did not time its glide`);
        }
      } finally { other.server.close(); }
      const sd = (a) => { const m = a.reduce((s, x) => s + x, 0) / a.length; return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, a.length - 1)); };
      for (const m of M) console.log(`[first_visit] ${m}, B minus A (ms): median ${med(D[m])}, B lower in ${D[m].filter((d) => d < 0).length} of ${D[m].length}, SD ${sd(D[m]).toFixed(1)}; ${D[m].join(' ')}`);
      fs.mkdirSync(path.dirname(OUT), { recursive: true });
      fs.writeFileSync(OUT, JSON.stringify({ vs: { A: path.resolve(DIST), B: path.resolve(VS) }, pressAt: +PRESS_AT, hoverBefore: HOVER_BEFORE, diffs: D, passes: res }, null, 1));
      return;
    }
    if (PAIRED && VS) {
      const other = await serve(path.resolve(VS)), bases = { A: base, B: other.base };
      const diffs = [], arms = { A: [], B: [] };
      try {
        for (let i = 0; i < PAIRED; i++) {
          let got = {};
          for (let attempt = 0; attempt < 2; attempt++) {
            got = {};
            for (const v of (i % 2 ? ['B', 'A'] : ['A', 'B'])) {
              if (CLEAR_METAL) clearMetal();
              const profileV = fs.mkdtempSync(path.join(os.tmpdir(), 'cmw-first-visit-'));
              process.env.MESA_SHADER_CACHE_DIR = path.join(profileV, 'mesa');
              const r = await pass(bases[v], profileV, `pair ${i + 1} ${v}`);
              res.push(r);
              if (NEED && !String(r.renderer).includes(NEED)) throw new Error(`pair ${i + 1} ${v}: drawn by "${r.renderer}", not "${NEED}": the run is void`);
              got[v] = r.startTimedOut || r.start.marks[MARK] == null ? null : r.start.marks[MARK] + r.start.navOffset;
              if (i === 0 && v === 'A') console.log(`[first_visit] drawn by: ${r.renderer}${r.parallelCompile ? '' : ' (no parallel compile)'}`);
              console.log(`[first_visit] pair ${i + 1} ${v}: ${HASH ? `a link (${r.navType}; the final document ${r.start.navOffset} ms after the navigation, added to the marks taken), ` : ''}first picture ${r.start.marks.firstLDrawn}, Play ready ${r.start.marks.gauge} (main thread free ${r.start.marks.responsive}, longest task in the ${r.start.marks.tailCovered} ms after it ${r.start.marks.tailLong} ms)${r.startTimedOut ? ' (timed out)' : ''}${r.lean ? ` | carried draws: lean ${r.lean.lean}, full ${r.lean.full}` : ''} | ${r.renderer}`);
            }
            if (got.A != null && got.B != null) break;
            if (!attempt) console.log(`[first_visit] pair ${i + 1}: a pass did not reach a full gauge; the pair is run again in its slot`);
          }
          if (got.A != null && got.B != null) { diffs.push(got.A - got.B); arms.A.push(got.A); arms.B.push(got.B); }
          else console.log(`[first_visit] pair ${i + 1} left out: a pass did not reach a full gauge`);
        }
      } finally { other.server.close(); }
      const n = diffs.length, median = med(diffs), wins = diffs.filter((d) => d > 0).length, need = Math.ceil(0.75 * PAIRED);
      console.log(`[first_visit] paired differences (A minus B), ms: ${diffs.join(' ')}`);
      const ma = med(arms.A), mb = med(arms.B);
      console.log(`[first_visit] Play ready medians over ${n} pairs: A ${ma} ms, B ${mb} ms${ma ? ` (${((ma - mb) / ma * 100).toFixed(1)} % of A)` : ''}`);
      console.log(`[first_visit] B against A: median paired difference ${median} ms, B wins ${wins} of ${n} pairs (the gate: at least 500 ms and ${need} of ${PAIRED}): ${n === PAIRED && median != null && median >= 500 && wins >= need ? 'PASS' : 'FAIL'}`);
      fs.mkdirSync(path.dirname(OUT), { recursive: true });
      fs.writeFileSync(OUT, JSON.stringify({ vs: { A: path.resolve(DIST), B: path.resolve(VS) }, diffs, arms, passes: res }, null, 1));
      return;
    }
    for (let i = 0; i < (PAIRED ? 0 : ROUNDS); i++) {
      const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'cmw-first-visit-'));
      process.env.MESA_SHADER_CACHE_DIR = path.join(profile, 'mesa');
      // (the warm pass reuses its cold pass's profile)
      for (const side of ['cold', 'warm']) {
        if (side === 'cold' && CLEAR_METAL) clearMetal();
        const r = await pass(base, profile, `${side} ${i + 1}`);
        res.push(r);
        const s = r.start, g = r.glide, mk = s.marks;
        console.log(`[first_visit] ${r.label}: ${r.renderer}${r.parallelCompile ? '' : ' (no parallel compile)'}`);
        if (HASH) console.log(`  a link: ${r.navType}, the final document's start ${s.navOffset} ms after the navigation (add it to the times below)`);
        console.log(`  start: DOMContentLoaded ${s.dcl}, first picture drawn ${mk.firstLDrawn} (picture complete ${mk.pictureLDrawn}, all links landed ${mk.doneLDrawn}), gauge full ${mk.gauge}, main thread free ${mk.responsive}, longest task in the ${mk.tailCovered} ms after it ${mk.tailLong} ms${r.startTimedOut ? ' (timed out)' : ''}; parts full at ${Object.entries(s.parts).map(([k, v]) => `${k} ${v.full}`).join(', ')}`);
        console.log(`         GL ${s.gl.ms} ms (${s.gl.top.slice(0, 3).map((x) => `${x[0]} ${x[2]}`).join(', ')}), long tasks ${s.long.n} (${s.long.ms} ms, max ${s.long.max}), ${s.links.length} links`);
        if (g) console.log(`  Play (hook-timed): motion ${g.moving}, first frame ${g.firstFrame}, first exact ${g.firstExact}${r.glideTimedOut ? ' (timed out)' : ''}, end ${g.end}; GL ${g.gl.ms} ms (${g.gl.top.slice(0, 3).map((x) => `${x[0]} ${x[2]}`).join(', ')}), long tasks ${g.long.n} (${g.long.ms} ms, max ${g.long.max}), ${g.links.length} links: ${g.links.map((l) => `${l[0]}${l[1] ? ' (inverse)' : ''} ${l[2]} B`).join(', ')}`);
      }
    }
  } finally {
    // (what was collected is written even when a pass threw, as the passes before it took long)
    try { fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(res, null, 1)); } catch (e) { console.error(`[first_visit] could not write ${OUT}: ${e.message}`); }
    server.close();
  }
  console.log(`[first_visit] wrote ${OUT}`);
})().catch((e) => { console.error(e); process.exit(2); });
