#!/usr/bin/env node
'use strict';
// A first visit, end to end (#3065): the default page in the steps view from navigation to its first complete picture and
// to a full Play gauge, then the first glide (Play, to the last plane) to its first exact frame; a cold pass (a fresh
// profile) and a warm one (the same profile again), per round.
//
//   node tools/first_visit.js [--dist DIR] [--rounds N] [--clear-metal-cache] [--out FILE]
//
// --dist                this build (default the checkout's dist/)
// --rounds N            cold-and-warm pairs, each on its own fresh profile (default 2)
// --clear-metal-cache   (macOS) empty Chrome's Metal caches before each cold pass (ci/glprof.js's: a fresh profile is not
//                       cold on the Mac without it, #237). On Linux, lavapipe's own shader cache is put in the round's
//                       profile folder (MESA_SHADER_CACHE_DIR), so its cold pass is cold too
// --out FILE            the passes as JSON (default .ci/first_visit.json)
//
// Per pass, in ms from navigation: DOMContentLoaded; the left pane's first frame (its draw time) and its first complete
// one (nothing pending, compiling or inexact, no link pending); when each part of the Play gauge (__cmwSteps().ready)
// was first full; the gauge full. The main thread's time split: the WebGL2 calls' own time (each method timed) and the 2D
// drawImage of the GL canvas, which waits for the GPU's queued work (a renderer that builds a program's pipeline at its
// first draw, as ANGLE's Vulkan back end does, pays its compile there, not at link); long tasks; a V8 CPU profile's top
// self times. Then Play from the first plane: ms from the press to motion, to the first glide frame and to the first
// exact one (the inverse path, nothing pending or compiling), and the links the press started (GLR.profile()).
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..');
const { launch, sleep } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const { serve } = require(path.join(ROOT, 'ci', 'lib.js'));
const SC = require(path.join(ROOT, 'ci', 'steps_scenes.js'));

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const DIST = path.resolve(opt('dist', path.join(ROOT, 'dist')));
const ROUNDS = Math.max(1, +opt('rounds', '2') || 1);
const OUT = path.resolve(opt('out', path.join(ROOT, '.ci', 'first_visit.json')));
const CLEAR_METAL = argv.includes('--clear-metal-cache') && process.platform === 'darwin';
const START_MS = 180000, GLIDE_MS = 600000;
// --press-at MS: the press at MS after navigation, whatever the gauge reads (default: once the gauge is full, 1.5 s on);
// --press play|next: Play to the last plane (default) or › to plane 1
const PRESS_AT = +opt('press-at', '0') || 0, PRESS = opt('press', 'play');

// Chrome's Metal caches (macOS), as ci/glprof.js finds and empties them
const ls = (d) => { try { return fs.readdirSync(d); } catch (e) { return []; } };
function clearMetal() {
  let C = '';
  try { C = execFileSync('getconf', ['DARWIN_USER_CACHE_DIR'], { encoding: 'utf8' }).trim(); } catch (e) { C = ''; }
  if (!C) return;
  const dirs = [];
  for (const x of ls(path.join(C, 'com.apple.metal'))) if (/chrom/i.test(x)) dirs.push(path.join(C, 'com.apple.metal', x));
  for (const x of ls(C)) if (/chrom/i.test(x)) for (const y of ls(path.join(C, x))) if (/^com\.apple\.metal/.test(y)) dirs.push(path.join(C, x, y));
  for (const d of dirs) { fs.rmSync(d, { recursive: true, force: true }); console.log(`[first_visit] removed Chrome's Metal cache ${d}`); }
}

