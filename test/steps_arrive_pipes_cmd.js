// The first frames at rest on the plane a glide lands on draw with no pipeline state that no draw before the glide made
// (#3627). A renderer that makes a draw's machine code at its first use in a state (llvmpipe: a fragment shader variant
// for each program, write mask, blending, target and vertex layout; Metal: a render pipeline) holds the frame that first
// draws in that state: on lavapipe with a cold shader cache the landing's frames took 1.5-2 s, Inside regions drawing the
// plane's exact colour with the colour alone written and the regions' fills with the alpha alone (the regions' mask,
// svMask), Everywhere the plane's exact colour at all. The warm-up at rest (19-steps-warm.js) draws them beforehand, one
// draw in each state, into a frame no pane shows.
// A recorder installed before the page's own scripts (Page.addScriptToEvaluateOnNewDocument) keys each draw into the
// default framebuffer (FBO draws aside: their targets' formats are the scratch's own) by its program (the fragment
// shader's source, hashed), the colour write mask, blending (on, its functions and equations), instancing and the depth
// and stencil tests, and tells a draw of an animation frame (requestAnimationFrame's callbacks: the panes' frames) from
// the others (the warm-up's idle steps and timers). From the page's start: each key with the time of its first draw.
// - z³ on a disc about 0 and a small disc about 1.4 (steps_opacity_cmd.js's scene), plane w₁ pressed before the page is
//   ready (control: ready false, the press behind the Play gate), Inside regions and Everywhere: every key the glide's
//   moving frames draw (#3630: its carried colour's and inverse programs), and every key the animation frames draw from
//   the first frame on w₁ to 1.5 s after the thread rests there, was drawn before the glide's first moving frame;
// - z³ then z + 1 (planes z, w₁, w₂), the thread at rest on w₁, Inside regions, no press: once the warm-up's jobs are done
//   (__cmwSteps().invWarm), a press to each plane next to the thread (w₂; on a page of its own, z) glides and lands with
//   every key its moving frames, and its frames from the first there to 1.5 s after rest, draw drawn before the press.
// - Inside regions, w₁ pressed before ready, once the warm-up has drained: each inverse program a frame drew with the colour or
//   the alpha alone written was drawn with all four too (the warm-up's last jobs, the frames' own states, plain);
// - the Mountain King (example 15), Inside regions and Everywhere, Play pressed in the first tick that reads ready: Inside
//   regions, no state its frames draw in the first REST_MS of motion is first drawn after the press (every program and
//   state the press's frames draw is warm by ready, rvC's rule on #3668, but the one compile in flight); in each, no fence
//   (GLR.gpuDone's, GLR.warmVariant's) of a job of the warm-up's tier 1 or 2 is pending in that tick (ready counts them
//   until their draws have run, so the press's frame waits for none of them); a fence's job is the one the queue
//   (__cmwSteps().invJobs) lost or changed as it was made; and before ready, with the warm-up's queue built, one read of
//   Play's gauge (__cmwSteps().ready: svReady with svInvCount, svInvTier and first) takes GAUGE_READ_MS or less, the
//   median of GAUGE_READS reads; Inside regions, where links run in the background, GLR.warmProgState of the colour plot's
//   program reads 'pending' while it links, then 'ready'; Everywhere, with every draw keyed (framebuffer draws included:
//   the draw framebuffer's format, the mode, the depth function and write, cull and polygon offset), until the Play has
//   ended (control): no state is first drawn after the press on its glide to w₁ (the bar), and past w₁, where w₂'s glide
//   is drawn by the carried meshes at half resolution, only CROSS_KEYS are, and no interval between two frames is over
//   CROSS_MS. Those two are ratchets on #3724's crossing (the list only shrinks, the bound only falls): an allowlist, a
//   deviation from rvC's rule of none, by rvC's ruling 7784083935 on #3698. In each scope, around that tick (the press is
//   at it): no main-thread task of 300 ms or more from READY_WIN_MS before it to the start of the glide's first frame (its
//   animation frame's task; rvC 7810136811; AFTER_MS after it where none came) but for the link waits in it and the task
//   that holds the example's first picture's copy (long tasks, PerformanceObserver; the waits, the link reads' on
//   GLR.profile()'s records under ?glprof, finishLink's and finishInv's, and the recorder's own keying of a draw, whose
//   queries are the first to wait for a link; the task, found by its copy, renderColor's first after the example's load,
//   left out whole, its copy ratcheted at FIRST_PIC_MS, #3778), and, where the page has no KHR_parallel_shader_compile,
//   none over its scope's LINK_TASK_MS with them (a ratchet of #3753's, falling to 300 ms); no draw state first drawn by a
//   pane's frame in the READY_WIN_MS before it (every draw keyed), nor, Inside regions, by the regions' mask's frames
//   after the first picture's (the frames whose copy to the pane comes from svMask; the first picture's is a first visit),
//   wherever they fall; Inside regions, no draw state, framebuffer draws included, first drawn from the press to REST_MS
//   past the glide's first frame but FIRST_KNOWN's while its first draw waits under FIRST_WAIT_MS (a ratchet, #3779); each
//   mask frame's copy recorded with what the warm-up had on the GPU; no fence of the warm-up's tier 1 or 2 signalled more
//   than 100 ms after ready (#3668's honest ready; one settled at its cap is reported, not counted); and no copy to the
//   left pane from FLIP_MS before it to the start of the glide's first frame over FLIP_BAR, its scope's (the ordinary
//   copies' max + 20 ms on lavapipe; control: ORDINARY_N copies at rest after the Play timed; rvC 7797041928). Then each
//   scope again with the glides' frames forced to half resolution (__cmwSteps({ half: true })): the same rows but the
//   gauge's, the two ratchets and those around the tick;
// - the Mountain King, Inside regions, the plots' job (under) reading its colour plot's program as still linking (the page's
//   GLR.warmProgState 'pending', GLR.warmProg null): it stays queued with no variants kept and first counts it; once that
//   program reads as linked, the job warms it at the colour alone, blended, and leaves the queue; reading it as never asked for
//   ('none'), the job leaves the queue and ready reads true without it, and once that program has linked, the queue made
//   again under the same key warms it (the job that skipped it is not memo-done); while it waits, the jobs after it go on;
// - the Mountain King, Inside regions, on a fixed glide clock (its frames between two planes many, so the plots' layer is kept
//   and drawn back, GLR.layerDraw's invUp), Play pressed at ready: no state first drawn after the press within REST_MS of the
//   glide's time, and each state svPlotsUnderFaded draws there one the plots' job warmed;
// - in each of those pages, the warm-up's variants go one at a time: each GLR.warmVariant call is made with no warm fence
//   pending (GLR.warmStats().pending 0), so a frame that waits for the GPU waits for one compile at most;
// - at rest, the warm-up done, a warm fence held pending (GLR.warmFenceTest's stuck fence, settling at FENCE_MS): a redraw
//   nothing asked for (a test hook's, no input) copies nothing to the pane while the fence is pending, and copies once it
//   has settled (GLR.blit, the frame's copy); a wheel over the left pane while it is pending has its frame copied at once.
// - Inside regions, w₁ pressed before ready, then at rest on w₁ the scope switched to Everywhere and z pressed at once, on a page
//   with no recorder (long tasks by PerformanceObserver, from the switch to SWITCH_REST_MS after the glide back lands):
//   once the warm-up's queue has drained, its last jobs (the frames' own states of the planes next to the thread, plain)
//   among them, no main-thread task of SWITCH_MAX_MS or more; with the queue held right after the landing (the hook's
//   warmInv: false, so those last jobs never run: the window from a cold landing to their turn), none over RESIDUAL_MS, a
//   ratchet at the measured value (base 36eb50fc9: 1.39-2.18 s; the target is 500 ms).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
// (the gauge's reads timed per Mountain King page, and the bound on their median, ms)
const GAUGE_READS = 50, GAUGE_READ_MS = 1;
// (how long the plots' job is watched with its program still linking, ms)
const PLOT_HELD_MS = 2000;
// (the fixed glide clock's ms a frame, for the glide that draws its plots' layer back)
const CLOCK_MS = 40;
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const READY_MS = 90000;     // the longest the page takes to be ready (a cold shader cache on lavapipe: about 25 s)
// (#3724's crossing into w₂'s glide, Everywhere: the carried meshes' layer draws (carryDraw, its sheet passes, plain and
// with polygon offset) into the half layer's framebuffer, and the layer's composite; its frame's bound, ms; and the most a
// Play pressed at ready may take to end, ms)
const CROSS_KEYS = [
  'fs82449#16518947 8.8.35863DS 1111 noblend m4 inst depth515w   ', 'fs77711#83adfac9 8.8.35863DS 0000 noblend m4 inst depth515w   ',
  'fs85751#a801fcca 8.8.35863DS 1111 noblend m4 inst depth514w   ', 'fs82449#16518947 8.8.35863DS 1111 noblend m4 inst depth515w   poff',
  'fs77711#83adfac9 8.8.35863DS 0000 noblend m4 inst depth515w   poff', 'fs85751#a801fcca 8.8.35863DS 1111 noblend m4 inst depth514w   poff',
  'fs867#308545fe default 1111 1/771/1/771/32774/32774 m4 flat    '];
