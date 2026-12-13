// A program keeps its uniforms, so a scalar uniform set to the value the program already holds is a call for nothing (a GL
// call a frame makes through the browser's command buffer): the frame's per-draw helpers (u1f, u1i, u2f, u3, u4f, u2i,
// src/gl/04-programs-resources.js) skip it. Counted over a steps-view frame that draws the pulled-back layer (the perf
// suite's stages3: shapes on planes 1-3 pulled back to z) and the carried colour of a glide's plane, with the framebuffer
// binds and status checks of the same frames:
// - redundant scalar sets (uniform1f/1i/2f/3f/4f/2i of the value the program holds, by program and location): none;
// - the frame still draws: the sets that reach the GL are many (the helpers' first sets and each changed value) and the
//   same frame's picture is the one a frame without the skip draws (the pixel check is the suites that read the picture:
//   this file counts calls).
// Control: the probe counts a repeated uniform1f as redundant and a changed one as not.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { sceneState } = process.mainModule.require(path.join(DIR, '..', 'regress', 'perf', 'scenes.js'));
const LOAD_MAX_MS = 60000;
// (installed before the page's scripts: the wrappers keep each program's scalar uniforms by location)
const PROBE = `(() => {
  const C = window.__uc = { on: false, sets: 0, red: 0, draws: 0, binds: 0, status: 0, who: {} };
  const P = WebGL2RenderingContext.prototype, held = new WeakMap();
  let cur = null;
  const use = P.useProgram;
  P.useProgram = function (p) { cur = p; return use.call(this, p); };
  for (const k of ['uniform1f', 'uniform1i', 'uniform2f', 'uniform3f', 'uniform4f', 'uniform2i']) {
    const f = P[k];
    P[k] = function (loc, ...a) {
      if (C.on && loc && cur) {
        let m = held.get(cur); if (!m) held.set(cur, m = new Map());
        const v = k + ':' + a.map((x) => Object.is(x, -0) ? '-0' : String(x)).join(',');
        C.sets++;
        if (m.get(loc) === v) { C.red++; const w = (new Error().stack.split('\\n')[3] || '').replace(/^.*at /, '').replace(/ \\(.*$/, '').slice(0, 40); C.who[w] = (C.who[w] || 0) + 1; }
        m.set(loc, v);
      } else if (loc && cur) {
        let m = held.get(cur); if (!m) held.set(cur, m = new Map());
        m.set(loc, k + ':' + a.map((x) => Object.is(x, -0) ? '-0' : String(x)).join(','));
      }
      return f.call(this, loc, ...a);
    };
  }
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) { const f = P[k]; P[k] = function (...a) { if (C.on) C.draws++; return f.apply(this, a); }; }
  const bind = P.bindFramebuffer; P.bindFramebuffer = function (t, f) { if (C.on) C.binds++; return bind.call(this, t, f); };
  const st = P.checkFramebufferStatus; P.checkFramebufferStatus = function (t) { if (C.on) C.status++; return st.call(this, t); };
})();`;
await send('Page.addScriptToEvaluateOnNewDocument', { source: PROBE });
const open = async (state) => {
  const ns = 'gluredund' + Date.now();
  await seed(ns, state);
  await go(`http://localhost:${PORT}/test.html?view=steps&ns=${ns}`);
  await settled({ max: LOAD_MAX_MS, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  await ev(`__cmwSteps({ surf: 'plane', scope: 'all', go: 0, now: true }); 1`);
  await settled({ max: LOAD_MAX_MS });
};
await open(sceneState('stages3'));
// the frames counted: the pulled-back layer's frames at rest on plane z, then parked half-way along the chain (carried colour)
const frames = async (park) => {
  await ev(`__cmwSteps(${park === null ? '{ go: 0, now: true }' : `{ park: ${park} }`}); 1`);
  await settled({ max: LOAD_MAX_MS });
  await ev('(() => { const C = window.__uc; C.sets = C.red = C.draws = C.binds = C.status = 0; C.who = {}; C.on = true; return 1; })()');
  // (a fresh frame each: the view is nudged and put back, so the page draws again)
  for (let i = 0; i < 3; i++) {
    await ev(`__cmwSteps({ park: ${park === null ? 0 : park} + ${(i + 1) * 0.01} }); new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
  }
  await settled({ max: LOAD_MAX_MS });
  return ev('(() => { const C = window.__uc; C.on = false; return JSON.parse(JSON.stringify(C)); })()');
};
for (const [name, park] of [['plane z, at rest', null], ['parked at 1.5 of the chain', 1.5]]) {
  const r = await frames(park);
  info[name] = r;
  ok(`${name}: the frames drew and set uniforms`, r.draws >= 3 && r.sets >= 20, r);
  ok(`${name}: no scalar uniform is set to the value its program already holds`, r.red === 0, { red: r.red, of: r.sets, who: r.who });
}
// z^3's three sheets tie over every w: the carried colour resolves them (carryResolve), whose pass 1 checks its target's
// status once, when it makes the target, not in every frame
const { openSteps, toPlane } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
await openSteps(PORT, [{ type: 'pown', params: { n: 3 }, on: true }]);
await ev(`__cmwForceForward(['__svAll']); 1`);
await toPlane(1);
const resolved0 = await ev('GLR.carryResolveFrames()');
// (rest frames of plane 1, each after one of plane 0: the plane z alternates with it)
await ev('(() => { const C = window.__uc; C.sets = C.red = C.draws = C.binds = C.status = 0; C.who = {}; C.on = true; return 1; })()');
for (let i = 0; i < 3; i++) {
  await toPlane(0);
  await toPlane(1);
}
const tie = await ev('(() => { const C = window.__uc; C.on = false; return JSON.parse(JSON.stringify(C)); })()');
info.tied = tie;
ok('z^3 at rest on plane 1: the frames drew, and carryResolve made their pass 1', tie.draws >= 3 && (await ev('GLR.carryResolveFrames()')) > resolved0, tie);
ok('z^3 at rest on plane 1: no framebuffer status check in the frames (the target was checked when made)', tie.status === 0, tie);
const ctl = await ev(`(() => {
  const gl = GLR.gl, C = window.__uc, mk = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); return sh; };
  const p = gl.createProgram();
  gl.attachShader(p, mk(gl.VERTEX_SHADER, '#version 300 es\\nvoid main() { gl_Position = vec4(0.0); }'));
  gl.attachShader(p, mk(gl.FRAGMENT_SHADER, '#version 300 es\\nprecision highp float; uniform float uF; out vec4 c; void main() { c = vec4(uF); }'));
  gl.linkProgram(p); gl.useProgram(p);
  const l = gl.getUniformLocation(p, 'uF');
  C.sets = C.red = 0; C.on = true;
  gl.uniform1f(l, 0.5); gl.uniform1f(l, 0.5); gl.uniform1f(l, 0.25);
  C.on = false;
  gl.deleteProgram(p);
  return { sets: C.sets, red: C.red };
})()`);
ok('control: a repeated uniform1f is counted as redundant, a changed one is not', ctl.sets === 3 && ctl.red === 1, ctl);
return { pass: fails.length === 0, fails, info };
