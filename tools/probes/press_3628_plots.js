#!/usr/bin/env node
'use strict';
// tools/probes/press_3628_plots.js: a press of Play on a cold first visit of the default page, timed to the first moved
// frame presented (#3628).
//   node tools/probes/press_3628_plots.js --dist DIR_A --vs DIR_B [--pairs N] [--press early|ready] [--out FILE]
// DIR_A and DIR_B are built dist/ folders (python3 build.py), each served on a port of its own. N pairs (default 12), the
// order flipping from pair to pair (A then B, then B then A), each pass a fresh browser profile and an empty Mesa shader
// cache. The renderer is the browser suites' lavapipe (ci/gate.js's lavapipeEnv over test/cdp_kit/renderer.js's
// resolveRenderer); a pass drawn by anything but Vulkan 1.4.318 ends the run. The page: test.html?view=steps, nothing
// loaded (the default chain), 1440 x 900 at 1. Play is pressed by the hook (__cmwSteps({ play: true })), after a
// pointerdown on the window (the click's input):
//   early  as soon as the hooks are up and the chain has its planes, before ready (the press waits behind the gate)
//   ready  at the gauge's first full reading (a 5 ms poll of svReady), the colour plots' warm draw not made yet where the
//          build's idle work has not come first
// From the page's first script, every requestAnimationFrame from the press to the play's end: moved is the first whose
// place (__cmwSvX) is past the press's by 0.001; presented is the frame after it (the moved frame's work, its copy to the
// pane included, is done by then); held is presented minus moved; worst is the longest gap between frames from moved to
// the play's end. ready: the gauge's first full reading (svReady peeked every 20 ms), ms from the navigation.
// Printed per pass, then per measure the paired differences B minus A, their median and how many pairs A is the lower
// in. A measuring tool: it judges nothing (the rows are test/steps_warm_plots_ready_cmd.js's).
const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const { lavapipeEnv } = require(path.join(ROOT, 'ci', 'gate.js'));
const { resolveRenderer } = require(path.join(ROOT, 'test', 'cdp_kit', 'renderer.js'));
Object.assign(process.env, Object.assign({}, process.env, lavapipeEnv(process.env, resolveRenderer)));
const { launch, sleep } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const { serve } = require(path.join(ROOT, 'ci', 'lib.js'));
const PAIRS = +opt('pairs', '12'), PRESS = opt('press', 'early'), OUT = opt('out', null), NEED = 'Vulkan 1.4.318';
if (!opt('dist') || !opt('vs')) throw new Error('--dist DIR_A and --vs DIR_B are needed');
if (!['early', 'ready'].includes(PRESS)) throw new Error('--press: early or ready');
const PAGE = `(() => {
  const T = window.__pp = { hooks: null, ready: null, press: null, x0: null, fr: [], end: null, doneAtPress: null };
  window.__ppPress = () => {
    window.dispatchEvent(new PointerEvent('pointerdown', { clientX: 5, clientY: 5 }));
    T.x0 = __cmwSvX(); T.doneAtPress = __cmwSvWarmPlots().done; T.press = performance.now(); __cmwSteps({ play: true });
    const fr = () => {
      const q = __cmwSteps();
      T.fr.push([performance.now(), __cmwSvX()]);
      if (T.fr.length > 2 && q.play === null && !q.moving) { T.end = performance.now(); return; }
      requestAnimationFrame(fr);
    };
    requestAnimationFrame(fr);
  };
  const tick = () => {
    let q = null;
    try { if (typeof __cmwSteps === 'function' && window.GLR && GLR.ok) q = __cmwSteps(); } catch (e) { q = null; }
    if (q && T.hooks == null && q.planes && q.planes.length > 1) T.hooks = performance.now();
    if (q && T.ready == null) { try { if (q.ready.ready) T.ready = performance.now(); } catch (e) { /* not up */ } }
    if (T.press == null && ((window.__ppMode === 'early' && T.hooks != null) || (window.__ppMode === 'ready' && T.ready != null))) window.__ppPress();
    if (T.end == null) setTimeout(tick, window.__ppMode === 'ready' && T.press == null && T.hooks != null ? 5 : 20);
  };
  setTimeout(tick, 0);
})();`;
async function pass(base, label) {
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'press3628-'));
  process.env.MESA_SHADER_CACHE_DIR = path.join(prof, 'mesa');
  const B = await launch({ inject: `window.__ppMode = ${JSON.stringify(PRESS)};\n${PAGE}`, width: 1440, height: 900, dpr: 1, kit: true });
  const r = { label };
  try {
    await B.nav(`${base}test.html?view=steps&ns=pp${Date.now()}`);
    r.renderer = await B.renderer('');
    await B.until('!!(window.__pp && __pp.end != null)', 300000, 200);
    const p = await B.ev('__pp');
    const i1 = p.fr.findIndex((f) => f[1] > p.x0 + 0.001);
    let worst = 0;
    for (let i = i1 + 1; i < p.fr.length; i++) worst = Math.max(worst, p.fr[i][0] - p.fr[i - 1][0]);
    const moved = i1 >= 0 ? p.fr[i1][0] : null, presented = i1 >= 0 && i1 + 1 < p.fr.length ? p.fr[i1 + 1][0] : null;
    Object.assign(r, { hooks: Math.round(p.hooks), ready: p.ready == null ? null : Math.round(p.ready), press: Math.round(p.press),
      doneAtPress: p.doneAtPress, toMoved: moved == null ? null : Math.round(moved - p.press),
      toPresented: presented == null ? null : Math.round(presented - p.press), held: presented == null ? null : Math.round(presented - moved),
      worst: Math.round(worst), frames: p.fr.length - Math.max(0, i1) });
  } finally { await B.close(); fs.rmSync(prof, { recursive: true, force: true }); }
  return r;
}
const med = (a) => { const x = a.slice().sort((p, q) => p - q), k = x.length; return k ? (k % 2 ? x[k >> 1] : (x[k / 2 - 1] + x[k / 2]) / 2) : null; };
(async () => {
  const A = await serve(path.resolve(opt('dist'))), Bv = await serve(path.resolve(opt('vs')));
  const M = ['toPresented', 'toMoved', 'held', 'worst', 'ready'], D = Object.fromEntries(M.map((m) => [m, []])), res = [];
  try {
    for (let i = 0; i < PAIRS; i++) {
      const got = {};
      for (const v of (i % 2 ? ['B', 'A'] : ['A', 'B'])) {
        const r = got[v] = await pass(v === 'A' ? A.base : Bv.base, `pair ${i + 1} ${v}`);
        res.push(r);
        if (!String(r.renderer).includes(NEED)) throw new Error(`${r.label}: drawn by "${r.renderer}", not "${NEED}": the run is void`);
        if (!i && v === 'A') console.log(`drawn by: ${r.renderer}`);
        console.log(`${r.label}: hooks ${r.hooks} ready ${r.ready} press ${r.press} (warm made ${r.doneAtPress}) to moved ${r.toMoved} to presented ${r.toPresented} held ${r.held} worst ${r.worst} (${r.frames} frames)`);
      }
      for (const m of M) if (got.A[m] != null && got.B[m] != null) D[m].push(got.B[m] - got.A[m]);
    }
  } finally { A.server.close(); Bv.server.close(); }
  for (const m of M) {
    const arm = (v) => med(res.filter((r) => r.label.endsWith(v) && r[m] != null).map((r) => r[m]));
    console.log(`${m}: median A ${arm(' A')} B ${arm(' B')}; B minus A median ${med(D[m])}, A lower in ${D[m].filter((d) => d > 0).length} of ${D[m].length}; ${D[m].join(' ')}`);
  }
  if (OUT) fs.writeFileSync(OUT, JSON.stringify({ A: path.resolve(opt('dist')), B: path.resolve(opt('vs')), press: PRESS, diffs: D, passes: res }, null, 1));
  await sleep(0);
})().catch((e) => { console.error(e); process.exit(1); });
