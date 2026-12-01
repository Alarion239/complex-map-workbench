#!/usr/bin/env node
'use strict';
// Glide frame times of the steps view, scene by scene (#2737): how long a glide waits before it moves, the intervals of the
// frames it shows, the main thread's time in each frame and the GPU's, and the GL calls a frame makes.
//
//   node tools/glide_perf.js [--dist DIR | --url URL] [--scenes a,b,...] [--reps N] [--dpr N] [--sync 0|1] [--setup EXPR]
//                            [--until EXPR] [--prof] [--label L] [--out FILE]
//   node tools/glide_perf.js --frames [--scales f,f,...] [--centre x,y] [--half MS] [--shots DIR] [--dist DIR | --url URL]
//                            [--scenes ...] [--dpr N] [--setup EXPR] [--label L] [--out FILE]
//
// --dist DIR   a built dist/ (python3 build.py), served by this script on a free port; the default is the checkout's dist/.
// --url URL    the base of a page server that serves dist/ instead, e.g. http://localhost:8793/ (test.html is opened under it).
//              The page must be test.html: the published page has no test hooks (__cmwSteps), which the glides go through.
// --scenes     the scenes below, comma-separated (default poly,rat,def,pull,land,defin)
// --reps N     measured glide pairs per scene, plane 0 -> last -> 0 (default 3), after one warm pair
// --dpr N      the device pixel ratio (default 1; 2 for a Retina Mac's)
// --sync 1     (default) each frame that drew ends with the perf suite's 1-px readPixels, so the GPU's time is the frame's gpu
//              and the main thread's is its cpu; --sync 0 leaves the browser's own pacing (gpu reads 0)
// --setup EXPR a page expression evaluated once the scene is open and settled, before the glides, e.g.
//              "__cmwSteps({ ahead: { cost: 1 } })" (a chain's render-ahead cost pinned under AHEAD_MS: its glides play live and
//              no probe runs), "__cmwHideStrokes(true)" (no outlines or pulled-back regions)
// --until EXPR a page expression waited for (at most 180 s) after --setup, before the glides: e.g. a table or program the
//              glides should find ready ("__cmwSteps().ready.ready")
// --prof       a V8 CPU profile over the glides, <label>.<scene>.cpuprofile beside --out (open it in Chrome's DevTools)
// --label L    the name of this run in the output lines (default: the name of the folder that holds dist/, e.g. a worktree's;
//              'url' with --url)
// --out FILE   the results as JSON (per scene: the rows below, gl: calls per frame, seq: each glide's frame ms, probe: the
//              render-ahead state at the end: the chain's cost, its plan, the last motion's frames drawn ahead and the probe's log,
//              and half: the half-resolution governor's frames at each size, __cmwSteps().half, where the build has it)
// --frames     the smoothness check instead of the timings (tools/glide_frames.js, #2826): per scene and srcView scale, a glide
//              0 -> last plane and back at a fixed glide clock (1/60 s a frame), every frame of the left pane read, and its breaks
//              reported: pops (a one-frame spike of the change per unit of x), still changes (the picture changes while x does
//              not: a renderer or a layer switching at the glide's ends), strobe runs (zoomed far in), half/full switches and
//              specks; a verdict smooth / steps / breaks / too little change per glide (glide_frames.js's header). The
//              Landscape (land) is read at its own camera only. No time is read: lavapipe serves.
// --scales     --frames: the srcView scales, as factors of the scene's own (default 0.25,1,4,20,40,200)
// --centre x,y --frames: the point the scales zoom about (default the scene's centre), e.g. a pole: --centre 0,1 for rat's i
// --half MS    --frames: the half-resolution governor's frame reading pinned at MS (#2801: under the fixed glide clock it is
//              off, so its switches show only with --half; over the budget, 14, it draws half frames, e.g. --half 40)
// --shots DIR  --frames: the frames about each flagged one, as PNG at half size, <scene>.x<scale>.<to>.<frame>.png
// The browser is the perf suite's (test/regress/perf/cdp.js: Chrome, with the platform's ANGLE back end, Metal on a Mac; CMW_ANGLE
// and CMW_CHROME_ARGS as there), 1440 x 900, one fresh profile per run. Its timings are only comparable on a quiet machine.
//
// One line per scene:
//   WAIT first / med / max   ms from the press (__cmwSteps({ go })) to the first frame whose place moved: the page's first glide,
//                            then the median and the longest over the measured glides
//   motion                   ms from that frame to the last place shown (the median glide)
//   shown int p50 / p95 / max  ms between frames whose place moved: what the eye sees
//   fr                       frames drawn over the measured glides; int: rAF intervals of those frames
//                            (classic scenes: every frame of the glide; their plane Y is a 2D canvas, so gpu and gl/frame read
//                            about 0)
//   cpu / gpu p50 / p95      the main thread's ms in rAF callbacks, and the 1-px sync's ms (--sync 1), per frame that drew; a wait
//                            for the GPU inside the frame (a readback, a synchronous query; which calls wait depends on the browser)
//                            counts in cpu, so read their sum as the frame's cost and gpu as what was left at its end
//   gl/frame                 draws, uniform calls, buffer and texture uploads (KB), readPixels (the sync's included), getError,
//                            framebuffer binds, programs used, fence waits, per frame
// Scenes (each a saved page, opened in the steps view):
//   poly   z², then z + 0.2·z̄ (no inverse plan: carried meshes), a disc         rat    (z² − 1)/(z² + 1), a disc
//   def    the default example (strip -> exp -> Möbius), Everywhere            defin  the same, Inside regions
//   pull   shapes on planes 1-3 pulled back to z (the perf suite's stages3)     land   the default example on the Landscape
//   gamma  Γ alone, Everywhere                                                  gammad Γ with a disc, Inside regions
//   polyland  poly on the Landscape;  cpoly, crat, cdef, cpull: the scene in the classic view, its › / ‹ glide (one step a press)
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const { launch, sleep } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const { BASE, sceneState } = require(path.join(ROOT, 'test', 'regress', 'perf', 'scenes.js'));
const { serve } = require(path.join(ROOT, 'ci', 'lib.js'));
const Frames = require('./glide_frames.js');

