#!/usr/bin/env node
'use strict';
// A glide's frame frozen at a place and redrawn (#3115): what one frame in motion costs, with the GPU's time in it. The glide is
// held at u (__cmwSteps({ x: u })), the carried meshes draw it as a frame in motion does (--fix false: no fix-up, what a build without
// the twentieths' fix-ups draws; --fix motion: the nearest twentieth's, made first), and it is redrawn REDRAWS times at places 1e-7 apart;
// each redraw is timed from the call to two animation frames later and the 1-px readPixels that waits for the GPU. The median is the
// frame's ms. A frame in motion draws one twentieth's pieces whichever u it is at, so the place changes the pieces drawn little.
//
//   node tools/glide_frozen.js [--dist DIR] [--scenes a,b] [--scales f,f] [--u 0.5] [--fix false|motion] [--dpr N] [--redraws 16]
//                              [--label L] [--out FILE]
//
// --scenes   tools/glide_perf.js's scenes (default zalone,gamma); --scales: factors of the scene's own source view's s (default 1)
// --fix      'false': no fix-up (every build with the option); 'motion': a build with the twentieths (this branch's)
// One line per scene and scale: label scene xSCALE fix ms (median), n redraws, pieces (the twentieths' fix-up pieces, 0 with none).
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const { launch } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const P = require('./glide_perf.js');

const median = (l) => { const s = l.slice().sort((a, b) => a - b), h = s.length >> 1; return s.length ? (s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2) : NaN; };
// (a read of one pixel on each GL context: it returns when the GPU has finished what was drawn)
const SYNC = `(() => { const px = new Uint8Array(4); for (const g of __perf.gls || []) { if (g.isContextLost()) continue; const fb = g.getParameter(g.READ_FRAMEBUFFER_BINDING); if (fb) g.bindFramebuffer(g.READ_FRAMEBUFFER, null); try { g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); } catch (e) { /* lost */ } } })`;
const QUIET = '__cmwSteps().ready.ready && GLR.pendingLinks === 0 && !GLR.frameStatus().pending';

async function main() {
  const argv = process.argv.slice(2);
  const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
  const scenes = opt('scenes', 'zalone,gamma').split(','), scales = opt('scales', '1').split(',').map(Number);
  const u = +opt('u', '0.5'), fix = opt('fix', 'false'), dpr = +opt('dpr', '1'), N = +opt('redraws', '16'), label = opt('label', fix);
  if (fix !== 'false' && fix !== 'motion') throw new Error('--fix is false or motion');
  for (const s of scenes) if (!P.RUNS[s]) throw new Error(`no scene ${s}`);
  const { base, close } = await P.pageBase({ dist: path.resolve(opt('dist', path.join(ROOT, 'dist'))) });
  const out = [];
  try {
    for (const key of scenes) {
      const B = await launch({ inject: fs.readFileSync(path.join(ROOT, 'test', 'regress', 'perf', 'inject.js'), 'utf8'), dpr });
      try {
        await P.openRun(B, base, key);
        await P.settle(B);
        await B.ev(`(__perf.sync = false, __cmwSteps({ scope: '${P.RUNS[key][2]}', surf: '${P.RUNS[key][1]}', go: 0, now: true, T: 1 }), 1)`);
        const s0 = P.SC[P.RUNS[key][0]].srcView;
        for (const f of scales) {
          await B.ev('__cmwSteps({ park: 0 }), 1');
          await B.until('__cmwSteps().x === 0 && !__cmwSteps().moving', 60000, 100);
          await B.ev(`__cmwSet('srcView', ${JSON.stringify({ cx: s0.cx, cy: s0.cy, s: s0.s * f })}), 1`);
          await B.ev(`__cmwSteps({ fix: ${fix === 'false' ? 'false' : "'motion'"} }), 1`);
          await B.until(QUIET, 180000, 100);
          if (fix === 'motion') await B.until('__cmwSvFixQ().keys >= 21', 600000, 250);
          await B.ev(`__cmwSteps({ x: ${u} }), 1`);
          await B.until(`(() => { const g = __cmwSteps().glide; return !!g && Math.abs(g.u - ${u}) < 1e-9; })() && ${QUIET}`, 180000, 100);
          if (fix === 'motion') await B.until('__cmwSvFixed()', 120000, 250);
          await new Promise((r) => setTimeout(r, 2000));
          await B.ev('window.__ft = [], 1');
          for (let i = 1; i <= N + 2; i++) await B.ev(`new Promise((res) => { const t0 = performance.now(); __cmwSteps({ x: ${u} + ${i * 1e-7} }); requestAnimationFrame(() => requestAnimationFrame(() => { (${SYNC})(); __ft.push(performance.now() - t0); res(1); })); })`);
          const l = (await B.ev('window.__ft')).slice(2);
          const pieces = fix === 'motion' ? await B.ev('__cmwSvFixQ().pieces') : 0;
          const row = { label, scene: key, scale: f, fix, dpr, u, ms: +median(l).toFixed(1), n: l.length, pieces };
          out.push(row);
          console.log(`${label} ${key} x${f} fix ${fix} dpr ${dpr}: ${row.ms} ms (n ${row.n}), pieces ${pieces}`);
        }
      } finally { await B.close(); }
    }
  } finally { close(); }
  if (opt('out', null)) fs.writeFileSync(opt('out'), JSON.stringify(out, null, 1));
}
if (require.main === module) main().catch((e) => { console.error(e); process.exit(2); });