// the page's side, from its first script on: every WebGL2 method and the 2D drawImage timed, long tasks, and a 50 ms
// poll of the left pane, the frame's status, the links pending, the gauge's parts and the glide
const INJECT = `(() => {
  const T = window.__fv = { gl: {}, lt: [], marks: {}, parts: {}, tl: [] };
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
    if (L && L[0] && !L[1] && !L[2] && !L[3] && F === 0 && pend === 0 && !T.marks.doneL) { T.marks.doneL = now; T.marks.doneLDrawn = L[0]; }
    if (q && q.ready) {
      if (q.ready.ready && !T.marks.gauge) T.marks.gauge = now;
      for (const [k, v] of Object.entries(q.ready.parts || {})) { const full = v.total > 0 && v.done >= v.total, s = T.parts[k] || (T.parts[k] = { full: null, total: 0 }); if (full && s.full == null) s.full = now; if (!full) s.full = null; s.total = Math.max(s.total, v.total); }
    }
    T.tl.push([now, L, F, pend, g ? [g.path, +(g.u || 0).toFixed(3)] : null, q && q.moving ? 1 : 0, q ? q.x : null, q && q.playRec ? Math.round(q.playRec.el) : null, q ? q.hold : null]);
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
  const B = await launch({ cache: profile, inject: INJECT });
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
      const [m, ready, now] = JSON.parse(await B.ev('JSON.stringify([__fv.marks, (() => { try { return __cmwSteps().ready.ready; } catch (e) { return false; } })(), performance.now()])'));
      if (PRESS_AT ? now >= PRESS_AT : m.doneL && ready) break;
      if (Date.now() - t0 > START_MS) { r.startTimedOut = true; break; }
      await sleep(PRESS_AT ? 20 : 100);
    }
    r.start = {
      dcl: await B.ev("Math.round((performance.getEntriesByType('navigation')[0] || {}).domContentLoadedEventEnd || 0)"),
      marks: await B.ev('__fv.marks'), parts: await B.ev('__fv.parts'),
      gl: glSum(await B.ev('__fvGl()')), long: longSum(await B.ev('__fv.lt.slice()')), cpu: await prof(false), links: await B.ev(LINKS),
    };
    // Play from the first plane, at rest: the press to motion, to the first glide frame and to the first exact one
    if (!PRESS_AT) await sleep(1500);
    const nLong = (await B.ev('__fv.lt.length')), nLinks = r.start.links.length;
    await B.ev('__fv.tl.length = 0, 1');
    await prof(true);
    const tp = await B.ev('Math.round(performance.now())');
    await B.ev(PRESS === 'next' ? '(__cmwSteps({ go: 1 }), true)' : SC.glide('last'));
    const tg = Date.now();
    for (;;) {
      if (await B.ev(PRESS === 'next' ? '(() => { const q = __cmwSteps(); return !q.moving && q.x === 1; })()' : '(() => { const q = __cmwSteps(); return !q.moving && q.x > 0.5 && !!q.glide; })()')) break;
      if (Date.now() - tg > GLIDE_MS) { r.glideTimedOut = true; break; }
      await sleep(200);
    }
    const cpu = await prof(false), tl = await B.ev('__fv.tl.slice()');
    const first = (f) => { const e = tl.find(f); return e ? e[0] - tp : null; };
    r.pressAt = tp;
    r.glide = {
      moving: first((e) => e[5] === 1), firstFrame: first((e) => e[4] && e[4][1] > 0), firstInverse: first((e) => e[4] && e[4][0] === 'inverse'),
      firstExact: first((e) => e[4] && e[4][0] === 'inverse' && e[1] && !e[1][1] && !e[1][2] && !e[1][3] && e[2] === 0),
      parts: await B.ev('__fv.parts'), pauses: pausesOf(tl), end: (await B.ev('Math.round(performance.now())')) - tp, paths: [...new Set(tl.filter((e) => e[4]).map((e) => e[4][0]))],
      gl: glSum(await B.ev('__fvGl()')), long: longSum((await B.ev('__fv.lt.slice()')).slice(nLong)), cpu, links: (await B.ev(LINKS)).slice(nLinks),
    };
  } finally { await B.close(); }
  return r;
}

// the pauses of the motion after the press: from its first move to its last, each stretch of PAUSE_MS or more in
// which the thread's place did not change (a hold at a glide's start, or a frame that blocked on a link)
const PAUSE_MS = 250;
function pausesOf(tl) {
  const i0 = tl.findIndex((e) => e[6] > 0.001);
  let last = i0 >= 0 ? tl[i0] : null, li = i0, n = 0, longest = 0, iEnd = tl.length - 1;
  const list = [];
  while (iEnd > i0 && !tl[iEnd][5]) iEnd--;
  for (let i = i0 + 1; i0 >= 0 && i <= Math.min(tl.length - 1, iEnd + 1); i++) {
    if (tl[i][6] === last[6]) continue;
    const gap = tl[i][0] - last[0];
    if (gap >= PAUSE_MS) {
      n++; longest = Math.max(longest, gap);
      // (ticks: the 50 ms ticks that ran in it, 1 when one task blocked the page; el: the play clock's at its ends, the
      // same when it was held; hold: svHoldB, the plane whose pole tracks a hold waits for)
      const ticks = tl.slice(li, i + 1), maxGap = Math.max(...ticks.slice(1).map((e, k) => e[0] - ticks[k][0]));
      list.push({ x: +Number(last[6]).toFixed(3), ms: Math.round(gap), ticks: i - li, maxGap: Math.round(maxGap), el: [last[7], tl[i][7]], hold: [...new Set(ticks.map((e) => e[8]))], pend: [...new Set(ticks.map((e) => e[3]))] });
    }
    last = tl[i]; li = i;
  }
  return { n, longest: Math.round(longest), list };
}

(async () => {
  const { server, base } = await serve(DIST);
  const res = [];
  try {
    for (let i = 0; i < ROUNDS; i++) {
      const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'cmw-first-visit-'));
      process.env.MESA_SHADER_CACHE_DIR = path.join(profile, 'mesa');
      for (const side of ['cold', 'warm']) {
        if (side === 'cold' && CLEAR_METAL) clearMetal();
        const r = await pass(base, profile, `${side} ${i + 1}`);
        res.push(r);
        const s = r.start, g = r.glide, mk = s.marks;
        console.log(`[first_visit] ${r.label}: ${r.renderer}${r.parallelCompile ? '' : ' (no parallel compile)'}`);
        console.log(`  start: DOMContentLoaded ${s.dcl}, first picture drawn ${mk.firstLDrawn} (complete ${mk.doneLDrawn}), gauge full ${mk.gauge}${r.startTimedOut ? ' (timed out)' : ''}; parts full at ${Object.entries(s.parts).map(([k, v]) => `${k} ${v.full}`).join(', ')}`);
        console.log(`         GL ${s.gl.ms} ms (${s.gl.top.slice(0, 3).map((x) => `${x[0]} ${x[2]}`).join(', ')}), long tasks ${s.long.n} (${s.long.ms} ms, max ${s.long.max}), ${s.links.length} links`);
        console.log(`  press at ${r.pressAt} (${PRESS}): load → first exact ${g.firstExact == null ? null : r.pressAt + g.firstExact}, load → end ${r.pressAt + g.end}`);
        console.log(`  Play: motion ${g.moving}, first frame ${g.firstFrame}, first exact ${g.firstExact}${r.glideTimedOut ? ' (timed out)' : ''}, end ${g.end}, pauses ${g.pauses.n} (longest ${g.pauses.longest});  GL ${g.gl.ms} ms (${g.gl.top.slice(0, 3).map((x) => `${x[0]} ${x[2]}`).join(', ')}), long tasks ${g.long.n} (${g.long.ms} ms, max ${g.long.max}), ${g.links.length} links: ${g.links.map((l) => `${l[0]}${l[1] ? ' (inverse)' : ''} ${l[2]} B`).join(', ')}`);
      }
    }
  } finally { server.close(); }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(res, null, 1));
  console.log(`[first_visit] wrote ${OUT}`);
})().catch((e) => { console.error(e); process.exit(2); });
