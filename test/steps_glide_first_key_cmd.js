// The steps view's first glide after a rest draws the colour plot in no pipeline state the rest has not drawn it in (#3531,
// part of #3558): a renderer that builds a pipeline at its first draw of a program in a state (ANGLE's Vulkan and Metal back
// ends, llvmpipe) would build it inside the glide's first frame, whose copy to the pane waits for it. The steps view's warm
// draw at rest (svWarmPlots, GLR.warmColorPlot) draws the plots of the rest plane and the two next to it in the states a
// glide draws them in (GLR's plotWarm: the plain plot over the whole frame, in the no-value colour's blend state).
// Each draw's pipeline key (test/lib/first_keys.js: the program, the target's formats, the blend, mask and depth state,
// the vertex formats) is recorded with the phase it was first drawn in. For each scene, at rest on plane z until its jobs
// are done and the colour plots' warm draw is made (__cmwSvWarmPlots().done, control):
// - the first glide (Douady–Hubbard: the thread held at u = 1/2, as steps_glide_warm's; the perf scenes pull, Γ and ζ,
//   tools/glide_perf.js's: plane z to plane w1, run to its end) draws the colour plot (colorPass) in no key the load and the
//   rest did not (red on a build without the warm draw: the plots of the planes next to the rest plane);
// - Douady–Hubbard, CONTROLS presses more after a pan of a pixel and a rest each: they draw no key the first did not
//   (control: the key does not change from press to press).
// The first glide's other new keys (any program's) and each press's copy wait (test/lib/gpu_probe.js's blocking calls)
// are recorded, not judged: the general first-seen warm is #3558's.
// Inside regions (steps_opacity_cmd.js's scene, the colour plane z), at rest on plane z until its jobs are done, Play to its
// landing on plane w1 (#3624): the landing's frame keeps the colour inside the regions (svMask: the regions' fills into the
// alpha alone, then the paper's graph paper and the carried colour into the colour alone), in write masks no frame at rest on
// plane z draws those programs in. The landing mask's warm draws the frame of the plane Play lands on so (svWarmMaskDraw), and
// the glide's upsample warm draws its half-resolution layer (svWarmUp):
// - the regions' fills are drawn into the default framebuffer's alpha alone by the inverse pass (control);
// - the Play, its landing included, draws in no key the load and the rest did not (red on a build without the
//   landing's mask warm: the fills' program in mask 0001, the graph paper and the carried colour in mask 1110, and on
//   one without the upsample warm: the upsample's keys).
// GLR.warmColorPlot, at rest on Douady–Hubbard's plane z, with state of the test's own set (a program, a vertex array,
// blending off with the frames' function, ONE, ONE_MINUS_SRC_ALPHA, and other equations, textures on units 0 and 3, a
// read framebuffer, the alpha write off, a scissor): it draws (control), and every piece of that state reads the same
// after it, with no GL error.
// Douady–Hubbard on a page whose links land LATE_MS late (test/lib/late_links.js, as a GPU's parallel compile), with
// PLOT_ONE_BLEND's switch off from the page's first draw (GLR.plotOneBlend(false): with it on, the frame at rest draws
// the glide's colour plot state and no warm draw is made), at rest
// on plane z: some link is pending at rest (control), the colour plots' warm draw is made (control), and no
// GLR.warmColorPlot call is made while a link is pending: ready's links go first (#3065's one idle queue).
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { hold, wordsOff, UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const { blockingSource } = process.mainModule.require(path.join(DIR, '..', 'lib', 'gpu_probe.js'));
const { firstKeysSource } = process.mainModule.require(path.join(DIR, '..', 'lib', 'first_keys.js'));
const GP = process.mainModule.require(path.join(DIR, '..', '..', 'tools', 'glide_perf.js'));
const CONTROLS = 2, LATE_MS = 4000;
const { installLateLinks } = process.mainModule.require(path.join(DIR, '..', 'lib', 'late_links_kit.js'));
const DH = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 90 },
  shapes: [{ id: 'd1', kind: 'disc', c: [0.4, 0.2], r: 0.8, ci: 0, visible: true }],
  steps: [{ on: true, type: 'dh', params: { N: 64 } }] };
