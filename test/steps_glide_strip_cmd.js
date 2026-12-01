// The pulled-back strip's band in a glide frame is drawn by a half-size mask pass and a full-size pass that walks only the
// pixels the mask's widened band reaches (#2822, #2765: a pull glide frame's GPU time is mostly that band, one full-size inverse
// pass per region). Where the band is not reached the pass outputs the region's fill from the mask, so the band keeps the rest
// picture's sharpness. At a fixed glide clock (1/60 s a frame), the left pane read after each frame of the pull scene's glide
// (shapes on planes 1-3 pulled back to z, Everywhere, 700 x 450) at srcView scale 27.5 (x1/4) and 110 (x1):
// - cold: the band's half-size pipeline is not built yet (a glide after plain ones): the frames are the plain ones, and the page asks
//   for the pipeline (GLR.inverseColdWaiting) and has it built at a quiet moment;
// - warm: every frame of the glide draws the band by the mask (GLR.inverseCoarseDraws grows by at least one a frame), and the
//   frames are the plain ones (__cmwSteps({ coarse: false })) within DIFF_MEAN of the mean absolute change of the pane and
//   DIFF_PX pixels that differ by more than 8 (a pixel of a band the mask's widening just misses);
// Controls: a second plain glide is the first one within the same limits (the read is steady), and a glide with the strokes
// hidden (no outlines, no pulled-back regions) is not: at least DIFF_SEEN pixels differ by more than 8 (the frames are not
// blind to the band).
// The frames at the ends of a glide (x within END_X of 0 or 1) are the glide's start and arrival, #2822's, not read here.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { sceneState } = process.mainModule.require(path.join(DIR, '..', 'regress', 'perf', 'scenes.js'));
const LOAD_MAX_MS = 60000, GLIDE_MAX_MS = 480000, CLOCK = 1000 / 60, SCALES = [27.5, 110];
const END_X = 0.02, DIFF_MEAN = 0.01, DIFF_PX = 20, DIFF_SEEN = 3000;
const worst = (rows) => { const r = rows.filter((x) => !x.miss); return { n: r.length, miss: rows.length - r.length, mean: Math.max(0, ...r.map((x) => x.mean)), big: Math.max(0, ...r.map((x) => x.big)) }; };
const quiet = async () => { await settled({ max: LOAD_MAX_MS }); await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))'); };
// a page of the pull scene at srcView scale s (a page each: the steps view keeps the left pane's view of its first glide)
const open = async (s) => {
  const ns = 'glstrip' + Date.now();
  await seed(ns, sceneState('stages3'));
  await go(`http://localhost:${PORT}/test.html?view=steps&ns=${ns}`);
  await settled({ max: LOAD_MAX_MS, until: 'typeof __cmwSteps === "function" && typeof __cmwSet === "function" && !!window.GLR && typeof GLR.inverseCoarseDraws === "number"' });
  // (the recorder: the pane's canvas after each frame of motion, keyed by the place x: the first glide stores, the next compare)
  await ev(`(() => {
    const raf = window.__rafOrig || requestAnimationFrame.bind(window), R = window.__strip = { on: false, cmp: false, store: {}, rows: [], frames: 0 };
    const grab = () => { const c = document.getElementById('canvasL'); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data; };
    const tick = () => {
      raf(tick);
      if (!R.on) return;
      const q = __cmwSteps();
      if (!q.moving || q.x < ${END_X} || q.x > ${1 - END_X}) return;
      const k = Math.round(q.x * 2000), g = grab();
      R.frames++;
      if (!R.cmp) { R.store[k] = g; return; }
      const o = R.store[k];
      if (!o) { R.rows.push({ k, miss: 1 }); return; }
      let s = 0, big = 0;
      for (let i = 0; i < g.length; i += 4) { const d = Math.max(Math.abs(g[i] - o[i]), Math.abs(g[i + 1] - o[i + 1]), Math.abs(g[i + 2] - o[i + 2])); s += d; if (d > 8) big++; }
      R.rows.push({ k, mean: s / (g.length / 4), big });
    };
    raf(tick);
    return 1;
  })()`);
  await ev(`__cmwSteps({ surf: 'plane', scope: 'all', go: 0, now: true, ahead: { cost: 1 }, clock: ${CLOCK}, half: false, coarse: false }), 1`);
  await settled({ only: true, max: LOAD_MAX_MS, until: '(() => { const s = __cmwSteps(); return !s.ready || s.ready.ready; })()' });
  await ev(`__cmwSet('srcView', { cx: 0, cy: 0, s: ${s} }), 1`);
  await quiet();
};
// a glide 0 -> 1 with the options o, recorded (cmp: against the stored frames) -> { frames, rows, coarse: the coarse draws made }
const glide = async (o, cmp) => {
  await ev(`(() => { __cmwSteps(Object.assign({ go: 0, now: true }, ${JSON.stringify(o)})); __cmwHideStrokes(${!!o.hide}); return 1; })()`);
  await quiet();
  const n0 = await ev('GLR.inverseCoarseDraws');
  await ev(`(() => { const R = window.__strip; R.cmp = ${cmp}; R.rows = []; R.frames = 0; R.on = true; __cmwSteps({ go: 1 }); return 1; })()`);
  const r = await settled({ only: true, panes: false, max: GLIDE_MAX_MS, until: '!__cmwSteps().moving' });
  ok('the glide ends', r.ok, r);
  await ev('window.__strip.on = false, 1');
  await quiet();
  const q = await ev('(() => ({ frames: window.__strip.frames, rows: window.__strip.rows, coarse: GLR.inverseCoarseDraws }))()');
  return { frames: q.frames, rows: q.rows, coarse: q.coarse - n0 };
};
for (const s of SCALES) {
  await open(s);
  const win = await ev('__cmwSteps().win');
  ok(`x${s}: the left pane is at scale ${s}`, win[2] === s, win);
  // (cold: the first glide with the mask after plain ones, the half-size pipeline not built when it starts: the frames before it are
  // the plain ones, and the page has it built at a quiet moment)
  await glide({ coarse: false }, false);   // (the page's first glide has the frames of a first glide: not the reference)
  const base = await glide({ coarse: false }, false);
  const cold = await glide({ coarse: true }, true), cc = worst(cold.rows);
  ok(`x${s}: cold: the frames are the plain ones (mean at most ${DIFF_MEAN}, at most ${DIFF_PX} px over 8)`, cc.mean <= DIFF_MEAN && cc.big <= DIFF_PX && cc.miss === 0, cc);
  const w = await settled({ max: LOAD_MAX_MS, until: '!GLR.inverseColdWaiting' });
  ok(`x${s}: the half-size pipeline is built at a quiet moment`, w.ok, w);
  const again = await glide({ coarse: false }, true), cw = worst(again.rows);
  const coarse = await glide({ coarse: true }, true), ww = worst(coarse.rows);
  const hid = await glide({ coarse: false, hide: true }, true), hw = worst(hid.rows);
  info['x' + s] = { frames: base.frames, cold: cc, again: cw, coarse: ww, coarseDraws: coarse.coarse, hidden: hw };
  ok(`x${s}: frames were read`, base.frames >= 10 && coarse.rows.length >= 10 && ww.miss === 0, { base: base.frames, ww });
  ok(`x${s}: a second plain glide is the first within the limits (the read is steady)`, cw.mean <= DIFF_MEAN && cw.big <= DIFF_PX, cw);
  ok(`x${s}: every frame draws the band by the mask (coarse draws at least the frames)`, coarse.coarse >= coarse.rows.length, { coarse: coarse.coarse, frames: coarse.rows.length });
  ok(`x${s}: the frames are the plain ones (mean at most ${DIFF_MEAN}, at most ${DIFF_PX} px over 8)`, ww.mean <= DIFF_MEAN && ww.big <= DIFF_PX, ww);
  ok(`x${s}: control: a glide with the strokes hidden is not (at least ${DIFF_SEEN} px over 8)`, hw.big >= DIFF_SEEN, hw);
}
return { pass: fails.length === 0, fails, info };
