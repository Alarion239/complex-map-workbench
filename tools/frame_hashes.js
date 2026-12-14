#!/usr/bin/env node
'use strict';
// Frame hashes (#3065, rvC's parity rule for a change to the inverse programs: "not a bit changed, proven by bits"): the sha256 of the
// left pane's canvas (#canvasL, its RGBA bytes) at rest and at a frozen glide frame (x 0.5), for seven scenes at a desk window (1440 x 900,
// dpr 1) and a phone one (390 x 844, dpr 2), in a fresh profile each:
//   default   the page's own start (the steps view, no example)
//   sqrt      the example "Square root and its sheets", Everywhere
//   log       "Sheets of the logarithm", Everywhere
//   jouk      "Joukowski airfoil"
//   rept      "The Mandelbrot set": a Repeat chain, drawn by the REPT path
//   masked    "Strip to disc", Inside regions
//   annulus   "Logarithm of an annulus"
// (tools/fv_scenes.js: each scene by its example's title, the index looked up in the example list)
// Each frame is read until --equal (10) reads in a row, --every (200) ms apart, agree; a frame that never settles is recorded unsettled.
//
//   node tools/frame_hashes.js [--dist DIR] [--scenes a,b] [--sizes desk,phone] [--strip] [--stub NAMES] [--png DIR] [--equal N] [--every MS] [--out FILE]     the hashes, as JSON (default .ci/frame_hashes.json)
//   node tools/frame_hashes.js --compare A.json B.json                                          each row equal or different; exit 1 on a difference
// Run it on a build of the base and one of the head, on the same machine with the same renderer (the pass prints the renderer): the
// hashes are the renderer's bits, so two renderers' differ.
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };

const SCENES = require('./fv_scenes.js').scenes();
const SIZES = { desk: { w: 1440, h: 900, dpr: 1 }, phone: { w: 390, h: 844, dpr: 2 } };
const READY_MS = 180000, STILL_TRIES = 120;
const PNG = opt('png', '');
const STUB = opt('stub', '').split(',').filter(Boolean);   // (--stub a,b: tools/glsl_strip.js's STUBS as well, which a scene that uses what a stub takes out draws differently with)
const STRIP = argv.includes('--strip') || STUB.length > 0;   // (the big programs with their comments and unreached functions taken out, tools/glsl_strip.js: the hashes must not move)
const EQUAL = +opt('equal', '10'), EVERY = +opt('every', '200');
const RDY = '__cmwSvFixed() && __cmwSteps().ready.ready && GLR.pendingLinks === 0';

if (argv.includes('--compare')) {
  const i = argv.indexOf('--compare');
  const A = JSON.parse(fs.readFileSync(argv[i + 1], 'utf8')), B = JSON.parse(fs.readFileSync(argv[i + 2], 'utf8'));
  let diff = 0;
  for (const a of A.frames) {
    const b = B.frames.find((x) => x.scene === a.scene && x.size === a.size);
    for (const k of ['rest', 'glide']) {
      const same = !!b && !!a[k] && a[k] === b[k];
      if (!same) diff++;
      console.log(`${same ? 'equal    ' : 'DIFFERENT'} ${a.scene.padEnd(8)} ${a.size.padEnd(6)} ${k.padEnd(6)} ${a[k] ? a[k].slice(0, 12) : 'unsettled'} ${b ? (b[k] ? b[k].slice(0, 12) : 'unsettled') : 'missing'}`);
    }
  }
  console.log(diff ? `${diff} frame(s) differ` : 'every frame is equal');
  process.exit(diff ? 1 : 0);
}

const { launch, sleep } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const { serve } = require(path.join(ROOT, 'ci', 'lib.js'));
const DIST = path.resolve(opt('dist', path.join(ROOT, 'dist')));
const OUT = path.resolve(opt('out', path.join(ROOT, '.ci', 'frame_hashes.json')));
const scenes = (opt('scenes', Object.keys(SCENES).join(','))).split(',');
const sizes = (opt('sizes', 'desk,phone')).split(',');

