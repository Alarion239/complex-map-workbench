// The steps view's hand-over at a glide's end (#3273): a glide drawn by the carried meshes (svRenderMoving) stops on a
// plane whose frame at rest the exact pass draws, and no frame of the hand-over may change the picture at once
// (svHandOver fades the last carried frame into the plane's). Each scene glides onto its plane, the left pane read after
// every frame from the glide's last stretch to the frames at rest:
// - fixed: the glide's clock fixed (__cmwSteps({ clock }): the same frames on any machine), at the scene's own scale and
//   zoomed out and in (ZOOMS, factors of it);
// - slowed: the wall clock with the CPU slowed SLOW times (CDP Emulation.setCPUThrottlingRate), at the scene's own scale:
//   a glide whose last frame lies far from the plane, as on a slow renderer.
// For each:
// - controls: the glide's last frame off the plane is the carried meshes' (path 'mesh'), and it differs from the frame
//   at rest by WHOLE_MAX levels or more somewhere (the hand-over has a change to spread);
// - the spread: the first frame on the plane shows the last one off it (no pixel more than 1 level apart), and each frame
//   on the plane moves a pixel by at most HAND_STEP of the whole change's largest, plus a level of rounding;
// - the bar, on the fixed clock: two consecutive frames from the last one off the plane on differ by STEP_LEVELS or more
//   (of 255, the largest of r, g and b) on at most STEP_SHARE of the pane's pixels. A slowed glide's last frame lies
//   anywhere on its way, so its change to the plane is the glide's own step as well as the hand-over's, and is not held
//   to the bar;
// - the fade ran (__cmwSteps().hand: its first weight 1, each next at most HAND_STEP below the one before) and is over:
//   the last STILL_END frames read change no pixel, and a frame drawn afresh then is the same picture, every pixel.
// - at rest's edge: the ζ phone scene's fixed-clock glide timed (SETTLE_CLOCK) so that its last frame off the plane lies
//   within SV_REST_U of it, short of it: the fade starts on that frame, which the carried meshes draw, and the rows above
//   hold (control: where that frame lies).
// And the Stack taking the pane mid-fade ends the fade at its next frame (Γ at the desk); an export drawn mid-fade
// (renderOff) leaves the fade to the screen's frames, which go on to its end.
// Scenes:
// - Γ alone, Everywhere, opacity 85 %, the glide forced onto the carried meshes (__cmwForceForward(['__svGlide'])),
//   plane 0 -> 1, at a desk's 1200 x 800 and a phone's 390 x 844;
// - z + 0.3 -> 1/z -> e^z -> ζ, Everywhere, opacity 85 % (ζ has no inverse plan: its glide draws the carried meshes),
//   plane 3 -> 4, at both sizes.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const K = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'steps_chain_kit.js'), 'utf8'))({ ev, go, view, settled, PORT });
const { SCRIPT } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'pixel_diff.js'), 'utf8'));
const STEP_LEVELS = 8, STEP_SHARE = 0.01;
// the least largest change between the carried picture and the plane's at rest for a scene to test the hand-over
const WHOLE_MAX = 32;
// the most the fade's weight falls in a frame (svHandOver's SV_HAND_STEP), with float slack
const HAND_STEP = 1 / 16 + 1e-9;
// ms of glide time a frame (60 frames a second), and the CPU's slowing for the wall-clock glides
const CLOCK = 1000 / 60, SLOW = 4;
// the scales of the fixed-clock glides, as factors of the scene's
const ZOOMS = [0.25, 1, 4];
// the frames read on the plane, and the last of them, which change no pixel
const AFTER = 40, STILL_END = 10;
// the glide's 900 ms (a plane at the normal speed) over 54 frames, less 3 ms: its last frame off the plane lies about
// 1.5e-7 short of it (the ease's cubic end), within SV_REST_U (3e-7)
const SETTLE_CLOCK = (900 - 3) / 54, SV_REST_U = 3e-7;
const GAMMA = [{ type: 'gamma', params: {}, on: true }];
const ZETA = [{ type: 'add', params: { c: '0.3' }, on: true }, { type: 'recip', params: {}, on: true }, { type: 'exp', params: {}, on: true }, { type: 'zeta', params: {}, on: true }];
const SCENES = [
  { tag: 'gamma desk', steps: GAMMA, srcView: { cx: -0.5, cy: 0, s: 90 }, from: 0, to: 1, w: 1200, h: 800, mobile: false },
  { tag: 'gamma phone', steps: GAMMA, srcView: { cx: -0.5, cy: 0, s: 90 }, from: 0, to: 1, w: 390, h: 844, mobile: true },
  { tag: 'zeta desk', steps: ZETA, srcView: { cx: 0, cy: 0, s: 60 }, from: 3, to: 4, w: 1200, h: 800, mobile: false },
  { tag: 'zeta phone', steps: ZETA, srcView: { cx: 0, cy: 0, s: 60 }, from: 3, to: 4, w: 390, h: 844, mobile: true },
];
// the page side, window.__ho: after each animation frame, the left pane's pixels against the frame before (pixel_diff.js's
// pixelDiff with tol STEP_LEVELS - 1: frac, the share STEP_LEVELS or more apart; max; mean) with the place x and the
// glide's record (path, u). arrive: the first frame on plane `to`; it reads AFTER frames more, then the last frame off the
// plane against the last one read (whole: the hand-over's whole change), and keeps that last one (last)
const CAP = (to) => `(() => {
  const H = window.__ho = { fr: [], prev: null, off: null, arrive: -1, on: true };
  H.diff = (a, b, c) => { const r = __pxDiff(a, b, { W: c.width, H: c.height, tol: ${STEP_LEVELS - 1} }); return { frac: +r.frac.toFixed(4), max: r.max, mean: +r.mean.toFixed(2) }; };
  H.px = () => { const c = document.getElementById('canvasL'); return { c, d: c.getContext('2d').getImageData(0, 0, c.width, c.height).data }; };
  const grab = () => {
    const { c, d } = H.px(), s = __cmwSteps(), g = s.glide;
    const f = Object.assign({ x: s.x, path: g ? g.path : null, u: g ? g.u : null }, H.prev && H.prev.length === d.length ? H.diff(d, H.prev, c) : null);
    H.fr.push(f); H.prev = d;
    if (s.x !== ${to}) { H.off = d; return; }
    if (H.arrive < 0) H.arrive = H.fr.length - 1;
    if (H.fr.length - 1 - H.arrive < ${AFTER}) return;
    H.whole = H.off && H.off.length === d.length ? H.diff(d, H.off, c) : null; H.last = d; H.on = false;
  };
  // (read after the frame's callbacks, the app's draw among them)
  const tick = () => { if (!H.on) return; requestAnimationFrame(tick); setTimeout(() => { if (!H.on) return; try { grab(); } catch (e) { H.err = String(e); H.on = false; } }, 0); };
  requestAnimationFrame(tick);
  return 1;
})()`;
// a frame drawn afresh against the last one read (the fade over: the plane's frame at rest), every pixel
const AFRESH = `(() => { const H = window.__ho, { c, d } = H.px(); return H.last && H.last.length === d.length ? H.diff(d, H.last, c) : null; })()`;
const READY = '(() => { const s = __cmwSteps(); return !s.moving && (!s.ready || s.ready.ready); })()';
// one glide from sc.from to sc.to read frame by frame (clock: ms a frame, 0 the wall clock; rate: the CPU's slowing), checked
async function glide(sc, tag, clock, rate) {
  await ev(`__cmwSteps({ go: ${sc.from}, now: true }); 1`); await settled({ max: 120000, until: READY });
  await ev(SCRIPT);
  await send('Emulation.setCPUThrottlingRate', { rate });
  let H;
  try {
    await ev(`__cmwSteps({ clock: ${clock}, go: ${sc.to} }); ${CAP(sc.to)}`);
    await settled({ max: 300000, until: '!window.__ho.on', panes: false });
    H = await ev('(() => { const H = window.__ho; return { fr: H.fr, arrive: H.arrive, whole: H.whole || null, err: H.err || null }; })()');
  } finally { await send('Emulation.setCPUThrottlingRate', { rate: 1 }); await ev('__cmwSteps({ clock: 0 }); 1'); }
  await settled({ max: 120000, until: READY });
  const hand = await ev('__cmwSteps().hand');
  // (a frame drawn afresh at rest: fixPx's default set again asks for one and changes nothing)
  await ev(`__cmwSteps({ fixPx: null }); 1`);
  await settled({ max: 60000, until: READY });
  const afresh = await ev(AFRESH);
  const k = H.arrive, last = H.fr[k - 1];
  // (the pairs from the last frame off the plane on: each frame on it against the one before)
  const on = H.fr.slice(k, k + AFTER + 1).filter((f) => f.frac != null);
  const worst = on.reduce((m, f) => (m && (m.frac > f.frac || (m.frac === f.frac && m.max >= f.max)) ? m : f), null);
  const steps = hand.slice(1).map((a, i) => hand[i] - a);
  info[tag] = { win: await ev('__cmwSteps().win'), arrive: k, err: H.err, last: last && { x: +last.x.toFixed(6), path: last.path }, whole: H.whole, worst, afresh, hand: { n: hand.length, first: hand[0], maxStep: Math.max(0, ...steps) } };
  ok(`${tag}: the glide's last frame off the plane is drawn by the carried meshes`, k > 0 && !!last && last.path === 'mesh' && last.x < sc.to, last);
  ok(`${tag}: the carried picture differs from the plane's at rest by ${WHOLE_MAX} levels or more somewhere (the hand-over has a change to spread)`, !!H.whole && H.whole.max >= WHOLE_MAX, H.whole);
  ok(`${tag}: the first frame on the plane shows the last one off it`, on.length > 0 && on[0].max <= 1, on[0]);
  const stepMax = H.whole ? Math.ceil(H.whole.max * HAND_STEP) + 1 : 0, big = on.filter((f) => f.max > stepMax);
  ok(`${tag}: each frame on the plane moves a pixel by at most 1/16 of the whole change's largest, ${stepMax} levels`, !!H.whole && big.length === 0, big.slice(0, 3));
  if (clock) ok(`${tag}: from the last frame off the plane on, no frame changes more than ${STEP_SHARE * 100} % of the pixels by ${STEP_LEVELS} levels or more`, !!worst && worst.frac <= STEP_SHARE, worst);
  ok(`${tag}: the fade ran, from the carried frame at weight 1 down by at most 1/16 a frame`, hand.length > 0 && hand[0] === 1 && steps.every((d) => d >= 0 && d <= HAND_STEP), info[tag].hand);
  ok(`${tag}: the picture on the plane is still by its last ${STILL_END} frames read`, on.length >= STILL_END && on.slice(-STILL_END).every((f) => f.max === 0), on.slice(-STILL_END));
  ok(`${tag}: a frame drawn afresh at rest then is the same picture, every pixel (the fade is over)`, !!afresh && afresh.max === 0, afresh);
  return last;
}
for (const sc of SCENES) {
  await K.openChain({ ns: 'svho' + Date.now(), steps: sc.steps, shapes: [], srcView: sc.srcView, w: sc.w, h: sc.h, mobile: sc.mobile, max: 60000 });
  await ev(`__cmwSet('alpha', 0.85); __cmwForceForward(['__svGlide']); __cmwSteps({ scope: 'all', go: ${sc.from}, now: true }); 1`);
  await settled({ max: 120000, until: READY });
  for (const z of ZOOMS) {
    // (the camera set on plane z, which every plane's view follows from there)
    await ev(`__cmwSteps({ go: 0, now: true }); __cmwSet('srcView', ${JSON.stringify(Object.assign({}, sc.srcView, { s: sc.srcView.s * z }))}); __cmwSteps({ go: ${sc.from}, now: true }); 1`);
    await settled({ max: 120000, until: READY });
    // (a first glide there and back, so the frames read are drawn with the programs linked and the meshes built)
    await ev(`__cmwSteps({ go: ${sc.to} }); 1`); await settled({ max: 120000, until: READY });
    await glide(sc, `${sc.tag} x${z}, fixed clock`, CLOCK, 1);
    if (z === 1) await glide(sc, `${sc.tag} x${z}, wall clock, CPU slowed ${SLOW} times`, 0, SLOW);
    if (z === 1 && sc.tag === 'zeta phone') {
      const last = await glide(sc, `${sc.tag} x${z}, its last glide frame within SV_REST_U of the plane`, SETTLE_CLOCK, 1);
      const d = last ? sc.to - last.x : null;
      ok(`${sc.tag}: control: that glide's last frame off the plane lies within SV_REST_U of it, short of it`,
        d != null && d > 0 && d <= SV_REST_U, d);
    }
  }
}
// The Stack taking the pane mid-fade ends the fade: Γ at the desk, a fixed-clock glide 0 -> 1, the surface switched to the
// Stack once the fade has drawn a frame; the pane is no longer fading after at most one more draw of it
{
  const sc = SCENES[0];
  await K.openChain({ ns: 'svhs' + Date.now(), steps: sc.steps, shapes: [], srcView: sc.srcView, w: sc.w, h: sc.h, mobile: sc.mobile, max: 60000 });
  await ev(`__cmwSet('alpha', 0.85); __cmwForceForward(['__svGlide']); __cmwSteps({ scope: 'all', go: ${sc.from}, now: true }); 1`);
  await settled({ max: 120000, until: READY });
  await ev(`__cmwSteps({ go: ${sc.to} }); 1`); await settled({ max: 120000, until: READY });
  await ev(`__cmwSteps({ go: ${sc.from}, now: true }); 1`); await settled({ max: 120000, until: READY });
  await ev(`__cmwSteps({ clock: ${CLOCK}, go: ${sc.to} }); 1`);
  const mid = await settled({ max: 120000, only: true, until: `__cmwSteps().x === ${sc.to} && __cmwPaneStatus('L').fading && __cmwSteps().hand.length >= 2` });
  const n0 = await ev(`(() => { const n = __cmwSteps().hand.length; __cmwSteps({ surf: 'stack' }); return n; })()`);
  const end = await settled({ max: 5000, only: true, until: `!__cmwPaneStatus('L').fading` });
  const n1 = await ev('(__cmwSteps({ clock: 0 }), __cmwSteps().hand.length)');
  info.stack = { mid: mid.ok, ended: end.ok, ms: end.ms, drawn: n1 - n0, surf: await ev('__cmwSteps().surf') };
  ok('the Stack taking the pane mid-fade ends the fade, with no fade frame drawn over it', mid.ok && end.ok && n1 - n0 <= 0 && info.stack.surf === 'stack', info.stack);
}
// An export drawn mid-fade keeps the fade: Γ at the desk, a fixed-clock glide 0 -> 1, a figure export
// (__cmwRenderOff, renderOff) drawn once the fade has drawn a frame; the screen's next frames still carry the fade, each
// weight at most HAND_STEP below the one before, down to the fade's end
{
  const sc = SCENES[0];
  await K.openChain({ ns: 'svhe' + Date.now(), steps: sc.steps, shapes: [], srcView: sc.srcView, w: sc.w, h: sc.h, mobile: sc.mobile, max: 60000 });
  await ev(`__cmwSet('alpha', 0.85); __cmwForceForward(['__svGlide']); __cmwSteps({ scope: 'all', go: ${sc.from}, now: true }); 1`);
  await settled({ max: 120000, until: READY });
  await ev(`__cmwSteps({ go: ${sc.to} }); 1`); await settled({ max: 120000, until: READY });
  await ev(`__cmwSteps({ go: ${sc.from}, now: true }); 1`); await settled({ max: 120000, until: READY });
  await ev(`__cmwSteps({ clock: ${CLOCK}, go: ${sc.to} }); 1`);
  const mid = await settled({ max: 120000, only: true, until: `__cmwSteps().x === ${sc.to} && __cmwPaneStatus('L').fading && __cmwSteps().hand.length >= 2` });
  const n0 = await ev(`(() => { const n = __cmwSteps().hand.length; __cmwRenderOff('L', 400, 300, 1); return n; })()`);
  const kept = await ev(`__cmwPaneStatus('L').fading`);
  const end = await settled({ max: 20000, only: true, until: `!__cmwPaneStatus('L').fading` });
  const hand = await ev('(__cmwSteps({ clock: 0 }), __cmwSteps().hand)');
  const fall = hand.slice(1).map((a, i) => hand[i] - a);
  info.export = { mid: mid.ok, ended: end.ok, n0, kept, n: hand.length, last: hand[hand.length - 1], fallMax: Math.max(0, ...fall) };
  ok('an export drawn mid-fade keeps the fade: the screen goes on fading, each weight at most HAND_STEP below the one before, to the fade\'s end', mid.ok && end.ok && kept && hand.length > n0 + 1 && fall.every((d) => d >= 0 && d <= HAND_STEP) && hand[hand.length - 1] <= HAND_STEP, info.export);
}
// The plane's picture under the fade is drawn once and kept (svHandPlane, #3641): Γ at the desk, fixed-clock glides 0 -> 1,
// each fade frame read with the GL frames begun in it (GLR.begin counted, read after the frame's callbacks), the colour
// plots' warm-up's apart (svWarmPlots: a GL frame begun, then GLR.warmColorPlot; it warms a plot, it draws no plane):
// - no GL frame is begun in any fade frame after the first, a warm-up's included (the idle warm-ups wait for the fade's
//   end, svWarmWhenIdle), nor, other than a warm-up's, in the AFTER_END_MS after the fade's end, with the steps view's
//   background jobs held and the preimage grids off (__cmwSteps({ holdJobs, preGrids }): nothing else asks for the
//   pane meanwhile);
// - a landing mid-fade (the app's GLR.onReady, called as a link that lands calls it, once the fade has drawn LAND_AT
//   frames) has the next fade frame draw the plane afresh (a GL frame begun in it), and in that fade, whose preimage
//   grids made ahead ask for the pane as they land (svPreAhead), no other fade frame begins one: those asks wait for the
//   fade's end;
// - a draw that throws mid-fade (GLR.begin made to throw once, then a landing, GLR.onReady, so that the next fade frame
//   draws the plane) leaves the fade's state set, and the colour plots' warm-up (GLR.warmColorPlot called) still runs
//   within SV_HAND_STALL_MS (+ STALL_SLACK_MS) of the throw, the fade still set then (the glide's start's own warm-up made
//   first, so that the end's is to make): the idle work waits for a fade (svHandFading) only while it draws frames;
// - a fade begun after a long gap, its first frame STILL_MS after the glide's last (the landing frame put off, the page
//   idle, as in a hidden tab), which throws: the colour plots' warm-up still runs within STILL_BOUND_MS of the throw (the
//   hold's ceiling, SV_HAND_HOLD_MAX_MS, and the warm-ups' poll), the fade still set then;
// - a fade that is slow but draws frames holds that warm-up until its end, each on a page just opened: a fade of many
//   frames (the clock set to SLOW_CLOCK ms a frame at the fade's first frame: about 400 frames, well past 2 s) and one of
//   slow frames (each animation frame from the glide's start on put off SLOW_GAP_MS, the page idle meanwhile, as behind
//   a slow renderer, the glide's clock SLOW_GLIDE_CLOCK ms a frame: its frames more than SV_HAND_STALL_MS apart); the
//   warm-up runs once the pane is no longer fading, within HOLD_AFTER_MS of the fade's end as read (control: the fade
//   lasted past 2 s, or its frames came more than SV_HAND_STALL_MS apart);
// - the window resized mid-fade (CDP's device metrics, RESIZE_W css px narrower: the pane's size changes) ends the fade:
//   the first frame drawn on the resized pane is the plane drawn at its new size, not the kept picture: the same as a
//   frame drawn afresh then, every pixel.
// The cached picture is draw()'s exactly: the fade's last frame puts it back alone, and a frame drawn afresh after the
// fade is the same picture, every pixel (the rows above, each scene).
// (SV_HAND_STALL_MS: the page's, src/app/19-steps-arrive.js, which no hook reads: a change there is made here too)
const LAND_AT = 4, RESIZE_W = 120, AFTER_END_MS = 1000, SV_HAND_STALL_MS = 500, STALL_SLACK_MS = 800, HOLD_WAIT_MS = 8000;
// (the most a fixed-clock glide may take to reach its fade, on a slow host)
const GLIDE_WAIT_MS = 60000;
// (the colour plots' warm-up at the place shown made: called since the stub went in, or made already)
const WARM_MADE = '(window.__hw0 > 0 || __cmwSvWarmPlots().done)';
const SLOW_CLOCK = 1, SLOW_GAP_MS = 650, SLOW_GLIDE_CLOCK = 150, HOLD_AFTER_MS = 6000;
const STILL_MS = 10000, STILL_BOUND_MS = 2500, STILL_WAIT_MS = 30000;
const FADE_REC = (land) => `(() => {
  const F = window.__hf = { fr: [], on: true, n: 0, w: 0, open: false, landed: -1 }, b = GLR.begin, wp = GLR.warmColorPlot;
  GLR.begin = function () { F.n++; F.open = true; return b.apply(this, arguments); };
  GLR.warmColorPlot = function () { if (F.open) { F.n--; F.w++; F.open = false; } return wp.apply(this, arguments); };
  let seen = 0;
  const read = () => {
    const h = __cmwSteps().hand, fading = !!(__cmwPaneStatus('L') || {}).fading;
    if (h.length > seen) { F.fr.push([h.length, F.n, F.w]); seen = h.length; F.n = 0; F.w = 0;
      if (${land} && h.length === ${LAND_AT} && F.landed < 0) { F.landed = h.length; GLR.onReady({ main: true, side: false }); } }
    if (seen > 0 && !fading && F.end == null) { F.end = performance.now(); F.n = 0; F.w = 0; }
    if (F.end != null && performance.now() - F.end >= ${AFTER_END_MS}) {
      F.after = F.n; F.afterWarm = F.w; F.on = false; GLR.begin = b; GLR.warmColorPlot = wp; return; }
    requestAnimationFrame(() => setTimeout(read, 0));
  };
  requestAnimationFrame(() => setTimeout(read, 0));
  return 1;
})()`;
// (these rows read the colour plots' warm-up by its GLR.warmColorPlot calls: PLOT_ONE_BLEND's switch off on each page from
// its first draw, GLR.plotOneBlend(false), so that it has a state to draw; with it on, the frame at rest draws the glide's
// colour plot state and the warm-up draws nothing, GLR.colorPlotCold)
const ONE_BLEND_OFF = `(() => {
  let g;
  Object.defineProperty(globalThis, 'GLR', { configurable: true, enumerable: true, get: () => g,
    set: (v) => { g = v; if (v && v.plotOneBlend) v.plotOneBlend(false); } });
})()`;
const oneBlendOff = await send('Page.addScriptToEvaluateOnNewDocument', { source: ONE_BLEND_OFF });
try {
  const sc = SCENES[0];
  await K.openChain({ ns: 'svhc' + Date.now(), steps: sc.steps, shapes: [], srcView: sc.srcView, w: sc.w, h: sc.h,
    mobile: sc.mobile, max: 60000 });
  await ev(`__cmwSet('alpha', 0.85); __cmwForceForward(['__svGlide']);
    __cmwSteps({ scope: 'all', go: ${sc.from}, now: true }); 1`);
  await settled({ max: 120000, until: READY });
  await ev(`__cmwSteps({ go: ${sc.to} }); 1`); await settled({ max: 120000, until: READY });
  const fade = async (land) => {
    await ev(`__cmwSteps({ go: ${sc.from}, now: true }); 1`); await settled({ max: 120000, until: READY });
    await ev(`__cmwSteps({ holdJobs: ${!land}, preGrids: ${land}, clock: ${CLOCK}, go: ${sc.to} }); ${FADE_REC(land)}`);
    const w = await settled({ max: 120000, only: true, panes: false, until: '!window.__hf.on' });
    const r = await ev(`(__cmwSteps({ clock: 0, holdJobs: false, preGrids: true }),
      { fr: __hf.fr, landed: __hf.landed, after: __hf.after, afterWarm: __hf.afterWarm })`);
    await settled({ max: 120000, until: READY });
    return Object.assign(r, { ok: w.ok });
  };
  // ([hand weights drawn, GL frames begun, warm-ups' GL frames begun] per fade frame read)
  const quiet = info.cacheQuiet = await fade(false);
  const later = quiet.fr.slice(1).filter((f) => f[1] > 0 || f[2] > 0);
  ok('the fade draws the plane once: no GL frame is begun in a fade frame after the first, a warm-up\'s included',
    quiet.ok && quiet.fr.length >= 20 && quiet.fr[0][1] > 0 && later.length === 0,
    { n: quiet.fr.length, first: quiet.fr[0], later });
  ok(`a fade nothing else asked over ends without drawing the plane again (no GL frame begun in the ${AFTER_END_MS} ms after it` +
    ', a warm-up\'s aside)', quiet.ok && quiet.after === 0, { after: quiet.after, afterWarm: quiet.afterWarm });
  const land = info.cacheLand = await fade(true), after = land.fr.find((f) => f[0] === LAND_AT + 1);
  ok('a landing mid-fade has the next fade frame draw the plane afresh (a GL frame begun in it)',
    land.ok && land.landed === LAND_AT && !!after && after[1] > 0,
    { landed: land.landed, after, fr: land.fr.slice(0, LAND_AT + 3) });
  const others = land.fr.slice(1).filter((f) => f[0] !== LAND_AT + 1 && f[1] > 0);
  ok('in that fade no other fade frame draws the plane (the preimage grids\' asks wait for its end)',
    land.ok && land.fr.length >= 20 && others.length === 0, { others });
  // (GLR.begin throws once, at the fade's LAND_AT-th frame, as a landing asks for the plane; the error is the page's. The
  // colour plots' warm-up at the glide's start made first, so that the end's is still to make when the glide arrives)
  // (both stubs keep the page's own functions in __htKeep, and every exit puts them back: the loop's, and the suite's own,
  // whatever happened in the page)
  const unstub = '(() => { const k = window.__htKeep; if (k) { GLR.begin = k.begin; GLR.warmColorPlot = k.warm; } return 1; })()';
  await ev(`(() => { const k = window.__htKeep = { begin: GLR.begin, warm: GLR.warmColorPlot }; window.__hw0 = 0;
    GLR.warmColorPlot = function () {
      window.__hw0++; if (window.__hw0 === 1) GLR.warmColorPlot = k.warm; return k.warm.apply(this, arguments); };
    __cmwSteps({ go: ${sc.from}, now: true }); return 1; })()`);
  let hold;
  try {
    await settled({ max: 120000, until: `${READY} && ${WARM_MADE}` });
    await ev(`${unstub}; __cmwSteps({ holdJobs: true, preGrids: false, clock: ${CLOCK}, go: ${sc.to} }); (() => {
      const k = window.__htKeep;
      const T = window.__ht = { on: true, t: performance.now(), t0: null, thrown: null, warm: null, fading: null };
      GLR.warmColorPlot = function () {
        if (T.thrown != null && T.warm == null) { T.warm = performance.now() - T.t0; T.fading = !!__cmwPaneStatus('L').fading; }
        return k.warm.apply(this, arguments); };
      // (the loop ends HOLD_WAIT_MS after the fade's start, whether or not a draw threw, or GLIDE_WAIT_MS after the glide's
      // start if no fade starts: a slow host's glide still reaches its fade)
      const read = () => {
        try {
          const h = __cmwSteps().hand;
          if (h.length && T.t0 == null) T.t0 = performance.now() - 1000 / 60;
          if (h.length >= ${LAND_AT} && T.thrown == null) {
            T.thrown = 0;
            GLR.begin = function () {
              GLR.begin = k.begin; T.thrown = performance.now() - T.t0;
              throw new Error('steps_glide_handover: a draw that throws'); };
            GLR.onReady({ main: true, side: false });
          }
          if ((T.thrown && T.warm != null) || (T.t0 == null ? performance.now() - T.t > ${GLIDE_WAIT_MS}
            : performance.now() - T.t0 > ${HOLD_WAIT_MS})) T.on = false;
        } finally {
          if (T.on) requestAnimationFrame(read); else { GLR.begin = k.begin; GLR.warmColorPlot = k.warm; }
        }
      };
      requestAnimationFrame(read);
      return 1; })()`);
    await settled({ max: 120000, only: true, panes: false, until: '!window.__ht.on' });
    hold = info.hold = await ev(`({ thrown: __ht.thrown && Math.round(__ht.thrown), warm: __ht.warm && Math.round(__ht.warm),
      fading: __ht.fading })`);
  } finally {
    await ev(`${unstub}; __cmwSteps({ clock: 0, holdJobs: false, preGrids: true }); 1`);
  }
  ok('a draw that throws mid-fade holds the idle warm-ups at most SV_HAND_STALL_MS: the colour plots\' warm-up runs within '
    + `${SV_HAND_STALL_MS} + ${STALL_SLACK_MS} ms of the throw, the fade still set`,
    hold.thrown > 0 && hold.warm != null && hold.warm - hold.thrown <= SV_HAND_STALL_MS + STALL_SLACK_MS && hold.fading === true,
    hold);
  await settled({ max: 120000, until: READY });
  // (the scene on a page just opened, glided there and back first, so that the colour plots' warm-up at sc.from is to make)
  const freshScene = async () => {
    await K.openChain({ ns: 'svhs' + Date.now(), steps: sc.steps, shapes: [], srcView: sc.srcView, w: sc.w, h: sc.h,
      mobile: sc.mobile, max: 60000 });
    await ev(`__cmwSet('alpha', 0.85); __cmwForceForward(['__svGlide']);
      __cmwSteps({ scope: 'all', go: ${sc.from}, now: true }); 1`);
    await settled({ max: 120000, until: READY });
    await ev(`__cmwSteps({ go: ${sc.to} }); 1`); await settled({ max: 120000, until: READY });
  };
  // (a fade after a long gap, on a page just opened: a fixed-clock glide sc.from -> sc.to, the frame that lands on the
  // plane (asked for while the glide is a frame from its end) put off STILL_MS, the page idle meanwhile
  // (requestAnimationFrame behind a timer, once), with GLR.begin made to throw once from then on: in the fade's first
  // frame. The GL frames begun while it is put off are counted; the colour plots' warm-up at sc.from made first, so that
  // sc.to's is to make. Its first call after the throw timed, from the throw)
  let still;
  await freshScene();
  await ev(`(() => { const k = window.__htKeep = { begin: GLR.begin, warm: GLR.warmColorPlot }; window.__hw0 = 0;
    GLR.warmColorPlot = function () {
      window.__hw0++; if (window.__hw0 === 1) GLR.warmColorPlot = k.warm; return k.warm.apply(this, arguments); };
    __cmwSteps({ go: ${sc.from}, now: true }); return 1; })()`);
  try {
    await settled({ max: 120000, until: `${READY} && ${WARM_MADE}` });
    await ev(`${unstub}; __cmwSteps({ holdJobs: true, preGrids: false, clock: ${CLOCK}, go: ${sc.to} }); (() => {
      const k = window.__htKeep, raf = window.__rafKeep = window.requestAnimationFrame;
      const T = window.__hl = { on: true, t: performance.now(), put: null, begun: 0, thrown: null, warm: null, fading: null };
      GLR.warmColorPlot = function () {
        if (T.thrown != null && T.warm == null) {
          T.warm = performance.now() - T.thrown; T.fading = !!__cmwPaneStatus('L').fading;
        }
        return k.warm.apply(this, arguments); };
      // (a frame asked for while the glide's next frame lands on the plane, and every one after it until then, put off)
      window.requestAnimationFrame = (cb) => {
        const a = __cmwSteps().anim;
        if (T.put == null && !(a && a.el + ${CLOCK} >= a.ms - 0.5)) return raf.call(window, cb);
        if (T.put == null) {
          T.put = performance.now();
          GLR.begin = function () { T.begun++; return k.begin.apply(this, arguments); };
        }
        return setTimeout(() => {
          if (T.still == null) {
            window.requestAnimationFrame = raf; T.still = performance.now() - T.put;
            GLR.begin = function () {
              GLR.begin = k.begin; T.thrown = performance.now();
              throw new Error('steps_glide_handover: a draw that throws'); };
          }
          raf.call(window, cb);
        }, Math.max(0, T.put + ${STILL_MS} - performance.now()));
      };
      const read = () => {
        const now = performance.now();
        if ((T.thrown != null && T.warm != null) || now - T.t > ${STILL_MS} + ${STILL_WAIT_MS}) {
          T.on = false; GLR.begin = k.begin; GLR.warmColorPlot = k.warm; return; }
        requestAnimationFrame(read);
      };
      requestAnimationFrame(read);
      return 1; })()`);
    await settled({ max: STILL_MS + STILL_WAIT_MS + 30000, only: true, panes: false, until: '!window.__hl.on' });
    still = info.stillHold = await ev(`({ still: __hl.still && Math.round(__hl.still), begun: __hl.begun,
      thrown: __hl.thrown != null, warm: __hl.warm && Math.round(__hl.warm), fading: __hl.fading })`);
  } finally {
    await ev(`${unstub}; (() => { const r = window.__rafKeep; if (r) window.requestAnimationFrame = r;
      window.__rafKeep = null; return 1; })(); __cmwSteps({ clock: 0, holdJobs: false, preGrids: true }); 1`);
  }
  ok(`a fade whose first frame comes ${STILL_MS} ms after the glide's last and throws holds the idle warm-ups at most the `
    + `hold's ceiling: the colour plots' warm-up runs within ${STILL_BOUND_MS} ms of the throw, the fade still set (control: `
    + `the landing frame put off ${STILL_MS} ms, no GL frame begun meanwhile)`,
    still.still >= STILL_MS - 100 && still.begun === 0 && still.thrown && still.warm != null && still.warm <= STILL_BOUND_MS
    && still.fading === true, still);
  await settled({ max: 120000, until: READY });
  // (a slow fade on a page just opened (freshScene): the colour plots' warm-up at the glide's start made first, as above;
  // then a glide on a fixed clock of glideClock ms a frame, the clock set to fadeClock ms a frame (the fade's) at the
  // fade's first frame, and from the glide's start to the fade's end each animation frame asked for put off gap ms
  // (requestAnimationFrame behind a timer: the page idle in between); the warm-up's first call timed, and whether the
  // pane was fading then; each fade frame's start read)
  const unraf = '(() => { const r = window.__rafKeep; if (r) { window.requestAnimationFrame = r; window.__rafKeep = null; } '
    + 'return 1; })()';
  const slowFade = async (glideClock, fadeClock, gap) => {
    await freshScene();
    await ev(`(() => { const k = window.__htKeep = { begin: GLR.begin, warm: GLR.warmColorPlot }; window.__hw0 = 0;
      GLR.warmColorPlot = function () {
        window.__hw0++; if (window.__hw0 === 1) GLR.warmColorPlot = k.warm; return k.warm.apply(this, arguments); };
      __cmwSteps({ go: ${sc.from}, now: true }); return 1; })()`);
    try {
      await settled({ max: 120000, until: `${READY} && ${WARM_MADE}` });
      await ev(`${unstub}; __cmwSteps({ holdJobs: true, preGrids: false, clock: ${glideClock}, go: ${sc.to} }); (() => {
        const k = window.__htKeep;
        if (${gap} > 0) {
          const raf = window.__rafKeep = window.requestAnimationFrame;
          window.requestAnimationFrame = (cb) => setTimeout(() => raf.call(window, cb), ${gap});
        }
        const T = window.__hs = { on: true, t: performance.now(), t0: null, end: null, warm: null, fading: null, starts: [] };
        GLR.warmColorPlot = function () {
          if (T.t0 != null && T.warm == null) { T.warm = performance.now() - T.t0; T.fading = !!__cmwPaneStatus('L').fading; }
          return k.warm.apply(this, arguments); };
        let seen = 0;
        const read = () => {
          try {
            const h = __cmwSteps().hand, fading = !!__cmwPaneStatus('L').fading, now = performance.now();
            if (h.length > seen) {
              if (T.t0 == null) { T.t0 = now; if (${fadeClock} !== ${glideClock}) __cmwSteps({ clock: ${fadeClock} }); }
              T.starts.push(Math.round(now - T.t0)); seen = h.length;
            }
            if (seen > 0 && !fading && T.end == null) { T.end = now - T.t0; ${unraf}; }
            if ((T.end != null && (T.warm != null || now - T.t0 - T.end > ${HOLD_AFTER_MS}))
              || now - (T.t0 == null ? T.t : T.t0) > 60000) T.on = false;
          } finally {
            if (T.on) requestAnimationFrame(read); else { GLR.warmColorPlot = k.warm; ${unraf}; }
          }
        };
        requestAnimationFrame(read);
        return 1; })()`);
      await settled({ max: 120000, only: true, panes: false, until: '!window.__hs.on' });
      const r = await ev(`(() => { const T = __hs, d = T.starts.slice(1).map((t, i) => t - T.starts[i]).sort((a, b) => a - b);
        return { end: T.end && Math.round(T.end), warm: T.warm && Math.round(T.warm), fading: T.fading, frames: T.starts.length,
          gapMid: d.length ? d[d.length >> 1] : null, gapMin: d.length ? d[0] : null }; })()`);
      return r;
    } finally {
      await ev(`${unstub}; ${unraf}; __cmwSteps({ clock: 0, holdJobs: false, preGrids: true }); 1`);
      await settled({ max: 120000, until: READY });
    }
  };
  const many = info.slowMany = await slowFade(CLOCK, SLOW_CLOCK, 0);
  ok(`a fade of many frames (the fade's clock ${SLOW_CLOCK} ms a frame) holds the idle warm-ups to its end: the colour plots' `
    + `warm-up runs once it is over, within ${HOLD_AFTER_MS} ms (control: the fade lasted past 2 s)`,
    many.end > 2500 && many.warm != null && many.fading === false && many.warm - many.end <= HOLD_AFTER_MS, many);
  const slow = info.slowFrames = await slowFade(SLOW_GLIDE_CLOCK, SLOW_GLIDE_CLOCK, SLOW_GAP_MS);
  ok(`a fade of slow frames (each put off ${SLOW_GAP_MS} ms) holds the idle warm-ups to its end: the colour plots' warm-up `
    + `runs once it is over, within ${HOLD_AFTER_MS} ms (control: its frames came more than SV_HAND_STALL_MS apart)`,
    slow.gapMin > SV_HAND_STALL_MS && slow.warm != null && slow.fading === false && slow.warm - slow.end <= HOLD_AFTER_MS, slow);
  // (the window resized once the fade has drawn LAND_AT frames, then set back)
  await ev(`__cmwSteps({ go: ${sc.from}, now: true }); 1`); await settled({ max: 120000, until: READY });
  await ev(`__cmwSteps({ clock: ${CLOCK}, go: ${sc.to} }); 1`);
  const mid = await settled({ max: 120000, only: true,
    until: `__cmwSteps().x === ${sc.to} && __cmwSteps().hand.length >= ${LAND_AT}` });
  const was = await ev(`(() => { const c = document.getElementById('canvasL'); return [c.width, c.height]; })()`);
  // (the first frame on the resized pane that shows a picture, read after each frame's callbacks: canvasL's pixels)
  await ev(`(() => {
    const R = window.__hr = { px: null, n: 0 }, was = document.getElementById('canvasL').width;
    const t = () => {
      const c = document.getElementById('canvasL');
      const d = c.width !== was && c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      if (d && d.some((v, i) => i % 4 === 3 && v > 0)) { R.px = d; return; }
      if (++R.n < 60) requestAnimationFrame(() => setTimeout(t, 0));
    };
    requestAnimationFrame(() => setTimeout(t, 0));
    return 1;
  })()`);
  await send('Emulation.setDeviceMetricsOverride', { width: sc.w - RESIZE_W, height: sc.h, deviceScaleFactor: 1, mobile: false });
  let dpr;
  try {
    const end = await settled({ max: 20000, only: true, until: `!__cmwPaneStatus('L').fading` });
    await ev('__cmwSteps({ clock: 0 }); 1');
    await settled({ max: 120000, until: READY });
    const now = await ev(`(() => {
      const c = document.getElementById('canvasL');
      window.__hfPx = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; return [c.width, c.height];
    })()`);
    await ev(`__cmwSteps({ fixPx: null }); 1`);
    await settled({ max: 60000, until: READY });
    const fresh = await ev(`(() => {
      const c = document.getElementById('canvasL'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      const diff = (a) => {
        if (!a || a.length !== d.length) return null;
        let m = 0; for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i] - a[i]));
        return m;
      };
      return { max: diff(__hfPx), first: diff(__hr.px) };
    })()`);
    dpr = info.cacheResize = { mid: mid.ok, ended: end.ok, was, size: now, fresh };
  } finally {
    await send('Emulation.setDeviceMetricsOverride', { width: sc.w, height: sc.h, deviceScaleFactor: 1, mobile: false });
  }
  ok('the window resized mid-fade ends the fade: its first frame on the resized pane and the pane at rest after it are a '
    + 'frame drawn afresh, every pixel',
    dpr.mid && dpr.ended && !!dpr.fresh && dpr.fresh.max === 0 && dpr.size[0] !== dpr.was[0]
    && dpr.fresh.first === 0, dpr);
} finally { await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: oneBlendOff.identifier }); }
// The render-ahead cost probe waits for the fade (svAheadProbe, svHandFading): Γ at the desk on a page just opened, so the
// chain's frame cost is not known and its first glide, a fixed-clock glide 0 -> 1, is probed once it ends, as its fade
// starts (with no preimage grids made ahead, __cmwSteps({ preGrids: false }), the chain is ready then: the fade is all
// the probe waits for; Γ's glide is not exact, so the probe draws its frames whatever svAheadExact says, the test hook's
// ahead: { pre: false }). After each frame (its callbacks run) the pane's fade and the probe's frames drawn (aheadProbe's
// drawn, the page's count) are read, until the fade is over and the probe has ended:
// - the probe draws no frame while the fade runs: the count read on the fade's last frame is the count on its first;
// - it then draws its frames: it ends (done, or gave up after AHEAD_TRIES frames not exact: the glide is forced onto the
//   carried meshes) having drawn at least AHEAD_PROBE frames, all after the fade's last frame.
const AHEAD_PROBE = 3, PROBE_READS = 1500;
const PROBE_REC = `(() => {
  const P = window.__hp = { fr: [], on: true };
  const read = () => {
    const fading = !!(__cmwPaneStatus('L') || {}).fading, a = __cmwSteps().aheadProbe;
    P.fr.push([fading ? 1 : 0, a ? a.drawn : 0, a ? a.state : null]);
    const ended = !!a && ['done', 'gave up', 'stopped'].includes(a.state);
    if ((ended && !fading && P.fr.some((f) => f[0])) || P.fr.length >= ${PROBE_READS}) { P.on = false; return; }
    requestAnimationFrame(() => setTimeout(read, 0));
  };
  requestAnimationFrame(() => setTimeout(read, 0));
  return 1;
})()`;
{
  const sc = SCENES[0];
  await K.openChain({ ns: 'svhp' + Date.now(), steps: sc.steps, shapes: [], srcView: sc.srcView, w: sc.w, h: sc.h,
    mobile: sc.mobile, max: 60000 });
  await ev(`__cmwSet('alpha', 0.85); __cmwForceForward(['__svGlide']);
    __cmwSteps({ scope: 'all', go: ${sc.from}, now: true }); 1`);
  await settled({ max: 120000, until: READY });
  const d0 = await ev('(__cmwSteps().aheadProbe || { drawn: 0 }).drawn');
  await ev(`__cmwSteps({ ahead: { pre: false }, preGrids: false, clock: ${CLOCK}, go: ${sc.to} }); ${PROBE_REC}`);
  const w = await settled({ max: 180000, only: true, panes: false, until: '!window.__hp.on' });
  const fr = await ev('(__cmwSteps({ clock: 0, preGrids: true }), __hp.fr)');
  await settled({ max: 120000, until: READY });
  const fading = fr.filter((f) => f[0]), lastFade = fr.lastIndexOf(fading[fading.length - 1]), end = fr[fr.length - 1];
  const p = info.probe = { ok: w.ok, d0, reads: fr.length, fade: fading.length,
    onFade: fading.length ? [fading[0][1], fading[fading.length - 1][1]] : null, end };
  ok('the render-ahead probe draws no frame while the fade runs (its count on the fade\'s last frame is that on its first)',
    w.ok && fading.length >= 20 && fading[0][1] === d0 && fading[fading.length - 1][1] === d0, p);
  ok(`then it draws its frames: it ends having drawn at least ${AHEAD_PROBE}, all after the fade's last frame`,
    w.ok && lastFade >= 0 && !!end && ['done', 'gave up'].includes(end[2]) && end[1] - d0 >= AHEAD_PROBE, p);
}
return { pass: fails.length === 0, fails, info };
