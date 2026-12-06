'use strict';
// The perf runner's page: opening the app on a scene, waiting for it to settle, what a scene drew, the timings of an
// interaction's window, and the drags and wheel gestures it measures (the browser of the side being measured: ctx.B).
const crypto = require('crypto');
const { sleep } = require('./cdp');
const SV = require('../../../ci/steps_scenes');
const ctx = require('./ctx');
const { QUICK, QUIET_MS, SETTLE_TIMEOUT } = require('./options');
const { median, r3, put, detail } = require('./report');

// ---------------- page helpers ----------------
async function status() { return ctx.B.ev('__perf.status()'); }
// wait until the app is idle: LEDs not busy, no program compile pending (GLR.frameStatus().pending: the app draws a
// stand-in or nothing while a program compiles, and the LEDs do not show compiles), no draw / LED change for
// QUIET_MS. Returns {t (page time of the last activity), timeout}
// since: page time the wait starts from (the end of an input); activity before it does not count, and the quiet
// window is measured from max(since, last activity), so a frame that has not run yet cannot be missed.
async function settle(since = 0, quiet = QUIET_MS, timeout = SETTLE_TIMEOUT) {
  const t0 = Date.now();
  for (;;) {
    const s = await status();
    const last = Math.max(s.lastActT, since);
    if (s.ledL !== 'busy' && !s.pending && s.now - last >= quiet) return { t: last, now: s.now, timeout: false };
    if (Date.now() - t0 > timeout) return { t: s.now, now: s.now, timeout: true };
    await sleep(80);
  }
}
// the longest main-thread stall in [a, b]: the longest frame (main thread + GPU sync) or long task (>= 50 ms)
async function jankIn(a, b) {
  const fr = await ctx.B.ev(`__perf.framesSince(${a}, ${b})`);
  const lt = await ctx.B.ev(`__perf.longSince(${a}, ${b})`);
  return Math.max(0, ...fr.map((f) => f[1] + f[2]), ...lt.map((t) => t[1]));
}
async function pageNow() { return ctx.B.ev('performance.now()'); }

