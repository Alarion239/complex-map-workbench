// wall-clock Play 0 -> 2 on the land scene, alternately with the guard as it is (GLR.landAhead counted, not timed) and
// with GLR.landAhead a no-op: the glide frames' intervals (p50, p95, max; a frame whose interval holds a pass named
// and left out of the guarded ones), the arrival frame's, and the verdict after each guarded play; then the row: every
// guarded arrival after the first warm (no surface build in it) unless the guard stopped, and the guarded frames'
// pooled p95 and max within 2 ms of the control's. From the repository root at the PR's head, after python3 build.py:
// node tools/land_ahead_mac.js [PAIRS=8]
const R = process.cwd();
const fs = require('fs'), path = require('path');
const P = require(R + '/tools/glide_perf.js');
const { COUNT, WORK } = require(R + '/tools/glide_kit.js');
const { launch } = require(R + '/test/regress/perf/cdp.js');
const INJECT = fs.readFileSync(path.join(R, 'test', 'regress', 'perf', 'inject.js'), 'utf8');
const q = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * (s.length - 1) + 0.5))] : null; };
(async () => {
  const [pairs = '8'] = process.argv.slice(2), dist = path.join(R, 'dist');
  const { base, close } = await P.pageBase({ dist });
  const B = await launch({ inject: COUNT + '\n' + WORK + '\n' + INJECT, dpr: 1 });
  const res = { on: [], off: [], verdicts: [] };
  res.renderer = await B.ev('(() => { try { const g = document.createElement("canvas").getContext("webgl2"), e = g.getExtension("WEBGL_debug_renderer_info"); return g.getParameter(e.UNMASKED_RENDERER_WEBGL); } catch (x) { return "?"; } })()');
  res.chrome = B.version.product;
  try {
    await P.stepsScene(B, base, 'land');
    await B.ev('__cmwSteps({ loop: false, landAhead: { reset: true } }), 1');
    await B.ev(`(() => { const f = GLR.landAhead; window.__ahOn = (on) => { GLR.landAhead = on ? (st, sp) => { __ahN++; return f(st, sp); } : () => null; }; window.__ahN = 0; return 1; })()`);
    for (let k = 0; k < 2 * +pairs; k++) {
      const on = k % 2 === 0;
      await B.ev(`(__ahOn(${on}), __cmwSteps({ go: 0, now: true }), 1)`);
      await B.until('(() => { const s = __cmwSteps(); return !s.moving && (!s.ready || s.ready.ready); })()', 180000, 250).catch(() => {});
      await P.settle(B, 15000);
      await B.ev(`(window.__ahN = 0, window.__px = [], window.__pt = performance.now(), __gw.start(() => { const s = __cmwSteps(), t = performance.now(); __px.push({ x: s.x, play: s.play, dt: t - __pt, ah: __ahN }); __ahN = 0; __pt = t; return true; }), __cmwSteps({ play: true }), 1)`);
      await B.until('(() => { const s = __cmwSteps(); return !s.play && !s.moving && Math.abs(s.x - 2) < 1e-9; })()', 300000, 100);
      await new Promise((r) => setTimeout(r, 1500));
      const fr = await B.ev('__gw.stop()'), px = await B.ev('__px'), ms = await B.ev('__cmwSteps().landAhead.verdict');
      const all = fr.map((f, i) => Object.assign({}, px[i], { draws: f.draws, verts: f.verts }));
      const i = all.findIndex((f) => Math.abs(f.x - 2) < 1e-9);
      res.frames = res.frames || { on: [], off: [] };
      const sel = all.slice(1, i).map((f) => Object.assign({ probe: f.ah > 0 }, f)).filter((f) => f.play && f.draws);
      const probes = sel.filter((f) => f.probe).map((f) => +f.dt.toFixed(1)), glide = sel.filter((f) => !f.probe).map((f) => f.dt), arr = all[i];
      (on ? res.on : res.off).push({ n: glide.length, p50: q(glide, 0.5), p95: q(glide, 0.95), max: Math.max(...glide), probes, arrival: arr && [arr.draws, arr.verts, +arr.dt.toFixed(1)] });
      (on ? res.frames.on : res.frames.off).push(...glide);
      if (on) res.verdicts.push(ms);
    }
    const V = res.verdicts[res.verdicts.length - 1] || {}, fo = res.frames.on, ff = res.frames.off, p95 = (a) => q(a, 0.95), M = (a) => Math.max(...a);
    // (a warm arrival: its frame draws the record taken, under 3/4 of a cold arrival's vertices; the first guarded play
    // holds the probes, so the arrivals after it are the ones held warm. Stopped: the verdict's, or both probes made
    // with no cost learnt, after which the guard makes no pass)
    const cold = q(res.off.map((r) => r.arrival[1]), 0.5), isWarm = (r) => !!r.arrival && r.arrival[1] < 0.75 * cold;
    const later = res.on.slice(1), warm = later.filter(isWarm).length, stopped = !!V.stopped || (V.cost == null && V.probes >= 2);
    const probes = res.on.reduce((a, r) => a + r.probes.length, 0);
    res.row = { verdict: V, stopped, warmFirst: isWarm(res.on[0]), warm: `${warm} of ${later.length}`, probes, p95: [p95(fo), p95(ff)], max: [M(fo), M(ff)], arrivalMs: [q(res.on.map((r) => r.arrival[2]), 0.5), q(res.off.map((r) => r.arrival[2]), 0.5)] };
    res.row.pass = probes <= 2 && (stopped || warm === later.length) && p95(fo) - p95(ff) <= 2 && M(fo) - M(ff) <= 2;
    delete res.frames;
    console.log(JSON.stringify(res, (k, v) => (typeof v === 'number' ? +v.toFixed(1) : v)));
  } finally { await B.close(); close(); }
})();
