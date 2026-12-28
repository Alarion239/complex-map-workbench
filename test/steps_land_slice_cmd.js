// A still carried Landscape frame with its refinement is drawn in slices over several frames (#4203, GLR's
// sliceBegin): Example 24 with All on the Landscape, the thread parked on plane 1 (1200 x 800, dpr 1); its source view
// zoomed by ZOOM at rest draws the zoom's frame, unrefined, then the refined frame, whose draws (about 8 M vertices,
// about 2 s on lavapipe) go into an offscreen target a share at a time while the pane keeps its picture.
// - rest (one page): from the zoom on, each animation frame's picture of the pane (canvasL's pixels, hashed) is kept:
//   - slices: the refined frame was drawn in more than one slice, and to its end (GLR.sliceStats);
//   - share: each of its slices drew at most SLICE_VERTS vertices into the target (sliceStats.cap), or one draw alone
//     (a slice issues one draw at least), with a control that the frame drew more than twice SLICE_VERTS in all;
//   - target: it was made for the refinement and freed after it: at rest only the kept picture's layer is held (4 bytes
//     a pixel), and at most the frame's size at the drawing buffer's samples (8 bytes each) and that layer
//     (info.rest.peak);
//   - continuity: the pane shows the picture before the zoom, the zoom's unrefined picture and the refined one, in
//     that order, and nothing between (no slice's part of the frame, and no empty pane, is ever on the page);
//   - kept: a redraw of the same frame draws the kept picture back in one frame (no slices), every pixel the same;
//   - A/B (0 px): the sliced refined picture against the same frame drawn in one frame (GLR._lw.noSlice), every pixel;
//   - timing (TIMING, #4234): from the zoom to the first animation frame that shows the refined picture is under
//     REST_BAR, judged on llvmpipe where ci/perf_busy.js's guard reads the machine quiet from a quiet wait before the
//     zoom to the refined frame (else a noCheck with its reading);
// - press: the zoom again, and ▶ (key K) once the slices are under way: the slices end (sliceStats.ended), their target
//   and the kept picture are freed by the glide's first frame (read in the animation frame after it), and no slice is
//   drawn from the keydown to it.
// In the steps view (ci/suite_views.js). A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails,
// noCheck, info, guard }.
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => {
  if (!cond) fails.push({ name, got });
  return cond;
};
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const HELD = fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8');
const { wordsOff, UNHELD, grab, compare } = eval(HELD);
// REST_BAR (CONTRIBUTING's noisy-ms form: the largest + 2 SD, rounded down to 5 ms): from the zoom to the refined
// picture in 9 quiet runs at commit bc813d238, 4711 4056 3892 4272 4191 4122 5035 5360 4928 ms (SD 513.6) -> 6385;
// llvmpipe, Vulkan 1.4.318, foreign CPU -0.03 to 0.04 cores, 1-minute loads 1.2 to 2.8, 27 Dec 2026, #4234. A
// regression ceiling on the slices' cost at rest: the frame drawn in one frame shows its refined picture sooner (#4234
// owes that time back), and no reading slower than the head's is a must-fail. Its gating bar comes from 6 or more
// judged gate runs under the guard, at code identical to the landed head.
const ZOOM = 0.9, RF_WAIT = 60000, REST_BAR = 6385;
// (the guard under which the timing row is judged, and the wait for a quiet machine: ci/perf_busy.js's)
const BUSY = process.mainModule.require(path.join(DIR, '..', '..', 'ci', 'perf_busy.js')), QUIET_MS = 60000;
const rAF2 = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';
const QUIET = `!__cmwSteps().moving && __cmwSvX() === 1 && ${UNHELD} && !__cmwLandPoleState().pending`
  + ' && !__cmwLandPoleState().fading && !__cmwLandRf().pending';
