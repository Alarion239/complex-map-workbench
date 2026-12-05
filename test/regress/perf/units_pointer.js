'use strict';
// The perf units of pointer paths and per-frame work (run.js registers them).
const { sleep } = require('./cdp');
const { sceneState } = require('./scenes');
const ctx = require('./ctx');
const { REPS } = require('./options');
const { put, detail, legSummary, putPooled } = require('./report');
const { settle, jankIn, pageNow, openApp, paneRect, windowStats } = require('./page');

// ---------------- pointer and per-frame work ----------------
// Work on pointer paths and on the frame (notes/ux-build/w1-review-regress.json regress-6, regress-7):
// the snap and detent search of a hover with Point or a construction tool, of a body drag with Snap on and of a rail
// glide; the hover probe's readout on the plane z. On the GPU gate these meet the 60 fps budget (frames, input
// handlers); on GitHub's machines they are reported.
const w2s = (side, re, im) => ctx.B.ev(`__cmwW2S('${side}', ${re}, ${im})`);
async function pickTool(id) {
  const ok = await ctx.B.ev(`(() => { const b = [...document.querySelectorAll('[data-tool="${id}"]')].find((e) => e.offsetParent) || document.querySelector('[data-tool="${id}"]'); if (!b) return false; b.click(); return true; })()`);
  if (!ok) throw new Error(`no tool ${id}`);
  await settle(await pageNow());
}
// moves along page points 16 ms apart, with the left button held when `held` (press at the first, release at the
// last) -> the window's stats and its settle, as dragLeg's
async function pathLeg(pts, held = false) {
  const btn = held ? { button: 'left', buttons: 1 } : {};
  await ctx.B.mouse('mouseMoved', pts[0][0], pts[0][1]);
  if (held) await ctx.B.mouse('mousePressed', pts[0][0], pts[0][1], { button: 'left', buttons: 1, clickCount: 1 });
  const a = await pageNow();
  for (const [x, y] of pts.slice(1)) {
    const t = Date.now();
    await ctx.B.mouse('mouseMoved', x, y, btn);
    const left = 16 - (Date.now() - t);
    if (left > 0) await sleep(left);
  }
  const [x1, y1] = pts[pts.length - 1];
  if (held) await ctx.B.mouse('mouseReleased', x1, y1, { button: 'left', buttons: 0, clickCount: 1 });
  const b = await pageNow();
  const w = await windowStats(a, b);
  if (!held) await ctx.B.move(5, 5);   // (leave the plane: the next sweep starts with a fresh search)
  const s = await settle(b);
  return Object.assign(w, { settle: s.timeout ? null : Math.max(0, s.t - b), settleTimeout: s.timeout, jank: await jankIn(b + 1, s.now), a, b });
}
// a sweep through a pane: 61 points along a wave over half its width
async function sweepPts() {
  const r = await paneRect();
  return Array.from({ length: 61 }, (_, k) => { const u = k / 60; return [r.cx + (u - 0.5) * r.w * 0.5, r.cy + Math.sin(u * Math.PI * 2) * r.h * 0.15]; });
}
// points round a circle of the left plane (centre c, radius r; degrees a0 to a1)
async function arcPts(c, r, a0, a1, n) {
  const out = [];
  for (let i = 0; i <= n; i++) { const t = (a0 + (a1 - a0) * i / n) * Math.PI / 180; out.push(await w2s('L', c[0] + r * Math.cos(t), c[1] + r * Math.sin(t))); }
  return out;
}
const shapeOf = (id) => ctx.B.ev(`(() => { const s = (__cmwCI({ shapes: true }).list || []).find((x) => x.id === ${JSON.stringify(id)}); return s ? JSON.parse(JSON.stringify(s)) : null; })()`);
// the hover metrics: the pointermove handlers (the snap search runs in them), the frames, the input-to-frame latency
function putPointer(pre, reps) {
  putPooled(`${pre}.input_p50_ms`, 'cpu_ms', 'ms', reps, 'inp', 0.5, 'input_p50', { input: 'pointermove' });
  putPooled(`${pre}.input_p95_ms`, 'cpu_ms', 'ms', reps, 'inp', 0.95, 'input_p95', { input: 'pointermove' });
  putPooled(`${pre}.frame_p95_ms`, 'frame_ms', 'ms', reps, 'frame', 0.95, 'frame_p95');
  putPooled(`${pre}.cpu_p95_ms`, 'frame_ms', 'ms', reps, 'cpu', 0.95, 'cpu_p95');
  put(`${pre}.fps`, 'throughput', 'frames/s', reps.map((r) => r.fps));
  putPooled(`${pre}.latency_p95_ms`, 'latency_ms', 'ms', reps, 'lat', 0.95, 'lat_p95');
}
// hovering X with a tool over the Line grid and its circles: Point (snapAt with the display curves and detentAt on
// every move), Orthogonal (a construction tool's target search)
async function pointerHoverUnit(pre, toolId) {
  detail(`${pre}.open`, await openApp(sceneState('gridCircles', { meshN: 240 })));
  await pickTool(toolId);
  const reps = [];
  for (let i = 0; i < REPS; i++) reps.push(legSummary([await pathLeg(await sweepPts())], 'pointermove'));
  putPointer(pre, reps);
  // the search ran: on a grid line inside the unit circle the ring names a target (recorded, not gated)
  const at = await w2s('L', 0.5, 0.004);
  await ctx.B.move(at[0], at[1]); await settle(await pageNow());
  detail(`${pre}.ring`, await ctx.B.ev(`(() => { const d = typeof __cmwCI === 'function' && __cmwCI(null); return d && d.ring ? d.ring.chip || null : null; })()`).catch(() => null));
  await ctx.B.move(5, 5);
}
// a body drag of the disc with Snap on across the grid (anchorMove's snapAt on every pointermove)
async function pointerSnapDragUnit() {
  const pre = 'pointer.snap_drag';
  const reps = [];
  let moved = true;
  for (let i = 0; i < REPS; i++) {
    await openApp(sceneState('gridCircles', { meshN: 240 }));
    await pickTool('select');
    const d0 = await shapeOf('d1');
    const p0 = await w2s('L', d0.c[0], d0.c[1]), p1 = await w2s('L', 1.1, -0.8);
    const pts = Array.from({ length: 41 }, (_, k) => [p0[0] + (p1[0] - p0[0]) * k / 40, p0[1] + (p1[1] - p0[1]) * k / 40]);
    reps.push(legSummary([await pathLeg(pts, true)], 'pointermove'));
    const d1 = await shapeOf('d1');
    moved = moved && !!d1 && Math.hypot(d1.c[0] - d0.c[0], d1.c[1] - d0.c[1]) > 1;
  }
  putPointer(pre, reps);
  put(`${pre}.settle_ms`, 'settle_ms', 'ms', reps.map((r) => r.settle));
  put(`${pre}.moved`, 'check', '', [moved]);
}
// the glider g dragged round the unit circle (railDrag: detentAt and the dwell timer on every move)
async function pointerGliderUnit() {
  const pre = 'pointer.glider';
  const reps = [];
  let glided = true;
  for (let i = 0; i < REPS; i++) {
    await openApp(sceneState('gridCircles', { meshN: 240 }));
    await pickTool('select');
    const g0 = await shapeOf('g');
    reps.push(legSummary([await pathLeg(await arcPts([0, 0], 1, 36, 300, 44), true)], 'pointermove'));
    const g1 = await shapeOf('g');
    glided = glided && !!g1 && g1.def && g1.def.op === 'glider' && Math.abs(g1.t - g0.t) > 0.5 && Math.abs(Math.hypot(g1.p[0], g1.p[1]) - 1) < 1e-9;
  }
  putPointer(pre, reps);
  put(`${pre}.on_circle`, 'check', '', [glided]);
}
// the hover probe on the plane z (the default example): setReadouts on every pointermove
async function pointerProbeXUnit() {
  const pre = 'pointer.probe_x';
  detail(`${pre}.open`, await openApp(sceneState('default', { meshN: 240 })));
  await pickTool('select');
  const reps = [];
  for (let i = 0; i < REPS; i++) reps.push(legSummary([await pathLeg(await sweepPts())], 'pointermove'));
  putPointer(pre, reps);
}

module.exports = { pickTool, pointerHoverUnit, pointerSnapDragUnit, pointerGliderUnit, pointerProbeXUnit };
