'use strict';
/* global window, WebGL2RenderingContext, CanvasRenderingContext2D, __cmwSteps */
// tools/lib/gl_trace_inject.js (#3692, #3065): the in-page half of tools/probes/gl_trace.js, a script for the browser's
// Page.addScriptToEvaluateOnNewDocument (test/regress/perf/cdp.js launch({ inject })): what the page's warm jobs ask of the GPU.
// It keeps window.__glt:
//   gd     [[submit, resolve|null, stack, signalled]]  the fences GLR.gpuDone() makes, and GLR.warmFence() and GLR.warmVariant() where
//          the page has them (#3684, #3698; a warmVariant with { fence: false } makes none and is not logged): the call's time, when its
//          promise settled, the 4 frames that asked, and what it settled with (true: the GPU signalled; false: gpuDone's or warmFence's
//          cap ran out, or no fence could be made; null while unresolved)
//   keys   [[t, key, fs hash, stack, fs length]]  the first use of each draw state; key = 'ctx|program|colorMask|blend|target|draw fn'
//          (+ '|depth' / '|stencil' where that test is on); the program's id is the order its first draw came in
//   draws  [[t, stack, key]]  every draw from `from` ms on (the state at the draw, the stack of the call)
//   jobs   [[t, 'b/u...']]  the idle queue (__cmwSteps().invJobs) every `jobsEvery` ms from `from` on: b, /u, then M mask, L land, P plain,
//          p plot, y layer, h half, s scope
//   slow   [{ t, ms, api, stack }]  the calls of 100 ms or more that wait on the GPU (drawImage, getProgramParameter, readPixels ...)
//   links  [[t, fs length, fs hash]]  every program link
// The shader bookkeeping (a program's fragment source at its link) has the shape of test/regress/perf/inject.js's shadersOf/srcOf, apart on
// purpose: that script is injected into the perf suite's runs for the inverse flag and the program's readiness, this one for the fragment
// shader's hash and length, and a shared helper would be a small in-page snippet both build from.
// A stack is "name:line:col" or ":line:col" frames joined by "<". It perturbs the page a little (a stack per draw from `from` on, a
// __cmwSteps() read every jobsEvery ms): times are not those of an unwrapped page.
function install(opts, logsFence) {
  const FROM = opts.from, EVERY = opts.jobsEvery, SLOW_MS = opts.slowMs;
  const T = window.__glt = { gd: [], keys: [], draws: [], jobs: [], slow: [], links: [] };
  const now = () => Math.round(performance.now());
  const stack = (n) => (new Error().stack || '').split('\n').slice(2, 2 + n).map((x) => {
    const m = /^\s*at (?:(\S+) \()?.*?(:\d+:\d+)\)?$/.exec(x);
    return m ? (m[1] || '') + m[2] : (/at (\S+)/.exec(x) || [])[1] || '?';
  }).join('<');

  // calls that wait for the GPU
  const wrapSlow = (proto, name, tag) => {
    const o = proto[name];
    if (!o) return;
    proto[name] = function (...a) {
      const t = performance.now(), r = o.apply(this, a), d = performance.now() - t;
      if (d >= SLOW_MS) T.slow.push({ t: Math.round(t), ms: Math.round(d), api: tag + '.' + name, stack: stack(5) });
      return r;
    };
  };
  for (const n of ['drawImage', 'getImageData', 'putImageData']) wrapSlow(CanvasRenderingContext2D.prototype, n, '2d');
  const P = WebGL2RenderingContext.prototype;
  for (const n of ['readPixels', 'finish', 'flush', 'clientWaitSync', 'getProgramParameter']) wrapSlow(P, n, 'gl');

  // each program's fragment shader: its hash and length, from the shaders attached when it links
  const types = new WeakMap(), srcs = new WeakMap(), attached = new WeakMap();
  const wrap = (name, f) => { const o = P[name]; P[name] = function (...a) { f.apply(this, a); return o.apply(this, a); }; };
  const createShader = P.createShader;
  P.createShader = function (type) { const s = createShader.call(this, type); if (s) types.set(s, type); return s; };
  wrap('shaderSource', (sh, s) => { srcs.set(sh, s); });
  wrap('attachShader', (p, sh) => { (attached.get(p) || attached.set(p, []).get(p)).push(sh); });
  const hash = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(16); };
  const link = P.linkProgram;
  P.linkProgram = function (p) {
    const fs = (attached.get(p) || []).find((sh) => types.get(sh) === this.FRAGMENT_SHADER), s = (fs && srcs.get(fs)) || '';
    p.__fsh = hash(s); p.__fsl = s.length;
    T.links.push([now(), s.length, p.__fsh]);
    return link.call(this, p);
  };

  // the draw state, and its first use
  let cur = null, mask = '1111', blend = false, depth = false, stencil = false, fbo = 'def', nProg = 0, nFbo = 0, nCtx = 0;
  const seen = new Set();
  wrap('useProgram', (p) => { cur = p; });
  wrap('colorMask', (r, g, b, a) => { mask = (r ? '1' : '0') + (g ? '1' : '0') + (b ? '1' : '0') + (a ? '1' : '0'); });
  const enable = P.enable, disable = P.disable;
  const toggle = (c, gl, on) => { if (c === gl.BLEND) blend = on; else if (c === gl.DEPTH_TEST) depth = on; else if (c === gl.STENCIL_TEST) stencil = on; };
  P.enable = function (c) { toggle(c, this, true); return enable.call(this, c); };
  P.disable = function (c) { toggle(c, this, false); return disable.call(this, c); };
  const bind = P.bindFramebuffer;
  P.bindFramebuffer = function (t, f) { fbo = f ? (f.__id || (f.__id = 'fb' + (++nFbo))) : 'def'; return bind.call(this, t, f); };
  for (const n of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
    const o = P[n];
    P[n] = function (...a) {
      if (cur) {
        const t = now();
        if (!cur.__pid) cur.__pid = 'p' + (++nProg);
        if (!this.__cid) this.__cid = ++nCtx;
        const key = `c${this.__cid}|${cur.__pid}|${mask}|${blend ? 'B' : '-'}|${fbo}|${n.slice(4)}${depth ? '|depth' : ''}${stencil ? '|stencil' : ''}`;
        if (!seen.has(key)) { seen.add(key); T.keys.push([t, key, cur.__fsh || '', stack(4), cur.__fsl || 0]); }
        if (t >= FROM) T.draws.push([t, stack(4), key]);
      }
      return o.apply(this, a);
    };
  }

  // the fences, once the page has made GLR: GLR.gpuDone, and the warm fences the idle queue goes through where the page has them
  // (GLR.warmFence, GLR.warmVariant: #3684, #3698)
  const wait = setInterval(() => {
    if (!window.GLR || !GLR.gpuDone) return;
    clearInterval(wait);
    for (const name of ['gpuDone', 'warmFence', 'warmVariant']) {
      const fn = GLR[name];
      if (typeof fn !== 'function') continue;
      GLR[name] = function (...a) {
        if (!logsFence(name, a)) return fn.apply(this, a);
        const e = [now(), null, stack(4), null];
        T.gd.push(e);
        const p = fn.apply(this, a);
        Promise.resolve(p).then((ok) => { e[1] = now(); e[3] = typeof ok === 'boolean' ? ok : null; });
        return p;
      };
    }
  }, 1);

  // the idle queue
  setInterval(() => {
    try {
      if (performance.now() < FROM || !window.__cmwSteps) return;
      const q = __cmwSteps();
      const flags = (j) => [['mask', 'M'], ['land', 'L'], ['plain', 'P'], ['plot', 'p'], ['layer', 'y'], ['half', 'h'], ['scope', 's']]
        .map(([k, c]) => (j[k] ? c : '')).join('');
      T.jobs.push([now(), q.invJobs.map((j) => `${j.b}${j.u != null ? '/' + j.u : ''}${flags(j)}`).join(' ')]);
    } catch (e) { /* (before the steps view's state exists) */ }
  }, EVERY);
}

// whether a call of the page's fence makers makes a fence: GLR.warmVariant with { fence: false } draws inside a frame its caller fences
// itself and answers true at once, so it is no entry of the log (its caller's own fence is)
const logsFence = (name, args) => !(name === 'warmVariant' && !!args[1] && args[1].fence === false);

// the script to inject: from (ms, the page's clock): the draws and the queue are logged from there; jobsEvery: the queue's sampling
// interval; slowMs: the calls this long are kept
const source = ({ from = 7000, jobsEvery = 200, slowMs = 100 } = {}) =>
  `(${install.toString()})(${JSON.stringify({ from, jobsEvery, slowMs })}, ${logsFence.toString()});`;

module.exports = { source };
