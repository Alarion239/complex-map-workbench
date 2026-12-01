  // ---- a coarse draw of an edge-only pass (drawInverse's st.coarse) ----
  // st.coarse 'make': the pass into the half target at 1 / st.coarseK of the frame's size, with no upsample after it: its red is the
  // band's reach (uCoarse 1: a pixel with a non-linear candidate included) and its green the fill. st.coarse 'use': the pass at
  // the frame's size reads that draw (uCoarse 2) and walks only the pixels the band can reach. coarseOf: the frame and target sizes
  // of the last coarse draw (a 'use' draw of another frame size draws whole), invCoarse: the coarse draws made (tests)
  let coarseOf = null, invCoarse = 0;
  // whether a coarse draw is refused now: the program has no half-size pipeline yet (the program asks for it, GLR.warmInverse builds
  // it at a quiet moment) or the pass is scissored
  function coarseRefused(P, st) {
    if (!P.warmHalf) P.warmHalfWanted = true;
    return !P.warmHalf || !!st.scissor;
  }
  // a program that asked for its half-size pipeline and is not a chain's own (warmable): warmed for that pipeline alone
  const coarseHalfWanted = (e) => !!e.warmHalfWanted && !e.warmHalf && !!e.p && e.state === 'ready';
  // (a test hook's) every program without its half-size pipeline, as before the first glide asked for it: the next coarse draw is refused
  function coarseCold() { for (const e of progs.values()) { e.warmHalf = false; e.warmHalfWanted = false; } }
  // the program P's coarse uniforms for a pass: cmake, a coarse draw; else a pass of an edge (staged) that reads the last one
  function coarseUniforms(P, st, staged, cmake) {
    const reads = st.coarse === 'use' && staged && !!coarseOf && coarseOf.fw === fw && coarseOf.fh === fh;
    u1i(P, 'uCoarse', cmake ? 1 : reads ? 2 : 0);
    u1i(P, 'uCoarseM', reads ? 5 : 0);
    if (!reads) return;
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, halfTex);
    u2f(P, 'uCoarseSz', coarseOf.hw / halfW, coarseOf.hh / halfH);
  }
  // (the caller's colour write mask and blending, an alpha-only mask pass's among them, are not the coarse draw's: all four channels, as drawn)
  let coarseState = null;
  function coarseBind(hw, hh, P) {
    coarseState = { mask: gl.getParameter(gl.COLOR_WRITEMASK), blend: gl.isEnabled(gl.BLEND) };
    gl.colorMask(true, true, true, true);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, halfTarget(hw, hh));
    gl.viewport(0, 0, hw, hh);
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    u4f(P, 'uVp', 0, 0, hw, hh);
  }
  // the frame's target, viewport and scissor back after a coarse draw
  function coarseDone(w, h, hw, hh, scOn, prevSc) {
    gl.colorMask(...coarseState.mask);
    if (coarseState.blend) gl.enable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(vpX, vpY, w, h);
    if (scOn) { gl.enable(gl.SCISSOR_TEST); gl.scissor(...prevSc); }
    coarseOf = { fw: w, fh: h, hw, hh };
    invCoarse++;
  }