const CROSS_MS = 8500, PLAY_MS = 60000;
// (the windows around ready of the rows on long tasks, first draws and the copies at the flip, ms)
const READY_WIN_MS = 3500, AFTER_MS = 400, FLIP_MS = 300;
// (the bound on the longest task with its link waits per scope, a ratchet of #3753's that only falls, to 300 ms: on lavapipe
// in six runs of the combined head, Inside regions 4.0-4.1 s and Everywhere 2.1-2.3 s, each rounded up to the next 0.5 s;
// the copies at the flip's
// bar per scope, rvC 7797041928; the ordinary copies timed at rest)
const LINK_TASK_MS = { in: 4500, all: 2500 }, FLIP_BAR = { in: 139, all: 200 }, ORDINARY_N = 30;
// (the example's first picture's copy to the pane, which waits for that picture's first pipeline builds: 132-206 ms in this
// suite's runs on lavapipe (llvmpipe, Vulkan 1.4.318) and 75 ms, a ratchet that only falls, #3778 (whose CPU profiles, which
// slow the page, read 1.4-1.6 s). Row 1 leaves the task that holds it out by its marker)
const FIRST_PIC_MS = 280;
// (the states a press at ready, Inside regions, first draws from the press to REST_MS past its glide's first frame that are
// known and pre-existing: the map cache's point pass into an RG32F texture, first drawn 32-38 ms after the press on head, on
// integration 7f39ed382 and on 87f78f70a; #3779. The list only shrinks)
const FIRST_KNOWN = ['fs222#8ee0241c 32.0.5126 1111 noblend m0 inst    '];
// (a known key is left out only while its first draw waits less than a frame: one that waits FIRST_WAIT_MS or more is #3698's
// own first-use claim's, to be warmed)
const FIRST_WAIT_MS = 16.7;
const REST_MS = 1500;       // the frames after the thread rests on the plane that count as its landing's (the hand-over's fade)
const FENCE_MS = 1200;      // the held fence's settling, under the app's longest deferral of a frame (2 s)
const FRAME_MS = 400;       // how soon a frame drawn at once is copied (a frame of the left pane at rest, on lavapipe)
const SWITCH_REST_MS = 3000; // the frames after the glide back lands that count as the switch's
const SWITCH_MAX_MS = 1000;  // the longest task after a switch of scope once the warm-up has drained (#3627's bar)
const RESIDUAL_MS = 2200;    // the same inside the window before the warm-up's last jobs (a ratchet: lower it, never raise it; target 500)
await view(1200, 800, false, false);
// (the recorder: window.__pk = { keys: Map key -> { t, raf }, raf: whether an animation frame runs now })
const RECORDER = `(() => {
  if (!/[?&]pk=1/.test(location.search)) return;
  const R = window.__pk = { keys: new Map(), inRaf: 0, readyAt: null };
  const raf = window.requestAnimationFrame;
  window.requestAnimationFrame = function (cb) { return raf.call(window, function (t) { R.inRaf++; R.fid = t; try { return cb(t); } finally { R.inRaf--; } }); };
  const P = WebGL2RenderingContext.prototype, labels = new WeakMap();
  // (each shader's type as it was created, read without asking the context: a query of an unlinked program's shader waits
  // for its compile, which the recorder would then time as the page's)
  const types = new WeakMap(), cs = P.createShader;
  P.createShader = function (type) { const sh = cs.apply(this, arguments); if (sh) types.set(sh, type); return sh; };
  const label = (gl, p) => {
    if (!p) return 'none';
    let l = labels.get(p);
    if (l) return l;
    // (a program object first drawn after a press at ready: its label, ms from the press and its drawer, R.newProgs)
    const t0 = performance.now(), late = !!(R.g && R.g.pressAt != null && t0 >= R.g.pressAt);
    let h = 0, n = 0;
    for (const s of gl.getAttachedShaders(p) || []) {
      const src = gl.getShaderSource(s) || '';
      if (types.has(s) ? types.get(s) !== gl.FRAGMENT_SHADER : src.includes('gl_Position')) continue;
      n = src.length;
      for (let i = 0; i < src.length; i++) h = (h * 31 + src.charCodeAt(i)) | 0;
    }
    l = 'fs' + n + '#' + (h >>> 0).toString(16);
    labels.set(p, l);
    if (late && R.newProgs.length < 40) R.newProgs.push([l, Math.round(t0 - R.g.pressAt), Math.round(performance.now() - t0), (String(new Error().stack).split('\\n').slice(3, 7).map((x) => x.trim().replace(/^at /, '').replace(/ \\(.*\\)$/, '')).join(' < '))]);
    return l;
  };
  const keyOf = (gl, inst) => {
    if (gl.getParameter(gl.FRAMEBUFFER_BINDING)) return null;
    const b = gl.isEnabled(gl.BLEND);
    return [label(gl, gl.getParameter(gl.CURRENT_PROGRAM)), Array.from(gl.getParameter(gl.COLOR_WRITEMASK)).map(Number).join(''),
      b ? [gl.BLEND_SRC_RGB, gl.BLEND_DST_RGB, gl.BLEND_SRC_ALPHA, gl.BLEND_DST_ALPHA, gl.BLEND_EQUATION_RGB, gl.BLEND_EQUATION_ALPHA].map((q) => gl.getParameter(q)).join('/') : 'noblend',
      inst ? 'inst' : 'flat', gl.isEnabled(gl.DEPTH_TEST) ? 'depth' : '', gl.isEnabled(gl.STENCIL_TEST) ? 'stencil' : ''].join(' ');
  };
  // (every draw's state, framebuffer draws included: the draw framebuffer's colour format and depth or stencil, kept per
  // framebuffer, the mode, the depth test's function and write, cull and polygon offset; R.all: key -> { t, raf, x, play },
  // x the thread's place and play whether Play runs as it was first drawn)
  R.all = new Map();
  const fbs = new WeakMap();
  const fbOf = (gl) => {
    const fb = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
    if (!fb) return 'default';
    if (fbs.has(fb)) return fbs.get(fb);
    const q = (att, pn) => { try { return gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER, att, pn); } catch (e) { return 'x'; } };
    const none = (att) => q(att, gl.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE) === gl.NONE;
    const A = gl.COLOR_ATTACHMENT0, col = none(A) ? 'nocol' : [q(A, gl.FRAMEBUFFER_ATTACHMENT_RED_SIZE), q(A, gl.FRAMEBUFFER_ATTACHMENT_ALPHA_SIZE), q(A, gl.FRAMEBUFFER_ATTACHMENT_COMPONENT_TYPE)].join('.');
    const d = !none(gl.DEPTH_STENCIL_ATTACHMENT) ? 'DS' : !none(gl.DEPTH_ATTACHMENT) ? 'D' : '';
    fbs.set(fb, col + d);
    return col + d;
  };
  const allOf = (gl, mode, inst) => {
    const b = gl.isEnabled(gl.BLEND);
    return [label(gl, gl.getParameter(gl.CURRENT_PROGRAM)), fbOf(gl), Array.from(gl.getParameter(gl.COLOR_WRITEMASK)).map(Number).join(''),
      b ? [gl.BLEND_SRC_RGB, gl.BLEND_DST_RGB, gl.BLEND_SRC_ALPHA, gl.BLEND_DST_ALPHA, gl.BLEND_EQUATION_RGB, gl.BLEND_EQUATION_ALPHA].map((q) => gl.getParameter(q)).join('/') : 'noblend',
      'm' + mode, inst ? 'inst' : 'flat', gl.isEnabled(gl.DEPTH_TEST) ? 'depth' + gl.getParameter(gl.DEPTH_FUNC) + (gl.getParameter(gl.DEPTH_WRITEMASK) ? 'w' : '') : '',
      gl.isEnabled(gl.STENCIL_TEST) ? 'stencil' : '', gl.isEnabled(gl.CULL_FACE) ? 'cull' : '', gl.isEnabled(gl.POLYGON_OFFSET_FILL) ? 'poff' : ''].join(' ');
  };
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
    const f = P[k];
    P[k] = function (mode) {
      const t0 = performance.now();
      const key = keyOf(this, /Instanced/.test(k));
      if (key && !R.keys.has(key)) R.keys.set(key, { t: performance.now(), raf: R.inRaf > 0 });
      if (key && R.inUnder) R.underKeys.add(key);
      // (while R.watchPlots, an animation frame's draws made within svPlotsUnderFaded, each key's first time; layerDraw's among them)
      if (key && R.watchPlots && R.inRaf > 0) { const st = String(new Error().stack); if (st.includes('svPlotsUnderFaded')) { if (!R.plotKeys.has(key)) R.plotKeys.set(key, performance.now()); if (st.includes('layerDraw')) R.layerKeys.add(key); } }
      const all = allOf(this, mode, /Instanced/.test(k)), fresh = !R.all.has(all);
      if (fresh) {
        const s = typeof __cmwSteps === 'function' ? __cmwSteps() : null;
        R.all.set(all, { t: performance.now(), raf: R.inRaf > 0, f: R.inRaf > 0 ? R.fid : null, x: typeof __cmwSvX === 'function' ? __cmwSvX() : null, play: !!(s && s.play) });
      }
      // (a draw of 50 ms or more, R.slow, apart from the recorder's own keying before it: 'draw' the page's call, 'rec' the
      // recorder's)
      const t1 = performance.now();
      try { return f.apply(this, arguments); } finally {
        const d = performance.now() - t1;
        // (a key's first draw: how long the page's call took, its ms)
        if (fresh) R.all.get(all).ms = d;
        if (R.slow && R.slow.length < 400) { if (d >= 50) R.slow.push([t1, d, 'draw ' + all.split(' ')[0]]); if (t1 - t0 >= 50) R.slow.push([t0, t1 - t0, 'rec ' + all.split(' ')[0]]); }
      }
    };
  }
  // each rAF tick: the glide towards plane R.to (R.press(i) before the press): its first moving frame (anim), its first
  // frame on the plane (arrive), and when the thread rests there (rest: not moving, ready, the view fixed)
  R.g = null;
  // (when the suite loaded its example, R.exAt: that page's first picture is the first after it)
  R.exAt = 0;
  R.firstPic = null;
  R.press = (i) => { R.g = { to: i, press: performance.now(), ready: __cmwSteps().ready.ready, gating: null, anim: null, arrive: null, rest: null }; };
  // (after the press: whether it waits behind the Play gate)
  R.pressed = () => { R.g.gating = __cmwSteps().gating; };
  const tick = () => {
    const g = R.g;
    if (typeof __cmwSteps === 'function') { const s = __cmwSteps(), now = performance.now(); if (R.readyAt == null && s.ready.ready) R.readyAt = now; }
    if (g && typeof __cmwSteps === 'function') {
      const s = __cmwSteps(), now = performance.now();
      if (g.anim == null && s.anim && s.stage !== g.to) g.anim = now;
      if (g.anim != null && g.arrive == null && s.stage === g.to) g.arrive = now;
      if (g.arrive != null && g.rest == null && !s.moving && s.ready.ready && typeof __cmwSvFixed === 'function' && __cmwSvFixed()) g.rest = now;
      // (a Play pressed at ready: the longest interval between two animation frames from its press until it has ended,
      // gap, and where it ended, at)
      // (a Play pressed at ready: its first frame whose place has moved from the press's, move)
      if (g.pressAt != null && g.move == null && typeof __cmwSvX === 'function' && __cmwSvX() !== g.x0) g.move = now;
      if (g.pressAt != null && g.played == null) {
        if (g.last != null && now - g.last > (g.gap || 0)) { g.gap = now - g.last; g.gapAt = __cmwSvX(); }
        g.last = now;
        if (now - g.pressAt > 500 && !s.play && !s.moving) g.played = now;
      }
    }
    raf.call(window, tick);
  };
  raf.call(window, tick);
  // the keys the animation frames first drew in [a, b), and whether each was drawn before t0
  // GLR.warmVariant's calls, each with the warm fences pending as it was made (GLR.warmStats), and GLR.blit's copies to a
  // pane, each with its time; wrapped once GLR is up (R.hook())
  // (each link's status read, getProgramParameter's LINK_STATUS and getShaderParameter's COMPILE_STATUS: [start, ms], the
  // main thread's wait for a link, R.linkW; every other such call of the context's, or a 2-D copy, of 50 ms or more, R.slow:
  // [start, ms, name], what a long task holds; and whether the page got KHR_parallel_shader_compile, R.pcExt, null where it
  // never asked)
  R.linkW = []; R.slow = []; R.pcExt = null; R.newProgs = [];
  const timed = (O, k) => { const f = O[k]; if (typeof f !== 'function') return;
    O[k] = function (a, pn) { const t = performance.now(); try { return f.apply(this, arguments); } finally {
      const d = performance.now() - t;
      if ((k === 'getProgramParameter' && pn === this.LINK_STATUS) || (k === 'getShaderParameter' && pn === this.COMPILE_STATUS)) R.linkW.push([t, d]);
      else if (d >= 50 && R.slow.length < 400) R.slow.push([t, d, k]); } }; };
  // (the calls that can wait for the GPU process: a query, a read back, a sync, an upload, a link or a compile)
  for (const k of ['getProgramParameter', 'getShaderParameter', 'getError', 'readPixels', 'finish', 'flush', 'clientWaitSync', 'getSyncParameter', 'getBufferSubData', 'getQueryParameter',
    'linkProgram', 'compileShader', 'texImage2D', 'texSubImage2D', 'bufferData', 'bufferSubData', 'useProgram', 'getUniformLocation', 'getAttribLocation', 'getActiveUniform']) timed(P, k);
  // (a WebGL 1 context's link and compile status reads too: the prestart's programs link in one, and its waits are link waits)
  for (const k of ['getProgramParameter', 'getShaderParameter']) timed(WebGLRenderingContext.prototype, k);
  timed(CanvasRenderingContext2D.prototype, 'drawImage');
  { const ge = P.getExtension;
    P.getExtension = function (n) { const e = ge.apply(this, arguments); if (n === 'KHR_parallel_shader_compile') R.pcExt = !!e; return e; }; }
  R.calls = []; R.blits = []; R.blitMs = []; R.maskF = new Set(); R.maskB = []; R.fences = new Set(); R.settled = []; R.prev = []; R.lt = [];
  R.lastJob = null; R.inUnder = false; R.underKeys = new Set(); R.watchPlots = false; R.plotKeys = new Map(); R.layerKeys = new Set();
  // (the long tasks from the page's start: [start, ms])
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) R.lt.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true }); } catch (e) { R.lt = null; }
  // the warm-up's queue as each frame and each fence left it ([job, its JSON]), and the tier of the job a fence is made for, from the
  // queue alone (the tier table of svInvTier's comment, at rest with no press waiting): the job gone from the queue since, else the
  // job changed since (its frame drawn, its variants shifted); 'out' when none moved, a fence made outside the queue
  R.snap = () => { try { R.prev = __cmwSteps().invJobs.map((j) => [j, JSON.stringify(j)]); } catch (e) { R.prev = []; } };
  R.tierOf = (j) => {
    if (j.mask) return 1;
    if (j.under) return 2;
    if (j.scope || j.layer || j.half || j.plain || j.plot) return 3;
    const s = __cmwSteps(), P = s.planes, i = Math.max(0, Math.min(P.length - 1, Math.round(s.x)));
    return (j.u != null ? j.b === P[i + 1] : !!j.land) ? 2 : 3;
  };
  R.tag = () => {
    let now = null;
    try { now = new Set(__cmwSteps().invJobs); } catch (e) { return 'out'; }
    const gone = R.prev.find(([j]) => !now.has(j)), changed = R.prev.find(([j, js]) => now.has(j) && JSON.stringify(j) !== js);
    const hit = gone || changed;
    R.lastJob = hit ? hit[0] : null;
    const tier = hit ? R.tierOf(hit[0]) : 'out';
    R.snap();
    return tier;
  };
  R.hook = () => {
    if (R.hooked || !window.GLR || !GLR.blit) return !!R.hooked;
    const wv = GLR.warmVariant, bl = GLR.blit, gd = GLR.gpuDone, wf = GLR.warmFence;
    // (GLR.gpuDone's and GLR.warmVariant's fences pending, each with its time and its job's tier: kept until its promise settles)
    // (and each fence's settling, R.settled: [submit, settle, tier, signalled (its promise's true)], GLR.warmFence's too)
    const settle = (e, p) => Promise.resolve(p).then((v) => { R.fences.delete(e); R.settled.push([e.t, performance.now(), e.tier, v === true]); });
    if (gd) GLR.gpuDone = function () { const t = R.tag(), p = gd.apply(this, arguments), e = { t: performance.now(), tier: t }; R.fences.add(e); settle(e, p); return p; };
    if (wf) GLR.warmFence = function () { const t = R.tag(), p = wf.apply(this, arguments), e = { t: performance.now(), tier: t }; R.fences.add(e); settle(e, p); return p; };
    const snapLoop = () => { R.snap(); requestAnimationFrame(snapLoop); };
    requestAnimationFrame(snapLoop);
    // (the keys the plots' job, under, warms: its warmVariant calls' draws)
    if (wv && GLR.warmStats) GLR.warmVariant = function () {
      R.calls.push(GLR.warmStats().pending);
      const t = R.tag();
      R.inUnder = !!(R.lastJob && R.lastJob.under);
      let p;
      try { p = wv.apply(this, arguments); } finally { R.inUnder = false; }
      const e = { t: performance.now(), tier: t };
      R.fences.add(e);
      settle(e, p);
      return p;
    };
    // (each copy to a pane: its time, and R.blitMs [time, ms])
    // (a copy of the regions' mask's frame, R.maskB: its time and ms, the warm fences then pending ([tier, ms pending]), the
    // tier of the warm-up's job on the GPU (__cmwSteps().flushJob), and whether a warm variant or a link fence was pending)
    GLR.blit = function () {
      const t = performance.now(), st = R.inRaf > 0 ? String(new Error().stack || '') : '', mask = /svMask/.test(st);
      R.blits.push(t);
      // (a Play pressed at ready: the start of the task, its animation frame's, that copies the glide's first frame, glide0)
      if (R.g && R.g.pressAt != null && R.g.glide0 == null && /svRenderMoving/.test(st)) R.g.glide0 = R.fid;
      // (the example's first picture's copy to the pane, renderColor's after the example's load: its time, R.firstPic, and
      // below its ms; #3778)
      const pic = R.exAt > 0 && !R.firstPic && t >= R.exAt && /renderColor/.test(st);
      if (pic) R.firstPic = { t };
      let m = null;
      if (mask) {
        R.maskF.add(R.fid);
        let flush = null;
        try { const s = __cmwSteps(), j = s.flushJob; flush = j ? s.tierOf(j) : null; } catch (e) { flush = 'x'; }
        m = { t, fences: [...R.fences].map((e) => [e.tier, Math.round(t - e.t)]), flush, warm: !!(GLR.warmPending && GLR.warmPending()), link: !!(GLR.linkPending && GLR.linkPending()) };
        R.maskB.push(m);
      }
      try { return bl.apply(this, arguments); } finally { const d = performance.now() - t; R.blitMs.push([t, d]); if (m) m.ms = d; if (pic) R.firstPic.ms = d; }
    };
    return (R.hooked = true);
  };
  R.newIn = (a, b, t0) => [...R.keys].filter(([, v]) => v.raf && v.t >= a && v.t < b).map(([k]) => k).filter((k) => !(R.keys.get(k).t < t0));
  R.list = () => [...R.keys].map(([k, v]) => [k, Math.round(v.t), v.raf]);
})()`;
await send('Page.addScriptToEvaluateOnNewDocument', { source: RECORDER });
const openScene = async (tag, st, plain = false) => {
  const ns = 'svpk' + tag + Date.now();
  await seed(ns, st);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps${plain ? '' : '&pk=1'}`);
  await settled({ max: 30000, until: plain ? `typeof __cmwSteps === 'function' && !!window.GLR` : `typeof __cmwSteps === 'function' && !!window.GLR && !!window.__pk && __pk.hook()` });
};
// the glide and its landing: the keys its animation frames drew first, from its first moving frame to its first frame on
// the plane (moving) and from there to REST_MS after rest (fresh), each of them not drawn before t0 (-> { g, moving, fresh, n })
const landing = async (to, t0expr) => {
  await settled({ max: READY_MS, until: `!!(__pk.g && __pk.g.rest != null)` });
  await ev(`window.__pkT = performance.now(), 1`);
  await settled({ max: 20000, panes: false, until: `performance.now() - window.__pkT > ${REST_MS}` });
  return ev(`(() => { const g = __pk.g, t0 = ${t0expr}; return { g: { to: g.to, ready: g.ready, gating: g.gating, press: Math.round(g.press), anim: g.anim && Math.round(g.anim), arrive: g.arrive && Math.round(g.arrive), rest: g.rest && Math.round(g.rest) }, moving: __pk.newIn(g.anim, g.arrive, t0), fresh: __pk.newIn(g.arrive, g.rest + ${REST_MS}, t0), n: __pk.keys.size }; })()`);
};
const opacityScene = { v3: true, v4: true, v5: true, v6: true,
  shapes: [{ id: 's2', kind: 'disc', c: [0, 0], r: 1, ci: 0, visible: true }, { id: 's3', kind: 'disc', c: [1.4, 0], r: 0.3, ci: 1, visible: true }],
  steps: [{ type: 'pown', params: { n: 3 }, on: true }], nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 80 } };

// ---- w₁ pressed before the page is ready, Inside regions and Everywhere ----
for (const scope of ['in', 'all']) {
  await openScene(scope, Object.assign({}, opacityScene, { sv: { at: 0, T: 0, scope, surf: 'plane' } }));
  await settled({ max: 30000, until: `!!document.querySelector('#svStrip .sv-plane[data-i="1"]')` });
  const sc = await ev(`__cmwSteps().scope`);
  await ev(`(__pk.press(1), document.querySelector('#svStrip .sv-plane[data-i="1"]').click(), __pk.pressed(), 1)`);
  const r = info[scope] = await landing(1, '__pk.g.anim');
  r.scope = sc;
  ok(`${scope}: control: the scope is the scene's`, sc === scope, sc);
  ok(`${scope}: control: w₁ is pressed before the page is ready (behind the Play gate)`, r.g.ready === false && r.g.gating === true, r.g);
  ok(`${scope}: control: the glide moves before it lands (a first moving frame, then the first frame on w₁)`, r.g.anim != null && r.g.arrive > r.g.anim, r.g);
  r.readyAt = await ev(`__pk.readyAt == null ? null : Math.round(__pk.readyAt)`);
  ok(`${scope}: Play's ready (the gauge with no motion) reads true within ${READY_MS} ms of the page's start, and the press behind the gate has moved`, r.readyAt != null && r.readyAt < READY_MS && r.g.anim != null, { readyAt: r.readyAt, anim: r.g.anim });
  ok(`${scope}: every pipeline state the glide's moving frames draw in was drawn before its first moving frame`, r.moving.length === 0, r.moving);
  // (Inside regions, the press behind the gate: the warm-up's last jobs, plain: each inverse program the landing drew with the
  // colour or the alpha alone, drawn in the frames' own state, all four channels and the same blending, too, once the queue has
  // drained; instanced draws, the forward fills', aside)
  if (scope === 'in') {
    await settled({ max: READY_MS * 2, until: `__cmwSteps().invWarm && !GLR.warmPending()` });
    const lone = r.lone = await ev(`(() => { const ks = [...__pk.keys.keys()].map((k) => k.split(' '));
      return ks.filter((k) => (k[1] === '1110' || k[1] === '0001') && k[2] !== 'noblend' && k[3] !== 'inst')
        .filter((q) => !ks.some((x) => x[0] === q[0] && x[1] === '1111' && x[2] === q[2])).map((k) => k.join(' ')); })()`);
    ok(`${scope}: once the warm-up has drained, each inverse program drawn with the colour or the alpha alone was drawn in all four channels too`, lone.length === 0, lone);
  }
  r.calls = await ev(`__pk.calls.slice()`);
  ok(`${scope}: the warm-up's variants go one at a time (each warmVariant call made with no warm fence pending)`, r.calls.length > 0 && r.calls.every((n) => n === 0), r.calls);
  ok(`${scope}: every pipeline state the landing's frames on w₁ draw in was drawn before the glide's first moving frame`, r.fresh.length === 0, r.fresh);
}