const REFINED = ' && Object.keys(__cmwLandRf().grids).length > 0';
const stats = () => evJson('JSON.stringify(GLR.sliceStats || null)');
const open = async (tag) => {
  await view(1200, 800, false, false);
  await go(`http://localhost:${PORT}/test.html?view=steps&ns=lsl${tag}${Date.now()}`);
  const up = await settled({
    max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR && !!GLR.carryRfStats',
  });
  if (!up.ok) throw new Error('the page hooks are not up after the navigation: ' + JSON.stringify(up));
  await ev('__cmwExample(24), 1');
  await settled({ max: 120000, until: '__cmwSteps().ready.ready && GLR.pendingLinks === 0' });
  await wordsOff();
  await ev(`__cmwSteps({ scope: 'all', surf: 'land', T: 0, go: 0, now: true, clock: 0 }); 1`);
  await settled({ max: 60000 });
  await ev('__cmwSteps({ go: 1, now: true }), 1');
  await settled({ max: 120000, until: QUIET });
  await ev(rAF2);
  await settled({ max: 120000, until: QUIET + REFINED });
};
const zoom = async () => {
  const v = await evJson('JSON.stringify(__cmwFigureState().srcView)');
  await ev(`__cmwSet('srcView', { cx: ${v.cx}, cy: ${v.cy}, s: ${v.s * ZOOM} }), 1`);
};
// each animation frame's picture of the pane, hashed (FNV-1a over its pixels), runs of the same picture kept once:
// __lslPics [hash, frames, the first frame's performance.now()]
const WATCH = `(() => {
  const cv = document.getElementById('canvasL'), x = cv.getContext('2d');
  window.__lslPics = [];
  window.__lslOn = true;
  const tick = () => {
    if (!window.__lslOn) return;
    const d = new Uint32Array(x.getImageData(0, 0, cv.width, cv.height).data.buffer);
    let h = 2166136261;
    for (let i = 0; i < d.length; i += 1) h = Math.imul(h ^ d[i], 16777619) >>> 0;
    const P = window.__lslPics, l = P[P.length - 1];
    if (l && l[0] === h) l[1]++;
    else P.push([h, 1, Math.round(performance.now())]);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return 1;
})()`;
// the renderer the page draws with
const DRAWN_BY = `(() => {
  const g = document.createElement('canvas').getContext('webgl2'), e = g && g.getExtension('WEBGL_debug_renderer_info');
  return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '';
})()`;
// the drawing buffer's samples
const SAMPLES = `(() => {
  const g = document.createElement('canvas').getContext('webgl2', { antialias: true });
  return g ? g.getParameter(g.SAMPLES) : 0;
})()`;
// ---- rest
{
  await open('R');
  info.drawnBy = await ev(DRAWN_BY);
  const s0 = await stats();
  await ev(WATCH);
  await ev(rAF2);
  const wait = +(await BUSY.guardWait({ maxWaitMs: QUIET_MS, pollMs: 1000, sleep })).after.toFixed(2);
  const tz = await ev('performance.now()');
  await zoom();
  await settled({ max: RF_WAIT, panes: false, until: `!!GLR.sliceStats && GLR.sliceStats.done > ${s0 ? s0.done : 0}` });
  await settled({ max: RF_WAIT, until: QUIET + REFINED });
  await ev(rAF2);
  const pics = await evJson('JSON.stringify((window.__lslOn = false, window.__lslPics))'), s1 = await stats();
  const PX = 'JSON.stringify((({ width, height }) => ({ width, height }))(document.getElementById("canvasL")))';
  const px = await evJson(PX);
  const samples = await ev(SAMPLES);
  const most = px.width * px.height * (Math.max(+samples, 1) * 8 + 4);
  info.rest = { s0, s1, pics, px, samples, most, peak: s1 && s1.peak };
  const last = s1 && s1.last;
  ok('slices: the refined frame was drawn in more than one slice, to its end',
    !!s1 && s1.done > (s0 ? s0.done : 0) && !!last && last.slices > 1, info.rest);
  info.share = { cap: s1 && s1.cap, all: last && last.all, verts: last && last.verts };
  ok('share: the refined frame drew more than twice SLICE_VERTS vertices into the target in all (control)',
    !!last && last.all > 2 * s1.cap, info.share);
  ok('share: each slice of the refined frame drew at most SLICE_VERTS vertices into the target, or one draw alone',
    !!last && last.verts.length === last.slices && last.verts.every((v) => v.draws === 1 || v.verts <= s1.cap),
    info.share);
  ok('target: freed at rest, the kept picture\'s layer (4 bytes a pixel) held, and their bytes at most the frame\'s'
    + ' at the drawing buffer\'s samples with its layer',
  !!s1 && s1.bytes === 0 && s1.kept === px.width * px.height * 4 && s1.peak > 0 && s1.peak <= most, info.rest);
  ok('continuity: the pane shows the picture before the zoom, the unrefined one, then the refined one, and nothing'
    + ' between', pics.length === 3, pics);
  const g = BUSY.sectionGuard({ timed: /llvmpipe/i.test(info.drawnBy) });
  const refinedMs = Math.round(pics[pics.length - 1][2] - tz);
  info.timing = { refinedMs, wait, guard: g.note };
  if (!/llvmpipe/i.test(info.drawnBy)) {
    noCheck.push(`timing: the refined picture ${refinedMs} ms after the zoom, not judged (drawn by ${info.drawnBy})`);
  } else if (g.quiet) {
    ok(`timing: at rest, the refined picture is on the page under ${REST_BAR} ms after the zoom`,
      refinedMs < REST_BAR, info.timing);
  }
  else noCheck.push(`timing: the refined picture ${refinedMs} ms after the zoom (${g.why})`);
  await grab('sliced');
  await ev('GLR.onReady({ main: true }), 1');
  await ev(rAF2);
  await settled({ max: RF_WAIT, until: QUIET + REFINED });
  const sk = await stats();
  await grab('again');
  const dk = await compare('sliced', 'again');
  info.kept = { sk, dk };
  ok('kept: a redraw of the same frame draws the kept picture in one frame, every pixel',
    !!sk && sk.reused > s1.reused && sk.begun === s1.begun && !!dk && dk.apart === 0, info.kept);
  await ev('GLR._lw = { noSlice: true }, GLR.onReady({ main: true }), 1');
  await ev(rAF2);
  await settled({ max: RF_WAIT, until: QUIET + REFINED });
  const s2 = await stats();
  await grab('whole');
  await ev('GLR._lw = null, 1');
  const d = await compare('sliced', 'whole');
  info.ab = { d, s2 };
  ok('A/B: the frame drawn in one frame was not sliced, and the kept picture is freed (control)',
    !!s2 && s2.begun === s1.begun && s2.kept === 0, info.ab);
  ok('A/B (0 px): the sliced refined picture is the one drawn in one frame, every pixel', !!d && d.apart === 0, d);
}
// ---- press
{
  await open('P');
  const s0 = await stats();
  // (the slices drawn at the keydown, n0, and at the glide's first frame, n1; the bytes held in the animation frame
  // after it)
  await ev(`(() => {
    const R = window.__lsl = { t0: 0 }, S = () => GLR.sliceStats, n = () => (S() ? S().slices : null);
    window.addEventListener('keydown', (e) => {
      if (R.t0 || e.key.toLowerCase() !== 'k') return;
      R.t0 = performance.now();
      R.n0 = n();
      const tick = () => {
        if (Math.abs(__cmwSteps().x - 1) <= 1e-6) {
          requestAnimationFrame(tick);
          return;
        }
        R.n1 = n();
        requestAnimationFrame(() => {
          R.bytes = S() ? S().bytes : null;
          R.kept = S() ? S().kept : null;
          R.t1 = performance.now();
        });
      };
      requestAnimationFrame(tick);
    }, { capture: true });
    return 1;
  })()`);
  await zoom();
  const under = await settled({ max: RF_WAIT, panes: false, until: '!!GLR.sliceStats && GLR.sliceStats.bytes > 0' });
  await key('k');
  await settled({ max: RF_WAIT, panes: false, until: '!!window.__lsl.t1' });
  const r = await evJson('JSON.stringify(window.__lsl)'), s1 = await stats();
  info.press = { under, r, s0, s1 };
  ok('press: the slices were under way at the press (control)', !!under.ok, info.press);
  ok('press: the slices end, and their target and the kept picture are freed by the glide\'s first frame',
    !!s1 && s1.ended > (s0 ? s0.ended : 0) && r.bytes === 0 && r.kept === 0, info.press);
  ok('press: no slice is drawn from the keydown to the glide\'s first frame',
    r.n0 != null && r.n1 === r.n0, info.press);
}
return { pass: fails.length === 0, fails, noCheck, info, guard: BUSY.guardTally() };
