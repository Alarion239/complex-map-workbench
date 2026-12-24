// tools/probes/press_gamma_zoom.js: a press of Play on Γ's glide, timed from the input (#3478, #3702).
//   node tools/probes/press_gamma_zoom.js --root WORKTREE [--base WORKTREE] [--cases still,zoom,late] [--runs N]
//                                         [--warm-cache] [--timeline]
// Each root's dist/ (python3 build.py) is served; per run i, each case in turn, base then root. The renderer is the
// standard lavapipe one (ci/README.md: Vulkan 1.4.318, CMW_ANGLE=vulkan; each run's "drawn" says which).
// The scene: [Cayley (1, −i, 1, i), Γ] with the disc 0.3 + 0.2i, r 0.6, Inside regions, desk, at rest on w₁ at ×1
// (s 90) with ready (__cmwSvFixed, svReady ready, not moving). Then the window is set and a real CDP click on Play is
// sent at once (Play glides w₁ -> w₂, Γ's step):
//   still  s 90 (the same window): nothing new to make
//   zoom   s 22.5 (×¼): a new window, whose seed check, pole tracks and carried meshes are not made yet
//   late   s 22.5, the click 3 s after it (what the idle jobs make in that time made)
// The stamping is that of press_3630_now.js (#3630: tools/probes/press_3630_now.js at 30ab3a742, on #3698's branch):
// the pointer rests over Play before the window is set; the page's watcher, armed before it, keeps the pointerdown's
// timeStamp and its handler's now; every input carries CDP's timestamp, its send time; inputToMoved is the input's
// timeStamp to the first rAF whose x is past the press's x by 0.001 and not gating: what a user waits. Each run opens a
// fresh browser profile. The Mesa shader cache: an empty one for each run, or with --warm-cache one per build, empty at
// its start, never shared between the builds, filled by one discarded run of each case and build before the measured ones (the
// pipelines' compile left out: #3682's and #3698's press rows gate it on an empty cache). after: the ms of the 3 frames
// after the move (a compile after the move shows as one of them over COMPILE_MS). --timeline: each rAF from the press to
// the move ({ t, x, gating, the gate's parts not done (wait), the inverse queue's jobs (S seed, G glide, L layer, H
// half, M mask, R a plane at rest), Γ's check's t's looked at (seed), the glide's path }), and the long animation frames
// from the press to the move, each with its scripts' entry points (long).
// A measuring tool: it judges nothing (the press's ratchets are test/steps_press_route_cmd.js's, in one page).
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const ROOT = path.resolve(opt('root', '.')), BASE = opt('base', null) ? path.resolve(opt('base')) : null;
const RUNS = +opt('runs', '4'), WARM = argv.includes('--warm-cache');
const TIMELINE = argv.includes('--timeline');
const CASES = { still: { s: 90, delay: 0 }, zoom: { s: 22.5, delay: 0 }, late: { s: 22.5, delay: 3000 } };
const RUN_CASES = opt('cases', 'zoom').split(',');
for (const c of RUN_CASES) if (!CASES[c]) throw new Error(`--cases: of ${Object.keys(CASES).join(', ')}`);
const COMPILE_MS = 500;
const { launch, sleep } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const { serve } = require(path.join(ROOT, 'ci', 'lib.js'));
const SCENE = {
  v3: true, v4: true, v5: true, v6: true, alpha: 1, nextId: 50, focus: 0, homAll: false, srcView: { cx: 0, cy: 0, s: 90 },
  steps: [{ type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true }, { type: 'gamma', params: {}, on: true }],
  shapes: [{ id: 'd0', kind: 'disc', c: [0.3, 0.2], r: 0.6, ci: 0, visible: true }],
};
const STEPS = { scope: 'in', surf: 'plane', go: 1, now: true };