// the saved pages: def and pull are the perf suite's scenes (default, stages3); poly and rat are this tool's own
const SC = {
  poly: { shapes: [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.9 }], steps: [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'custom', params: { expr: 'z+0.2\\overline{z}', cut: 180 }, on: true }], srcView: { cx: 0, cy: 0, s: 110 } },
  rat: { shapes: [{ id: 's1', kind: 'disc', c: [0.3, 0.2], r: 0.8 }], steps: [{ type: 'custom', params: { expr: '\\frac{z^2-1}{z^2+1}', cut: 180 }, on: true }], srcView: { cx: 0, cy: 0, s: 110 } },
  gamma: { shapes: [], steps: [{ type: 'gamma', params: {}, on: true }], srcView: { cx: -0.5, cy: 0, s: 90 } },
  gammad: { shapes: [{ id: 's1', kind: 'disc', c: [0, 0], r: 0.9 }], steps: [{ type: 'gamma', params: {}, on: true }], srcView: { cx: -0.5, cy: 0, s: 90 } },
};
const PERF_SCENE = { def: 'default', pull: 'stages3' };
// a run: [the saved page, the surface ('plane', 'land' or 'classic'), the scope]
const RUNS = {
  poly: ['poly', 'plane', 'all'], rat: ['rat', 'plane', 'all'], def: ['def', 'plane', 'all'], pull: ['pull', 'plane', 'all'],
  defin: ['def', 'plane', 'in'], land: ['def', 'land', 'all'], polyland: ['poly', 'land', 'all'],
  gamma: ['gamma', 'plane', 'all'], gammad: ['gammad', 'plane', 'in'],
  cpoly: ['poly', 'classic'], crat: ['rat', 'classic'], cdef: ['def', 'classic'], cpull: ['pull', 'classic'],
};
const stateOf = (run) => { const k = RUNS[run][0]; return PERF_SCENE[k] ? sceneState(PERF_SCENE[k]) : Object.assign({}, BASE, SC[k]); };

