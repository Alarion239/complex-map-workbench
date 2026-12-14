#!/usr/bin/env node
'use strict';
// The first-visit profile (#3065): tools/first_visit.js (the default page in the steps view from navigation to its first complete picture
// and a full Play gauge, then the first glide; cold and warm passes, each its own fresh profile) with the viewport, the page's own
// timings and the WebGL context's creation recorded as well:
//
//   [VW=1440 VH=900 DPR=1] [WARM=1] node tools/first_visit_prof.js [--dist DIR] [--rounds N] [--strip | --stub NAMES] [--pair | --paired N] [--clear-metal-cache] [--out FILE]
//
// VW, VH, DPR   the window's size and device pixel ratio (default 1440 x 900 at 1)
// WARM=1        a worker makes a WebGL2 context on an OffscreenCanvas at the page's start, to see whether the browser's GPU process is up
//               by the time the page asks for its own (the cold getContext of a Metal GPU process: 523 ms on the M4, #2787 Row AG)
// Two completes: marks.pictureL, "picture complete" (nothing on screen pending, compiling or inexact), and marks.doneL, which also
// waits for every link to land, the Play set's included; "Play ready" is marks.gauge.
// Per pass, besides first_visit.js's: start.nav (the navigation entry's response, DOM interactive and content loaded, first
// contentful paint), start.metrics (Performance.getMetrics: script, compile and layout seconds), start.longList (each long task's start
// and length), start.ctx (each getContext: type, start, ms) and start.tl (the 50 ms poll: the left pane's frame status, the links
// pending, the glide).
const fs = require('fs');
const os = require('os');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const { launch, sleep } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const { serve } = require(path.join(ROOT, 'ci', 'lib.js'));
const SC = require(path.join(ROOT, 'ci', 'steps_scenes.js'));

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const DIST = path.resolve(opt('dist', path.join(ROOT, 'dist')));
const ROUNDS = Math.max(1, +opt('rounds', '2') || 1);
const OUT = path.resolve(opt('out', path.join(ROOT, '.ci', 'first_visit.json')));
// --strip: the big programs' comments and unreached functions taken out in flight (tools/glsl_strip.js: the most a smaller source could
// save). --pair: each round runs the plain passes and the stripped ones, the order swapping round by round, and ends with the cold
// medians side by side.
const PAIR = argv.includes('--pair');
// --stub a,b: also the stubs of tools/glsl_strip.js (STUBS: what a program compiled for a plan that excludes those options would save; a scene
// that uses them draws differently). The stripped variant is then labelled "stub".
const STUB = opt('stub', '').split(',').filter(Boolean);
const VARIANT = STUB.length ? 'stub' : 'strip';
// --paired N --stub NAMES: N pairs of cold passes, each a strip-only pass and a pass with the stubs, in an order that flips from pair to pair (a pair is two fresh
// profiles), then the paired differences of "Play ready" (strip-only minus stub), their median and how many pairs the stub wins: the gate of rvC's ruling
// on #3065 is a median of at least 500 ms with at least 3 of every 4 pairs (9 of 12) won
const PAIRED = +opt('paired', '0') || 0;
// --paired N --vs DIST2: N pairs of cold passes of the plain page in --dist (A) and in DIST2 (B), the order flipping from pair to pair, each a fresh
// profile: the paired differences of "Play ready" (A minus B), their median and how many pairs B wins (the gate of a change to the first visit's
// programs: a median of at least 500 ms and 9 of 12 pairs); B's carried draws by program variant (GLR.leanStats) are printed per pair
const VS = opt('vs', '');
// --need-renderer TEXT (with --vs): a pass whose renderer string does not hold TEXT ("Vulkan 1.4.318") ends the run, so no pair is timed on another driver; a pair in which a pass
// timed out is run again in its own slot (once)
const NEED = opt('need-renderer', '');
let CUR_STUB = STUB;
let STRIP = argv.includes('--strip') || STUB.length > 0;
const CLEAR_METAL = argv.includes('--clear-metal-cache') && process.platform === 'darwin';
const START_MS = 180000, GLIDE_MS = 600000;