// ---- Play pressed the moment ready reads true: the Mountain King (example 15), on the plane, in each scope ----
// (each scope as it comes, then with the glide's frames forced to half resolution, __cmwSteps({ half: true }): the press's
// glide draws its colour layer's upsample, which the warm-up then makes before ready, svGlideExtra's)
for (const [mk, half] of [['in', false], ['all', false], ['in', true], ['all', true]]) {
  const hf = half ? ', half resolution forced' : '';
  // (?glprof: each link read's wait on GLR.profile()'s records, wait0 and waitMs, which row 1 leaves out)
  await go(`http://localhost:${PORT}/test.html?ns=svpkmk${Date.now()}&lang=en&view=steps&pk=1&glprof`);
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && typeof __cmwExample === 'function' && !!window.GLR && !!window.__pk && __pk.hook()` });
  if (half) await ev('(__cmwSteps({ half: true }), 1)');
  // (Inside regions: GLR.warmProgState of the colour plot's program the page draws last, every 5 ms from the example's load, each change
  // kept: it reads 'pending' while that program links and 'ready' once it has)
  // (whether links run in the background here, KHR_parallel_shader_compile: GLR.parallelCompile)
  if (mk === 'in' && !half) info.parallel = await ev('!!GLR.parallelCompile');
  if (mk === 'in' && !half) await ev(`(() => { const W = window.__wps = { st: null, seq: [] }, dp = GLR.drawColorPlot;
    GLR.drawColorPlot = function (st) { if (st && st.map) W.st = Object.assign({}, st, { standIn: null }); return dp.apply(this, arguments); };
    const iv = setInterval(() => { if (!W.st) return; const s = GLR.warmProgState({ plot: W.st }), L = W.seq[W.seq.length - 1]; if (!L || L[1] !== s) W.seq.push([Math.round(performance.now()), s]); if (performance.now() > 180000) clearInterval(iv); }, 5);
    return 1; })()`);
  await ev(`(__pk.exAt = performance.now(), __cmwExample(15), __cmwSteps({ scope: '${mk}', surf: 'plane', go: 0, now: true }), 1)`);
  // (one read of Play's gauge, svReady with svInvCount, svInvTier and first, with the warm-up's queue as it stands before ready:
  // GAUGE_READS reads back to back, each timed, from one __cmwSteps() result so that only its ready is read)
  await settled({ max: 60000, panes: false, until: `__cmwSteps().invJobs.length >= 3` });
  const gauge = info['gauge read ' + mk] = await ev(`(() => { const s = __cmwSteps(), t = []; for (let k = 0; k < ${GAUGE_READS}; k++) { const a = performance.now(); s.ready; t.push(performance.now() - a); }
    t.sort((x, y) => x - y); return { jobs: s.invJobs.length, ready: s.ready.ready, median: +t[t.length >> 1].toFixed(3), max: +t[t.length - 1].toFixed(3) }; })()`);
  if (!half) ok(`Play's gauge (the Mountain King, ${mk}): one read with the warm-up's queue before ready takes ${GAUGE_READ_MS} ms or less (median of ${GAUGE_READS})`, gauge.jobs >= 3 && gauge.median <= GAUGE_READ_MS, gauge);
  // (the press: the first tick that reads ready and at rest, the click in that tick, so nothing comes between them)
  await ev(`(() => { const tick = () => { const s = __cmwSteps(); if (s.ready.ready && !s.moving && typeof __cmwSvFixed === 'function' && __cmwSvFixed()) { __pk.press(-1); __pk.g.x0 = __cmwSvX(); __pk.g.pressAt = performance.now(); __pk.g.fencesAt = [...__pk.fences].map((e) => [e.tier, Math.round(__pk.g.pressAt - e.t)]); document.querySelector('.sv-play').click(); __pk.g.gating = s.gating; return; } requestAnimationFrame(tick); }; requestAnimationFrame(tick); return 1; })()`);
  await settled({ max: READY_MS * 2, until: `!!(__pk.g && __pk.g.pressAt)` });
  await ev(`window.__pkMk = performance.now(), 1`);
  await settled({ max: 20000, panes: false, until: `performance.now() - window.__pkMk > ${REST_MS}` });
  // (ORDINARY_N copies of the left pane at rest once the Play has ended, each a redraw that changes nothing: the ordinary
  // copies the flip's are read against)
  if (!half) {
    await ev('(__pk.ordFrom = performance.now(), 1)');
    for (let k = 0; k < ORDINARY_N * 3 && (await ev('__pk.blitMs.filter(([b]) => b >= __pk.ordFrom).length')) < ORDINARY_N; k++) {
      await ev('(__cmwSteps({ fix: __cmwSteps().fix }), 1)');
      await ev('new Promise((r) => requestAnimationFrame(() => setTimeout(r, 80)))');
    }
  }
  const r = info['play at ready ' + mk + hf] = await ev(`(() => { const g = __pk.g; return { press: Math.round(g.pressAt), fences: g.fencesAt, fresh: [...__pk.keys].filter(([, v]) => v.raf && v.t >= g.pressAt).map(([k, v]) => [k, Math.round(v.t - g.pressAt)]) }; })()`);
  // (the 3.5 s before ready, unforced: the main thread's long tasks; the draw states a pane's frame first drew, framebuffer
  // draws included (the regions' mask's frame, the frame at the flip); the warm-up's fences of tier 1 or 2, each its submit,
  // settle and whether it signalled (one settled at its cap is not), and the copies to the left pane, timed; the bar for
  // those of the last 300 ms: 50 ms where the copies before the window have a p95 of 30 ms or less, else their max + 20)
  if (!half) {
    const a = info['before ready ' + mk] = await ev(`(() => { const t = __pk.g.pressAt, lt = __pk.lt, end = __pk.g.glide0 != null ? __pk.g.glide0 : __pk.g.move != null ? __pk.g.move : t + ${AFTER_MS};
      // (each long task in the window, to the start of the glide's first frame: its start from ready, its ms, and its ms but the link
      // waits inside it)
      const inWin = lt ? lt.filter(([s, d]) => s + d > t - ${READY_WIN_MS} && s < end) : null;
      // (the link reads' waits, GLR.profile()'s wait0 and waitMs: finishLink's and finishInv's, the prestart's among them)
      const waits = GLR.profile().filter((r) => r.waitMs != null).map((r) => [r.wait0, r.waitMs, r.caller]);
      const linkIn = (s, d) => waits.filter(([w]) => w >= s && w < s + d).reduce((m, [, w]) => m + w, 0);
      // (the first picture's copy, left out of the bar by name and ratcheted on its own, #3778)
      // (the task that holds the example's first picture's copy, by its marker (R.firstPic), left out whole, #3778)
      const fp = __pk.firstPic, picTask = (s, d) => !!fp && fp.t >= s && fp.t < s + d;
      // (the recorder's own keying before a draw, R.slow's 'rec': its queries are the first to wait for a link the page
      // would have waited for in its own link read, so it is a link wait the recorder moved, left out as the others are)
      const recIn = (s, d) => __pk.slow.filter(([w, , n]) => n.startsWith('rec ') && w >= s && w < s + d).reduce((m, [, w]) => m + w, 0);
      const slowIn = (s, d) => __pk.slow.filter(([w]) => w >= s && w < s + d).map(([w, m, k]) => k + ' ' + Math.round(m));
      const long = inWin ? inWin.map(([s, d]) => [Math.round(s - t), Math.round(d), picTask(s, d) ? 0 : Math.round(d - linkIn(s, d) - recIn(s, d)), slowIn(s, d)]) : null;
      const sig = __pk.settled.filter((f) => (f[2] === 1 || f[2] === 2) && f[3] && f[0] < t), last = sig.length ? Math.max(...sig.map((f) => f[1])) : null;
      const capped = __pk.settled.filter((f) => (f[2] === 1 || f[2] === 2) && !f[3] && f[0] < t).length;
      const fresh = [...__pk.all].filter(([, v]) => v.raf && v.t >= t - ${READY_WIN_MS} && v.t < t).map(([k, v]) => [k, Math.round(v.t - t)]);
      // (the mask's frames of the Mountain King's page after its first picture's: the first is a first visit, #3692)
      const mf = [...__pk.maskF].filter((f) => f >= __pk.exAt && f < t).sort((x, y) => x - y), later = new Set(mf.slice(1));
      const mask = [...__pk.all].filter(([, v]) => v.raf && later.has(v.f) && v.t < t).map(([k, v]) => [k, Math.round(v.t - t)]);
      const first = [...__pk.all].filter(([, v]) => v.raf && v.f === mf[0]).map(([k]) => k);
      const maskB = __pk.maskB.filter((m) => m.t < t).map((m) => Object.assign({}, m, { t: Math.round(m.t - t), ms: Math.round(m.ms || 0) }));
      const ord = __pk.blitMs.filter(([b]) => b >= __pk.ordFrom).map(([, d]) => d).sort((x, y) => x - y);
      const p95 = ord.length ? ord[Math.min(ord.length - 1, Math.floor(ord.length * 0.95))] : null, max = ord.length ? ord[ord.length - 1] : null;
      const flip = __pk.blitMs.filter(([b]) => b >= t - ${FLIP_MS} && b < end).map(([b, d]) => [Math.round(b - t), Math.round(d)]);
      return { long, longest: long ? Math.max(0, ...long.map((x) => x[1])) : null, longestBar: long ? Math.max(0, ...long.map((x) => x[2])) : null, pcExt: __pk.pcExt,
        lastSignalled: last == null ? null : Math.round(last - t), capped, fresh, moving: Math.round(end - t), gap: Math.round(__pk.g.gap || 0),
        waits: waits.filter(([w, m]) => m >= 50 && w > t - ${READY_WIN_MS} - 8000 && w < end).map(([w, m, c]) => [Math.round(w - t), Math.round(m), c]),
        firstPic: fp ? { t: Math.round(fp.t - t), ms: fp.ms == null ? null : Math.round(fp.ms) } : null,
        allAfter: [...__pk.all].filter(([, v]) => v.raf && v.t >= t && v.t < t + ${REST_MS} + Math.max(0, end - t)).map(([k, v]) => [k, Math.round(v.t - t), +(v.ms || 0).toFixed(1)]),
        // (the glide's first frame's copy to the pane: when, and its ms, where a first draw's build would be waited for)
        glide0Copy: (() => { const b = __pk.g.glide0 != null ? __pk.blitMs.find(([x]) => x >= __pk.g.glide0) : null; return b ? [Math.round(b[0] - t), Math.round(b[1])] : null; })(),
        maskFrames: mf.map((f) => Math.round(f - t)), mask, firstPicture: first, maskB, newProgs: __pk.newProgs.slice(),
        blit: { n: ord.length, p95: p95 == null ? null : Math.round(p95), max: max == null ? null : Math.round(max), flip } }; })()`);
    ok(`Play pressed at ready (the Mountain King, ${mk}): no main-thread task of 300 ms or more from ${READY_WIN_MS} ms before ready to the start of the glide's first frame, but for the link waits inside it (getProgramParameter's LINK_STATUS, and the recorder's own keying, which waits for them first) and the first picture's copy (#3778)`, !!a && a.long !== null && a.longestBar < 300, a.long);
    // (a ratchet, #3753: the longest such task with its link waits, where links are waited on (no KHR_parallel_shader_compile);
    // the bound only falls, to 300 ms)
    if (a && a.pcExt === false) ok(`Play pressed at ready (the Mountain King, ${mk}): ratchet (#3753, no parallel compile): no main-thread task, link waits included, over ${LINK_TASK_MS[mk]} ms in that window`, a.long !== null && a.longest <= LINK_TASK_MS[mk], { longest: a.longest, long: a.long });
    ok(`Play pressed at ready (the Mountain King, ${mk}): no draw state, framebuffer draws included, is first drawn by a pane's frame in the ${READY_WIN_MS} ms before ready`, !!a && a.fresh.length === 0, a.fresh);
    // (every draw keyed, framebuffer draws included: from the press to REST_MS of motion past the glide's first frame)
    if (mk === 'in') ok(`Play pressed at ready (the Mountain King, ${mk}): no draw state, framebuffer draws included, is first drawn by the press's frames from the press to ${REST_MS} ms past the glide's first frame, but FIRST_KNOWN's, each with a first draw under FIRST_WAIT_MS (a ratchet: #3779's, the list only shrinks; rvC 7814983466)`, !!a && a.allAfter.every(([k, , ms]) => FIRST_KNOWN.includes(k) && ms < FIRST_WAIT_MS), a.allAfter);
    if (mk === 'in') ok(`Play pressed at ready (the Mountain King, ${mk}): the regions' mask's frames after the first picture's first draw no draw state, framebuffer draws included (control: two mask frames before ready)`, !!a && a.maskFrames.length > 1 && a.mask.length === 0, { frames: a.maskFrames, mask: a.mask, copies: a.maskB });
    // (the first picture's copy: a ratchet on its size, #3778; control: it was seen)
    ok(`Play pressed at ready (the Mountain King, ${mk}): the example's first picture's copy to the pane takes ${FIRST_PIC_MS} ms or less (a ratchet, #3778: the bound only falls)`, !!a && !!a.firstPic && a.firstPic.ms != null && a.firstPic.ms <= FIRST_PIC_MS, a.firstPic);
    ok(`Play pressed at ready (the Mountain King, ${mk}): ready reads true no earlier than 100 ms before the last signalled fence of the warm-up's tier 1 or 2`, !!a && (a.lastSignalled === null || a.lastSignalled <= 100), a.lastSignalled);
    ok(`Play pressed at ready (the Mountain King, ${mk}): control: ${ORDINARY_N} ordinary copies to the left pane or more were timed at rest`, !!a && a.blit.n >= ORDINARY_N, a.blit);
    ok(`Play pressed at ready (the Mountain King, ${mk}): no copy to the left pane from ${FLIP_MS} ms before ready to the start of the glide's first frame takes over ${FLIP_BAR[mk]} ms (the ordinary copies' max + 20 ms on lavapipe)`, !!a && a.blit.flip.every(([, d]) => d <= FLIP_BAR[mk]), a.blit);
  }
  if (mk === 'in') ok(`Play pressed at ready (the Mountain King, Inside regions${hf}): no pipeline state its frames draw in the first 1.5 s of motion is first drawn after the press`, r.fresh.length === 0, r.fresh);
  // (Everywhere: every draw keyed, framebuffer draws included, until the Play has ended. Its glide to w₁ first draws no state;
  // the crossing into w₂'s glide, a known defect of #3724, first draws CROSS_KEYS at most and its frame takes CROSS_MS at most:
  // ratchets, the list only shrinks and the bound only falls, an allowlist by rvC's ruling 7784083935 on #3698)
  if (mk === 'all') {
    const played = await settled({ max: PLAY_MS, panes: false, until: '__pk.g.played != null' });
    const p = info['play at ready all, every draw' + hf] = await ev(`(() => { const g = __pk.g, after = [...__pk.all].filter(([, v]) => v.raf && v.t >= g.pressAt);
      return { played: g.played != null, gap: Math.round(g.gap || 0), gapAt: g.gapAt, glide1: after.filter(([, v]) => v.x < 1).map(([k, v]) => [k, Math.round(v.t - g.pressAt), v.x]),
        cross: after.filter(([, v]) => v.x >= 1).map(([k, v]) => [k, Math.round(v.t - g.pressAt), v.x]) }; })()`);
    ok(`Play pressed at ready (the Mountain King, Everywhere${hf}): it ends (control)`, played.ok && p.played, p);
    ok(`Play pressed at ready (the Mountain King, Everywhere${hf}): no draw state, framebuffer draws included, is first drawn after the press on its glide to w₁`, p.glide1.length === 0, p);
    if (!half) {
      ok(`Play pressed at ready (the Mountain King, Everywhere): past w₁, the states first drawn are among #3724's ${CROSS_KEYS.length} known ones (a ratchet)`, p.cross.every(([k]) => CROSS_KEYS.includes(k)), p);
      ok(`Play pressed at ready (the Mountain King, Everywhere): no interval between two of its frames is over ${CROSS_MS} ms (a ratchet, #3724)`, p.gap <= CROSS_MS, p);
    }
  }
  if (mk === 'in' && !half) {
    // (where links run in the background (GLR.parallelCompile); where they are synchronous, a link completes inside the call that
    // asks for it and no sample can fall within it: the predicate's own rows are test/t_warm_prog_state.js's)
    const seq = info['warmProgState colour plot'] = await ev('window.__wps.seq');
    const p = seq.findIndex((x) => x[1] === 'pending');
    if (info.parallel) ok(`GLR.warmProgState (the Mountain King's colour plot): 'pending' while its program links, then 'ready' (sampled every 5 ms from the example's load)`, p >= 0 && seq.slice(p + 1).some((x) => x[1] === 'ready') && seq[seq.length - 1][1] === 'ready', seq);
    else info['warmProgState colour plot'] = { seq, note: 'links synchronous here (no KHR_parallel_shader_compile): pending not observable from the page' };
  }
  // (ready counts the warm-up's jobs of tier 1 and 2 until their draws have run on the GPU, svInvCount's first: no fence of theirs is
  // pending in the first frame that reads ready; info keeps every fence then pending, [its job's tier or 'out', ms pending])
  ok(`Play pressed at ready (the Mountain King, ${mk}${hf}): no fence of the warm-up's tier 1 or 2 is pending in the first frame that reads ready`, Array.isArray(r.fences) && !r.fences.some((f) => f[0] === 1 || f[0] === 2), r.fences);
}

