'use strict';
// The page-side counters of the glide tools (#2737, #2785), as scripts to install in the page:
//   COUNT  GL call counters (window.__glc: draws, uniforms, uploads, readPixels, framebuffer binds, programs, ...; getParameter
//          counts the reads that go to the GPU process, getParameterAll every read: see PAGE_SIDE_PARAMS; isEnabled,
//          getProgramParameter and getShaderParameter are counted, not gated), installed
//          before the perf suite's inject.js (whose sync readPixels they count too), and a sampler of the glide's place each
//          frame on the page's own requestAnimationFrame (window.__sampStart, __sampStop). tools/glide_perf.js uses it.
//   WORK   the work of each frame, counted, not timed (window.__gw): per frame, the WebGL draws, the vertices they draw
//          (count x instances), the pixels their viewports cover (an upper bound on the fragments shaded), the draws that
//          cover the whole drawing buffer, the uniform calls, the getParameter reads that go to the GPU process (gp: the
//          names PAGE_SIDE_PARAMS lacks, but for GPU_DISJOINT_EXT), the getError calls (err) and the checkFramebufferStatus
//          calls (fbs), both synchronous calls to the GPU process; and per GPU-layer pass (each GLR.* entry point, drawInverse
//          split as tools/glide_attrib.js splits it: .colour, .edge, .fill) its calls and the draws made inside it. A frame
//          is the work between two of the page's animation frames; __gw.start(f) begins recording the frames for which f()
//          is true (the glide is moving), __gw.stop() ends it and returns them; the frame in which f() turns false and
//          the work before its first true frame are left out, so frames counts the glide's moving frames, not all it drew.
//          Installed before the page's scripts
//          (with COUNT: the app keeps its own references to the GL calls it makes, so a wrapper added later would miss
//          them); __gw.passes() wraps the GL layer's entry points once the page has loaded (GLR). ci/glide_ratchet.js
//          uses it.
//   PASS   the passes' naming, page-script source that WORK and tools/glide_attrib.js both interpolate: passSkip (the GLR
//          entries that are not passes) and passName(k, a) (the entry's name, drawInverse's with .colour, .edge or .fill).
//   WHY    with __gw.start(f, { why: true }), each frame also lists the carried colour's layers as the GL layer was asked for
//          them (frame.why): each GLR.carryPrep (the mesh, its points, the state it was asked with, what it chose and the
//          draws made inside it), each GLR.drawPreMapped (a mesh drawn from its pre-mapped stand-in) and each
//          GLR.standInOf (a stand-in's box: whole, around or none). It reads the calls' arguments and results only, so the
//          counted work is the same with it on or off; ci/glide_ratchet.js --prep-log writes it.

const PASS = `const passSkip = /^(ok|palette|hexRGB)$|Status$|State$|Frames$|Ord$/;
  const passName = (k, a) => (k === 'drawInverse' && a[0] ? k + (a[0].edge ? '.edge' : a[0].carry ? '.colour' : '.fill') : k);`;

// The getParameter names Chrome answers in the page, from the WebGL context's own record of its state: the bindings, the
// active texture unit, the program in use, the viewport, the pixel-store settings, and the limits and strings read at
// start. Each costs 0-1.5 µs a call on a fresh context when idle, and under 100 µs right behind flushed draws (a single
// call there is timed with performance.now(), whose steps are 100 µs). Any other name (the write masks, the scissor box,
// blend, depth and cull state, TRANSFORM_FEEDBACK_ACTIVE, ...) is a synchronous call to the GPU process: 120-220 µs idle,
// and up to 2.4 ms when it waits behind the frame's queued draws. COUNT's getParameter counts only those, except
// GPU_DISJOINT_EXT; getParameterAll counts every read, so a storm of page-side reads still shows.
// isEnabled is answered in the page as well, for every cap (BLEND, SCISSOR_TEST, DEPTH_TEST, CULL_FACE, STENCIL_TEST,
// RASTERIZER_DISCARD, POLYGON_OFFSET_FILL, SAMPLE_COVERAGE, DITHER: 0-3 µs a call, idle or behind flushed draws, on
// Chrome 153), so COUNT counts it and nothing gates it. getError and checkFramebufferStatus go to the GPU process
// (70-150 µs and 23-163 µs), and WORK counts them per frame (err, fbs).
const PAGE_SIDE_PARAMS = [
  'ARRAY_BUFFER_BINDING', 'ELEMENT_ARRAY_BUFFER_BINDING', 'COPY_READ_BUFFER_BINDING', 'COPY_WRITE_BUFFER_BINDING',
  'PIXEL_PACK_BUFFER_BINDING', 'PIXEL_UNPACK_BUFFER_BINDING', 'UNIFORM_BUFFER_BINDING', 'TRANSFORM_FEEDBACK_BUFFER_BINDING',
  'TRANSFORM_FEEDBACK_BINDING', 'VERTEX_ARRAY_BINDING', 'FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING', 'RENDERBUFFER_BINDING',
  'TEXTURE_BINDING_2D', 'TEXTURE_BINDING_3D', 'TEXTURE_BINDING_CUBE_MAP', 'TEXTURE_BINDING_2D_ARRAY', 'SAMPLER_BINDING',
  'ACTIVE_TEXTURE', 'CURRENT_PROGRAM', 'VIEWPORT', 'UNPACK_ALIGNMENT', 'UNPACK_FLIP_Y_WEBGL', 'MAX_TEXTURE_SIZE', 'RENDERER',
];
// EXT_disjoint_timer_query's GPU_DISJOINT_EXT: a call to the GPU process too, but the app's timer poll reads it once for
// each frame whose timing result has arrived, which varies from run to run; COUNT counts it on its own (disjointReads)
// and WORK's gp leaves it out, so gp stays the same on every run of a build
const GPU_DISJOINT_EXT = 0x8FBB;

