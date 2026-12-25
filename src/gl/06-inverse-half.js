  // ---- half-resolution target (cost guard) ----
  // A pane's consecutive half-resolution passes share one batch (one target bind, clear and upsample per
  // pass would cost more than half resolution saves): the first binds and clears the half target, each draws its scissored
  // part, and flushHalf() (before any other draw of GLR: the api entry points call it) upsamples the union of their
  // scissor boxes once.
  let halfTex = null, halfFbo = null, halfW = 0, halfH = 0;
  let halfOpen = null;   // {x0, y0, x1, y1 (device px of the pane, the union), scOn, prevSc, hw, hh, pre}
  // force: also a pre-pass layer (beginHalfPre), which other draws leave waiting for its place in list order
  function flushHalf(force) {
    if (!halfOpen || !gl || preActive) return;
    if (halfOpen.pre && force !== true) return;
    const hb = halfOpen;
    halfOpen = null;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(vpX, vpY, fw, fh);
    let x0 = vpX + hb.x0, y0 = vpY + hb.y0, x1 = vpX + hb.x1, y1 = vpY + hb.y1;
    if (hb.prevSc) { x0 = Math.max(x0, hb.prevSc[0]); y0 = Math.max(y0, hb.prevSc[1]); x1 = Math.min(x1, hb.prevSc[0] + hb.prevSc[2]); y1 = Math.min(y1, hb.prevSc[1] + hb.prevSc[3]); }
    if (x1 > x0 && y1 > y0) {
      const Q = program('invUp');
      if (Q) {
        gl.enable(gl.SCISSOR_TEST); setScissor(x0, y0, x1 - x0, y1 - y0);
        upDraw(Q, halfTex, [vpX, vpY, fw, fh], [hb.hw / halfW, hb.hh / halfH]);
      }
    }
    if (hb.scOn) { gl.enable(gl.SCISSOR_TEST); setScissor(...hb.prevSc); } else gl.disable(gl.SCISSOR_TEST);
  }
  // Half resolution before the pane's main pass (13.14). Binding the half-size target in the middle of a pane's frame
  // ends its render pass: on Metal the multisampled colour and depth are stored, then reloaded for the upsample, which
  // at dpr 2 cost about what half resolution saved (forced half frames p95 10.3-12 ms, a full-resolution pass of a
  // quarter of the pixels 7.4-10.3). A pane in half-resolution motion therefore draws its leading run of inverse
  // passes first: beginHalfPre(pw, ph) begins the pane's frame (its size, status and state) without touching the
  // default framebuffer, drawInverse({..., half: true, halfPre: true}) draws into the half target ('nohalf': this pass
  // cannot draw at half resolution yet, nothing was drawn: the run ends there and the pass draws in the main pass),
  // begin(pw, ph) then starts the main pass, and compositeHalf() upsamples the layer at the run's place in list order.
  let preActive = false;
  function beginHalfPre(pw, ph) {
    if (!ok) return false;
    if (preActive) gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    halfOpen = null;
    fw = pw; fh = ph; vpX = 0; vpY = 0;
    frameErr = ''; framePending = false; frameRefining = false; frameCompiling = false; invAltUsed = false; frameOver = 0; invFrame++;
    preActive = true;
    resetState();
    return true;
  }
  function compositeHalf() {
    if (!halfOpen || !halfOpen.pre || preActive) return false;
    flushHalf(true);
    return true;
  }
  function halfTarget(w, h) {
    if (!halfFbo || halfW < w || halfH < h) {
      if (halfTex) gl.deleteTexture(halfTex);
      if (halfFbo) gl.deleteFramebuffer(halfFbo);
      halfW = Math.max(w, halfW); halfH = Math.max(h, halfH);
      halfTex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE5);
      gl.bindTexture(gl.TEXTURE_2D, halfTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, halfW, halfH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      halfFbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, halfFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, halfTex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    return halfFbo;
  }
