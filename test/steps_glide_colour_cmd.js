// The carried colour's footprints in a glide frame (#2822): the colour plane's value w reaches |w| = 1.8e19 and more in a pulled-back
// strip's far band (e^(z² + 1) at ×1/4), so the footprints dcolorD forms must not need |w|², which float32 overflows, and must
// never be NaN. A glide frame then filters a colouring finer than a pixel as the plane at rest does.
// The pull scene (shapes on planes 1-3 pulled back to z, Everywhere, 700 x 450) with the strokes hidden (__cmwHideStrokes: the carried
// colour alone), a page each at srcView scale 27.5 (x1/4), 110 (x1) and 440 (x4), a glide 0 -> last at a fixed clock (1/60 s a frame),
// the left pane read at the plane z's rest and at the glide's first frame (x 1e-5) and at x 0.1:
// - the first glide frame is the rest picture: a mean absolute change of at most FIRST[scale] of 255 (on 001f57836: 7.5 at x1/4);
// - the colouring's fine detail (mean |Laplacian| of the luminance, hf) in each glide frame is at most HF_K times the rest picture's:
//   a colouring left unfiltered is far finer than the filtered one (on 001f57836: 23.0 at the first frame and 28.9 at x 0.1 against
//   the rest's 9 to 10; in a 1440 x 900 window 26.8 and 30.8 against 10.0, and 11.0 and 9.6 on this suite's code);
// - with the strokes shown (the pulled-back regions' bands and outlines over it), the first glide frame is within STROKES[scale] of the
//   rest picture (on 001f57836: 18.6 at x1/4). The band pass's bend test takes cx_abs, not length(), of images up to 1e38: a
//   length() of them overflows, reads as linear, and draws a band along the far arcs where the rest has none;
// - no black dots in the carried colour (strokes hidden): a footprint that is not finite (a difference of images near float32's top)
//   makes the colour NaN and a black pixel, so the glide frames hold at most DARK of them (the rest and 001f57836: 0; on 7d8cc1c43,
//   which left a non-finite footprint as it was, 442 and 507 at x1/4's first frame and x 0.1; 992 and 1287 in 1440 x 900).
// Controls: the rest picture read twice is the same (0), and at x1/4 the rest's hf is over 5 (the colouring has detail to lose).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { sceneState } = process.mainModule.require(path.join(DIR, '..', 'regress', 'perf', 'scenes.js'));
const LOAD_MAX_MS = 60000, GLIDE_MAX_MS = 480000, CLOCK = 1000 / 60, XS = [0.00001, 0.1];
const SCALES = [27.5, 110, 440], FIRST = { 27.5: 3.5, 110: 1, 440: 0.2 }, STROKES = { 27.5: 10, 110: 1, 440: 0.5 }, HF_K = 1.5, DARK = 30;
const quiet = async () => { await settled({ max: LOAD_MAX_MS }); await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))'); };
await view(700, 450, false, false);
const open = async (s, strokes) => {
  const ns = 'glcol' + Date.now();
  await seed(ns, sceneState('stages3'));
  await go(`http://localhost:${PORT}/test.html?view=steps&ns=${ns}`);
  await settled({ max: LOAD_MAX_MS, until: 'typeof __cmwSteps === "function" && typeof __cmwSet === "function"' });
  await ev(`(() => {
    const raf = window.__rafOrig || requestAnimationFrame.bind(window);
    const pix = () => { const c = document.getElementById('canvasL'); return c.getContext('2d').getImageData(0, 0, c.width, c.height); };
    const lum = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    // the mean |Laplacian| of the luminance
    const hf = (im) => { const w = im.width, h = im.height, d = im.data; let s = 0, n = 0; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = 4 * (y * w + x); s += Math.abs(4 * lum(d, i) - lum(d, i - 4) - lum(d, i + 4) - lum(d, i - 4 * w) - lum(d, i + 4 * w)); n++; } return s / n; };
    const dark = (im) => { let n = 0; for (let i = 0; i < im.data.length; i += 4) if (Math.max(im.data[i], im.data[i + 1], im.data[i + 2]) < 45) n++; return n; };
    const change = (a, b) => { let s = 0; for (let i = 0; i < a.data.length; i += 4) s += Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2])); return s / (a.data.length / 4); };
    const R = window.__gc = { on: false, rest: null, got: {} };
    R.keep = () => { R.rest = pix(); R.rest2 = pix(); R.restHf = hf(R.rest); R.restSame = change(R.rest, R.rest2); return 1; };
    const tick = () => { if (!R.on) return; const x = __cmwSteps().x; for (const w of ${JSON.stringify(XS)}) if (R.got[w] === undefined && x >= w) { const im = pix(); R.got[w] = { x, hf: hf(im), change: change(R.rest, im), dark: dark(im) }; } if (${JSON.stringify(XS)}.every((w) => R.got[w] !== undefined)) R.on = false; else raf(tick); };
    R.start = () => { R.on = true; raf(tick); return 1; };
    return 1;
  })()`);
  await ev(`__cmwSteps({ surf: 'plane', scope: 'all', go: 0, now: true, ahead: { cost: 1 }, clock: ${CLOCK}, half: false }), 1`);
  await settled({ only: true, max: LOAD_MAX_MS, until: '(() => { const s = __cmwSteps(); return !s.ready || s.ready.ready; })()' });
  await ev(`__cmwHideStrokes(${!strokes}), 1`);
  await ev(`__cmwSet('srcView', { cx: 0, cy: 0, s: ${s} }), 1`);
  await quiet();
};
for (const s of SCALES) for (const strokes of [false, true]) {
  const tag = strokes ? `x${s} (strokes shown)` : `x${s}`;
  await open(s, strokes);
  const win = await ev('__cmwSteps().win');
  ok(`${tag}: the left pane is at scale ${s}`, win[2] === s, win);
  await ev('(__gc.keep(), 1)');
  await ev('(__gc.start(), __cmwSteps({ go: __cmwSteps().planes.length - 1 }), 1)');
  const g = await settled({ only: true, panes: false, max: GLIDE_MAX_MS, until: '!window.__gc.on' });
  ok(`${tag}: the frames are read`, g.ok, g);
  await ev('(__cmwSteps({ clock: 0, go: 0, now: true }), 1)');
  const r = await ev('({ restHf: __gc.restHf, restSame: __gc.restSame, got: __gc.got })');
  info[tag] = r;
  ok(`${tag}: control: the rest picture read twice is the same`, r.restSame === 0, r.restSame);
  if (s === 27.5 && !strokes) ok('x1/4: control: the rest picture has detail to lose (hf over 5)', r.restHf > 5, r.restHf);
  const f = r.got[XS[0]];
  const lim = strokes ? STROKES[s] : FIRST[s];
  ok(`${tag}: the first glide frame is the rest picture (change at most ${lim} of 255)`, !!f && f.change <= lim, f);
  for (const x of strokes ? [] : XS) {
    const q = r.got[x];
    ok(`${tag}: the glide frame at x ${x} has at most ${DARK} black pixels (a footprint that is not finite)`, !!q && q.dark <= DARK, q);
    ok(`${tag}: the glide frame at x ${x} has no more fine detail than ${HF_K} times the rest's (hf ${r.restHf && r.restHf.toFixed(1)})`, !!q && q.hf <= HF_K * r.restHf, q);
  }
}
return { pass: fails.length === 0, fails, info };
