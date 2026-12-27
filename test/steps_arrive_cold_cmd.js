// The first press from the first frame that reads ready, Inside regions on the flat plane, arrives with no pipeline to
// build (#3603). Where Play lands on the colour plane (svInvMaskLand), the landing's frame at rest draws the regions' mask:
// svMask's fills write the frame's alpha alone, by the chain's inverse program at opacity 1, and the landing map's
// regions through the map cache, whose point pass is a program of that map's; and the glide's frames draw their
// half-resolution colour layer with the upsample (GLR.layerDraw's invUp, no blending). A renderer that makes a draw's
// machine code at its first use in a pipeline state (llvmpipe) held the landing's frame for 1.4-2.7 s with a cold shader
// cache, and linked the upsample in the glide's first frame. The warm-up draws them before ready (svWarmMask, in the
// queue's mask job; svWarmUp), which svReady's arrive part counts.
// A recorder installed before the page's own scripts (Page.addScriptToEvaluateOnNewDocument) keys every draw, framebuffer
// draws included (the program, by its fragment shader's source hashed; the draw framebuffer's colour format; the write
// mask, blending, depth, stencil, culling, the mode and instancing), with the time of its first draw; every linkProgram
// call from the press on; the long tasks (PerformanceObserver); the thread's place in each animation frame from the press.
// Each scene on a page of its own, a fresh namespace holding its state, as a first visit loads it; the press made in the
// first animation frame that reads ready and not moving, the click in that frame:
// - z³ on a disc about 0 and a small disc about 1.4 (steps_opacity_cmd.js's scene), Inside regions: plane w₁ pressed;
// - the Mountain King (example 15's saved state: exp, then a Möbius map), Inside regions: Play, which lands on w₂.
// The rows, each scene, over the press's window: from the press until REST_AFTER_MS after the thread rests on the
// landing plane:
// - control: the press is made, the thread moves and rests on the landing plane;
// - R1: the press to the first frame with the thread moved is at most PRESS_MOVE_MS (per scene, the largest judged
//   quiet run and 75, rounded down to 5 ms, cold and warm caches alike; judged on llvmpipe or a renderer name that
//   cannot be read, with the 1-minute load under LOAD_MAX, else in noCheck);
// - R2: no program is linked in the window;
// - R3: no main-thread task over BUILD_MS starts in the window (a class threshold, #3946's press rows' own: a pipeline
//   build here is 1.4-2.7 s with a cold shader cache (MESA_SHADER_CACHE_DIR of an empty directory on Mesa), a glide's
//   frame at most 320 ms on llvmpipe; judged as R1 is);
// - R4: no pipeline state is first drawn in the window (the keys above: what R3 measures, read whatever the cache holds);
// - must-fails, each on a page of its own: with the landing's mask left out of the warm-up (__cmwSteps' warmMask: false),
//   R4 is red, and R3 with a cold driver cache (judged as R1 is, and only with a cold cache, COLD: a warm one holds
//   what the arrival builds, 0.2-0.4 s then. The fix's page before it, in the same cache, drew the mask's alpha-only
//   state; the arrival still builds the variant the cold-program warm-up draws, writing every channel, which no warm
//   draw of the fix makes); with it drawn writing every channel (warmMaskAll: the state the
//   app's cold-program warm-up drew it in), R4 is red (its alpha-only state first drawn in the window); with the
//   upsample left out (invUpWarm: false), R2 is red;
// - the Mountain King pressed early, on a page of its own, the suite's last (after every scene's pages, the cold
//   ready's reloads included, so those read the cache their own scene's pages left): Play in the first animation frame
//   with its planes up and ready not yet read (#4216). Play waits behind the gate for every glide it plays (svPlay's
//   G), so none of them is in motion with a program or a pipeline state still cold (a cold first draw of a later
//   glide's inverse program froze the glide for 2 s). Over its motion, from the first frame with the thread moved until
//   REST_AFTER_MS after the rest: control (the press is made before ready, and the thread rests on plane 2), E2: no
//   program is linked; E4: no pipeline state is first drawn; timing (reported): no main-thread task over BUILD_MS
//   starts (judged as R3). Info (reported, no bar): info.scenes.mk.early.times: the press to the first moved frame
//   (pressToMotion), the page's start to it (loadToMotion) and to the first frame after the press that read ready
//   (readyAt), and the page's own first ready (firstReady);
// - ready, cold: the page's time from its start to the press, over the ready of the same scene on a page of its own
//   loaded again straight after it, in the cache the cold page filled (same scope, dpr and size, in the same run), is
//   at most READY_COLD_RATIO for its scene and dpr. Cold ready is the warm-up's pipeline builds, serial on llvmpipe's
//   one queue thread, so it follows the host's single-core speed; the reload's ready is the same page's work without
//   those builds, and the ratio cancels part of the host (#4212). A regression ceiling on what the warm-up costs before
//   ready (the largest of the cold runs on two runners and twice their standard deviation, rounded up to 0.01, as a
//   ratio of two scenes measured in the same run), and a loose one: llvmpipe's cold codegen cost varies by host more
//   than the reload does, so one runner's ratios sit well above another's (#4224 tracks a compile-speed normaliser
//   measured in the same run, which would tighten it). Its sensitivity, measured: see READY_COLD_RATIO. A build without
//   the landing mask's and the upsample's warm-ups reads ready sooner, so R2 and R4 are the rows that catch the build
//   moving back into the press. A warm-side regression lowers the ratio, which the warm ready bar (below) covers.
//   Judged as R1 is, both pages, only with a cold cache, as R3's must-fail, and only at a dpr it has a bar for. The
//   cold ready in ms, the reload's and the ratio go to info with the host's CPU model (info.host);
// - timing (reported, ci/browser_suites.js's TIMING): with a warm cache, ready within READY_WARM_MS (the largest of six
//   warm runs and twice their standard deviation, rounded down to 5 ms). With a warm cache the cold rows are each in
//   noCheck, named.
// ci/browser_suites.js runs it twice: cold, with MESA_SHADER_CACHE_DIR a fresh directory of its own (the suite fails if
// that directory is not cold as it starts, and removes it as it ends), and warm.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, noCheck, info}.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const READY_MS = 120000;     // the longest the page takes to be ready (a cold shader cache on lavapipe: about 25 s)
const BUILD_MS = 500;
const REST_AFTER_MS = 1000;
// (the states first drawn in the NEAR_MS before the press, recorded: a build still running at the press holds its frame)
const NEAR_MS = 3000;
const ARRIVE_MS = 20000;     // the longest from the press to the rest on the landing plane (a cold glide: about 3 s)
// (per scene: R1's bar at dpr 1, the largest judged quiet run and 75 ms, rounded down to 5 ms. op: 83 ms, the
// largest of twelve runs on the fix, six with a cold cache and six warm; mk: 217 ms, steps_arrive_cold#warm on #3963
// alone at 6f55f02d9, judged under LOAD_MAX 4, 21 Dec)
const PRESS_MOVE_MS = { op: 155, mk: 290 };
// (per scene and dpr, 'op@1': the cold ready's ratio bars; see the header. A regression ceiling, loose: llvmpipe's cold
// codegen cost varies by host more than the reload does (#4224 tracks a compile-speed normaliser). The largest of twelve
// cold runs on two runners and twice their SD (sample), rounded up to 0.01, at ec202ad97 with this suite, 2026-12-27, on
// lavapipe, Vulkan 1.4.318, a fresh MESA_SHADER_CACHE_DIR each (cold ms / reload ms = ratio):
// - a container, Intel(R) Xeon(R) Processor @ 2.30GHz with 4 cores, 1-minute load 0.64-1.82:
//   op@1 10180/3748 = 2.716, 10313/3731 = 2.764, 10213/3714 = 2.750, 10231/3731 = 2.742, 10247/3748 = 2.734,
//   10313/3764 = 2.740;
//   mk@1 8738/3648 = 2.395, 8810/3694 = 2.385, 8759/3647 = 2.402, 8874/3681 = 2.411, 8908/3631 = 2.453, 8874/3647 = 2.433;
// - gate runner B-P1P12, its CPU model as the suite's info read it Intel(R) Xeon(R) Processor @ 2.80GHz:
//   op@1 16459/4544 = 3.62, 15811/4546 = 3.48, 15327/4463 = 3.43, 14645/4444 = 3.30, 14994/4311 = 3.48, 15777/4529 = 3.48;
//   mk@1 13196/4213 = 3.13, 13630/4407 = 3.09, 13044/4429 = 2.95, 12933/4245 = 3.05, 11801/4430 = 2.66, 12307/4229 = 2.91;
// op@1: 3.62 + 2 × 0.3846 = 4.389; mk@1: 3.13 + 2 × 0.3109 = 3.752.
// Its sensitivity, red first on the container above at 94244a94d: N extra fragment programs, unique per scene, each linked
// and drawn once in svWarmUp before ready, cold / reload ms = ratio: N = 60: op@1 13313/3898 = 3.415, mk@1
// 11639/3764 = 3.092; 90: 14546/3981 = 3.654, 13169/3798 = 3.467; 120: 16696/3864 = 4.321, 15200/3913 = 3.884 (mk@1
// red); 150: 17647/3913 = 4.510, 16675/4064 = 4.103 (both red). mk@1 trips at 120 programs, about 6.4 s of extra cold
// work over its 8.8 s; op@1 at 150, about 7.4 s over its 10.2 s)
const READY_COLD_RATIO = { 'op@1': 4.39, 'mk@1': 3.76 };
// (the ready bars with a warm cache: the largest of six runs on the fix and twice their SD, rounded down to 5 ms:
// 4263-5228 (SD 356) and 4071-8634 (SD 1807: the run after a cold one finds the Mountain King's programs half in the
// default cache))
const READY_WARM_MS = { 'op@1': 5940, 'mk@1': 12245 };
// (a cold driver cache, which R3's must-fail and the cold ready ratio need: MESA_SHADER_CACHE_DIR set, to a directory that
// holds no more than COLD_START_BYTES as the suite starts: what Chrome's own start-up writes there, 1.31 MB, and none of
// a page's programs (one run of this suite leaves 2.44 MB); ci/browser_suites.js's cold run gives each run a fresh one.
// info.cache: its size at the start and the end)
const COLD_START_BYTES = 1.5e6;
const duOf = (p) => { let b = 0; for (const e of fs.readdirSync(p, { withFileTypes: true })) { const q = path.join(p, e.name); b += e.isDirectory() ? duOf(q) : fs.statSync(q).size; } return b; };
const COLD_DIR = process.env.MESA_SHADER_CACHE_DIR || '';
info.cache = { dir: COLD_DIR, start: COLD_DIR && fs.existsSync(COLD_DIR) ? duOf(COLD_DIR) : null };
const COLD = info.cache.start != null && info.cache.start <= COLD_START_BYTES;
// (the cold run's own directory, ci/browser_suites.js's cmw-mesa-*, made for this run alone: over COLD_START_BYTES there
// the suite fails, as its cold rows would be judged nowhere; removed as the suite ends, a throw or a timeout too)
const OWN_DIR = /[\\/]cmw-mesa-[^\\/]+$/.test(COLD_DIR);
ok(`the cold run's fresh cache directory holds at most ${COLD_START_BYTES} bytes as the suite starts`, !OWN_DIR || COLD, info.cache);
const os = process.mainModule.require('os'), BUSY = process.mainModule.require(path.join(DIR, '..', '..', 'ci', 'perf_busy.js'));
// (the 1-minute load above which a timed row is not judged)
const LOAD_MAX = BUSY.defaultLoadMax(os.cpus().length);
// (the host's CPU model and core count, which the ready times in ms depend on)
info.host = { cpu: os.cpus()[0].model, cores: os.cpus().length };
const RECORDER = `(() => {
  const R = window.__ac = { all: new Map(), press: null, ticks: [], long: [], links: [] };
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) R.long.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true }); } catch (e) { R.long = null; }
  const raf = window.requestAnimationFrame;
  const P = WebGL2RenderingContext.prototype, labels = new WeakMap(), fbs = new WeakMap();
  const fsOf = (gl, p) => {
    let h = 0, n = 0;
    for (const s of gl.getAttachedShaders(p) || []) {
      if (gl.getShaderParameter(s, gl.SHADER_TYPE) !== gl.FRAGMENT_SHADER) continue;
      const src = gl.getShaderSource(s) || ''; n = src.length;
      for (let i = 0; i < src.length; i++) h = (h * 31 + src.charCodeAt(i)) | 0;
    }
    return 'fs' + n + '#' + (h >>> 0).toString(16);
  };
  const label = (gl, p) => { if (!p) return 'none'; let l = labels.get(p); if (!l) { l = fsOf(gl, p); labels.set(p, l); } return l; };
  const link = P.linkProgram;
  P.linkProgram = function (p) { if (R.press != null) R.links.push([performance.now() - R.press, fsOf(this, p)]); return link.apply(this, arguments); };
  const fbOf = (gl) => {
    const fb = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
    if (!fb) return 'default';
    if (fbs.has(fb)) return fbs.get(fb);
    const q = (pn) => { try { return gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, pn); } catch (e) { return 'x'; } };
    const col = q(gl.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE) === gl.NONE ? 'nocol' : [q(gl.FRAMEBUFFER_ATTACHMENT_RED_SIZE), q(gl.FRAMEBUFFER_ATTACHMENT_ALPHA_SIZE), q(gl.FRAMEBUFFER_ATTACHMENT_COMPONENT_TYPE)].join('.');
    fbs.set(fb, col);
    return col;
  };
  const keyOf = (gl, mode, inst) => {
    const b = gl.isEnabled(gl.BLEND);
    return [label(gl, gl.getParameter(gl.CURRENT_PROGRAM)), fbOf(gl), Array.from(gl.getParameter(gl.COLOR_WRITEMASK)).map(Number).join(''),
      b ? [gl.BLEND_SRC_RGB, gl.BLEND_DST_RGB, gl.BLEND_SRC_ALPHA, gl.BLEND_DST_ALPHA, gl.BLEND_EQUATION_RGB, gl.BLEND_EQUATION_ALPHA].map((q) => gl.getParameter(q)).join('/') : 'noblend',
      gl.isEnabled(gl.DEPTH_TEST) ? 'd' + gl.getParameter(gl.DEPTH_FUNC) + (gl.getParameter(gl.DEPTH_WRITEMASK) ? 'w' : '') : 'nod',
      gl.isEnabled(gl.STENCIL_TEST) ? 'st' : 'nost', gl.isEnabled(gl.CULL_FACE) ? 'cull' : 'nocull', 'm' + mode, inst ? 'inst' : 'flat'].join(' ');
  };
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
    const f = P[k];
    P[k] = function (mode) {
      const key = keyOf(this, mode, /Instanced/.test(k));
      if (!R.all.has(key)) R.all.set(key, performance.now());
      return f.apply(this, arguments);
    };
  }
  const tick = () => { if (R.press != null && typeof __cmwSvX === 'function') R.ticks.push([performance.now() - R.press, __cmwSvX()]); raf.call(window, tick); };
  raf.call(window, tick);
})()`;
await send('Page.addScriptToEvaluateOnNewDocument', { source: RECORDER });
await view(1200, 800, false, false);
// (the scenes' saved states; land: the plane the press rests on; press: what is clicked)
const OP = { v3: true, v4: true, v5: true, v6: true,
  shapes: [{ id: 's2', kind: 'disc', c: [0, 0], r: 1, ci: 0, visible: true }, { id: 's3', kind: 'disc', c: [1.4, 0], r: 0.3, ci: 1, visible: true }],
  steps: [{ type: 'pown', params: { n: 3 }, on: true }], nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 80 }, sv: { scope: 'in' } };