// GL call counters, installed before the perf suite's inject.js (whose sync readPixels they count too), and a sampler of the
// glide's place each frame on the page's own requestAnimationFrame (inject.js times the app's callbacks, not this one)
const COUNT = `(() => {
  window.__rafOrig = window.requestAnimationFrame.bind(window);
  window.__samp = { on: false, list: [], f: null };
  const tick = (ts) => { const S = window.__samp; if (!S.on) return; try { S.list.push([ts, S.f ? S.f() : 0]); } catch (e) {} window.__rafOrig(tick); };
  window.__sampStart = (f) => { const S = window.__samp; S.f = f; S.list = []; if (!S.on) { S.on = true; window.__rafOrig(tick); } };
  window.__sampStop = () => { window.__samp.on = false; return window.__samp.list; };
  const C = window.__glc = { readPixels: 0, getError: 0, getParameter: 0, bufferData: 0, bufferSubData: 0, bufBytes: 0, texImage: 0, texSub: 0, texBytes: 0, uniform: 0, useProgram: 0, bindFramebuffer: 0, checkFramebufferStatus: 0, draw: 0, clear: 0, fenceSync: 0, clientWait: 0, getQuery: 0, blit: 0, flush: 0, finish: 0 };
  const G = window.WebGL2RenderingContext && WebGL2RenderingContext.prototype; if (!G) return;
  const w = (n, f) => { const o = G[n]; if (!o) return; G[n] = function () { try { f(arguments); } catch (e) {} return o.apply(this, arguments); }; };
  for (const n of ['readPixels', 'getError', 'getParameter', 'useProgram', 'bindFramebuffer', 'checkFramebufferStatus', 'clear', 'fenceSync', 'flush', 'finish']) w(n, () => C[n]++);
  w('clientWaitSync', () => C.clientWait++); w('getQueryParameter', () => C.getQuery++); w('blitFramebuffer', () => C.blit++);
  w('bufferData', (a) => { C.bufferData++; C.bufBytes += a[1] && a[1].byteLength ? a[1].byteLength : (typeof a[1] === 'number' ? a[1] : 0); });
  w('bufferSubData', (a) => { C.bufferSubData++; C.bufBytes += a[2] && a[2].byteLength ? a[2].byteLength : 0; });
  for (const n of ['texImage2D', 'texImage3D']) w(n, (a) => { C.texImage++; const d = [...a].find((x) => x && x.byteLength); if (d) C.texBytes += d.byteLength; });
  for (const n of ['texSubImage2D', 'texSubImage3D']) w(n, (a) => { C.texSub++; const d = [...a].find((x) => x && x.byteLength); if (d) C.texBytes += d.byteLength; });
  for (const n of Object.getOwnPropertyNames(G)) if (/^uniform/.test(n) && typeof G[n] === 'function' && !/Location|BlockBinding|Indices/.test(n)) w(n, () => C.uniform++);
  for (const n of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) w(n, () => C.draw++);
})();`;
const INJECT = fs.readFileSync(path.join(ROOT, 'test', 'regress', 'perf', 'inject.js'), 'utf8');

const q = (a, p) => { if (!a.length) return NaN; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1) + 0.5))]; };
const r1 = (x) => Math.round(x * 10) / 10;

// the page base (a served dist or --url) for the options o -> { base, close }
async function pageBase(o) {
  if (o.url) return { base: o.url.endsWith('/') ? o.url : o.url + '/', close: () => {} };
  const dist = path.resolve(o.dist || path.join(ROOT, 'dist'));
  if (!fs.existsSync(path.join(dist, 'test.html'))) throw new Error(`no test.html in ${dist}: run python3 build.py`);
  const { server, base } = await serve(dist);
  return { base, close: () => server.close() };
}
let nsN = 0;
// opens run `run` on browser B (its saved page under a fresh namespace) and waits for its hooks and a quiet page; classic: the
// classic view. -> nothing
async function openRun(B, base, run) {
  const classic = RUNS[run][1] === 'classic';
  const ns = `glideperf${process.pid}_${++nsN}`;
  const seed = await B.addInit(`if (new URLSearchParams(location.search).get('ns') === ${JSON.stringify(ns)}) { try { localStorage.setItem(${JSON.stringify('complex-map-workbench-v1:' + ns)}, ${JSON.stringify(JSON.stringify(stateOf(run)))}); } catch (e) {} }`);
  await B.nav(`${base}test.html?ns=${ns}&view=${classic ? 'classic' : 'steps'}`);
  await B.removeInit(seed);
  await B.until(classic ? 'typeof __cmwGlide === "function" && __perf.draws > 0' : 'typeof __cmwSteps === "function" && __perf.draws > 0', 60000);
}
// waits (at most maxMs) for a page with no GL draw for 800 ms and no busy job
async function settle(B, maxMs = 30000) {
  const t0 = Date.now();
  for (;;) {
    const st = await B.ev('(() => ({ quiet: performance.now() - __perf.lastActT, busy: typeof __cmwBusy === "function" ? !!__cmwBusy() : false }))()');
    if ((st.quiet > 800 && !st.busy) || Date.now() - t0 > maxMs) return;
    await sleep(100);
  }
}