// (the in-page watcher: the pointerdown's timeStamp, its handler's now and x, then one rAF loop to the first moving
// frame, and the 3 frames after it)
const ARM = `(() => {
  const w = window.__pw = { origin: performance.timeOrigin, ts: null, t0: null, t1: null, x0: null, frames: 0, gating: 0, tl: [], after: [], loaf: [] };
  try {
    new PerformanceObserver((l) => { for (const e of l.getEntries()) w.loaf.push({ start: Math.round(e.startTime), dur: Math.round(e.duration),
      scripts: e.scripts.map((x) => ({ fn: x.sourceFunctionName, at: x.sourceCharPosition, ms: Math.round(x.duration) })) }); })
      .observe({ type: 'long-animation-frame', buffered: false });
  } catch (e) { w.loaf = null; }
  const job = (j) => (j.seed ? 'S' : j.layer ? 'L' : j.half ? 'H' : j.mask ? 'M' : j.u == null ? 'R' : 'G');
  const line = () => {
    if (!${TIMELINE}) return;
    const q = __cmwSteps(), P = window.__cmwGateParts ? __cmwGateParts() : null, c = q.seedOf ? q.seedOf(2) : null;
    const wait = P ? Object.keys(P).filter((k) => P[k].done < P[k].total).map((k) => k + ' ' + P[k].done + '/' + P[k].total) : null;
    w.tl.push({ t: Math.round(performance.now() - w.t0), x: +__cmwSvX().toFixed(4), gating: q.gating, wait,
      jobs: q.invJobs.map(job).join(''), seed: c && c.n, path: q.glide && q.glide.path });
  };
  const more = () => { const t = performance.now(); w.after.push(Math.round(t - w.last)); w.last = t; if (w.after.length < 3) requestAnimationFrame(more); };
  const tick = () => {
    w.frames++;
    line();
    if (__cmwSvX() > w.x0 + 0.001) {
      if (__cmwSteps().gating) w.gating++;
      else { w.t1 = w.last = performance.now(); const g = __cmwSteps().glide; w.path = g && g.path; requestAnimationFrame(more); return; }
    }
    if (performance.now() - w.t0 < 120000) requestAnimationFrame(tick);
  };
  addEventListener('pointerdown', (e) => {
    if (w.t0 !== null) return;
    w.t0 = performance.now(); w.ts = e.timeStamp; w.x0 = __cmwSvX();
    requestAnimationFrame(tick);
  }, { capture: true, once: true });
  return 1; })()`;
const REST = `(() => { try { const s = __cmwSteps();
  return __cmwSvFixed() && s.ready && s.ready.ready && !s.moving && s.on && s.x === 1; } catch (e) { return false; } })()`;
const PLAY = `(() => { const e = document.querySelector(".sv-play"); if (!e || !e.getClientRects().length) return null;
  const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`;

