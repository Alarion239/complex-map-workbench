#!/usr/bin/env node
'use strict';
// getProgramParameter attributed (#3065): tools/first_visit.js's first visit (the default page in the steps view, cold and
// warm, then the first glide) with every getProgramParameter call recorded: the time, the program (the nth linkProgram, with
// its two shaders' source sizes, matched to GLR.profile()'s name), the parameter, the result, the call's own time, the
// calling functions, and whether a COMPLETION_STATUS_KHR true had been returned for that program before the call.
//
//   node tools/pp_trace.js [--rounds N] [--clear-metal-cache] [--out FILE]      (then: node tools/pp_report.js FILE 'cold 1' start)
//
// FAKE_PC=1 [FAKE_MS=40]  a renderer without KHR_parallel_shader_compile (lavapipe, SwiftShader) gets a stand-in: COMPLETION_STATUS
//                         reads true FAKE_MS after the program's linkProgram, so the page takes the paths it takes with the extension
//                         (finishLink from the poll, not at the first use). The reads' times then are the renderer's, not Metal's:
//                         the order, the callers and which programs the reads belong to carry over, the milliseconds do not.
// FINISH_FIRST=1         before each read other than COMPLETION_STATUS, a 1x1 readPixels drains the GPU process, timed apart (the
//                         record's last field, ms): the read's time is then the drain plus the read itself. The reads' total
//                         includes it. Off by default: it changes when the reads wait.
// Without FAKE_PC (and on Metal, whose ANGLE has the extension) the page's own COMPLETION_STATUS polls are recorded as they are.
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
const FINISH_FIRST = process.env.FINISH_FIRST === '1' ? 1 : 0, FAKE_PC = process.env.FAKE_PC === '1' ? 1 : 0, FAKE_MS = +(process.env.FAKE_MS || 40);
const INJECT = `(() => {
  const T = window.__fv = { gl: {}, lt: [], marks: {}, parts: {}, tl: [] };
  const time = (k, f) => function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { const dt = performance.now() - t, s = T.gl[k] || (T.gl[k] = [0, 0, 0]); s[0]++; s[1] += dt; if (dt > s[2]) s[2] = dt; } };
  try { const P = WebGL2RenderingContext.prototype; for (const k of Object.getOwnPropertyNames(P)) { const d = Object.getOwnPropertyDescriptor(P, k); if (d && typeof d.value === 'function' && k !== 'constructor') P[k] = time(k, d.value); } } catch (e) {}
  // getProgramParameter trace (a scratch of #3065): each call's program (the nth linkProgram: GLR.profile()[n]), parameter, result,
  // own time, the call's top frames, and whether a COMPLETION_STATUS_KHR true was returned for that program before it (a read
  // after it does not wait on a driver with the extension; one without it does)
  T.pp = []; T.nLink = 0; T.finish = ${FINISH_FIRST}; T.fake = ${FAKE_PC}; T.fakeMs = ${FAKE_MS};
  try {
    const P = WebGL2RenderingContext.prototype, PN = { 0x8B82: 'LINK_STATUS', 0x8B86: 'ACTIVE_UNIFORMS', 0x8B89: 'ACTIVE_ATTRIBUTES', 0x91B1: 'COMPLETION_STATUS', 0x8B80: 'DELETE_STATUS', 0x8B84: 'INFO_LOG_LENGTH', 0x8B85: 'ATTACHED_SHADERS', 0x8C83: 'TRANSFORM_FEEDBACK_VARYINGS', 0x8C7F: 'TRANSFORM_FEEDBACK_BUFFER_MODE', 0x8A36: 'ACTIVE_UNIFORM_BLOCKS', 0x8B87: 'ACTIVE_UNIFORM_MAX_LENGTH' };
    const ss = P.shaderSource; P.shaderSource = function (sh, src) { sh.__len = String(src).length; return ss.call(this, sh, src); };
    const at = P.attachShader; P.attachShader = function (p, sh) { p.__sz = (p.__sz || 0) + ':' + (sh.__len || 0); return at.call(this, p, sh); };
    const tfv = P.transformFeedbackVaryings; P.transformFeedbackVaryings = function (p, ...a) { p.__tf = 1; return tfv.call(this, p, ...a); };
    T.links = [];
    const link = P.linkProgram; P.linkProgram = function (p) { if (p.__n === undefined) { p.__n = T.nLink++; p.__t0 = performance.now(); T.links.push([p.__n, Math.round(p.__t0), p.__sz || '', p.__tf ? 1 : 0]); } return link.call(this, p); };
    const ext = P.getExtension; P.getExtension = function (n) { const r = ext.call(this, n); return (!r && T.fake && n === 'KHR_parallel_shader_compile') ? { COMPLETION_STATUS_KHR: 0x91B1 } : r; };
    const gsp = P.getSupportedExtensions; P.getSupportedExtensions = function () { const r = gsp.call(this); return T.fake && r && !r.includes('KHR_parallel_shader_compile') ? r.concat(['KHR_parallel_shader_compile']) : r; };
    const gpp = P.getProgramParameter;
    P.getProgramParameter = function (p, n) {
      const t = performance.now(), nm = PN[n] || String(n);
      let r;
      if (T.fake && n === 0x91B1) { r = performance.now() - (p.__t0 || 0) >= T.fakeMs; if (r) p.__done = true; T.pp.push([Math.round(t), p.__n, nm, r ? 1 : 0, 0, 0, '']); return r; }
      let fin = 0;
      if (T.finish && n !== 0x91B1) { const f0 = performance.now(); try { this.readPixels(0, 0, 1, 1, this.RGBA, this.UNSIGNED_BYTE, T.px || (T.px = new Uint8Array(4))); } catch (e) {} fin = +(performance.now() - f0).toFixed(1); }
      const t1 = performance.now();
      r = gpp.call(this, p, n);
      const dt = performance.now() - t1 + fin;
      if (n === 0x91B1 && r) p.__done = true;
      let st = ''; try { st = (new Error().stack || '').split('\\n').slice(2, 8).map((l) => l.replace(/^\\s*at /, '').replace(/\\(?https?:[^)]*\\/([^/:)]*):(\\d+):\\d+\\)?/, '$1:$2').trim()).join(' < '); } catch (e) {}
      T.pp.push([Math.round(t), p.__n, nm, typeof r === 'boolean' ? (r ? 1 : 0) : r, +dt.toFixed(2), p.__done ? 1 : 0, n === 0x91B1 ? '' : st, fin]);
      return r;
    };
  } catch (e) { T.ppErr = String(e); }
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
      const [m, ready] = JSON.parse(await B.ev('JSON.stringify([__fv.marks, (() => { try { return __cmwSteps().ready.ready; } catch (e) { return false; } })()])'));
      if (m.doneL && ready) break;
      if (Date.now() - t0 > START_MS) { r.startTimedOut = true; break; }
      await sleep(100);
    }
    r.start = {
      dcl: await B.ev("Math.round((performance.getEntriesByType('navigation')[0] || {}).domContentLoadedEventEnd || 0)"),
      marks: await B.ev('__fv.marks'), parts: await B.ev('__fv.parts'),
      gl: glSum(await B.ev('__fvGl()')), long: longSum(await B.ev('__fv.lt.slice()')), cpu: await prof(false), links: await B.ev(LINKS), pp: await B.ev('__fv.pp.slice()'), lk: await B.ev('__fv.links.slice()'), ppErr: await B.ev('__fv.ppErr || ""'),
    };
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
      gl: glSum(await B.ev('__fvGl()')), long: longSum((await B.ev('__fv.lt.slice()')).slice(nLong)), cpu, links: (await B.ev(LINKS)).slice(nLinks), pp: await B.ev('__fv.pp.slice()'), lk: await B.ev('__fv.links.slice()'),
    };
  } finally { await B.close(); }
  return r;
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
        console.log(`  Play: motion ${g.moving}, first frame ${g.firstFrame}, first exact ${g.firstExact}${r.glideTimedOut ? ' (timed out)' : ''}, end ${g.end}; GL ${g.gl.ms} ms (${g.gl.top.slice(0, 3).map((x) => `${x[0]} ${x[2]}`).join(', ')}), long tasks ${g.long.n} (${g.long.ms} ms, max ${g.long.max}), ${g.links.length} links: ${g.links.map((l) => `${l[0]}${l[1] ? ' (inverse)' : ''} ${l[2]} B`).join(', ')}`);
      }
    }
  } finally { server.close(); }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(res, null, 1));
  console.log(`[first_visit] wrote ${OUT}`);
})().catch((e) => { console.error(e); process.exit(2); });