// ---- the Mountain King, Inside regions: the plots' job (under) while the colour plot's program still links, then once it has
// linked; and with that program not asked for. The page's GLR.warmProgState and GLR.warmProg, which the job reads its programs
// through, answer for a colour plot's program as a link in flight does ('pending', null) while PLOT.on, or as one never asked for
// ('none', null) with PLOT.none. (A link held for real, GLR.holdLinks, holds the gauge's programs part too, and with it the
// whole warm-up: nothing to tell apart.) ----
for (const none of [false, true]) {
  await go(`http://localhost:${PORT}/test.html?ns=svpkplot${Date.now()}&lang=en&view=steps&pk=1`);
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && typeof __cmwExample === 'function' && !!window.GLR && !!window.__pk && __pk.hook()` });
  await ev(`(() => { const S = window.__plot = { on: true, none: ${none}, asked: 0 }, wp = GLR.warmProg, ws = GLR.warmProgState;
    GLR.warmProg = function (w) { if (S.on && w && w.plot) { S.asked++; return null; } return wp.apply(this, arguments); };
    if (ws) GLR.warmProgState = function (w) { if (S.on && w && w.plot) { S.asked++; return S.none ? 'none' : 'pending'; } return ws.apply(this, arguments); };
    return 1; })()`);
  await ev(`(__cmwExample(15), __cmwSteps({ scope: 'in', surf: 'plane', go: 0, now: true, half: false }), 1)`);
  const tag = none ? 'not asked for' : 'still linking';
  if (none) {
    // (not asked for: the job warms nothing of it and leaves the queue, and ready reads true without it)
    const r = info['plot none'] = await settled({ max: READY_MS * 2, panes: false, until: `__cmwSteps().ready.ready && !__cmwSteps().invJobs.some((j) => j.under)` });
    // (where it does not come: what ready and the queue hold then)
    if (!r.ok) info['plot none, at the wait\'s end'] = await ev(`(() => { const s = __cmwSteps(); return { ready: JSON.stringify(s.ready).slice(0, 1200), jobs: s.invJobs.map((j) => JSON.stringify(j).slice(0, 100) + ' t' + s.tierOf(j)), flush: s.flushJob ? JSON.stringify(s.flushJob).slice(0, 100) : null, moving: s.moving, warm: GLR.warmPending(), link: GLR.linkPending() }; })()`);
    ok(`the plots' job, its colour plot's program ${tag}: the job leaves the queue and ready reads true without it`, r.ok && (await ev('window.__plot.asked')) > 0, Object.assign({ asked: await ev('window.__plot.asked') }, r));
    // (then that program reads as linked and the queue is made again under the same key (__cmwSteps' prestartInv): a job that
    // skipped a program not asked for is not memo-done, so it is queued again and warms it, the colour alone, blended)
    await ev('(window.__plotOff = performance.now(), window.__plot.on = false, __cmwSteps({ prestartInv: 1 }), 1)');
    const again = await settled({ max: READY_MS, panes: false, until: `!__cmwSteps().invJobs.some((j) => j.under) && __cmwSteps().ready.ready` });
    const late = info['plot none, then linked'] = await ev(`[...__pk.keys].filter(([k, v]) => !v.raf && v.t >= window.__plotOff && / 1110 1\\/771\\/1\\/771\\//.test(k)).map(([k]) => k)`);
    ok(`the plots' job, its colour plot's program ${tag} and then linked: the queue made again under the same key warms that program at the colour alone, blended (the job that skipped it was not memo-done)`, again.ok && late.length > 0, { again, late });
    continue;
  }
  // (still linking: once the jobs ahead of it are done (the glides of the scope shown, the regions' mask's) and the job has read
  // its programs, it stays queued with nothing kept (no variants cached), and first counts it, so ready waits)
  const ahead = await settled({ max: READY_MS * 2, panes: false, until: `window.__plot.asked > 0 && (() => { const s = __cmwSteps(), P = s.planes, i = Math.round(s.x); return !s.invJobs.some((j) => j.mask || (j.u != null && !j.scope && !j.layer && j.b === P[i + 1])); })()` });
  await ev('window.__plotT = performance.now(), 1');
  await settled({ max: 5000, panes: false, until: `performance.now() - window.__plotT > ${PLOT_HELD_MS}` });
  const held = info['plot held'] = await ev(`(() => { const s = __cmwSteps(), u = s.invJobs.find((j) => j.under), inv = s.ready.parts.inverse || {};
    return { ahead: ${JSON.stringify(ahead.ok)}, asked: window.__plot.asked, under: !!u, vars: u ? (u.vars == null ? null : u.vars.length) : 'gone', first: inv.first || 0, ready: s.ready.ready }; })()`);
  ok(`the plots' job, its colour plot's program ${tag}: it stays queued with no variants kept, and first counts it (ready waits)`, held.ahead && held.under && held.vars === null && held.first === 1 && !held.ready, held);
  // (and the queue goes on meanwhile: the glides of the scope shown past the next plane, tier 3, are asked for or done)
  const past = info['plot held, tier 3'] = await settled({ max: READY_MS, panes: false, until: `(() => { const s = __cmwSteps(), P = s.planes, i = Math.round(s.x); return !s.invJobs.some((j) => j.u != null && !j.scope && !j.layer && j.b !== P[i + 1] && !j.asked); })()` });
  ok(`the plots' job, its colour plot's program ${tag}: the jobs after it go on (the glides past the next plane asked for)`, past.ok, Object.assign({ jobs: await ev('__cmwSteps().invJobs.map((j) => JSON.stringify(j).slice(0, 60))') }, past));
  // (linked: the job collects its programs again and warms them, the colour-only blended state by the warm-up, not a frame,
  // and leaves the queue)
  await ev('(window.__plotOff = performance.now(), window.__plot.on = false, 1)');
  const left = await settled({ max: READY_MS, panes: false, until: `!__cmwSteps().invJobs.some((j) => j.under)` });
  const warmed = info['plot linked'] = await ev(`[...__pk.keys].filter(([k, v]) => !v.raf && v.t >= window.__plotOff && / 1110 1\\/771\\/1\\/771\\//.test(k)).map(([k]) => k)`);
  ok(`the plots' job, once its colour plot's program has linked: it warms that program at the colour alone, blended, and leaves the queue`, left.ok && warmed.length > 0, { left, warmed });
}

