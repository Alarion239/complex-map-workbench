#!/usr/bin/env node
'use strict';
// The GPU's time of each part of a steps-view glide frame (#2737): every entry point of the GPU layer (GLR.*) is wrapped in a
// 1-px readPixels before and after it, which waits for the GPU, so each call's time is its own GPU work (and its CPU). The
// frames are slowed by the waits; the shares between the parts are what it reads.
//
//   node tools/glide_attrib.js [--dist DIR | --url URL] [--scenes a,b,...] [--dpr N] [--surf plane|land] [--setup EXPR] [--out FILE]
//
// --dist, --url, --scenes, --dpr, --setup: as tools/glide_perf.js (its scenes; the classic ones are not read here). --surf: the
// steps view's surface (default plane). Per scene, after a warm glide there and back, one glide 0 -> last -> 0 is read: for each
// GLR call, its ms and its calls per frame on the move, largest first; drawInverse is split by pass: .colour (the carried
// colour), .edge (a region's band or boundary: outlines, regions of later planes pulled back), .fill (a region's fill).
// Note: gl.finish() does not wait for the GPU in Chrome (it is a flush), so the waits are readPixels.
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const { launch, sleep } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const P = require('./glide_perf.js');

// the wrapper, installed in the page once the scene is warm: the GL contexts are inject.js's (__perf.gls)
const WRAP = `(() => {
  window.__at = { ms: {}, n: {}, frames: 0, on: true };
  const ctxs = window.__perf && __perf.gls ? __perf.gls : [];
  const px = new Uint8Array(4), depth = { d: 0 };
  const sync = () => { for (const g of ctxs) { if (g.isContextLost()) continue; const fb = g.getParameter(g.READ_FRAMEBUFFER_BINDING), pb = g.getParameter(g.PIXEL_PACK_BUFFER_BINDING); if (fb) g.bindFramebuffer(g.READ_FRAMEBUFFER, null); if (pb) g.bindBuffer(g.PIXEL_PACK_BUFFER, null); try { g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); } catch (e) {} if (fb) g.bindFramebuffer(g.READ_FRAMEBUFFER, fb); if (pb) g.bindBuffer(g.PIXEL_PACK_BUFFER, pb); } };
  for (const k of Object.keys(GLR)) {
    const f = GLR[k];
    if (typeof f !== 'function' || /^(ok|palette|hexRGB)$|Status$|State$|Frames$|Ord$/.test(k)) continue;
    GLR[k] = function (...a) {
      if (!__at.on || depth.d) return f.apply(this, a);
      const name = k === 'drawInverse' && a[0] ? k + (a[0].edge ? '.edge' : a[0].carry ? '.colour' : '.fill') : k;
      sync(); const t0 = performance.now(); depth.d++;
      try { return f.apply(this, a); } finally { depth.d--; sync(); const d = performance.now() - t0; __at.ms[name] = (__at.ms[name] || 0) + d; __at.n[name] = (__at.n[name] || 0) + 1; }
    };
  }
  const raf = window.__rafOrig || requestAnimationFrame;
  const tick = () => { if (!__at.on) return; if (__cmwSteps().moving) __at.frames++; raf(tick); };
  raf(tick);
  return ctxs.length;
})()`;

async function main() {
  const argv = process.argv.slice(2);
  const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
  const scenes = opt('scenes', 'poly,def,pull').split(',');
  for (const s of scenes) if (!P.RUNS[s] || P.RUNS[s][1] === 'classic') throw new Error(`no steps-view scene ${s}`);
  const DPR = +opt('dpr', '1'), SURF = opt('surf', 'plane'), SETUP = opt('setup', ''), OUT = opt('out', null);
  const { base, close } = await P.pageBase({ dist: opt('dist', null), url: opt('url', null) });
  // (inject.js keeps the page's GL contexts, __perf.gls; its sync is turned off, so only the wrapper waits)
  const B = await launch({ inject: fs.readFileSync(path.join(ROOT, 'test', 'regress', 'perf', 'inject.js'), 'utf8'), dpr: DPR });
  const out = { meta: { dpr: DPR, surf: SURF, setup: SETUP, chrome: B.version.product } };
  try {
    for (const key of scenes) {
      await P.openRun(B, base, key);
      await B.ev(`(__perf.sync = false, __cmwSteps({ surf: '${SURF}', scope: '${P.RUNS[key][2]}', go: 0, now: true }), 1)`);
      await B.until('(() => { const s = __cmwSteps(); return !s.ready || s.ready.ready; })()', 90000, 250).catch(() => {});
      if (SETUP) await B.ev(SETUP);
      await P.settle(B);
      const glide = async (to) => { await B.ev(`__cmwSteps({ go: ${to === 'last' ? '__cmwSteps().planes.length - 1' : to} }), 1`); await sleep(50); await B.until('!__cmwSteps().moving', 120000, 50); await P.settle(B, 10000); };
      await glide('last'); await glide(0);
      await B.ev(WRAP);
      await glide('last'); await glide(0);
      const r = await B.ev('(__at.on = false, __at)');
      const rows = Object.keys(r.ms).map((k) => ({ call: k, ms: +(r.ms[k] / Math.max(1, r.frames)).toFixed(1), calls: +(r.n[k] / Math.max(1, r.frames)).toFixed(1) })).sort((a, b) => b.ms - a.ms);
      out[key] = { frames: r.frames, rows };
      console.log(`${key} (${SURF}, dpr ${DPR}): ${r.frames} frames on the move; GPU ms per frame and calls per frame:`);
      for (const x of rows) if (x.ms >= 0.3) console.log(`  ${String(x.ms).padStart(7)} ms  ${String(x.calls).padStart(5)}x  ${x.call}`);
    }
  } finally {
    await B.close();
    close();
  }
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
}
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