// (steps_opacity_cmd.js's scene: z^3, a disc about 0 and a small disc about 1.4)
const OPACITY = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 80 },
  shapes: [{ id: 's2', kind: 'disc', c: [0, 0], r: 1, ci: 0, visible: true }, { id: 's3', kind: 'disc', c: [1.4, 0], r: 0.3, ci: 1, visible: true }],
  steps: [{ on: true, type: 'pown', params: { n: 3 } }] };
// (the keys drawInverse drew into the default framebuffer's alpha alone, as Inside regions' mask draws the regions' fills)
const FILLS = "window.__firstKeys.first.filter((e) => e.by === 'drawInverse' && /\\|default\\|.*\\|cm0001\\|/.test(e.k)).map((e) => e.phase)";
const goOk = async (url) => { if (!(await go(url))) throw new Error('no load event for ' + url); };
const keys = await send('Page.addScriptToEvaluateOnNewDocument', { source: firstKeysSource });
// (the page opened on a saved state, at rest on plane z of the scope and surface asked for until its jobs are done and the
// colour plots' warm draw is made)
const open = async (state, tag, scope) => {
  const ns = `${tag}${Date.now()}`;
  await goOk(`http://localhost:${PORT}/gl-helpers.html`);
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(state))}); 1`);
  await goOk(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
  const up = 'typeof __cmwSteps === "function" && typeof __cmwSvX === "function" && !!window.GLR';
  const r = await settled({ max: 60000, until: up });
  if (!r.ok) throw new Error('the page hooks are not up after the navigation: ' + JSON.stringify(r));
  await wordsOff();
  await ev(`window.__firstKeys.phase = 'rest', __cmwSteps({ scope: '${scope}', surf: 'plane', go: 0, now: true }), 1`);
};
const REST = '__cmwSteps().invWarm && __cmwSteps().ready.ready && GLR.pendingLinks === 0 && __cmwSvX() === 0';
const rested = () => settled({ max: 120000, until: REST + ' && __cmwSvWarmPlots().done' });
// (the keys first drawn in phase, and those of them colorPass drew)
const fresh = async (phase) => {
  const all = await ev(`window.__firstKeys.first.filter((e) => e.phase === '${phase}').map((e) => e.by + ' ' + e.k)`);
  return { all, plot: all.filter((x) => /^colorPass /.test(x)) };
};
try {
  await view(1200, 800, false, false);
  // ---- Douady–Hubbard: the first press, held at u = 1/2, and the controls
  {
    await open(DH, 'fkdh', 'all');
    await ev("__cmwSet('paths', false), __cmwSet('sheets', false), __cmwSteps({ bare: true, T: 0 }), 1");
    await ev('__cmwSteps({ go: 0, now: true }), 1');
    const r = await rested();
    await ev(blockingSource);
    const press = async (phase) => {
      await ev(`window.__firstKeys.phase = '${phase}', window.__blocking.start(), 1`);
      let h, blocked;
      try { h = await hold(0.5); } finally { blocked = await ev('window.__blocking.stop()'); }
      await ev(`window.__firstKeys.phase = 'after-${phase}', window.__svScrubUp(), 1`);
      const copies = blocked.filter((x) => x[0] === '2d.drawImage');
      return { held: h.ok, wait: Math.max(0, ...copies.map((x) => x[1])), keys: await fresh(phase) };
    };
    const k = info['Douady–Hubbard'] = { rested: r.ok, press: await press('press'), controls: [] };
    ok('Douady–Hubbard: plane z rests with its jobs done and the colour plots\' warm draw made (control)', r.ok, k);
    ok('Douady–Hubbard: the first press is held at u = 1/2 (control)', k.press.held, k.press);
    ok('Douady–Hubbard: the first press draws the colour plot in no key the load and the rest did not',
      k.press.keys.plot.length === 0, k.press);
    for (let c = 1; c <= CONTROLS; c++) {
      await ev(`window.__firstKeys.phase = 'rest${c}', __cmwSet('srcView', { cx: ${c} / 90, cy: 0, s: 90 }), 1`);
      await ev(`__cmwSteps({ go: 0, now: true }), 1`);
      await settled({ max: 120000, until: `!__cmwSteps().moving && __cmwSvX() === 0 && ${UNHELD} && GLR.pendingLinks === 0` });
      k.controls.push(await press('control' + c));
    }
    ok('Douady–Hubbard: the presses after a pan and a rest draw no key the first did not (control)',
      k.controls.every((x) => x.held && x.keys.all.length === 0), k.controls);
    // ---- GLR.warmColorPlot puts back the state it touches
    const st = info['warmColorPlot\'s state'] = await ev(`(() => {
      const gl = GLR.gl, plot = __cmwSvWarmPlots().st(0);
      const sh = (t, src) => {
        const s = gl.createShader(t);
        gl.shaderSource(s, '#version 300 es\\nprecision mediump float;\\n' + src);
        gl.compileShader(s);
        return s;
      };
      const p = gl.createProgram();
      gl.attachShader(p, sh(gl.VERTEX_SHADER, 'void main() { gl_Position = vec4(0.0); }'));
      gl.attachShader(p, sh(gl.FRAGMENT_SHADER, 'out vec4 o; void main() { o = vec4(1.0); }'));
      gl.linkProgram(p);
      const vao = gl.createVertexArray(), t0 = gl.createTexture(), t3 = gl.createTexture(), rfb = gl.createFramebuffer();
      const own = new Map([[p, 'program'], [vao, 'vao'], [t0, 't0'], [t3, 't3'], [rfb, 'readFB'], [null, null]]);
      const nm = (o) => (own.has(o) ? own.get(o) : 'other');
      gl.useProgram(p); gl.bindVertexArray(vao);
      gl.disable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.blendEquationSeparate(gl.FUNC_ADD, gl.FUNC_SUBTRACT);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t0);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t3);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rfb);
      GLR.writeMask(true, false);
      const P = (x) => gl.getParameter(x);
      const read = () => {
        const active = P(gl.ACTIVE_TEXTURE), tex = [];
        for (let u = 0; u < 16; u++) { gl.activeTexture(gl.TEXTURE0 + u); tex.push(nm(P(gl.TEXTURE_BINDING_2D))); }
        gl.activeTexture(active);
        return { program: nm(P(gl.CURRENT_PROGRAM)), vao: nm(P(gl.VERTEX_ARRAY_BINDING)), blend: gl.isEnabled(gl.BLEND),
          fn: [gl.BLEND_SRC_RGB, gl.BLEND_DST_RGB, gl.BLEND_SRC_ALPHA, gl.BLEND_DST_ALPHA].map(P),
          eq: [P(gl.BLEND_EQUATION_RGB), P(gl.BLEND_EQUATION_ALPHA)], mask: [...P(gl.COLOR_WRITEMASK)],
          scissor: gl.isEnabled(gl.SCISSOR_TEST), box: [...P(gl.SCISSOR_BOX)], drawFB: nm(P(gl.DRAW_FRAMEBUFFER_BINDING)),
          readFB: nm(P(gl.READ_FRAMEBUFFER_BINDING)), active, tex };
      };
      let before = null, after = null, drew = null;
      GLR.scissored([[3, 4, 20, 10]], () => { before = read(); drew = GLR.warmColorPlot(plot); after = read(); });
      const err = gl.getError();
      GLR.writeMask(true, true);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.useProgram(null); gl.bindVertexArray(null);
      gl.blendEquation(gl.FUNC_ADD); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
      gl.deleteProgram(p); gl.deleteVertexArray(vao); gl.deleteTexture(t0); gl.deleteTexture(t3); gl.deleteFramebuffer(rfb);
      return { drew, err, before, after };
    })()`);
    const b = st.before || {};
    const set = b.program === 'program' && b.blend === false && b.scissor === true && !!b.mask && b.mask[3] === false
      && b.readFB === 'readFB' && !!b.tex && b.tex[3] === 't3';
    ok('warmColorPlot: it draws, with the test\'s state set (control)', st.drew === true && set, st);
    ok('warmColorPlot: every piece of the state it touches reads the same after it, with no GL error',
      JSON.stringify(st.before) === JSON.stringify(st.after) && st.err === 0, st);
  }
  // ---- the perf scenes: the first glide, plane z to plane w1, run to its end
  for (const run of ['pull', 'gamma', 'zeta']) {
    const [, , scope] = GP.RUNS[run];
    await open(GP.stateOf(run), 'fk' + run, scope);
    const r = await rested();
    await ev("window.__firstKeys.phase = 'glide', __cmwSteps({ go: 1 }), 1");
    const g = await settled({ max: 120000, only: true, until: '!__cmwSteps().moving && __cmwSvX() === 1' });
    const k = info[run] = { rested: r.ok, arrived: g.ok, keys: await fresh('glide') };
    ok(`${run}: plane z rests with its jobs done and the colour plots' warm draw made (control)`, r.ok, k);
    ok(`${run}: the glide arrives on plane w1 (control)`, g.ok, k);
    ok(`${run}: the first glide draws the colour plot in no key the load and the rest did not`, k.keys.plot.length === 0, k);
  }
  // ---- Inside regions: Play from plane z to its landing on plane w1
  {
    await open(OPACITY, 'fkin', 'in');
    await ev('__cmwSteps({ T: 0 }), 1');
    const r = await rested();
    await ev("window.__firstKeys.phase = 'play', __cmwSteps({ play: true }), 1");
    const g = await settled({ max: 120000, until: '!__cmwSteps().moving && __cmwSvX() === 1 && __cmwSteps().stage === 1' });
    await ev("window.__firstKeys.phase = 'landed', 1");
    const k = info['Inside regions'] = { rested: r.ok, arrived: g.ok, scope: await ev('__cmwSteps().scope'), keys: (await fresh('play')).all,
      fills: await ev(FILLS) };
    ok('Inside regions: plane z rests with its jobs done, in Inside regions, and the Play lands on plane w1 (control)', r.ok && g.ok && k.scope === 'in', k);
    ok('Inside regions: the regions\' fills are drawn into the alpha alone by the inverse pass (control)', k.fills.length > 0, k);
    ok('Inside regions: the Play to plane w1 draws in no key the load and the rest did not', k.keys.length === 0, k);
  }
  // ---- Douady–Hubbard with links landing late: no warm draw while a link is pending
  {
    // (each GLR.warmColorPlot call with the links pending then, and the most links pending at any 50 ms of the rest)
    const WARMS = `(() => {
      window.__warms = []; window.__pendMax = 0;
      let glr;
      const wrap = (G) => {
        if (!G || G.__warmsWrap || !G.warmColorPlot) return G;
        const w = G.warmColorPlot;
        G.warmColorPlot = function () {
          window.__warms.push(G.pendingLinks);
          return w.apply(this, arguments);
        };
        G.__warmsWrap = true;
        // (PLOT_ONE_BLEND's switch off from the page's first draw: with it on, the frame at rest draws the glide's colour plot
        // state and no warm draw is made, GLR.colorPlotCold)
        if (G.plotOneBlend) G.plotOneBlend(false);
        setInterval(() => { window.__pendMax = Math.max(window.__pendMax, G.pendingLinks); }, 50);
        return G;
      };
      const set = (v) => { glr = wrap(v); };
      Object.defineProperty(globalThis, 'GLR', { configurable: true, enumerable: true, get: () => glr, set });
    })()`;
    const late = await installLateLinks(send, LATE_MS);
    const warms = await send('Page.addScriptToEvaluateOnNewDocument', { source: WARMS });
    try {
      await open(DH, 'fklate', 'all');
      const r = await settled({ max: 120000, until: REST + ' && __cmwSvWarmPlots().done' });
      const k = info['links landing late'] = { rested: r.ok, warms: await ev('window.__warms') };
      k.pendMax = await ev('window.__pendMax');
      ok('links landing late: some link is pending at rest (control)', k.pendMax > 0, k);
      ok('links landing late: the colour plots\' warm draw is made (control)', r.ok && k.warms.length > 0, k);
      ok('links landing late: no warm draw is made while a link is pending', k.warms.every((n) => n === 0), k);
    } finally {
      await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: warms.identifier });
      await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: late.identifier });
    }
  }
} finally { await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: keys.identifier }); }

return { pass: fails.length === 0, fails, info };
