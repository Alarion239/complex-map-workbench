  // ---- one pipeline variant warmed at a time: warmVariant(prog, st) ----
  // Where a program's GPU pipeline is compiled at its first draw in a pipeline state (llvmpipe: a JIT on the GPU process's
  // thread; Metal and Direct3D's drivers alike), the first frame that draws it in that state waits for the compile, in its
  // copy to the pane (blit's drawImage). warmVariant makes one such variant ahead of that frame: prog drawn once into one
  // pixel of st's target, in st's state, from an empty vertex array (its three vertices at one point, so nothing is
  // rasterised and no pixel changes), followed by a fence of its own (warmFence). The promise it answers settles once the
  // GPU has run the draw, so a caller that submits the next variant only then keeps one compile in flight, and a frame
  // that has to wait for the GPU waits for that one at most.
  // prog: a linked WebGLProgram, or an entry holding one as p (an inverse entry, progs' and the static programs' alike).
  // st: { target: null (the frame's drawing buffer, multisampled) or a WebGLFramebuffer (which fixes the format),
  //       mask: [r, g, b, a] the colour write mask (default all four), blend: false | true (the frames' own,
  //       ONE / ONE_MINUS_SRC_ALPHA, resetState) | [src, dst] | [srcRGB, dstRGB, srcA, dstA] | those four and
  //       [eqRGB, eqA], instanced: one instance through drawArraysInstanced, mode: the primitive (TRIANGLES),
  //       depth: false | [func, write], stencil: false | [func, ref, mask, fail, zfail, zpass, writeMask] (front and back
  //       alike), cull: false | the face culled, offset: polygon offset on,
  //       layout: the vertex layout, [[index, size, type, normalized, stride, offset, integer, divisor]] (a vertex
  //       array of those attributes over a buffer of zeros, warmZeros: every vertex at one point),
  //       fence: false for a draw inside a frame its caller flushes and fences itself (no fence of its own, answered true) }
  // -> a promise of true (the GPU ran it), false (no context, a lost one, no program, or the fence cap reached).
  // The GL state it touched is put back as the frames expect it (resetState, all four colour channels, no scissor, the
  // drawing buffer bound and the frame's viewport).
  const WARM_FENCE_MS = 60000;
  let warmFenceCap = WARM_FENCE_MS, warmFenceStuck = false, warmFencePending = 0, warmVariants = 0, warmFenceCaps = 0;
  function warmVariant(prog, st = {}) {
    const p = prog && typeof prog === 'object' && 'p' in prog ? prog.p : prog;
    if (!ok || lost || !gl || !p) return Promise.resolve(false);
    try {
      gl.bindFramebuffer(gl.FRAMEBUFFER, st.target || null);
      gl.useProgram(p);
      resetState();
      const b = st.blend;
      if (b === false) gl.disable(gl.BLEND);
      else if (Array.isArray(b)) {
        if (b.length >= 4) gl.blendFuncSeparate(b[0], b[1], b[2], b[3]); else gl.blendFunc(b[0], b[1]);
        if (b.length === 6) gl.blendEquationSeparate(b[4], b[5]);
      }
      const m = st.mask || [true, true, true, true];
      colorMask(m[0], m[1], m[2], m[3]);
      if (st.depth) { gl.enable(gl.DEPTH_TEST); gl.depthFunc(st.depth[0]); gl.depthMask(st.depth[1]); }
      const sc = st.stencil;
      if (sc) { gl.enable(gl.STENCIL_TEST); gl.stencilFunc(sc[0], sc[1], sc[2]); gl.stencilOp(sc[3], sc[4], sc[5]); gl.stencilMask(sc[6]); }
      if (st.cull) { gl.enable(gl.CULL_FACE); gl.cullFace(st.cull); }
      if (st.offset) gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.enable(gl.SCISSOR_TEST); setScissor(0, 0, 1, 1);
      gl.bindVertexArray(st.layout && st.layout.length ? warmLayout(st.layout) : empty());
      const mode = st.mode ?? gl.TRIANGLES;
      if (st.instanced) gl.drawArraysInstanced(mode, 0, 3, 1); else gl.drawArrays(mode, 0, 3);
    } finally {
      gl.bindVertexArray(null);
      if (st.stencil) { gl.disable(gl.STENCIL_TEST); gl.stencilMask(0xff); }
      if (st.blend && Array.isArray(st.blend) && st.blend.length === 6) gl.blendEquation(gl.FUNC_ADD);
      colorMask(true, true, true, true);
      gl.disable(gl.SCISSOR_TEST);
      resetState();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(vpX, vpY, fw, fh);
    }
    if (st.fence === false) return Promise.resolve(true);
    warmVariants++;
    // (an inverse entry drawn into the drawing buffer is warm, as warmInverse's draw leaves it: a live frame no longer leaves
    // it out as cold, drawInverse; its first draw in the state warmed builds nothing)
    if (p !== prog && prog.inv && !st.target) prog.warm = true;
    return warmFence();
  }
  // (a vertex array of layout over a buffer of zeros, kept per layout: the attributes' formats and divisors are those of
  // the draw it stands for, so the pipeline is the same, and every vertex reads zeros)
  let warmZeros = null, warmZerosN = 0;
  const warmVaos = new Map();
  function warmLayout(layout) {
    const k = JSON.stringify(layout);
    let v = warmVaos.get(k);
    if (v) return v;
    const need = Math.max(...layout.map((a) => a[5] + Math.max(a[4], 16) * 4), 64);
    if (need > warmZerosN) { if (warmZeros) gl.deleteBuffer(warmZeros); warmZeros = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, warmZeros); gl.bufferData(gl.ARRAY_BUFFER, need, gl.STATIC_DRAW); warmZerosN = need; for (const o of warmVaos.values()) gl.deleteVertexArray(o); warmVaos.clear(); }
    v = gl.createVertexArray();
    gl.bindVertexArray(v);
    gl.bindBuffer(gl.ARRAY_BUFFER, warmZeros);
    for (const [i, size, type, norm, stride, offset, integer, divisor] of layout) {
      gl.enableVertexAttribArray(i);
      if (integer) gl.vertexAttribIPointer(i, size, type, stride, offset); else gl.vertexAttribPointer(i, size, type, norm, stride, offset);
      gl.vertexAttribDivisor(i, divisor);
    }
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    warmVaos.set(k, v);
    return v;
  }
  // The pipeline variants a draw routine would build, for warmVariant to build one at a time ahead of it (#3630):
  // warmRecord(fn) runs fn with its draws recorded and not made (the context's draw calls answer nothing; readPixels and
  // finish are skipped, so nothing waits for the GPU or reads it back), each draw's pipeline state read as it is asked
  // for: the program, the target (the bound draw framebuffer), the colour write mask, blending, the depth and stencil
  // tests, culling, polygon offset, the primitive, instancing and the vertex layout (pipe, glProg: no call to the GPU
  // process). -> [{ prog, st, key }] of the states
  // no warmVariant made yet (warmMade, by key), each once; fn's own answer is dropped. fn's other GL work (its targets,
  // uploads and uniforms) is done as its draw would do it.
  const warmMade = new Set(), warmObjIds = new WeakMap();
  let warmObjN = 0;
  const warmId = (o) => { if (!o) return 0; let n = warmObjIds.get(o); if (!n) { n = ++warmObjN; warmObjIds.set(o, n); } return n; };
  // The pipeline state the frames set, kept as they set it (pipe; shadowPipeline wraps the context's setters once, at
  // init): warmRecord reads it there, as a read of the context's own state asks the GPU process and waits for it (about 1
  // ms a draw's reads, and the whole of a batch the GPU still runs). GL's defaults at the start and after a restore
  // (pipeReset). layouts: each vertex array's attributes, index -> [index, size, type, normalized, stride, offset,
  // integer, divisor, enabled]
  const pipe = { fb: null, vao: null, caps: new Set(), blend: null, mask: null, depth: null, stencil: null, cull: 0, layouts: new Map() };
  function pipeReset() {
    Object.assign(pipe, { fb: null, vao: null, caps: new Set(), blend: [1, 0, 1, 0, 0x8006, 0x8006], mask: [true, true, true, true], depth: [0x0201, true],
      stencil: [0x0207, 0, 0xffffffff, 0x1e00, 0x1e00, 0x1e00, 0xffffffff], cull: 0x0405, layouts: new Map() });
  }
  function shadowPipeline(g) {
    pipeReset();
    const wrap = (k, f) => { const f0 = g[k].bind(g); g[k] = (...a) => { f(...a); return f0(...a); }; };
    const front = (face) => face !== g.BACK;
    const st = (i, v) => { pipe.stencil = pipe.stencil.slice(); pipe.stencil.splice(i, v.length, ...v); };
    const vattr = (i) => {
      let l = pipe.layouts.get(pipe.vao);
      if (!l) pipe.layouts.set(pipe.vao, (l = new Map()));
      let a = l.get(i);
      if (!a) l.set(i, (a = [i, 4, g.FLOAT, false, 0, 0, false, 0, false]));
      return a;
    };
    wrap('bindFramebuffer', (t, fb) => { if (t === g.FRAMEBUFFER || t === g.DRAW_FRAMEBUFFER) pipe.fb = fb; });
    wrap('bindVertexArray', (v) => { pipe.vao = v; });
    wrap('deleteVertexArray', (v) => { pipe.layouts.delete(v); });
    wrap('enable', (c) => { pipe.caps.add(c); });
    wrap('disable', (c) => { pipe.caps.delete(c); });
    wrap('blendFunc', (a, b) => { pipe.blend = [a, b, a, b, pipe.blend[4], pipe.blend[5]]; });
    wrap('blendFuncSeparate', (a, b, c, d) => { pipe.blend = [a, b, c, d, pipe.blend[4], pipe.blend[5]]; });
    wrap('blendEquation', (e) => { pipe.blend = [...pipe.blend.slice(0, 4), e, e]; });
    wrap('blendEquationSeparate', (e, f) => { pipe.blend = [...pipe.blend.slice(0, 4), e, f]; });
    wrap('colorMask', (r, gr, b, a) => { pipe.mask = [!!r, !!gr, !!b, !!a]; });
    wrap('depthFunc', (f) => { pipe.depth = [f, pipe.depth[1]]; });
    wrap('depthMask', (m) => { pipe.depth = [pipe.depth[0], !!m]; });
    wrap('stencilFunc', (f, r, m) => st(0, [f, r, m >>> 0]));
    wrap('stencilFuncSeparate', (face, f, r, m) => { if (front(face)) st(0, [f, r, m >>> 0]); });
    wrap('stencilOp', (a, b, c) => st(3, [a, b, c]));
    wrap('stencilOpSeparate', (face, a, b, c) => { if (front(face)) st(3, [a, b, c]); });
    wrap('stencilMask', (m) => st(6, [m >>> 0]));
    wrap('stencilMaskSeparate', (face, m) => { if (front(face)) st(6, [m >>> 0]); });
    wrap('cullFace', (m) => { pipe.cull = m; });
    wrap('enableVertexAttribArray', (i) => { vattr(i)[8] = true; });
    wrap('disableVertexAttribArray', (i) => { vattr(i)[8] = false; });
    wrap('vertexAttribPointer', (i, size, type, norm, stride, offset) => { vattr(i).splice(1, 6, size, type, !!norm, stride, offset, false); });
    wrap('vertexAttribIPointer', (i, size, type, stride, offset) => { vattr(i).splice(1, 6, size, type, false, stride, offset, true); });
    wrap('vertexAttribDivisor', (i, d) => { vattr(i)[7] = d; });
  }
  // a draw's pipeline state, warmVariant's st, from pipe
  function warmState(mode, instanced) {
    const on = (c) => pipe.caps.has(c);
    const layout = [...((pipe.layouts.get(pipe.vao) || new Map()).values())].filter((a) => a[8]).map((a) => a.slice(0, 8)).sort((a, b) => a[0] - b[0]);
    return { target: pipe.fb, mask: pipe.mask.slice(), blend: on(gl.BLEND) ? pipe.blend.slice() : false, depth: on(gl.DEPTH_TEST) ? pipe.depth.slice() : false,
      stencil: on(gl.STENCIL_TEST) ? pipe.stencil.slice() : false, cull: on(gl.CULL_FACE) ? pipe.cull : false, offset: on(gl.POLYGON_OFFSET_FILL), mode, instanced, layout };
  }
  function warmRecord(fn) {
    if (!ok || lost || !gl) return [];
    const out = [], seen = new Set(), names = ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'readPixels', 'finish'];
    const own = names.map((k) => [k, Object.prototype.hasOwnProperty.call(gl, k) ? gl[k] : undefined]);
    const rec = (instanced) => function (mode) {
      const prog = glProg;
      if (!prog) return;
      const st = warmState(mode, instanced);
      const key = [warmId(prog), warmId(st.target), JSON.stringify([st.mask, st.blend, st.depth, st.stencil, st.cull, st.offset, mode, instanced, st.layout])].join('|');
      if (warmMade.has(key) || seen.has(key)) return;
      seen.add(key);
      out.push({ prog, st, key });
    };
    gl.drawArrays = rec(false); gl.drawElements = rec(false); gl.drawArraysInstanced = rec(true); gl.drawElementsInstanced = rec(true);
    gl.readPixels = () => {}; gl.finish = () => {};
    try { fn(); } catch (e) { /* the routine's own failure: its draw reports it */ } finally {
      for (const [k, f] of own) { if (f === undefined) delete gl[k]; else gl[k] = f; }
    }
    return out;
  }
  // a recorded variant (warmRecord's) made by warmVariant, and kept as made; -> warmVariant's promise
  function warmReplay(v) {
    if (gl.isContextLost() || !gl.isProgram(v.prog) || (v.st.target && !gl.isFramebuffer(v.st.target))) return Promise.resolve(false);
    warmMade.add(v.key);
    return warmVariant(v.prog, v.st);
  }
  // the linked program a frame draws with, for warmVariant, or null while it has not linked:
  // what.inv, an inverse path's state (inverseWarmup's st): its entry; what.mask, the tiling's inverse program at opacity
  // what.mask on the flat plane (inverseRequest's, the regions' mask's): its entry; what.plot, a colour plot's state
  // (drawColorPlot's st): the plot's own program; what.name, a static program's (drawGrid's 'grid'), which no frame may
  // have drawn yet: started here as no pane's (getProg's warm), and null until it has linked (in the background with
  // KHR_parallel_shader_compile; else once its link fence has signalled)
  function warmProg(what) {
    if (!ok || lost || !what) return null;
    let r = null;
    if (what.inv) { const { B, globe, extra } = invArgs(what.inv, null); r = invProgram(B, globe, false, extra, what.inv.inv, !!what.inv.offView); }
    else if (what.mask) r = invProgram(invB(what.mask), false, false, undefined, null, false);
    else if (what.plot) return getProg(colorPlotOf(what.plot).pname, cur, false, what.plot.map) || null;
    else if (what.name) return getProg(what.name, cur, true, undefined, true, true) || null;
    return r && r.state === 'ready' ? r.P : null;
  }
  // the link of warmProg's program for what: 'ready'; 'pending', asked for and still linking (warmProg's null meaning
  // "not yet"); 'none', not asked for or failed (nothing will come of waiting)
  function warmProgState(what) {
    if (!ok || lost || !what) return 'none';
    if (warmProg(what)) return 'ready';
    let e = null;
    if (what.inv) { const { B, globe, extra } = invArgs(what.inv, null); e = invProgram(B, globe, false, extra, what.inv.inv, !!what.inv.offView); }
    else if (what.mask) e = invProgram(invB(what.mask), false, false, undefined, null, false);
    else e = progs.get(progId(what.plot ? colorPlotOf(what.plot).pname : what.name, cur, what.plot ? what.plot.map : undefined));
    return e && e.state === 'pending' ? 'pending' : 'none';
  }
  // a fence after the commands issued so far, polled between tasks (gpuDone's), never waited on: -> a promise of whether
  // the GPU ran them. A lost context settles it at once (the poll reads isContextLost); a fence still unsignalled after
  // warmFenceCap ms settles false with a warning, so a hung driver leaves neither the warm queue nor the frames deferred
  // behind it (warmPending) waiting for ever. warmPending(): whether a warm fence is pending
  function warmFence() {
    warmFencePending++;
    const t0 = performance.now();
    return (warmFenceStuck ? new Promise((res) => setTimeout(() => res(false), warmFenceCap)) : gpuDone(warmFenceCap)).then((done) => {
      warmFencePending--;
      if (!done && !lost && performance.now() - t0 >= warmFenceCap - 1) { warmFenceCaps++; console.warn(`GLR.warmFence: no signal after ${Math.round(warmFenceCap)} ms (a hung driver?); the warm-up goes on`); }
      return !!done && !lost;
    });
  }
  const warmPending = () => warmFencePending > 0;
  // TEST-HOOK (dropped from the published page by build.py)
  // (tests, on the api object's: the variants warmed and the fences pending and capped since the page opened;
  // warmFenceTest({ stuck, cap }): the fences after it never signal (a hung driver's) and settle at cap ms, which also
  // replaces WARM_FENCE_MS; {} puts both back)
  const warmStats = () => ({ variants: warmVariants, pending: warmFencePending, capped: warmFenceCaps, cap: warmFenceCap });
  const warmFenceTest = (o = {}) => { warmFenceStuck = !!o.stuck; warmFenceCap = o.cap > 0 ? +o.cap : WARM_FENCE_MS; };
  // TEST-HOOK
  // ---- link fences: an inverse program's link read once the GPU has run the link ----
  // Where links do not run in the background (no KHR_parallel_shader_compile), the link status of an inverse program, or
  // of a program without the chain the warm-up starts (getProg's warm), is read only once a fence issued after its link has signalled (e.linked; gpuDone's, polled, never waited on): the GPU
  // process has run the link by then, so the read does not hold the main thread for it (11.8-13.7 s for a 168 KB program
  // on lavapipe, read in the steps view's warm-up just after its link, #3630). A fence still unsignalled after
  // warmFenceCap ms (warmFence's, 60 s) lets the read wait, with a warning, so a hung driver leaves no program pending for
  // ever (GLR.warmFenceTest's stuck fence holds this one too). The status is read as the fence settles (finishInv, finishLink), so a
  // program nothing asks for again (one a warm job looked at last) is not left pending, where progStatus would count it
  // for ever; a program a pane draws then tells the app (GLR.onReady), as the compile poll does where links run in the
  // background. A held one (holdInverse) is read at its release. The tests that wait for programs (syncDepth) read it at once
  // (linkFences: the fences not yet settled; linkPending(), GLR's: whether one is, while which the steps view's warm-up
  // submits no draw, so none is queued ahead of a later link)
  let linkFences = 0;
  const linkPending = () => linkFences > 0;
  function linkFence(e) {
    if (pcExt || syncDepth > 0) return;
    e.linked = false;
    linkFences++;
    const t0 = performance.now();
    let rec = null;
    // TEST-HOOK (dropped from the published page by build.py)
    // (window.__cmwLinkFences: each link fence as [start, settle (null while pending), program, its source's size,
    // signalled before the cap], page times; loadkit's gl_trace tool reads it)
    rec = [t0, null, e.id, e.srcLen || 0, null];
    if (typeof window !== 'undefined') (window.__cmwLinkFences = window.__cmwLinkFences || []).push(rec);
    // TEST-HOOK
    (warmFenceStuck ? new Promise((res) => setTimeout(() => res(false), warmFenceCap)) : gpuDone(warmFenceCap)).then((done) => {
      linkFences--;
      if (rec) {
        rec[1] = performance.now();
        rec[4] = !!done;
      }
      if (!done && !lost && performance.now() - t0 >= warmFenceCap - 1) console.warn(`GLR: an inverse program's link fence gave no signal after ${Math.round(warmFenceCap)} ms (a hung driver?); its status is read now`);
      e.linked = true;
      // (a program dropped while its fence was pending, its chain freed or its definition replaced, is read by nothing)
      if (e.state !== 'pending' || heldOf(e) || lost || progs.get(e.id) !== e) return;
      (e.inv ? finishInv : finishLink)(e);
      if (!e.offView && api.onReady) api.onReady({ main: true, side: false });
    });
  }
