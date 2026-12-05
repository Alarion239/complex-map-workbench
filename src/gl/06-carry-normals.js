  // ---------------- the carried landscape's normals pass (a part of the Landscape's draw, 06-draws-3d.js) ----------------
  // The normals of a carried grid of N x N points (LAND_CARRY_NRM: the program P current with its uniforms set, the places in
  // unit 2) into tex, N x N RGBA32F. Where floats can be drawn into (rtOK) landCarryNrm is a fragment pass (P.rt,
  // LAND_CARRY_NRM_FS), one pixel a point; else it is the vertex stage with transform feedback (LAND_CARRY_NRM_VS), one
  // point a vertex. Both run the same arithmetic, so give the same normals to rounding (bit for bit on llvmpipe). llvmpipe
  // shades vertices on one thread, a transform-feedback point costing it about 0.19 µs whatever its shader does, and
  // fragments on every core (#2963)
  function carryNrmPass(P, tex, N) {
    // TEST-HOOK (dropped from the published page by build.py)
    // (test/steps_land_nrm_frag_cmd.js) api._nrmRt: whether the last normals pass was the fragment pass
    api._nrmRt = !!P.rt;
    // TEST-HOOK
    if (P.rt) runFrag(tex, N, N);
    else runTF(P, empty(), gl.POINTS, N * N, 0, N * N * 16, tex, N, N, gl.RGBA32F, gl.RGBA);
  }
  // The current program (QUAD_VS, its uniforms set) drawn into tex, W x H RGBA32F (allocated when it is another size), one
  // pixel a texel. Blending, depth, culling and the scissor are off for the pass and every channel is written; the
  // framebuffer, viewport, these switches and the frame's write mask are restored after it (as runRT). fragSize: the size
  // runFrag last gave each texture; a texture given storage elsewhere since (runTF's texImage2D) is the same size whenever
  // runFrag draws it again, as both take the grid's N, so it is not given storage again
  const fragSize = new WeakMap();
  function runFrag(tex, W, H) {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (fragSize.get(tex) !== W + 'x' + H) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, H, 0, gl.RGBA, gl.FLOAT, null); fragSize.set(tex, W + 'x' + H); }
    if (!rtFbo) rtFbo = gl.createFramebuffer();
    const fb = gl.getParameter(gl.FRAMEBUFFER_BINDING);
    gl.bindFramebuffer(gl.FRAMEBUFFER, rtFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const caps = [gl.BLEND, gl.DEPTH_TEST, gl.CULL_FACE, gl.SCISSOR_TEST].filter((c) => gl.isEnabled(c));
    for (const c of caps) gl.disable(c);
    const masked = !maskRGB || !maskA;
    if (masked) gl.colorMask(true, true, true, true);
    gl.viewport(0, 0, W, H);
    gl.bindVertexArray(empty());
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.viewport(vpX, vpY, fw, fh);
    for (const c of caps) gl.enable(c);
    if (masked) gl.colorMask(maskRGB, maskRGB, maskRGB, maskA);
  }
  // TEST-HOOK (dropped from the published page by build.py)
  // (test/steps_land_nrm_frag_cmd.js) landCarryNrmTF: the normals pass by transform feedback whatever rtOK, which
  // carryNrmProg gives while api._lw.nrmTF is set: the pass to compare the fragment pass with
  DEFS.landCarryNrmTF = { chain: false, vs: () => LAND_CARRY_NRM_VS, fs: () => TF_FS, tf: true };
  // TEST-HOOK
  // the normals pass's program (landCarryNrm), null until it has linked
  function carryNrmProg() {
    // TEST-HOOK (dropped from the published page by build.py)
    if (api._lw && api._lw.nrmTF) return program('landCarryNrmTF');
    // TEST-HOOK
    return program('landCarryNrm');
  }
