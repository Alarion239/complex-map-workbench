'use strict';
// The linking stand-in's exposure on a real GPU (#3498): a cold first view, in the steps view, of a still map with no
// inverse plan, [z^5 + z, then Cayley] at s 360, whose frame at rest is the live carried mesh once its programs link, and
// until then the pre-mapped stand-in (src/app/02-gpu-regions.js, smNeed's 'linking'). Each run is a fresh headless
// Chrome with a throw-away profile and the GPU program caches off (test/regress/perf/cdp.js: the platform's ANGLE back
// end, Metal on macOS, Direct3D 11 on Windows), serving this tree's dist/ itself.
//   python3 build.py && node test/regress/perf/standin_cold.js [--runs 6] [--out FILE]
// Per run (times in ms of the page's clock):
//   setupMs    from the page's start to the jump, plane 0 drawn at rest: the later the jump, the more of the last plane's
//              programs the app's prestart may have begun
//   linkMs     from the jump until the carried colour's programs for the plane at rest have linked: GLR.carryState of
//              that plane's map (__cmwSteps().between) with the frame's Cauchy carry (__cmwCauchyCarry()), as
//              smCarryLinking asks it, no longer 'pending' (null: not within the run's 20 s)
//   standIn    the animation-frame ticks at rest whose last drawn frame had pre-mapped draws (__cmwSteps().carryPre > 0)
//   onScreenMs from the first such tick to the first tick after the last one; open: true when the run's window ended
//              (20 s, or 1 s past the link) with the stand-in still drawn, so onScreenMs is a lower bound
// The page it opens loads its own scripts from the served dist/, and what test.html itself asks for: MathJax from
// cdn.jsdelivr.net and the fonts from fonts.googleapis.com. It writes nothing but its report: stdout, and FILE with
// --out, a line appended as each run ends.
const fs = require('fs');
const path = require('path');
const { launch } = require('./cdp');
const { serveDist } = require('./meta');

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const RUNS = +arg('runs', 6), OUT = arg('out', '');
const CAYLEY = { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true };
const P5 = { type: 'poly', params: { co: '1, 0, 0, 0, 1, 0' }, on: true };
const STATE = { v3: true, v4: true, shapes: [], steps: [P5, CAYLEY], nextId: 50, focus: 0, alpha: 1, srcView: { cx: 0, cy: 0, s: 360 }, homAll: true };
const DRAWN = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const out = (line) => { console.log(line); if (OUT) fs.appendFileSync(OUT, line + '\n'); };

async function run(base, n) {
  const B = await launch({ width: 1200, height: 800 });
  try {
    const ns = `standin${process.pid}_${n}`;
    const id = await B.addInit(`if (new URLSearchParams(location.search).get('ns') === ${JSON.stringify(ns)}) { try { localStorage.setItem(${JSON.stringify('complex-map-workbench-v1:' + ns)}, ${JSON.stringify(JSON.stringify(STATE))}); } catch (e) {} }`);
    await B.nav(`${base}test.html?ns=${ns}&view=steps`);
    await B.removeInit(id);
    await B.until(`typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')`, 60000);
    const renderer = await B.ev(`(() => { const gl = document.createElement('canvas').getContext('webgl2'); const e = gl && gl.getExtension('WEBGL_debug_renderer_info'); return gl ? (e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) : 'no WebGL2'; })()`);
    await B.ev(`__cmwSet('alpha', 1), __cmwSet('paths', false), __cmwSet('dc', 'phase'), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true, T: 0 }), 1`);
    await B.until(`!__cmwSteps().moving && ${DRAWN}`, 120000);
    // (every animation-frame tick from the jump on: its time, whether the view moves, the pre-mapped draws of the frame
    // drawn last, the carry's state for the plane at rest)
    await B.ev(`(() => { const L = window.__standin = { t0: performance.now(), f: [], linked: null };
      const tick = () => { const q = __cmwSteps(), t = performance.now() - L.t0, st = GLR.carryState ? String(GLR.carryState(q.between, null, { cauchy: __cmwCauchyCarry() })) : '';
        L.f.push([+t.toFixed(1), q.moving ? 1 : 0, q.carryPre || 0, st]);
        if (L.linked === null && !q.moving && st !== 'pending' && t > 0) L.linked = +t.toFixed(1);
        if (t < 20000 && (L.linked === null || t < L.linked + 1000)) requestAnimationFrame(tick); else L.done = true; };
      __cmwSteps({ go: __cmwSteps().planes.length - 1, now: true }); requestAnimationFrame(tick); return 1; })()`);
    await B.until('window.__standin.done === true', 30000);
    const L = await B.ev('window.__standin');
    const stand = L.f.filter((x) => !x[1] && x[2] > 0), last = L.f[L.f.length - 1];
    const after = stand.length ? L.f.find((x) => x[0] > stand[stand.length - 1][0]) : null;
    return { run: n, renderer, setupMs: +L.t0.toFixed(1), linkMs: L.linked, frames: L.f.length, standIn: stand.length, firstMs: stand.length ? stand[0][0] : null, onScreenMs: stand.length ? +((after ? after[0] : last[0]) - stand[0][0]).toFixed(1) : 0, open: !!last && !last[1] && last[2] > 0 };
  } finally { await B.close(); }
}

(async () => {
  const dist = path.join(__dirname, '..', '..', '..', 'dist');
  if (!fs.existsSync(path.join(dist, 'test.html'))) throw new Error('no dist/test.html: run python3 build.py first');
  const srv = await serveDist(dist);
  const base = `http://127.0.0.1:${srv.address().port}/`;
  const rows = [];
  try { for (let n = 1; n <= RUNS; n++) { const r = await run(base, n); rows.push(r); out(JSON.stringify(r)); } } finally { srv.close(); }
  const med = (a) => { const b = a.filter((x) => x !== null).sort((p, q) => p - q); return b.length ? b[Math.floor(b.length / 2)] : null; };
  const sum = { runs: rows.length, renderer: rows[0] && rows[0].renderer, linkMsMedian: med(rows.map((r) => r.linkMs)), unlinkedRuns: rows.filter((r) => r.linkMs === null).length, standInRuns: rows.filter((r) => r.standIn > 0).length, openRuns: rows.filter((r) => r.open).length, onScreenMsMedian: med(rows.map((r) => r.onScreenMs)), onScreenMsMax: Math.max(0, ...rows.map((r) => r.onScreenMs)) };
  out('summary ' + JSON.stringify(sum));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