// (COUNT: inject.js times the app's callbacks, not the sampler's)
const COUNT = `(() => {
  window.__rafOrig = window.requestAnimationFrame.bind(window);
  window.__samp = { on: false, list: [], f: null };
  const tick = (ts) => { const S = window.__samp; if (!S.on) return; try { S.list.push([ts, S.f ? S.f() : 0]); } catch (e) {} window.__rafOrig(tick); };
  window.__sampStart = (f) => { const S = window.__samp; S.f = f; S.list = []; if (!S.on) { S.on = true; window.__rafOrig(tick); } };
  window.__sampStop = () => { window.__samp.on = false; return window.__samp.list; };
  const C = window.__glc = { readPixels: 0, getError: 0, getParameter: 0, getParameterAll: 0, disjointReads: 0, bufferData: 0, bufferSubData: 0, bufBytes: 0, texImage: 0, texSub: 0, texBytes: 0, uniform: 0, useProgram: 0, bindFramebuffer: 0, checkFramebufferStatus: 0, isEnabled: 0, getProgramParameter: 0, getShaderParameter: 0, draw: 0, clear: 0, fenceSync: 0, clientWait: 0, getQuery: 0, blit: 0, flush: 0, finish: 0 };
  const G = window.WebGL2RenderingContext && WebGL2RenderingContext.prototype; if (!G) return;
  const w = (n, f) => { const o = G[n]; if (!o) return; G[n] = function () { try { f(arguments); } catch (e) {} return o.apply(this, arguments); }; };
  const pageSide = new Set(${JSON.stringify(PAGE_SIDE_PARAMS)}.map((n) => G[n]).filter((v) => v != null));
  w('getParameter', (a) => { C.getParameterAll++; if (a[0] === ${GPU_DISJOINT_EXT}) C.disjointReads++; else if (!pageSide.has(a[0])) C.getParameter++; });
  for (const n of ['readPixels', 'getError', 'useProgram', 'bindFramebuffer', 'checkFramebufferStatus', 'isEnabled', 'getProgramParameter', 'getShaderParameter', 'clear', 'fenceSync', 'flush', 'finish']) w(n, () => C[n]++);
  w('clientWaitSync', () => C.clientWait++); w('getQueryParameter', () => C.getQuery++); w('blitFramebuffer', () => C.blit++);
  w('bufferData', (a) => { C.bufferData++; C.bufBytes += a[1] && a[1].byteLength ? a[1].byteLength : (typeof a[1] === 'number' ? a[1] : 0); });
  w('bufferSubData', (a) => { C.bufferSubData++; C.bufBytes += a[2] && a[2].byteLength ? a[2].byteLength : 0; });
  for (const n of ['texImage2D', 'texImage3D']) w(n, (a) => { C.texImage++; const d = [...a].find((x) => x && x.byteLength); if (d) C.texBytes += d.byteLength; });
  for (const n of ['texSubImage2D', 'texSubImage3D']) w(n, (a) => { C.texSub++; const d = [...a].find((x) => x && x.byteLength); if (d) C.texBytes += d.byteLength; });
  for (const n of Object.getOwnPropertyNames(G)) if (/^uniform/.test(n) && typeof G[n] === 'function' && !/Location|BlockBinding|Indices/.test(n)) w(n, () => C.uniform++);
  for (const n of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) w(n, () => C.draw++);
})();`;

