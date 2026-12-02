// A glide leaves its plane continuously where the parked plane shows another sheet's copy. On the chain Möbius
// (z − 3i)/(z + 3i), then √, then a polynomial (SCENES), coloured Everywhere, the view centred on −3i at scale 120 (z³ + z
// also at 30 and 480): parked on w₂, the pane's left half (Re w₂ < 0, which √'s principal sheet does not reach) is √'s other
// sheet's copy, and the right half the principal sheet. The glide w₂ → w₃ is the polynomial's zoom path, which at small u
// also has roots born at infinity (z⁵ + z: H_u(v) = v + u⁴v⁵, four roots with |v| ~ 1/u); inside the zoom's certificate
// (Inverse.zoomCert) only the root that continues from v = w is drawn: by the polynomial NEWT op from degree 5, by the
// closed form (QUAD, RAT3, RAT4) below it.
// For each scene:
// - at the scene's u (0.01, x = 2.01; a quadratic's 0.001) the frame is the inverse pass's, and on each half of the pane at
//   most DEPART_MAX of the pixels differ from parked w₂'s by more than COLOUR_TOL levels in a channel; control: with the
//   certificate off (Inverse.setCertOn(false)) the same glide's frame at 1.1 u differs on more than DEPART_POP of the left
//   half;
// - the arrival is unchanged: at u = 0.9999 at most ARRIVE_MAX of the pane's pixels differ from w₃ at rest that way.
// For the scenes marked full (one of each op; the pace on the zoomed scenes too):
// - the GPU's region is the CPU's: at u = TWIN_U, the pixels where the frame differs from the same frame with the
//   certificate off (u moved by PACE_EPS) lie within TWIN_PX px of the disc |w − p| < Rw that Inverse.zoomCert gives for the
//   step at that u, with the pane's box (mapped by the pane's view), and at least TWIN_FILL of the disc's left-half pixels farther than TWIN_PX
//   inside it differ (where √'s other sheet's copy holds the root that continues, and the far roots' colour does not);
// - the pace: at the places a glide at Normal speed draws its frames with a 16 ms clock (SV.clock), from parked w₂ to
//   u = PACE_U, the front is the share of the left half where the frame differs from the same frame with the certificate
//   off (u moved by PACE_EPS, for a plan of its own): it reaches at least FRONT_START of the left half (from the frames
//   where H_u's degree is more than 1: below about u = 3e-4 the op reads u⁴ v⁵ as nothing, and there are no far roots to
//   leave out), holds at most FRONT_END by u = PACE_U, and falls by at most PACE_MAX a frame, so the born roots come in
//   over several frames, not in one (the frames' own motion, the bands moving, is in both frames of a pair, so it does
//   not count). Zoomed in (scale 480) the same bound holds, and zoomed out and in (the scenes with a scale s) the front takes
//   at least PACE_STEPS frames from its last at FRONT_HIGH or more to its first at FRONT_LOW or less. Any region where keeping
//   the continuing root alone is sound excludes H_u's critical values, which come in from infinity like 1/u, so it shrinks like 1/u
//   too, and with the first frames about ×1.4 apart in u a disc about the pane's size loses up to 1 − 1/1.4² ≈ 0.49 of it in a
//   frame, at every zoom, at the u where it crosses the pane's size. The disc is also capped by the screen pane's reach about
//   p (InvOps.zoomCert's pane), falling with u at a pace of at most 1 − ZOOM_PANE_FALL a frame, so the front is the cap's, not the
//   certificate's, wherever the pane is smaller than the disc (scale 120 and above). Zoomed out (below 120) the front is the
//   certificate's own: at most PACE_OUT_MAX a frame (#2820: a pace that does not depend on the zoom);
// - timing: the pane drawn off screen about u = COST_U, COST_N times with the certificate and COST_N without, interleaved
//   (each at a u of its own, COST_EPS apart, so each draw's plan is made with the certificate as it is set), takes a median
//   time at most COST_MAX times the one without (the per-member test against the roots the op finds anyway).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, results }.
const fails = [], R = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
// a pixel differs when a channel is more than this many levels apart
const COLOUR_TOL = 32;
// the most of a half of the pane that may differ from the parked plane as the glide leaves it, and of the pane on arrival;
// the least of the left half the control's frame differs on
const DEPART_MAX = 0.02, ARRIVE_MAX = 0.005, DEPART_POP = 0.5;
// the pace: frames up to u = PACE_U, a frame each PACE_CLOCK ms; the least share of the left half the front reaches, the most
// it holds at the last frame, and the most it may fall in a frame; the u step of the frame with the certificate off
const PACE_U = 0.2, PACE_CLOCK = 16, FRONT_START = 0.5, FRONT_END = 0.05, PACE_MAX = 0.25, PACE_EPS = 1e-7;
// zoomed: the most the front may fall in a frame zoomed out (below scale 120: the certificate's disc is smaller than the pane, so its
// 1/t fall is the front's; the finer u steps it needs are #2820's other half), and the least number of frames from FRONT_HIGH to FRONT_LOW
const PACE_OUT_MAX = 0.4, PACE_STEPS = 3, FRONT_HIGH = 0.8, FRONT_LOW = 0.1;
// the twin: the u it is read at, the margin round the disc's edge (px), the least share of the disc's left half that differs
const TWIN_U = 0.05, TWIN_PX = 2, TWIN_FILL = 0.9;
// the cost: COST_N draws each way, the median with the certificate at most COST_MAX times the one without
const COST_N = 7, COST_MAX = 1.1, COST_U = 0.05, COST_EPS = 1e-7;
// the scenes: the polynomial, the u its departure is read at, and whether the twin, the pace and the cost are read on it.
// A quadratic's glide moves its points by about u |v|² (−z² + z: H_u(v) = v − u v²), tens of px at the pane's corners by
// u = 0.01, so it is read at u = 0.001; its born root is at v ≈ 1/u, which √ and the Möbius map put at the view's centre
// (z² + z's, at −1/u, is on no sheet the pane shows)
// z³ + z's again zoomed out and in (scale s; the front's pace across the pane depends on it), with the pace read; zoomed
// out its own motion, u² |v|³, is tens of px at the pane's corners by u = 0.01, so it is read at u = 0.001
const SCENES = [
  { expr: 'z^5+z', u: 0.01, full: true },
  { expr: 'z^3+z', u: 0.01, full: true },
  { expr: 'z^4+z', u: 0.01 },
  { expr: '-z^2+z', u: 0.001 },
  { expr: 'z^3+z', u: 0.001, s: 30, pace: true },
  { expr: 'z^3+z', u: 0.01, s: 480, pace: true },
];
const stepsOf = (expr) => [
  { type: 'mobius', params: { a: '1', b: '-3i', c: '1', d: '3i' }, on: true },
  { type: 'root', params: { n: 2, cut: 180, k: 0 }, on: true },
  { type: 'custom', params: { expr, cut: 180 }, on: true },
];
const quiet = () => settled({ max: 60000, until: '__cmwSteps().ready.ready && !__cmwSteps().moving && GLR.pendingLinks === 0' });
// a frame held mid-glide at x (no rest, so ready stays false): drawn by the glide into step b at u, nothing linking
const held = (b, u) => settled({ max: 60000, until: `(() => { const g = __cmwSteps().glide; return !!g && g.b === ${b} && Math.abs(g.u - ${u}) < 1e-9 && GLR.pendingLinks === 0; })()` });
const { grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'frame_compare.js'), 'utf8'));
// the share of each half of the pane (and of the whole) whose pixels differ by more than COLOUR_TOL between kept frames a and b
const halves = (a, b) => ev(`(() => {
  const A = window.__fc[${JSON.stringify(a)}], B = window.__fc[${JSON.stringify(b)}], W = document.getElementById('canvasL').width;
  if (!A || !B || A.length !== B.length) return null;
  const n = [0, 0], bad = [0, 0];
  for (let i = 0; i < A.length; i += 4) {
    const h = (i / 4) % W < W / 2 ? 0 : 1; n[h]++;
    if (Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > ${COLOUR_TOL}) bad[h]++;
  }
  return { left: +(bad[0] / n[0]).toFixed(4), right: +(bad[1] / n[1]).toFixed(4), all: +((bad[0] + bad[1]) / (n[0] + n[1])).toFixed(4) };
})()`);
await view(1440, 900, false, false);
for (const sc of SCENES) {
  const tag = sc.s ? `${sc.expr} at scale ${sc.s}` : sc.expr, r = R[tag] = {};
  const ns = 'sgd' + Date.now();
  await seed(ns, { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, shapes: [], steps: stepsOf(sc.expr), srcView: { cx: 0, cy: -3, s: sc.s || 120 } });
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
  await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR && __cmwSteps().ready.ready' });
  await ev('__cmwSteps({ scope: "all", surf: "plane" }); 1'); await quiet();
  // parked w₂, then the glide at the scene's u
  await ev('__cmwSteps({ go: 2, now: true }); 1'); await quiet();
  await grab('w2');
  await ev(`__cmwSteps({ x: ${2 + sc.u} }); 1`); await held(3, sc.u);
  await grab('d');
  r.depart = await halves('d', 'w2');
  r.departRec = await ev('(() => { const g = __cmwSteps().glide; return g ? { b: g.b, u: g.u, path: g.path, sheets: g.sheets } : null; })()');
  ok(`${tag}: control: the frame at u = ${sc.u} is the inverse pass's, on the glide into w₃ with its sheet copies`, !!r.departRec && r.departRec.b === 3 && r.departRec.path === 'inverse' && r.departRec.sheets > 1, r.departRec);
  ok(`${tag}: leaving w₂ (u = ${sc.u}): on each half of the pane at most ${DEPART_MAX} of the pixels differ from parked w₂`, !!r.depart && r.depart.left <= DEPART_MAX && r.depart.right <= DEPART_MAX, r.depart);
  // control: the certificate off, the frame at 1.1 u (a frame of its own) pops
  const uOff = +(1.1 * sc.u).toFixed(6);
  await ev(`Inverse.setCertOn(false); __cmwSteps({ x: ${2 + uOff} }); 1`); await held(3, uOff);
  await grab('dOff');
  r.departOff = await halves('dOff', 'w2');
  await ev('Inverse.setCertOn(true); 1');
  ok(`${tag}: control: with the certificate off, leaving w₂ (u = ${uOff}) changes more than ${DEPART_POP} of the left half`, !!r.departOff && r.departOff.left > DEPART_POP, r.departOff);
  if (sc.full) {
    // the twin: the frame at TWIN_U with the certificate and without, and the disc Inverse.zoomCert gives there
    await ev(`__cmwSteps({ x: ${2 + TWIN_U} }); 1`); await held(3, TWIN_U);
    await grab('on');
    await ev(`Inverse.setCertOn(false); __cmwSteps({ x: ${2 + TWIN_U + PACE_EPS} }); 1`); await held(3, TWIN_U + PACE_EPS);
    await grab('off');
    await ev('Inverse.setCertOn(true); 1');
    r.twin = await ev(`(() => {
      const St = (type, params) => ({ type, params: Object.assign(Funcs.defaults(type), params), on: true });
      const whole = Funcs.build(St('custom', { expr: ${JSON.stringify(sc.expr)}, cut: 180 })), b = whole.rec ? whole.rec.built.find((q) => q.nat && q.nat.kind === 'ratzoom') : whole;
      const g = __cmwSteps().glide, v = g.view, cv = document.getElementById('canvasL'), W = cv.width, H = cv.height, dpr = W / g.w;
      const c = Inverse.zoomCert(b, ${TWIN_U}, { x0: v.cx - g.w / 2 / v.s, x1: v.cx + g.w / 2 / v.s, y0: v.cy - g.h / 2 / v.s, y1: v.cy + g.h / 2 / v.s });
      if (!c) return null;
      const A = window.__fc.on, B = window.__fc.off, m = ${TWIN_PX} / v.s;
      let outside = 0, inside = 0, inDiffer = 0, differ = 0;
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const re = v.cx + ((i + 0.5) / dpr - g.w / 2) / v.s, im = v.cy - ((j + 0.5) / dpr - g.h / 2) / v.s, r = Math.hypot(re - c.p.re, im - c.p.im), k = 4 * (j * W + i);
        const d = Math.max(Math.abs(A[k] - B[k]), Math.abs(A[k + 1] - B[k + 1]), Math.abs(A[k + 2] - B[k + 2])) > ${COLOUR_TOL};
        if (d) { differ++; if (r > c.Rw + m) outside++; }
        if (i < W / 2 && r < c.Rw - m) { inside++; if (d) inDiffer++; }
      }
      return { Rw: +c.Rw.toFixed(4), differ, outside, inside, fill: +(inDiffer / Math.max(1, inside)).toFixed(4) };
    })()`);
    ok(`${tag}: the GPU's region is the CPU's (u = ${TWIN_U}): the frame differs from the certificate-off frame only within ${TWIN_PX} px of Inverse.zoomCert's disc, and on at least ${TWIN_FILL} of the disc's left half`, !!r.twin && r.twin.differ > 0 && r.twin.outside === 0 && r.twin.inside > 1000 && r.twin.fill >= TWIN_FILL, r.twin);
  }
  if (sc.full || sc.pace) {
    // the pace: the places a glide at Normal speed draws its frames at with a PACE_CLOCK ms clock, read a frame at a time
    await ev('__cmwSteps({ go: 2, now: true }); 1'); await quiet();
    await ev(`window.__xs = []; __cmwSteps({ clock: ${PACE_CLOCK} }); (function loop() { const s = __cmwSteps(); window.__xs.push(s.x); if (s.x < 3 - 1e-9 && window.__xs.length < 2000) requestAnimationFrame(loop); })(); __cmwSteps({ go: 3 }); 1`);
    await settled({ max: 300000, until: '__cmwSteps().x >= 3 - 1e-9 && !__cmwSteps().moving' });
    await ev('__cmwSteps({ clock: 0 }); 1');
    const xs = [...new Set(await ev('window.__xs'))].filter((x) => x > 2 && x - 2 <= PACE_U).sort((p, q) => p - q);
    r.pace = { frames: xs.length, front: [] };
    await ev('__cmwSteps({ go: 2, now: true }); 1'); await quiet();
    for (const x of xs) {
      await ev(`__cmwSteps({ x: ${x} }); 1`); await held(3, x - 2);
      await grab('on');
      await ev(`Inverse.setCertOn(false); __cmwSteps({ x: ${x + PACE_EPS} }); 1`); await held(3, x - 2 + PACE_EPS);
      await grab('off');
      await ev('Inverse.setCertOn(true); 1');
      const h = await halves('on', 'off');
      r.pace.front.push([+(x - 2).toFixed(4), h && h.left]);
    }
    const fr = r.pace.front.map((f) => f[1]), fall = Math.max(0, ...fr.slice(1).map((v, k) => fr[k] - v));
    r.pace.fall = +fall.toFixed(4);
    const fmax = sc.s && sc.s < 120 ? PACE_OUT_MAX : PACE_MAX;
    ok(`${tag}: the pace: leaving w₂ at Normal speed, the front reaches at least ${FRONT_START} of the left half, holds at most ${FRONT_END} by u = ${PACE_U}, and falls by at most ${fmax} a frame`, xs.length >= 3 && Math.max(...fr) >= FRONT_START && fr[fr.length - 1] <= FRONT_END && fall <= fmax, r.pace);
    if (sc.s) {
      // (the front's last frame at FRONT_HIGH or more, and its first at FRONT_LOW or less after it)
      let hi = -1;
      fr.forEach((v, k) => { if (v >= FRONT_HIGH) hi = k; });
      const lo = hi < 0 ? -1 : fr.findIndex((v, k) => k > hi && v <= FRONT_LOW);
      r.pace.steps = hi >= 0 && lo > hi ? lo - hi : null;
      ok(`${tag}: the pace: the front takes at least ${PACE_STEPS} frames from ${FRONT_HIGH} of the left half to ${FRONT_LOW}, not one`, r.pace.steps != null && r.pace.steps >= PACE_STEPS, r.pace);
    }
  }
  if (sc.full) {
    // the cost: the pane drawn off screen at u = COST_U, with and without the certificate, interleaved
    await ev(`__cmwSteps({ x: ${2 + COST_U} }); 1`); await held(3, COST_U);
    r.cost = await ev(`(() => {
      const r = document.getElementById('canvasL').getBoundingClientRect(), on = [], off = [], img = {};
      for (let k = 0; k < ${2 * COST_N}; k++) {
        const c = k % 2 === 0;
        Inverse.setCertOn(c); __cmwSteps({ x: ${2 + COST_U} + k * ${COST_EPS} });
        const t0 = performance.now(), url = __cmwRenderOff('L', r.width, r.height, 1);
        (c ? on : off).push(performance.now() - t0);
        img[c] = url;
      }
      Inverse.setCertOn(true);
      const med = (a) => a.slice().sort((p, q) => p - q)[a.length >> 1];
      return { on: +med(on).toFixed(1), off: +med(off).toFixed(1), ratio: +(med(on) / med(off)).toFixed(3), differ: img.true !== img.false };
    })()`, 300000);
    ok(`${tag}: timing: the frame with the certificate costs at most ${COST_MAX} times the one without (median of ${COST_N}, interleaved)`, !!r.cost && r.cost.differ && r.cost.ratio <= COST_MAX, r.cost);
  }
  // arrival: u = 0.9999 against w₃ at rest
  await ev('__cmwSteps({ go: 3, now: true }); 1'); await quiet();
  await grab('w3');
  await ev('__cmwSteps({ x: 2.9999 }); 1'); await held(3, 0.9999);
  await grab('a');
  r.arrive = await halves('a', 'w3');
  ok(`${tag}: arriving on w₃ (u = 0.9999): at most ${ARRIVE_MAX} of the pane differs from w₃ at rest`, !!r.arrive && r.arrive.all <= ARRIVE_MAX, r.arrive);
}
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, results: R };
