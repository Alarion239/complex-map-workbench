#!/usr/bin/env node
'use strict';
// A still carried Landscape frame's refinement built between frames (#3146, src/gl/06-carry-build.js), against a build
// that refines in frames (--base): per view, the steps view on the Landscape, All at once, a glide frame held at u
// (__cmwSteps({ x: u }), after a hold 0.05 before it), STOPS times:
// - stop → refined: the ms from the stop (the thread set at u) to the end of the first drawLandscape call that draws
//   the carry's refinement (its carriedRf names a grid);
// - the longest main-thread block between them (the longest task, PerformanceObserver 'longtask'), and the longest
//   drawLandscape call (each bracketed by a 1-px readPixels, so its GPU work counts);
// - input → frame: CAM_AT ms after the stop's frame (inside the build), the camera turned CAM_YAW (__cmwCam, which
//   draws a frame and is no motion, so the build goes on), and the ms from that input to the end of the frame it draws;
// then the refined frame's pixels (FNV-1a over canvasL's RGBA) held, after an orbit (the camera turned YAW while held,
// refined again) and parked at u (__cmwSteps({ park: u })). With --base, the same on the base build first, view by
// view: the hashes must agree (exit 1 when they differ).
//
//   node tools/land_build_held.js [--dist DIR | --url URL] [--base DIR] [--views V] [--u U] [--stops N] [--dpr N]
//   [--out FILE]
//
// --dist, --url, --dpr: as tools/glide_perf.js (default the checkout's dist/)
// --base:  a dist/ built from the base commit
// --views: scene:tag@cx,cy,s separated by ';', the scene one of tools/glide_perf.js's (default the land scene at x1
//          (s 52) and x1/4 (s 13), and √ then log, a cut and a branch point in view, at s 75)
// --u:     the glide place held (default 0.5)
// --stops: stops a view and build (default 3)
// One line per view and build: stop → refined, the longest task and drawLandscape call, input → frame (p50/max over the
// stops), and the steps of the build (06-carry-build.js's, [passes, rows] each) where there are; then the hashes.
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const { launch } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const P = require('./glide_perf.js');

const YAW = 0.35, CAM_YAW = 0.02, CAM_AT = 450;
// (in the page: each drawLandscape call's start, ms and whether it draws the refinement; the longest tasks; the
// camera's input time and its frame's end)
const WRAP = `(() => {
  const T = window.__lbh = { t0: 0, calls: [], long: [], inAt: null, inMs: null }, px = new Uint8Array(4);
  const sync = () => { for (const g of __perf.gls || []) { if (g.isContextLost()) continue; const fb = g.getParameter(g.READ_FRAMEBUFFER_BINDING), pb = g.getParameter(g.PIXEL_PACK_BUFFER_BINDING); if (fb) g.bindFramebuffer(g.READ_FRAMEBUFFER, null); if (pb) g.bindBuffer(g.PIXEL_PACK_BUFFER, null); try { g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); } catch (e) {} if (fb) g.bindFramebuffer(g.READ_FRAMEBUFFER, fb); if (pb) g.bindBuffer(g.PIXEL_PACK_BUFFER, pb); } };
  new PerformanceObserver((l) => { for (const e of l.getEntries()) T.long.push([e.startTime - T.t0, e.duration]); }).observe({ type: 'longtask' });
  const f = GLR.drawLandscape;
  GLR.drawLandscape = function (...a) {
    sync(); const t0 = performance.now(); let out = null;
    try { return (out = f.apply(this, a)); } finally {
      sync(); const t1 = performance.now();
      T.calls.push([t0 - T.t0, t1 - t0, out && out.carriedRf && Object.keys(out.carriedRf).length ? 1 : 0]);
      if (T.inAt != null && T.inMs == null && t0 >= T.inAt) T.inMs = t1 - T.inAt;
    }
  };
  return 1;
})()`;
const HASH = `(() => { const c = document.getElementById('canvasL'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 2166136261; for (let i = 0; i < d.length; i++) h = Math.imul(h ^ d[i], 16777619) >>> 0; return h.toString(16).padStart(8, '0'); })()`;
const QUIET = '__cmwSteps().ready.ready && GLR.pendingLinks === 0 && !GLR.frameStatus().pending && !__cmwLandRf().pending';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const q = (l, p) => { if (!l.length) return null; const s = l.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1) + 0.5))]; };
// the frame quiet and every split read (no split read for 1.5 s)
async function done(B) {
  let last = -1, t = Date.now();
  for (;;) {
    await B.until(QUIET, 120000, 100).catch(() => {});
    const m = await B.ev('(__cmwLandRf().split || {}).made || 0');
    if (m === last && Date.now() - t > 1500) return;
    if (m !== last) { last = m; t = Date.now(); }
    await sleep(250);
  }
}
// a stop at u from u - 0.05 -> { refined, longTask, longCall, input, steps }
async function stop(B, u) {
  await B.ev(`__cmwSteps({ x: ${u - 0.05} }), 1`);
  await done(B);
  await B.ev(`(__lbh.calls = [], __lbh.long = [], __lbh.inAt = __lbh.inMs = null, __lbh.t0 = performance.now(), __cmwSteps({ x: ${u} }), 1)`);
  // (the camera's input inside the build: CAM_AT ms after the stop's frame has ended)
  await B.until('__lbh.calls.length > 0', 60000, 20).catch(() => {});
  const c0 = await B.ev('__lbh.calls[0]');
  await B.ev(`new Promise((res) => setTimeout(() => { const c = __cmwCam('L'); __lbh.inAt = performance.now(); __cmwCam('L', { yaw: c.yaw + ${CAM_YAW} }); res(1); }, Math.max(0, ${c0[0] + c0[1] + CAM_AT} - (performance.now() - __lbh.t0))))`);
  await B.until('__lbh.calls.some((c) => c[2])', 120000, 50).catch(() => {});
  const r = await B.ev('({ calls: __lbh.calls, long: __lbh.long, inMs: __lbh.inMs, inAt: __lbh.inAt - __lbh.t0, build: (__cmwLandRf().build || null) })');
  const k = r.calls.findIndex((c) => c[2]), end = k >= 0 ? r.calls[k][0] + r.calls[k][1] : null;
  await B.ev(`__cmwCam('L', { yaw: __cmwCam('L').yaw - ${CAM_YAW} }), 1`);
  await done(B);
  const before = r.calls.slice(0, k + 1);
  return {
    refined: end, longTask: Math.max(0, ...r.long.filter(([t]) => end == null || t <= end).map(([, d]) => d)), longCall: Math.max(0, ...before.map((c) => c[1])),
    input: r.inMs, calls: before.length, steps: r.build && r.build.steps ? r.build.steps.length : null, swapped: !!(r.build && r.build.t1),
  };
}
async function hashes(B, u) {
  const h = {};
  await B.ev(`__cmwSteps({ x: ${u} }), 1`);
  await done(B);
  h.held = await B.ev(HASH);
  const cam = await B.ev(`__cmwCam('L')`);
  await B.ev(`__cmwCam('L', { yaw: ${cam.yaw} + ${YAW} }), 1`);
  await done(B);
  h.orbit = await B.ev(HASH);
  await B.ev(`__cmwCam('L', { yaw: ${cam.yaw} }), 1`);
  await B.ev(`__cmwSteps({ park: ${u} }), 1`);
  await done(B);
  h.parked = await B.ev(HASH);
  await B.ev(`__cmwSteps({ x: ${u} }), 1`);
  await done(B);
  return h;
}
async function run(B, base, view, u, stops) {
  await P.openRun(B, base, view.scene);
  await P.settle(B);
  await B.ev(`(__perf.sync = false, __cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }), __cmwSet('srcView', ${JSON.stringify(view.v)}), 1)`);
  await B.until(QUIET, 180000, 100).catch(() => {});
  await B.ev(WRAP);
  const s = [];
  for (let i = 0; i < stops; i++) s.push(await stop(B, u));
  return { stops: s, hash: await hashes(B, u) };
}
function line(tag, r) {
  const st = r.stops, f = (k) => `${Math.round(q(st.map((x) => x[k]).filter((x) => x != null), 0.5))}/${Math.round(Math.max(...st.map((x) => x[k] || 0)))}`;
  return `  ${tag.padEnd(5)} stop → refined ms p50/max ${f('refined')}  longest task ${f('longTask')}  longest drawLandscape ${f('longCall')}  input → frame ${f('input')}  calls to it ${st.map((x) => x.calls).join(',')}${st[0].steps != null ? `  steps ${st.map((x) => x.steps).join(',')}` : ''}`;
}