// Chrome's Metal caches (macOS): ci/lib.js's clearMetal empties them and says what it removed, or that it found none
const clearMetal = () => require(path.join(ROOT, 'ci', 'lib.js')).clearMetal('first_visit');
// what the strip hook did in a pass (window.__stripped: programs, characters before and after, blocks cut, stubs or cuts missed); a pass whose hook
// saw no program, or missed a stub, is not a pass of the variant it is labelled as
const strippedLine = (r) => {
  const z = r.start && r.start.stripped;
  if (!z) return '  stripped: no hook in this pass';
  return `  stripped: ${z.n} programs, ${z.before} to ${z.after} characters, ${z.cut || 0} blocks cut, ${z.missed || 0} missed${!z.n || z.missed ? '  <-- WARNING: the hook did not apply what the label says' : ''}`;
};
const hookBad = (r) => { const z = r.start && r.start.stripped; return !z || !z.n || z.missed > 0; };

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
    if (L && L[0] && !T.marks.firstL) { T.marks.firstL = now; T.marks.firstLDrawn = L[0]; }
    // (the picture complete: nothing pending, compiling or inexact for what is on screen, whatever links are still pending; doneL, the old
    // mark, also waits for every link, the Play set's too)
    if (L && L[0] && !L[1] && !L[2] && !L[3] && F === 0 && !T.marks.pictureL) { T.marks.pictureL = now; T.marks.pictureLDrawn = L[0]; }
    if (L && L[0] && !L[1] && !L[2] && !L[3] && F === 0 && pend === 0 && !T.marks.doneL) { T.marks.doneL = now; T.marks.doneLDrawn = L[0]; }
    if (q && q.ready) {
      if (q.ready.ready && !T.marks.gauge) T.marks.gauge = now;
      for (const [k, v] of Object.entries(q.ready.parts || {})) { const full = v.total > 0 && v.done >= v.total, s = T.parts[k] || (T.parts[k] = { full: null, total: 0 }); if (full && s.full == null) s.full = now; if (!full) s.full = null; s.total = Math.max(s.total, v.total); }
    }
    T.tl.push([now, L, F, pend, g ? [g.path, +(g.u || 0).toFixed(3)] : null, q && q.moving ? 1 : 0]);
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

