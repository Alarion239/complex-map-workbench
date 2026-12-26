// A glide's far candidates in its band passes (#3952, 02-glsl-inverse-staged.js's IX_FAR_ROUGH and IX_FAR_BEND): as ∛z then sin
// leaves rest, the staged walk's far members (sin's about 1 / t out) are rough or bend over their footprints at every pixel,
// though none reaches the band or the fill. A rough one out beyond its rounding and the band's reach marks no pixel of the
// kept walk, and a bending one whose image lies out of the shape's box beyond its five images' reach and the band's leaves
// its pixel to the coarse draw's band. Scene: ∛z (cut 180) then sin, a disc on plane 2, Everywhere, srcView s 240, the
// thread parked at x = 1 + u, each frame drawn with the lever (head) and without it (GLR.stSkipTest({ farOff: true }), the old
// marking: base), every frame with the staged exclusion off and the members unreduced (stSkipTest's off and noReduce: the
// walk the lever was made for; with every copy at once the exclusion leaves the far members out before they are walked,
// #3954, and the lever has little left to mark): these rows judge the lever alone, and steps_glide_all_skip judges the
// lever and the exclusion together, as the page ships them; on llvmpipe or a renderer whose name cannot be read (elsewhere
// the readings go in noCheck):
// - counts at U_COUNT, dpr 1 and 2: the kept walk's marked pixels (GLR.bandWalkMarked, the most over the frame's keeps) and
//   the coarse draw's texels its band reaches (GLR.coarseReached) at most their measured values (BAR: deterministic), and
//   without the lever more than twice those (the must-fail: the old marking);
// - the picture at U_PIC and BENT (x 1.9 with the pane at the critical value 1 / t, where the members bend), dpr 1: the
//   pane's pixels with the lever against without it, none over 8 levels apart outside the exempt set (a device pixel within
//   1 px of a critical value's image, 0 and +-1 / t, of a member within 1 px of the root's cut, or of a member whose
//   level is within the band's reach and 1 px of the disc's edge: float64 members, |k| <= K_MAX) and none over 64 anywhere
//   (no sheet changed); the pixels apart at all in info. Control: the frame without the lever was drawn again (a coarse
//   draw made for it);
// - the first frame of the sin glide under Play (from plane 1, the page quiet first; the longest frame, its walk the
//   members' farthest; the Play stopped after it, its x in info), with the lever against without it in six alternating
//   pairs after a warm Play: the median of with minus without below 0, and
//   the median with at most BAR_PLAY_MS (the largest of ten runs' medians plus twice their SD, rounded down to 5 ms); judged while
//   the 1-min load average is under ci/perf_busy.js's limit at the pairs' start and end (a quiet wait first), else in noCheck.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, noCheck, info}.
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const { grab, UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
// (the 1-min load average under which the Play rows are judged, and the wait for it: ci/perf_busy.js's)
const os = process.mainModule.require('os'), BUSY = process.mainModule.require(path.join(DIR, '..', '..', 'ci', 'perf_busy.js'));
const LOAD_MAX = BUSY.defaultLoadMax(os.cpus().length), QUIET_MS = 60000;
const quietLoad = async () => +(await BUSY.quietWait({ limit: LOAD_MAX, maxWaitMs: QUIET_MS, pollMs: 1000, sleep, log: () => {} })).after.toFixed(2);
// (at rest with the steps view's idle work done: ready, no inverse job queued and no prestart pending)
const IDLE = "(() => { const s = __cmwSteps(); return !s.moving && (!s.ready || s.ready.ready) && GLR.pendingLinks === 0 && !s.invJobs.length && !s.prestartPending; })()";
// (expression sig the same before and after two animation frames, at most max ms: the page drew nothing new in between)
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
const RENDERER = "(() => { const g = window.GLR && GLR.gl, e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL) || '') : ''; })()";
const DISC = { c: [0.5, 0.3], r: 0.4 };
const STATE = { shapes: [{ id: 's2', kind: 'disc', c: DISC.c, r: DISC.r, stage: 2 }], steps: [{ type: 'root', params: { n: 3, cut: 180, k: 0 }, on: true }, { type: 'sin', params: {}, on: true }], srcView: { cx: 0, cy: 0, s: 240 } };
const W = 1440, H = 900, U_COUNT = [0.002, 0.01], U_PIC = [0.002, 0.01, 0.05, 0.2, 0.9], BENT = { u: 0.9, s: 2400 }, K_MAX = 40, PAIRS = 6;
// (the bars, by u and dpr, over six head runs, the same in each: the kept walk's marked pixels and the coarse texels reached;
// without the lever every pixel and texel, 610560 and 38160 at dpr 1, 2442240 and 152640 at dpr 2)
const BAR = {
  '0.002 1': { marked: 92858, reached: 11595 }, '0.01 1': { marked: 72341, reached: 9328 },
  '0.002 2': { marked: 369848, reached: 37028 }, '0.01 2': { marked: 288938, reached: 36943 },
};
// (the first frame with the lever, at x 1.012 to 1.03: ten runs' medians at this code (llvmpipe, Vulkan 1.4.318, 4 cores;
// 2026-12-24, #3952), judged at loads 2.4 to 4.0: six runs of the far-marks shard, 3477.8, 3219.5, 4164.7, 4914.9, 5760.6 and
// 3587.9 ms, and four runs of the suite alone, 4991.1, 5589.7, 3871.5 and 4966.5 ms. Their largest is 5760.6 ms and their
// sample SD 907.42 ms: 5760.6 + 2 x 907.42 = 7575.44, rounded down to 5 ms. Paired against the code before
// the lever's far-rough fix and the integration merge (5 ABA rounds, every run judged), the frame is the same within the
// noise: the median of with minus before +207 ms, the A/A SD 839 ms. Without the lever the pairs' medians are 1.6 to 7.0 s longer. The bar
// is a regression ceiling: the old marking's median, 4158.7 ms, is below it, so the 8 count rows and the pair are what
// catch the old marking)
const BAR_PLAY_MS = 7575;
const med = (a) => { const t = a.slice().sort((p, q) => p - q); return t.length ? t[t.length >> 1] : null; };
// (complex float64: the members of a frame's pixel, w = sin(t q) / t on plane 1, f(q) = sin q on plane 2)
const C = (re, im) => ({ re, im }), add = (a, b) => C(a.re + b.re, a.im + b.im), mul = (a, b) => C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
const ab = (z) => Math.hypot(z.re, z.im), lg = (z) => C(Math.log(ab(z)), Math.atan2(z.im, z.re));
const sq = (z) => { const m = ab(z), r = Math.sqrt((m + z.re) / 2), i = Math.sqrt(Math.max(0, (m - z.re) / 2)); return C(r, z.im < 0 ? -i : i); };
const asin = (z) => { const l = lg(add(mul(C(0, 1), z), sq(C(1 - z.re * z.re + z.im * z.im, -2 * z.re * z.im)))); return C(l.im, -l.re); };
const sin = (z) => C(Math.sin(z.re) * Math.cosh(z.im), Math.cos(z.re) * Math.sinh(z.im)), cos = (z) => C(Math.cos(z.re) * Math.cosh(z.im), -Math.sin(z.re) * Math.sinh(z.im));
const CUTS = [60, 180, 300].map((d) => d * Math.PI / 180);
// whether device pixel (x, y) of frame g (__cmwSteps().glide) at dpr is in the exempt set; reach: the band's, device px
function exempt(x, y, g, dpr, reach) {
  const t = g.u, v = g.view, sd = v.s * dpr;
  const w = C(v.cx + ((x + 0.5) / dpr - g.w / 2) / v.s, v.cy - ((y + 0.5) / dpr - g.h / 2) / v.s);
  if ([0, 1 / t, -1 / t].some((c) => Math.hypot(w.re - c, w.im) * sd <= 1)) return 'critical';
  const a = asin(C(t * w.re, t * w.im)), P2 = 2 * Math.PI;
  for (let k = -K_MAX; k <= K_MAX; k++) {
    for (const b of [a, C(Math.PI - a.re, -a.im)]) {
      const q = C((b.re + P2 * k) / t, b.im / t), dw = ab(cos(C(t * q.re, t * q.im))), r = ab(q), th = Math.atan2(q.im, q.re);
      if (CUTS.some((p) => { const d = Math.abs(Math.atan2(Math.sin(th - p), Math.cos(th - p))); return (d < Math.PI / 2 ? r * Math.sin(d) : r) * dw * sd <= 1; })) return 'cut';
      const f = sin(q), l = (DISC.r - Math.hypot(f.re - DISC.c[0], f.im - DISC.c[1])) * dw / Math.max(ab(cos(q)), 1e-300) * sd;
      if (Math.abs(l) <= reach / 2 + 1.5) return 'edge';
    }
  }
  return null;
}
// (in the page: each band pass of GLR.drawInverse logged, with the kept walk's marked pixels after a keep; the Play's frames)
const WATCH = `(() => {
  const f = GLR.drawInverse; window.__fmK = []; window.__fmD = 0;
  const P = WebGL2RenderingContext.prototype, da = P.drawArrays;
  P.drawArrays = function () { __fmD++; return da.apply(this, arguments); };
  GLR.drawInverse = function (a) { const r = f.apply(this, arguments); if (a && a.edge && a.dist && a.dist.keep) { const m = GLR.bandWalkMarked(); __fmK.push(m ? m.marked : null); } return r; };
  GLR.stSkipProbe(true);
  return 1; })()`;
const open = async (dpr, view = null) => {
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: dpr, mobile: false });
  await loadView('steps', 'fm' + Date.now(), view ? Object.assign({}, STATE, { srcView: view }) : STATE, { lang: 'en' });
  await settled({ max: 60000, until: "typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')" });
  await ev(WATCH);
  await ev("__cmwSteps({ scope: 'all', surf: 'plane', go: 1, now: true }), 1");
  ok(`dpr ${dpr}${view ? ', BENT' : ''}: the page comes to rest on plane 1`, (await settled({ max: 180000, until: IDLE })).ok !== false, dpr);
};
// (the frame at x = 1 + u, the lever off or on: its counts, and its pixels kept as tag)
const frame = async (u, off, tag) => {
  const c0 = await ev('GLR.inverseCoarseDraws');
  await ev(`(() => { GLR.stSkipTest({ farOff: ${off}, off: true, noReduce: true }); GLR.coarseReached(true); __fmK = []; __cmwSteps({ x: 1 + ${u} }); __cmwSteps({ bare: false }); return 1; })()`);
  // (the frame at the new place drawn: the glide's record at u, a coarse draw and a kept walk made for it; then no
  // program pending, the frame not held, and no coarse draw or keep made over two animation frames)
  const at = `(() => { const g = __cmwSteps().glide; return !!g && Math.abs(g.u - ${u}) < 1e-9 && GLR.inverseCoarseDraws > ${c0} && __fmK.length > 0; })()`;
  const drawn = await settled({ max: 180000, panes: false, until: `${at} && GLR.pendingLinks === 0 && ${UNHELD}` });
  const rest = drawn.ok !== false && await steady('GLR.inverseCoarseDraws + ":" + __fmK.length');
  const still = tag ? await grab(tag) : null;
  const r = await ev(`(() => { const c = GLR.coarseReached() || []; GLR.coarseReached(false); const g = __cmwSteps().glide; return { marked: Math.max(0, ...__fmK.filter((m) => m != null)), keeps: __fmK.length, reached: Math.max(0, ...c.map((e) => e.reached)), texels: c.length ? c[0].texels : 0, coarse: GLR.inverseCoarseDraws, g: g && { u: g.u, w: g.w, h: g.h, view: g.view, path: g.path } }; })()`);
  return Object.assign(r, { still, coarseNew: r.coarse - c0, rest });
};
// (kept frames a and b: the pixels apart at all, over 8 and over 64 levels, and those over 8 at their place)
const diff = (a, b) => ev(`(() => { const A = __heldPx[${JSON.stringify(a)}], B = __heldPx[${JSON.stringify(b)}], W = document.getElementById('canvasL').width; let apart = 0, over64 = 0, mx = 0; const at = [];
  for (let i = 0; i * 4 < A.length; i++) { const j = 4 * i, d = Math.max(Math.abs(A[j] - B[j]), Math.abs(A[j + 1] - B[j + 1]), Math.abs(A[j + 2] - B[j + 2])); if (d) apart++; if (d > 8 && at.length < 20000) at.push([i % W, Math.floor(i / W), d]); if (d > 64) over64++; mx = Math.max(mx, d); }
  return { apart, over64, max: mx, at }; })()`);