async function main() {
  const argv = process.argv.slice(2);
  const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
  const views = opt('views', 'land:x1@0,0,52;land:x1/4@0,0,13;spanlogland:x1@0,0,75').split(';').map((t) => {
    const [scene, rest] = t.split(':'), [tag, a] = rest.split('@'), [cx, cy, s] = a.split(',').map(Number);
    if (!P.RUNS[scene]) throw new Error(`no scene ${scene}`);
    return { scene, tag, v: { cx, cy, s } };
  });
  const U = +opt('u', '0.5'), STOPS = +opt('stops', '3'), DPR = +opt('dpr', '1'), BASE = opt('base', null);
  const pages = { new: await P.pageBase({ dist: opt('dist', null), url: opt('url', null) }) };
  if (BASE) pages.base = await P.pageBase({ dist: BASE });
  const B = await launch({ inject: fs.readFileSync(path.join(ROOT, 'test', 'regress', 'perf', 'inject.js'), 'utf8'), dpr: DPR });
  const out = { meta: { u: U, stops: STOPS, dpr: DPR, chrome: B.version.product, drawnBy: null }, views: {} };
  let bad = 0;
  try {
    for (const view of views) {
      const row = out.views[`${view.scene} ${view.tag}`] = {};
      for (const k of BASE ? ['base', 'new'] : ['new']) {
        row[k] = await run(B, pages[k].base, view, U, STOPS);
        out.meta.drawnBy = out.meta.drawnBy || await B.ev(`(() => { const g = __perf.gls[0], x = g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER); })()`);
      }
      console.log(`${view.scene} ${view.tag}:`);
      for (const k of Object.keys(row)) console.log(line(k, row[k]));
      for (const h of ['held', 'orbit', 'parked']) {
        const hs = Object.keys(row).map((k) => row[k].hash[h]), same = hs.every((x) => x === hs[0]);
        if (!same) bad++;
        console.log(`  ${same ? 'same' : 'DIFF'}  ${h.padEnd(6)} ${Object.keys(row).map((k, i) => `${k} ${hs[i]}`).join('  ')}`);
      }
    }
  } finally {
    await B.close();
    for (const p of Object.values(pages)) p.close();
  }
  console.log(`drawn by: ${out.meta.drawnBy}`);
  if (opt('out', null)) fs.writeFileSync(opt('out'), JSON.stringify(out, null, 1));
  process.exit(bad ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
