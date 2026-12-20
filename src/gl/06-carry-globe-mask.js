  // ---- the Sphere's carried sheet copies under the principal sheet's cover (drawSphere's st.carriedCopies, #3585) ----
  // drawSphere draws the copies of the other sheets first and the principal sheet's carried colour (st.carried) over
  // them, each by drawCarriedGlobe, unblended and on a depth buffer cleared before it: the principal sheet's fragments
  // are tested against its own alone, so wherever one is kept it replaces whatever a copy left there, and no copy can
  // lie in front of it (a copy's sheet key orders that copy's own fragments only). A copy's fragment under the
  // principal sheet is so drawn for nothing, and its fragment stage, the colour's whole chain, is most of a copy's cost
  // (#3585's split: 0.53 to 0.73 of it on lavapipe). The cover is the principal sheet's coverage, made before the
  // copies: CARRY_GLOBE_VS's triangles, as the principal sheet's draw makes them, into a pane-sized R8 target, with a
  // fragment wherever the principal sheet's fragment stage keeps one (COVER_MARK_FS); a copy's fragment stage then
  // leaves out first a pixel whose texels within HOLE_ERODE px are all covered (COVER_TEST_FS). The erosion is
  // sphereHoles': the canvas's samples are covered fully only one pixel inside the single-sample target's coverage.
  // The cover's fragment stage keeps what the principal sheet's keeps only where that stage's other ways of leaving a
  // fragment out cannot act. They are refused: PRE_KEY's discards need a band of its own (drawCarriedGlobe sets none),
  // a layer of the peel (peelOn) or a resolve pass (resOn); a write mask would let a copy show through the channels the
  // principal sheet does not write (cmNow); and the lip yield (LIP_YIELD_AT) acts only with uLipYield, which the globe's
  // carried programs are never given (lipUniforms draws the plane's). A cover makes the frame no other: it is byte for
  // byte the frame without it (test/steps_sphere_copies_mask_cmd.js).
  // Its program links and its pipeline is built at a quiet moment, never in a frame: a frame that finds it cold draws
  // the copies whole, as without a cover, and asks for it (copyCoverWant); GLR.warmInverse, which the app calls once
  // nothing moves, starts its link (offView: nothing waits for it) and makes its first draw (warmCopyCover).
  // copyMaskOn: the copy counts and ratios where the cover pays, none: llvmpipe's pairs (#3585) find no saving at 1 or 2
  // copies, at dpr 1 or 2, as a discarded fragment there still runs its fragment stage (ANGLE's discard demotes), and a
  // GPU's own row is owed; api.copyMask true or false overrides it (tests)
  DEFS.carryGCover = { chain: true, vs: () => CARRY_GLOBE_VS, fs: () => COVER_MARK_FS };
  const copyMaskOn = () => false;
  let copyCoverWhy = null, copyCoverWant = null, copyCoverT = null;
  // the cover's program for the current chain and the principal sheet's map m, without starting its link
  const coverProg = (m) => getProg('carryGCover', cur, false, m);
  const coverEntry = (m) => progs.get(progId('carryGCover', cur, m));
  // the principal sheet's cover for n copies at dpr, or null (copyCoverWhy says why: 'off', 'mask', 'key', 'principal'
  // (its own program not linked: the frame draws a stand-in, or none), 'cold' (the cover's program not linked or never
  // drawn: asked for), 'target'). stc: drawSphere's st.carried; sph: its camera
  function copyCover(stc, sph, n, dpr) {
    const on = api.copyMask == null ? copyMaskOn() : !!api.copyMask;
    copyCoverWhy = !on ? 'off' : cmNow.some((c) => !c) ? 'mask' : peelOn || resOn ? 'key'
      : !getProg(stc.s === stc.T ? 'carryGId' : 'carryG', cur, false, stc.map) ? 'principal' : null;
    let cover = null;
    if (!copyCoverWhy) {
      const M = coverProg(stc.map), e = coverEntry(stc.map);
      if (!M || !e || !e.coverWarm) { copyCoverWhy = 'cold'; copyCoverWant = { m: stc.map, key: cur.key }; }
      else cover = coverPass(M, stc, sph);
    }
    // TEST-HOOK (dropped from the published page by build.py)
    // (test/steps_sphere_copies_mask_cmd.js) api._copyMask = {why, drawn: 0}: why the last frame's copies drew without a
    // cover (null: with one); drawn counts the frames that drew one
    if (api._copyMask) { api._copyMask.why = copyCoverWhy; if (cover) api._copyMask.drawn++; }
    // TEST-HOOK
    return cover;
  }
  // the cover's pass: program M over the principal sheet's mesh, into the target, as drawCarriedGlobe draws it into the
  // frame (the same uniforms of CARRY_GLOBE_VS and the same viewport, moved to the target's origin) -> {tex, at, erode},
  // or null when the target is not complete. What it changes is set again as the caller held it (holeState, holeBack)
  function coverPass(M, stc, sph) {
    const prior = holeState(), T = coverTarget(fw, fh, prior.fb);
    if (!T) { holeBack(prior); copyCoverWhy = 'target'; return null; }
    const x0 = vpX, y0 = vpY, g = stc.mesh, depth = gl.isEnabled(gl.DEPTH_TEST), cm = cmNow.slice();
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.fbo); gl.viewport(0, 0, fw, fh); gl.disable(gl.SCISSOR_TEST);
    vpX = 0; vpY = 0;
    colorMask(true, true, true, true);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.disable(gl.SAMPLE_COVERAGE);
    use(M, stc.map);
    uM4(M, 'uMVP', sph.MVP); u3(M, 'uEye', sph.eye);
    u2i(M, 'uN', g.nx, g.ny); u1f(M, 'uLim', stc.lim); u1f(M, 'uPole', 1e-3);
    gl.bindVertexArray(empty());
    gl.drawArrays(gl.TRIANGLES, 0, 6 * g.nx * g.ny);
    gl.bindVertexArray(null);
    vpX = x0; vpY = y0;
    colorMask(cm[0], cm[1], cm[2], cm[3]);
    if (depth) gl.enable(gl.DEPTH_TEST);
    holeBack(prior);
    return { tex: T.tex, at: [prior.view[0], prior.view[1]], erode: HOLE_ERODE };
  }
  // a copy's cover uniforms in program P (drawCarriedGlobe): c, copyCover's, or none (uCoverAt.z -1: no fragment left
  // out); the cover's texture on uCover's unit, the active unit put back
  function coverUniforms(P, c) {
    u4f(P, 'uCoverAt', c ? c.at[0] : 0, c ? c.at[1] : 0, c ? c.erode : -1, 0);
    if (!c) return;
    const at = gl.getParameter(gl.ACTIVE_TEXTURE);
    gl.activeTexture(gl.TEXTURE0 + SAMPLER_UNITS.uCover); gl.bindTexture(gl.TEXTURE_2D, c.tex);
    gl.activeTexture(at);
  }
  // the cover's target: the pane's size, R8 with no depth, or null when it is not complete (bad: not made again at
  // that size); fb, the framebuffer bound again after it
  function coverTarget(w, h, fb) {
    if (copyCoverT && copyCoverT.w === w && copyCoverT.h === h) return copyCoverT.bad ? null : copyCoverT;
    if (copyCoverT && !copyCoverT.bad) { gl.deleteTexture(copyCoverT.tex); gl.deleteFramebuffer(copyCoverT.fbo); }
    const at = gl.getParameter(gl.ACTIVE_TEXTURE), tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + SAMPLER_UNITS.uCover); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.activeTexture(at);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const good = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    if (!good) { gl.deleteTexture(tex); gl.deleteFramebuffer(fbo); copyCoverT = { bad: true, w, h }; return null; }
    copyCoverT = { tex, fbo, w, h };
    return copyCoverT;
  }
  // whether a frame asked for a cover whose program is not linked or never drawn, for the chain it asked on
  const copyCoverCold = () => {
    if (!ok || lost || !copyCoverWant || copyCoverWant.key !== cur.key) return false;
    const e = coverEntry(copyCoverWant.m);
    return !e || (e.state !== 'error' && !e.coverWarm);
  };
  // at a quiet moment (GLR.warmInverse): the cover's program a frame asked for, its link started (offView) and, once
  // linked, its first draw made, into one pixel of its target in the state of its pass, so that the pipeline is built
  // now and not in a frame (a pipeline holds the target's format, the blending and the write mask)
  function warmCopyCover() {
    if (!copyCoverCold()) return;
    const m = copyCoverWant.m;
    getProg('carryGCover', cur, true, m, true);
    const e = coverEntry(m), M = coverProg(m);
    if (!e || !M) return;
    const prior = holeState(), T = coverTarget(Math.max(1, fw), Math.max(1, fh), prior.fb), cm = cmNow.slice(), depth = gl.isEnabled(gl.DEPTH_TEST);
    if (T) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.fbo); gl.viewport(0, 0, Math.max(1, fw), Math.max(1, fh));
      gl.enable(gl.SCISSOR_TEST); setScissor(0, 0, 1, 1);
      colorMask(true, true, true, true);
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.disable(gl.SAMPLE_COVERAGE);
      // (uMVP 0: every vertex at w = 0, so nothing is rasterised; uN 1 x 1, one cell)
      use(M, m); uM4(M, 'uMVP', new Float32Array(16)); u2i(M, 'uN', 1, 1);
      gl.bindVertexArray(empty()); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
      colorMask(cm[0], cm[1], cm[2], cm[3]);
      if (depth) gl.enable(gl.DEPTH_TEST);
      e.coverWarm = true;
    }
    holeBack(prior);
  }
