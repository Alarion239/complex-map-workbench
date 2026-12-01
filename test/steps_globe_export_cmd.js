// The steps view's Sphere surface exported, and the export dialog's caption field:
// - the globe's export at 300 dpi (the pane drawn off screen at 300/96 px per CSS px) is exact: H (Im z > 0) on the z-globe
//   at plane 0, and z^i(H), the annulus e^-π < |w| < 1, on the w-globe at plane 1 of [z^i, z^2]. Each sample is a CSS pixel
//   centre of the pane, its point picked by the pane's own pick (__cmwSphereWL); it is fill where the export differs from the
//   export with the shape hidden (the neutral globe: its tint, shading and rims, and the reference disc REF), and the truth
//   says which samples are inside.
//   Samples within 4 px of the rims and the globe's point labels are left out (globe_fill_kit's sampleCheck);
// - at dpr 2, on fresh pages of examples 1 and 4: the first switch to the Sphere surface, and then the export of the shown
//   plane's globe (the steps figure), each with no main-thread task over LONG_TASK_MS; the export completes, the pane is the
//   globe, and no shape on it is drawn forward;
// - the export dialog's caption field, focused from the keyboard, has a focus ring that no scroller cuts, drawn inside its box;
// - no console errors.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, results }.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], R = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { sampleCheck, fillSrc, ANNULUS } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'globe_fill_kit.js'), 'utf8'));
const FIG_DPI = 300, CSS_DPI = 96;
// the fewest inside and outside samples an export check needs
const MIN_SAMPLES = 400;
// the longest main-thread task allowed while the globe is exported or first shown, in ms
const LONG_TASK_MS = 50;
const base = { pattern: 'solid', alpha: 1, lines: false, unit: false };
const H = { id: 's1', kind: 'halfplane', a: [0, 0], b: [1, 0] };
// the neutral reference's region: with s1 hidden, Inside regions colours only this small disc at z = 3 - 3i and leaves the rest
// of the globe neutral (with no region at all it colours the whole globe). Its image is outside the truth at both planes (the
// lower half-plane, and under z^i a point of |w| > 1), and its colour is in both exports, so it reads as no fill
const REF = { id: 's2', kind: 'disc', c: [3, -3], r: 0.05 };
const ZI = { type: 'powa', params: { alpha: 'i', cut: 180, k: 0 }, on: true };
const POW2 = { type: 'pown', params: { n: 2 }, on: true };
// the page's own idle: the glide finished, the globe's links built and its jobs done
const wait = () => settled({ max: 60000, until: '__cmwSvFixed() && !__cmwSteps().moving && GLR.pendingLinks === 0 && !__cmwSphere().running && !__cmwSphere().jobs.length' });
await view(1440, 900, false);

// ---- the globe's export at 300 dpi against the truth
const eyeS1 = JSON.stringify('#shapeList .shape[data-id="s1"] .eye');
// the export at FIG_DPI of X's pane into the page's window[key] -> its [width, height] in px
const exportInto = (key) => ev(`await (async () => {
  const r = document.getElementById('canvasL').getBoundingClientRect();
  const img = new Image(); img.src = __cmwRenderOff('L', r.width, r.height, ${FIG_DPI} / ${CSS_DPI}); await img.decode();
  const g = document.createElement('canvas'); g.width = img.width; g.height = img.height; const x = g.getContext('2d'); x.drawImage(img, 0, 0);
  window.${key} = x.getImageData(0, 0, g.width, g.height).data;
  return [g.width, g.height];
})()`, 120000);
R.exp = {};
for (const [at, cam, truth] of [[0, { pitch: 0.6, yaw: -1.0 }, '(w) => (w[1] > 0 ? 1 : -1)'], [1, { pitch: -0.35, yaw: -0.9 }, ANNULUS]]) {
  await load('sgx' + at + Date.now(), Object.assign({ shapes: [H, REF], steps: [ZI, POW2], srcView: { cx: 0, cy: 1, s: 60 } }, base));
  // (the region's outline left out: drawn in both frames, over the rim)
  await ev(`__cmwHideStrokes(true); __cmwSteps({ go: ${at}, now: true, surf: "sphere", scope: "in", T: 0 }); 1`); await wait();
  await ev(`__cmwCam("L", ${JSON.stringify(cam)}); 1`); await wait();
  // (the frames the kit's sampleCheck reads: D1 as exported, Db with the shape hidden)
  const size = await exportInto('__p3D1');
  await ev(`document.querySelector(${eyeS1}).click(); 1`); await wait();
  await exportInto('__p3Db');
  await ev(`document.querySelector(${eyeS1}).click(); 1`); await wait();
  // (a point beyond |w| = 1e4 is neither class: the pole's cap, where the pick's float error is larger than the truth's margin)
  const cls = `(w) => (Math.hypot(w[0], w[1]) > 1e4 ? 0 : (${truth})(w))`;
  const s = await sampleCheck('L', cls, 2, fillSrc('over'), { d: `${FIG_DPI} / ${CSS_DPI}`, GW: String(size[0]) });
  const paneW = await ev("document.getElementById('canvasL').getBoundingClientRect().width");
  R.exp[at] = Object.assign({ EW: size[0], EH: size[1], dpiOk: Math.abs(size[0] / paneW - FIG_DPI / CSS_DPI) < 0.01 }, s);
  const o = R.exp[at];
  ok(`the globe's export at ${FIG_DPI} dpi, plane ${at}: exact fill (${at ? 'the annulus z^i(H)' : 'H'})`, o.dpiOk && o.inN >= MIN_SAMPLES && o.outN >= MIN_SAMPLES && o.inBad === 0 && o.outBad === 0, o);
}

