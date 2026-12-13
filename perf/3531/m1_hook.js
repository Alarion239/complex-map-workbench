// M1 equivalent (#3531, #3558): each WebGL2 draw's pipeline key, first seen when and in which phase. Injected before the page's
// scripts. Key: context, program (its shaders' hash), the draw framebuffer's attachments' formats (and samples), the caps that
// are pipeline state (blend, depth, stencil, cull, A2C, sample coverage, discard, polygon offset), blend funcs/equations,
// colour/depth masks, depth func, draw buffers, topology and the bound VAO's enabled attribute formats. ANGLE/Vulkan keys a
// graphics pipeline on about this set; llvmpipe keys its fragment shader variants on a similar one.
(() => {
  const P = WebGL2RenderingContext.prototype;
  const O = { draw: P.drawArrays, en: P.enable, dis: P.disable, bfs: P.blendFuncSeparate };   // (the warm experiment's, unrecorded)
  const ids = new WeakMap(); let nextId = 1;
  const id = (o) => { if (!o) return 0; let i = ids.get(o); if (!i) { i = nextId++; ids.set(o, i); } return i; };
  const S = new WeakMap();
  const st = (gl) => {
    let s = S.get(gl);
    if (!s) {
      s = { ctx: id(gl), prog: null, drawFB: null, readFB: null, rb: null, unit: 0, tex: {}, vao: null, caps: {},
        blend: 'd', beq: 'd', cmask: '1111', dmask: 1, dfunc: 'd', dbufs: 'd', cull: 'd' };
      S.set(gl, s);
    }
    return s;
  };
  const fmt = new WeakMap();   // texture or renderbuffer -> 'ifmt' or 'ifmt xN'
  const fbAtt = new WeakMap(); // framebuffer -> { attachment: object }
  const vaoAtt = new WeakMap(); // vao (or the context for the default) -> { i: 'size type norm stride div on' }
  const progLabel = new WeakMap();
  const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
  const shSrc = new WeakMap(), progSh = new WeakMap();
  const wrap = (k, f) => { const o = P[k]; P[k] = function () { f.call(this, arguments); return o.apply(this, arguments); }; };
  const wrapAfter = (k, f) => { const o = P[k]; P[k] = function () { const r = o.apply(this, arguments); f.call(this, arguments, r); return r; }; };
  wrap('shaderSource', function (a) { shSrc.set(a[0], a[1]); });
  wrap('attachShader', function (a) { const l = progSh.get(a[0]) || []; l.push(a[1]); progSh.set(a[0], l); });
  wrap('linkProgram', function (a) {
    const src = (progSh.get(a[0]) || []).map((x) => shSrc.get(x) || '').join('\n');
    const m = /\/\/\s*cmw[:\s]+([^\n]{0,40})/.exec(src);
    progLabel.set(a[0], 'p' + id(a[0]) + ':' + hash(src) + ':' + src.length + (m ? ':' + m[1] : ''));
  });
  wrap('useProgram', function (a) { st(this).prog = a[0]; });
  wrap('bindFramebuffer', function (a) {
    const s = st(this);
    if (a[0] === 0x8D40) { s.drawFB = a[1]; s.readFB = a[1]; } else if (a[0] === 0x8CA9) s.drawFB = a[1]; else s.readFB = a[1];
  });
  const attFB = (gl, target) => { const s = st(gl); return target === 0x8CA8 ? s.readFB : s.drawFB; };
  const setAtt = (fb, att, obj) => { if (!fb) return; const m = fbAtt.get(fb) || {}; if (obj) m[att] = obj; else delete m[att]; fbAtt.set(fb, m); };
  wrap('framebufferTexture2D', function (a) { setAtt(attFB(this, a[0]), a[1], a[3]); });
  wrap('framebufferTextureLayer', function (a) { setAtt(attFB(this, a[0]), a[1], a[2]); });
  wrap('framebufferRenderbuffer', function (a) { setAtt(attFB(this, a[0]), a[1], a[3]); });
  wrap('activeTexture', function (a) { st(this).unit = a[0]; });
  wrap('bindTexture', function (a) { const s = st(this); s.tex[s.unit + ':' + a[0]] = a[1]; });
  const boundTex = (gl, target) => {
    const s = st(gl);
    const t = target >= 0x8515 && target <= 0x851A ? 0x8513 : target;
    return s.tex[s.unit + ':' + t];
  };
  wrap('texImage2D', function (a) { if (a[1] === 0) { const t = boundTex(this, a[0]); if (t) fmt.set(t, String(a[2])); } });
  wrap('texImage3D', function (a) { if (a[1] === 0) { const t = boundTex(this, a[0]); if (t) fmt.set(t, String(a[2])); } });
  wrap('texStorage2D', function (a) { const t = boundTex(this, a[0]); if (t) fmt.set(t, String(a[2])); });
  wrap('texStorage3D', function (a) { const t = boundTex(this, a[0]); if (t) fmt.set(t, String(a[2])); });
  wrap('bindRenderbuffer', function (a) { st(this).rb = a[1]; });
  wrap('renderbufferStorage', function (a) { const r = st(this).rb; if (r) fmt.set(r, String(a[1])); });
  wrap('renderbufferStorageMultisample', function (a) { const r = st(this).rb; if (r) fmt.set(r, a[2] + 'x' + a[1]); });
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
  wrap('drawBuffers', function (a) { st(this).dbufs = [...a[0]].join(','); });
  wrap('cullFace', function (a) { st(this).cull = String(a[0]); });
  wrap('bindVertexArray', function (a) { st(this).vao = a[0]; });
  const vaoMap = (gl) => { const s = st(gl), k = s.vao || gl; let m = vaoAtt.get(k); if (!m) { m = {}; vaoAtt.set(k, m); } return m; };
  const attr = (gl, i) => { const m = vaoMap(gl); return (m[i] = m[i] || { on: 0, f: 'f4', div: 0 }); };
  wrap('enableVertexAttribArray', function (a) { attr(this, a[0]).on = 1; });
  wrap('disableVertexAttribArray', function (a) { attr(this, a[0]).on = 0; });
  wrap('vertexAttribPointer', function (a) { attr(this, a[0]).f = a[1] + '.' + a[2] + '.' + (a[3] ? 1 : 0) + '.' + a[4]; });
  wrap('vertexAttribIPointer', function (a) { attr(this, a[0]).f = 'i' + a[1] + '.' + a[2] + '.' + a[3]; });
  wrap('vertexAttribDivisor', function (a) { attr(this, a[0]).div = a[1]; });
  const fbKey = (gl) => {
    const fb = st(gl).drawFB;
    if (!fb) { const c = gl.canvas; return 'default'; }
    const m = fbAtt.get(fb) || {};
    return Object.keys(m).sort().map((k) => (+k - 0x8CE0 >= 0 && +k - 0x8CE0 < 16 ? 'c' + (+k - 0x8CE0) : k) + '=' + (fmt.get(m[k]) || '?')).join(';');
  };
  const key = (gl, mode) => {
    const s = st(gl);
    const m = vaoMap(gl);
    const va = Object.keys(m).filter((i) => m[i].on).sort().map((i) => i + ':' + m[i].f + (m[i].div ? '/' + m[i].div : '')).join(' ');
    const caps = Object.keys(s.caps).sort().join('');
    return ['c' + s.ctx, s.prog ? progLabel.get(s.prog) || 'p' + id(s.prog) : 'noprog', 'fb[' + fbKey(gl) + ']', 'm' + mode, 'caps' + caps,
      caps.includes('B') ? 'bl' + s.blend + '/' + s.beq : '', 'cm' + s.cmask, caps.includes('D') ? 'dm' + s.dmask + 'df' + s.dfunc : '',
      'db' + s.dbufs, caps.includes('C') ? 'cu' + s.cull : '', 'va[' + va + ']'].filter(Boolean).join('|');
  };
  const M1 = window.__m1 = { phase: 'load', seen: new Map(), first: [], draws: {}, stackIn: {} };
  const record = (gl, mode, what) => {
    const k = what + '|' + key(gl, mode);
    M1.draws[M1.phase] = (M1.draws[M1.phase] || 0) + 1;
    if (M1.seen.has(k)) return;
    const e = { k, t: Math.round(performance.now()), phase: M1.phase };
    if (M1.stackIn[M1.phase]) e.stack = String(new Error().stack).split('\n').slice(3, 9).map((x) => x.trim().replace(/\(.*\//, '(')).join(' < ');
    M1.seen.set(k, e); M1.first.push(e);
  };
  // (the warm experiment: M1.warm = { hash, n }: the first drawArrays of the program whose label holds hash with blending off
  // is preceded by one draw of it blended ONE, ONE_MINUS_SRC_ALPHA (drawColorPlot's noValue state), which it then overwrites)
  const warmFirst = (gl, a) => {
    const w = M1.warm, s = st(gl);
    if (!w || w.n || !s.prog || !(progLabel.get(s.prog) || '').includes(w.hash) || gl.isEnabled(gl.BLEND) || s.cmask !== '1111' || s.drawFB) return;
    const sv = [gl.BLEND_SRC_RGB, gl.BLEND_DST_RGB, gl.BLEND_SRC_ALPHA, gl.BLEND_DST_ALPHA].map((x) => gl.getParameter(x));
    O.en.call(gl, gl.BLEND); O.bfs.call(gl, 1, 771, 1, 771); O.draw.apply(gl, a);
    O.bfs.apply(gl, sv); O.dis.call(gl, gl.BLEND);
    w.n = 1; w.t = Math.round(performance.now()); w.phase = M1.phase; w.key = key(gl, a[0]);
  };
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) {
    wrap(k, function (a) { if (k === 'drawArrays') warmFirst(this, a); record(this, a[0], 'draw'); });
  }
  wrap('clear', function (a) { record(this, 'clear' + a[0], 'clear'); });
  wrap('blitFramebuffer', function (a) {
    const s = st(this), rm = s.readFB ? fbAtt.get(s.readFB) || {} : {};
    const rk = s.readFB ? Object.keys(rm).map((x) => fmt.get(rm[x]) || '?').join(';') : 'default';
    record(this, 'blit' + a[8] + ':' + a[9] + ':from' + rk, 'blit');
  });
  wrap('readPixels', function (a) { record(this, 'read' + a[4] + '.' + a[5], 'read'); });
  wrap('generateMipmap', function () { record(this, 'mip', 'mip'); });
  M1.report = (phases) => M1.first.filter((e) => !phases || phases.includes(e.phase));
})();