// ---- the Mountain King, Inside regions, a glide that draws its plots' layer back: on a fixed glide clock (CLOCK_MS a frame, so
// the glide's frames between two planes are many, and from the second on svPlotsUnderFaded draws the plots it kept,
// GLR.layerDraw's invUp under the regions' mask), Play pressed at ready ----
{
  await go(`http://localhost:${PORT}/test.html?ns=svpklayer${Date.now()}&lang=en&view=steps&pk=1`);
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && typeof __cmwExample === 'function' && !!window.GLR && !!window.__pk && __pk.hook()` });
  await ev(`(__cmwExample(15), __cmwSteps({ scope: 'in', surf: 'plane', go: 0, now: true, clock: ${CLOCK_MS} }), 1)`);
  await ev(`(() => { const tick = () => { const s = __cmwSteps(); if (s.ready.ready && !s.moving && typeof __cmwSvFixed === 'function' && __cmwSvFixed()) { __pk.press(-1); __pk.g.pressAt = performance.now(); __pk.watchPlots = true; document.querySelector('.sv-play').click(); return; } requestAnimationFrame(tick); }; requestAnimationFrame(tick); return 1; })()`);
  await settled({ max: READY_MS * 2, until: `!!(__pk.g && __pk.g.pressAt)` });
  // (to REST_MS of the glide's own time, its fixed clock's, or Play's end)
  await settled({ max: 180000, panes: false, until: `(() => { const s = __cmwSteps(); return !s.play || (s.playRec && s.playRec.el >= ${REST_MS}); })()` });
  const r = info['layer'] = await ev(`(() => { __pk.watchPlots = false; const p = __pk.g.pressAt, now = performance.now();
    return { press: Math.round(p), fresh: [...__pk.keys].filter(([, v]) => v.raf && v.t >= p && v.t <= now).map(([k, v]) => [k, Math.round(v.t - p)]),
      plots: [...__pk.plotKeys.keys()], layer: [...__pk.layerKeys], under: [...__pk.underKeys] }; })()`);
  ok(`a glide that draws its plots' layer back (the Mountain King, Inside regions, a fixed glide clock): control, the layer is drawn back within ${REST_MS} ms of the glide`, r.layer.length > 0, r);
  ok(`a glide that draws its plots' layer back, Play pressed at ready: no pipeline state its frames draw in the first ${REST_MS} ms of the glide is first drawn after the press`, r.fresh.length === 0, r.fresh);
  const miss = r.plots.filter((k) => !r.under.includes(k));
  ok(`a glide that draws its plots' layer back: every state svPlotsUnderFaded draws in it is one the plots' job (under) warmed before ready`, r.plots.length > 0 && miss.length === 0, { miss, plots: r.plots, under: r.under });
}

