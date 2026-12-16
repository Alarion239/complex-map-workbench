// tools/probes/press_gamma_zoom.js: a press of Play on Γ's glide, timed from the input (#3478, #3702), and its ratchet.
//   node tools/probes/press_gamma_zoom.js --root WORKTREE [--base WORKTREE] [--case zoom|late|still] [--runs N]
//                                         [--timeline] [--check]
// Each root's dist/ (python3 build.py) is served; with --base, runs alternate base, root, base, root (N each). The
// renderer is the standard lavapipe one (ci/README.md: Vulkan 1.4.318, CMW_ANGLE=vulkan; each run's "drawn" says which).
// The scene: [Cayley (1, −i, 1, i), Γ] with the disc 0.3 + 0.2i, r 0.6, Inside regions, desk, at rest on w₁ at ×1
// (s 90) with ready (__cmwSvFixed, svReady ready, not moving). Then the window is set and a real CDP click on Play is
// sent at once (Play glides w₁ -> w₂, Γ's step):
//   zoom   s 22.5 (×¼): a new window, whose seed check, pole tracks and carried meshes are not made yet
//   late   s 22.5, the click 3 s after it (what the idle jobs make in that time made)
//   still  s 90 (the same window): nothing new to make
// The stamping is press_3630_now.js's (#3630, stack's tools/probes at 30ab3a742): the pointer rests over Play before the
// window is set; the page's watcher (armed before it) keeps the pointerdown's timeStamp and its handler's now; every
// input carries CDP's timestamp, its send time; inputToMoved is the input's timeStamp to the first rAF whose x is past
// the press's x by 0.001 and not gating: what a user waits. Each run: a fresh browser profile and an empty Mesa shader
// cache. --timeline: each rAF from the press to the move ({ t, x, gating, the gate's parts not done (wait), the inverse
// queue's jobs (S seed, G glide, L layer, H half, M mask, R a plane at rest), Γ's check's t's looked at (seed), the
// glide's path }). after: the ms of the 3 frames after the move.
// --check: the median inputToMoved of the root's runs, per case, against RATCHET (exit 1 above it), on llvmpipe alone
// (RATCHET's renderer), else reported; with --base, root − base (the median of the paired differences, run i against run
// i) is reported, not checked: base's runs swing by a shader's compile landing before the move or after it (1.2 to
// 2.7 s on one host). RATCHET is the measured head rounded up, not the target: the target is base + 100 ms (#3630's
// bar), which the press's first frame on Γ's carried meshes (route 2, #3478) misses by about 0.6 s until tier 2's
// glide-frame jobs build those meshes before ready (#3682, #3698)
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const ROOT = path.resolve(opt('root', '.')), BASE = opt('base', null) ? path.resolve(opt('base')) : null;
const CASE = opt('case', 'zoom'), RUNS = +opt('runs', '4');
const TIMELINE = argv.includes('--timeline'), CHECK = argv.includes('--check');
const CASES = { zoom: { s: 22.5, delay: 0 }, late: { s: 22.5, delay: 3000 }, still: { s: 90, delay: 0 } };
// (ms, the root's median on llvmpipe at the merge of b5ff79b35, on the slower of two hosts (zoom 1989, still 2037; 1667
// and 1548 on the other), rounded up past a host's spread of medians, about 150 ms; see the header)
const RATCHET = { zoom: 2300, still: 2300 };
if (!CASES[CASE]) throw new Error(`--case: one of ${Object.keys(CASES).join(', ')}`);
const { launch, sleep } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const { serve } = require(path.join(ROOT, 'ci', 'lib.js'));
const SCENE = { v3: true, v4: true, v5: true, v6: true, alpha: 1, nextId: 50, focus: 0, homAll: false, srcView: { cx: 0, cy: 0, s: 90 },
  steps: [{ type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true }, { type: 'gamma', params: {}, on: true }],
  shapes: [{ id: 'd0', kind: 'disc', c: [0.3, 0.2], r: 0.6, ci: 0, visible: true }] };
const STEPS = { scope: 'in', surf: 'plane', go: 1, now: true };

// (the in-page watcher: the pointerdown's timeStamp, its handler's now and x, then one rAF loop to the first moving frame)
const ARM = `(() => { const w = window.__pw = { origin: performance.timeOrigin, ts: null, t0: null, t1: null, x0: null, frames: 0, gating: 0, tl: [], after: [] };
  const line = () => { if (!${TIMELINE}) return; const q = __cmwSteps(), P = window.__cmwGateParts ? __cmwGateParts() : null, c = q.seedOf ? q.seedOf(2) : null;
    w.tl.push({ t: Math.round(performance.now() - w.t0), x: +__cmwSvX().toFixed(4), gating: q.gating, wait: P ? Object.keys(P).filter((k) => P[k].done < P[k].total).map((k) => k + ' ' + P[k].done + '/' + P[k].total) : null,
      jobs: q.invJobs.map((j) => (j.seed ? 'S' : j.layer ? 'L' : j.half ? 'H' : j.mask ? 'M' : j.u == null ? 'R' : 'G')).join(''), seed: c && c.n, path: q.glide && q.glide.path }); };
  const tick = () => { w.frames++; line(); if (__cmwSvX() > w.x0 + 0.001) { if (__cmwSteps().gating) w.gating++; else { w.t1 = performance.now(); const g = __cmwSteps().glide; w.path = g && g.path; let last = w.t1; const more = () => { const t = performance.now(); w.after.push(Math.round(t - last)); last = t; if (w.after.length < 3) requestAnimationFrame(more); }; requestAnimationFrame(more); return; } }
    if (performance.now() - w.t0 < 120000) requestAnimationFrame(tick); };
  addEventListener('pointerdown', (e) => { if (w.t0 !== null) return; w.t0 = performance.now(); w.ts = e.timeStamp; w.x0 = __cmwSvX();
    requestAnimationFrame(tick); }, { capture: true, once: true });
  return 1; })()`;
