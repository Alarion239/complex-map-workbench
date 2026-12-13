#!/usr/bin/env node
'use strict';
// #3531 Mac row: the colour plots' warm draw at rest (svWarmPlots, GLR.warmColorPlot) on the GPU the page runs on. One
// scene of tools/glide_perf.js opened at plane z: each GLR.warmColorPlot call's main-thread ms and the links pending
// then, the longest task (PerformanceObserver 'longtask') that holds a call, and when the warm counted as made.
//   node perf/3531/warm_task.js ROOT --dist D --scene dh [--dpr 1] [--json OUT]
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(process.argv[2]);
const argv = process.argv.slice(3);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const { launch } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const P = require(path.join(ROOT, 'tools', 'glide_perf.js'));
// (GLR's warmColorPlot wrapped as the app exposes GLR, a setter on globalThis; and the page's long tasks)
const WRAP = `(() => {
  window.__wcp = []; window.__long = [];
  const keep = (l) => { for (const e of l.getEntries()) window.__long.push([Math.round(e.startTime), Math.round(e.duration)]); };
  try { new PerformanceObserver(keep).observe({ type: 'longtask', buffered: true }); } catch (e) { /* no long-task timing */ }
  let glr;
  const wrap = (G) => {
    if (!G || G.__wcpWrap || !G.warmColorPlot) return G;
    const w = G.warmColorPlot;
    G.warmColorPlot = function () {
      const t = performance.now(), pend = G.pendingLinks, r = w.apply(this, arguments);
      window.__wcp.push({ t: Math.round(t), ms: +(performance.now() - t).toFixed(1), pend, r });
      return r;
    };
    G.__wcpWrap = true;
    return G;
  };
  const set = (v) => { glr = wrap(v); };
  Object.defineProperty(globalThis, 'GLR', { configurable: true, enumerable: true, get: () => glr, set });
})()`;
(async () => {
  const DPR = +opt('dpr', '1'), key = opt('scene', 'dh'), OUT = opt('json', null);
  const { base, close } = await P.pageBase({ dist: opt('dist', null), url: null });
  const inject = fs.readFileSync(path.join(ROOT, 'test', 'regress', 'perf', 'inject.js'), 'utf8');
  const B = await launch({ inject, dpr: DPR });
  await B.addInit(WRAP);
  try {
    const rend = await B.ev(`(() => { const g = document.createElement("canvas").getContext("webgl2");
      const e = g && g.getExtension("WEBGL_debug_renderer_info");
      return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : "?"; })()`);
    console.log('renderer:', rend);
    await P.openRun(B, base, key);
    await B.ev(`(__cmwSteps({ surf: 'plane', scope: '${P.RUNS[key][2]}', go: 0, now: true }), 1)`);
    const DONE = '__cmwSteps().ready.ready && GLR.pendingLinks === 0 && __cmwSvWarmPlots().done';
    const made = await B.until(DONE, 120000, 50).then(() => true, () => false);
    const madeAt = await B.ev('Math.round(performance.now())');
    const calls = await B.ev('window.__wcp'), long = await B.ev('window.__long');
    const holds = (c) => long.filter(([s, d]) => s <= c.t && c.t <= s + d).map(([, d]) => d);
    const longest = Math.max(0, ...calls.flatMap(holds));
    const first = calls.length ? calls[0].t : null;
    const after = first === null ? '' : `${madeAt - first} ms after the first call`;
    console.log(`${key} dpr ${DPR}: made ${made} ${after}; ${calls.length} calls,`,
      `ms ${calls.map((c) => c.ms).join(' ')}; links pending at a call ${Math.max(0, ...calls.map((c) => c.pend))};`,
      `longest task holding a call ${longest} ms`);
    if (OUT) fs.writeFileSync(OUT, JSON.stringify({ key, DPR, rend, made, calls, long, longest }, null, 1));
  } finally { await B.close(); close(); }
})().catch((e) => { console.error(e); process.exit(1); });