// ---- the thread at rest on w₁ of three planes, no press: the planes next to it, once the warm-up is done ----
const twoSteps = Object.assign({}, opacityScene, { steps: [{ type: 'pown', params: { n: 3 }, on: true }, { type: 'add', params: { c: '1' }, on: true }],
  sv: { at: 1, T: 0, scope: 'in', surf: 'plane' } });
for (const to of [2, 0]) {
  await openScene('n' + to, twoSteps);
  const w = await settled({ max: READY_MS * 2, until: `__cmwSteps().ready.ready && __cmwSteps().stage === 1 && !__cmwSteps().moving && __cmwSteps().invWarm` });
  const at = await ev(`({ stage: __cmwSteps().stage, scope: __cmwSteps().scope, invWarm: __cmwSteps().invWarm, planes: __cmwSteps().planes.length })`);
  ok(`next to w₁ (${to}): control: at rest on w₁ of three planes, Inside regions, the warm-up's jobs done`, w.ok && at.stage === 1 && at.scope === 'in' && at.invWarm && at.planes === 3, at);
  await ev(`(window.__pkPress = performance.now(), __pk.press(${to}), document.querySelector('#svStrip .sv-plane[data-i="${to}"]').click(), 1)`);
  const r = info['next ' + to] = await landing(to, 'window.__pkPress');
  ok(`next to w₁ (${to}): with no press until the warm-up is done, every pipeline state the glide's moving frames draw in was drawn before the press`, r.moving.length === 0, r.moving);
  ok(`next to w₁ (${to}): with no press until the warm-up is done, every pipeline state the landing's frames draw in was drawn before the press`, r.fresh.length === 0, r.fresh);
}

