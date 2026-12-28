// The staged exclusion with every copy at once (#3954, 02-glsl-inverse-staged.js's ixStAll): Everywhere draws a later
// plane's region's band and tint once for all of a root's sector copies (svSecCopies, drawInverse's st.secAll), and each
// member is tested at f of the root's own point of its z, f(rho y). The exclusion narrows each pixel's member window to
// the members that can reach the shape: those of the principal sector by the line's ellipse and their points, those of
// the other sectors by |Im rho y| <= Q. Scene: ∛z (cut 180) then sin, a disc on plane 2, Everywhere, srcView s 240, the
// thread parked at x = 1 + u, on llvmpipe or a renderer whose name cannot be read (elsewhere the readings go in noCheck):
// - identity: the pane's pixels with the exclusion against without it (GLR.stSkipTest({ off: true }): every branch walked,
//   the members still reduced), 0 apart, at U_ID and BENT (x 1.9 at the critical value 1 / t, s 2400), dpr 1, U_ID2 at dpr
//   2, and RAY: x 1.9 with the pane at w = sin(t y*) / t, y* = 0.8 e^(i pi / 3) on the root's 60 degree ray, where the disc's
//   boundary meets it (sin y* within 0.01 of the boundary), s 2400. Control: the frame without it drawn again (a coarse
//   draw made for it), the exclusion engaged in the frame with it and not in the other (GLR.stSkipStats);
// - truth: the disc's look (its line, stroke and tint: the frame with the disc white against black, D the channels' summed
//   difference, on where D > D_ON) against the float64 members on a grid every STEP device px at U_TRUTH: a pixel with a
//   member on the boundary or inside (level -0.25 px or more) must be on, one whose every member is outside by more than
//   half the widest stroke plus 1.5 px off (members y = (asin(t w) +
//   2 pi k) / t and pi - that, |k| <= K_MAX, each at F = sin(rho y), rho turning y into the principal sector (-60, 60]
//   degrees; pixels within 1.5 px of a critical value's image or a member within 1.5 px of a ray left out). The frame's
//   misplaced pixels at most today's (the exclusion off and the members unreduced, stSkipTest({ off, noReduce }): no
//   exclusion engaged, the walk as before #3954);
// - the pair: the kept walk's band pass at PAIR_U (its GPU-synced ms, a 1-px read before and after), with the exclusion
//   against today's, PAIRS alternating pairs: the median of with minus without below 0; judged where ci/perf_busy.js's guard
//   reads the machine quiet from the pairs' start (a quiet wait first, guardWait) to their end (sectionGuard: foreign CPU
//   where /proc is, else the 1-min load), else in noCheck. The kept walk's ms
//   by u, with the exclusion and today's, in info (by_u).
// The page as shipped, #3952's far candidates (IX_FAR_ROUGH, IX_FAR_BEND) and this exclusion together, is judged here
// alone: every frame keeps #3952's lever on (steps_glide_far_marks draws its frames with the exclusion off, to judge the
// lever by itself), so the identity rows, the truth rows and the pair are that combination's.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, noCheck, info, guard}.
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const { grab, UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
// (the guard under which the pair is judged, and the wait for a quiet machine: ci/perf_busy.js's)
const BUSY = process.mainModule.require(path.join(DIR, '..', '..', 'ci', 'perf_busy.js')), QUIET_MS = 60000;
const quietWait = async () => +(await BUSY.guardWait({ maxWaitMs: QUIET_MS, pollMs: 1000, sleep })).after.toFixed(2);
const IDLE = "(() => { const s = __cmwSteps(); return !s.moving && (!s.ready || s.ready.ready) && GLR.pendingLinks === 0 && !s.invJobs.length && !s.prestartPending; })()";
const RENDERER = "(() => { const g = window.GLR && GLR.gl, e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL) || '') : ''; })()";
const DISC = { c: [0.5, 0.3], r: 0.4 };
const shapes = (color) => [Object.assign({ id: 's2', kind: 'disc', c: DISC.c, r: DISC.r, stage: 2 }, color ? { color } : {})];
const STATE = { shapes: shapes(), steps: [{ type: 'root', params: { n: 3, cut: 180, k: 0 }, on: true }, { type: 'sin', params: {}, on: true }], srcView: { cx: 0, cy: 0, s: 240 } };
const W = 1440, H = 900, U_ID = [0.002, 0.01, 0.05, 0.2, 0.5, 0.9], U_ID2 = [0.002, 0.05, 0.5], U_TRUTH = [0.002, 0.01, 0.05];
const STEP = 4, K_MAX = 40, D_ON = 12, PAIR_U = 0.2, PAIRS = 6;
// (complex float64, and the frame's members: w = sin(t y) / t on plane 1, F = sin(rho y) on plane 2)
const C = (re, im) => ({ re, im }), add = (a, b) => C(a.re + b.re, a.im + b.im), mul = (a, b) => C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
const ab = (z) => Math.hypot(z.re, z.im), lg = (z) => C(Math.log(ab(z)), Math.atan2(z.im, z.re));
const sq = (z) => { const m = ab(z), r = Math.sqrt((m + z.re) / 2), i = Math.sqrt(Math.max(0, (m - z.re) / 2)); return C(r, z.im < 0 ? -i : i); };
const asin = (z) => { const l = lg(add(mul(C(0, 1), z), sq(C(1 - z.re * z.re + z.im * z.im, -2 * z.re * z.im)))); return C(l.im, -l.re); };
const sin = (z) => C(Math.sin(z.re) * Math.cosh(z.im), Math.cos(z.re) * Math.sinh(z.im)), cos = (z) => C(Math.cos(z.re) * Math.cosh(z.im), -Math.sin(z.re) * Math.sinh(z.im));
const SEC = Math.PI / 3, RAYS = [Math.PI / 3, Math.PI, -Math.PI / 3];
// (y turned into the principal sector, arg in (-60, 60] degrees)
const rho = (y) => { const a = Math.atan2(y.im, y.re), k = Math.round(a / (2 * SEC)), b = -k * 2 * SEC; return mul(y, C(Math.cos(b), Math.sin(b))); };
const YS = C(0.8 * Math.cos(Math.PI / 3), 0.8 * Math.sin(Math.PI / 3)), T_RAY = 0.9, WS = (() => { const s = sin(C(T_RAY * YS.re, T_RAY * YS.im)); return C(s.re / T_RAY, s.im / T_RAY); })();
// a grid pixel's truth: 'on' (a member's level, positive inside, -0.25 px or more: on the line or in the region, which
// the layer tints), 'off' (every member's below -(half + 1.5)) or null (left out); half: half the widest of the band's line,
// casing and the stroke that reads its kept walk, device px
function truth(x, y, g, dpr, half) {
  const t = g.u, v = g.view, sd = v.s * dpr;
  const w = C(v.cx + ((x + 0.5) / dpr - g.w / 2) / v.s, v.cy - ((y + 0.5) / dpr - g.h / 2) / v.s);
  if ([0, 1 / t, -1 / t].some((c) => Math.hypot(w.re - c, w.im) * sd <= 1.5)) return null;
  const a = asin(C(t * w.re, t * w.im)), P2 = 2 * Math.PI;
  let best = -Infinity;
  for (let k = -K_MAX; k <= K_MAX; k++) {
    for (const b of [a, C(Math.PI - a.re, -a.im)]) {
      const yq = C((b.re + P2 * k) / t, b.im / t), dw = ab(cos(C(t * yq.re, t * yq.im))), r = ab(yq), th = Math.atan2(yq.im, yq.re);
      if (RAYS.some((p) => { const d = Math.abs(Math.atan2(Math.sin(th - p), Math.cos(th - p))); return (d < Math.PI / 2 ? r * Math.sin(d) : r) * dw * sd <= 1.5; })) return null;
      const yr = rho(yq), F = sin(yr), fp = ab(cos(yr));
      if (!(Number.isFinite(F.re) && Number.isFinite(F.im)) || !(fp > 0)) continue;
      const l = (DISC.r - Math.hypot(F.re - DISC.c[0], F.im - DISC.c[1])) * dw / fp * sd;
      if (l > best) best = l;
    }
  }
  return best >= -0.25 ? 'on' : best <= -(half + 1.5) ? 'off' : null;
}
// (in the page: each band pass of GLR.drawInverse with its GPU-synced ms, whether it kept its walk, and its line's width)
const WATCH = `(() => {
  const P = WebGL2RenderingContext.prototype, d = P.drawArrays, px = new Uint8Array(4);
  window.__asD = 0;
  P.drawArrays = function () { __asD++; if (!window.__asGL) window.__asGL = this; return d.apply(this, arguments); };
  const sync = () => { const g = window.__asGL; if (g) { const fb = g.getParameter(g.READ_FRAMEBUFFER_BINDING); if (fb) g.bindFramebuffer(g.READ_FRAMEBUFFER, null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); if (fb) g.bindFramebuffer(g.READ_FRAMEBUFFER, fb); } };
  const f = GLR.drawInverse; window.__asK = [];
  GLR.drawInverse = function (a) {
    if (!(a && a.edge && a.dist && a.dist.keep)) return f.apply(this, arguments);
    sync(); const t0 = performance.now(), r = f.apply(this, arguments); sync();
    __asK.push({ ms: performance.now() - t0, width: Math.max(a.edge.width || 0, a.edge.reach || 0, a.edge.casing ? a.edge.casing.width : 0) });
    return r;
  };
  return 1; })()`;
const steady = async (sig, max = 60000) => {
  const t0 = Date.now();
  let a = await ev(sig);
  while (Date.now() - t0 < max) {
    const b = await ev(`new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => res(${sig}))))`);
    if (b === a) return true;
    a = b;
  }
  return false;
};
const open = async (dpr, view = null, color = null) => {
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: dpr, mobile: false });
  await loadView('steps', 'as' + Date.now(), Object.assign({}, STATE, view ? { srcView: view } : {}, { shapes: shapes(color) }), { lang: 'en' });
  await settled({ max: 60000, until: "typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')" });
  await ev(WATCH);
  await ev("__cmwSteps({ scope: 'all', surf: 'plane', go: 1, now: true }), 1");
  ok(`dpr ${dpr}${view ? ` at ${view.cx.toFixed(3)} + ${view.cy.toFixed(3)}i` : ''}: the page comes to rest on plane 1`, (await settled({ max: 180000, until: IDLE })).ok !== false, dpr);
};
// (the frame at x = 1 + u under the exclusion's switches sw (stSkipTest's): its kept walk's ms, the exclusion's tally, and
// its pixels kept as tag)
const frame = async (u, sw, tag) => {
  const c0 = await ev('GLR.inverseCoarseDraws'), s0 = await ev('GLR.stSkipStats()');
  await ev(`(() => { GLR.stSkipTest(${JSON.stringify(sw)}); __asK = []; __cmwSteps({ x: 1 + ${u} }); __cmwSteps({ bare: false }); return 1; })()`);
  const at = `(() => { const g = __cmwSteps().glide; return !!g && Math.abs(g.u - ${u}) < 1e-9 && GLR.inverseCoarseDraws > ${c0} && __asK.length > 0; })()`;
  const drawn = await settled({ max: 180000, panes: false, until: `${at} && GLR.pendingLinks === 0 && ${UNHELD}` });
  const rest = drawn.ok !== false && await steady('GLR.inverseCoarseDraws + ":" + __asK.length');
  const still = tag ? await grab(tag) : null;
  const r = await ev(`(() => { const s = GLR.stSkipStats(), g = __cmwSteps().glide; return { keep: __asK.map((k) => +k.ms.toFixed(1)), width: __asK.length ? __asK[0].width : null, on: s.on - ${s0.on}, off: s.off - ${s0.off}, coarse: GLR.inverseCoarseDraws - ${c0}, g: g && { u: g.u, w: g.w, h: g.h, view: g.view, path: g.path } }; })()`);
  return Object.assign(r, { still, rest });
};
const apart = (a, b) => ev(`(() => { const A = __heldPx[${JSON.stringify(a)}], B = __heldPx[${JSON.stringify(b)}]; let n = 0, over = 0, mx = 0;
  for (let j = 0; j < A.length; j += 4) { const d = Math.max(Math.abs(A[j] - B[j]), Math.abs(A[j + 1] - B[j + 1]), Math.abs(A[j + 2] - B[j + 2])); if (d) n++; if (d > 8) over++; mx = Math.max(mx, d); }
  return { apart: n, over8: over, max: mx }; })()`);