async function pass(base, profile, label) {
  const B = await launch({ cache: profile, inject: STRIP ? INJECT + require('./glsl_strip.js').inject({ stub: CUR_STUB }) : INJECT, width: +(process.env.VW || 1440), height: +(process.env.VH || 900), dpr: +(process.env.DPR || 1) });
  const r = { label };
  try {
    const prof = async (on) => { if (on) { await B.send('Profiler.enable'); await B.send('Profiler.setSamplingInterval', { interval: 500 }); await B.send('Profiler.start'); return null; } return selfTimes((await B.send('Profiler.stop')).profile); };
    await prof(true);
    await B.nav(`${base}test.html?glprof&view=steps&ns=fv${Date.now()}`);
    await B.until('typeof __cmwSteps === "function" && !!window.GLR', START_MS, 50);
    r.renderer = await B.ev(`(() => { const g = document.createElement('canvas').getContext('webgl2'), x = g && g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; })()`);
    r.parallelCompile = await B.ev(`(() => { const g = document.createElement('canvas').getContext('webgl2'); return !!(g && g.getExtension('KHR_parallel_shader_compile')); })()`);
    const t0 = Date.now();
    for (;;) {
      const [m, ready] = JSON.parse(await B.ev('JSON.stringify([__fv.marks, (() => { try { return __cmwSteps().ready.ready; } catch (e) { return false; } })()])'));
      if (m.doneL && ready) break;
      if (Date.now() - t0 > START_MS) { r.startTimedOut = true; break; }
      await sleep(100);
    }
    r.start = {
      dcl: await B.ev("Math.round((performance.getEntriesByType('navigation')[0] || {}).domContentLoadedEventEnd || 0)"),
      marks: await B.ev('__fv.marks'), parts: await B.ev('__fv.parts'),
      stripped: await B.ev('window.__stripped || null'),
      gl: glSum(await B.ev('__fvGl()')), long: longSum(await B.ev('__fv.lt.slice()')), longList: await B.ev('__fv.lt.slice()'), nav: await B.ev("(() => { const n = performance.getEntriesByType('navigation')[0] || {}; return { rs: Math.round(n.responseStart || 0), re: Math.round(n.responseEnd || 0), di: Math.round(n.domInteractive || 0), dcl: Math.round(n.domContentLoadedEventEnd || 0), load: Math.round(n.loadEventEnd || 0), fcp: Math.round((performance.getEntriesByName('first-contentful-paint')[0] || {}).startTime || 0) }; })()"), metrics: Object.fromEntries(((await B.send('Performance.getMetrics')).metrics || []).filter((m) => /Duration|Count|Layout|Script/.test(m.name)).map((m) => [m.name, +(+m.value).toFixed(3)])), cpu: await prof(false), links: await B.ev(LINKS), tl: await B.ev('__fv.tl.slice()'), ctx: await B.ev('__fv.ctx'), worker: await B.ev('__fv.worker'),
    };
    r.lean = await B.ev('window.GLR && GLR.leanStats ? GLR.leanStats() : null');
    // Play from the first plane, at rest: the press to motion, to the first glide frame and to the first exact one
    await sleep(1500);
    const nLong = (await B.ev('__fv.lt.length')), nLinks = r.start.links.length;
    await B.ev('__fv.tl.length = 0, 1');
    await prof(true);
    const tp = await B.ev('Math.round(performance.now())');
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

(async () => {
  const { server, base } = await serve(DIST);
  const res = [];
  try {
    if (PAIRED && VS) {
      const other = await serve(path.resolve(VS)), bases = { A: base, B: other.base };
      const diffs = [], arms = { A: [], B: [] };
      try {
        for (let i = 0; i < PAIRED; i++) {
          let got = {};
          for (let attempt = 0; attempt < 2; attempt++) {
          got = {};
          for (const v of (i % 2 ? ['B', 'A'] : ['A', 'B'])) {
            STRIP = false;
            if (CLEAR_METAL) clearMetal();
            const profileV = fs.mkdtempSync(path.join(os.tmpdir(), 'cmw-first-visit-'));
            process.env.MESA_SHADER_CACHE_DIR = path.join(profileV, 'mesa');
            const r = await pass(bases[v], profileV, `pair ${i + 1} ${v}`);
            res.push(r);
            if (NEED && !String(r.renderer).includes(NEED)) throw new Error(`pair ${i + 1} ${v}: drawn by "${r.renderer}", not "${NEED}": the run is void`);
            got[v] = r.startTimedOut ? null : r.start.marks.gauge;
            if (i === 0 && v === 'A') console.log(`[first_visit] drawn by: ${r.renderer}${r.parallelCompile ? '' : ' (no parallel compile)'}`);
            console.log(`[first_visit] pair ${i + 1} ${v}: first picture ${r.start.marks.firstLDrawn}, Play ready ${r.start.marks.gauge}${r.startTimedOut ? ' (timed out)' : ''}${r.lean ? ` | carried draws: lean ${r.lean.lean}, full ${r.lean.full}` : ''} | ${r.renderer}`);
          }
          if (got.A != null && got.B != null) break;
          console.log(`[first_visit] pair ${i + 1}${attempt ? '' : ': a pass did not reach a full gauge; the pair is run again in its slot'}`);
          }
          if (got.A != null && got.B != null) { diffs.push(got.A - got.B); arms.A.push(got.A); arms.B.push(got.B); }
          else console.log(`[first_visit] pair ${i + 1} left out: a pass did not reach a full gauge`);
        }
      } finally { other.server.close(); }
      const med = (a) => { const x = a.slice().sort((p, q) => p - q), k = x.length; return k ? (k % 2 ? x[k >> 1] : (x[k / 2 - 1] + x[k / 2]) / 2) : null; };
      const n = diffs.length, median = med(diffs), wins = diffs.filter((d) => d > 0).length, need = Math.ceil(0.75 * PAIRED);
      console.log(`[first_visit] paired differences (A minus B), ms: ${diffs.join(' ')}`);
      const ma = med(arms.A), mb = med(arms.B);
      console.log(`[first_visit] Play ready medians over ${n} pairs: A ${ma} ms, B ${mb} ms${ma ? ` (${((ma - mb) / ma * 100).toFixed(1)} % of A)` : ''}`);
      console.log(`[first_visit] B against A: median paired difference ${median} ms, B wins ${wins} of ${n} pairs (the gate: at least 500 ms and ${need} of ${PAIRED}): ${n === PAIRED && median != null && median >= 500 && wins >= need ? 'PASS' : 'FAIL'}`);
      fs.mkdirSync(path.dirname(OUT), { recursive: true });
      fs.writeFileSync(OUT, JSON.stringify({ vs: { A: path.resolve(DIST), B: path.resolve(VS) }, diffs, arms, passes: res }, null, 1));
      return;
    }
    if (PAIRED) {
      if (!STUB.length) throw new Error('--paired needs --stub NAMES');
      const diffs = [], arms = { base: [], stub: [] }, hookFail = [];
      for (let i = 0; i < PAIRED; i++) {
        const got = {};
        for (const v of (i % 2 ? ['stub', 'base'] : ['base', 'stub'])) {
          STRIP = true; CUR_STUB = v === 'stub' ? STUB : [];
          if (CLEAR_METAL) clearMetal();
          const profileV = fs.mkdtempSync(path.join(os.tmpdir(), 'cmw-first-visit-'));
          process.env.MESA_SHADER_CACHE_DIR = path.join(profileV, 'mesa');
          const r = await pass(base, profileV, `pair ${i + 1} ${v}`);
          res.push(r);
          got[v] = r.start.marks.gauge;
          if (i === 0 && v === (i % 2 ? 'stub' : 'base')) console.log(`[first_visit] drawn by: ${r.renderer}${r.parallelCompile ? '' : ' (no parallel compile)'}`);
          console.log(`[first_visit] pair ${i + 1} ${v}: first picture ${r.start.marks.firstLDrawn}, Play ready ${r.start.marks.gauge}${r.startTimedOut ? ' (timed out)' : ''}`);
          console.log(strippedLine(r));
          if (v === 'stub' && hookBad(r)) hookFail.push(i + 1);
        }
        if (got.base != null && got.stub != null) { diffs.push(got.base - got.stub); arms.base.push(got.base); arms.stub.push(got.stub); }
        else console.log(`[first_visit] pair ${i + 1} left out: a pass did not reach a full gauge`);
      }
      const sorted = diffs.slice().sort((x, y) => x - y), n = sorted.length;
      const median = n ? (n % 2 ? sorted[n >> 1] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2) : null, wins = diffs.filter((d) => d > 0).length, need = Math.ceil(0.75 * PAIRED);
      console.log(`[first_visit] paired differences (strip-only minus stub), ms: ${diffs.join(' ')}`);
      const med = (a) => { const x = a.slice().sort((p, q) => p - q), k = x.length; return k ? (k % 2 ? x[k >> 1] : (x[k / 2 - 1] + x[k / 2]) / 2) : null; };
      const mb = med(arms.base), ms = med(arms.stub);
      console.log(`[first_visit] Play ready medians over ${n} pairs: strip-only ${mb} ms, stubs ${ms} ms${mb ? ` (${((mb - ms) / mb * 100).toFixed(1)} % of strip-only)` : ''}`);
      if (hookFail.length) console.log(`[first_visit] the stub was NOT applied in pair(s) ${hookFail.join(', ')} (see the "stripped:" lines): FAIL`);
      console.log(`[first_visit] stubs ${STUB.join(',')}: median paired difference ${median} ms, the stub wins ${wins} of ${n} pairs (the gate: at least 500 ms and ${need} of ${PAIRED}): ${median != null && median >= 500 && wins >= need && !hookFail.length ? 'PASS' : 'FAIL'}`);
    }
    for (let i = 0; i < (PAIRED ? 0 : ROUNDS); i++) {
      const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'cmw-first-visit-'));
      let profileV = profile;
      process.env.MESA_SHADER_CACHE_DIR = path.join(profile, 'mesa');
      const variants = PAIR ? (i % 2 ? [VARIANT, 'plain'] : ['plain', VARIANT]) : [STRIP ? VARIANT : 'plain'];
      for (const variant of variants) for (const side of ['cold', 'warm']) {
        STRIP = variant === VARIANT;
        if (side === 'cold' && CLEAR_METAL) clearMetal();
        // (a variant's warm pass reuses its cold pass's profile; the other variant starts from a fresh one)
        if (PAIR && side === 'cold') { profileV = fs.mkdtempSync(path.join(os.tmpdir(), 'cmw-first-visit-')); process.env.MESA_SHADER_CACHE_DIR = path.join(profileV, 'mesa'); }
        const r = await pass(base, profileV, `${PAIR || STRIP ? variant + ' ' : ''}${side} ${i + 1}`);
        res.push(r);
        const s = r.start, g = r.glide, mk = s.marks;
        console.log(`[first_visit] ${r.label}: ${r.renderer}${r.parallelCompile ? '' : ' (no parallel compile)'}`);
        console.log(`  start: DOMContentLoaded ${s.dcl}, first picture drawn ${mk.firstLDrawn} (picture complete ${mk.pictureLDrawn}, all links landed ${mk.doneLDrawn}), gauge full ${mk.gauge}${r.startTimedOut ? ' (timed out)' : ''}; parts full at ${Object.entries(s.parts).map(([k, v]) => `${k} ${v.full}`).join(', ')}`);
        if (STRIP) console.log(strippedLine(r));
        console.log(`         GL ${s.gl.ms} ms (${s.gl.top.slice(0, 3).map((x) => `${x[0]} ${x[2]}`).join(', ')}), long tasks ${s.long.n} (${s.long.ms} ms, max ${s.long.max}), ${s.links.length} links`);
        console.log(`  Play: motion ${g.moving}, first frame ${g.firstFrame}, first exact ${g.firstExact}${r.glideTimedOut ? ' (timed out)' : ''}, end ${g.end}; GL ${g.gl.ms} ms (${g.gl.top.slice(0, 3).map((x) => `${x[0]} ${x[2]}`).join(', ')}), long tasks ${g.long.n} (${g.long.ms} ms, max ${g.long.max}), ${g.links.length} links: ${g.links.map((l) => `${l[0]}${l[1] ? ' (inverse)' : ''} ${l[2]} B`).join(', ')}`);
      }
    }
  } finally {
    // (what was collected is written even when a pass threw, as the passes before it took long)
    try { fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(res, null, 1)); } catch (e) { console.error(`[first_visit] could not write ${OUT}: ${e.message}`); }
    server.close();
  }
  if (PAIR) {
    const med = (a) => { a = a.filter((x) => x != null).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : null; };
    for (const side of ['cold', 'warm']) {
      const line = ['plain', VARIANT].map((v) => { const rs = res.filter((r) => r.label.startsWith(`${v} ${side} `)); return `${v}: first picture ${med(rs.map((r) => r.start.marks.firstLDrawn))}, Play ready ${med(rs.map((r) => r.start.marks.gauge))} (n ${rs.length})`; });
      console.log(`[first_visit] ${side} medians, ms: ${line.join(' | ')}`);
    }
  }
  console.log(`[first_visit] wrote ${OUT}`);
})().catch((e) => { console.error(e); process.exit(2); });