(async () => {
  const { server, base } = await serve(DIST);
  const frames = [];
  let renderer = '';
  try {
    for (const size of sizes) for (const scene of scenes) {
      const S = SCENES[scene], Z = SIZES[size];
      const B = await launch({ width: Z.w, height: Z.h, dpr: Z.dpr, inject: STRIP ? require('./glsl_strip.js').inject({ stub: STUB }) : undefined });
      const hash = async () => {
        await B.ev(`window.__h = null; (async () => { const c = document.getElementById('canvasL'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; const h = await crypto.subtle.digest('SHA-256', d); window.__h = [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join(''); })(); 1`);
        return B.until('window.__h', 120000, 50);
      };
      // (--png DIR keeps each settled frame as DIR/<scene>_<size>_<rest|glide>.png, to see where two runs differ)
      const png = async (k) => { if (!PNG) return; const u = await B.ev("document.getElementById('canvasL').toDataURL('image/png')"); fs.mkdirSync(PNG, { recursive: true }); fs.writeFileSync(path.join(PNG, `${scene}_${size}_${k}.png`), Buffer.from(u.split(',')[1], 'base64')); };
      // (a frame read until --equal reads in a row agree)
      const still = async () => { let prev = null, eq = 0; for (let n = 0; n < STILL_TRIES; n++) { const h = await hash(); eq = h === prev ? eq + 1 : 0; if (eq >= EQUAL) return h; prev = h; await sleep(EVERY); } return null; };
      const r = { scene, size, rest: null, glide: null, ready: null };
      try {
        await B.nav(`${base}test.html?view=steps&ns=fh${scene}${size}${Date.now()}`);
        await B.until('typeof __cmwSteps === "function" && !!window.GLR', READY_MS, 100);
        if (!renderer) renderer = await B.ev(`(() => { const g = document.createElement('canvas').getContext('webgl2'), x = g && g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; })()`);
        if (S.example != null) { await B.ev(`__cmwExample(${S.example}), 1`); await B.until('__cmwSteps().adopted', READY_MS, 100); }
        if (S.scope) await B.ev(`__cmwSteps({ scope: ${JSON.stringify(S.scope)} }), 1`);
        const ready = async (until, ms = READY_MS) => { try { await B.until(until, ms, 100); return true; } catch (e) { return false; } };
        r.ready = await ready(`!__cmwSteps().moving && ${RDY}`); r.readyRest = r.ready;
        r.rest = await still(); await png('rest');
        await B.ev('__cmwSteps({ x: 0.5 }), 1');
        // (the glide's record is there when the frame is drawn by the glide's own path; the sheets' scenes draw between planes without one)
        const AT = 'Math.abs(__cmwSvX() - 0.5) < 0.01 && __cmwSteps().moving && GLR.pendingLinks === 0';
        r.glideRec = await ready(`${AT} && !!__cmwSteps().glide`, 20000);
        r.readyGlide = r.glideRec || await ready(AT);
        r.glide = await still(); await png('glide');
        // (the draws of the carried inverse programs by variant, where the build has the lean variant: GLR.leanStats)
        r.lean = await B.ev('window.GLR && GLR.leanStats ? GLR.leanStats() : null');
      } catch (e) { r.error = String(e.message || e).slice(0, 200); }
      await B.close();
      frames.push(r);
      console.log(`[frame_hashes] ${scene} ${size}: rest ${r.rest ? r.rest.slice(0, 12) : 'unsettled'}, glide ${r.glide ? r.glide.slice(0, 12) : 'unsettled'}${r.ready ? '' : ' (not ready)'}${r.lean ? ` | carried draws: lean ${r.lean.lean}, full ${r.lean.full} (refused: ${Object.entries(r.lean.refused).filter(([, n]) => n).map(([k, n]) => `${k} ${n}`).join(', ') || 'none'})` : ''}${r.error ? ' ' + r.error : ''}`);
    }
  } finally { server.close(); }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({ renderer, frames }, null, 1));
  console.log(`[frame_hashes] ${renderer}\n[frame_hashes] wrote ${OUT}`);
})().catch((e) => { console.error(e); process.exit(2); });