async function main() {
  const argv = process.argv.slice(2);
  const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
  const o = { dist: opt('dist', null), url: opt('url', null) };
  const scenes = opt('scenes', 'poly,rat,def,pull,land,defin').split(',');
  for (const s of scenes) if (!RUNS[s]) throw new Error(`no scene ${s}: ${Object.keys(RUNS).join(', ')}`);
  const FRAMES = argv.includes('--frames'), SCALES = opt('scales', '0.25,1,4,20,40,200').split(',').map(Number), CENTRE = opt('centre', null), SHOTS = opt('shots', null), HALF = opt('half', null);
  const REPS = +opt('reps', '3'), DPR = +opt('dpr', '1'), SYNC = opt('sync', '1') === '1', SETUP = opt('setup', ''), UNTIL = opt('until', ''), PROF = argv.includes('--prof');
  const OUT = opt('out', null), LABEL = opt('label', o.url ? 'url' : path.basename(path.dirname(path.resolve(o.dist || path.join(ROOT, 'dist')))));
  const { base, close } = await pageBase(o);
  const B = await launch({ inject: COUNT + '\n' + INJECT, dpr: DPR });
  console.error(`[glide_perf] ${B.version.product}; ${await B.ev('(() => { try { const g = document.createElement("canvas").getContext("webgl2"), e = g.getExtension("WEBGL_debug_renderer_info"); return g.getParameter(e.UNMASKED_RENDERER_WEBGL); } catch (x) { return "?"; } })()')}; dpr ${DPR}; sync ${SYNC ? 1 : 0}`);
  const out = { meta: { label: LABEL, dpr: DPR, sync: SYNC, reps: REPS, setup: SETUP, chrome: B.version.product, base } };
  try {
    if (FRAMES) {
      for (const key of scenes) {
        try {
          const res = out[key] = await Frames.check(B, base, key, SCALES, { openRun, settle, stateOf, RUNS }, { setup: SETUP, shots: SHOTS, half: HALF, centre: CENTRE && CENTRE.split(',').map(Number) });
          for (const f of Object.keys(res)) for (const to of ['last', 0]) console.log(`${LABEL} ${key} x${f} ->${to}: ${Frames.line(res[f][to])}`);
        } catch (e) {
          out[key] = { error: String(e).slice(0, 300) };
          console.log(`${LABEL} ${key}: ERROR ${String(e).slice(0, 300)}`);
        }
      }
    } else for (const key of scenes) {
      const [, surf, scope] = RUNS[key], classic = surf === 'classic', n = stateOf(key).steps.length;
      const t0 = Date.now();
      try {
        await openRun(B, base, key);
        await settle(B);
        let go, moving;
        if (classic) {
          // (the classic view: the plane Y's glide through the steps, one step a press of › or ‹, to its landing each)
          go = async (to) => { for (let i = 0; i < n; i++) { await B.ev(`__cmwGlide(${to === 0 ? -1 : 1}), 1`); await B.until('!__cmwGlide().moving', 30000, 16); } };
          moving = '__cmwGlide().moving';
        } else {
          await B.ev(`__cmwSteps({ scope: '${scope}', surf: '${surf}', go: 0, now: true }), 1`);
          go = (to) => B.ev(`__cmwSteps({ go: ${to === 'last' ? '__cmwSteps().planes.length - 1' : to} }), 1`);
          moving = '__cmwSteps().moving';
          // (the Play gate holds a glide until the chain is prepared: waited for here, at most 90 s)
          await B.until('(() => { const s = __cmwSteps(); return !s.ready || s.ready.ready; })()', 90000, 250).catch(() => {});
        }
        if (SETUP) await B.ev(SETUP);
        if (UNTIL) await B.until(UNTIL, 180000, 250);
        await settle(B);
        const openMs = Date.now() - t0;
        // one glide to plane `to`: its frames (inject.js's), its sampled places and its GL calls
        const glide = async (to) => {
          const gl0 = await B.ev('Object.assign({}, __glc)');
          await B.ev(classic ? '__sampStart(() => __cmwGlide().x)' : '__sampStart(() => __cmwSteps().x)');
          const a = await B.ev(`(__perf.sync = ${SYNC}, performance.now())`);
          await go(to);
          await B.until(`!(${moving})`, 60000, 16);
          const b = await B.ev('performance.now()');
          const smp = await B.ev('__sampStop()');
          const gl1 = await B.ev('Object.assign({}, __glc)');
          const fr = await B.ev(`__perf.frames.filter((f) => f.ts >= ${a} - 1 && f.t0 <= ${b}).map((f) => [f.ts, f.t0, f.t1, f.cpu, f.gpu, f.draws])`);
          // (the frames that drew: in the classic view every frame of the glide, whose plane Y is drawn on a 2D canvas with no
          // WebGL draw)
          const drawn = classic ? fr : fr.filter((f) => f[5] > 0 || f[3] > 1.5);
          const ints = [];
          for (let i = 1; i < drawn.length; i++) ints.push(drawn[i][0] - drawn[i - 1][0]);
          let mv = -1;
          const vis = [];
          for (let i = 1; i < smp.length; i++) if (smp[i][1] !== smp[i - 1][1]) { if (mv < 0) mv = smp[i][0] - a; vis.push(smp[i][0]); }
          const vint = [];
          for (let i = 1; i < vis.length; i++) vint.push(vis[i] - vis[i - 1]);
          const gl = {};
          for (const k of Object.keys(gl1)) gl[k] = gl1[k] - gl0[k];
          return { wait: mv, vint, mdur: vis.length ? vis[vis.length - 1] - a - mv : 0, n: drawn.length, ints, cpu: drawn.map((f) => f[3]), gpu: drawn.map((f) => f[4]), gl };
        };
        const [A, Bk] = classic ? ['last', 0] : [0, 'last'];
        const first = await glide(Bk);
        await settle(B, 10000);
        await glide(A);
        await settle(B, 10000);
        if (PROF) await B.send('Profiler.enable'), await B.send('Profiler.setSamplingInterval', { interval: 200 }), await B.send('Profiler.start');
        const G = [];
        for (let i = 0; i < REPS; i++) { G.push(await glide(Bk)); await settle(B, 8000); G.push(await glide(A)); await settle(B, 8000); }
        if (PROF) {
          const { profile } = await B.send('Profiler.stop');
          fs.writeFileSync(path.join(path.dirname(path.resolve(OUT || 'x')), `${LABEL}.${key}.cpuprofile`), JSON.stringify(profile));
        }
        const all = (k) => G.flatMap((g) => g[k]);
        const nfr = G.reduce((s, g) => s + g.n, 0);
        const glPer = {};
        for (const k of Object.keys(G[0].gl)) glPer[k] = r1(G.reduce((s, g) => s + g.gl[k], 0) / Math.max(1, nfr));
        const res = {
          openMs, firstWait: r1(first.wait), wait50: r1(q(G.map((g) => g.wait), 0.5)), waitMax: r1(Math.max(...G.map((g) => g.wait))), mdur: r1(q(G.map((g) => g.mdur), 0.5)),
          vint50: r1(q(all('vint'), 0.5)), vint95: r1(q(all('vint'), 0.95)), vintMax: r1(Math.max(0, ...all('vint'))),
          frames: nfr, int50: r1(q(all('ints'), 0.5)), int95: r1(q(all('ints'), 0.95)),
          cpu50: r1(q(all('cpu'), 0.5)), cpu95: r1(q(all('cpu'), 0.95)), gpu50: r1(q(all('gpu'), 0.5)), gpu95: r1(q(all('gpu'), 0.95)),
          gl: glPer, seq: G.map((g) => g.gpu.map((x, i) => r1(x + g.cpu[i]))),
          probe: classic ? null : await B.ev('(() => { const s = __cmwSteps(); return { cost: s.aheadCost, plan: s.aheadPlan, ahead: s.ahead, probe: s.aheadProbe, half: s.half }; })()').catch(() => null),
          exceptions: B.logs().filter((l) => l.t === 'EXC').map((l) => l.m).slice(0, 3),
        };
        out[key] = res;
        console.log(`${LABEL} ${key}: WAIT first ${res.firstWait} med ${res.wait50} max ${res.waitMax} | motion ${res.mdur} ms, shown int ${res.vint50}/${res.vint95} max ${res.vintMax} || fr ${nfr} | int ${res.int50}/${res.int95} | cpu ${res.cpu50}/${res.cpu95} gpu ${res.gpu50}/${res.gpu95} | gl/frame draw ${glPer.draw} uni ${glPer.uniform} buf ${glPer.bufferData}+${glPer.bufferSubData} ${Math.round(glPer.bufBytes / 1024)}KB tex ${glPer.texImage}+${glPer.texSub} ${Math.round(glPer.texBytes / 1024)}KB rp ${glPer.readPixels} err ${glPer.getError} fbs ${glPer.checkFramebufferStatus} fb ${glPer.bindFramebuffer} prog ${glPer.useProgram} wait ${glPer.clientWait}`);
      } catch (e) {
        out[key] = { error: String(e).slice(0, 300) };
        console.log(`${LABEL} ${key}: ERROR ${String(e).slice(0, 300)}`);
      }
    }
  } finally {
    await B.close();
    close();
  }
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
}

module.exports = { SC, RUNS, BASE, stateOf, serve, pageBase, openRun, settle };
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