// ---- a warm fence held pending at rest: a redraw nothing asked for waits for it, an input's does not ----
if (!(await ev(`!!(GLR.warmVariant && GLR.warmFenceTest && GLR.warmProg)`))) ok('a held fence: control: the page has GLR.warmVariant, warmFenceTest and warmProg', false, null);
else {
  const rect = await ev(`(() => { const b = document.getElementById('canvasL').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()`);
  const hold = async () => ev(`(() => { GLR.warmFenceTest({ stuck: true, cap: ${FENCE_MS} }); window.__pkF = GLR.warmVariant(GLR.warmProg({ name: 'grid' }), {}).then(() => (window.__pkFT = performance.now())); window.__pkFT = 0; window.__pkT0 = performance.now(); return GLR.warmPending(); })()`);
  await settled({ max: READY_MS * 2, until: `__cmwSteps().ready.ready && !__cmwSteps().moving && __cmwSteps().invWarm && !GLR.warmPending()` });
  const at = await ev(`({ stage: __cmwSteps().stage, moving: __cmwSteps().moving, invWarm: __cmwSteps().invWarm, pending: GLR.warmPending() })`);
  ok('a held fence: control: at rest, the warm-up done, no fence pending', !at.moving && at.invWarm && !at.pending, at);
  // (a redraw nothing asked for: the hook's bare switch, set to what it is, asks for the left pane's frame)
  ok('a held fence: control: the fence is pending', await hold() === true, null);
  await ev(`(__cmwSteps({ bare: false }), 1)`);
  await settled({ max: FENCE_MS + 3000, panes: false, until: `window.__pkFT > 0 && performance.now() - window.__pkFT > ${FRAME_MS}` });
  const d = info.deferred = await ev(`({ ft: Math.round(__pkFT - __pkT0), blits: __pk.blits.filter((t) => t >= __pkT0).map((t) => Math.round(t - __pkT0)) })`);
  ok('a held fence: a redraw nothing asked for copies nothing to the pane while the fence is pending', d.ft > 0 && d.blits.every((t) => t >= d.ft), d);
  ok('a held fence: that redraw is copied to the pane once the fence has settled', d.blits.some((t) => t >= d.ft && t <= d.ft + FRAME_MS), d);
  // (an input's frame: a wheel over the left pane, its zoom)
  await hold();
  await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: rect[0], y: rect[1], deltaX: 0, deltaY: -120 });
  await settled({ max: FENCE_MS + 3000, panes: false, until: `window.__pkFT > 0` });
  const w = info.input = await ev(`({ ft: Math.round(__pkFT - __pkT0), blits: __pk.blits.filter((t) => t >= __pkT0).map((t) => Math.round(t - __pkT0)) })`);
  ok('a held fence: a wheel over the left pane has its frame copied at once, while the fence is pending', w.blits.some((t) => t < Math.min(w.ft, FRAME_MS)), w);
  await ev(`(GLR.warmFenceTest({}), 1)`);
}

