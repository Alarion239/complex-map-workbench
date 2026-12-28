  // ---- the sliced still frame (#4203) ----
  // A carried Landscape's still frame with its refinement (carryRefineFrame: up to ~8 M vertices, about 2 s of GPU on a
  // software renderer, which the page's copy, blit, waits for) is drawn over several screen frames. Each frame of the
  // left pane at rest draws the same frame again (drawLandscape), into an offscreen target with the drawing buffer's
  // samples (sl.fbo) in place of the drawing buffer, and issues only its next draws into it: SLICE_VERTS vertices at
  // most, one draw at least. Its draws into other targets (its passes) run as they do in any frame. Until the last
  // slice the page keeps its picture: the app draws nothing on it (render3D, sliceHeld). The next slice is asked for
  // once the GPU has done this one (gpuDone), so a press or a drag waits for one slice at most. The last slice's
  // target is resolved into a layer of the frame's size and drawn into the drawing buffer texel for texel (layerDraw),
  // which blit copies to the page. The layer is kept (sliceKept): a redraw of the same frame, whose draws are the same
  // (one for what the app draws over it, a pick's twins), draws it back in one frame, its own draws issuing nothing.
  // Each slice checks that it draws the frame the first slice drew: each draw's or clear's arguments, its program, and
  // the uniforms set in that program since its last draw (the helpers' held values, uHeld, are forgotten at each
  // slice's start, so that every slice sets them alike). A frame of the left pane that is not sliced (one moving, one
  // while the Play gate waits, carryHeld, an export's) ends the slices and frees the target; a slice whose draws differ
  // ends them too, and the frame is drawn again at once, in one frame (sliceOne).
  // A frame is sliced when the app allows it (st.slice: the left pane on the screen, the steps view not moving, no
  // hand-over fade) and its carried grids' refinement is being built (its levels in flight, o.rbFence: the refined
  // frame), or its slices are under way, or a picture is kept for its camera, block and carried state (sliceCam: it is
  // checked). Any other frame, a zoom's first, which draws the refinement of the scale before, is drawn in one frame,
  // unsliced. The target (8 bytes a sample) is made in a sliced frame's first slice and freed in its last, and the kept
  // layer (4 bytes a pixel) is freed by the first frame that is not sliced. A frame of more than SLICE_PX device pixels
  // (a phone's whole screen at dpr 2) is drawn in one frame. SLICE_PX = 0: none is sliced
  const SLICE_VERTS = 5e5, SLICE_PX = 1 << 20;
  // sl: the slices under way ({ fbo, rbs, w, h, k: the slice, sig: the first slice's draws, done: how many of them are
  // in the target, n: this slice's count, verts: its vertices, cut: this slice has issued its share, bad: its draws
  // differ, ... }), or null. sliceHold: the frame just drawn is a slice before the last (sliceHeld). sliceOne: the next
  // sliced frame draws in one frame
  let sl = null, sliceHold = false, sliceOne = false, sliceSamples = -1;
  // TEST-HOOK (dropped from the published page by build.py)
  // (GLR.sliceStats, test/steps_land_slice_cmd.js's: sliced frames begun and drawn to the end, slices drawn,
  // sequences ended by another frame or by a slice whose draws differ, frames drawn from the kept picture, the bytes of
  // the target and of the kept picture now, their sum at most, SLICE_VERTS, and the last sequence's slices, draws, each
  // slice's vertices and draws into the target and the frame's vertices in all)
  const sliceStats = {
    begun: 0, done: 0, slices: 0, ended: 0, differ: 0, reused: 0,
    bytes: 0, kept: 0, peak: 0, cap: SLICE_VERTS, last: null,
  };
  // the bytes held: the target's, and the kept picture's
  const sliceBytes = (n, kept) => {
    sliceStats.bytes = n;
    sliceStats.kept = kept;
    sliceStats.peak = Math.max(sliceStats.peak, n + kept);
  };
  // TEST-HOOK
  // the vertices of a draw (its arguments a), by the draw's name
  const SLICE_DRAWS = {
    drawArrays: (a) => a[2],
    drawArraysInstanced: (a) => a[2] * a[3],
    drawElements: (a) => a[1],
    drawElementsInstanced: (a) => a[1] * a[4],
    drawRangeElements: (a) => a[3],
  };
  const SLICE_CLEARS = new Set([
    'clear', 'clearBufferfv', 'clearBufferiv', 'clearBufferuiv', 'clearBufferfi', 'blitFramebuffer',
  ]);
  let sliceKeys = null;
  const sliceIds = new WeakMap();
  let sliceId = 0;
  const idOf = (o) => {
    let i = sliceIds.get(o);
    if (i == null) sliceIds.set(o, i = ++sliceId);
    return i;
  };
  const argOf = (x) => {
    if (x == null) return 'n';
    if (typeof x !== 'object') return String(x);
    return ArrayBuffer.isView(x) || Array.isArray(x) ? '[' + Array.prototype.join.call(x, ',') + ']' : '#' + idOf(x);
  };
  // whether drawLandscape's frame st is sliced: null for a frame of another pane (st.slice undefined), which leaves the
  // slices alone
  function sliceWanted(st) {
    if (st.slice === undefined) return null;
    if (!st.slice || !SLICE_PX || !st.carry || st.motion || carryHeld || st.full || st.card) return false;
    if (vpX || vpY || preActive || fw * fh > SLICE_PX || (api._lw && api._lw.noSlice)) return false;
    return !!sl || [landC, ...landPP].some((o) => o && o.rbFence) || (!!sliceKept && sliceKept.cam === sliceCam(st));
  }
  // (a frame's camera, block and carried state: a frame of the kept picture's may draw the same)
  const sliceCam = (st) => JSON.stringify([st.cam, st.box, st.carry && st.carry.key]);
  // the slices under way ended by another frame: their target freed
  function sliceStop() {
    sliceFree();
    // TEST-HOOK (dropped from the published page by build.py)
    sliceStats.ended++;
    // TEST-HOOK
  }
  // drawLandscape's frame st on the screen: its slice begun (-> true: the frame draws into sl's target, or with a kept
  // picture is checked against it, sliceEnd after it), else false, and the slices under way and the kept picture ended
  // unless st is another pane's frame
  function sliceBegin(st) {
    const want = sliceWanted(st);
    if (want === null) return false;
    if (!want || sliceOne) {
      if (want) sliceOne = false;
      if (sl) sliceStop();
      sliceKeptDrop();
      return false;
    }
    // (slices of a context since lost and made again hold nothing; those of another size start again)
    if (sliceKept && (sliceKept.gl !== gl || sliceKept.w !== fw || sliceKept.h !== fh)) sliceKeptDrop();
    if (sl && sl.gl !== gl) sl = null;
    if (sl && (sl.w !== fw || sl.h !== fh)) sliceStop();
    // (with a kept picture, a check: the frame's draws issue nothing, and are compared with the kept picture's,
    // sliceKept.sig)
    if (!sl && sliceKept) {
      sl = { gl, check: true, fbo: null, rbs: [], w: fw, h: fh, k: -1, sig: sliceKept.sig, done: 0, n: 0 };
    }
    if (!sl && !(sl = sliceMake())) return false;
    if (sl.k < 0) sl.cam = sliceCam(st);
    sl.k++;
    sl.n = 0;
    sl.verts = 0;
    sl.cut = false;
    sl.prog = null;
    sl.pend = new Map();
    sl.discard = false;
    UHELD = new WeakMap();
    sliceWrap(true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    // (the drawing buffer's clear, begin's, as the frame's first op; its stencil cleared as a new drawing buffer's is)
    gl.clearStencil(0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    return true;
  }
  // a target of the frame's size with the drawing buffer's samples, colour and depth with stencil, or null when it is
  // not complete
  function sliceMake() {
    if (sliceSamples < 0) sliceSamples = gl.getParameter(gl.SAMPLES) || 0;
    const s = sliceSamples, w = fw, h = fh, fbo = gl.createFramebuffer();
    const rbs = [gl.createRenderbuffer(), gl.createRenderbuffer()];
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    [[gl.RGBA8, gl.COLOR_ATTACHMENT0], [gl.DEPTH24_STENCIL8, gl.DEPTH_STENCIL_ATTACHMENT]].forEach(([f, at], i) => {
      gl.bindRenderbuffer(gl.RENDERBUFFER, rbs[i]);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, f, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, rbs[i]);
    });
    gl.bindRenderbuffer(gl.RENDERBUFFER, null);
    const complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const o = { gl, fbo, rbs, w, h, k: -1, sig: [], done: 0, n: 0 };
    if (!complete) {
      sliceFree(o);
      return null;
    }
    // TEST-HOOK (dropped from the published page by build.py)
    // (the target's bytes, and each slice's vertices and draws into it and the frame's vertices in all, for sliceStats)
    o.bytes = w * h * Math.max(s, 1) * 8;
    o.vs = [];
    o.all = 0;
    sliceStats.begun++;
    sliceBytes(o.bytes, sliceStats.kept);
    // TEST-HOOK
    return o;
  }
  // the target freed (sl's, or o's; a check's has none)
  function sliceFree(o = sl) {
    if (!o) return;
    if (gl && !lost && o.fbo) {
      gl.deleteFramebuffer(o.fbo);
      for (const r of o.rbs) gl.deleteRenderbuffer(r);
    }
    // TEST-HOOK (dropped from the published page by build.py)
    if (o === sl && !sl.check) sliceStats.last = { slices: sl.k + 1, draws: sl.sig.length, verts: sl.vs, all: sl.all };
    sliceBytes(0, sliceStats.kept);
    // TEST-HOOK
    if (o === sl) sl = null;
  }
  // the kept picture freed: the layer the last sliced frame was resolved into, which a frame that draws the same draws
  // (a redraw at rest for what is drawn over the frame: a pick's twins, a label) draws back in place of slices
  let sliceKept = null;
  function sliceKeptDrop() {
    if (sliceKept && gl && !lost && sliceKept.gl === gl) layerDrop('slice');
    sliceKept = null;
    // TEST-HOOK (dropped from the published page by build.py)
    sliceBytes(sliceStats.bytes, 0);
    // TEST-HOOK
  }
  // the calls a slice sees in place of the context's own (on the context object, over its prototype's), or the
  // context's own again
  function sliceWrap(on) {
    const P = Object.getPrototypeOf(gl);
    if (!sliceKeys) {
      const uniforms = Object.getOwnPropertyNames(P).filter((k) => /^uniform(\d|Matrix)/.test(k));
      const draws = Object.keys(SLICE_DRAWS);
      sliceKeys = ['bindFramebuffer', 'useProgram', 'enable', 'disable', ...draws, ...SLICE_CLEARS, ...uniforms];
    }
    for (const k of sliceKeys) {
      if (!on) {
        delete gl[k];
        continue;
      }
      const f = P[k];
      gl[k] = (...a) => sliceCall(k, f, a);
    }
  }
  function sliceCall(k, f, a) {
    if (k === 'bindFramebuffer') {
      // (the drawing buffer is the target: a pass that binds it back binds the target)
      const fb = a[1] === null ? sl.fbo : a[1];
      if (a[0] !== gl.READ_FRAMEBUFFER) sl.drawFb = fb;
      return f.call(gl, a[0], fb);
    }
    if (k === 'useProgram') {
      sl.prog = a[0];
      return f.call(gl, a[0]);
    }
    if (k === 'enable' || k === 'disable') {
      if (a[0] === gl.RASTERIZER_DISCARD) sl.discard = k === 'enable';
      return f.apply(gl, a);
    }
    if (k.startsWith('uniform')) {
      let l = sl.pend.get(sl.prog);
      if (!l) sl.pend.set(sl.prog, l = []);
      l.push(k + a.map(argOf).join(','));
      return f.apply(gl, a);
    }
    const n = SLICE_DRAWS[k];
    // (a pass: transform feedback, or a draw into another target)
    if (sl.drawFb !== sl.fbo || (n && sl.discard)) return f.apply(gl, a);
    const i = sl.n++, l = sl.pend.get(sl.prog);
    sl.pend.delete(sl.prog);
    const sig = k + '(' + a.map(argOf).join(',') + ')#' + (sl.prog ? idOf(sl.prog) : 0) + (l ? l.join(';') : '');
    if (sl.k === 0 && !sl.check) sl.sig.push(sig);
    else if (sl.sig[i] !== sig) sl.bad = true;
    // TEST-HOOK (dropped from the published page by build.py)
    if (sl.k === 0 && !sl.check && n) sl.all += n(a);
    // TEST-HOOK
    if (sl.check || sl.bad || sl.cut || i < sl.done) return undefined;
    const cost = n ? n(a) : 0;
    if (sl.verts > 0 && sl.verts + cost > SLICE_VERTS) {
      sl.cut = true;
      return undefined;
    }
    sl.verts += cost;
    sl.done = i + 1;
    // TEST-HOOK (dropped from the published page by build.py)
    if (cost) sl.draws = (sl.draws || 0) + 1;
    // TEST-HOOK
    return f.apply(gl, a);
  }
  // the frame's picture (the kept layer's) drawn into the drawing buffer, texel for texel, in place of what it holds
  function sliceDrawKept() {
    gl.viewport(0, 0, fw, fh);
    const caps = [gl.SCISSOR_TEST, gl.STENCIL_TEST, gl.DEPTH_TEST, gl.SAMPLE_ALPHA_TO_COVERAGE, gl.SAMPLE_COVERAGE];
    for (const c of caps) gl.disable(c);
    if (!maskRGB || !maskA) colorMask(true, true, true, true);
    layerDraw('slice', false);
  }
  // the end of a sliced frame (drawLandscape's): the next slice asked for, or the frame drawn into the drawing buffer
  // when its last draw is in the target (and kept), or the slices ended when this slice's draws differ from the
  // first's. A check's: the kept picture drawn when the frame's draws are its, else dropped and the frame drawn again
  // in slices
  function sliceEnd() {
    sliceWrap(false);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (sl.n !== sl.sig.length && (sl.check || sl.k > 0)) sl.bad = true;
    if (sl.check) {
      const same = !sl.bad;
      sl = null;
      if (same) {
        sliceDrawKept();
        // TEST-HOOK (dropped from the published page by build.py)
        sliceStats.reused++;
        // TEST-HOOK
        return;
      }
      sliceKeptDrop();
      sliceHold = true;
      if (api.onReady) api.onReady({ main: true });
      return;
    }
    // TEST-HOOK (dropped from the published page by build.py)
    sliceStats.slices++;
    sl.vs.push({ verts: sl.verts, draws: sl.draws || 0 });
    sl.draws = 0;
    if (sl.bad) sliceStats.differ++;
    // TEST-HOOK
    if (sl.bad) {
      sliceFree();
      sliceOne = true;
      sliceHold = true;
      if (api.onReady) api.onReady({ main: true });
      return;
    }
    if (sl.done < sl.sig.length) {
      // (the frame is not on the page yet: its refinement reads as still to come)
      sliceHold = true;
      frameRefining = true;
      carryRfStats.pending = true;
      const s = sl;
      gpuDone().then(() => { if (sl === s && api.onReady) api.onReady({ main: true }); });
      return;
    }
    const L = layerOf('slice');
    sliceKept = { gl, w: fw, h: fh, sig: sl.sig, cam: sl.cam };
    // TEST-HOOK (dropped from the published page by build.py)
    sliceBytes(sl.bytes, fw * fh * 4);
    // TEST-HOOK
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, sl.fbo);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, L.fbo);
    gl.blitFramebuffer(0, 0, fw, fh, 0, 0, fw, fh, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    sliceDrawKept();
    // TEST-HOOK (dropped from the published page by build.py)
    sliceStats.done++;
    // TEST-HOOK
    sliceFree();
  }
  // GLR.drawLandscape: drawLandscape's frame, sliced where sliceBegin begins a slice
  function landSliced(st) {
    const on = !!st && sliceBegin(st);
    try {
      return drawLandscape(st);
    } finally {
      if (on) sliceEnd();
    }
  }
  // GLR.sliceHeld: true, once, after a slice before a sliced frame's last, whose pane (ctx) keeps its picture: nothing
  // is to be copied to it or drawn on it (sl.ctx: the pane the slices are for)
  function sliceHeld(ctx) {
    if (!sliceHold) return false;
    sliceHold = false;
    if (sl) sl.ctx = ctx;
    return true;
  }
  // GLR.blit: the frame copied to ctx (nothing after a slice before the last); a frame of the slices' pane drawn
  // otherwise, a glide's from its kept layers, ends them
  function sliceBlit(ctx) {
    if (sliceHeld(ctx)) return;
    if (sl && sl.ctx === ctx) sliceStop();
    blit(ctx);
  }
  // the slices and the kept picture ended with nothing drawn (the Landscape leaves the pane: landRelease)
  function sliceDrop() {
    if (sl) sliceStop();
    sliceKeptDrop();
    sliceHold = false;
  }