// Where a unit's scene stands in the steps view, as a page statement (ci/steps_scenes.js). The page opens on z, with the
// last plane as the colour plane and the colour Everywhere; a unit names the picture it measures:
//   z       the shapes' plane z (the regions, the colour pulled back from the last plane)
//   image   the last plane, Inside regions: the regions' images, coloured
//   phase   the last plane, Everywhere: the phase portrait of the map
//   land    the last plane's Landscape
//   globeW  the last plane on the globe, Inside regions: the regions' images through infinity
//   globeZ  z on the globe, Inside regions: the regions themselves through infinity
const inside = "(__cmwSteps({ scope: 'in' }), true)";
const AT = {
  z: SV.main('xy'),
  image: `${SV.main('phase')} && ${inside}`,
  phase: SV.main('phase'),
  land: SV.main('land'),
  globeW: `${SV.main('phase')} && ${inside} && ${SV.surface('sphere')}`,
  globeZ: `${SV.main('xy')} && ${inside} && ${SV.surface('sphere')}`,
};
// Opens a fresh page of the test app (its storage namespace perf<tag><pid>_<n>, each its own) and waits for the hooks and the
// typesetter. state: a saved page for the init script to write before the app's scripts run (none: the default page);
// prelude: more of the init script (it runs before the app's scripts); steps: the steps view (?view=steps, waits for its hook, else
// the pane's). Answers { ns, t0 (the clock at the navigation), mj ('yes' once MathJax has arrived, 'no' when the wait ran out) }
let nsCounter = 0;
async function openFresh({ tag = '', state = null, prelude = '', steps = false }) {
  const ns = `perf${tag}${process.pid}_${++nsCounter}`;
  const seed = state ? `if (location.pathname.endsWith('/test.html') && new URLSearchParams(location.search).get('ns') === ${JSON.stringify(ns)}) { try { localStorage.setItem(${JSON.stringify('complex-map-workbench-v1:' + ns)}, ${JSON.stringify(JSON.stringify(state))}); } catch (e) {} }` : '';
  const id = prelude + seed ? await ctx.B.addInit(prelude + seed) : null;
  const t0 = Date.now();
  await ctx.B.nav(`${ctx.BASE}test.html?ns=${ns}${steps ? '&view=steps' : ''}`);
  if (id) await ctx.B.removeInit(id);
  await ctx.B.until(`typeof ${steps ? '__cmwSteps' : '__cmwInfo'} === "function" && typeof __perf === "object" && __perf.draws > 0`, 20000);
  // MathJax typesets the page's formulas when it arrives: wait for it (bounded), so it does not land inside a
  // measurement
  const mj = await ctx.B.until('(window.MathJax && MathJax.tex2svg && MathJax.startup && MathJax.startup.document) ? "yes" : (performance.now() > 12000 ? "no" : "")', 15000).catch(() => 'no');
  return { ns, t0, mj };
}
// the steps view on a fresh page (state: the saved page to start from, else the default one), its first frame and the typesetter waited for
async function openSteps(state) { await openFresh({ tag: 'svg', state, steps: true }); }
// open the app with a saved state (an AT entry says where the scene stands; default z)
async function openApp(state, at = AT.z) {
  // (the app's chain is 188 px; the scenes keep a 272 px chain, through the test hook)
  const { ns, t0, mj } = await openFresh({ state, prelude: 'window.__cmwChainH = 272; ' });
  await ctx.B.until(SV.started(), 20000);
  await ctx.B.ev(at);
  const s = await settle(await pageNow());
  const st = await ctx.B.ev('__cmwSteps()');
  const exc = ctx.B.logs().filter((l) => l.t === 'EXC');
  if (exc.length) ctx.RES.errors.push({ where: 'open ' + ns, exc: exc.slice(0, 3) });
  const health = Object.assign({ exc: exc.map((l) => String(l.m).slice(0, 160)), settled: !s.timeout }, await sceneHealth());
  if (ctx.OPENED) ctx.OPENED.push(health);
  return { ns, loadMs: Date.now() - t0, mathjax: mj, settled: !s.timeout, steps: { i: st.i, T: st.T, scope: st.scope, surf: st.surf, planes: st.planes.length }, health };
}
// what a scene built and drew once it settled: the steps' errors (one per step, '' for none) and the shapes that
// have geometry (a mesh or lines). A paired run compares the two sides' (refCannot): a reference that fails where the
// current build succeeds lacks the feature the unit measures (a formula its parser cannot read draws nothing)
async function sceneHealth() {
  return ctx.B.ev(`(() => {
    try {
      const p = typeof __cmwP === 'function' ? __cmwP() : null;
      const info = typeof __cmwInfo === 'function' ? __cmwInfo() : [];
      return { stepErrors: p && Array.isArray(p.errors) ? p.errors.map((e) => (e ? String(e).slice(0, 160) : '')) : [], drawn: info.filter((q) => (q.tris || 0) + (q.segs || 0) > 0).map((q) => q.id) };
    } catch (e) { return { stepErrors: [], drawn: [], hookError: String(e) }; }
  })()`).catch((e) => ({ stepErrors: [], drawn: [], hookError: String(e) }));
}
// why the reference cannot run a unit that the current build runs, or null: per scene opened (in order), a step that
// errs only on the reference, a user's shape that draws only on the current build (both settled: a mesh still being
// built is not a shape that cannot draw), or an exception only the reference threw; or the unit itself failed only on
// the reference. The steps view's own shapes (ids '__sv…': the whole plane, the outer rings, the warm-up disc) are
// made by the view as it needs them, not by the scene: one drawn only on the current build is no feature the reference
// lacks
const viewShape = (id) => String(id).startsWith('__sv');
function refCannot(ref, cur, refErr, curErr) {
  if (refErr && !curErr) return `the unit failed on the reference: ${String(refErr).split('\n')[0].slice(0, 160)}`;
  for (let i = 0; i < Math.min(ref.length, cur.length); i++) {
    const a = ref[i], b = cur[i];
    const k = a.stepErrors.findIndex((e, j) => e && !b.stepErrors[j]);
    if (k >= 0) return `step f${k + 1} does not build there: ${a.stepErrors[k]}`;
    const gone = a.settled && b.settled ? b.drawn.filter((id) => !a.drawn.includes(id) && !viewShape(id)) : [];
    if (gone.length) return `shape ${gone.join(', ')} draws nothing there`;
    if (a.exc.length && !b.exc.length) return `the scene throws there: ${a.exc[0]}`;
  }
  return null;
}

// the plane's pane (the steps view has one, pane L) and a hash of its screenshot
async function paneRect() {
  return ctx.B.ev(`(() => { const e = document.getElementById('overlayL'); const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; })()`);
}
async function paneShot() {
  const r = await paneRect();
  const buf = await ctx.B.shot({ x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.w), height: Math.round(r.h) });
  return crypto.createHash('sha1').update(buf).digest('hex');
}

// measurements of one interaction window [a, b] (page times) followed by a settle
async function windowStats(a, b) {
  const fr = await ctx.B.ev(`__perf.framesSince(${a}, ${b + 20})`); // [t0, cpu, gpu, draws, n, ts, t1]
  const ev = await ctx.B.ev(`__perf.evtsSince(${a}, ${b + 20})`);   // [type, timeStamp, ms]
  // every animation frame that ran app callbacks (planes redrawn with WebGL, or overlays only, e.g. while hovering)
  const drawn = fr.filter((f) => f[4] > 0);
  const frame = drawn.map((f) => f[1] + f[2]);
  const cpu = drawn.map((f) => f[1]);
  const ints = [];
  for (let i = 1; i < drawn.length; i++) ints.push(drawn[i][5] - drawn[i - 1][5]);
  // per dispatched event: the sum over its listeners
  const per = new Map();
  for (const [type, ts, ms] of ev) { const k = type + '|' + ts; per.set(k, { type, ts, ms: (per.has(k) ? per.get(k).ms : 0) + ms }); }
  const events = [...per.values()];
  // input-to-frame latency: from each input event's timestamp to the end of the first frame that drew after it
  const lat = [];
  for (const e of events) {
    if (!/^(pointermove|wheel)$/.test(e.type)) continue;
    const f = drawn.find((d) => d[0] >= e.ts);
    if (f) lat.push(f[6] - e.ts);
  }
  return { drawn, frame, cpu, ints, events, lat, dur: Math.max(1, b - a) };
}

