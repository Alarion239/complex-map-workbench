  // ---- the Sphere's carried sheet copies under the principal sheet's cover (drawSphere's st.carriedCopies, #3585) ----
  // drawSphere draws the copies of the other sheets first and the principal sheet's carried colour (st.carried) over
  // them, each by drawCarriedGlobe, unblended and on a depth buffer cleared before it: the principal sheet's fragments
  // are tested against its own alone, so wherever one is kept it replaces whatever a copy left there, and no copy can
  // lie in front of it (a copy's sheet key orders that copy's own fragments only). A copy's triangle under the
  // principal sheet is so drawn for nothing, and its fragments, the colour's whole chain each, are most of a copy's cost
  // (#3585's split: 0.53 to 0.73 of it on lavapipe). The cover is the principal sheet's coverage, made before the
  // copies: CARRY_GLOBE_VS's triangles, as the principal sheet's draw makes them, into the level 0 of an R8 texture of
  // power-of-two sides, with a fragment wherever the principal sheet's fragment stage keeps one (COVER_MARK_FS); then
  // its min-pyramid, each level's texel the least of the four below it (COVER_MIN_FS), up to COVER_LEVELS. A copy's
  // vertex stage leaves out a triangle whose box, eroded by HOLE_ERODE px, the cover covers at every texel
  // (CARRY_GLOBE_VS's coverCull): such a triangle is never rasterised, the one saving a software renderer makes too (a
  // fragment discarded at the top of its stage still runs the rest of it there: ANGLE's discard demotes). The erosion is
  // sphereHoles': the canvas's samples are covered fully only one pixel inside the single-sample cover.
  // The cover's fragment stage keeps what the principal sheet's keeps only where that stage's other ways of leaving a
  // fragment out cannot act. They are refused: PRE_KEY's discards need a band of its own (drawCarriedGlobe sets none),
  // a layer of the peel (peelOn) or a resolve pass (resOn); a write mask would let a copy show through the channels the
  // principal sheet does not write (cmNow); and the lip yield (LIP_YIELD_AT) acts only with uLipYield, which the globe's
  // carried programs are never given (lipUniforms draws the plane's). A cover makes the frame no other: it is byte for
  // byte the frame without it (test/steps_sphere_copies_mask_cmd.js).
  // Its programs link and their pipelines are built at a quiet moment after the page is ready, never in a frame and
  // never before ready: a frame that finds them cold draws the copies whole, as without a cover, and notes them
  // (copyCoverWant); once the app lets the cover in for the chain (copyCoverAllow, after its ready: svWarmCover),
  // GLR.warmInverse, which the app calls once nothing moves, starts their links (offView: neither ready nor a redraw
  // waits for them; a frame reads their state without asking, so they stay so) and makes their first draws.
  // copyMaskOn: whether the copies draw under a cover, true for any number of copies at any dpr: the cover pays at every
  // cell #3585's pairs read, 1 and 2 copies at dpr 1 and 2 (llvmpipe, the cover's pass and pyramid counted in, the cover
  // forced on), and a copy more or a pixel more is only more of the work it leaves out. It is on only where svWarmCover
  // may link it lazily (parallel links, not slow ones): llvmpipe's links are synchronous and Direct3D 11's slow, so
  // there the app never lets it in and the copies draw whole (a D3D11 run records "off"); a link that blocked at a
  // quiet moment would land on a first press (#3630), and turning it on there wants a ruling on its link and first
  // draw ms. Row BF' on mac-gpu (#2787) is the measured case (Metal): a cell there that does not pay makes it a rule of
  // the copies and the dpr. api.copyMask true or false overrides it (tests)
  DEFS.carryGCover = { chain: true, vs: () => CARRY_GLOBE_VS, fs: () => COVER_MARK_FS };
  DEFS.coverMin = { chain: false, vs: () => QUAD_VS, fs: () => COVER_MIN_FS };
  const copyMaskOn = true;
  // (COVER_LEVELS: the pyramid's top level, a box of 2 x 2 texels of 64 px; a copy's triangle with a larger box draws)
  const COVER_LEVELS = 6;
  let copyCoverWhy = null, copyCoverWant = null, copyCoverT = null, copyCoverKey = null;
  // the cover let in for the current chain (the app, once the page is ready)
  const copyCoverAllow = () => { copyCoverKey = cur.key; };
  // the cover's programs for the current chain and the principal sheet's map m, without starting their links
  const coverProg = (m) => getProg('carryGCover', cur, false, m);
  const coverEntry = (m) => progs.get(progId('carryGCover', cur, m));
  const minEntry = () => progs.get(progId('coverMin', null, null));
  // the principal sheet's cover for its copies, or null (copyCoverWhy says why: 'off', 'mask', 'key', 'principal'
  // (its own program not linked: the frame draws a stand-in, or none), 'cold' (a cover's program not linked or never
  // drawn: asked for), 'target'). stc: drawSphere's st.carried; sph: its camera
  function copyCover(stc, sph) {
    const on = api.copyMask == null ? copyMaskOn : !!api.copyMask;
    copyCoverWhy = !on ? 'off' : cmNow.some((c) => !c) ? 'mask' : peelOn || resOn ? 'key'
      : !getProg(stc.s === stc.T ? 'carryGId' : 'carryG', cur, false, stc.map) ? 'principal' : null;
    let cover = null;
    if (!copyCoverWhy) {
      const e = coverEntry(stc.map), q = minEntry(), warm = (x) => !!x && x.state === 'ready' && !!x.coverWarm;
      if (!warm(e) || !warm(q)) { copyCoverWhy = 'cold'; copyCoverWant = { m: stc.map, key: cur.key }; }
      else {
        // TEST-HOOK (dropped from the published page by build.py)
        const t0 = performance.now();
        // TEST-HOOK
        cover = coverPass(coverProg(stc.map), getProg('coverMin', null, false), stc, sph);
        // TEST-HOOK (dropped from the published page by build.py)
        if (api._copyMask) api._copyMask.ms = performance.now() - t0;
        // TEST-HOOK
      }
    }
    // TEST-HOOK (dropped from the published page by build.py)
    // (test/steps_sphere_copies_mask_cmd.js) api._copyMask = {why, drawn: 0, ms, asked: 0}: why the last frame's copies
    // drew without a cover (null: with one); drawn counts the frames that drew one; ms, the CPU time of the last cover's
    // pass and pyramid (null: no cover; the GPU's is in the frame's); asked counts warmCopyCover's link asks
    if (api._copyMask) { api._copyMask.why = copyCoverWhy; if (cover) api._copyMask.drawn++; else api._copyMask.ms = null; }
    // TEST-HOOK
    return cover;
  }
  // the cover's pass: program M over the principal sheet's mesh into the target's level 0, as drawCarriedGlobe draws it
  // into the frame (the same uniforms of CARRY_GLOBE_VS and the same viewport, moved to the target's origin), then the
  // min-pyramid by Q -> {tex, size, erode, levels}, or null when the target is not complete. What it changes is set
  // again as the caller held it (holeState, holeBack)
  function coverPass(M, Q, stc, sph) {
    const prior = holeState(), T = coverTarget(fw, fh, prior.fb);
    if (!T) { holeBack(prior); copyCoverWhy = 'target'; return null; }
    const x0 = vpX, y0 = vpY, g = stc.mesh, depth = gl.isEnabled(gl.DEPTH_TEST), cm = cmNow.slice();
    coverState(T, 0, fw, fh);
    vpX = 0; vpY = 0;
    gl.enable(gl.SCISSOR_TEST); setScissor(0, 0, fw, fh);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.SCISSOR_TEST);
    use(M, stc.map);
    uM4(M, 'uMVP', sph.MVP); u3(M, 'uEye', sph.eye);
    u2i(M, 'uN', g.nx, g.ny); u1f(M, 'uLim', stc.lim); u1f(M, 'uPole', 1e-3);
    gl.bindVertexArray(empty());
    gl.drawArrays(gl.TRIANGLES, 0, 6 * g.nx * g.ny);
    // (each level over the share of it the pane's texels reach; the texels past it stay 0, uncovered)
    use(Q); u1i(Q, 'uPyr', SAMPLER_UNITS.uCover);
    gl.activeTexture(gl.TEXTURE0 + SAMPLER_UNITS.uCover); gl.bindTexture(gl.TEXTURE_2D, T.tex);
    for (let k = 1; k <= COVER_LEVELS; k++) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_BASE_LEVEL, k - 1); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, k - 1);
      coverState(T, k, Math.ceil(fw / 2 ** k), Math.ceil(fh / 2 ** k));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_BASE_LEVEL, 0); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, COVER_LEVELS);
    gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(prior.at);
    gl.bindVertexArray(null);
    vpX = x0; vpY = y0;
    colorMask(cm[0], cm[1], cm[2], cm[3]);
    if (depth) gl.enable(gl.DEPTH_TEST);
    holeBack(prior);
    return { tex: T.tex, size: [fw, fh], erode: HOLE_ERODE, levels: COVER_LEVELS };
  }
  // the target's level k bound for drawing over w x h texels, unblended, every channel written, no depth or coverage
  // tests; uCover's unit left empty (the copies' programs sample the cover there, and a texture both sampled and drawn
  // into is refused)
  function coverState(T, k, w, h) {
    const at = gl.getParameter(gl.ACTIVE_TEXTURE);
    if (k === 0) { gl.activeTexture(gl.TEXTURE0 + SAMPLER_UNITS.uCover); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(at); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T.tex, k);
    gl.viewport(0, 0, w, h); gl.disable(gl.SCISSOR_TEST);
    colorMask(true, true, true, true);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.disable(gl.SAMPLE_COVERAGE);
  }
  // a copy's cover uniforms in program P (drawCarriedGlobe): c, copyCover's, or none (uCoverAt.w 0: nothing left out);
  // the cover's texture on uCover's unit, the active unit put back
  function coverUniforms(P, c) {
    u4f(P, 'uCoverAt', c ? c.size[0] : 0, c ? c.size[1] : 0, c ? c.erode : 0, c ? c.levels : 0);
    if (!c) return;
    const at = gl.getParameter(gl.ACTIVE_TEXTURE);
    gl.activeTexture(gl.TEXTURE0 + SAMPLER_UNITS.uCover); gl.bindTexture(gl.TEXTURE_2D, c.tex);
    gl.activeTexture(at);
  }
  // the cover's target: an R8 texture of the least power-of-two sides that hold w x h, with levels 0 to COVER_LEVELS
  // (read by texel and level, texelFetch), or null when it is not complete (bad: not made again at that
  // size); fb, the framebuffer bound again after it
  function coverTarget(w, h, fb) {
    if (copyCoverT && copyCoverT.w === w && copyCoverT.h === h) return copyCoverT.bad ? null : copyCoverT;
    if (copyCoverT && !copyCoverT.bad) { gl.deleteTexture(copyCoverT.tex); gl.deleteFramebuffer(copyCoverT.fbo); }
    const pw = 2 ** Math.max(COVER_LEVELS, Math.ceil(Math.log2(w))), ph = 2 ** Math.max(COVER_LEVELS, Math.ceil(Math.log2(h)));
    const at = gl.getParameter(gl.ACTIVE_TEXTURE), tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + SAMPLER_UNITS.uCover); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, COVER_LEVELS + 1, gl.R8, pw, ph);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_BASE_LEVEL, 0); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, COVER_LEVELS);
    gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(at);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const good = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    if (!good) { gl.deleteTexture(tex); gl.deleteFramebuffer(fbo); copyCoverT = { bad: true, w, h }; return null; }
    copyCoverT = { tex, fbo, w, h };
    return copyCoverT;
  }
  // whether a frame asked for a cover whose programs are not linked or never drawn, for the chain it asked on, once
  // the cover is let in for that chain
  const copyCoverCold = () => {
    if (!ok || lost || !copyCoverWant || copyCoverWant.key !== cur.key || copyCoverKey !== cur.key) return false;
    const e = coverEntry(copyCoverWant.m), q = minEntry(), cold = (x) => !x || (x.state !== 'error' && !x.coverWarm);
    return cold(e) || cold(q);
  };
  // at a quiet moment (GLR.warmInverse): the cover's programs a frame asked for, their links started (offView) and, once
  // linked, their first draws made, into one texel of the target's levels in the states of the pass, so that the
  // pipelines are built now and not in a frame (a pipeline holds the target's format, the blending and the write mask)
  function warmCopyCover() {
    if (!copyCoverCold()) return;
    // TEST-HOOK (dropped from the published page by build.py)
    if (api._copyMask) api._copyMask.asked = (api._copyMask.asked || 0) + 1;
    // TEST-HOOK
    const m = copyCoverWant.m;
    // (a program asked for only while it is not there: a second ask would take it into the panes' view, offView false)
    if (!coverEntry(m)) getProg('carryGCover', cur, true, m, true);
    if (!minEntry()) getProg('coverMin', null, true, null, true);
    const e = coverEntry(m), q = minEntry();
    const M = e && e.state === 'ready' ? coverProg(m) : null, Q = q && q.state === 'ready' ? getProg('coverMin', null, false) : null;
    const prior = holeState(), T = coverTarget(Math.max(1, fw), Math.max(1, fh), prior.fb), cm = cmNow.slice(), depth = gl.isEnabled(gl.DEPTH_TEST);
    if (T) {
      // (uMVP 0: every vertex at w = 0, so nothing is rasterised; uN 1 x 1, one cell)
      if (M && e && !e.coverWarm) {
        coverState(T, 0, 1, 1);
        use(M, m); uM4(M, 'uMVP', new Float32Array(16)); u2i(M, 'uN', 1, 1);
        gl.bindVertexArray(empty()); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
        e.coverWarm = true;
      }
      if (Q && q && !q.coverWarm) {
        coverState(T, 1, 1, 1);
        const at = gl.getParameter(gl.ACTIVE_TEXTURE);
        use(Q); u1i(Q, 'uPyr', SAMPLER_UNITS.uCover);
        gl.activeTexture(gl.TEXTURE0 + SAMPLER_UNITS.uCover); gl.bindTexture(gl.TEXTURE_2D, T.tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_BASE_LEVEL, 0); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 0);
        gl.bindVertexArray(empty()); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, COVER_LEVELS);
        gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(at);
        q.coverWarm = true;
      }
      colorMask(cm[0], cm[1], cm[2], cm[3]);
      if (depth) gl.enable(gl.DEPTH_TEST);
    }
    holeBack(prior);
  }