const REST = `(() => { try { const s = __cmwSteps(); return __cmwSvFixed() && s.ready && s.ready.ready && !s.moving && s.on && s.x === 1; } catch (e) { return false; } })()`;
const PLAY = '(() => { const e = document.querySelector(".sv-play"); if (!e || !e.getClientRects().length) return null; const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()';

async function one(base, label, i) {
  const cache = fs.mkdtempSync(path.join(os.tmpdir(), 'cmw-mesa-'));
  process.env.MESA_SHADER_CACHE_DIR = cache;
  const B = await launch({ dpr: 1 });
  try {
    const info = await B.browser('SystemInfo.getInfo').catch(() => null);
    const drawn = info && info.gpu && info.gpu.auxAttributes ? info.gpu.auxAttributes.glRenderer : '?';
    const ns = `pgz${process.pid}_${label}_${i}`;
    await B.nav(`${base}gl-helpers.html`);
    await B.ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(SCENE))}), 1`);
    await B.nav(`${base}test.html?ns=${ns}&lang=en&view=steps`);
    await B.until('typeof __cmwSteps === "function" && !!document.querySelector("#svStrip .sv-plane")', 60000, 50);
    await B.ev(`(__cmwSet('alpha', 1), __cmwSet('paths', false), __cmwSteps(${JSON.stringify(STEPS)}), 1)`);
    await B.ev(ARM);
    const at = await B.until(PLAY, 60000, 50);
    await B.mouse('mouseMoved', at.x, at.y, { timestamp: Date.now() / 1000 });
    await B.until(REST, 240000, 50);
    const c = CASES[CASE];
    await B.ev(`(__cmwSet('srcView', { cx: 0, cy: 0, s: ${c.s} }), 1)`);
    if (c.delay) await sleep(c.delay);
    const sent = Date.now();
    await B.mouse('mousePressed', at.x, at.y, { button: 'left', buttons: 1, clickCount: 1, timestamp: sent / 1000 });
    await B.mouse('mouseReleased', at.x, at.y, { button: 'left', buttons: 0, clickCount: 1, timestamp: Date.now() / 1000 });
    const w = await B.until('window.__pw && window.__pw.t1 !== null && window.__pw.after.length >= 3 && window.__pw', 180000, 50).catch(() => B.ev('window.__pw'));
    const seed = await B.ev('__cmwSteps().seedOf ? __cmwSteps().seedOf(2) : null');
    return { label, case: CASE, i, drawn, path: w.path, seed, sentToInput: w.ts == null ? null : Math.round(w.origin + w.ts - sent),
      inputToHandler: w.ts == null ? null : Math.round(w.t0 - w.ts), inputToMoved: w.t1 == null ? null : Math.round(w.t1 - w.ts),
      void: w.ts != null && w.t0 != null && w.ts > w.t0, frames: w.frames, gating: w.gating, after: w.after, tl: TIMELINE ? w.tl : undefined };
  } finally {
    await B.close().catch(() => {});
    fs.rmSync(cache, { recursive: true, force: true });
  }
}
const median = (a) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };

(async () => {
  const roots = BASE ? [['base', BASE], ['root', ROOT]] : [['root', ROOT]];
  const served = [];
  for (const [label, r] of roots) served.push({ label, ...(await serve(path.join(r, 'dist'))) });
  const rows = { base: [], root: [] };
  let drawn = '?';
  try {
    for (let i = 0; i < RUNS; i++) {
      for (const s of served) {
        let row = null;
        for (let k = 0; k < 3 && !row; k++) row = await one(s.base, s.label, i).catch((e) => { console.error(`${s.label} run ${i} try ${k}: ${String(e.message).split('\n')[0]}`); return null; });
        if (!row) throw new Error(`${s.label} run ${i}: three tries failed`);
        drawn = row.drawn;
        rows[s.label].push(row);
        console.log(JSON.stringify(row));
      }
    }
  } finally { for (const s of served) s.server.close(); }
  const ms = (label) => rows[label].filter((x) => !x.void && x.inputToMoved != null).map((x) => x.inputToMoved);
  const r = median(ms('root')), b = BASE ? median(ms('base')) : null;
  console.log(`${CASE}: inputToMoved median root ${r} ms [${ms('root').join(', ')}]` + (BASE ? `, base ${b} ms [${ms('base').join(', ')}], root − base ${r - b} ms` : '') + `; drawn by: ${drawn}`);
  if (!CHECK || !(CASE in RATCHET)) return;
  if (!/llvmpipe/.test(drawn)) { console.log('--check: not llvmpipe (RATCHET\'s renderer): reported, not checked'); return; }
  const pairs = BASE ? rows.root.map((x, i) => (x.void || rows.base[i].void || x.inputToMoved == null || rows.base[i].inputToMoved == null ? null : x.inputToMoved - rows.base[i].inputToMoved)).filter((d) => d != null) : [];
  const ok = r != null && r <= RATCHET[CASE];
  console.log(`--check ${CASE}: median ${r} ms ${ok ? '<=' : '>'} RATCHET ${RATCHET[CASE]} ms` + (BASE ? `; root − base, median of pairs ${median(pairs)} ms [${pairs.join(', ')}]` : '') + ' (target: base + 100 ms, #3682/#3698)');
  if (!ok) process.exitCode = 1;
})().catch((e) => { console.error(e); process.exit(1); });
