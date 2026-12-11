#!/usr/bin/env node
'use strict';
// A still carried Landscape frame's refined draw with its split off and on (#3146): the GPU time of the refined cells'
// draws (drawRefined) per redraw, and whether the pixels agree. Per view: the steps view on the Landscape, All at once, a
// glide frame held at u (__cmwSteps({ x: u })) until it is refined and every split is read (carrySplitWant); then the
// frame is redrawn REPS times with the split off (GLR._lw.noSplit: every refined cell one instance a triangle, the draw
// as it was before the split) and REPS times with it on, alternating, each draw under drawRefined bracketed by a 1-px
// readPixels, and the left pane's pixels hashed after each (FNV-1a over canvasL's RGBA). The same after an orbit (the
// camera turned YAW radians while held, the frame refined again) and parked at u (__cmwSteps({ park: u })). Also kept:
// the first refined frame's drawRefined and drawLandscape ms (its split is made after it, so it is drawn as before), the
// split's pass ms (a task of its own after the frame) and its lists' CPU ms and counts (__cmwLandRf().split).
//
//   node tools/land_split_held.js [--dist DIR | --url URL] [--views V] [--u U] [--reps N] [--dpr N] [--out FILE]
//
// --dist, --url, --dpr: as tools/glide_perf.js (default the checkout's dist/)
// --views  scene:tag@cx,cy,s separated by ';', the scene one of tools/glide_perf.js's (default the land scene at x1
//          (s 52) and x1/4 (s 13), and √ then log, a cut and a branch point in view, at s 75)
// --u      the glide place held (default 0.5); --reps: redraws per mode and place (default 5)
// One line per view and place: the pane's hash in each mode (one when they agree), and the refined draw's ms per redraw,
// p50 and p95, off and on. Exit 1 when the pixels differ between the modes.
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const { launch } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const P = require('./glide_perf.js');

const YAW = 0.35, SPLIT_QUIET_MS = 1500;
// the timers, installed once the scene is open: each drawLandscape call's ms with its refined draws' ms and count, and
// the split's pass draws' ms (the GL contexts are inject.js's, __perf.gls)
const WRAP = `(() => {
  const T = window.__lsh = { frames: [], cur: null, pass: [] }, px = new Uint8Array(4);
  const sync = () => { for (const g of __perf.gls || []) { if (g.isContextLost()) continue; const fb = g.getParameter(g.READ_FRAMEBUFFER_BINDING), pb = g.getParameter(g.PIXEL_PACK_BUFFER_BINDING); if (fb) g.bindFramebuffer(g.READ_FRAMEBUFFER, null); if (pb) g.bindBuffer(g.PIXEL_PACK_BUFFER, null); try { g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); } catch (e) {} if (fb) g.bindFramebuffer(g.READ_FRAMEBUFFER, fb); if (pb) g.bindBuffer(g.PIXEL_PACK_BUFFER, pb); } };
  const f = GLR.drawLandscape;
  GLR.drawLandscape = function (...a) { sync(); const t0 = performance.now(); T.cur = { rf: 0, n: 0, all: 0 }; try { return f.apply(this, a); } finally { sync(); T.cur.all = performance.now() - t0; T.frames.push(T.cur); T.cur = null; } };
  for (const g of __perf.gls || []) for (const fn of ['drawArraysInstanced', 'drawElementsInstanced', 'drawArrays']) {
    const o = g[fn].bind(g);
    g[fn] = (...a) => {
      const st = new Error().stack || '', rf = !!T.cur && /drawRefined/.test(st), pass = /carrySplitStep/.test(st);
      if (!rf && !pass) return o(...a);
      sync(); const t0 = performance.now(); const r = o(...a); sync(); const ms = performance.now() - t0;
      if (rf) { T.cur.rf += ms; T.cur.n++; } else T.pass.push(ms);
      return r;
    };
  }
  return 1;
})()`;
const HASH = `(() => { const c = document.getElementById('canvasL'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 2166136261; for (let i = 0; i < d.length; i++) h = Math.imul(h ^ d[i], 16777619) >>> 0; return h.toString(16).padStart(8, '0'); })()`;
// a frame drawn and nothing pending: its programs linked, no frame queued, its refinement built
const QUIET = '__cmwSteps().ready.ready && GLR.pendingLinks === 0 && !GLR.frameStatus().pending && !__cmwLandRf().pending';
const MADE = '(__cmwLandRf().split || {}).made || 0';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const r1 = (x) => Math.round(x * 10) / 10;
const q = (l, p) => { if (!l.length) return null; const s = l.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1) + 0.5))]; };

