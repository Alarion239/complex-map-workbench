// The carried colour's lazy variant (IX_LAZY, GLR.setLazyShade) is an upgrade made at rest once the page is ready (#3623):
// a carried key draws eagerly until GLR.warmLazy has linked and first-drawn the lazy variant of each of its eager programs
// (GLR.lazyOn: the keys that draw lazily), which the steps view asks for in an idle moment, the view at rest and no press
// waiting behind the gate (svWarmLazy), where links run in the background (KHR_parallel_shader_compile: here the
// late-links shim, test/lib/late_links.js, with LINK_MS, as a GPU machine; toast_life judges a page without it, where
// the upgrade is left out). Its first draw is a slower pipeline build than the eager one's, so neither the
// load nor a glide waits for it; a glide keeps the variant its keys had when it started, and the upgrade redraws nothing
// (the pictures are the same: steps_glide_lazy_shade). In steps_opacity_cmd.js's scene (z³, a disc about 0 and a small
// disc about 1.4, the colour plane first), each animation frame's GLR.lazyDraws and GLR.lazyOn recorded with the view's
// state, with the steps view's scope set in the saved state, Inside regions ('in') and then All ('all'):
// - plane w₁ pressed before the page is ready (control: ready is false at the press, and the scope is the one set): at
//   the first frame the page is ready, no lazy program has drawn and no key draws lazily; the glide to w₁ draws none (judged up to its last
//   frame at motion);
// - at rest on w₁, under All: a key draws lazily within IDLE_MS, first seen in a frame at rest after ready; the glide
//   back to z, on a fixed clock (CLOCK_MS a frame, so that it has as many frames at any load), draws with the lazy
//   programs. Under Inside regions the carried colour draws eagerly (the lazy variant is
//   the whole plane's alone): no key draws lazily within IDLE_MS, and the glide back to z draws no lazy program.
// Then, at rest on z (the last page, scope 'all'):
// - once the steps view's own warm-ups are done (__cmwSteps().invWarm) and no pane frame has been drawn for QUIET_MS, the
//   lazy variants dropped (GLR.dropLazy) and made again by hand (GLR.warmLazy until it is done; controls: a key draws
//   lazily again, and one of those calls turned it on): no pane frame is drawn from before the warm until
//   IDLE_REST_MS after it (GLR.begin, each frame's first call, counted; GLR.inverseDraws too), and each GLR.warmLazy call
//   leaves the GL state as it found it (the program, vertex array, framebuffer, viewport, scissor, blending and the
//   capabilities a pass sets: STATE), read on each side of the call, with a sentinel program (a trivial one linked here)
//   bound before it, so that a restore that is missing or that unbinds shows: a link that lands between calls (the compile
//   poll's finishInv) binds its program to set its uniforms, as every landing does, which is not the warm's, and could be
//   the program the warm's last first draw binds;
// - dropped again, their links held (GLR.holdInverse, the lazy variants' ids) and started (GLR.warmLazy; control: a key
//   waits for its link), plane w₁ pressed with the glide on a fixed clock (CLOCK_MS a frame) and the links released
//   RELEASE_MS after the press, so they land while it moves (control: the glide has frames after the release): no frame of
//   the glide draws a lazy program and no key draws lazily before it arrives; at rest again, a key draws lazily.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const READY_MS = 90000;     // the longest the page takes to be ready (a cold shader cache on lavapipe: about 25 s)
const IDLE_MS = 30000;      // the longest the lazy upgrade may take once the view rests after ready
const IDLE_REST_MS = 1500;  // how long the view is watched at rest after a warm, for a redraw
const QUIET_MS = 1000;      // how long the view has drawn no frame before that warm (at most QUIET_WAIT_MS waited)
const QUIET_WAIT_MS = 15000;
const CLOCK_MS = 15;        // the in-flight glide's fixed clock: ms of glide time a frame
const RELEASE_MS = 300;     // when the held lazy links are released, after the press
const LAZY_ID = /carrywhole(?:cz)?L(?:lean)?:/;   // a lazy variant's program id (07-inverse-api.js carryKey)
const LINK_MS = 200;        // how late each link lands (the late-links shim: the app's background-link path)
// the GL state a pass sets, read in the page: name -> value (objects by an id kept on them)
const STATE = `(() => {
  const g = GLR.gl, P = (n) => g.getParameter(n);
  const id = (o) => (o ? o.__lzId || (o.__lzId = Math.random().toString(36).slice(2, 8)) : null);
  return { prog: id(P(g.CURRENT_PROGRAM)), vao: id(P(g.VERTEX_ARRAY_BINDING)), fb: id(P(g.FRAMEBUFFER_BINDING)),
    vp: Array.from(P(g.VIEWPORT)).join(), box: Array.from(P(g.SCISSOR_BOX)).join(), blend: g.isEnabled(g.BLEND),
    func: [P(g.BLEND_SRC_RGB), P(g.BLEND_DST_RGB), P(g.BLEND_SRC_ALPHA), P(g.BLEND_DST_ALPHA)].join(),
    depth: g.isEnabled(g.DEPTH_TEST),
    cull: g.isEnabled(g.CULL_FACE), scissor: g.isEnabled(g.SCISSOR_TEST), offset: g.isEnabled(g.POLYGON_OFFSET_FILL),
    mask: P(g.DEPTH_WRITEMASK), tex: P(g.ACTIVE_TEXTURE) };
})`;
await view(1200, 800, false, false);
const { installLateLinks } = process.mainModule.require(path.join(DIR, '..', 'lib', 'late_links_kit.js'));
await installLateLinks(send, LINK_MS);
const rested = (i) => `__cmwSteps().stage === ${i} && __cmwSteps().ready.ready && !__cmwSteps().moving && __cmwSvFixed()`;
const frames = () => ev('__lz.f.slice()');
// (the recorder has seen the view arrived on page i: its frame comes after the state, which a loaded page can be slow to show)
const seen = (i) => `(() => { const l = __lz.f[__lz.f.length - 1]; return !!l && l[3] === ${i} && !l[2]; })()`;
// the scene's page with the steps view's scope set, and the frame recorder: [t, ready, moving, stage, lazyDraws, lazyOn],
// a row kept when one of the last five changes
const openScene = async (scope) => {
  const ns = 'svlz' + scope + Date.now();
  const st = { v3: true, v4: true, v5: true, v6: true,
    shapes: [{ id: 's2', kind: 'disc', c: [0, 0], r: 1, ci: 0, visible: true },
      { id: 's3', kind: 'disc', c: [1.4, 0], r: 0.3, ci: 1, visible: true }],
    steps: [{ type: 'pown', params: { n: 3 }, on: true }], nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 80 },
    sv: { at: 0, scope, surf: 'plane' } };
  await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!window.GLR
    && !!document.querySelector('#svStrip .sv-wholemap')` });
  await ev(`(() => {
    const R = window.__lz = { f: [] };
    const tick = () => {
      const s = __cmwSteps();
      const row = [Math.round(performance.now()), !!s.ready.ready, !!s.moving, s.stage, GLR.lazyDraws, GLR.lazyOn ?? null];
      const last = R.f[R.f.length - 1];
      if (!last || row.slice(1).some((v, i) => v !== last[i + 1])) R.f.push(row);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    return 1;
  })()`);
};
// ---- the load and the upgrade, in each scope ----
for (const scope of ['in', 'all']) {
  await openScene(scope);
  await ev(`document.querySelector('.sv-cp').click(); 1`);
  await settled({});
  const press = info[scope + ' press'] = await ev(`(() => {
    const r = __cmwSteps().ready, t = Math.round(performance.now()), scope = __cmwSteps().scope;
    document.querySelector('#svStrip .sv-plane[data-i="1"]').click();
    return { ready: r.ready, t, scope };
  })()`);
  press.parallel = await ev('GLR.parallelCompile');
  ok(`${scope}: control: w₁ is pressed before the page is ready, in scope ${scope}, links run in the background`,
    press.ready === false && press.scope === scope && press.parallel === true, press);
  await settled({ max: READY_MS, until: rested(1) });
  await settled({ max: READY_MS, until: seen(1) });
  const f1 = await frames(), ready1 = f1.find((r) => r[1]), arrived = f1.find((r) => r[0] > press.t && r[3] === 1 && !r[2]);
  info[scope + ' ready'] = ready1; info[scope + ' arrived'] = arrived;
  ok(`${scope}: at the first frame the page is ready, no lazy program has drawn and no key draws lazily`,
    !!ready1 && ready1[4] === 0 && ready1[5] === 0, ready1);
  // (the rows up to the last frame it moved: a warm drawn in the frame it arrives in is the view's at rest, not the glide's)
  const glide = arrived ? f1.filter((r) => r[0] > press.t && (r[2] || r[0] < arrived[0])) : [];
  info[scope + ' glide'] = glide;
  ok(`${scope}: control: the glide pressed before ready has frames`, glide.some((r) => r[2]), glide);
  ok(`${scope}: the glide pressed before ready draws no lazy program`, glide.every((r) => r[4] === 0), glide);
  // (under Inside regions the wait is for the steps view's warm-ups, which the upgrade would follow, and IDLE_REST_MS)
  if (scope === 'all') await settled({ max: IDLE_MS, until: 'GLR.lazyOn > 0' }).catch(() => null);
  else {
    await settled({ max: IDLE_MS, until: '__cmwSteps().invWarm' }).catch(() => null);
    await sleep(IDLE_REST_MS);
  }
  const up = info[scope + ' upgrade'] = (await frames()).find((r) => r[5] > 0);
  if (scope === 'all') {
    ok(`${scope}: at rest after ready, a key draws lazily within ${IDLE_MS} ms`,
      !!up && !!ready1 && up[0] > ready1[0] && up[1] && !up[2], up);
  } else ok(`${scope}: Inside regions draws eagerly: no key draws lazily once the warm-ups are done`, !up, up);
  const d0 = await ev('GLR.lazyDraws');
  // (on a fixed clock: the glide has the same number of frames at any load, as the wall clock would not give it)
  await ev(`__cmwSteps({ clock: ${CLOCK_MS} }); document.querySelector('#svStrip .sv-plane[data-i="0"]').click(); 1`);
  await settled({ max: READY_MS, until: rested(0) });
  await ev(`__cmwSteps({ clock: 0 }); 1`);
  const back = info[scope + ' back'] = { before: d0, after: await ev('GLR.lazyDraws'), scope: await ev('__cmwSteps().scope') };
  if (scope === 'all') {
    ok(`${scope}: the glide back to z draws with the lazy programs`, back.after > d0 && back.scope === scope, back);
  } else ok(`${scope}: the glide back to z draws no lazy program`, back.after === d0 && back.scope === scope, back);
}
// ---- the upgrade redraws nothing (scope 'all', at rest on z) ----
const rest = info.rest = await ev(`(async () => {
  const begin = GLR.begin, c = { n: 0, t: performance.now() }, t0 = c.t, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  GLR.begin = function () {
    c.n++; c.t = performance.now();
    return begin.apply(this, arguments);
  };
  try {
    const calm = () => performance.now() - c.t >= ${QUIET_MS} && __cmwSteps().invWarm;
    while (!calm() && performance.now() - t0 < ${QUIET_WAIT_MS}) await wait(100);
    const quiet = calm(), d = GLR.inverseDraws;
    GLR.dropLazy();
    c.n = 0;
    // (calls: each call's [keys drawing lazily before it, after it, keys it left waiting])
    const state = [], calls = [], gl = GLR.gl;
    const sentinel = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, 'void main() { gl_Position = vec4(0.0); }'],
      [gl.FRAGMENT_SHADER, 'precision mediump float; void main() { gl_FragColor = vec4(0.0); }']]) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(sentinel, sh); gl.deleteShader(sh);
    }
    gl.linkProgram(sentinel);
    if (!gl.getProgramParameter(sentinel, gl.LINK_STATUS)) throw new Error('sentinel link: ' + gl.getProgramInfoLog(sentinel));
    for (let n = 0; ; n++) {
      gl.useProgram(sentinel);
      const s0 = ${STATE}(), k0 = GLR.lazyOn, left = GLR.warmLazy(), s1 = ${STATE}();
      calls.push([k0, GLR.lazyOn, left]);
      state.push(...Object.keys(s0).filter((k) => s0[k] !== s1[k]).map((k) => [n, k, s0[k], s1[k]]));
      if (!(left > 0) || n >= 200) break;
      await wait(50);
    }
    gl.useProgram(null); gl.deleteProgram(sentinel);
    const on = GLR.lazyOn;
    await wait(${IDLE_REST_MS});
    return { on, quiet, calls, frames: c.n, drawn: GLR.inverseDraws - d, moving: !!__cmwSteps().moving, state };
  } finally { GLR.begin = begin; }
})()`);
ok('control: the lazy variants made again by hand, after a quiet view, a key draws lazily',
  rest.on > 0 && rest.quiet && !rest.moving, rest);
ok('control: a call of that warm turns a key on (it links and first-draws a lazy variant)',
  rest.calls.some((k) => k[0] === 0 && k[1] > 0), rest.calls);
ok(`no pane frame is drawn from before that warm until ${IDLE_REST_MS} ms after it`, rest.frames === 0 && rest.drawn === 0, rest);
ok('each call of the warm leaves the GL state as it found it', rest.state.length === 0, rest.state);
// ---- a glide pressed while the lazy links are in flight ----
const fl = info.inflight = await ev(`(() => {
  GLR.dropLazy(); GLR.holdInverse(true, (id) => ${LAZY_ID}.test(id));
  const left = GLR.warmLazy(); __cmwSteps({ clock: ${CLOCK_MS} });
  const t = Math.round(performance.now()), d = GLR.lazyDraws;
  document.querySelector('#svStrip .sv-plane[data-i="1"]').click();
  setTimeout(() => { window.__lzReleased = Math.round(performance.now()); GLR.holdInverse(false); }, ${RELEASE_MS});
  return { left, on: GLR.lazyOn, t, d };
})()`);
ok('control: with the lazy links held, GLR.warmLazy leaves a key waiting for its link', fl.left > 0 && fl.on === 0, fl);
await settled({ max: READY_MS, until: rested(1) });
await settled({ max: READY_MS, until: seen(1) });
await ev(`__cmwSteps({ clock: 0 }); 1`);
const rel = await ev('window.__lzReleased || null');
const f3 = (await frames()).filter((r) => r[0] >= fl.t), arr = f3.find((r) => r[3] === 1 && !r[2]);
const moving = f3.filter((r) => !arr || r[0] < arr[0]);
const fr = info.inflightFrames = { released: rel, arrived: arr, afterRelease: moving.filter((r) => rel && r[0] > rel).length,
  lazy: moving.filter((r) => r[4] !== fl.d), on: moving.filter((r) => r[5] > 0) };
ok('control: the glide has frames after the held links are released', !!arr && fr.afterRelease > 0, fr);
ok('the glide pressed while the lazy links are in flight draws no lazy program before it arrives',
  !!arr && fr.lazy.length === 0, fr);
ok('no key draws lazily before that glide has arrived', !!arr && fr.on.length === 0, fr);
await settled({ max: IDLE_MS, until: 'GLR.lazyOn > 0' }).catch(() => null);
info.again = await ev('GLR.lazyOn');
ok('at rest again, a key draws lazily', info.again > 0, info.again);
return { pass: fails.length === 0, fails, info };
