// The pulled-back strip's band in a glide frame is drawn by a quarter-size mask pass and a full-size pass that walks only the
// pixels the mask's widening reaches (#2822, #2765: a pull glide frame's GPU time is mostly that band, one full-size inverse
// pass per region). Where the band is not reached and the mask's fill is flat the pass outputs the region's fill from the mask,
// so the band keeps the rest picture's sharpness. The pull scene (shapes on planes 1-3 pulled back to z, Everywhere, 700 x 450)
// at srcView scale 27.5 (x1/4), 110 (x1) and 440 (x4), a page each, at a fixed glide clock, the left pane read at places x of the
// glide 0 -> 1 held there (__cmwSteps({ park }): a glide's frame at x, the same every time):
// - cold (GLR.coarseCold: the band's quarter-size pipeline dropped, as before the first glide asks for it): the frame draws the
//   band whole, no coarse draw, the page asks for the pipeline (GLR.inverseColdWaiting, read in the frame's own animation frame)
//   and has it built at a quiet moment (false); that frame is the plain one;
// - warm: each frame draws the band by the mask (GLR.inverseCoarseDraws grows by at least one) and is the plain one
//   (__cmwSteps({ coarse: false })) within DIFF_MEAN of the mean absolute change of the pane and DIFF_PX pixels that differ by more
//   than 8 (a pixel of a band the mask's widening just misses);
// - a glide 0 -> 1 at x1/4: GLR.inverseCoarseDraws grows by at least one in each frame of it between its first and last.
// Controls: the plain frame read again is the same (0 px), and the frame with the strokes hidden (no outlines, no pulled-back
// regions) is not: at least DIFF_SEEN pixels differ by more than 8 (the reads are not blind to the band).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { sceneState } = process.mainModule.require(path.join(DIR, '..', 'regress', 'perf', 'scenes.js'));
const LOAD_MAX_MS = 60000, GLIDE_MAX_MS = 480000, CLOCK = 1000 / 60, SCALES = [27.5, 110, 440], XS = [0.15, 0.3, 0.5, 0.7, 0.85];
const DIFF_MEAN = 0.01, DIFF_PX = 20, DIFF_SEEN = 3000;
const quiet = async () => { await settled({ max: LOAD_MAX_MS }); await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))'); };
await view(700, 450, false, false);
// a page of the pull scene at srcView scale s (a page each: the steps view keeps the left pane's view of its first glide)
const open = async (s) => {
  const ns = 'glstrip' + Date.now();
  await seed(ns, sceneState('stages3'));
  await go(`http://localhost:${PORT}/test.html?view=steps&ns=${ns}`);
  await settled({ max: LOAD_MAX_MS, until: 'typeof __cmwSteps === "function" && typeof __cmwSet === "function" && !!window.GLR && typeof GLR.inverseCoarseDraws === "number"' });
  await ev(`(() => {
    const grab = () => { const c = document.getElementById('canvasL'); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data; };
    window.__shot = null;
    window.__keep = () => { window.__shot = grab(); return 1; };
    window.__diff = () => { const a = window.__shot, b = grab(); let s = 0, big = 0; for (let i = 0; i < a.length; i += 4) { const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])); s += d; if (d > 8) big++; } return { mean: s / (a.length / 4), big }; };
    const R = window.__rec = { on: false, inc: [], last: 0 };
    const raf = window.__rafOrig || requestAnimationFrame.bind(window);
    const tick = () => { raf(tick); if (!R.on || !__cmwSteps().moving) return; const c = GLR.inverseCoarseDraws; R.inc.push(c - R.last); R.last = c; };
    raf(tick);
    return 1;
  })()`);
  await ev(`__cmwSteps({ surf: 'plane', scope: 'all', go: 0, now: true, ahead: { cost: 1 }, clock: ${CLOCK}, half: false, coarse: false }), 1`);
  await settled({ only: true, max: LOAD_MAX_MS, until: '(() => { const s = __cmwSteps(); return !s.ready || s.ready.ready; })()' });
  await ev(`__cmwSet('srcView', { cx: 0, cy: 0, s: ${s} }), 1`);
  await quiet();
};
// the glide's frame at x with the options o -> the coarse draws it made, and the mask's pipeline asked for (read in the frame's own animation frame)
const park = async (x, o, frames = 2) => {
  await ev(`(() => { __cmwSteps(Object.assign({ go: 0, now: true }, ${JSON.stringify(o)})); __cmwHideStrokes(${!!o.hide}); return 1; })()`);
  await quiet();
  const r = await ev(`(() => { const n0 = GLR.inverseCoarseDraws; __cmwSteps({ park: ${x} }); return new Promise((res) => { let n = ${frames}; const f = () => (--n > 0 ? requestAnimationFrame(f) : res({ draws: GLR.inverseCoarseDraws - n0, cold: GLR.inverseColdWaiting })); requestAnimationFrame(f); }); })()`);
  await quiet();
  return r;
};
for (const s of SCALES) {
  await open(s);
  const win = await ev('__cmwSteps().win');
  ok(`x${s}: the left pane is at scale ${s}`, win[2] === s, win);
  await park(XS[2], { coarse: false });   // (the page's first frame is a first frame's: not a reference)
  // (cold: the pipeline dropped, the frame asks for it)
  await ev('GLR.coarseCold(), 1');
  const plain0 = await park(XS[1], { coarse: false });
  await ev('__keep()');
  const cold = await park(XS[1], { coarse: true }, 1), cd = await ev('__diff()');
  info['x' + s] = { cold, coldDiff: cd };
  ok(`x${s}: cold: the frame draws the band whole (no coarse draw) and the page asks for the half-size pipeline`, cold.draws === 0 && cold.cold === true, cold);
  ok(`x${s}: cold: the frame is the plain one (mean at most ${DIFF_MEAN}, at most ${DIFF_PX} px over 8)`, cd.mean <= DIFF_MEAN && cd.big <= DIFF_PX, cd);
  const w = await settled({ max: LOAD_MAX_MS, until: '!GLR.inverseColdWaiting' });
  ok(`x${s}: the half-size pipeline is built at a quiet moment`, w.ok, w);
  for (const x of XS) {
    await park(x, { coarse: false });
    await ev('__keep()');
    const again = await park(x, { coarse: false }), ad = await ev('__diff()');
    const m = await park(x, { coarse: true }), md = await ev('__diff()');
    const hid = await park(x, { coarse: false, hide: true }), hd = await ev('__diff()');
    info['x' + s][x] = { draws: m.draws, mask: md, hidden: hd.big };
    ok(`x${s}, x = ${x}: the plain frame read again is the same`, ad.big === 0 && ad.mean === 0, ad);
    ok(`x${s}, x = ${x}: the frame draws the band by the mask (at least one coarse draw)`, m.draws >= 1, m);
    ok(`x${s}, x = ${x}: the frame is the plain one (mean at most ${DIFF_MEAN}, at most ${DIFF_PX} px over 8)`, md.mean <= DIFF_MEAN && md.big <= DIFF_PX, md);
    ok(`x${s}, x = ${x}: control: the frame with the strokes hidden is not (at least ${DIFF_SEEN} px over 8)`, hd.big >= DIFF_SEEN, hd);
  }
  if (s === SCALES[0]) {
    // (a glide: each of its frames draws the band by the mask)
    await ev('(() => { __cmwSteps({ go: 0, now: true, coarse: true }); __cmwHideStrokes(false); return 1; })()');
    await quiet();
    await ev('(() => { const R = window.__rec; R.inc = []; R.last = GLR.inverseCoarseDraws; R.on = true; __cmwSteps({ go: 1 }); return 1; })()');
    const g = await settled({ only: true, panes: false, max: GLIDE_MAX_MS, until: '!__cmwSteps().moving' });
    ok('the glide ends', g.ok, g);
    await ev('window.__rec.on = false, 1');
    const inc = (await ev('window.__rec.inc')).slice(1, -1);   // (the glide's first and last frames are the rests')
    info.glide = { frames: inc.length, min: Math.min(...inc) };
    ok('a glide: at least 10 frames, each draws the band by the mask (at least one coarse draw in each)', inc.length >= 10 && Math.min(...inc) >= 1, inc);
  }
}
return { pass: fails.length === 0, fails, info };