await open(1);
const renderer = await ev(RENDERER), judged = /llvmpipe/i.test(renderer) || !renderer;
info.renderer = renderer;
// ---- identity ----
const identity = async (tag, u) => {
  const on = await frame(u, {}, 'on'), off = await frame(u, { off: true }, 'off');
  const d = await apart('on', 'off');
  const r = info[tag] = { on: { keep: on.keep, on: on.on, off: on.off }, off: { keep: off.keep, on: off.on, off: off.off }, d, g: on.g };
  ok(`${tag}: the frames are the inverse pass's, drawn again and still; the exclusion engaged with it alone`, on.g && on.g.path === 'inverse' && on.coarse > 0 && off.coarse > 0 && on.rest && off.rest && on.still && off.still && on.on > 0 && off.on === 0, r);
  ok(`${tag}: with the exclusion against without it, 0 pixels apart`, d.apart === 0, r);
  return { on, off };
};
const byU = {};
for (const u of U_ID) {
  const { on } = await identity(`u ${u}, dpr 1`, u), today = await frame(u, { off: true, noReduce: true }, null);
  byU[u] = { with: Math.max(...on.keep), today: Math.max(...today.keep) };
}
await open(1, { cx: 1 / 0.9, cy: 0, s: 2400 });
await identity('BENT, dpr 1', 0.9);
await open(1, { cx: WS.re, cy: WS.im, s: 2400 });
info.ray = { w: [WS.re, WS.im], F: (() => { const F = sin(YS); return [F.re, F.im, Math.hypot(F.re - DISC.c[0], F.im - DISC.c[1]) - DISC.r]; })() };
await identity('RAY (a reachable run on the 60 degree ray), dpr 1', T_RAY);
await open(2);
for (const u of U_ID2) await identity(`u ${u}, dpr 2`, u);
// ---- truth ----
const grade = async (u, sw) => {
  await ev(`__cmwSet('shapes', ${JSON.stringify(shapes('#ffffff'))}), 1`); const fw = await frame(u, sw, 'tw');
  await ev(`__cmwSet('shapes', ${JSON.stringify(shapes('#000000'))}), 1`); const fk = await frame(u, sw, 'tk');
  const half = (fw.width || 2) / 2, g = fw.g;
  const D = await ev(`(() => { const A = __heldPx.tw, B = __heldPx.tk, W = document.getElementById('canvasL').width, H = document.getElementById('canvasL').height, out = [];
    for (let y = ${STEP >> 1}; y < H; y += ${STEP}) for (let x = ${STEP >> 1}; x < W; x += ${STEP}) { const j = 4 * (y * W + x); out.push(Math.abs(A[j] - B[j]) + Math.abs(A[j + 1] - B[j + 1]) + Math.abs(A[j + 2] - B[j + 2])); }
    return { W, H, D: out }; })()`);
  let i = 0, bad = 0, on = 0, off = 0;
  const dpr = D.W / g.w;
  for (let y = STEP >> 1; y < D.H; y += STEP) for (let x = STEP >> 1; x < D.W; x += STEP) {
    const t = truth(x, y, g, dpr, half), band = D.D[i++] > D_ON;
    if (t === 'on') { on++; if (!band) bad++; } else if (t === 'off') { off++; if (band) bad++; }
  }
  return { bad, on, off, half, still: fw.still && fk.still };
};
await open(1);
for (const u of U_TRUTH) {
  const now = await grade(u, {}), today = await grade(u, { off: true, noReduce: true });
  const r = info[`truth u ${u}`] = { now, today };
  ok(`truth u ${u}: the frames were still to read, the line on at some grid pixels the truth puts on it`, now.still && today.still && now.on > 0, r);
  ok(`truth u ${u}: misplaced grid pixels at most today's (${now.bad} against ${today.bad})`, now.bad <= today.bad, r);
}
await ev(`__cmwSet('shapes', ${JSON.stringify(shapes())}), 1`);
// ---- the pair ----
{
  const pairs = [], wait = await quietWait();
  for (let i = 0; i < PAIRS; i++) {
    const m = {};
    for (const today of i % 2 ? [true, false] : [false, true]) {
      const f = await frame(PAIR_U, today ? { off: true, noReduce: true } : {}, null);
      m[today] = Math.max(...f.keep);
    }
    pairs.push(+(m.false - m.true).toFixed(1));
  }
  const g = BUSY.sectionGuard({ timed: judged }), r = info.pair = { u: PAIR_U, pairs, med: (() => { const t = pairs.slice().sort((a, b) => a - b); return t[t.length >> 1]; })(), guard: { wait, section: g.note } };
  if (!judged) noCheck.push(`pair: ${pairs.join(', ')} ms, not judged (${renderer})`);
  else if (!g.quiet) noCheck.push(`pair: ${pairs.join(', ')} ms, ${g.why}, not judged`);
  else ok(`pair: the kept walk at u ${PAIR_U} is faster with the exclusion than today's, the median of ${PAIRS} pairs below 0`, r.med < 0, r);
}
info.by_u = byU;
await ev('GLR.stSkipTest({}), 1');
return { pass: fails.length === 0, fails, noCheck, info, guard: BUSY.guardTally() };