// the frame refined and its splits read: quiet, and no split read for SPLIT_QUIET_MS
async function splitDone(B) {
  let last = -1, t = Date.now();
  for (;;) {
    await B.until(QUIET, 120000, 100).catch(() => {});
    const m = await B.ev(MADE);
    if (m === last && Date.now() - t > SPLIT_QUIET_MS) return m;
    if (m !== last) { last = m; t = Date.now(); }
    await sleep(250);
  }
}
// reps redraws in each mode, alternating (redraw: the expression that draws the frame again) -> { hash, ms }
async function modes(B, redraw, reps) {
  const r = { hash: { off: new Set(), on: new Set() }, ms: { off: [], on: [] } };
  for (let i = 0; i < 2 * reps; i++) {
    const m = i % 2 ? 'on' : 'off';
    await B.ev(`(GLR._lw = ${m === 'off' ? '{ noSplit: true }' : 'null'}, __lsh.frames = [], 1)`);
    await B.ev(`new Promise((res) => { ${redraw}; requestAnimationFrame(() => requestAnimationFrame(() => res(1))); })`);
    await B.until(QUIET, 60000, 100).catch(() => {});
    const fr = (await B.ev('__lsh.frames')).filter((f) => f.n > 0);
    if (fr.length) r.ms[m].push(r1(fr[fr.length - 1].rf));
    r.hash[m].add(await B.ev(HASH));
  }
  await B.ev('(GLR._lw = null, 1)');
  return { hash: { off: [...r.hash.off], on: [...r.hash.on] }, ms: r.ms };
}

async function main() {
  const argv = process.argv.slice(2);
  const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
  const views = opt('views', 'land:x1@0,0,52;land:x1/4@0,0,13;spanlogland:x1@0,0,75').split(';').map((t) => {
    const [scene, rest] = t.split(':'), [tag, a] = rest.split('@'), [cx, cy, s] = a.split(',').map(Number);
    if (!P.RUNS[scene]) throw new Error(`no scene ${scene}`);
    return { scene, tag, v: { cx, cy, s } };
  });
  const U = +opt('u', '0.5'), REPS = +opt('reps', '5'), DPR = +opt('dpr', '1');
  const { base, close } = await P.pageBase({ dist: opt('dist', null), url: opt('url', null) });
  const B = await launch({ inject: fs.readFileSync(path.join(ROOT, 'test', 'regress', 'perf', 'inject.js'), 'utf8'), dpr: DPR });
  const out = { meta: { u: U, reps: REPS, dpr: DPR, chrome: B.version.product, drawnBy: null }, views: {} };
  let bad = 0;
  try {
    for (const { scene, tag, v } of views) {
      await P.openRun(B, base, scene);
      await P.settle(B);
      out.meta.drawnBy = out.meta.drawnBy || await B.ev(`(() => { const g = __perf.gls[0], x = g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER); })()`);
      await B.ev(`(__perf.sync = false, __cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }), __cmwSet('srcView', ${JSON.stringify(v)}), 1)`);
      await B.until(QUIET, 180000, 100).catch(() => {});
      await B.ev(`__cmwSteps({ x: ${U - 0.05} }), 1`);
      await P.settle(B, 20000);
      await B.ev(WRAP);
      await B.ev(`(__lsh.frames = [], __cmwSteps({ x: ${U} }), 1)`);
      await splitDone(B);
      const first = (await B.ev('__lsh.frames')).find((f) => f.n > 0) || null;
      const row = { first: first && { rf: r1(first.rf), all: r1(first.all) }, split: await B.ev('__cmwLandRf().split || null'), pass: (await B.ev('__lsh.pass')).map(r1) };
      row.held = await modes(B, `__cmwSteps({ x: ${U} })`, REPS);
      const cam = await B.ev(`__cmwCam('L')`);
      await B.ev(`__cmwCam('L', { yaw: ${cam.yaw} + ${YAW} }), 1`);
      await splitDone(B);
      row.orbit = await modes(B, `__cmwSteps({ x: ${U} })`, REPS);
      await B.ev(`__cmwCam('L', { yaw: ${cam.yaw} }), 1`);
      await B.ev(`__cmwSteps({ park: ${U} }), 1`);
      await splitDone(B);
      row.parked = await modes(B, '__cmwSteps({ x: __cmwSteps().x })', REPS);
      out.views[`${scene} ${tag}`] = row;
      const s = row.split || {};
      console.log(`${scene} ${tag}: first refined frame drawRefined ${row.first ? row.first.rf : '-'} ms, drawLandscape ${row.first ? row.first.all : '-'} ms; split pass ${r1(row.pass.reduce((a, b) => a + b, 0))} ms in ${row.pass.length} draws, lists ${r1(s.ms || 0)} ms, ${s.cells || 0} cells of which ${s.dirty || 0} with a triangle left out`);
      for (const k of ['held', 'orbit', 'parked']) {
        const m = row[k], same = m.hash.off.length === 1 && m.hash.on.length === 1 && m.hash.off[0] === m.hash.on[0];
        if (!same) bad++;
        console.log(`  ${same ? 'same' : 'DIFF'}  ${k.padEnd(7)} ${same ? m.hash.on[0] : `off ${m.hash.off.join('/')} on ${m.hash.on.join('/')}`}  drawRefined ms p50/p95 off ${q(m.ms.off, 0.5)}/${q(m.ms.off, 0.95)}  on ${q(m.ms.on, 0.5)}/${q(m.ms.on, 0.95)}`);
      }
    }
  } finally {
    await B.close();
    close();
  }
  console.log(`drawn by: ${out.meta.drawnBy}`);
  if (opt('out', null)) fs.writeFileSync(opt('out'), JSON.stringify(out, null, 1));
  process.exit(bad ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