const MK = { v3: true, v4: true, v5: true, v6: true, dc: 'enhanced', alpha: 0.85, pattern: 'phase', lines: true, unit: true,
  shapes: [{ id: 's1', kind: 'formula', ci: 0, visible: true, expr: '|\\Im z|<\\frac{\\pi}{2}' }, { id: 's2', kind: 'line', ci: 1, visible: true, a: [0, 0.8], b: [1, 0.8] },
    { id: 's3', kind: 'point', ci: 2, visible: true, p: [0, 0], label: 'z₀', num: 0 }],
  steps: [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }],
  nextId: 4, focus: 0, srcView: { cx: 0, cy: 0, s: 52 }, sv: { at: 0, T: -1, scope: 'in', surf: 'plane' } };
const SCENES = [
  { id: 'op', name: 'z³, two discs', st: OP, land: 1, press: '#svStrip .sv-plane[data-i="1"]' },
  { id: 'mk', name: 'the Mountain King', st: MK, land: 2, press: '.sv-play' },
];
const renderer = async () => String(await ev("(() => { const g = window.GLR && GLR.gl, e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL) || '') : ''; })()"));
// scene sc on a fresh page, __cmwSteps' switches o made once the hook is there, pressed at its first ready frame (early:
// at its first frame with its planes up, before ready) -> the press's window: { pressed, early, readyAtPress, readyMs,
// frame0, rested, links, long, fresh, renderer, load }, and early, times: { pressToMotion, loadToMotion, readyAt, firstReady }
// (ms; readyAt: the page's clock at the first frame from the press that read ready, null if none did by the window's end);
// with readyOnly, the page left at the press: { pressed, readyMs, renderer, dpr, load }
async function pressCold(sc, o, { early = false, readyOnly = false } = {}) {
  const ns = 'svac' + Date.now();
  await go(`http://localhost:${PORT}/gl-helpers.html`);
  await settled({ panes: false });
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(sc.st))}); 1`);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!window.__ac` });
  if (o) await ev(`(__cmwSteps(${JSON.stringify(o)}), 1)`);
  // (each animation frame until the press: the press made in the first that reads ready and not moving (early: the
  // first with its planes up and the button there); pressed early, each frame from it records when ready first reads
  // true (readyAt), until the rest)
  await ev(`(() => {
    const tick = () => {
      let s = null;
      try { s = __cmwSteps(); } catch (e) { s = null; }
      const at = s && (${early}
        ? s.planes.length > ${sc.land} && !!document.querySelector('${sc.press}')
        : s.ready.ready && !s.moving);
      if (!at) { requestAnimationFrame(tick); return; }
      __ac.press = performance.now();
      __ac.readyAtPress = s.ready.ready;
      __ac.x0 = __cmwSvX();
      document.querySelector('${sc.press}').click();
      if (!${early}) return;
      const rd = () => {
        let q = false;
        try { q = __cmwSteps().ready.ready; } catch (e) { q = false; }
        if (q) __ac.readyAt = performance.now();
        else if (__ac.rest == null) requestAnimationFrame(rd);
      };
      requestAnimationFrame(rd);
    };
    requestAnimationFrame(tick);
    return 1;
  })()`);
  const w = await settled({ max: READY_MS, panes: false, until: '__ac.press != null' });
  if (!w.ok) return { pressed: false, parts: await ev('JSON.stringify(__cmwSteps().ready.parts)') };
  if (readyOnly) return { pressed: true, readyMs: Math.round(await ev('__ac.press')), renderer: await renderer(), dpr: await ev('devicePixelRatio'), load: +os.loadavg()[0].toFixed(2) };
  // (the rest: the first frame on the landing plane, not moving; the window runs on REST_AFTER_MS after it)
  await settled({ max: ARRIVE_MS + (early ? READY_MS : 0), panes: false, until: `!__cmwSteps().moving && Math.abs(__cmwSvX() - ${sc.land}) < 1e-6` });
  await ev(`(__ac.rest = performance.now() - __ac.press, 1)`);
  await settled({ max: 5000, panes: false, until: `performance.now() - __ac.press > __ac.rest + ${REST_AFTER_MS}` });
  const r = await ev(`(() => { const R = __ac, t0 = R.press, end = R.rest + ${REST_AFTER_MS}, moved = R.ticks.find(([, x]) => x !== R.x0);
    return { pressed: true, early: ${early}, readyAtPress: R.readyAtPress, readyMs: Math.round(t0), frame0: moved ? Math.round(moved[0]) : null, rested: Math.round(R.rest), x: __cmwSvX(),
      links: R.links.filter(([t]) => t <= end).map(([t, h]) => [Math.round(t), h]),
      long: R.long && R.long.filter(([a]) => a >= t0 - 5 && a - t0 <= end).map(([a, d]) => [Math.round(a - t0), Math.round(d)]),
      fresh: [...R.all].filter(([, t]) => t >= t0 && t - t0 <= end).map(([k, t]) => [Math.round(t - t0), k]),
      times: ${early} ? { pressToMotion: moved ? Math.round(moved[0]) : null, loadToMotion: moved ? Math.round(t0 + moved[0]) : null, readyAt: R.readyAt != null ? Math.round(R.readyAt) : null, firstReady: Math.round(__cmwSteps().firstReady) || null } : undefined,
      near: [...R.all].filter(([, t]) => t >= t0 - ${NEAR_MS} && t < t0).map(([k, t]) => [Math.round(t - t0), k]) }; })()`);
  r.renderer = await renderer();
  r.dpr = await ev('devicePixelRatio');
  r.load = +os.loadavg()[0].toFixed(2);
  return r;
}
const judged = (r) => (!r.renderer || /llvmpipe/.test(r.renderer)) && r.load < LOAD_MAX;
const worst = (r) => (r.long || []).reduce((m, [, d]) => Math.max(m, d), 0);
info.scenes = {};
try {
  for (const sc of SCENES) {
    const I = info.scenes[sc.id] = {};
    // (the fix: the rows)
    const r = I.fix = await pressCold(sc, null);
    ok(`${sc.name}: control: the press is made at ready, and the thread moves and rests on plane ${sc.land}`, r.pressed && r.frame0 != null && Math.abs(r.x - sc.land) < 1e-6, r);
    if (!r.pressed) continue;
    ok(`${sc.name}: R2: no program is linked from the press to ${REST_AFTER_MS} ms after the rest`, r.links.length === 0, r.links);
    ok(`${sc.name}: R4: no pipeline state is first drawn from the press to ${REST_AFTER_MS} ms after the rest`, r.fresh.length === 0, r.fresh);
    if (judged(r)) {
      ok(`${sc.name}: R1: the press moves the thread within ${PRESS_MOVE_MS[sc.id]} ms`, r.frame0 <= PRESS_MOVE_MS[sc.id], { frame0: r.frame0 });
      ok(`${sc.name}: R3: no task over ${BUILD_MS} ms starts from the press to ${REST_AFTER_MS} ms after the rest`, worst(r) <= BUILD_MS, r.long);
      const at = `${sc.id}@${r.dpr}`;
      if (COLD) {
        // (the same scene again, in the cache this page filled: the ratio's denominator)
        const again = I.reload = await pressCold(sc, null, { readyOnly: true }), bar = READY_COLD_RATIO[at];
        const ratio = again.pressed ? +(r.readyMs / again.readyMs).toFixed(3) : null;
        I.ready = { coldMs: r.readyMs, reloadMs: again.readyMs, ratio };
        if (!again.pressed) ok(`${sc.name}: control: the scene loaded again reads ready`, false, again);
        else if (!judged(again)) noCheck.push({ name: `${sc.name}: ready, cold, over the reload`, why: `the reload's renderer ${again.renderer || '(not read)'}, 1-minute load ${again.load} (judged on llvmpipe under ${LOAD_MAX})`, got: I.ready });
        else if (!bar) noCheck.push({ name: `${sc.name}: ready, cold, over the reload`, why: `no bar at dpr ${r.dpr}`, got: I.ready });
        else ok(`${sc.name}: ready, cold: the page reads ready within ${bar} times the ready of the same scene loaded again in the cache it filled`, ratio <= bar, I.ready);
      } else {
        const bar = READY_WARM_MS[at];
        if (!bar) noCheck.push({ name: `${sc.name}: the ready bar`, why: `no warm bar at dpr ${r.dpr}`, got: { readyMs: r.readyMs } });
        else ok(`timing: ${sc.name}: ready, warm cache: the page reads ready within ${bar} ms of its start`, r.readyMs <= bar, { readyMs: r.readyMs });
        noCheck.push({ name: `${sc.name}: ready, cold, over the reload`, why: `no cold driver cache (MESA_SHADER_CACHE_DIR ${COLD_DIR ? `holds ${info.cache.start} bytes` : 'unset'}): the suite's cold run judges it`, got: { readyMs: r.readyMs } });
      }
    } else noCheck.push({ name: `${sc.name}: R1, R3 and the ready bars`, why: `renderer ${r.renderer || '(not read)'}, 1-minute load ${r.load} (judged on llvmpipe under ${LOAD_MAX})`, got: { frame0: r.frame0, worst: worst(r), readyMs: r.readyMs } });
    // (the must-fails)
    const off = I.warmMaskOff = await pressCold(sc, { warmMask: false });
    ok(`${sc.name}: must-fail: with the landing's mask left out of the warm-up, a pipeline state is first drawn in the press's window (R4 red)`, off.pressed && off.fresh.length > 0, off);
    if (off.pressed && judged(off) && COLD) ok(`${sc.name}: must-fail: with the landing's mask left out of the warm-up, a task over ${BUILD_MS} ms starts in the press's window (R3 red)`, worst(off) > BUILD_MS, off.long);
    else if (off.pressed) noCheck.push({ name: `${sc.name}: must-fail R3`, why: `${COLD ? '' : 'no cold driver cache: the suite\'s cold run judges it; '}renderer ${off.renderer || '(not read)'}, 1-minute load ${off.load}`, got: worst(off) });
    const all = I.warmMaskAll = await pressCold(sc, { warmMaskAll: true });
    ok(`${sc.name}: must-fail: with the landing's mask drawn writing every channel, its alpha-only state is first drawn in the press's window (R4 red)`, all.pressed && all.fresh.some(([, k]) => / 0001 /.test(k)), all);
    const up = I.invUpOff = await pressCold(sc, { invUpWarm: false });
    ok(`${sc.name}: must-fail: with the upsample left out of the warm-up, a program is linked in the press's window (R2 red)`, up.pressed && up.links.length > 0, up);
  }
  // (the Mountain King pressed early: the rows over its motion, from its first moved frame)
  const mk = SCENES.find((x) => x.id === 'mk'), e = info.scenes.mk.early = await pressCold(mk, null, { early: true });
  const inMotion = (a) => (a || []).filter(([t]) => e.frame0 != null && t >= e.frame0);
  e.motion = { links: inMotion(e.links), fresh: inMotion(e.fresh), long: inMotion(e.long) };
  ok(`${mk.name}, pressed early: control: the press is made before ready, and the thread moves and rests on plane ${mk.land}`, e.pressed && e.readyAtPress === false && e.frame0 != null && Math.abs(e.x - mk.land) < 1e-6, e);
  if (e.pressed) {
    ok(`${mk.name}, pressed early: E2: no program is linked from its first moved frame to ${REST_AFTER_MS} ms after the rest`, e.motion.links.length === 0, e.motion.links);
    ok(`${mk.name}, pressed early: E4: no pipeline state is first drawn from its first moved frame to ${REST_AFTER_MS} ms after the rest`, e.motion.fresh.length === 0, e.motion.fresh);
    const w = worst({ long: e.motion.long });
    if (judged(e)) ok(`timing: ${mk.name}, pressed early: no task over ${BUILD_MS} ms starts from its first moved frame to ${REST_AFTER_MS} ms after the rest`, w <= BUILD_MS, { frame0: e.frame0, long: e.motion.long });
    else noCheck.push({ name: `${mk.name}, pressed early: the task row`, why: `renderer ${e.renderer || '(not read)'}, 1-minute load ${e.load} (judged on llvmpipe under ${LOAD_MAX})`, got: { frame0: e.frame0, worst: w } });
  }
} finally {
  if (COLD_DIR && fs.existsSync(COLD_DIR)) info.cache.end = duOf(COLD_DIR);
  if (OWN_DIR) fs.rmSync(COLD_DIR, { recursive: true, force: true });
}
return { pass: fails.length === 0, fails, noCheck, info };
