'use strict';
// Each WebGL2 draw's pipeline key, and the phase it was first drawn in, for a suite that checks a press draws no key the
// rest before it did not (#3531, #3558). A CommonJS module, as test/lib/gpu_probe.js is: a suite loads it with
// `const { firstKeysSource } = process.mainModule.require(path.join(DIR, '..', 'lib', 'first_keys.js'))` and adds the
// source before the page's own scripts (Page.addScriptToEvaluateOnNewDocument), so the page's first draws are counted.
// - The key is about what ANGLE's Vulkan back end builds a graphics pipeline for, and llvmpipe a fragment shader variant:
//   the program (its shaders' sources, hashed), the draw framebuffer (the default, or its attachments' formats), the
//   primitive, the capabilities that are pipeline state (blending, depth and stencil tests, culling, alpha to coverage,
//   sample coverage, rasterizer discard, polygon offset), the blend functions and equations while blending is on, the
//   colour write mask, the depth write mask and function while the depth test is on, and the bound vertex array's enabled
//   attributes' formats. The scissor and the viewport are dynamic state, not part of it.
// - window.__firstKeys: { phase (set by the suite), first: [{ k, phase, t, by }] (each key the first time it is drawn; by:
//   the function that called the draw, the first named one on the stack past the wrappers; ms: how long that first draw
//   call took, as the page called it; in: those of the names in watch (set by the suite: [] by default) on the draw's
//   stack), draws: { phase: count }, watch, watchDraws }. With watchDraws set to {} by the suite, every draw (not only a
//   key's first) whose stack passes a name in watch is counted there per phase and name, { phase: { name: count } }: a
//   suite that needs a path drawn in a phase whatever was drawn before it reads that, at a stack's cost per draw.
function install() {
  const P = WebGL2RenderingContext.prototype;
  const ids = new WeakMap();
  let nextId = 1;
  const id = (o) => { if (!o) return 0; let i = ids.get(o); if (!i) { i = nextId++; ids.set(o, i); } return i; };
  const states = new WeakMap();
  const st = (gl) => {
    let s = states.get(gl);
    if (!s) {
      s = { prog: null, drawFB: null, rb: null, unit: 0x84C0, tex: {}, vao: null, caps: {} };
      Object.assign(s, { blend: '1,0', beq: '32774', cmask: '1111', dmask: 1, dfunc: '513' });
      states.set(gl, s);
    }
    return s;
  };
  // (a texture's or renderbuffer's format; a framebuffer's attachments; a vertex array's attributes; a program's label)
  const fmt = new WeakMap(), fbAtt = new WeakMap(), vaoAtt = new WeakMap(), label = new WeakMap();
  const shSrc = new WeakMap(), progSh = new WeakMap();
  const hash = (s) => {
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return h.toString(36);
  };
  const wrap = (k, f) => { const o = P[k]; P[k] = function () { f.call(this, arguments); return o.apply(this, arguments); }; };
  wrap('shaderSource', function (a) { shSrc.set(a[0], a[1]); });
  wrap('attachShader', function (a) { const l = progSh.get(a[0]) || []; l.push(a[1]); progSh.set(a[0], l); });
  wrap('linkProgram', function (a) {
    const src = (progSh.get(a[0]) || []).map((x) => shSrc.get(x) || '').join('\n');
    label.set(a[0], hash(src) + ':' + src.length);
  });
  wrap('useProgram', function (a) { st(this).prog = a[0]; });
  wrap('bindFramebuffer', function (a) { if (a[0] !== 0x8CA8) st(this).drawFB = a[1]; });
  const setAtt = (gl, target, att, obj) => {
    const fb = target === 0x8CA8 ? null : st(gl).drawFB;
    if (!fb) return;
    const m = fbAtt.get(fb) || {};
    if (obj) m[att] = obj; else delete m[att];
    fbAtt.set(fb, m);
  };
  wrap('framebufferTexture2D', function (a) { setAtt(this, a[0], a[1], a[3]); });
  wrap('framebufferTextureLayer', function (a) { setAtt(this, a[0], a[1], a[2]); });
  wrap('framebufferRenderbuffer', function (a) { setAtt(this, a[0], a[1], a[3]); });
  wrap('activeTexture', function (a) { st(this).unit = a[0]; });
  wrap('bindTexture', function (a) { const s = st(this); s.tex[s.unit + ':' + a[0]] = a[1]; });
  // (the texture bound to target on the active unit; a cube map's faces are the cube map's)
  const bound = (gl, target) => {
    const s = st(gl);
    return s.tex[s.unit + ':' + (target >= 0x8515 && target <= 0x851A ? 0x8513 : target)];
  };
  const texFmt = (gl, target, f) => { const t = bound(gl, target); if (t) fmt.set(t, f); };
  for (const k of ['texImage2D', 'texImage3D']) wrap(k, function (a) { if (a[1] === 0) texFmt(this, a[0], a[2]); });
  for (const k of ['texStorage2D', 'texStorage3D']) wrap(k, function (a) { texFmt(this, a[0], a[2]); });
  wrap('bindRenderbuffer', function (a) { st(this).rb = a[1]; });
  wrap('renderbufferStorage', function (a) { if (st(this).rb) fmt.set(st(this).rb, a[1]); });
  wrap('renderbufferStorageMultisample', function (a) { if (st(this).rb) fmt.set(st(this).rb, a[2] + 'x' + a[1]); });
  const CAPS = { 0x0BE2: 'B', 0x0B71: 'D', 0x0B90: 'S', 0x0B44: 'C', 0x809E: 'A', 0x80A0: 'V', 0x8C89: 'R', 0x8037: 'O' };
  wrap('enable', function (a) { if (CAPS[a[0]]) st(this).caps[CAPS[a[0]]] = 1; });
  wrap('disable', function (a) { if (CAPS[a[0]]) delete st(this).caps[CAPS[a[0]]]; });
  wrap('blendFunc', function (a) { st(this).blend = a[0] + ',' + a[1]; });
  wrap('blendFuncSeparate', function (a) { st(this).blend = [...a].join(','); });
  wrap('blendEquation', function (a) { st(this).beq = String(a[0]); });
  wrap('blendEquationSeparate', function (a) { st(this).beq = [...a].join(','); });
  wrap('colorMask', function (a) { st(this).cmask = [...a].map((x) => (x ? 1 : 0)).join(''); });
  wrap('depthMask', function (a) { st(this).dmask = a[0] ? 1 : 0; });
  wrap('depthFunc', function (a) { st(this).dfunc = String(a[0]); });
  wrap('bindVertexArray', function (a) { st(this).vao = a[0]; });
  const attrs = (gl) => { const k = st(gl).vao || gl; let m = vaoAtt.get(k); if (!m) { m = {}; vaoAtt.set(k, m); } return m; };
  const attr = (gl, i) => { const m = attrs(gl); return (m[i] = m[i] || { on: 0, f: 'f4', div: 0 }); };
  wrap('enableVertexAttribArray', function (a) { attr(this, a[0]).on = 1; });
  wrap('disableVertexAttribArray', function (a) { attr(this, a[0]).on = 0; });
  wrap('vertexAttribPointer', function (a) { attr(this, a[0]).f = a[1] + '.' + a[2] + '.' + (a[3] ? 1 : 0); });
  wrap('vertexAttribIPointer', function (a) { attr(this, a[0]).f = 'i' + a[1] + '.' + a[2]; });
  wrap('vertexAttribDivisor', function (a) { attr(this, a[0]).div = a[1]; });
  const fbKey = (gl) => {
    const fb = st(gl).drawFB;
    if (!fb) return 'default';
    const m = fbAtt.get(fb) || {};
    return Object.keys(m).sort().map((k) => k + '=' + (fmt.get(m[k]) || '?')).join(';');
  };
  const key = (gl, mode) => {
    const s = st(gl), m = attrs(gl), caps = Object.keys(s.caps).sort().join('');
    const on = Object.keys(m).filter((i) => m[i].on).sort();
    const va = on.map((i) => i + ':' + m[i].f + (m[i].div ? '/' + m[i].div : '')).join(' ');
    const blend = caps.includes('B') ? 'bl' + s.blend + '/' + s.beq : '';
    const depth = caps.includes('D') ? 'dm' + s.dmask + 'df' + s.dfunc : '';
    const prog = s.prog ? label.get(s.prog) || 'p' + id(s.prog) : '-';
    const parts = [id(gl), prog, fbKey(gl), 'm' + mode, 'caps' + caps, blend, 'cm' + s.cmask, depth, 'va[' + va + ']'];
    return parts.filter(Boolean).join('|');
  };
  const K = window.__firstKeys = { phase: 'load', seen: new Set(), first: [], draws: {}, watch: [], watchDraws: null };
  // (the caller: the first named function on the stack past the prototype's wrappers, this kit's and any other's)
  const caller = () => {
    for (const l of String(new Error().stack).split('\n').slice(2)) {
      const m = /^\s*at (?:Object\.)?([\w$.]+) \(/.exec(l);
      if (m && m[1] !== 'caller') return m[1];
    }
    return '?';
  };
  // (a draw: its key counted, and a key's first draw recorded with the time the page's call took)
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) {
    const o = P[k];
    P[k] = function () {
      const kk = key(this, arguments[0]);
      K.draws[K.phase] = (K.draws[K.phase] || 0) + 1;
      if (K.watchDraws && K.watch.length) {
        const stack = String(new Error().stack), w = K.watchDraws[K.phase] || (K.watchDraws[K.phase] = {});
        for (const n of K.watch) if (stack.includes(n)) w[n] = (w[n] || 0) + 1;
      }
      if (K.seen.has(kk)) return o.apply(this, arguments);
      K.seen.add(kk);
      const stack = K.watch.length ? String(new Error().stack) : '';
      const e = { k: kk, phase: K.phase, t: Math.round(performance.now()), by: caller(), ms: 0, in: K.watch.filter((n) => stack.includes(n)) };
      K.first.push(e);
      const t0 = performance.now();
      try {
        return o.apply(this, arguments);
      } finally {
        e.ms = +(performance.now() - t0).toFixed(2);
      }
    };
  }
}
const firstKeysSource = '(' + install.toString() + ')();';
module.exports = { firstKeysSource };
