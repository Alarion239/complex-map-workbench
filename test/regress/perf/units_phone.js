'use strict';
// The perf units of the phone profile (run.js registers them).
const { sleep } = require('./cdp');
const { sceneState } = require('./scenes');
const ctx = require('./ctx');
const { opt, REPS, VIEW_W, VIEW_H } = require('./options');
const { put, detail, legSummary, putInteraction } = require('./report');
const { settle, jankIn, pageNow, AT, openApp, paneRect, windowStats } = require('./page');

// ---------------- the phone profile (CI: ci/README.md) ----------------
// A phone emulated in the same headless Chrome: a 390 x 844 CSS px mobile viewport at device pixel ratio 3 (the app's
// phone layout), touch input (one-finger drags), and the page's main thread slowed --phone-cpu times
// (Emulation.setCPUThrottlingRate; 4 is DevTools' mid-tier mobile). It approximates a phone's screen and CPU; the GPU
// stays the machine's. Every phone unit opens its own page, so the desktop units are unaffected.
const PHONE = { width: 390, height: 844, dpr: 3 };
const PHONE_CPU = Math.max(1, Number(opt('phone-cpu', '4')));
async function asPhone(fn) {
  await ctx.B.send('Emulation.setDeviceMetricsOverride', { width: PHONE.width, height: PHONE.height, deviceScaleFactor: PHONE.dpr, mobile: true });
  await ctx.B.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await ctx.B.send('Emulation.setCPUThrottlingRate', { rate: PHONE_CPU });
  try { return await fn(); } finally {
    await ctx.B.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await ctx.B.send('Emulation.setTouchEmulationEnabled', { enabled: false });
    await ctx.B.send('Emulation.setDeviceMetricsOverride', { width: VIEW_W, height: VIEW_H, deviceScaleFactor: 1, mobile: false });
  }
}
// a one-finger drag on the phone's plane by (dx, dy) px, from `from` (page px; default: centred on the plane), measured
// as dragLeg measures a mouse drag
async function touchLeg(dx, dy, from = null, n = 40, dt = 16) {
  const r = await paneRect();
  const [x0, y0] = from || [r.cx - dx / 2, r.cy - dy / 2];
  const a = await pageNow();
  await ctx.B.touchDrag(x0, y0, x0 + dx, y0 + dy, { n, dt });
  const b = await pageNow();
  const w = await windowStats(a, b);
  const s = await settle(b);
  return Object.assign(w, { settle: s.timeout ? null : Math.max(0, s.t - b), settleTimeout: s.timeout, jank: await jankIn(b + 1, s.now), a, b });
}
// opening the app: navigation start -> the first frame that drew, REPS fresh pages
async function phoneOpenUnit() {
  const first = [], settled = [];
  for (let i = 0; i < REPS; i++) {
    const o = await asPhone(async () => {
      const r = await openApp(sceneState('default', { meshN: 240 }));
      const f = await ctx.B.ev('__perf.framesSince(0).filter((f) => f[3] > 0)');
      r.layout = await ctx.B.ev(`document.documentElement.classList.contains('ph') ? 'phone' : 'desktop'`);
      return Object.assign(r, { first: f.length ? f[0][6] : null });
    });
    first.push(o.first); settled.push(o.settled);
    detail(`phone.open.layout_${i}`, o.layout);
    put('phone.open.phone_layout', 'check', '', [o.layout === 'phone']);
  }
  put('phone.open.first_frame_ms', 'oneshot_ms', 'ms', first);
  put('phone.open.settled', 'check', '', settled);
}
// one-finger pans of the plane the phone shows, there and back (as panPlane). A finger on a shape moves the shape, on
// empty space it pans: the drag starts on the empty point 2.6i above the default scene's strip |Im z| < pi/2 (the
// point stays under the finger, so the leg back starts there too)
async function phonePanUnit() {
  await asPhone(async () => {
    await openApp(sceneState('default', { meshN: 240 }));
    const reps = [];
    let moved = true;
    for (let i = 0; i < REPS; i++) {
      const w0 = await ctx.B.ev(`__cmwW2S('L', 0, 0)`);
      const p0 = await ctx.B.ev(`__cmwW2S('L', 0, 2.6)`);
      const leg1 = await touchLeg(120, 40, p0);
      const w1 = await ctx.B.ev(`__cmwW2S('L', 0, 0)`);
      const leg2 = await touchLeg(-120, -40, [p0[0] + 120, p0[1] + 40]);
      moved = moved && Math.abs(w1[0] - w0[0] - 120) < 6 && Math.abs(w1[1] - w0[1] - 40) < 6;
      reps.push(legSummary([leg1, leg2], 'pointermove'));
    }
    putInteraction('phone.pan', reps);
    put('phone.pan.view_moved', 'check', '', [moved]);
  });
}
// the Landscape view: one-finger orbits
async function phoneLandUnit() {
  await asPhone(async () => {
    await openApp(sceneState('default', { meshN: 240 }), AT.land);
    const reps = [];
    for (let i = 0; i < REPS; i++) reps.push(legSummary([await touchLeg(140, 0), await touchLeg(-140, 0)], 'pointermove'));
    putInteraction('phone.landscape.orbit', reps);
  });
}
// loading examples: the call -> the first frame that drew, and -> settled
const PHONE_EXAMPLES = [1, 2, 4, 7, 9, 12];
async function phoneExamplesUnit() {
  const per = new Map();
  await asPhone(async () => {
    for (let rep = 0; rep < REPS; rep++) {
      await openApp(sceneState('default', { meshN: 240 }));
      for (const i of PHONE_EXAMPLES) {
        const a = await ctx.B.ev(`(() => { const t0 = performance.now(); __cmwExample(${i}); return t0; })()`);
        let first = null;
        for (let k = 0; k < 600 && !first; k++) {
          const f = await ctx.B.ev(`__perf.framesSince(${a}).filter((f) => f[3] > 0)`);
          if (f.length) first = f[0]; else await sleep(10);
        }
        let from = a;
        if ((await ctx.B.ev('__cmwSteps()')).play) from = await ctx.B.ev(`(() => { __cmwSteps({ play: false }); return performance.now(); })()`);
        const s = await settle(from);
        const rec = per.get(i) || { ttff: [], settle: [], ok: [] };
        rec.ttff.push(first ? first[6] - a : null); rec.settle.push(s.timeout ? null : s.t - from); rec.ok.push(!s.timeout);
        per.set(i, rec);
      }
    }
  });
  for (const [i, r] of per) {
    put(`phone.examples.${i}.first_frame_ms`, 'oneshot_ms', 'ms', r.ttff);
    put(`phone.examples.${i}.settle_ms`, 'settle_ms', 'ms', r.settle);
    put(`phone.examples.${i}.settled`, 'check', '', r.ok);
  }
}

module.exports = { PHONE, PHONE_CPU, PHONE_EXAMPLES, phoneOpenUnit, phonePanUnit, phoneLandUnit, phoneExamplesUnit };
