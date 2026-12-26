// A Play pressed once the warm-up's outline is made draws its glide's first frame with no map-cache point pass it has
// not drawn before (#3779). A glide's frame draws each shape's outline through the lines' map cache with no cache key
// (GLR.drawLines, tmpEntry's point pass: the template points into an RG32F texture, as POINTS or, in tfRegion's line
// mode, a full-pane triangle), a pipeline state of its own; a renderer that makes a draw's machine code at its first use
// in a state (llvmpipe) holds the first frame that draws it. The warm-up's speck draws its outline in it once svWarmCarry's draw has run and the gauge reads ready
// (19-steps-warm.js's svWarmLines: its build just before ready held ready back); Play's gauge does not wait for it, so
// a press in the first moment after ready may still build it (#3932).
// A recorder installed before the page's own scripts (Page.addScriptToEvaluateOnNewDocument) keys every draw,
// framebuffer draws included (the program, by its fragment shader's source hashed; the draw framebuffer's colour
// format; the write mask, blending, the mode and instancing), with the time of its first draw; GLR.drawLines is timed
// in each call that no animation frame makes (the warm-up's). The Mountain King (example 15's saved state, loaded in a
// fresh namespace as a first visit would), Inside regions, the thread on z, Play pressed in the first animation frame
// that reads ready and at rest (the carried colour's fix-up in) with the outline made (__cmwSvWarm().lines), the click
// in that frame: (1) a ready frame after the outline is made, or (2) the first ready frame, the outline made at or
// before it (rvC 7890651455 on #3927, while #3937 stands: ready can fall back 0.1-0.6 s after it first comes and stay
// so). A page with neither, no ready frame within NO_READY_MS of the outline made, is tried again, up to MAIN_PAGES
// pages; if none is judged the row is a noCheck naming #3937, each page's trace ([ms, R ready, L made]) in info.main:
// - control: the press is made at ready, and the thread moves within REST_MS;
// - timing (in ci/browser_suites.js' TIMING: reported, not gated; #3932 owns the window): the outline is made within
//   LINES_AFTER_READY_MS of the first ready frame: from the first animation frame that reads ready and at rest with the
//   fix-up in (the press's own condition, before the outline is made) to svWarmLinesAt, when the outline's GPU fence
//   passed, on the same page with no press between. It measures the idle queue's schedule (how many idle moments and
//   jobs run before svWarmLines' next step), so it moves with any idle work. Its bar per scene and dpr ('mk@1') is the
//   largest of six quiet runs and twice their SD, rounded down to 5 ms; read on llvmpipe or a renderer name that cannot be
//   read, with the 1-minute load under LOAD_MAX both before the page opens and after its window, else in noCheck;
// - the order (every renderer, on the main row's last page, pressed or not): svWarmLines' first step that reads ready,
//   with the lines' programs linked and the view at rest, draws the outline (its log, __cmwSvWarm().log, a test hook's:
//   [ms, ready, linked, moving, 'drew' | 'again' | 'unfinished', the ms it ended at] per step). The step polls ready every SV_WARM_RETRY_MS
//   until then, and draws in the step that sees it (19-steps-warm.js's svWarmLines); no other warm job is ordered
//   before or after it;
// - must-fail: with the outline's draw held back HELD_MS past ready (__cmwSteps({ warmLinesDelay }), a test hook's),
//   that first step does not draw it;
// - the lines' point pass (each map-cache point pass first drawn in a GLR.drawLines call) is first drawn outside any
//   animation frame, by a warm-up: svWarmLines, or the outlines over svInvWarmNext's or svRestWarmDraw's warm frame,
//   which race it (info.who names it: svWarmLines when the draw falls in one of its steps that drew, with the callers);
// - no map-cache point pass (a POINTS or full-pane TRIANGLES draw into a float target: RG32F or RGBA32F) is first drawn
//   in the REST_MS after the press, by either form (which one judged, info.main);
// - must-fail: with the outlines left out of every warm-up (__cmwSteps({ warmLines: false, warmOutlines: false }), the
//   latter a test slot's), an animation frame first draws the lines' point pass (which, in info; the glide's point
//   passes after the press, too);
// - with svWarmLines' draw throwing (__cmwSteps({ warmLinesThrow: true }), a test hook's; the warm-up's other draws as
//   they are): the outline is counted made within READY_MS (a throw counts as one of svWarmLines' tries, and past
//   SV_WARM_TRIES it gives up), and no try follows in the GIVEN_UP_MS after (four retry intervals); Play's gauge is
//   recorded, as it does not wait for the outline (#3937: example 15's pages can leave its inverse part open).
// Recorded: the first ready frame to the outline made (ms), and a press in the first frame that reads ready (early).
// The cost, on the same pages with no draw keyed (the recorder's reads of the GL state wait on the GPU process, so a
// timed call would include the compile it waits for): the warm-up drew the speck's outline before the press (a
// GLR.drawLines call outside an animation frame), each such call at most WARM_MS of the main thread; recorded, with the
// outline and without it: the time from the press to the first animation frame with the thread moved (frame 0 drawn),
// and the main-thread tasks over 50 ms (PerformanceObserver's long tasks) before the press.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const READY_MS = 120000;   // the longest the page takes to be ready (a cold shader cache on lavapipe: about 25 s)
// (the frames after the press that count as its glide's first ones: the window the must-fail's point pass is first
// drawn in, 176-180 ms after the press with the outline left out, so the window holds it with room)
const REST_MS = 1500;
const WARM_MS = 50;        // the longest main-thread task the warm's outline draw may take (a long task's threshold)
// (how long the throwing warm is watched for another try once it is counted made: four of svWarmWhenIdle's retry
// intervals, SV_WARM_RETRY_MS, read from the page)
const GIVEN_UP_RETRIES = 4;
// (the main row's pages, and how long a page waits for a ready frame once its outline is made before it is a noCheck)
const MAIN_PAGES = 3, NO_READY_MS = 10000;
// (the first ready frame to the outline made, per scene and dpr; over six quiet runs at dpr 1: 1453-1730 ms, SD 131;
// see the header)
const LINES_AFTER_READY_MS = { 'mk@1': 1990 };
// (the must-fail's hold on the outline's draw past ready: two of svWarmWhenIdle's retry intervals)
const HELD_MS = 1000;
const os = process.mainModule.require('os'), BUSY = process.mainModule.require(path.join(DIR, '..', '..', 'ci', 'perf_busy.js'));
// (the 1-minute load above which a timed row is not judged)
const LOAD_MAX = BUSY.defaultLoadMax(os.cpus().length);
// (the recorder: window.__pp = { all: key -> first draw's time (pp=1 alone), lk: key -> [whether an animation frame made
// its first draw, its time, its callers (by)], for a key first drawn in a GLR.drawLines call, inRaf, inLines, press, lines: [ms, at] of each
// GLR.drawLines call outside an animation frame, links: [at, the program's fragment shader] of each linkProgram call
// (pp=1 alone), ticks: [time, thread's place] of each animation frame from the press, long: [start, ms] of each long
// task })
const RECORDER = `(() => {
  const pp = (/[?&]pp=(\\d)/.exec(location.search) || [])[1];
  if (!pp) return;
  const R = window.__pp = { all: new Map(), lk: new Map(), inRaf: 0, inLines: 0, press: null, lines: [], ticks: [], long: [], links: [] };
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) R.long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch (e) { R.long = null; }
  const raf = window.requestAnimationFrame;
  window.requestAnimationFrame = function (cb) { return raf.call(window, function (t) { R.inRaf++; try { return cb(t); } finally { R.inRaf--; } }); };
  const P = WebGL2RenderingContext.prototype, labels = new WeakMap(), fbs = new WeakMap();
  const label = (gl, p) => {
    if (!p) return 'none';
    let l = labels.get(p);
    if (l) return l;
    let h = 0, n = 0;
    for (const s of gl.getAttachedShaders(p) || []) {
      if (gl.getShaderParameter(s, gl.SHADER_TYPE) !== gl.FRAGMENT_SHADER) continue;
      const src = gl.getShaderSource(s) || ''; n = src.length;
      for (let i = 0; i < src.length; i++) h = (h * 31 + src.charCodeAt(i)) | 0;
    }
    l = 'fs' + n + '#' + (h >>> 0).toString(16);
    labels.set(p, l);
    return l;
  };
  const fbOf = (gl) => {
    const fb = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
    if (!fb) return 'default';
    if (fbs.has(fb)) return fbs.get(fb);
    const q = (pn) => { try { return gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, pn); } catch (e) { return 'x'; } };
    const col = q(gl.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE) === gl.NONE ? 'nocol' : [q(gl.FRAMEBUFFER_ATTACHMENT_RED_SIZE), q(gl.FRAMEBUFFER_ATTACHMENT_ALPHA_SIZE), q(gl.FRAMEBUFFER_ATTACHMENT_COMPONENT_TYPE)].join('.');
    fbs.set(fb, col);
    return col;
  };
  // (tfRegion's line mode, the lines' map cache: its uLine uniform reads 1; the key ends ' L1' then)
  const uLines = new WeakMap();
  const lineMode = (gl) => {
    const p = gl.getParameter(gl.CURRENT_PROGRAM);
    if (!uLines.has(p)) uLines.set(p, gl.getUniformLocation(p, 'uLine'));
    const l = uLines.get(p);
    return l && gl.getUniform(p, l) === 1 ? ' L1' : '';
  };
  const keyOf = (gl, mode, inst) => {
    const b = gl.isEnabled(gl.BLEND);
    return [label(gl, gl.getParameter(gl.CURRENT_PROGRAM)), fbOf(gl), Array.from(gl.getParameter(gl.COLOR_WRITEMASK)).map(Number).join(''),
      b ? [gl.BLEND_SRC_RGB, gl.BLEND_DST_RGB, gl.BLEND_SRC_ALPHA, gl.BLEND_DST_ALPHA, gl.BLEND_EQUATION_RGB, gl.BLEND_EQUATION_ALPHA].map((q) => gl.getParameter(q)).join('/') : 'noblend',
      'm' + mode, inst ? 'inst' : 'flat'].join(' ') + lineMode(gl);
  };
  // (the named functions of the caller's stack under GLR.drawLines, a few, to name the code that drew)
  const by = () => { const l = Error.stackTraceLimit; Error.stackTraceLimit = 40; const st = String(new Error().stack); Error.stackTraceLimit = l;
    return st.split('\\n').map((x) => (/^\\s*at ([\\w$.<>]+) /.exec(x) || [])[1]).filter((x) => x && !/^(Object|api|GLR)\\./.test(x)).slice(4, 12).join(' < '); };
  const link = P.linkProgram;
  if (pp === '1') P.linkProgram = function (p) { R.links.push([Math.round(performance.now()), label(this, p)]); return link.apply(this, arguments); };
  for (const k of pp === '1' ? ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced'] : []) {
    const f = P[k];
    P[k] = function (mode) {
      const key = keyOf(this, mode, /Instanced/.test(k));
      if (!R.all.has(key)) { R.all.set(key, performance.now()); if (R.inLines > 0) R.lk.set(key, [R.inRaf > 0, performance.now(), by()]); }
      return f.apply(this, arguments);
    };
  }
  // (once GLR is up: GLR.drawLines counted in each call (inLines), and timed in each call outside an animation frame)
  R.hook = () => {
    if (R.hooked || !window.GLR || !GLR.drawLines) return !!R.hooked;
    const dl = GLR.drawLines;
    GLR.drawLines = function () {
      const a = performance.now();
      R.inLines++;
      try { return dl.apply(this, arguments); } finally { R.inLines--; if (R.inRaf === 0) R.lines.push([+(performance.now() - a).toFixed(1), Math.round(a)]); }
    };
    return (R.hooked = true);
  };
  const tick = () => { if (R.press != null && R.ticks.length < 40 && typeof __cmwSvX === 'function') R.ticks.push([performance.now(), __cmwSvX()]); raf.call(window, tick); };
  raf.call(window, tick);
})()`;
await send('Page.addScriptToEvaluateOnNewDocument', { source: RECORDER });
await view(1200, 800, false, false);
// (the Mountain King's saved state: example 15, Inside regions, on z, read back once the app has saved it; each page
// below opens a fresh namespace holding it, so the app loads the scene as a first visit would)
const KEY = 'complex-map-workbench-v1:', prepNs = 'svppk' + Date.now();
await go(`http://localhost:${PORT}/test.html?ns=${prepNs}&lang=en&view=steps`);
await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && typeof __cmwExample === 'function'` });
await ev(`(__cmwExample(15), __cmwSteps({ scope: 'in', surf: 'plane', go: 0, now: true }), 1)`);
await settled({ max: READY_MS, panes: false, until: `!__cmwSteps().moving && __cmwSteps().scope === 'in' && !!localStorage.getItem('${KEY}${prepNs}')` });
await settled({ max: 5000, panes: false, until: `JSON.parse(localStorage.getItem('${KEY}${prepNs}')).sv.scope === 'in'` });
const MK = await ev(`localStorage.getItem('${KEY}${prepNs}')`);
// (a fresh page with the Mountain King, its namespace seeded from this origin; pp: the recorder's mode)
const openMk = async (pp, o) => {
  const ns = 'svpp' + Date.now();
  await ev(`localStorage.setItem('${KEY}${ns}', ${JSON.stringify(MK)}), 1`);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps&pp=${pp}`);
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!window.__pp && __pp.hook()` });
  if (o) await ev(`(__cmwSteps(${JSON.stringify(o)}), 1)`);
  await ev('window.__ppT0 = performance.now(), 1');
};
// (the page with the Mountain King, Inside regions, on z; o: __cmwSteps' switches made before the example loads; Play
// pressed in the first animation frame at ready and at rest with the outline made (early: at ready alone), then REST_MS
// of its glide -> the record, with readyAt, the first frame at ready, and linesAt, the outline made)
// (keyed: every draw keyed, pp=1; else pp=2, the cost's page)
// (svWarmLines' steps, __cmwSvWarm().log; the programs linked from the first ready frame to the outline made (#3932's
// cost, for #3942's carried variants); and the lines' point pass: each map-cache point pass (a POINTS draw, or tfRegion's
// line-mode full-pane triangle, into a float target) first drawn in a GLR.drawLines call, [key, whether an animation
// frame drew it, when, by whom])
const LINES_WHO = `({ steps: __cmwSvWarm().log, links: __pp.links.filter(([at]) => __pp.readyAt != null && at >= __pp.readyAt && at <= (__cmwSvWarm().linesAt || Infinity)), linesFirst: [...__pp.lk].filter(([k]) => / 32\\.\\d+\\.5126 /.test(k) && (/ m0 /.test(k) || / m4 flat L1$/.test(k))).map(([k, v]) => [k, ...v]) })`;
const pressAtReady = async (o, keyed = true, early = false) => {
  await openMk(keyed ? 1 : 2, o);
  // (__pp.tr: each change of ready-at-rest (R) and the outline made (L), [ms, R, L], for a page that never presses)
  await ev(`(() => { __pp.tr = []; let last = '';
    const tick = () => { const s = __cmwSteps(), at = s.ready.ready && !s.moving && __cmwSvFixed(), lines = __cmwSvWarm().lines, now = performance.now();
    const k = (at ? 'R' : '-') + (lines ? 'L' : '-'); if (k !== last) { __pp.tr.push([Math.round(now), k]); last = k; }
    if (lines && __pp.linesSeen == null) __pp.linesSeen = now;
    if (at && __pp.readyAt == null) __pp.readyAt = now;
    if (at && (${early} || lines)) { __pp.press = now; __pp.x0 = __cmwSvX(); __pp.ready = s.ready.ready; __pp.form = __pp.readyAt < now && __pp.linesSeen < now && __pp.readyAt < __pp.linesSeen ? 1 : 2; document.querySelector('.sv-play').click(); return; }
    requestAnimationFrame(tick); }; requestAnimationFrame(tick); return 1; })()`);
  const w = await settled({ max: READY_MS, panes: false, until: `__pp.press != null || (__pp.linesSeen != null && performance.now() - __pp.linesSeen > ${NO_READY_MS})` });
  if (await ev('__pp.press == null')) return Object.assign({ pressed: false, trace: await ev('__pp.tr'), warmLines: await ev('__pp.lines.slice()') }, await ev(LINES_WHO));
  await ev('window.__ppT = performance.now(), 1');
  await settled({ max: 20000, panes: false, until: `performance.now() - window.__ppT > ${REST_MS}` });
  return ev(`(() => { const R = __pp, t0 = R.press, moved = R.ticks.find(([, x]) => x !== R.x0);
    const L = __cmwSvWarm();
    return { pressed: ${JSON.stringify(w.ok)}, ready: R.ready, scope: __cmwSteps().scope, press: Math.round(t0), frame0: moved ? Math.round(moved[0] - t0) : null,
      readyToLines: L.linesAt && R.readyAt != null ? Math.round(L.linesAt - R.readyAt) : null, pressAfterReady: Math.round(t0 - R.readyAt), form: R.form,
      points: [...R.all].filter(([k, t]) => t >= t0 && t < t0 + ${REST_MS} && / 32\\.\\d+\\.5126 /.test(k) && (/ m0 /.test(k) || / m4 flat L1$/.test(k))).map(([k, t]) => [k, Math.round(t - t0)]),
      fresh: [...R.all].filter(([, t]) => t >= t0 && t < t0 + ${REST_MS}).map(([k, t]) => [k, Math.round(t - t0)]),
      warmLines: R.lines.filter(([, at]) => at < t0), long: R.long && R.long.filter(([at]) => at < t0), ...(${LINES_WHO}) }; })()`);
};
// (the main row, on up to MAIN_PAGES pages until one is judged: (1) a ready frame after the outline is made, or (2) the
// first ready frame with the outline made at or before it; a page with neither, ready never back once the outline is
// made (#3937), is a noCheck with its trace)
let r = null;
info.main = [];
let load0 = 0;
for (let k = 0; k < MAIN_PAGES && !(r && r.pressed); k++) {
  load0 = +os.loadavg()[0].toFixed(2);
  r = await pressAtReady(null);
  info.main.push(r.pressed ? { form: r.form, frame0: r.frame0, points: r.points.length, readyToLines: r.readyToLines } : { noCheck: true, trace: r.trace });
}
info.warm = r;
if (!r.pressed) noCheck.push(`no ready frame after the outline was made on any of ${MAIN_PAGES} pages: #3937 (traces in info.main)`);
else {
  ok('control: Play is pressed at ready with the outline made (the Mountain King, Inside regions), and the thread moves after it', r.ready && r.scope === 'in' && r.frame0 != null, r);
  ok(`no map-cache point pass is first drawn in the ${REST_MS} ms after a press at ready with the outline made (form ${r.form})`, r.points.length === 0, r.points);
  const renderer = String(await ev("(() => { const g = window.GLR && GLR.gl, e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL) || '') : ''; })()"));
  const load = [load0, +os.loadavg()[0].toFixed(2)], dpr = await ev('devicePixelRatio'), bar = LINES_AFTER_READY_MS[`mk@${dpr}`];
  info.linesRow = { readyToLines: r.readyToLines, bar, dpr, load, renderer };
  if ((!renderer || /llvmpipe/.test(renderer)) && Math.max(...load) < LOAD_MAX && bar) ok(`timing: the outline is made within ${bar} ms of the first ready frame, no press between (#3932 owns the window)`, r.readyToLines != null && r.readyToLines <= bar, info.linesRow);
  else noCheck.push(`timing: the outline made after ready (#3932): ${bar ? `renderer ${renderer || '(not read)'}, 1-minute load ${load.join(' then ')}` : `no bar at dpr ${dpr}`}, not judged (info.linesRow)`);
}
// (the order: svWarmLines' first step that reads ready, with the lines' programs linked and the view at rest, draws the
// outline; first: that step, [ms, ready, linked, moving, outcome])
const firstReady = (x) => x.steps.find(([, ready, linked, moving]) => ready && linked && !moving);
const o1 = info.order = { first: firstReady(r), steps: r.steps };
ok('the outline is drawn at svWarmLines\' first step that reads ready with the lines\' programs linked and the view at rest', !!o1.first && o1.first[4] === 'drew', o1);
const od = info['must-fail: the outline held back'] = await pressAtReady({ warmLinesDelay: HELD_MS }, false);
od.first = firstReady(od);
ok(`must-fail: with the outline's draw held back ${HELD_MS} ms past ready, svWarmLines' first step at ready with its programs linked does not draw it`, !!od.first && od.first[4] !== 'drew', { first: od.first, steps: od.steps });
// (who drew the lines' point pass first, each key: 'frame' (an animation frame), 'svWarmLines' (its first draw falls in one
// of svWarmLines' steps that drew) or 'another warm-up', with the callers' names)
const who = (x) => x.linesFirst.map(([k, raf, at, by]) => [k, raf ? 'frame' : x.steps.some((st) => st[4] === 'drew' && at >= st[0] && at <= st[5]) ? 'svWarmLines' : 'another warm-up', by]);
info.who = who(r);
ok('the lines\' point pass is first drawn outside any animation frame, by a warm-up (which one, info.who)', r.linesFirst.length > 0 && r.linesFirst.every(([, raf]) => !raf), info.who);
const m = info['must-fail: the outlines left out of the warm-ups'] = await pressAtReady({ warmLines: false, warmOutlines: false });
m.who = who(m);
ok('must-fail: with the outlines left out of every warm-up (warmLines and warmOutlines off), an animation frame first draws the lines\' point pass', m.linesFirst.some(([, raf]) => raf), { who: m.who, points: m.points });
// (the cost: no draw keyed)
const c = info['cost: with the outline'] = await pressAtReady(null, false);
info['cost: without the outline'] = await pressAtReady({ warmLines: false }, false);
info['early: pressed in the first frame at ready'] = await pressAtReady(null, false, true);
ok(`the warm-up drew the speck's outline (before the press, if one is made), each call ${WARM_MS} ms or less of the main thread`, c.warmLines.length > 0 && c.warmLines.every(([ms]) => ms <= WARM_MS), c.warmLines);
// (the warm's outline draw throwing: the Mountain King on z, Inside regions, no press; when Play's gauge reads ready)
await openMk(2, { warmLinesThrow: true });
const tr = await settled({ max: READY_MS, panes: false, until: '__cmwSvWarm().lines' });
const th = info['the warm outline draw throwing'] = Object.assign({ made: tr.ok }, await ev('({ thrown: __cmwSvWarm().thrown, ms: Math.round(performance.now() - window.__ppT0) })'));
const GIVEN_UP_MS = GIVEN_UP_RETRIES * (await ev('__cmwSvWarm().retryMs'));
await ev(`new Promise((r) => setTimeout(r, ${GIVEN_UP_MS}))`);
Object.assign(th, await ev('({ thrownAfter: __cmwSvWarm().thrown, ready: __cmwSteps().ready.ready })'));
ok(`with the warm's outline draw throwing, the outline is counted made within ${READY_MS} ms (it threw), and no try follows in ${GIVEN_UP_MS} ms`, th.made && th.thrown > 0 && th.thrownAfter === th.thrown, th);
return { pass: fails.length === 0, fails, noCheck, info };
