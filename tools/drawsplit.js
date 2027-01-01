#!/usr/bin/env node
'use strict';
// drawsplit (#3402, #3868): where a steps-view frame's GPU time goes, draw by draw, on the six bar scenes of
// tools/glide_perf.js (poly, rat, def, defin, pull, land: its scenes and setups, as glide_ratchet and the scoreboard
// run them), at rest and in a glide, as JSON. A profiling tool: it reads the page through its hooks and wraps WebGL's
// draw calls in the page; it changes nothing in the app.
//
// Usage (a checkout at the head to measure, built with python3 build.py; one browser a dpr, so one run a dpr):
//   node tools/drawsplit.js [--dpr 2] [--scenes poly,rat,def,defin,pull,land] [--timer auto|1|0] [--gn 6]
//                           [--clock 50] [--park 0.5] [--frames 3] [--rest 1] [--glide 1] [--dist dist] [--out FILE]
//   e.g. for d in 2 1; do node tools/drawsplit.js --dpr $d --out drawsplit_d$d.json; done
// On a Mac, CHROME_BIN may name Chrome (test/regress/perf/cdp.js finds the usual places). On Linux's llvmpipe, the
// lavapipe environment of ci/README.md (Layout invariants).
//
// Per scene, after the steps view is on its surface and scope at plane 0 and the Play gate's chain is ready:
//   - rest (--rest 1): parked mid-glide (u = --park), --frames forced frames timed draw by draw, then the same frames
//     with each draw under a 1 x 1 scissor (the vertex stage, clipping and triangle setup still run, next to no
//     fragment is shaded): frame (the sum of its draws), geometry (the scissored sum), fragment (frame - geometry), the
//     triangles the frame submits (TRIANGLES count/3, STRIP/FAN count - 2, times instances) and those per device px;
//   - glide (--glide 1): from the park to the last plane on a fixed clock (--clock ms of glide time a frame), four
//     times, each from the park again: a warm-up glide (not counted: its first-link frames), then
//       user:  no wrapper, each frame's requestAnimationFrame interval, what the user sees (the compositor included):
//              the median of the first --gn frames at the glide's own peel (the least layerN it reaches; the press's
//              fade frames before it are counted apart) and how many of those are within 16.7 ms;
//       draws: every draw timed, its frame's sum, triangles and triangles per device px (median of the same frames);
//       geom:  every draw under the 1 x 1 scissor, its frame's sum (median); fragment = draws - geom.
// Timing per draw: --timer auto (the default) wraps each draw in an EXT_disjoint_timer_query_webgl2 TIME_ELAPSED query
// where the extension exists and the renderer is not a software one (llvmpipe, SwiftShader); a draw made while the
// app's own query is open, or where queries are off (--timer 0), is bracketed by blocking 1 x 1 readPixels of the bound
// framebuffer instead (the barrier). Each animation frame reads GPU_DISJOINT_EXT, and the draws whose results were
// still pending when it was set are thrown away (null, counted in disjoint). Timed glides' own frame intervals are
// not the user's (the timing adds to them): only the user glide's are.
// The 1-min load average is read before each scene (ci/perf_busy.js's quietWait, up to 60 s for it to fall under
// defaultLoadMax) and reported. The JSON's meta holds the GPU's vendor and renderer strings, the GL version and Chrome's.
// On a software renderer the ms show the shape of the cost (geometry against fragment), not a verdict against 16.7 ms.
const fs = require('fs');
const path = require('path');
const os = require('os');
const ROOT = path.resolve(__dirname, '..');
const GP = require('./glide_perf.js');
const { COUNT } = require('./glide_kit.js');
const { launch, sleep } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const BUSY = require(path.join(ROOT, 'ci', 'perf_busy.js'));
const INJECT = fs.readFileSync(path.join(ROOT, 'test', 'regress', 'perf', 'inject.js'), 'utf8');

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const DPR = +opt('dpr', '1'), FRAMES = +opt('frames', '3'), GN = +opt('gn', '6'), CLOCK = +opt('clock', '50');
const PARK = +opt('park', '0.5'), REST = opt('rest', '1') === '1', GLIDE = opt('glide', '1') === '1';
const SCENES = opt('scenes', 'poly,rat,def,defin,pull,land').split(','), TIMER = opt('timer', 'auto'), OUT = opt('out', null);
const LOAD_MAX = BUSY.defaultLoadMax(os.cpus().length);
const med = (a) => { const s = a.filter((x) => x != null && Number.isFinite(x)).sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
const r1 = (x) => (x == null || !Number.isFinite(x) ? null : Math.round(x * 10) / 10);

// the page's draw wrapper, window.__ds: on (timing), mode ('normal' or 'px1'), rec (the draws timed, each with its
// frame index fi), timer (queries in use), tick() (an animation frame: the disjoint read and the results that came)
const WRAP = (useTimer) => `(() => {
  if (window.__ds) return window.__ds.timer;
  const gl = GLR.gl, ext = ${useTimer ? 'gl.getExtension(\'EXT_disjoint_timer_query_webgl2\')' : 'null'};
  const D = window.__ds = { on: false, mode: 'normal', rec: [], pend: [], timer: !!ext, disjoint: 0, fi: 0, progs: new Map() };
  const bar = () => {
    const f = gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_FORMAT), t = gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE);
    const b = t === gl.FLOAT ? new Float32Array(4) : t === gl.UNSIGNED_BYTE ? new Uint8Array(4) : t === gl.HALF_FLOAT ? new Uint16Array(4) : new Uint32Array(4);
    try { gl.readPixels(0, 0, 1, 1, f, t, b); } catch (e) { /* (no readable framebuffer) */ }
  };
  const tris = (m, c) => (m === gl.TRIANGLES ? Math.floor(c / 3) : m === gl.TRIANGLE_STRIP || m === gl.TRIANGLE_FAN ? Math.max(0, c - 2) : 0);
  const wrap = (name, cnt, inst) => {
    const o = gl[name].bind(gl);
    gl[name] = function (...a) {
      if (!D.on) return o(...a);
      let sc = null;
      if (D.mode === 'px1') {
        sc = [gl.isEnabled(gl.SCISSOR_TEST), gl.getParameter(gl.SCISSOR_BOX)];
        const v = gl.getParameter(gl.VIEWPORT);
        gl.enable(gl.SCISSOR_TEST); gl.scissor(v[0], v[1], 1, 1);
      }
      const pr = gl.getParameter(gl.CURRENT_PROGRAM);
      if (!D.progs.has(pr)) D.progs.set(pr, D.progs.size);
      const r = { fi: D.fi, tris: tris(a[0], a[cnt]) * (inst >= 0 ? a[inst] : 1), prog: D.progs.get(pr), ms: null };
      const q = ext && !gl.getQuery(ext.TIME_ELAPSED_EXT, gl.CURRENT_QUERY) ? gl.createQuery() : null;
      if (q) { gl.beginQuery(ext.TIME_ELAPSED_EXT, q); o(...a); gl.endQuery(ext.TIME_ELAPSED_EXT); r.q = q; D.pend.push(r); }
      else { bar(); const t0 = performance.now(); o(...a); bar(); r.ms = performance.now() - t0; r.bar = true; }
      if (sc) { if (!sc[0]) gl.disable(gl.SCISSOR_TEST); gl.scissor(sc[1][0], sc[1][1], sc[1][2], sc[1][3]); }
      D.rec.push(r);
    };
  };
  wrap('drawArrays', 2, -1); wrap('drawArraysInstanced', 2, 3); wrap('drawElements', 1, -1); wrap('drawElementsInstanced', 1, 4);
  D.bar = bar;
  // (an animation frame: a disjoint read throws away the results still pending; those available are taken; true when
  // none is pending)
  D.tick = () => {
    if (!ext) return true;
    if (gl.getParameter(ext.GPU_DISJOINT_EXT)) { for (const r of D.pend) { gl.deleteQuery(r.q); r.q = null; r.ms = NaN; D.disjoint++; } D.pend = []; return true; }
    while (D.pend.length && gl.getQueryParameter(D.pend[0].q, gl.QUERY_RESULT_AVAILABLE)) {
      const r = D.pend.shift();
      r.ms = gl.getQueryParameter(r.q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(r.q); r.q = null;
    }
    return !D.pend.length;
  };
  D.sum = (rs) => ({ ms: rs.reduce((a, d) => a + (Number.isFinite(d.ms) ? d.ms : 0), 0), bad: rs.some((d) => !Number.isFinite(d.ms)), tris: rs.reduce((a, d) => a + d.tris, 0), n: rs.length });
  return D.timer;
})()`;

// waits for the wrapper's pending results (at most 3 s; B.ev does not await a promise, so it polls)
async function drain(B) {
  for (let i = 0; i < 150; i++) {
    if (await B.ev('window.__ds.tick()')) return;
    await sleep(20);
  }
}

// one forced frame at rest, timed in mode -> { ms, bad, tris, n, layerN }
async function restFrame(B, mode) {
  await B.ev(`(window.__ds.mode = '${mode}', window.__ds.rec = [], window.__ds.on = true, __cmwSteps({ frameStill: true }), 1)`);
  // (its draws done: a draw recorded and none for 300 ms)
  let n = -1, still = 0;
  const t0 = Date.now();
  for (;;) {
    const k = await B.ev('window.__ds.rec.length');
    if (k > 0 && k === n) { if (++still >= 6) break; } else still = 0;
    n = k;
    if (Date.now() - t0 > 120000) break;
    await sleep(50);
  }
  await B.ev('(window.__ds.on = false, 1)');
  await drain(B);
  return B.ev('(() => { const D = window.__ds, s = D.sum(D.rec); D.rec = []; return Object.assign(s, { layerN: __cmwSteps().layerN }); })()');
}

// parks the glide at PARK and waits until it no longer moves and the page is quiet (the ready gauge is the Play
// gate's, at a plane: a parked glide does not read it)
async function park(B) {
  await B.ev(`(__cmwSteps({ clock: 0 }), __cmwSteps({ park: ${PARK} }), 1)`);
  await B.until('!__cmwSteps().moving', 60000, 100).catch(() => {});
  await GP.settle(B);
}

// one glide from the park to the last plane on the fixed clock; mode null (no wrapper), 'normal' or 'px1' -> its frames
// [{ dt, anim, layerN, ms, bad, tris, n }] (ms, tris: the draws recorded for that frame, timed modes only)
async function glide(B, mode) {
  await park(B);
  console.error(`[drawsplit] glide ${mode || 'user'}`);
  await B.ev(`(() => { const D = window.__ds, G = D.G = []; let last = null;
    D.rec = []; D.fi = 0; D.mode = ${JSON.stringify(mode || 'normal')}; D.on = ${mode ? 'true' : 'false'}; D.gDone = false;
    const tick = () => { try { const t = performance.now(), s = __cmwSteps();
      D.tick();
      if (last !== null) G.push({ dt: t - last, anim: !!s.anim, layerN: s.layerN || 0, fi: D.fi });
      D.fi++; last = t;
      if (G.length < 150 && (s.anim || G.length < 3)) requestAnimationFrame(tick); else { D.on = false; D.gDone = true; }
    } catch (e) { D.err = String(e); D.on = false; D.gDone = true; } };
    __cmwSteps({ clock: ${CLOCK} }); __cmwSteps({ go: __cmwSteps().planes.length - 1 }); requestAnimationFrame(tick); return 1; })()`);
  const done = await B.until('window.__ds.gDone', 300000, 200).then(() => true, () => false);
  if (!done) throw new Error(`the glide (${mode || 'user'}) did not end in 300 s: ${JSON.stringify(await B.ev('(() => { const D = window.__ds, s = __cmwSteps(); return { frames: D.G && D.G.length, anim: s.anim, moving: s.moving, x: s.x, err: D.err || null }; })()'))}`);
  await drain(B);
  // (a frame's draws: those recorded since the tick before the one that closed its interval, fi)
  return B.ev(`(() => { const D = window.__ds, by = new Map();
    for (const r of D.rec) { if (!by.has(r.fi)) by.set(r.fi, []); by.get(r.fi).push(r); }
    const out = D.G.map((g) => Object.assign({ dt: g.dt, anim: g.anim, layerN: g.layerN }, by.has(g.fi) ? D.sum(by.get(g.fi)) : {}));
    D.rec = []; D.G = null; return out; })()`);
}

// the frames of a glide at its own peel (the least layerN its moving frames reach), the first GN of them
const ownFrames = (G) => {
  const mv = G.filter((f) => f.anim);
  const least = mv.length ? Math.min(...mv.map((f) => f.layerN)) : null;
  return { least, fade: mv.filter((f) => f.layerN > least).length, frames: mv.filter((f) => f.layerN === least).slice(0, GN) };
};

async function main() {
  const { base, close } = await GP.pageBase({ dist: opt('dist', path.join(ROOT, 'dist')) });
  const B = await launch({ inject: COUNT + '\n' + INJECT, dpr: DPR });
  const out = { meta: { tool: 'drawsplit', dpr: DPR, chrome: B.version.product, frames: FRAMES, gn: GN, clock: CLOCK, park: PARK, loadMax: LOAD_MAX, scenes: SCENES } };
  try {
    for (const key of SCENES) {
      const t0 = Date.now();
      try {
        const load = +(await BUSY.quietWait({ limit: LOAD_MAX, maxWaitMs: 60000, pollMs: 1000, sleep, log: () => {} })).after.toFixed(2);
        await GP.stepsScene(B, base, key);
        await GP.settle(B);
        if (!out.meta.renderer) {
          Object.assign(out.meta, await B.ev(`(() => { const g = GLR.gl, x = g.getExtension('WEBGL_debug_renderer_info');
            return { vendor: x ? g.getParameter(x.UNMASKED_VENDOR_WEBGL) : null, renderer: x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : null,
              gl: g.getParameter(g.VERSION), timerExt: !!g.getExtension('EXT_disjoint_timer_query_webgl2') }; })()`));
        }
        const soft = /llvmpipe|swiftshader|software/i.test(out.meta.renderer || '');
        const timer = await B.ev(WRAP(TIMER === 'auto' ? !soft : TIMER === '1'));
        const canvas = await B.ev("(() => { const c = document.getElementById('canvasL'); return [c.width, c.height]; })()");
        const px = canvas[0] * canvas[1];
        const res = out[key] = { load, timer, canvas, devPx: px };
        if (REST) {
          await park(B);
          const N = [], P = [];
          for (let i = 0; i < FRAMES; i++) N.push(await restFrame(B, 'normal'));
          for (let i = 0; i < FRAMES; i++) P.push(await restFrame(B, 'px1'));
          const frame = med(N.map((f) => f.ms)), geom = med(P.map((f) => f.ms)), tris = med(N.map((f) => f.tris));
          res.rest = { layerN: N[0] && N[0].layerN, draws: N[0] && N[0].n, frame: r1(frame), geom: r1(geom), frag: r1(frame - geom), tris, trisPerPx: +(tris / px).toFixed(3),
            frames: N.map((f) => r1(f.ms)), px1: P.map((f) => r1(f.ms)) };
        }
        if (GLIDE) {
          await glide(B, null);   // (the warm-up: its first links, not counted)
          const U = ownFrames(await glide(B, null)), D = ownFrames(await glide(B, 'normal')), Q = ownFrames(await glide(B, 'px1'));
          const drawMs = med(D.frames.filter((f) => !f.bad).map((f) => f.ms)), geomMs = med(Q.frames.filter((f) => !f.bad).map((f) => f.ms));
          const tris = med(D.frames.map((f) => f.tris));
          res.glide = {
            peel: U.least, fadeFrames: U.fade, n: U.frames.length, user: r1(med(U.frames.map((f) => f.dt))), within16: U.frames.filter((f) => f.dt <= 16.7).length,
            userDts: U.frames.map((f) => r1(f.dt)), draws: r1(drawMs), geom: r1(geomMs), frag: r1(drawMs - geomMs), drawsN: med(D.frames.map((f) => f.n)),
            tris, trisPerPx: tris == null ? null : +(tris / px).toFixed(3),
            drawFrames: D.frames.map((f) => r1(f.ms)), geomFrames: Q.frames.map((f) => r1(f.ms)), discarded: D.frames.filter((f) => f.bad).length + Q.frames.filter((f) => f.bad).length,
          };
        }
        res.disjoint = await B.ev('window.__ds.disjoint');
        res.load1 = +os.loadavg()[0].toFixed(2);
        res.ms = Date.now() - t0;
        const g = res.glide, r = res.rest;
        console.log(`${key} dpr ${DPR}:${r ? ` rest ${r.frame} = ${r.geom} + ${r.frag} ms, ${r.trisPerPx} tri/px;` : ''}${g ? ` glide (peel ${g.peel}) user ${g.user} ms, ${g.within16}/${g.n} within 16.7; draws ${g.draws} = ${g.geom} + ${g.frag} ms, ${g.trisPerPx} tri/px` : ''}; load ${load}`);
      } catch (e) {
        out[key] = { error: String(e).slice(0, 400) };
        console.log(`${key} dpr ${DPR}: ERROR ${String(e).slice(0, 300)}`);
      }
    }
  } finally {
    await B.close();
    close();
  }
  const json = JSON.stringify(out, null, 1);
  if (OUT) fs.writeFileSync(OUT, json); else console.log(json);
}
main().catch((e) => { console.error(e); process.exit(1); });