const caches = {};
async function one(base, label, cs, i) {
  const cache = WARM ? caches[label] : fs.mkdtempSync(path.join(os.tmpdir(), 'cmw-mesa-'));
  process.env.MESA_SHADER_CACHE_DIR = cache;
  const B = await launch({ dpr: 1 });
  try {
    const info = await B.browser('SystemInfo.getInfo').catch(() => null);
    const drawn = info && info.gpu && info.gpu.auxAttributes ? info.gpu.auxAttributes.glRenderer : '?';
    const ns = `pgz${process.pid}_${label}_${cs}_${i}`;
    await B.nav(`${base}gl-helpers.html`);
    await B.ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(SCENE))}), 1`);
    await B.nav(`${base}test.html?ns=${ns}&lang=en&view=steps`);
    await B.until('typeof __cmwSteps === "function" && !!document.querySelector("#svStrip .sv-plane")', 60000, 50);
    await B.ev(`(__cmwSet('alpha', 1), __cmwSet('paths', false), __cmwSteps(${JSON.stringify(STEPS)}), 1)`);
    await B.ev(ARM);
    const at = await B.until(PLAY, 60000, 50);
    await B.mouse('mouseMoved', at.x, at.y, { timestamp: Date.now() / 1000 });
    await B.until(REST, 240000, 50);
    const c = CASES[cs];
    await B.ev(`(__cmwSet('srcView', { cx: 0, cy: 0, s: ${c.s} }), 1)`);
    if (c.delay) await sleep(c.delay);
    const sent = Date.now();
    await B.mouse('mousePressed', at.x, at.y, { button: 'left', buttons: 1, clickCount: 1, timestamp: sent / 1000 });
    await B.mouse('mouseReleased', at.x, at.y, { button: 'left', buttons: 0, clickCount: 1, timestamp: Date.now() / 1000 });
    const w = await B.until('window.__pw && window.__pw.t1 !== null && window.__pw.after.length >= 3 && window.__pw', 180000, 50)
      .catch(() => B.ev('window.__pw'));
    const seed = await B.ev('__cmwSteps().seedOf ? __cmwSteps().seedOf(2) : null');
    const r = (a, b) => (a == null || b == null ? null : Math.round(b - a));
    return { label, case: cs, i, drawn, path: w.path, seed, sentToInput: w.ts == null ? null : Math.round(w.origin + w.ts - sent),
      inputToHandler: r(w.ts, w.t0), inputToMoved: r(w.ts, w.t1), void: w.ts != null && w.t0 != null && w.ts > w.t0,
      frames: w.frames, gating: w.gating, after: w.after, compileAfter: w.after.some((x) => x > COMPILE_MS), tl: TIMELINE ? w.tl : undefined,
      long: TIMELINE && w.loaf ? w.loaf.filter((e) => e.start + e.dur > w.t0 && e.start < (w.t1 || Infinity))
        .map((e) => Object.assign(e, { start: Math.round(e.start - w.t0) })) : undefined };
  } finally {
    await B.close().catch(() => {});
    if (!WARM) fs.rmSync(cache, { recursive: true, force: true });
  }
}
const median = (a) => { const s = a.filter((x) => x != null).sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };

(async () => {
  const roots = BASE ? [['base', BASE], ['root', ROOT]] : [['root', ROOT]];
  const served = [];
  for (const [label, r] of roots) {
    served.push({ label, ...(await serve(path.join(r, 'dist'))) });
    if (WARM) caches[label] = fs.mkdtempSync(path.join(os.tmpdir(), `cmw-mesa-${label}-`));
  }
  const rows = {};
  const at = (label, cs) => (rows[label + ' ' + cs] = rows[label + ' ' + cs] || []);
  let drawn = '?';
  try {
    // (with --warm-cache, one discarded run of each build and case fills its cache)
    if (WARM) for (const cs of RUN_CASES) for (const s of served) await one(s.base, s.label, cs, -1).catch(() => null);
    for (let i = 0; i < RUNS; i++) {
      for (const cs of RUN_CASES) {
        for (const s of served) {
          let row = null;
          for (let k = 0; k < 3 && !row; k++) {
            const fail = (e) => { console.error(`${s.label} ${cs} run ${i} try ${k}: ${String(e.message).split('\n')[0]}`); return null; };
            row = await one(s.base, s.label, cs, i).catch(fail);
          }
          if (!row) throw new Error(`${s.label} ${cs} run ${i}: three tries failed`);
          drawn = row.drawn;
          at(s.label, cs).push(row);
          console.log(JSON.stringify(row));
        }
      }
    }
  } finally {
    for (const s of served) s.server.close();
    for (const k in caches) fs.rmSync(caches[k], { recursive: true, force: true });
  }
  const ms = (label, cs) => at(label, cs).map((x) => (x.void ? null : x.inputToMoved));
  const diff = (a, b) => a.map((x, i) => (x == null || b[i] == null ? null : x - b[i])).filter((x) => x != null);
  for (const cs of RUN_CASES) {
    const r = ms('root', cs), b = BASE ? ms('base', cs) : null;
    const late = (label) => at(label, cs).filter((x) => x.compileAfter).length;
    const vsBase = b ? `, base ${median(b)} ms [${b.join(', ')}]; root − base, median of pairs ${median(diff(r, b))} ms` : '';
    console.log(`${cs}: inputToMoved median root ${median(r)} ms [${r.join(', ')}]` + vsBase
      + `; a frame over ${COMPILE_MS} ms after the move: root ${late('root')}` + (b ? `, base ${late('base')}` : '') + ` of ${r.length}; drawn by: ${drawn}`);
  }
})().catch((e) => { console.error(e); process.exit(1); });