const renderer = await (async () => { await open(1); return ev(RENDERER); })();
const judged = /llvmpipe/i.test(renderer) || !renderer;
info.renderer = renderer;
const reach = async () => Math.max(0, ...(await ev('(GLR.stSkipProbe() || []).map((p) => p.reach || 0)')));
// ---- dpr 1: counts and the picture; then dpr 2: counts ----
for (const dpr of [1, 2]) {
  if (dpr === 2) await open(2);
  const us = dpr === 1 ? U_PIC.concat(['bent']) : U_COUNT;
  for (const uu of us) {
    const bent = uu === 'bent', u = bent ? BENT.u : uu, pic = dpr === 1;
    const tag = `${bent ? 'BENT' : `u ${u}`}, dpr ${dpr}`;
    if (bent) await open(1, { cx: 1 / BENT.u, cy: 0, s: BENT.s });
    const on = await frame(u, false, pic ? 'on' : null), off = await frame(u, true, pic ? 'off' : null);
    await ev('GLR.stSkipTest({}), 1');
    const r = info[tag] = { on: { marked: on.marked, reached: on.reached, keeps: on.keeps }, off: { marked: off.marked, reached: off.reached, keeps: off.keeps }, texels: on.texels, g: on.g };
    ok(`${tag}: the frames are the inverse pass's, each with a coarse draw, and came to rest`, on.g && on.g.path === 'inverse' && on.coarseNew > 0 && off.coarseNew > 0 && on.rest && off.rest, { on, off });
    if (U_COUNT.includes(uu)) {
      const b = BAR[`${u} ${dpr}`];
      if (!judged) noCheck.push(`${tag}: marked ${on.marked} (without the lever ${off.marked}), reached ${on.reached} (${off.reached}), not judged (${renderer})`);
      else {
        ok(`${tag}: the kept walk marks at most ${b.marked} pixels`, on.marked <= b.marked, r);
        ok(`${tag}: the coarse draw reaches at most ${b.reached} texels`, on.reached <= b.reached, r);
        ok(`${tag}: must-fail: without the lever (the old marking) it marks more than ${2 * b.marked} pixels`, off.marked > 2 * b.marked, r);
        ok(`${tag}: must-fail: without the lever the coarse draw reaches more than ${2 * b.reached} texels`, off.reached > 2 * b.reached, r);
      }
    }
    if (pic) {
      ok(`${tag}: the frames were still to read`, on.still && off.still, { on: on.still, off: off.still });
      const d = await diff('on', 'off'), rc = await reach(), ex = { critical: 0, cut: 0, edge: 0 }, out = [];
      for (const [x, y, dd] of d.at) { const e = exempt(x, y, on.g, dpr, rc); if (e) ex[e]++; else if (out.length < 8) out.push([x, y, dd]); else out.push(null); }
      Object.assign(r, { apart: d.apart, max: d.max, over8: d.at.length, exempt: ex, reach: rc, out: out.filter(Boolean), outN: out.length });
      ok(`${tag}: with the lever against without it, no pixel over 8 levels apart outside the exempt set`, out.length === 0 && d.at.length < 20000, r);
      ok(`${tag}: no pixel over 64 levels apart (no sheet changed)`, d.over64 === 0, r);
    }
  }
}
// ---- the first frame of the sin glide under Play, with the lever and without it ----
{
  await open(1);
  const play = async (off) => {
    // (the page quiet first: no draw over two animation frames)
    await steady('__fmD');
    await ev(`(() => { GLR.stSkipTest({ farOff: ${off}, off: true, noReduce: true }); window.__fr = []; let last = performance.now(); const tick = () => { const n = performance.now(); __fr.push([n - last, __cmwSvX()]); last = n; if (window.__frOn) requestAnimationFrame(tick); }; window.__frOn = true; requestAnimationFrame(tick); __cmwSteps({ play: true }); return 1; })()`);
    // (the Play started and its first frame past plane 1 drawn, the frame after it recorded: then the Play stopped)
    await settled({ max: 180000, panes: false, until: '__fr.findIndex((e) => e[1] > 1) >= 0 && __fr.findIndex((e) => e[1] > 1) < __fr.length - 1' });
    await ev('__cmwSteps({ play: false }), 1');
    await settled({ max: 180000, panes: false, until: '!__cmwSteps().play && !__cmwSteps().moving' });
    const ms = await ev('(() => { window.__frOn = false; const f = __fr.find((e) => e[1] > 1); return f ? +f[0].toFixed(1) : null; })()');
    xs.push(await ev('(() => { const f = __fr.find((e) => e[1] > 1); return f ? +f[1].toFixed(4) : null; })()'));
    await ev('GLR.stSkipTest({}); __cmwSteps({ go: 1, now: true }), 1'); await settled({ max: 180000, until: IDLE });
    return ms;
  };
  const xs = [];
  await play(false);
  const pairs = [], on = [], l0 = await quietLoad();
  for (let i = 0; i < PAIRS; i++) {
    const m = {};
    for (const off of i % 2 ? [true, false] : [false, true]) m[off] = await play(off);
    pairs.push(m.false != null && m.true != null ? +(m.false - m.true).toFixed(1) : null); on.push(m.false);
  }
  const l1 = +os.loadavg()[0].toFixed(2), r = info.play = { pairs, on, pairMed: med(pairs.filter((p) => p != null)), ms: med(on.filter((p) => p != null)), load: [l0, l1], loadMax: LOAD_MAX, xs };
  ok('Play: the first frame of the sin glide read in each Play', pairs.every((p) => p != null), r);
  if (!judged) noCheck.push(`Play: the first frame's pairs ${pairs.join(', ')} ms, not judged (${renderer})`);
  else if (l0 > LOAD_MAX || l1 > LOAD_MAX) noCheck.push(`Play: the first frame's pairs ${pairs.join(', ')} ms, load ${l0} to ${l1} not under ${LOAD_MAX}, not judged`);
  else {
    ok(`Play: the first frame of the sin glide is faster with the lever, the median of ${PAIRS} pairs below 0`, r.pairMed < 0, r);
    ok(`Play: the first frame with the lever, its median at most ${BAR_PLAY_MS} ms`, r.ms <= BAR_PLAY_MS, r);
  }
}
return { pass: fails.length === 0, fails, noCheck, info };