const WORK = `(() => {
  if (window.__gw) return;
  ${PASS}
  const G = window.WebGL2RenderingContext && WebGL2RenderingContext.prototype;
  if (!G) return;
  const W = window.__gw = { on: false, f: null, frames: [], pass: null, why: false };
  const blank = () => Object.assign({ draws: 0, verts: 0, px: 0, full: 0, uni: 0, gp: 0, err: 0, fbs: 0, pass: {}, passDraws: {} }, W.why ? { why: [] } : {});
  W.cur = blank();
  // (WHY: a mesh's or a box's number, the same object the same number for the page's life; a call's entry)
  const ids = new WeakMap();
  let nid = 0;
  const idOf = (o) => { if (!o || typeof o !== 'object') return null; let i = ids.get(o); if (i == null) ids.set(o, (i = ++nid)); return i; };
  const WHY = {
    carryPrep: ([res, st], r) => ({ k: 'prep', m: idOf(res), n: res ? res.n : 0, L: st.L || 0, peel: !!st.peel, skip: !!st.skip,
      sc: st.scissors ? st.scissors.length : 0, depth: st.depth || '', got: r === false ? 'none' : r === true ? 'noCarry'
        : [r.e ? 'cache' : '', r.fill ? 'fill' : '', r.full ? 'sheet' : '', r.mask ? 'mask' : '', r.clip ? 'clip' : ''].filter(Boolean).join('+') || 'plain' }),
    drawPreMapped: ([res], r) => ({ k: 'pre', m: idOf(res), n: res ? res.n : 0, drawn: !!r }),
    standInOf: ([box], r) => ({ k: 'stand', b: idOf(box), got: r === 'whole' ? 'whole' : r ? 'around' : 'none' }),
  };
  // (each context's viewport: set by viewport(), else its drawing buffer's size)
  const vp = new WeakMap();
  const view = (g) => vp.get(g) || [g.drawingBufferWidth, g.drawingBufferHeight];
  const ov = G.viewport;
  G.viewport = function (x, y, w, h) { vp.set(this, [w, h]); return ov.apply(this, arguments); };
  const draw = (g, verts) => {
    if (!W.on) return;
    const c = W.cur, v = view(g), px = Math.max(0, v[0]) * Math.max(0, v[1]);
    c.draws++; c.verts += verts; c.px += px;
    if (v[0] >= g.drawingBufferWidth && v[1] >= g.drawingBufferHeight) c.full++;
    if (W.pass) c.passDraws[W.pass] = (c.passDraws[W.pass] || 0) + 1;
  };
  const wrap = (n, verts) => { const o = G[n]; if (!o) return; G[n] = function () { try { draw(this, verts(arguments)); } catch (e) {} return o.apply(this, arguments); }; };
  wrap('drawArrays', (a) => a[2]); wrap('drawElements', (a) => a[1]); wrap('drawRangeElements', (a) => a[3]);
  wrap('drawArraysInstanced', (a) => a[2] * a[3]); wrap('drawElementsInstanced', (a) => a[1] * a[4]);
  const pageSide = new Set(${JSON.stringify(PAGE_SIDE_PARAMS)}.map((n) => G[n]).filter((v) => v != null));
  const gp = G.getParameter;
  G.getParameter = function (p) { if (W.on && p !== ${GPU_DISJOINT_EXT} && !pageSide.has(p)) W.cur.gp++; return gp.apply(this, arguments); };
  for (const [n, k] of [['getError', 'err'], ['checkFramebufferStatus', 'fbs']]) {
    const o = G[n]; if (!o) continue;
    G[n] = function () { if (W.on) W.cur[k]++; return o.apply(this, arguments); };
  }
  for (const n of Object.getOwnPropertyNames(G)) {
    if (!/^uniform/.test(n) || typeof G[n] !== 'function' || /Location|BlockBinding|Indices/.test(n)) continue;
    const o = G[n]; G[n] = function () { if (W.on) W.cur.uni++; return o.apply(this, arguments); };
  }
  // (the passes: the outermost GLR call open names the draws made inside it; once GLR exists)
  W.passes = () => {
    if (W.wrapped || !window.GLR) return W.wrapped ? 1 : 0;
    for (const k of Object.keys(GLR)) {
      const f = GLR[k];
      if (typeof f !== 'function' || passSkip.test(k)) continue;
      const call = function (a) {
        if (!W.on || W.pass) return f.apply(this, a);
        const name = passName(k, a);
        W.cur.pass[name] = (W.cur.pass[name] || 0) + 1; W.pass = name;
        try { return f.apply(this, a); } finally { W.pass = null; }
      };
      // (WHY's entries are made around the counted call, inside a pass or not)
      const why = WHY[k];
      GLR[k] = function (...a) {
        if (!why || !W.on || !W.why) return call.call(this, a);
        const c = W.cur, d0 = c.draws, r = call.call(this, a);
        try { c.why.push(Object.assign(why(a, r), { draws: c.draws - d0 })); } catch (e) { /* (a call the log cannot read) */ }
        return r;
      };
    }
    W.wrapped = true;
    return 1;
  };
  const raf = window.__rafOrig || requestAnimationFrame.bind(window);
  const tick = () => { if (!W.on) return; let keep = false; try { keep = !!W.f(); } catch (e) {} if (keep) W.frames.push(W.cur); W.cur = blank(); raf(tick); };
  W.start = (f, o) => { W.f = f; W.why = !!(o && o.why); W.frames = []; W.cur = blank(); if (!W.on) { W.on = true; raf(tick); } return 1; };
  W.stop = () => { W.on = false; const fr = W.frames; W.frames = []; return fr; };
})();`;

module.exports = { COUNT, WORK, PASS, PAGE_SIDE_PARAMS, GPU_DISJOINT_EXT };