// ---- a switch of scope at rest on w₁, then the glide back: after the warm-up's last jobs, and inside the window before them ----
for (const held of [false, true]) {
  const tag = held ? 'switch, warm-up held' : 'switch, warm-up drained';
  await openScene(held ? 'sh' : 'sd', Object.assign({}, opacityScene, { sv: { at: 0, T: 0, scope: 'in', surf: 'plane' } }), true);
  await settled({ max: 30000, until: `!!document.querySelector('#svStrip .sv-plane[data-i="1"]')` });
  await ev(`(() => { const L = window.__sw = { long: [] }; new PerformanceObserver((l) => { for (const e of l.getEntries()) L.long.push([e.startTime, e.duration]); }).observe({ type: 'longtask' }); document.querySelector('#svStrip .sv-plane[data-i="1"]').click(); return 1; })()`);
  await settled({ max: READY_MS, until: `(() => { const s = __cmwSteps(); return s.stage === 1 && !s.moving && s.ready.ready; })()` });
  if (held) await ev(`(__cmwSteps({ warmInv: false }), 1)`);
  else await settled({ max: READY_MS * 2, until: `__cmwSteps().invWarm && !GLR.warmPending()` });
  await ev(`(__sw.t = performance.now(), __cmwSteps({ scope: 'all' }), document.querySelector('#svStrip .sv-plane[data-i="0"]').click(), 1)`);
  await settled({ max: READY_MS, until: `(() => { const s = __cmwSteps(); return s.stage === 0 && !s.moving; })()` });
  await ev(`(__sw.t1 = performance.now(), 1)`);
  await settled({ max: SWITCH_REST_MS + 2000, panes: false, until: `performance.now() - __sw.t1 > ${SWITCH_REST_MS}` });
  const w = info[tag] = await ev(`({ scope: __cmwSteps().scope, stage: __cmwSteps().stage, long: __sw.long.filter((x) => x[0] >= __sw.t).map((x) => [Math.round(x[0] - __sw.t), Math.round(x[1])]) })`);
  const worst = Math.max(0, ...w.long.map((x) => x[1]));
  ok(`${tag}: control: the switch reached Everywhere and the glide back landed on z`, w.scope === 'all' && w.stage === 0, w);
  if (held) ok(`${tag}: no main-thread task over ${RESIDUAL_MS} ms (a ratchet; the target is 500)`, worst <= RESIDUAL_MS, w);
  else ok(`${tag}: no main-thread task of ${SWITCH_MAX_MS} ms or more`, worst < SWITCH_MAX_MS, w);
}

return { pass: fails.length === 0, fails, info };
