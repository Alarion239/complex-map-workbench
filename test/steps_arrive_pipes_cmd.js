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
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const READY_MS = 90000;     // the longest the page takes to be ready (a cold shader cache on lavapipe: about 25 s)
const REST_MS = 1500;       // the frames after the thread rests on the plane that count as its landing's (the hand-over's fade)
await view(1200, 800, false, false);
// (the recorder: window.__pk = { keys: Map key -> { t, raf }, raf: whether an animation frame runs now })
const RECORDER = `(() => {
  const R = window.__pk = { keys: new Map(), inRaf: 0 };
  const raf = window.requestAnimationFrame;
  window.requestAnimationFrame = function (cb) { return raf.call(window, function (t) { R.inRaf++; try { return cb(t); } finally { R.inRaf--; } }); };
  const P = WebGL2RenderingContext.prototype, labels = new WeakMap();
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
  const keyOf = (gl, inst) => {
    if (gl.getParameter(gl.FRAMEBUFFER_BINDING)) return null;
    const b = gl.isEnabled(gl.BLEND);
    return [label(gl, gl.getParameter(gl.CURRENT_PROGRAM)), Array.from(gl.getParameter(gl.COLOR_WRITEMASK)).map(Number).join(''),
      b ? [gl.BLEND_SRC_RGB, gl.BLEND_DST_RGB, gl.BLEND_SRC_ALPHA, gl.BLEND_DST_ALPHA, gl.BLEND_EQUATION_RGB, gl.BLEND_EQUATION_ALPHA].map((q) => gl.getParameter(q)).join('/') : 'noblend',
      inst ? 'inst' : 'flat', gl.isEnabled(gl.DEPTH_TEST) ? 'depth' : '', gl.isEnabled(gl.STENCIL_TEST) ? 'stencil' : ''].join(' ');
  };
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
    const f = P[k];
    P[k] = function () {
      const key = keyOf(this, /Instanced/.test(k));
      if (key && !R.keys.has(key)) R.keys.set(key, { t: performance.now(), raf: R.inRaf > 0 });
      return f.apply(this, arguments);
    };
  }
  // each rAF tick: the glide towards plane R.to (R.press(i) before the press): its first moving frame (anim), its first
  // frame on the plane (arrive), and when the thread rests there (rest: not moving, ready, the view fixed)
  R.g = null;
  R.press = (i) => { R.g = { to: i, press: performance.now(), ready: __cmwSteps().ready.ready, gating: null, anim: null, arrive: null, rest: null }; };
  // (after the press: whether it waits behind the Play gate)
  R.pressed = () => { R.g.gating = __cmwSteps().gating; };
  const tick = () => {
    const g = R.g;
    if (g && typeof __cmwSteps === 'function') {
      const s = __cmwSteps(), now = performance.now();
      if (g.anim == null && s.anim && s.stage !== g.to) g.anim = now;
      if (g.anim != null && g.arrive == null && s.stage === g.to) g.arrive = now;
      if (g.arrive != null && g.rest == null && !s.moving && s.ready.ready && typeof __cmwSvFixed === 'function' && __cmwSvFixed()) g.rest = now;
    }
    raf.call(window, tick);
  };
  raf.call(window, tick);
  // the keys the animation frames first drew in [a, b), and whether each was drawn before t0
  R.newIn = (a, b, t0) => [...R.keys].filter(([, v]) => v.raf && v.t >= a && v.t < b).map(([k]) => k).filter((k) => !(R.keys.get(k).t < t0));
  R.list = () => [...R.keys].map(([k, v]) => [k, Math.round(v.t), v.raf]);
})()`;
await send('Page.addScriptToEvaluateOnNewDocument', { source: RECORDER });
const openScene = async (tag, st) => {
  const ns = 'svpk' + tag + Date.now();
  await seed(ns, st);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!window.GLR && !!window.__pk` });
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
  ok(`${scope}: every pipeline state the glide's moving frames draw in was drawn before its first moving frame`, r.moving.length === 0, r.moving);
  ok(`${scope}: every pipeline state the landing's frames on w₁ draw in was drawn before the glide's first moving frame`, r.fresh.length === 0, r.fresh);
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

return { pass: fails.length === 0, fails, info };
