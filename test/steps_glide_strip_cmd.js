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
// - the half-resolution frame at dpr 2 (svHalfColour: the regions' bands drawn in the half pane), at x1 and x1/4: a glide frozen
//   past x = 0.5 with the governor forced on (__cmwSteps({ half: true }), the clock FREEZE) draws its bands by the mask (coarse
//   draws at dpr 1, the half pane's: the outlines' over it are at dpr 2) and is the plain one (coarse: false) within DIFF_MEAN and DIFF_PX px over 8; control: with the mask's
//   widening HALF_RED_PX px (__cmwSteps({ coarsePx }), narrower than the band) and each block the mask leaves band-free taken
//   from its fill alone, flat or not (GLR.stSkipTest's noFlat), more than DIFF_PX px differ (the row sees a band the mask leaves
//   out). The flat-fill test alone keeps every band of the union's boundary (its blocks' fill is not flat): the only bands a
//   narrowed mask could lose over flat fill are members' rims inside the union, which the union rule (#3733) draws none of
//   (cf6e2a440, before it, read 8560 px there at x1).
// - the widest band, at dpr 2: the region the glide reaches selected (shapeStroke's widest area casing there, 4.25 px a css
//   px, the mask's widening max(4, w / 4 + 2) px), the pull scene at x4 (its boundaries the most curved in the view): at
//   each place x the frame with the mask is the plain one within DIFF_MEAN and DIFF_PX px over 8; control: with the mask's
//   widening HALF_RED_PX px more than DIFF_PX px differ.
// - a page's first glide (x1, its first step, the one the steps view's jobs prepare at rest), once those jobs end and nothing
//   waits to be warmed (__cmwSteps().invWarm, GLR.inverseColdWaiting false): each of its bands' coarse draws is drawn, none
//   refused for a program not yet linked or without its quarter-size pipeline, at least FIRST_MAKES of them.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const kit = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'wait_kit.js'), 'utf8'))({ settled, ev, sleep, fails });
info.warm = [];   // (each open's wait for the warm-up queue: its ms and the jobs queued when it began)
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { sceneState } = process.mainModule.require(path.join(DIR, '..', 'regress', 'perf', 'scenes.js'));
const LOAD_MAX_MS = 60000, GLIDE_MAX_MS = 480000, CLOCK = 1000 / 60, SCALES = [27.5, 110, 440], XS = [0.15, 0.3, 0.5, 0.7, 0.85];
const DIFF_MEAN = 0.01, DIFF_PX = 20, DIFF_SEEN = 3000, HALF_SCALES = [110, 27.5], HALF_GLIDE_MS = 20, FREEZE = 1e-9, HALF_RED_PX = -8, FIRST_MAKES = 10;
// fn run with GLR.drawInverse spied on: spy (page source, a function of the call's state and its answer) called after each
// call; the page's own drawInverse put back however fn ends -> fn's answer
const spying = async (spy, fn) => {
  await ev(`(() => { const o = window.__drawInverse0 = GLR.drawInverse, f = ${spy};
    GLR.drawInverse = (st) => { const r = o(st); if (st) f(st, r); return r; }; return 1; })()`);
  try { return await fn(); } finally { await ev('GLR.drawInverse = window.__drawInverse0, 1'); }
};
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
  // (the steps view's warm jobs ended: the last of them builds pipelines, which a cold row drops after this)
  await kit.warmed('true', LOAD_MAX_MS, { what: `x${s}: the page's warm-up queue`, log: info.warm });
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
// ---- a page's first glide: its bands' programs drawn at rest, with their quarter-size pipelines ----
{
  await open(SCALES[1]);
  await ev('__cmwSteps({ coarse: true }), 1');
  const w = await kit.warmed('!GLR.inverseColdWaiting', LOAD_MAX_MS, { record: false, log: info.warm });
  ok('first glide: the warm jobs end and no program waits to be warmed', w.ok, w.why || w);
  await ev('window.__first = { make: 0, refused: 0 }, 1');
  const g = await spying("(st, r) => { if (st.coarse === 'make') { __first.make++; if (r !== 'drawn') __first.refused++; } }", async () => {
    await ev('__cmwSteps({ go: 1 }), 1');
    return settled({ only: true, panes: false, max: GLIDE_MAX_MS, until: '!__cmwSteps().moving' });
  });
  const F = info.first = await ev('window.__first');
  ok('first glide: the glide ends', g.ok, g);
  ok(`first glide: its bands' masks are drawn from its first frame on (at least ${FIRST_MAKES} coarse draws, none refused)`, F.make >= FIRST_MAKES && F.refused === 0, F);
}
// ---- the half-resolution frame at dpr 2: its bands by the mask, in the half pane; the widest band ----
{
  // (the window a pixel wider: a ratio alone resizes no pane)
  await send('Emulation.setDeviceMetricsOverride', { width: 701, height: 450, deviceScaleFactor: 2, mobile: false });
  await open(SCALES[2]);
  await ev("__cmwSelect('s2'), 1");
  await park(XS[2], { coarse: false });   // (the page's first frame is a first frame's: not a reference)
  const wide = info['widest x' + SCALES[2]] = {};
  await ev('window.__edgeW = 0, 1');
  const edgeW = "(st) => { const e = st.edge; if (e && st.coarse !== 'make') __edgeW = Math.max(__edgeW, e.width, e.casing ? e.casing.width : 0); }";
  await spying(edgeW, async () => {
    for (const x of XS) {
      await park(x, { coarse: false });
      await ev('__keep()');
      await park(x, { coarse: true });
      const md = await ev('__diff()');
      let nd;
      try { await park(x, { coarse: true, coarsePx: HALF_RED_PX }); nd = await ev('__diff()'); } finally { await ev('__cmwSteps({ coarsePx: null }), 1'); }
      wide[x] = { mask: md, narrow: nd.big };
      ok(`widest band, dpr 2, x${SCALES[2]}, x = ${x}: the frame is the plain one (mean at most ${DIFF_MEAN}, at most ${DIFF_PX} px over 8)`,
        md.mean <= DIFF_MEAN && md.big <= DIFF_PX, md);
    }
  });
  wide.edgeW = await ev('window.__edgeW');
  ok(`widest band, dpr 2: the selected region's band is drawn at its widest casing (${4.25 * 2} device px)`, wide.edgeW >= 4.25 * 2 - 1e-9, wide.edgeW);
  ok(`widest band, dpr 2: control: with the mask's widening ${HALF_RED_PX} px, more than ${DIFF_PX} px over 8 at some place`, Math.max(...XS.map((x) => wide[x].narrow)) > DIFF_PX, wide);
  await ev("__cmwSelect(null), 1");
  // (n more half frames of the frozen glide drawn, with options o set first)
  const frames = async (o, n = 3) => {
    const h0 = await ev('__cmwSteps().half.frames.half');
    await ev(`__cmwSteps(${JSON.stringify(o)}), 1`);
    return settled({ max: LOAD_MAX_MS, until: `__cmwSteps().half.frames.half > ${h0 + n}` });
  };
  for (const s of HALF_SCALES) {
    await open(s);
    await ev(`__cmwSteps({ half: true, clock: 0, go: 0, now: true, coarse: true }); 1`);
    await settled({ max: LOAD_MAX_MS, until: '!__cmwSteps().moving' });
    await ev(`__cmwSteps({ clock: ${HALF_GLIDE_MS} }); __cmwSteps({ go: 1 }); 1`);
    await settled({ only: true, max: GLIDE_MAX_MS, until: '__cmwSteps().x >= 0.5' });
    await ev(`__cmwSteps({ clock: ${FREEZE} }); 1`);
    const r = info['half x' + s] = {};
    await frames({ coarse: false });
    await ev('__keep()');
    // (the coarse draws at half the ratio: the half pane's bands', not the outlines' over it at the full ratio)
    await ev('window.__halfMk = 0, 1');
    await spying("(st) => { if (st.coarse === 'make' && st.dpr === 1) __halfMk++; }", () => frames({ coarse: true }));
    r.draws = await ev('window.__halfMk');
    r.mask = await ev('__diff()');
    try {
      await frames({ coarsePx: HALF_RED_PX });
      r.narrowFlat = await ev('__diff()');
      await ev('GLR.stSkipTest({ noFlat: true }), 1');
      await frames({ coarsePx: HALF_RED_PX });
      r.narrow = await ev('__diff()');
      r.dpr = await ev('devicePixelRatio');
      r.size = await ev('__cmwSteps().half.size');
    } finally { await ev('GLR.stSkipTest(null), __cmwSteps({ coarsePx: null, half: null, clock: 0, go: 0, now: true }); 1'); }
    ok(`half x${s}: control: the frozen glide draws half frames at dpr 2`, r.dpr === 2 && !!r.size, r);
    ok(`half x${s}: the half frames draw the bands by the mask (coarse draws at half the ratio, dpr 1)`, r.draws >= 1, r);
    ok(`half x${s}: the half frame is the plain one (mean at most ${DIFF_MEAN}, at most ${DIFF_PX} px over 8)`, r.mask.mean <= DIFF_MEAN && r.mask.big <= DIFF_PX, r.mask);
    ok(`half x${s}: control: with the mask's widening ${HALF_RED_PX} px and every band-free block its fill alone (noFlat), more `
      + `than ${DIFF_PX} px over 8`, r.narrow.big > DIFF_PX, { narrow: r.narrow, flat: r.narrowFlat });
  }
  await view(700, 450, false, false);
}
return { pass: fails.length === 0, fails, info };