// ---- the main thread at dpr 2: the first switch to the Sphere surface, then the export of its globe (examples 1 and 4, three fresh pages)
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false });
R.switch = []; R.export = [];
// the main thread's long tasks from LONG_ON until LONG_TAKE, which takes the observer's queue and stops it -> their durations, ms
const LONG_ON = `window.__lt = []; window.__ltObs = new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)); }); window.__ltObs.observe({ type: 'longtask' }); 1`;
const LONG_TAKE = '(() => { window.__ltObs.takeRecords().forEach((e) => window.__lt.push(Math.round(e.duration))); window.__ltObs.disconnect(); return window.__lt; })()';
for (const ex of [1, 4, 1]) {
  await go(`http://localhost:${PORT}/test.html?ns=sgxl${ex}${Date.now()}&view=steps`);
  await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && __cmwSteps().ready.ready' });
  await ev(`__cmwExample(${ex}); 1`);
  await settled({ max: 60000, until: '__cmwSteps().ready.ready && !__cmwSteps().moving && !!(window.MathJax && MathJax.startup && MathJax.startup.document) && __cmwFig.XD.ready()' });
  // (the switch's tasks until the globe is built and idle)
  await ev(LONG_ON);
  await ev("__cmwSteps({ surf: 'sphere' }); 1"); await wait();
  R.switch.push({ ex, long: await ev(LONG_TAKE), surf: await ev('__cmwSteps().surf') });
  await ev(LONG_ON);
  const e = await ev(`await (async () => {
    const t0 = performance.now(); const f = await __cmwFig.build({ svPic: 'plane' }); const t1 = performance.now();
    const p = __cmwPaths().filter((q) => q.role === 'L');
    return { ex: ${ex}, ms: Math.round(t1 - t0), ok: !!(f && f.svg && f.svg.length > 1000), view: f && f.view, globe: p.some((q) => q.viewKind === 'globe'), paths: p.map((q) => q.viewKind + ':' + q.path) };
  })()`, 120000);
  R.export.push(Object.assign(e, { long: await ev(LONG_TAKE) }));
}
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
ok(`the first switch to the Sphere surface at dpr 2: no main-thread task over ${LONG_TASK_MS} ms`, R.switch.every((r) => r.surf === 'sphere' && r.long.every((d) => d <= LONG_TASK_MS)), R.switch);
ok(`the globe's export at dpr 2: completes, no shape drawn forward, no main-thread task over ${LONG_TASK_MS} ms`, R.export.every((r) => r.ok && r.globe && r.paths.every((q) => !/:forward$/.test(q)) && r.long.every((d) => d <= LONG_TASK_MS)), R.export);

// ---- the export dialog's caption field: its focus ring is inside the box
// (how far a focused element's ring lies outside the boxes that clip it, px)
const RING = `(el) => { el.focus({ focusVisible: true }); const cs = getComputedStyle(el); if (cs.outlineStyle === 'none') return { none: true }; const off = parseFloat(cs.outlineOffset) || 0, w = parseFloat(cs.outlineWidth) || 0; const r = el.getBoundingClientRect(), g = off + w; const ring = { l: r.left - g, t: r.top - g, r: r.right + g, b: r.bottom + g }; let clip = { l: 0, t: 0, r: innerWidth, b: innerHeight }; for (let a = el.parentElement; a; a = a.parentElement) { const s = getComputedStyle(a), bx = /(hidden|auto|scroll|clip)/.test(s.overflowX), by = /(hidden|auto|scroll|clip)/.test(s.overflowY); if (!bx && !by) continue; const c = a.getBoundingClientRect(); if (bx) { clip.l = Math.max(clip.l, c.left); clip.r = Math.min(clip.r, c.right); } if (by) { clip.t = Math.max(clip.t, c.top); clip.b = Math.min(clip.b, c.bottom); } } return { off, w, cut: +Math.max(0, clip.l - ring.l, clip.t - ring.t, ring.r - clip.r, ring.b - clip.b).toFixed(1) }; }`;
await view(1024, 800, false);
await go(`http://localhost:${PORT}/test.html?ns=sgxc${Date.now()}&view=steps`);
await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && __cmwSteps().ready.ready' });
await ev('__cmwExample(8); 1'); await settled({ max: 60000, until: '__cmwSteps().ready.ready && !__cmwSteps().moving' });
await key('e', 2);
await settled({ max: 60000, until: '(() => { const d = __cmwFig.dialog(); return !!(d && d.fig && !d.building) && !!document.querySelector(".xf-cap"); })()' });
await key('Tab');
R.cap = await ev(`(() => { const e = document.querySelector('.xf-cap'); return e ? (${RING})(e) : null; })()`);
ok('1024: the export caption has a ring that no scroller cuts, drawn inside the box', !!R.cap && !R.cap.none && R.cap.cut === 0 && R.cap.off < 0, R.cap);
await key('Escape');

R.logs = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource|favicon/.test(x.m || '')).slice(0, 6);
ok('no console errors', R.logs.length === 0, R.logs);
return { pass: fails.length === 0, fails, results: R };