// the measurements of a leg that ended at page time b, from a: its window's, then the settle after it (`between`, awaited after
// the window and before the settle: what the leg does once the input is over), and the longest stall until the page was quiet.
// `until` is the page time the settle ended
async function legStats(a, b, between = null) {
  const w = await windowStats(a, b);
  if (between) await between();
  const s = await settle(b);
  return Object.assign(w, { settle: s.timeout ? null : Math.max(0, s.t - b), settleTimeout: s.timeout, jank: await jankIn(b + 1, s.now), a, b, until: s.now });
}

// ---------------- interactions ----------------
// one leg of a drag on a pane (pixels relative to the pane centre)
// space: Space is held through the drag (outside the timed window). From P3b on, a left drag on an editable globe draws
// or moves the shape under it; with Space held it turns the globe in every tool and on every point, and a build before
// P3b ignores Space and turns it too, so a globe orbit leg measures the same orbit on both builds of a paired run.
async function dragLeg(dx, dy, button, n = 40, dt = 16, space = false) {
  const r = await paneRect();
  const x0 = r.cx - dx / 2, y0 = r.cy - dy / 2;
  if (space) await ctx.B.key('keyDown');
  const a = await pageNow();
  await ctx.B.drag(x0, y0, x0 + dx, y0 + dy, { n, dt, button });
  const b = await pageNow();
  if (space) await ctx.B.key('keyUp');
  return legStats(a, b);
}
// a wheel gesture: `steps` wheel events of deltaY 50 (x1.083 zoom each) every `gap` ms at a point near the centre.
// delta: the deltaY sent over CDP (with a device scale factor of 2 the page receives half of it, so dpr-2 units send
// 50 x dpr to zoom by the same factor)
async function wheelLeg(steps, dir, gap = 16, delta = 50) {
  const r = await paneRect();
  await ctx.B.move(r.cx + 13, r.cy - 11);
  const a = await pageNow();
  // dispatched without waiting for each acknowledgement (a wheel ACK takes about two frames), like a trackpad
  // or a free-spinning wheel delivering an event every 16 ms
  const sent = [];
  const t0 = Date.now();
  for (let i = 0; i < steps; i++) {
    sent.push(ctx.B.wheel(r.cx + 13, r.cy - 11, dir * delta));
    const left = t0 + (i + 1) * gap - Date.now();
    if (left > 0) await sleep(left);
  }
  await Promise.all(sent);
  await sleep(20);
  const b = await pageNow();
  return legStats(a, b);
}

// GPU memory + geometry of the current scene, and the cost of a full static redraw of the plane
async function sceneStatics(prefix) {
  const mem = await ctx.B.ev('__perf.mem()');
  const info = await ctx.B.ev('__cmwInfo()');
  const sum = (k) => info.reduce((s, r) => s + (r[k] || 0), 0);
  put(`${prefix}.gpu_live_bytes`, 'mem_bytes', 'B', [mem.live]);
  put(`${prefix}.gpu_peak_bytes`, 'mem_bytes', 'B', [mem.peak]);
  put(`${prefix}.tris`, 'info', '', [sum('tris')]);
  put(`${prefix}.fix_tris`, 'info', '', [sum('fixR') + sum('fixL')]);
  put(`${prefix}.segs`, 'info', '', [sum('segs')]);
  detail(`${prefix}.cmwInfo`, info);
  detail(`${prefix}.mem`, mem);
  // static redraw: re-render the plane N times (no state change), GPU-synchronised
  // (the first redraw after a settle is always slower, GPU clocks ramping up: it is dropped)
  const fr = [];
  for (let i = 0; i < (QUICK ? 5 : 13); i++) {
    const a = await pageNow();
    await ctx.B.ev(`__cmwSet('__perfNoop', ${i}); 1`);
    let got = null;
    for (let k = 0; k < 40 && !got; k++) {
      await sleep(20);
      const f = await ctx.B.ev(`__perf.framesSince(${a}).filter((f) => f[3] > 0)`);
      if (f.length) got = f[0];
    }
    if (got && i > 0) fr.push(got[1] + got[2]);
  }
  put(`${prefix}.redraw_ms`, 'frame_ms', 'ms', [median(fr)], { samples: fr.map(r3) });
  await settle(await pageNow());
}

module.exports = { status, settle, jankIn, pageNow, inside, AT, openFresh, openSteps, openApp, legStats, sceneHealth, viewShape, refCannot, paneRect, paneShot, windowStats, dragLeg, wheelLeg, sceneStatics };
